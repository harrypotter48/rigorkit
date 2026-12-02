// 027-devbooster-latest B1 — lib/devbooster.sh chooses, checks, installs and records the latest compatible release (RF-1..RF-5, RF-7..RF-9).
// A local bare git repository stands in for the public DevBooster repository (config key devbooster_remote),
// a stub `yarn` on PATH does the "build", HOME is a temporary folder. Never touches the real HOME or the network.
// RF-IDs refer to specs/changes/027-devbooster-latest/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { SCRIPT, NODE_DIR, setup } from './027-devbooster-fixture.mjs';
import { run } from './update-fixture.mjs';

const read = (file) => readFileSync(file, 'utf8');

// ---- RF-1 choosing the release -------------------------------------------------
test('027: RF-1.H1 the highest tag of the accepted major is installed', (t) => {
  const s = setup(t);
  for (const tag of ['v1.1.0', 'v1.2.0', 'v1.10.0', 'v2.0.0']) s.publish(tag);
  const r = s.exec();
  assert.equal(r.status, 0, r.out);
  assert.equal(s.version(), '1.10.0');
});

test('027: RF-1.E1 tags below the minimum or not plain versions do not qualify and nothing is installed', (t) => {
  const s = setup(t);
  s.publish('v1.0.0');
  s.publish('v1.1.0-rc1');
  const r = s.exec();
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /no DevBooster release/);
  assert.equal(s.version(), null);
});

test('027: RF-1.F1 an annotated tag installs the commit it points to', (t) => {
  const s = setup(t);
  const commit = s.publish('v1.2.0', { annotated: true });
  const r = s.exec();
  assert.equal(r.status, 0, r.out);
  assert.equal(existsSync(path.join(s.base, 'releases', commit)), true);
  assert.equal(s.version(), '1.2.0');
});

test('027: RF-1.S1 a tag name that looks like a command is ignored and nothing runs', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  s.publish('v1.9.0;touch-pwned');
  const r = s.exec();
  assert.equal(r.status, 0, r.out);
  assert.equal(s.version(), '1.1.0');
  assert.equal(existsSync(path.join(s.root, 'touch-pwned')), false);
  assert.doesNotMatch(r.out, /touch-pwned/);
});

// ---- RF-2 nothing to install -------------------------------------------------------
test('027: RF-2.H1 an unreachable remote warns once and keeps the installed release', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  assert.equal(s.exec().status, 0);
  s.config(path.join(s.root, 'does-not-exist.git'));
  const r = s.exec();
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /cannot read the DevBooster releases/);
  assert.equal(s.version(), '1.1.0');
});

test('027: RF-2.E1 with nothing installed and no qualifying tag nothing is created', (t) => {
  const s = setup(t);
  s.publish('v1.0.0');
  const r = s.exec();
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /no DevBooster release/);
  assert.equal(existsSync(path.join(s.base, 'bin/devbooster')), false);
  assert.equal(existsSync(path.join(s.base, 'releases')) ? readdirSync(path.join(s.base, 'releases')).length : 0, 0);
});

test('027: RF-2.F1 a remote that is not a git repository is treated as having no release', (t) => {
  const s = setup(t);
  const empty = path.join(s.root, 'empty');
  mkdirSync(empty);
  s.config(empty);
  const r = s.exec();
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /cannot read the DevBooster releases|no DevBooster release/);
  assert.equal(s.version(), null);
});

// ---- RF-3 current ------------------------------------------------------------------
test('027: RF-3.H1 a release that is already installed and passes is not rebuilt', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  assert.equal(s.exec().status, 0);
  const builds = s.yarnLog();
  const r = s.exec();
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /is current/);
  assert.equal(s.yarnLog(), builds);
});

test('027: RF-3.E1 a newer 1.x replaces an older installed one and the launcher follows', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  assert.equal(s.exec().status, 0);
  s.publish('v1.2.0');
  const r = s.exec();
  assert.equal(r.status, 0, r.out);
  assert.equal(s.version(), '1.2.0');
});

test('027: RF-3.F1 an installed release that no longer passes the checks is replaced', (t) => {
  const s = setup(t);
  const commit = s.publish('v1.1.0');
  assert.equal(s.exec().status, 0);
  const main = path.join(s.base, 'releases', commit, 'dist/main.js');
  writeFileSync(main, read(main).replace('"check",', ''));
  assert.notEqual(s.launcher(['supports', 'check']).stdout.trim(), 'devbooster-supports-v1');
  const r = s.exec();
  assert.equal(r.status, 0, r.out);
  assert.equal(s.launcher(['supports', 'check']).stdout.trim(), 'devbooster-supports-v1');
});

// ---- RF-4 checks before installing ---------------------------------------------------------
test('027: RF-4.H1 an installed release answers the handshake for check, code-context and git-compact', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  assert.equal(s.exec().status, 0);
  for (const name of ['check', 'code-context', 'git-compact']) assert.equal(s.launcher(['supports', name]).stdout.trim(), 'devbooster-supports-v1', name);
});

test('027: RF-4.E1 a package.json version that differs from the tag is refused and the previous release stays', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  assert.equal(s.exec().status, 0);
  s.publish('v1.2.0', { version: '1.1.9' });
  const r = s.exec();
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /package\.json/);
  assert.equal(s.version(), '1.1.0');
});

test('027: RF-4.F1 a release that does not answer supports check is refused naming check', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  assert.equal(s.exec().status, 0);
  s.publish('v1.2.0', { supports: ['code-context', 'git-compact'] });
  const r = s.exec();
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /supports check/);
  assert.equal(s.version(), '1.1.0');
});

test('027: RF-4.S1 a failed build leaves the previous release and no temporary folder', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  assert.equal(s.exec().status, 0);
  s.publish('v1.2.0', { buildFail: true });
  const r = s.exec();
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /build failed/);
  assert.equal(s.version(), '1.1.0');
  assert.deepEqual(readdirSync(s.base).filter((n) => n.startsWith('.install.')), []);
});

// ---- RF-5 tag record ----------------------------------------------------------------------
test('027: RF-5.H1 an installed release records its tag and commit', (t) => {
  const s = setup(t);
  const commit = s.publish('v1.1.0');
  assert.equal(s.exec().status, 0);
  assert.match(read(path.join(s.base, 'tags')), new RegExp(`^v1\\.1\\.0 ${commit}$`, 'm'));
});

test('027: RF-5.E1 the same tag on the same commit passes without a warning', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  assert.equal(s.exec().status, 0);
  const r = s.exec();
  assert.equal(r.status, 0, r.out);
  assert.doesNotMatch(r.out, /moved/);
});

test('027: RF-5.F1 a tag that now points to another commit is refused and the installed release stays', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  assert.equal(s.exec().status, 0);
  s.publish('v1.1.0');   // the same tag moved to a new commit
  const r = s.exec();
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /v1\.1\.0.*moved|moved.*v1\.1\.0/);
  assert.equal(s.version(), '1.1.0');
});

test('027: RF-5.S1 a missing tag record is rebuilt from the next run', (t) => {
  const s = setup(t);
  const commit = s.publish('v1.1.0');
  assert.equal(s.exec().status, 0);
  rmSync(path.join(s.base, 'tags'));
  const r = s.exec();
  assert.equal(r.status, 0, r.out);
  assert.match(read(path.join(s.base, 'tags')), new RegExp(`^v1\\.1\\.0 ${commit}$`, 'm'));
});

// ---- RF-6 note of a newer major (written by the script; update and doctor print it, see the wiring tests) --------
test('027: RF-6.H1 a higher major is noted and not installed', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  s.publish('v2.0.0');
  const r = s.exec();
  assert.equal(r.status, 0, r.out);
  assert.equal(s.version(), '1.1.0');
  assert.equal(read(path.join(s.base, 'newer-major')).trim(), 'v2.0.0');
});

test('027: RF-6.E1 without a higher major there is no note, and an old note is removed', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  mkdirSync(s.base, { recursive: true });
  writeFileSync(path.join(s.base, 'newer-major'), 'v9.0.0\n');
  assert.equal(s.exec().status, 0);
  assert.equal(existsSync(path.join(s.base, 'newer-major')), false);
});

// ---- RF-7 exact version ---------------------------------------------------------------------
test('027: RF-7.H1 --version installs exactly that tag and its major becomes the accepted one', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  s.publish('v2.0.0');
  s.publish('v2.1.0');
  const r = s.exec(['--version', '2.0.0']);
  assert.equal(r.status, 0, r.out);
  assert.equal(s.version(), '2.0.0');
  assert.equal(read(path.join(s.base, 'major')).trim(), '2');
});

test('027: RF-7.E1 after that the newer 2.x are taken and a 3.0.0 is only announced', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  s.publish('v2.0.0');
  assert.equal(s.exec(['--version', '2.0.0']).status, 0);
  s.publish('v2.1.0');
  s.publish('v3.0.0');
  const r = s.exec();
  assert.equal(r.status, 0, r.out);
  assert.equal(s.version(), '2.1.0');
  assert.equal(read(path.join(s.base, 'newer-major')).trim(), 'v3.0.0');
});

test('027: RF-7.F1 a requested version that fails the checks leaves the previous release and the accepted major', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  assert.equal(s.exec().status, 0);
  s.publish('v2.0.0', { supports: ['code-context'] });
  const r = s.exec(['--version', '2.0.0']);
  assert.equal(r.status, 1, r.out);
  assert.equal(s.version(), '1.1.0');
  assert.notEqual(existsSync(path.join(s.base, 'major')) ? read(path.join(s.base, 'major')).trim() : '1', '2');
});

// ---- RF-8 invalid requests --------------------------------------------------------------------------
test('027: RF-8.H1 a version below the minimum is refused', (t) => {
  const s = setup(t);
  s.publish('v1.0.0');
  const r = s.exec(['--version', '1.0.0']);
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /below the minimum 1\.1\.0/);
  assert.equal(s.version(), null);
});

test('027: RF-8.E1 a version that is not in the remote is refused as not found', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  const r = s.exec(['--version', '1.99.0']);
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /not found/);
  assert.equal(s.version(), null);
});

test('027: RF-8.F1 a value that is not X.Y.Z is refused with a usage error', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  const r = s.exec(['--version', 'latest']);
  assert.equal(r.status, 2, r.out);
  assert.match(r.out, /X\.Y\.Z/);
  assert.equal(s.version(), null);
});

test('027: RF-8.S1 a value with shell text is refused and nothing runs', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  const r = s.exec(['--version', '1.2.0; touch pwned']);
  assert.equal(r.status, 2, r.out);
  assert.match(r.out, /X\.Y\.Z/);
  assert.equal(existsSync(path.join(s.root, 'pwned')), false);
  assert.equal(existsSync(path.join(s.base, 'bin/devbooster')), false);
});

// ---- RF-9 dry run ------------------------------------------------------------------------------------------
test('027: RF-9.H1 --dry-run prints the policy, makes no network call and writes nothing', (t) => {
  const s = setup(t);
  s.config(path.join(s.root, 'does-not-exist.git'));   // a network call would fail
  const r = s.exec(['--dry-run']);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /Would install or refresh DevBooster.*latest v1\.x.*minimum 1\.1\.0/);
  assert.equal(existsSync(s.base), false);
});

test('027: RF-9.E1 --dry-run shows the accepted major once one is recorded', (t) => {
  const s = setup(t);
  mkdirSync(s.base, { recursive: true });
  writeFileSync(path.join(s.base, 'major'), '2\n');
  const r = s.exec(['--dry-run']);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /latest v2\.x/);
});

test('027: RF-9.F1 --dry-run succeeds with no network at all', (t) => {
  const s = setup(t);
  const r = run('bash', [SCRIPT, '--dry-run'], { env: { HOME: s.HOME, PATH: `${NODE_DIR}:/usr/bin:/bin` }, cwd: s.root });
  assert.equal(r.status, 0, r.out);
});
