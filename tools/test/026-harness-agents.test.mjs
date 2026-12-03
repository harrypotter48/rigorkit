// 026-codex-opencode-harness B1 — the settings tool for Codex and OpenCode (RF-1, RF-2, RF-5, RF-6, RF-7, RF-8).
// Temp project directories and a fake `opencode` on PATH; never touches the real HOME or the network.
// RF-IDs refer to specs/changes/026-codex-opencode-harness/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { run } from './update-fixture.mjs';
import { repo } from './rigorkit-fixture.mjs';

const TOOL = path.join(repo, 'lib/harness-settings.mjs');
const MARK = 'rigorkit script harness-hook';
const NODE_DIR = path.dirname(process.execPath);

function temp(t) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'rigorkit-026-')));
  t.after(() => { try { execFileSync('chmod', ['-R', 'u+rwX', dir]); } catch { /* already gone */ } rmSync(dir, { recursive: true, force: true }); });
  return dir;
}
// A folder with an `opencode` that prints the given version line; null = no opencode at all.
function fakeBin(t, versionLine) {
  const bin = path.join(temp(t), 'bin');
  mkdirSync(bin);
  if (versionLine !== null) {
    writeFileSync(path.join(bin, 'opencode'), `#!/bin/sh\nif [ "$1" = --version ]; then echo '${versionLine}'; exit 0; fi\nexit 1\n`);
    chmodSync(path.join(bin, 'opencode'), 0o755);
  }
  return bin;
}
const BASE_PATH = `${NODE_DIR}:/usr/bin:/bin`;
const tool = (args, bin) => run('node', [TOOL, ...args], { env: { PATH: bin ? `${bin}:${BASE_PATH}` : BASE_PATH, HOME: '/nonexistent' } });
const hooksPath = (project) => path.join(project, '.codex/hooks.json');
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
function writeJson(file, value) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
}
const owned = (group) => (group.hooks ?? []).some(h => String(h.command ?? '').includes(MARK));
const ownedGroups = (cfg, event) => (cfg.hooks?.[event] ?? []).filter(owned);
const userHook = { hooks: [{ type: 'command', command: 'echo mine' }] };
const RULES = ['git push *', 'git merge *', 'git stash *'].map((resource) => ({ action: 'shell', resource, effect: 'deny' }));
const opencodePath = (project, name = 'opencode.json') => path.join(project, name);

// ---- RF-1 Codex hooks ------------------------------------------------------
test('026: RF-1.H1 the Codex hooks are added next to the user hooks and a backup is kept', (t) => {
  const project = temp(t);
  writeJson(hooksPath(project), { hooks: { Stop: [userHook] } });
  const before = readFileSync(hooksPath(project), 'utf8');
  const r = tool(['apply', '--project', project, '--agents', 'codex']);
  assert.equal(r.status, 0, r.out);
  const after = readJson(hooksPath(project));
  assert.deepEqual(after.hooks.Stop[0], userHook);
  assert.equal(ownedGroups(after, 'Stop').length, 1);
  const pre = ownedGroups(after, 'PreToolUse');
  assert.equal(pre.length, 1);
  assert.equal(pre[0].matcher, 'Bash');
  assert.equal(pre[0].hooks[0].timeout, 10);
  assert.equal(ownedGroups(after, 'Stop')[0].hooks[0].timeout, 120);
  assert.equal(readFileSync(hooksPath(project) + '.rigorkit.bak', 'utf8'), before);
  assert.equal(existsSync(path.join(project, '.claude')), false);
});

test('026: RF-1.E1 without a .codex folder it is created and a second run changes nothing', (t) => {
  const project = temp(t);
  const first = tool(['apply', '--project', project, '--agents', 'codex']);
  assert.equal(first.status, 0, first.out);
  const text = readFileSync(hooksPath(project), 'utf8');
  assert.equal(ownedGroups(JSON.parse(text), 'Stop').length, 1);
  assert.equal(existsSync(hooksPath(project) + '.rigorkit.bak'), false);
  const again = tool(['apply', '--project', project, '--agents', 'codex']);
  assert.equal(again.status, 0, again.out);
  assert.match(again.out, /already current/);
  assert.equal(readFileSync(hooksPath(project), 'utf8'), text);
});

test('026: RF-1.F1 an edited rigorkit entry is replaced, never duplicated', (t) => {
  const project = temp(t);
  assert.equal(tool(['apply', '--project', project, '--agents', 'codex']).status, 0);
  const cfg = readJson(hooksPath(project));
  cfg.hooks.Stop[0].hooks[0].timeout = 5;
  writeJson(hooksPath(project), cfg);
  const r = tool(['apply', '--project', project, '--agents', 'codex']);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /replaced Stop hook/);
  const after = readJson(hooksPath(project));
  assert.equal(ownedGroups(after, 'Stop').length, 1);
  assert.equal(ownedGroups(after, 'Stop')[0].hooks[0].timeout, 120);
});

test('026: RF-1.S1 a user hook on the same event is kept in place on install and on removal', (t) => {
  const project = temp(t);
  writeJson(hooksPath(project), { hooks: { PreToolUse: [userHook], Stop: [userHook] } });
  assert.equal(tool(['apply', '--project', project, '--agents', 'codex']).status, 0);
  assert.equal(tool(['remove', '--project', project, '--agents', 'codex']).status, 0);
  assert.deepEqual(readJson(hooksPath(project)).hooks, { PreToolUse: [userHook], Stop: [userHook] });
});

// ---- RF-2 Codex refusals -----------------------------------------------------
test('026: RF-2.H1 a hooks file that is not valid JSON is refused and left untouched', (t) => {
  const project = temp(t);
  writeJson(hooksPath(project), '{ not json');
  const r = tool(['apply', '--project', project, '--agents', 'codex']);
  assert.equal(r.status, 1);
  assert.match(r.out, /^error: .*valid JSON/m);
  assert.equal(readFileSync(hooksPath(project), 'utf8'), '{ not json');
});

test('026: RF-2.F1 a .codex that is a file gives one clean error and nothing changes', (t) => {
  const project = temp(t);
  writeFileSync(path.join(project, '.codex'), 'not a folder');
  const r = tool(['apply', '--project', project, '--agents', 'codex']);
  assert.equal(r.status, 1);
  assert.match(r.out, /^error: .*\.codex/m);
  assert.equal(readFileSync(path.join(project, '.codex'), 'utf8'), 'not a folder');
});

test('026: RF-2.S1 a hooks file that links outside the project is refused and the target is untouched', (t) => {
  const project = temp(t);
  const outside = path.join(temp(t), 'hooks.json');
  writeFileSync(outside, '{}\n');
  mkdirSync(path.join(project, '.codex'));
  symlinkSync(outside, hooksPath(project));
  const r = tool(['apply', '--project', project, '--agents', 'codex']);
  assert.equal(r.status, 1);
  assert.match(r.out, /^error: .*link/m);
  assert.equal(readFileSync(outside, 'utf8'), '{}\n');
});

// ---- RF-5 OpenCode rules -----------------------------------------------------
test('026: RF-5.H1 the three deny rules are appended to permissions, the other keys stay, a backup is kept', (t) => {
  const project = temp(t);
  const original = { model: 'x', permissions: [{ action: 'shell', resource: 'ls *', effect: 'allow' }], mcp: { a: { type: 'remote' } } };
  writeJson(opencodePath(project), original);
  const before = readFileSync(opencodePath(project), 'utf8');
  const r = tool(['apply', '--project', project, '--agents', 'opencode'], fakeBin(t, 'opencode v2.4.2'));
  assert.equal(r.status, 0, r.out);
  const after = readJson(opencodePath(project));
  assert.equal(after.model, 'x');
  assert.deepEqual(after.mcp, original.mcp);
  assert.deepEqual(after.permissions, [...original.permissions, ...RULES]);
  assert.equal(readFileSync(opencodePath(project) + '.rigorkit.bak', 'utf8'), before);
});

test('026: RF-5.E1 without a config the file is created with only the rules and a second run changes nothing', (t) => {
  const project = temp(t);
  const bin = fakeBin(t, 'opencode v2.4.2');
  const first = tool(['apply', '--project', project, '--agents', 'opencode'], bin);
  assert.equal(first.status, 0, first.out);
  assert.deepEqual(readJson(opencodePath(project)), { permissions: RULES });
  const text = readFileSync(opencodePath(project), 'utf8');
  const again = tool(['apply', '--project', project, '--agents', 'opencode'], bin);
  assert.equal(again.status, 0, again.out);
  assert.match(again.out, /already current/);
  assert.equal(readFileSync(opencodePath(project), 'utf8'), text);
});

test('026: RF-5.F1 an existing opencode.jsonc without comments is the file used, not a second one', (t) => {
  const project = temp(t);
  writeJson(opencodePath(project, 'opencode.jsonc'), { model: 'y' });
  const r = tool(['apply', '--project', project, '--agents', 'opencode'], fakeBin(t, 'opencode v2.4.2'));
  assert.equal(r.status, 0, r.out);
  assert.deepEqual(readJson(opencodePath(project, 'opencode.jsonc')).permissions, RULES);
  assert.equal(existsSync(opencodePath(project)), false);
});

test('026: RF-5.S1 the user allow rules stay in place and unedited', (t) => {
  const project = temp(t);
  const mine = [{ action: 'shell', resource: 'git push *', effect: 'allow' }, { action: 'shell', resource: 'npm *', effect: 'ask' }];
  writeJson(opencodePath(project), { permissions: mine });
  assert.equal(tool(['apply', '--project', project, '--agents', 'opencode'], fakeBin(t, 'opencode v2.4.2')).status, 0);
  const after = readJson(opencodePath(project)).permissions;
  assert.deepEqual(after.slice(0, 2), mine);
  assert.deepEqual(after.slice(2), RULES);
});

// ---- RF-6 OpenCode refusals --------------------------------------------------
test('026: RF-6.H1 OpenCode 1.x is refused with the version and nothing is written', (t) => {
  const project = temp(t);
  const r = tool(['apply', '--project', project, '--agents', 'opencode'], fakeBin(t, '1.9.3'));
  assert.equal(r.status, 1);
  assert.match(r.out, /^error: .*1\.9\.3/m);
  assert.equal(existsSync(opencodePath(project)), false);
});

test('026: RF-6.E1 OpenCode missing or printing no version is refused with the reason', (t) => {
  const project = temp(t);
  const none = tool(['apply', '--project', project, '--agents', 'opencode'], fakeBin(t, null));
  assert.equal(none.status, 1);
  assert.match(none.out, /^error: .*opencode/im);
  const blank = tool(['apply', '--project', project, '--agents', 'opencode'], fakeBin(t, 'hello'));
  assert.equal(blank.status, 1);
  assert.match(blank.out, /^error: /m);
  assert.equal(existsSync(opencodePath(project)), false);
});

test('026: RF-6.F1 a config with comments or invalid JSON is refused and left untouched', (t) => {
  const project = temp(t);
  const text = '{\n  // my model\n  "model": "x"\n}\n';
  writeJson(opencodePath(project), text);
  const bin = fakeBin(t, 'opencode v2.4.2');
  const r = tool(['apply', '--project', project, '--agents', 'opencode'], bin);
  assert.equal(r.status, 1);
  assert.match(r.out, /^error: .*valid JSON/m);
  assert.equal(readFileSync(opencodePath(project), 'utf8'), text);
  writeJson(opencodePath(project), '{ nope');
  const bad = tool(['apply', '--project', project, '--agents', 'opencode'], bin);
  assert.equal(bad.status, 1);
  assert.match(bad.out, /^error: .*valid JSON/m);
});

test('026: RF-6.S1 a permissions value that is an object is refused and left untouched', (t) => {
  const project = temp(t);
  writeJson(opencodePath(project), { permissions: { bash: { 'git push': 'allow' } } });
  const before = readFileSync(opencodePath(project), 'utf8');
  const r = tool(['apply', '--project', project, '--agents', 'opencode'], fakeBin(t, 'opencode v2.4.2'));
  assert.equal(r.status, 1);
  assert.match(r.out, /^error: .*permissions/m);
  assert.equal(readFileSync(opencodePath(project), 'utf8'), before);
});

// ---- RF-7 removal ------------------------------------------------------------
test('026: RF-7.H1 removal takes rigorkit entries out of both files and keeps everything else', (t) => {
  const project = temp(t);
  const bin = fakeBin(t, 'opencode v2.4.2');
  const mine = [{ action: 'shell', resource: 'npm *', effect: 'ask' }];
  writeJson(hooksPath(project), { hooks: { Stop: [userHook] } });
  writeJson(opencodePath(project), { model: 'x', permissions: mine });
  assert.equal(tool(['apply', '--project', project, '--agents', 'codex,opencode'], bin).status, 0);
  const r = tool(['remove', '--project', project, '--agents', 'codex,opencode'], bin);
  assert.equal(r.status, 0, r.out);
  assert.deepEqual(readJson(hooksPath(project)).hooks, { Stop: [userHook] });
  assert.deepEqual(readJson(opencodePath(project)), { model: 'x', permissions: mine });
});

test('026: RF-7.E1 removal with nothing installed says so and writes nothing', (t) => {
  const project = temp(t);
  const r = tool(['remove', '--project', project, '--agents', 'codex,opencode'], fakeBin(t, 'opencode v2.4.2'));
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /nothing to remove/);
  assert.equal(existsSync(hooksPath(project)), false);
  assert.equal(existsSync(opencodePath(project)), false);
});

test('026: RF-7.F1 a dry run of the removal shows it and writes nothing', (t) => {
  const project = temp(t);
  const bin = fakeBin(t, 'opencode v2.4.2');
  assert.equal(tool(['apply', '--project', project, '--agents', 'codex,opencode'], bin).status, 0);
  const codex = readFileSync(hooksPath(project), 'utf8');
  const oc = readFileSync(opencodePath(project), 'utf8');
  const r = tool(['remove', '--project', project, '--agents', 'codex,opencode', '--dry-run'], bin);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /would remove/);
  assert.equal(readFileSync(hooksPath(project), 'utf8'), codex);
  assert.equal(readFileSync(opencodePath(project), 'utf8'), oc);
});

test('026: RF-7.S1 a different user rule for git push is kept; only the identical rule goes', (t) => {
  const project = temp(t);
  const different = { action: 'shell', resource: 'git push origin *', effect: 'ask' };
  writeJson(opencodePath(project), { permissions: [different] });
  const bin = fakeBin(t, 'opencode v2.4.2');
  assert.equal(tool(['apply', '--project', project, '--agents', 'opencode'], bin).status, 0);
  assert.equal(tool(['remove', '--project', project, '--agents', 'opencode'], bin).status, 0);
  assert.deepEqual(readJson(opencodePath(project)).permissions, [different]);
});

// ---- RF-8 all or nothing -----------------------------------------------------
test('026: RF-8.F1 a refused file for one agent means nothing is written for any agent', (t) => {
  const project = temp(t);
  writeJson(opencodePath(project), '{ nope');
  const r = tool(['apply', '--project', project, '--agents', 'claude,codex,opencode'], fakeBin(t, 'opencode v2.4.2'));
  assert.equal(r.status, 1);
  assert.match(r.out, /^error: .*valid JSON/m);
  assert.equal(existsSync(hooksPath(project)), false);
  assert.equal(existsSync(path.join(project, '.claude/settings.json')), false);
});

test('026: RF-8.H1 the three agents are written in one run and each reports', (t) => {
  const project = temp(t);
  const r = tool(['apply', '--project', project, '--agents', 'claude,codex,opencode'], fakeBin(t, 'opencode v2.4.2'));
  assert.equal(r.status, 0, r.out);
  assert.equal(ownedGroups(readJson(path.join(project, '.claude/settings.json')), 'Stop').length, 1);
  assert.equal(ownedGroups(readJson(hooksPath(project)), 'Stop').length, 1);
  assert.deepEqual(readJson(opencodePath(project)).permissions, RULES);
});

test('026: RF-8.S1 the default agent stays Claude: a call without --agents touches only .claude', (t) => {
  const project = temp(t);
  const r = tool(['apply', '--project', project], fakeBin(t, 'opencode v2.4.2'));
  assert.equal(r.status, 0, r.out);
  assert.equal(existsSync(path.join(project, '.claude/settings.json')), true);
  assert.equal(existsSync(hooksPath(project)), false);
  assert.equal(existsSync(opencodePath(project)), false);
});
