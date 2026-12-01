// 025-claude-code-harness B1 + B2 — the settings merge tool and the `--harness` / `--uninstall-harness` installer options (RF-1..RF-6).
// Temp HOME and project directories; never touches the real HOME, the user's git config or the network.
// RF-IDs refer to specs/changes/025-claude-code-harness/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { home, run, envFor, runtimeCopy } from './update-fixture.mjs';
import { repo } from './rigorkit-fixture.mjs';

const TOOL = path.join(repo, 'lib/harness-settings.mjs');
const MARK = 'rigorkit script harness-hook';
const NODE_PATH = `${path.dirname(process.execPath)}:${process.env.PATH}`;

function temp(t) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'rigorkit-025-')));
  t.after(() => { try { execFileSync('chmod', ['-R', 'u+rwX', dir]); } catch { /* already gone */ } rmSync(dir, { recursive: true, force: true }); });
  return dir;
}
const settingsPath = (project) => path.join(project, '.claude/settings.json');
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
function writeSettings(project, value) {
  mkdirSync(path.join(project, '.claude'), { recursive: true });
  writeFileSync(settingsPath(project), typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
}
const tool = (args, env = {}) => run('node', [TOOL, ...args], { env: { PATH: NODE_PATH, ...env } });
const owned = (group) => (group.hooks ?? []).some(h => String(h.command ?? '').includes(MARK));
const ownedGroups = (settings, event) => (settings.hooks?.[event] ?? []).filter(owned);
const userHook = { hooks: [{ type: 'command', command: 'echo mine' }] };

test('025: RF-1.H1 the entries are added next to the user settings and a backup is kept', (t) => {
  const project = temp(t);
  const original = { model: 'x', permissions: { deny: ['Bash(rm *)'] }, hooks: { Stop: [userHook] } };
  writeSettings(project, original);
  const before = readFileSync(settingsPath(project), 'utf8');
  const r = tool(['apply', '--project', project]);
  assert.equal(r.status, 0, r.out);
  const after = readJson(settingsPath(project));
  assert.equal(after.model, 'x');
  assert.deepEqual(after.permissions, original.permissions);
  assert.equal(after.hooks.Stop.length, 2);
  assert.deepEqual(after.hooks.Stop[0], userHook);
  assert.equal(ownedGroups(after, 'Stop').length, 1);
  const pre = ownedGroups(after, 'PreToolUse');
  assert.equal(pre.length, 1);
  assert.equal(pre[0].matcher, 'Bash');
  assert.equal(readFileSync(settingsPath(project) + '.rigorkit.bak', 'utf8'), before);
});

test('025: RF-1.E1 without a settings file it is created with only the entries', (t) => {
  const project = temp(t);
  const r = tool(['apply', '--project', project]);
  assert.equal(r.status, 0, r.out);
  const after = readJson(settingsPath(project));
  assert.deepEqual(Object.keys(after), ['hooks']);
  assert.deepEqual(Object.keys(after.hooks).sort(), ['PreToolUse', 'Stop']);
  assert.equal(existsSync(settingsPath(project) + '.rigorkit.bak'), false);
});

test('025: RF-1.F1 a settings directory that cannot be written is an error and nothing is half written', (t) => {
  const project = temp(t);
  mkdirSync(path.join(project, '.claude'));
  chmodSync(path.join(project, '.claude'), 0o555);
  const r = tool(['apply', '--project', project]);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /^error: /m);
  assert.equal(existsSync(settingsPath(project)), false);
  assert.deepEqual(readdirSync(path.join(project, '.claude')), []);
});

test('025: RF-1.S1 the user\'s own deny, allow and env settings are kept untouched', (t) => {
  const project = temp(t);
  const original = { permissions: { allow: ['Bash(ls)'], deny: ['Bash(rm *)', 'Read(./.env)'] }, env: { A: '1' }, hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo guard' }] }] } };
  writeSettings(project, original);
  assert.equal(tool(['apply', '--project', project]).status, 0);
  const after = readJson(settingsPath(project));
  assert.deepEqual(after.permissions, original.permissions);
  assert.deepEqual(after.env, original.env);
  assert.deepEqual(after.hooks.PreToolUse[0], original.hooks.PreToolUse[0]);
});

test('025: RF-2.H1 running again with current entries leaves the file byte-identical', (t) => {
  const project = temp(t);
  writeSettings(project, { model: 'x' });
  assert.equal(tool(['apply', '--project', project]).status, 0);
  const once = readFileSync(settingsPath(project), 'utf8');
  const backup = readFileSync(settingsPath(project) + '.rigorkit.bak', 'utf8');
  const r = tool(['apply', '--project', project]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /already current/i);
  assert.equal(readFileSync(settingsPath(project), 'utf8'), once);
  assert.equal(readFileSync(settingsPath(project) + '.rigorkit.bak', 'utf8'), backup);
});

test('025: RF-2.E1 entries from an older version are replaced and the user entries stay', (t) => {
  const project = temp(t);
  writeSettings(project, { hooks: { Stop: [userHook, { hooks: [{ type: 'command', command: `old/${MARK} stop --legacy`, timeout: 5 }] }] } });
  assert.equal(tool(['apply', '--project', project]).status, 0);
  const after = readJson(settingsPath(project));
  assert.equal(ownedGroups(after, 'Stop').length, 1);
  assert.doesNotMatch(JSON.stringify(after), /--legacy/);
  assert.deepEqual(after.hooks.Stop[0], userHook);
});

test('025: RF-2.F1 an entry the user edited is replaced and reported, never duplicated', (t) => {
  const project = temp(t);
  assert.equal(tool(['apply', '--project', project]).status, 0);
  const edited = readJson(settingsPath(project));
  edited.hooks.Stop[0].hooks[0].timeout = 999;
  writeSettings(project, edited);
  const r = tool(['apply', '--project', project]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /replaced/i);
  assert.equal(ownedGroups(readJson(settingsPath(project)), 'Stop').length, 1);
});

test('025: RF-3.H1 settings that are not valid JSON are refused and left untouched', (t) => {
  const project = temp(t);
  for (const bad of ['{ "hooks": ', '[]', '"text"']) {
    writeSettings(project, bad);
    const r = tool(['apply', '--project', project]);
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /^error: /m);
    assert.equal(readFileSync(settingsPath(project), 'utf8'), bad);
    assert.equal(existsSync(settingsPath(project) + '.rigorkit.bak'), false);
  }
});

test('025: RF-3.S1 a settings directory that is a link leaving the project is refused', (t) => {
  const project = temp(t);
  const outside = temp(t);
  symlinkSync(outside, path.join(project, '.claude'));
  const r = tool(['apply', '--project', project]);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /^error: /m);
  assert.deepEqual(readdirSync(outside), []);
});

test('025: RF-4.H1 a dry run shows the additions and writes nothing', (t) => {
  const project = temp(t);
  const r = tool(['apply', '--project', project, '--dry-run']);
  assert.equal(r.status, 0, r.out);
  assert.match(r.stdout, /would/i);
  assert.equal(existsSync(path.join(project, '.claude')), false);
});

test('025: RF-4.E1 a dry run on current entries says there is nothing to change', (t) => {
  const project = temp(t);
  assert.equal(tool(['apply', '--project', project]).status, 0);
  const before = readFileSync(settingsPath(project), 'utf8');
  const r = tool(['apply', '--project', project, '--dry-run']);
  assert.match(r.stdout, /already current/i);
  assert.equal(readFileSync(settingsPath(project), 'utf8'), before);
});

test('025: RF-4.F1 a dry run on invalid settings shows the refusal and writes nothing', (t) => {
  const project = temp(t);
  writeSettings(project, '{ nope');
  const r = tool(['apply', '--project', project, '--dry-run']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /^error: /m);
  assert.equal(readFileSync(settingsPath(project), 'utf8'), '{ nope');
});

test('025: RF-5.H1 removing takes out only the entries of rigorkit', (t) => {
  const project = temp(t);
  writeSettings(project, { model: 'x', hooks: { Stop: [userHook] } });
  assert.equal(tool(['apply', '--project', project]).status, 0);
  const r = tool(['remove', '--project', project]);
  assert.equal(r.status, 0, r.out);
  const after = readJson(settingsPath(project));
  assert.equal(after.model, 'x');
  assert.deepEqual(after.hooks, { Stop: [userHook] });
});

test('025: RF-5.E1 when only the entries of rigorkit existed the file stays valid without them', (t) => {
  const project = temp(t);
  assert.equal(tool(['apply', '--project', project]).status, 0);
  assert.equal(tool(['remove', '--project', project]).status, 0);
  assert.deepEqual(readJson(settingsPath(project)), {});
});

test('025: RF-5.F1 removing with no entries says there is nothing to remove and changes nothing', (t) => {
  const project = temp(t);
  writeSettings(project, { model: 'x' });
  const before = readFileSync(settingsPath(project), 'utf8');
  const r = tool(['remove', '--project', project]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /nothing to remove/i);
  assert.equal(readFileSync(settingsPath(project), 'utf8'), before);
});

test('025: RF-5.S1 a user hook with the same command text in another event is kept on removal', (t) => {
  const project = temp(t);
  const lookalike = { hooks: [{ type: 'command', command: `"$HOME"/.rigorkit/bin/rigorkit ${MARK.replace('rigorkit ', '')} stop` }] };
  writeSettings(project, { hooks: { PostToolUse: [lookalike] } });
  assert.equal(tool(['apply', '--project', project]).status, 0);
  assert.equal(tool(['remove', '--project', project]).status, 0);
  assert.deepEqual(readJson(settingsPath(project)).hooks, { PostToolUse: [lookalike] });
});

// B2 — the installer options
function setup(t) {
  const h = home(t);
  const clone = runtimeCopy(path.join(h.HOME, '.rigorkit'));
  const project = path.join(h.root, 'project');
  mkdirSync(project, { recursive: true });
  const install = (args) => run('bash', [path.join(clone, 'install.sh'), ...args], { env: { ...envFor(h), PATH: NODE_PATH }, cwd: h.HOME });
  return { h, clone, project, install };
}

test('025: RF-1.H2 the installer adds the entries with --harness and removes them with --uninstall-harness', (t) => {
  const s = setup(t);
  writeSettings(s.project, { model: 'x', hooks: { Stop: [userHook] } });
  const a = s.install(['--harness', '--agent', 'claude', '--project', s.project]);
  assert.equal(a.status, 0, a.out);
  assert.equal(ownedGroups(readJson(settingsPath(s.project)), 'Stop').length, 1);
  const r = s.install(['--uninstall-harness', '--agent', 'claude', '--project', s.project]);
  assert.equal(r.status, 0, r.out);
  assert.deepEqual(readJson(settingsPath(s.project)).hooks, { Stop: [userHook] });
});

test('025: RF-3.E1 the global scope is refused and nothing is written', (t) => {
  const s = setup(t);
  const r = s.install(['--harness', '--agent', 'claude', '--global']);
  assert.notEqual(r.status, 0);
  assert.match(r.out, /^error: .*(global|project)/m);
  assert.equal(existsSync(path.join(s.h.HOME, '.claude/settings.json')), false);
});

test('025: RF-3.F1 without an agent that has a harness the option is refused and nothing is written', (t) => {
  const s = setup(t);
  const r = s.install(['--harness', '--agent', 'cursor', '--project', s.project]);
  assert.notEqual(r.status, 0);
  assert.match(r.out, /^error: .*claude/m);
  assert.equal(existsSync(settingsPath(s.project)), false);
});

test('025: RF-4.H2 --dry-run through the installer shows the change and writes nothing', (t) => {
  const s = setup(t);
  const r = s.install(['--harness', '--agent', 'claude', '--project', s.project, '--dry-run']);
  assert.equal(r.status, 0, r.out);
  assert.match(r.stdout, /would/i);
  assert.equal(existsSync(path.join(s.project, '.claude')), false);
});

test('025: RF-6.H1 an install without the option leaves existing settings byte-identical', (t) => {
  const s = setup(t);
  writeSettings(s.project, { model: 'x' });
  const before = readFileSync(settingsPath(s.project), 'utf8');
  const r = s.install(['--pack', 'core', '--agent', 'claude', '--project', s.project]);
  assert.equal(r.status, 0, r.out);
  assert.equal(readFileSync(settingsPath(s.project), 'utf8'), before);
});

test('025: RF-6.E1 an install without the option creates no settings file', (t) => {
  const s = setup(t);
  const r = s.install(['--pack', 'core', '--agent', 'claude', '--project', s.project]);
  assert.equal(r.status, 0, r.out);
  assert.equal(existsSync(settingsPath(s.project)), false);
});

test('025: RF-6.F1 an install without the option does not read invalid settings', (t) => {
  const s = setup(t);
  writeSettings(s.project, '{ nope');
  const r = s.install(['--pack', 'core', '--agent', 'claude', '--project', s.project]);
  assert.equal(r.status, 0, r.out);
  assert.equal(readFileSync(settingsPath(s.project), 'utf8'), '{ nope');
});

test('025: the install help documents both options', (t) => {
  const text = readFileSync(path.join(repo, 'help/install.txt'), 'utf8');
  assert.match(text, /--harness/);
  assert.match(text, /--uninstall-harness/);
});
