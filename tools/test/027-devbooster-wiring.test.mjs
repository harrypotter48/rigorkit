// 027-devbooster-latest B2 + B3 — the option in install and update, the dry runs and the new-major notice in update and doctor (RF-6..RF-9).
// Same fake DevBooster repository as 027-devbooster-resolve; temporary HOME; never touches the real HOME or the network.
// RF-IDs refer to specs/changes/027-devbooster-latest/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { setup as fakeSuite, NODE_DIR } from './027-devbooster-fixture.mjs';
import { home, run, envFor, runtimeCopy, git, testRemote, cloneAt, writeState, now, put } from './update-fixture.mjs';

// A rigorkit clone in the fake suite's HOME (so `devbooster_remote` and the stub yarn apply).
function rig(t) {
  const s = fakeSuite(t);
  const clone = runtimeCopy(path.join(s.HOME, '.rigorkit'));
  git(clone, ['init', '-q', '-b', 'main']); git(clone, ['add', '-A']); git(clone, ['commit', '-qm', 'clone']);
  const project = path.join(s.root, 'project');
  mkdirSync(project, { recursive: true });
  const env = { ...s.envFull, HOME: s.HOME, TMPDIR: s.root, PATH: `${path.join(s.root, 'stub')}:${NODE_DIR}:/usr/bin:/bin` };
  const install = (args) => run('bash', [path.join(clone, 'install.sh'), '--pack', 'core', '--agent', 'claude', '--project', project, ...args], { env, cwd: s.HOME });
  const rk = (args) => run(path.join(clone, 'bin/rigorkit'), args, { env, cwd: s.HOME, input: '' });
  return { ...s, clone, project, env, install, rk };
}
const read = (file) => readFileSync(file, 'utf8');

// ---- RF-7 / RF-8 the option through install ---------------------------------------------------------
test('027: RF-7.H1 install --with-devbooster --devbooster-version installs exactly that tag and accepts its major', (t) => {
  const s = rig(t);
  s.publish('v1.1.0'); s.publish('v2.0.0'); s.publish('v2.1.0');
  const r = s.install(['--with-devbooster', '--devbooster-version', '2.0.0']);
  assert.equal(r.status, 0, r.out);
  assert.equal(s.version(), '2.0.0');
  assert.equal(read(path.join(s.base, 'major')).trim(), '2');
});

test('027: RF-8.F1 install refuses a version that is not X.Y.Z, or the option without --with-devbooster, and writes nothing', (t) => {
  const s = rig(t);
  s.publish('v1.1.0');
  const bad = s.install(['--with-devbooster', '--devbooster-version', 'latest']);
  assert.notEqual(bad.status, 0);
  assert.match(bad.out, /^error: .*X\.Y\.Z/m);
  const alone = s.install(['--devbooster-version', '1.1.0']);
  assert.notEqual(alone.status, 0);
  assert.match(alone.out, /^error: .*--with-devbooster/m);
  assert.equal(existsSync(path.join(s.project, '.rigorkit-version')), false);
  assert.equal(existsSync(s.base), false);
});

test('027: RF-9.E1 install --with-devbooster --dry-run prints the policy, makes no network call and writes nothing', (t) => {
  const s = rig(t);
  s.config(path.join(s.root, 'does-not-exist.git'));
  const r = s.install(['--with-devbooster', '--dry-run']);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /Would install or refresh DevBooster.*latest v1\.x.*minimum 1\.1\.0/);
  assert.equal(existsSync(s.base), false);
});

// ---- RF-7 / RF-9 the option and the dry run through update --------------------------------------------------
function updateRig(t) {
  const h = home(t);
  const suite = fakeSuite(t);
  // the fake suite's HOME is replaced by the update harness HOME so that one folder holds both configs
  const remote = testRemote(t, h.root);
  remote.release('0.3.0');
  const clone = cloneAt(h.HOME, remote.bare, 'v0.3.0');
  put(path.join(h.HOME, '.config/rigorkit/config'), `update_mode=disabled\nupdate_days=1\ndevbooster_remote=${suite.bare}\n`);
  writeState(h.HOME, { checked: now(), newest: '' });
  remote.release('0.4.0');
  const env = envFor(h, { PATH: `${path.join(suite.root, 'stub')}:${NODE_DIR}:/usr/bin:/bin` });
  const upd = (args) => run(path.join(clone, 'bin/rigorkit'), ['update', ...args], { env, cwd: h.HOME, input: '' });
  const base = path.join(h.HOME, '.dev-productivity-suite');
  const version = () => (existsSync(path.join(base, 'bin/devbooster')) ? run(path.join(base, 'bin/devbooster'), ['--version'], { env }).stdout.trim() : null);
  return { h, suite, clone, env, upd, base, version };
}

test('027: RF-7.H1 rigorkit update --devbooster-version installs exactly that tag after moving to the new release', (t) => {
  const u = updateRig(t);
  u.suite.publish('v1.1.0'); u.suite.publish('v2.0.0'); u.suite.publish('v2.1.0');
  const r = u.upd(['--devbooster-version', '2.0.0']);
  assert.equal(u.version(), '2.0.0', r.out);
  assert.equal(read(path.join(u.base, 'major')).trim(), '2');
});

test('027: RF-8.E1 rigorkit update refuses a malformed version before changing anything', (t) => {
  const u = updateRig(t);
  u.suite.publish('v1.1.0');
  const r = u.upd(['--devbooster-version', '1.2.0; touch pwned']);
  assert.notEqual(r.status, 0);
  assert.match(r.out, /X\.Y\.Z/);
  assert.equal(u.version(), null);
  assert.equal(read(path.join(u.clone, 'VERSION')).trim(), '0.3.0');
});

test('027: RF-9.H1 rigorkit update --dry-run prints the DevBooster policy and writes nothing', (t) => {
  const u = updateRig(t);
  mkdirSync(path.join(u.base, 'bin'), { recursive: true });
  writeFileSync(path.join(u.base, 'bin/devbooster'), '#!/bin/sh\n');
  chmodSync(path.join(u.base, 'bin/devbooster'), 0o755);
  const r = u.upd(['--dry-run']);
  assert.match(r.out, /DevBooster.*latest v1\.x.*minimum 1\.1\.0/);
  assert.equal(existsSync(path.join(u.base, 'releases')), false);
});

// ---- RF-6 the new-major line ------------------------------------------------------------------------------------
test('027: RF-6.H1 rigorkit update prints one line for a higher major and does not install it', (t) => {
  const u = updateRig(t);
  u.suite.publish('v1.1.0'); u.suite.publish('v2.0.0');
  const r = u.upd(['--with-devbooster']);
  assert.equal(u.version(), '1.1.0', r.out);
  assert.match(r.out, /DevBooster v2\.0\.0 is available; install it with rigorkit update --devbooster-version 2\.0\.0/);
  assert.equal((r.out.match(/is available/g) ?? []).length, 1);
});

test('027: RF-6.E1 rigorkit update prints no line when only 1.x tags exist', (t) => {
  const u = updateRig(t);
  u.suite.publish('v1.1.0');
  const r = u.upd(['--with-devbooster']);
  assert.equal(u.version(), '1.1.0', r.out);
  assert.doesNotMatch(r.out, /is available/);
});

function doctorRig(t) {
  const h = home(t);
  const clone = runtimeCopy(path.join(h.HOME, '.rigorkit'));
  git(clone, ['init', '-q', '-b', 'main']); git(clone, ['add', '-A']); git(clone, ['commit', '-qm', 'clone']);
  const env = envFor(h);
  const base = path.join(h.HOME, '.dev-productivity-suite');
  const doctor = () => run(path.join(clone, 'bin/rigorkit'), ['doctor'], { env, cwd: h.HOME });
  const note = (text) => { mkdirSync(base, { recursive: true }); writeFileSync(path.join(base, 'newer-major'), text); };
  return { h, doctor, note };
}

test('027: RF-6.H1 rigorkit doctor prints the line from the note and still exits 0', (t) => {
  const d = doctorRig(t);
  d.note('v2.0.0\n');
  const r = d.doctor();
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /DevBooster v2\.0\.0 is available; install it with rigorkit update --devbooster-version 2\.0\.0/);
});

test('027: RF-6.F1 rigorkit doctor with no note, or an unreadable one, prints no line and no error', (t) => {
  const d = doctorRig(t);
  const none = d.doctor();
  assert.equal(none.status, 0, none.out);
  assert.doesNotMatch(none.out, /is available/);
  d.note('');
  const empty = d.doctor();
  assert.equal(empty.status, 0, empty.out);
  assert.doesNotMatch(empty.out, /is available/);
});

test('027: RF-6.S1 rigorkit doctor never shows a note with control characters or a malformed tag', (t) => {
  const d = doctorRig(t);
  d.note('v2.0.0\u001b[31m injected\n');
  const r = d.doctor();
  assert.equal(r.out.includes('\u001b'), false);
  assert.doesNotMatch(r.out, /injected/);
  d.note('latest; rm -rf x\n');
  assert.doesNotMatch(d.doctor().out, /is available|rm -rf/);
});
