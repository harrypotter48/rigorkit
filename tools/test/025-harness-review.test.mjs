// 025-claude-code-harness AMEND-025-A — tests for the defects the independent review found in B1..B4.
// Added in a separate file; no assertion of the three original 025 test files changes.
// RF-IDs refer to specs/changes/025-claude-code-harness/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { home, run, envFor, runtimeCopy } from './update-fixture.mjs';
import { repo } from './rigorkit-fixture.mjs';

const HOOK = path.join(repo, 'packs/core/scripts/harness-hook');
const TOOL = path.join(repo, 'lib/harness-settings.mjs');
const MARK = 'rigorkit script harness-hook';
const NODE_DIR = path.dirname(process.execPath);
const BASE_PATH = `${NODE_DIR}:/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin`;

function temp(t) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'rigorkit-025r-')));
  t.after(() => { try { execFileSync('chmod', ['-R', 'u+rwX', dir]); } catch { /* already gone */ } rmSync(dir, { recursive: true, force: true }); });
  return dir;
}

// ---- pretool ---------------------------------------------------------------
function pre(command) {
  const input = JSON.stringify({ session_id: 's1', cwd: '/tmp', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command } });
  const r = spawnSync('node', [HOOK, 'pretool'], { input, encoding: 'utf8', env: { PATH: `${NODE_DIR}:/usr/bin:/bin`, HOME: '/nonexistent' } });
  return { status: r.status, err: r.stderr ?? '' };
}
const refused = (c) => pre(c).status === 2;
const allowed = (c) => pre(c).status === 0;

test('025: RF-14.E3 the short -n flag, alone or inside a cluster, counts as --no-verify', () => {
  for (const c of ['git commit -n -m "feat: x"', 'git commit -nm "feat: x"', 'git commit -anm "feat: x"']) assert.equal(refused(c), true, c);
  assert.equal(allowed('git commit -n -m "test(red): x"'), true);
  assert.equal(allowed('git commit -am "feat: x"'), true);
});

test('025: RF-13.S2 wrappers, shell keywords and shell -c with flags do not hide a refused command', () => {
  const hidden = ['env -i git push', 'sudo -u x git push', 'nice git push', 'timeout 5 git push', 'xargs git push', 'find . -exec git push {} \\;',
    '{ git push; }', 'if true; then git push; fi', 'for i in 1; do git push; done', 'sh -lc "git push"', 'bash -ec "git merge x"', 'FOO=1 git push'];
  for (const c of hidden) assert.equal(refused(c), true, c);
});

test('025: RF-13.S3 git options that take a value do not hide the subcommand', () => {
  for (const c of ['git --config-env=a=B push', 'git -c core.x=1 push', 'git --git-dir=/x --work-tree=/y merge z']) assert.equal(refused(c), true, c);
});

test('025: RF-18.S1 a command run through a rigorkit tool is still judged for the refusals of git', () => {
  assert.equal(refused('rigorkit script test-summary git push'), true);
  assert.equal(refused('rigorkit script first-error git stash'), true);
  assert.equal(allowed('rigorkit script test-summary yarn test'), true);
});

test('025: INV-4 a comment, a quoted heredoc and an unquoted heredoc are read as the shell reads them', () => {
  assert.equal(refused("echo hi # it's a comment\ngit push"), true);
  assert.equal(refused('cat <<EOF\n$(git push)\nEOF'), true);
  assert.equal(allowed("cat <<'EOF'\n$(git push)\nEOF"), true);
  assert.equal(allowed('echo hi # git push'), true);
});

test('025: RF-15.E2 package-manager option values are skipped and the shorter test commands are refused', () => {
  for (const c of ['pnpm --filter web test', 'npm t', 'yarn jest', 'python -m pytest', 'deno test', 'npm --prefix app test', 'yarn --cwd app test']) assert.equal(refused(c), true, c);
  for (const c of ['pnpm --filter test add x', 'npm install testing-library']) assert.equal(allowed(c), true, c);
});

test('025: INV-5 a command with many heredocs is judged without a noticeable delay', () => {
  const many = Array.from({ length: 2000 }, (_, i) => `cat <<E${i}\nx\nE${i}`).join('\n');
  const started = Date.now();
  assert.equal(pre(many).status, 0);
  assert.ok(Date.now() - started < 8000);
});

// ---- stop ------------------------------------------------------------------
function git(cwd, args) {
  return execFileSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args], {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
  }).trim();
}
function stopSetup(t, specs = {}) {
  const project = temp(t);
  const tmp = temp(t);
  const bin = path.join(temp(t), 'bin');
  mkdirSync(bin);
  writeFileSync(path.join(bin, 'devbooster'), `#!/bin/sh
if [ "$1" = supports ]; then [ "$2" = check ] && echo devbooster-supports-v1 && exit 0; exit 1; fi
if [ "$1" = check ]; then cat "$FAKE_FILE"; exit "$FAKE_STATUS"; fi
exit 2
`);
  chmodSync(path.join(bin, 'devbooster'), 0o755);
  git(project, ['init', '-q']);
  writeFileSync(path.join(project, 'a.txt'), 'x\n');
  mkdirSync(path.join(project, '.devbooster'));
  writeFileSync(path.join(project, '.devbooster/config.yaml'), 'schema: 1\n');
  for (const [rel, content] of Object.entries(specs)) { mkdirSync(path.dirname(path.join(project, rel)), { recursive: true }); writeFileSync(path.join(project, rel), content); }
  git(project, ['add', '-A']);
  const call = ({ findings = [], status = 0, session = 'sess1' } = {}) => {
    const input = JSON.stringify({ session_id: session, cwd: project, hook_event_name: 'Stop', stop_hook_active: false });
    // AMEND-025-D: the report goes through a file; an environment variable over 128 KiB cannot start a process on Linux.
    const report = path.join(path.dirname(bin), 'report.json');
    writeFileSync(report, JSON.stringify({ schema: 1, findings, summary: {} }));
    const r = spawnSync('node', [HOOK, 'stop'], {
      cwd: project, input, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024,
      env: { PATH: `${bin}:${BASE_PATH}`, HOME: '/nonexistent', TMPDIR: tmp, GIT_CONFIG_GLOBAL: '/dev/null', FAKE_FILE: report, FAKE_STATUS: String(status) },
    });
    let json = null;
    try { json = JSON.parse((r.stdout ?? '').trim()); } catch { /* no JSON output */ }
    return { status: r.status, out: r.stdout ?? '', json };
  };
  return { project, call };
}
const finding = (over = {}) => ({ rule: 'naming-hooks', severity: 'blocker', file: 'src/a.ts', line: 3, message: 'bad name', introduced: true, ...over });
const BLOCKER = { findings: [finding()], status: 1 };
const blocks = (r) => r.json?.decision === 'block';

test('025: RF-7.E2 a very large rule report is not dropped and the reason stays short', (t) => {
  const findings = Array.from({ length: 3000 }, (_, i) => finding({ file: `src/f${i}.ts`, line: i + 1 }));
  const r = stopSetup(t).call({ findings, status: 1 });
  assert.equal(r.status, 0);
  assert.equal(blocks(r), true);
  assert.ok(r.json.reason.split('\n').length <= 70, `${r.json.reason.split('\n').length} lines`);
  assert.match(r.json.reason, /src\/f0\.ts/);
});

test('025: RF-8.S1 after the limit the agent keeps finishing until a clean run resets the count', (t) => {
  const s = stopSetup(t);
  for (let i = 1; i <= 3; i += 1) assert.equal(blocks(s.call(BLOCKER)), true, `retry ${i}`);
  for (let i = 0; i < 3; i += 1) assert.equal(blocks(s.call(BLOCKER)), false, `released ${i}`);
  assert.equal(blocks(s.call({ findings: [], status: 0 })), false);
  assert.equal(blocks(s.call(BLOCKER)), true);
});

const spec = (line) => `${line}\n`;
const done = '- [x] T1. done\n';
const specCase = (t, header) => stopSetup(t, { 'specs/changes/007-x/spec.md': spec(header), 'specs/changes/007-x/tasks.md': done }).call({});

test('025: RF-12.E2 a status line in Spanish or a state after approval is not treated as not approved', (t) => {
  for (const header of ['> Estado: aprobada', '> Status: implementation reviewed', '> Status: delivered', '> Status: approved', '> Estado: en construcción']) {
    assert.equal(blocks(specCase(t, header)), false, header);
  }
});

test('025: RF-12.E3 draft states in either language keep the agent working', (t) => {
  for (const header of ['> Status: draft', '> Estado: borrador', '> Status: proposed', '> Status: clarifying']) {
    assert.equal(blocks(specCase(t, header)), true, header);
  }
});

test('025: RF-11.E2 an archived change is not listed as active', (t) => {
  const r = stopSetup(t, { 'specs/archive/008-old/spec.md': '> Status: archived\n', 'specs/archive/008-old/tasks.md': done }).call({});
  assert.equal(blocks(r), false);
  assert.doesNotMatch(r.out, /008-old/);
});

// ---- settings tool and installer ------------------------------------------
const tool = (args) => run('node', [TOOL, ...args], { env: { PATH: `${NODE_DIR}:${process.env.PATH}` } });
const settingsPath = (project) => path.join(project, '.claude/settings.json');
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

test('025: RF-5.E2 removal takes only the rigorkit hook out of a group the user shares', (t) => {
  const project = temp(t);
  const mine = { type: 'command', command: 'echo mine' };
  mkdirSync(path.join(project, '.claude'));
  writeFileSync(settingsPath(project), JSON.stringify({ hooks: { Stop: [{ hooks: [mine, { type: 'command', command: `"$HOME"/.rigorkit/bin/${MARK} stop` }] }] } }));
  assert.equal(tool(['remove', '--project', project]).status, 0);
  assert.deepEqual(readJson(settingsPath(project)).hooks, { Stop: [{ hooks: [mine] }] });
});

test('025: RF-2.F2 a .claude that is a file gives a clean error and nothing changes', (t) => {
  const project = temp(t);
  writeFileSync(path.join(project, '.claude'), 'not a folder');
  const r = tool(['apply', '--project', project]);
  assert.equal(r.status, 1);
  assert.match(r.out, /^error: /m);
  assert.equal(readFileSync(path.join(project, '.claude'), 'utf8'), 'not a folder');
});

test('025: RF-2.S1 a settings link that stays inside the project is written through', (t) => {
  const project = temp(t);
  mkdirSync(path.join(project, '.claude'));
  mkdirSync(path.join(project, 'shared'));
  writeFileSync(path.join(project, 'shared/settings.json'), '{}\n');
  symlinkSync('../shared/settings.json', settingsPath(project));
  assert.equal(tool(['apply', '--project', project]).status, 0);
  assert.equal(path.relative(project, realpathSync(settingsPath(project))), path.join('shared', 'settings.json'));
  assert.ok(readFileSync(path.join(project, 'shared/settings.json'), 'utf8').includes(MARK));
});

function installSetup(t) {
  const h = home(t);
  const clone = runtimeCopy(path.join(h.HOME, '.rigorkit'));
  const project = path.join(h.root, 'project');
  mkdirSync(path.join(project, '.claude'), { recursive: true });
  const install = (args) => run('bash', [path.join(clone, 'install.sh'), ...args], { env: { ...envFor(h), PATH: `${NODE_DIR}:${process.env.PATH}` }, cwd: h.HOME });
  return { project, install };
}

test('025: RF-1.F2 packs with --harness and invalid settings are refused before anything is written', (t) => {
  const s = installSetup(t);
  writeFileSync(settingsPath(s.project), '{ not json');
  const r = s.install(['--pack', 'core', '--agent', 'claude', '--project', s.project, '--harness']);
  assert.notEqual(r.status, 0);
  assert.equal(existsSync(path.join(s.project, '.claude/skills')), false);
  assert.equal(readFileSync(settingsPath(s.project), 'utf8'), '{ not json');
});

test('025: RF-3.E2 options that would be ignored are refused', (t) => {
  const s = installSetup(t);
  const a = s.install(['--harness', '--uninstall-rules', '--agent', 'claude', '--project', s.project]);
  assert.notEqual(a.status, 0);
  const b = s.install(['--harness', '--with-devbooster', '--agent', 'claude', '--project', s.project]);
  assert.notEqual(b.status, 0);
  assert.equal(existsSync(settingsPath(s.project)), false);
});
