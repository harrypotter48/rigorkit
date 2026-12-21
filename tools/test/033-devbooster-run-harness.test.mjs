// 033-devbooster-run-harness — hook redirect to `devbooster run`, config, and removed approval waits (RF-1..RF-8).
// RF-IDs refer to specs/changes/033-devbooster-run-harness/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { repo } from './rigorkit-fixture.mjs';

const HOOK = path.join(repo, 'packs/core/scripts/harness-hook');
const read = (p) => readFileSync(path.join(repo, p), 'utf8');

function sandbox(t, { tasks = ['test', 'build', 'lint', 'typecheck'], devbooster = 'ok' } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'rigorkit-033-'));
  const bin = path.join(root, 'bin'); mkdirSync(bin);
  const project = path.join(root, 'project'); mkdirSync(path.join(project, '.devbooster'), { recursive: true });
  writeFileSync(path.join(project, '.devbooster/config.yaml'), `schema: 1\nrun:\n${tasks.map((x) => `  ${x}: [echo, ${x}]\n`).join('')}`);
  if (devbooster !== 'absent') {
    const fake = path.join(bin, 'devbooster');
    writeFileSync(fake, `#!/bin/sh\n[ "$1" = supports ] && [ "$2" = run ] && ${devbooster === 'ok' ? 'echo devbooster-supports-v1; exit 0' : 'exit 1'}\nexit 0\n`);
    chmodSync(fake, 0o755);
  }
  const env = { PATH: `${bin}:${path.dirname(process.execPath)}:/usr/bin:/bin`, HOME: path.join(root, 'home') };
  return { project, env };
}
function pre(sb, command, raw) {
  const input = raw ?? JSON.stringify({ session_id: 's1', cwd: sb.project, hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command } });
  const r = spawnSync('node', [HOOK, 'pretool'], { input, encoding: 'utf8', env: sb.env });
  return { status: r.status, err: r.stderr ?? '' };
}

test('033: RF-1.H1 raw test, build, lint and typecheck name `devbooster run <task>` when declared', (t) => {
  const sb = sandbox(t);
  for (const [cmd, task] of [['npm test', 'test'], ['npx vitest', 'test'], ['npm run build', 'build'], ['npx eslint .', 'lint'], ['npx tsc --noEmit', 'typecheck']]) {
    const r = pre(sb, cmd);
    assert.equal(r.status, 2, cmd);
    assert.match(r.err, new RegExp(`devbooster run ${task}`), cmd);
  }
});

test('033: RF-1.E1 `devbooster run test` itself is allowed', (t) => {
  assert.equal(pre(sandbox(t), 'devbooster run test').status, 0);
});

test('033: RF-1.F1 malformed hook input still exits 0', (t) => {
  assert.equal(pre(sandbox(t), '', '{not json').status, 0);
});

test('033: RF-1.S1 a raw test hidden in a substitution is redirected, never executed', (t) => {
  const r = pre(sandbox(t), 'echo $(npm test)');
  assert.equal(r.status, 2);
  assert.match(r.err, /devbooster run test/);
});

test('033: RF-2.H1 an undeclared task keeps the first-error guidance', (t) => {
  const r = pre(sandbox(t, { tasks: ['test'] }), 'npm run build');
  assert.equal(r.status, 2);
  assert.match(r.err, /first-error/);
  assert.doesNotMatch(r.err, /devbooster run/);
});

test('033: RF-2.E1 without DevBooster the test-summary guidance stays', (t) => {
  const r = pre(sandbox(t, { devbooster: 'absent' }), 'npm test');
  assert.equal(r.status, 2);
  assert.match(r.err, /test-summary/);
});

test('033: RF-2.F1 when `supports run` fails the old guidance is given, no crash', (t) => {
  const r = pre(sandbox(t, { devbooster: 'fail' }), 'npx eslint .');
  assert.equal(r.status, 2);
  assert.match(r.err, /first-error/);
});

test('033: RF-2.S1 a config that declares another task does not redirect', (t) => {
  const r = pre(sandbox(t, { tasks: ['lint'] }), 'npm test');
  assert.equal(r.status, 2);
  assert.match(r.err, /test-summary/);
});

test('033: RF-3.H1 the repo declares its test command for DevBooster', () => {
  const cfg = read('.devbooster/config.yaml');
  assert.match(cfg, /^schema: 1$/m);
  assert.match(cfg, /^run:\s*$/m);
  assert.match(cfg, /^\s+test:\s*\[/m);
});

test('033: RF-4.H1 verification takes evidence from `devbooster run`', () => {
  assert.match(read('packs/sdd/skills/sdd-verify/SKILL.md'), /devbooster run/);
});

test('033: RF-5.H1 sdd-tests runs red with DevBooster and no longer stops for commit approval', () => {
  const s = read('packs/sdd/skills/sdd-tests/SKILL.md');
  assert.match(s, /devbooster run test/);
  assert.doesNotMatch(s, /STOP for commit approval/);
  assert.match(s, /test\(red\)/);
});

test('033: RF-6.F1 sdd-tests still rejects structural failures and requires an assertion failure naming a scenario', () => {
  const s = read('packs/sdd/skills/sdd-tests/SKILL.md');
  assert.match(s, /Import\/config\/module errors are structural/);
  assert.match(s, /assertion/i);
});

test('033: RF-7.H1 sdd-implement amends frozen tests with a cited test(amend), without prior owner approval', () => {
  const s = read('packs/sdd/skills/sdd-implement/SKILL.md');
  assert.match(s, /test\(amend\)/);
  assert.doesNotMatch(s, /separate approved test\(amend\)/);
});

test('033: RF-7.S1 the integrity check still fails on an uncited frozen-test change', () => {
  const s = read('packs/sdd/skills/sdd-init/scripts/factory-checks.mjs');
  assert.match(s, /without a cited test\(amend\)/);
  assert.doesNotMatch(s, /requires approved amendment/);
});

test('033: RF-8.H1 plan and tasks no longer wait for owner approval', () => {
  assert.doesNotMatch(read('packs/sdd/skills/sdd-plan/SKILL.md'), /Owner approves HOW/);
  assert.doesNotMatch(read('packs/sdd/skills/sdd-tasks/SKILL.md'), /Owner approves HOW/);
});

test('033: RF-8.F1 the spec gate stays: plan still requires the approved spec', () => {
  assert.match(read('packs/sdd/skills/sdd-plan/SKILL.md'), /owner approval; otherwise return to spec gate/);
});
