// 025-claude-code-harness B4 — `harness-hook stop`: the end-of-turn gate and the status of the active changes (RF-7..RF-12).
// Temporary Git projects with a fake rule engine on PATH and a temporary TMPDIR for the retry counter.
// RF-IDs refer to specs/changes/025-claude-code-harness/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { repo } from './rigorkit-fixture.mjs';

const HOOK = path.join(repo, 'packs/core/scripts/harness-hook');
const BASE_PATH = `${path.dirname(process.execPath)}:/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin`;

function temp(t) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'rigorkit-025s-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function git(cwd, args) {
  return execFileSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args], {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
  }).trim();
}
function fakeEngine(t) {
  const home = temp(t);
  const bin = path.join(home, 'bin');
  mkdirSync(bin);
  const file = path.join(bin, 'devbooster');
  writeFileSync(file, `#!/bin/sh
if [ "$1" = supports ]; then [ "$2" = check ] && echo devbooster-supports-v1 && exit 0; exit 1; fi
if [ "$1" = check ]; then shift; printf '%s\\n' "$*" > "$FAKE_ARGS"; printf '%s' "$FAKE_OUT"; printf '%s' "$FAKE_ERR" >&2; exit "$FAKE_STATUS"; fi
exit 2
`);
  chmodSync(file, 0o755);
  return { bin, args: path.join(home, 'args.txt') };
}
const finding = (over = {}) => ({ rule: 'naming-hooks', severity: 'blocker', file: 'src/a.ts', line: 3, message: 'bad name', introduced: true, ...over });
const report = (findings) => JSON.stringify({ schema: 1, findings, summary: {} });

// A project the hook runs in; `call` runs the hook once with the given engine answer.
function setup(t, { rules = true, isRepo = true, specs = {}, engine = true } = {}) {
  const project = temp(t);
  const tmp = temp(t);
  const fake = fakeEngine(t);
  if (isRepo) git(project, ['init', '-q']);
  writeFileSync(path.join(project, 'a.txt'), 'x\n');
  if (rules) { mkdirSync(path.join(project, '.devbooster')); writeFileSync(path.join(project, '.devbooster/config.yaml'), 'schema: 1\n'); }
  for (const [rel, content] of Object.entries(specs)) { mkdirSync(path.dirname(path.join(project, rel)), { recursive: true }); writeFileSync(path.join(project, rel), content); }
  if (isRepo) git(project, ['add', '-A']);
  const call = ({ findings = [], status = 0, err = '', session = 'sess1', out, env = {} } = {}) => {
    const input = JSON.stringify({ session_id: session, cwd: project, hook_event_name: 'Stop', stop_hook_active: false });
    const r = spawnSync('node', [HOOK, 'stop'], {
      cwd: project, input, encoding: 'utf8',
      env: { PATH: engine ? `${fake.bin}:${BASE_PATH}` : BASE_PATH, HOME: '/nonexistent', TMPDIR: tmp, GIT_CONFIG_GLOBAL: '/dev/null', FAKE_OUT: out ?? report(findings), FAKE_ERR: err, FAKE_STATUS: String(status), FAKE_ARGS: fake.args, ...env },
    });
    let json = null;
    try { json = JSON.parse((r.stdout ?? '').trim()); } catch { /* no JSON output */ }
    return { status: r.status, out: r.stdout ?? '', err: r.stderr ?? '', json };
  };
  return { project, tmp, fake, call };
}
const blocks = (r) => r.json?.decision === 'block';
const message = (r) => `${r.json?.systemMessage ?? ''}${r.json?.reason ?? ''}`;
const BLOCKER = { findings: [finding()], status: 1 };
const approved = '> Status: approved · Tier: story\n';
const draft = '> Status: draft · Tier: story\n';

test('025: RF-7.H1 a blocker keeps the agent working and the findings are the reason', (t) => {
  const r = setup(t).call(BLOCKER);
  assert.equal(r.status, 0, r.err);
  assert.equal(blocks(r), true);
  assert.match(r.json.reason, /naming-hooks/);
  assert.match(r.json.reason, /src\/a\.ts:3/);
});

test('025: RF-7.E1 every finding is in the reason', (t) => {
  const r = setup(t).call({ findings: [finding(), finding({ rule: 'naming-types', file: 'src/b.ts', line: 7 }), finding({ rule: 'naming-stores', file: 'src/c.ts', line: 9 })], status: 1 });
  for (const needle of ['src/a.ts:3', 'src/b.ts:7', 'src/c.ts:9']) assert.match(r.json.reason, new RegExp(needle.replace('.', '\\.')));
});

test('025: RF-7.F1 control characters from a finding reach the output escaped', (t) => {
  const r = setup(t).call({ findings: [finding({ message: 'bad \u001b[31m text' })], status: 1 });
  assert.equal(r.out.includes('\u001b'), false);
  assert.equal(blocks(r), true);
});

test('025: RF-8.H1 after three retries with blockers left the agent finishes with an explicit notice', (t) => {
  const s = setup(t);
  for (let i = 1; i <= 3; i += 1) assert.equal(blocks(s.call(BLOCKER)), true, `retry ${i}`);
  const fourth = s.call(BLOCKER);
  assert.equal(blocks(fourth), false);
  assert.match(fourth.json?.systemMessage ?? '', /blockers remain/i);
});

test('025: RF-8.E1 a fix before the limit finishes with no notice and resets the count', (t) => {
  const s = setup(t);
  assert.equal(blocks(s.call(BLOCKER)), true);
  assert.equal(blocks(s.call(BLOCKER)), true);
  const clean = s.call({ findings: [], status: 0 });
  assert.equal(blocks(clean), false);
  assert.doesNotMatch(message(clean), /blockers remain/i);
  for (let i = 1; i <= 3; i += 1) assert.equal(blocks(s.call(BLOCKER)), true, `after reset, retry ${i}`);
});

test('025: RF-8.F1 a counter that cannot be read or written never blocks and gives a one-line notice', (t) => {
  const s = setup(t);
  const notDir = path.join(s.tmp, 'file');
  writeFileSync(notDir, 'x');
  const r = s.call({ ...BLOCKER, env: { TMPDIR: notDir } });
  assert.equal(r.status, 0);
  assert.equal(blocks(r), false);
  assert.ok((r.json?.systemMessage ?? '').trim().length > 0);
  assert.equal(r.json.systemMessage.trim().split('\n').length, 1);
});

test('025: RF-9.H1 without an engine or rules the agent finishes and one line gives the reason', (t) => {
  const noEngine = setup(t, { engine: false }).call({});
  assert.equal(noEngine.status, 0);
  assert.equal(blocks(noEngine), false);
  assert.match(noEngine.json?.systemMessage ?? '', /rules-check/);
  const noRules = setup(t, { rules: false }).call({});
  assert.equal(blocks(noRules), false);
  assert.match(noRules.json?.systemMessage ?? '', /rules-check/);
});

test('025: RF-9.E1 only warnings finish and are shown', (t) => {
  const r = setup(t).call({ findings: [finding({ severity: 'warn' })], status: 0 });
  assert.equal(blocks(r), false);
  assert.match(r.json?.systemMessage ?? '', /warn/i);
});

test('025: RF-9.F1 an engine error finishes and its line is shown', (t) => {
  const r = setup(t).call({ out: '', err: 'config exploded\n', status: 2 });
  assert.equal(blocks(r), false);
  assert.match(r.json?.systemMessage ?? '', /config exploded/);
});

test('025: RF-10.H1 an old blocker counts and the check runs with no base', (t) => {
  const s = setup(t);
  const r = s.call({ findings: [finding({ introduced: false })], status: 1 });
  assert.equal(blocks(r), true);
  assert.equal(readFileSync(s.fake.args, 'utf8').trim(), '--format json');
});

test('025: RF-10.E1 a blocker downgraded by the project rules does not keep the agent working', (t) => {
  const r = setup(t).call({ findings: [finding({ severity: 'warn' })], status: 0 });
  assert.equal(r.status, 0, r.err);
  assert.equal(blocks(r), false);
});

test('025: RF-10.F1 outside a Git repository the agent finishes with the one-line reason', (t) => {
  const r = setup(t, { isRepo: false }).call({});
  assert.equal(r.status, 0);
  assert.equal(blocks(r), false);
  assert.ok((r.json?.systemMessage ?? '').length > 0);
});

test('025: RF-11.H1 an active change shows one line with its identifier and state', (t) => {
  const r = setup(t, { specs: { 'specs/changes/001-foo/spec.md': approved, 'specs/changes/001-foo/tasks.md': '- [ ] T1. work\n' } }).call({});
  assert.equal(blocks(r), false);
  assert.match(r.json?.systemMessage ?? '', /001-foo\b.*\b(defined|in-progress)/);
});

test('025: RF-11.E1 without an active change there is no line', (t) => {
  const r = setup(t, { specs: { 'specs/archive/001-old/spec.md': approved } }).call({});
  assert.equal(r.status, 0, r.err);
  assert.doesNotMatch(message(r), /001-old/);
});

test('025: RF-11.F1 a project without a specs folder shows no line and no error', (t) => {
  const r = setup(t).call({});
  assert.equal(r.status, 0);
  assert.doesNotMatch(r.err, /spec-status/);
});

test('025: RF-11.S1 a change name with control characters is shown escaped', (t) => {
  const r = setup(t, { specs: { 'specs/changes/002-\u001b[31mred/spec.md': approved, 'specs/changes/002-\u001b[31mred/tasks.md': '- [ ] T1\n' } }).call({});
  assert.equal(r.status, 0, r.err);
  assert.match(message(r), /002-/);
  assert.equal(r.out.includes('\u001b'), false);
});

test('025: RF-12.H1 done tasks with a spec that is not approved keep the agent working', (t) => {
  const r = setup(t, { specs: { 'specs/changes/003-bar/spec.md': draft, 'specs/changes/003-bar/tasks.md': '- [x] T1. done\n- [ ] T2. open\n' } }).call({});
  assert.equal(blocks(r), true);
  assert.match(r.json.reason, /003-bar/);
  assert.match(r.json.reason, /not approved/i);
});

test('025: RF-12.E1 the same condition after three retries finishes with the notice', (t) => {
  const s = setup(t, { specs: { 'specs/changes/003-bar/spec.md': draft, 'specs/changes/003-bar/tasks.md': '- [x] T1. done\n' } });
  for (let i = 1; i <= 3; i += 1) assert.equal(blocks(s.call({})), true, `retry ${i}`);
  const fourth = s.call({});
  assert.equal(blocks(fourth), false);
  assert.ok((fourth.json?.systemMessage ?? '').length > 0);
});

test('025: RF-12.F1 a spec without a status line is not treated as approved', (t) => {
  const r = setup(t, { specs: { 'specs/changes/004-baz/spec.md': '# Spec 004\n', 'specs/changes/004-baz/tasks.md': '- [x] T1. done\n' } }).call({});
  assert.equal(blocks(r), true);
});

test('025: RF-12.H2 an approved spec with done tasks does not keep the agent working', (t) => {
  const r = setup(t, { specs: { 'specs/changes/005-ok/spec.md': approved, 'specs/changes/005-ok/tasks.md': '- [x] T1. done\n' } }).call({});
  assert.equal(r.status, 0, r.err);
  assert.equal(blocks(r), false);
});

test('025: INV-4 a session id with path characters never makes the counter leave its directory', (t) => {
  const s = setup(t);
  const r = s.call({ ...BLOCKER, session: '../../escape' });
  assert.equal(r.status, 0);
  assert.equal(existsSync(path.join(s.tmp, '..', 'escape')), false);
  assert.equal(readdirSync(path.dirname(s.tmp)).includes('escape'), false);
});

test('025: INV-5 invalid input or an internal failure ends with exit 0', (t) => {
  const s = setup(t);
  const r = spawnSync('node', [HOOK, 'stop'], { cwd: s.project, input: 'not json', encoding: 'utf8', env: { PATH: BASE_PATH, HOME: '/nonexistent', TMPDIR: s.tmp } });
  assert.equal(r.status, 0);
  const none = spawnSync('node', [HOOK, 'unknown-mode'], { cwd: s.project, input: '{}', encoding: 'utf8', env: { PATH: BASE_PATH, HOME: '/nonexistent', TMPDIR: s.tmp } });
  assert.equal(none.status, 0);
});
