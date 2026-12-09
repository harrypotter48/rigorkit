// 029-lane-package — defects found by the independent review (RF-5, RF-6, RF-8). Added after the freeze; 029-lane.test.mjs is unchanged.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cpSync, existsSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { home, run, envFor, repo, runtimeCopy } from './update-fixture.mjs';

function setup(t) {
  const h = home(t);
  const clone = runtimeCopy(path.join(h.HOME, '.rigorkit'));
  cpSync(path.join(repo, 'lanes'), path.join(clone, 'lanes'), { recursive: true });
  const env = envFor(h);
  return { h, clone, install: args => run('bash', [path.join(clone, 'install.sh'), ...args], { env, cwd: h.HOME }), rk: (args, opts = {}) => run(path.join(clone, 'bin/rigorkit'), args, { env, cwd: h.HOME, ...opts }) };
}

test('029: RF-6.F2 a custom lane folder without a definition does not fall back to the official lane', t => {
  const s = setup(t); mkdirSync(path.join(s.clone, 'custom/lanes/software'), { recursive: true });
  const p = path.join(s.h.root, 'p'); mkdirSync(p);
  const o = s.install(['--lane', 'software', '--agent', 'claude', '--project', p]);
  assert.notEqual(o.status, 0); assert.match(o.stderr, /lane software:.*cannot be read/); assert.equal(existsSync(path.join(p, '.claude')), false);
});
test('029: RF-5.F2 a department written as a block or a scalar is refused like any department outside the five', t => {
  const s = setup(t); const f = path.join(s.clone, 'custom/lanes/mine/lane.yaml'); mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, 'schema: 1\nname: mine\ndescription: x\npacks: [core]\ndepartments:\n  understand: [core-context]\n  design: [core-init]\n  build: [core-init]\n  verify: [core-context]\n  learn: [core-init]\n  deploy: nothing\n');
  const p = path.join(s.h.root, 'p'); mkdirSync(p);
  const o = s.install(['--lane', 'mine', '--agent', 'claude', '--project', p]);
  assert.notEqual(o.status, 0); assert.match(o.stderr, /lane mine:.*deploy/);
});
test('029: RF-8.S2 lane set does not follow a linked .rigorkit folder', t => {
  const s = setup(t); const p = path.join(s.h.root, 'p'); const out = path.join(s.h.root, 'outside'); mkdirSync(p); mkdirSync(out);
  symlinkSync(out, path.join(p, '.rigorkit'));
  const o = s.rk(['lane', 'set', 'software', '--project', p], { input: 'y\n' });
  assert.notEqual(o.status, 0); assert.match(o.stderr, /link/); assert.equal(existsSync(path.join(out, 'project.yaml')), false);
});
