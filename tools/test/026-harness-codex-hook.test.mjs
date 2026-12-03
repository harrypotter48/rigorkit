// 026-codex-opencode-harness B3 — `harness-hook` with the JSON Codex sends (RF-4).
// Inputs are built from the Codex hooks docs (read 2026-12-01); no Codex is run.
// RF-IDs refer to specs/changes/026-codex-opencode-harness/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { repo } from './rigorkit-fixture.mjs';

const HOOK = path.join(repo, 'packs/core/scripts/harness-hook');
const NODE_DIR = path.dirname(process.execPath);
const BASE_PATH = `${NODE_DIR}:/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin`;

function temp(t) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'rigorkit-026h-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
// Codex PreToolUse input: common fields plus tool_name, tool_input and tool_use_id.
const codexPre = (tool, command) => JSON.stringify({ session_id: 'c1', cwd: '/tmp', hook_event_name: 'PreToolUse', model: 'gpt-5', turn_id: 't1', permission_mode: 'on-request', tool_name: tool, tool_input: { command }, tool_use_id: 'u1' });
function pre(input) {
  const r = spawnSync('node', [HOOK, 'pretool'], { input, encoding: 'utf8', env: { PATH: `${NODE_DIR}:/usr/bin:/bin`, HOME: '/nonexistent' } });
  return { status: r.status, err: r.stderr ?? '' };
}

test('026: RF-4.H1 a Codex PreToolUse input for Bash with git push is refused in one line', () => {
  const r = pre(codexPre('Bash', 'git push origin main'));
  assert.equal(r.status, 2);
  assert.equal(r.err.trim().split('\n').length, 1);
  assert.doesNotMatch(r.err, /origin/);
});

test('026: RF-4.F1 a Codex input with fields the hook does not know ends with exit 0', () => {
  const input = JSON.stringify({ session_id: 'c1', cwd: '/tmp', hook_event_name: 'PreToolUse', surprise: { nested: [1, 2] }, tool_name: 'Bash', tool_input: { command: 'ls', extra: true }, tool_use_id: 'u1' });
  assert.equal(pre(input).status, 0);
});

test('026: RF-4.S1 a Codex PreToolUse input for a tool other than Bash is not judged', () => {
  assert.equal(pre(codexPre('apply_patch', 'git push')).status, 0);
  assert.equal(pre(codexPre('WebSearch', 'git push')).status, 0);
});

test('026: RF-4.E1 a Codex Stop input with a blocker gets the block decision with the findings', (t) => {
  const project = temp(t);
  const tmp = temp(t);
  const bin = path.join(temp(t), 'bin');
  mkdirSync(bin);
  writeFileSync(path.join(bin, 'devbooster'), `#!/bin/sh
if [ "$1" = supports ]; then [ "$2" = check ] && echo devbooster-supports-v1 && exit 0; exit 1; fi
if [ "$1" = check ]; then printf '%s' "$FAKE_OUT"; exit 1; fi
exit 2
`);
  chmodSync(path.join(bin, 'devbooster'), 0o755);
  const git = (args) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], { cwd: project, stdio: 'ignore', env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' } });
  git(['init', '-q']);
  mkdirSync(path.join(project, '.devbooster'));
  writeFileSync(path.join(project, '.devbooster/config.yaml'), 'schema: 1\n');
  writeFileSync(path.join(project, 'a.txt'), 'x\n');
  git(['add', '-A']);
  const finding = { rule: 'naming-hooks', severity: 'blocker', file: 'src/a.ts', line: 3, message: 'bad name', introduced: true };
  // Codex Stop input: common fields plus stop_hook_active and last_assistant_message.
  const input = JSON.stringify({ session_id: 'c1', cwd: project, hook_event_name: 'Stop', model: 'gpt-5', turn_id: 't1', permission_mode: 'on-request', stop_hook_active: false, last_assistant_message: 'done' });
  const r = spawnSync('node', [HOOK, 'stop'], { cwd: project, input, encoding: 'utf8', env: { PATH: `${bin}:${BASE_PATH}`, HOME: '/nonexistent', TMPDIR: tmp, GIT_CONFIG_GLOBAL: '/dev/null', FAKE_OUT: JSON.stringify({ schema: 1, findings: [finding], summary: {} }) } });
  assert.equal(r.status, 0, r.stderr);
  const json = JSON.parse(r.stdout.trim());
  assert.equal(json.decision, 'block');
  assert.match(json.reason, /naming-hooks/);
  assert.match(json.reason, /src\/a\.ts:3/);
});
