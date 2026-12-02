// 027-devbooster-latest AMEND-027-B — tests for the defects the independent review found in B1 and B2.
// RF-IDs refer to specs/changes/027-devbooster-latest/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setup, NODE_DIR } from './027-devbooster-fixture.mjs';
import { run, runtimeCopy } from './update-fixture.mjs';

const read = (file) => readFileSync(file, 'utf8');

test('027: RF-8.F2 install.sh --devbooster-version with no value ends with the usage error, not a silent exit', (t) => {
  const s = setup(t);
  const clone = runtimeCopy(path.join(s.HOME, '.rigorkit'));
  const project = path.join(s.root, 'project');
  mkdirSync(project);
  const r = run('bash', [path.join(clone, 'install.sh'), '--pack', 'core', '--agent', 'claude', '--project', project, '--with-devbooster', '--devbooster-version'], { env: { HOME: s.HOME, PATH: `${NODE_DIR}:/usr/bin:/bin` }, cwd: s.HOME });
  assert.notEqual(r.status, 0);
  assert.match(r.out, /^error: .*X\.Y\.Z/m);
});

test('027: RF-5.E2 a record that does not end with a newline is not glued to the next line', (t) => {
  const s = setup(t);
  const a = s.publish('v1.1.0');
  mkdirSync(s.base, { recursive: true });
  writeFileSync(path.join(s.base, 'tags'), `v1.0.0 ${'a'.repeat(40)}`);   // no trailing newline
  assert.equal(s.exec().status, 0);
  const lines = read(path.join(s.base, 'tags')).trim().split('\n');
  assert.deepEqual(lines, [`v1.0.0 ${'a'.repeat(40)}`, `v1.1.0 ${a}`]);
});

test('027: RF-5.S2 a record that is a link is never written through', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  mkdirSync(s.base, { recursive: true });
  const outside = path.join(s.root, 'outside.txt');
  writeFileSync(outside, 'untouched\n');
  symlinkSync(outside, path.join(s.base, 'tags'));
  const r = s.exec();
  assert.equal(r.status, 0, r.out);
  assert.equal(read(outside), 'untouched\n');
});

test('027: RF-5.S3 a record line without a full commit does not count as a record and is not trusted', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  assert.equal(s.exec().status, 0);
  writeFileSync(path.join(s.base, 'tags'), 'v1.1.0\n');
  const r = s.exec();
  assert.equal(r.status, 0, r.out);
  assert.match(read(path.join(s.base, 'tags')), /^v1\.1\.0 [0-9a-f]{40}$/m);
});

test('027: RF-1.S2 a tag with an absurdly long version part cannot outrank the real releases', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  s.publish('v1.99999999999999999999.0');
  const r = s.exec();
  assert.equal(r.status, 0, r.out);
  assert.equal(s.version(), '1.1.0');
});

test('027: RF-2.S1 a leftover install lock gives a message that says how to recover', (t) => {
  const s = setup(t);
  s.publish('v1.1.0');
  mkdirSync(path.join(s.base, 'install.lock'), { recursive: true });
  const r = s.exec();
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /remove .*install\.lock/);
  assert.equal(existsSync(path.join(s.base, 'bin/devbooster')), false);
});
