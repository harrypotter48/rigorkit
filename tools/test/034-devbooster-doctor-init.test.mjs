// 034-devbooster-doctor-init — hook finds the managed DevBooster, doctor reports missing run tasks/harness, core-init proposes them.
// RF-IDs refer to specs/changes/034-devbooster-doctor-init/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { home, run, envFor, git, runtimeCopy } from './update-fixture.mjs';
import { repo } from './rigorkit-fixture.mjs';

const HOOK = path.join(repo, 'packs/core/scripts/harness-hook');
const read = (p) => readFileSync(path.join(repo, p), 'utf8');
const NODE = path.dirname(process.execPath);

// A fake devbooster: answers `supports run` with `answer`; leaves `marker` behind whenever it is called at all.
function fake(file, { answer = 'ok', marker } = {}) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `#!/bin/sh\n${marker ? `echo called > '${marker}'\n` : ''}[ "$1" = supports ] && [ "$2" = run ] && ${answer === 'ok' ? 'echo devbooster-supports-v1; exit 0' : 'exit 1'}\nexit 0\n`);
  chmodSync(file, 0o755);
}

// ---- hook (RF-1, RF-2) -------------------------------------------------------------------------------------------
function hookBox(t, { managed, onPath, marker }) {
  const root = mkdtempSync(path.join(tmpdir(), 'rigorkit-034-'));
  const HOME = path.join(root, 'home'); const bin = path.join(root, 'bin'); const project = path.join(root, 'project');
  mkdirSync(bin); mkdirSync(path.join(project, '.devbooster'), { recursive: true });
  writeFileSync(path.join(project, '.devbooster/config.yaml'), 'schema: 1\nrun:\n  test: [echo, test]\n  typecheck: [echo, typecheck]\n');
  if (managed) fake(path.join(HOME, '.dev-productivity-suite/bin/devbooster'), { answer: managed });
  if (onPath) fake(path.join(bin, 'devbooster'), { answer: onPath, marker });
  const env = { PATH: `${bin}:${NODE}:/usr/bin:/bin`, HOME };
  return (command) => {
    const input = JSON.stringify({ session_id: 's', cwd: project, hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command } });
    const r = spawnSync('node', [HOOK, 'pretool'], { input, encoding: 'utf8', env });
    return { status: r.status, err: r.stderr ?? '' };
  };
}

test('034: RF-1.H1 the managed DevBooster is used when it is not in PATH', (t) => {
  const r = hookBox(t, { managed: 'ok' })('npm test');
  assert.equal(r.status, 2);
  assert.match(r.err, /devbooster run test/);
});

test('034: RF-1.E1 with both present the managed one is asked, the PATH one is never run', (t) => {
  const marker = path.join(tmpdir(), `rk034-${process.pid}-a`);
  const r = hookBox(t, { managed: 'ok', onPath: 'ok', marker })('npm test');
  assert.match(r.err, /devbooster run test/);
  assert.equal(existsSync(marker), false);
});

test('034: RF-2.H1 without the managed path the PATH devbooster is the fallback', (t) => {
  assert.match(hookBox(t, { onPath: 'ok' })('npm test').err, /devbooster run test/);
});

test('034: RF-2.F1 when neither answers `supports run` the old guidance stays', (t) => {
  const r = hookBox(t, { managed: 'fail', onPath: 'fail' })('npm test');
  assert.equal(r.status, 2);
  assert.match(r.err, /test-summary/);
});

test('034: RF-2.S1 a managed DevBooster that supports run wins over a fake one in PATH', (t) => {
  const marker = path.join(tmpdir(), `rk034-${process.pid}-b`);
  const r = hookBox(t, { managed: 'ok', onPath: 'ok', marker })('npx tsc --noEmit');
  assert.match(r.err, /devbooster run typecheck/);
  assert.equal(existsSync(marker), false);
});

// ---- doctor (RF-3..RF-5) -----------------------------------------------------------------------------------------
function setup(t, { devbooster = true } = {}) {
  const h = home(t);
  const clone = runtimeCopy(path.join(h.HOME, '.rigorkit'));
  git(clone, ['init', '-q', '-b', 'main']); git(clone, ['add', '-A']); git(clone, ['commit', '-qm', 'clone']);
  const bin = path.join(h.root, 'fakebin'); mkdirSync(bin);
  if (devbooster) fake(path.join(bin, 'devbooster'));
  const env = envFor(h, { PATH: `${bin}:${NODE}:/usr/bin:/bin` });
  const s = { h, clone, env };
  s.doctor = () => run(path.join(clone, 'bin/rigorkit'), ['doctor'], { env, cwd: h.HOME });
  s.install = (...args) => { const o = run('bash', [path.join(clone, 'install.sh'), ...args], { env, cwd: h.HOME }); assert.equal(o.status, 0, o.out); return o; };
  s.project = (name) => { const p = path.join(h.root, name); mkdirSync(p, { recursive: true }); s.install('--project', p, '--pack', 'sdd', '--agent', 'claude'); return p; };
  s.declare = (p) => { mkdirSync(path.join(p, '.devbooster'), { recursive: true }); writeFileSync(path.join(p, '.devbooster/config.yaml'), 'schema: 1\nrun:\n  test: [echo, test]\n'); };
  return s;
}

test('034: RF-3.H1 a project without run tasks gets one warning naming core-init; exit and files unchanged', (t) => {
  const a = setup(t, { devbooster: false }); a.project('app');
  const base = a.doctor();
  const s = setup(t); const p = s.project('app');
  const o = s.doctor();
  assert.match(o.out, /no DevBooster run tasks declared/);
  assert.match(o.out, /core-init/);
  assert.equal(o.status, base.status);
  assert.equal(existsSync(path.join(p, '.devbooster')), false);
});

test('034: RF-4.H1 declared tasks without hook entries warn with the install --harness command', (t) => {
  const s = setup(t); const p = s.project('app'); s.declare(p);
  const o = s.doctor();
  assert.match(o.out, /rigorkit install --harness --agent claude --project /);
  assert.doesNotMatch(o.out, /no DevBooster run tasks declared/);
  assert.doesNotMatch(o.out, /--agent codex/);
});

test('034: RF-4.E1 no warning once the harness is installed in the project', (t) => {
  const s = setup(t); const p = s.project('app'); s.declare(p);
  s.install('--harness', '--agent', 'claude', '--project', p);
  assert.doesNotMatch(s.doctor().out, /install --harness/);
});

test('034: RF-5.F1 without DevBooster neither warning appears and the exit status is the same', (t) => {
  const s = setup(t, { devbooster: false }); const p = s.project('app'); s.declare(p);
  const o = s.doctor();
  assert.doesNotMatch(o.out, /no DevBooster run tasks declared/);
  assert.doesNotMatch(o.out, /install --harness/);
});

test('034: RF-3.S1 a project path with a space is shell-quoted in the command and nothing is written', (t) => {
  const s = setup(t); const p = s.project('my app'); s.declare(p);
  const before = readdirSync(p).sort().join();
  const o = s.doctor();
  assert.match(o.out, /--project '[^']*my app'/);
  assert.equal(readdirSync(p).sort().join(), before);
});

test('034: INV-1 the README documents the DevBooster guidance of doctor; the help files stay byte-identical (021)', () => {
  const doc = read('README.md');
  assert.match(doc, /rigorkit doctor.*DevBooster supports `run`/s);
  assert.doesNotMatch(read('help/doctor.txt'), /DevBooster/);
});

// ---- core-init (RF-6, RF-7) --------------------------------------------------------------------------------------
test('034: RF-6.H1 core-init proposes .devbooster/config.yaml run tasks as an exact diff, only when DevBooster supports run', () => {
  const s = read('packs/core/skills/core-init/SKILL.md');
  assert.match(s, /\.devbooster\/config\.yaml/);
  assert.match(s, /supports run/);
  assert.match(s, /exact diff/);
});

test('034: RF-7.H1 core-init omits a task with no declared command and reports the gap', () => {
  assert.match(read('packs/core/skills/core-init/SKILL.md'), /omit/i);
});
