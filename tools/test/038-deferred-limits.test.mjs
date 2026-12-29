// Deferred items: code-context without rg, and the size of the rules-check output.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { repo } from './rigorkit-fixture.mjs';

const script = (name) => path.join(repo, 'packs/core/scripts', name);
function temp(t) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'rigorkit-038-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('038: code-context without rg says what to install', (t) => {
  const bin = temp(t);
  const r = spawnSync('/bin/bash', [script('code-context'), 'find', 'x'], { cwd: temp(t), encoding: 'utf8', env: { PATH: bin, HOME: '/nonexistent' } });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /code-context: ripgrep \(rg\) is not installed/);
});

function check(t, { findings = [], err = '', status = 0, args = [] }) {
  const project = temp(t);
  execFileSync('git', ['init', '-q'], { cwd: project });
  mkdirSync(path.join(project, '.devbooster'));
  writeFileSync(path.join(project, '.devbooster/config.yaml'), 'schema: 1\n');
  execFileSync('git', ['add', '-A'], { cwd: project });
  const bin = temp(t);
  writeFileSync(path.join(bin, 'report'), JSON.stringify({ schema: 1, findings, summary: {} }));
  writeFileSync(path.join(bin, 'err'), err);
  writeFileSync(path.join(bin, 'devbooster'), `#!/bin/sh
[ "$1" = supports ] && echo devbooster-supports-v1 && exit 0
cat "${bin}/report"; cat "${bin}/err" >&2; exit ${status}
`);
  chmodSync(path.join(bin, 'devbooster'), 0o755);
  symlinkSync(process.execPath, path.join(bin, 'node'));
  return spawnSync('bash', [script('rules-check'), ...args], { cwd: project, encoding: 'utf8', env: { PATH: `${bin}:/usr/bin:/bin`, HOME: '/nonexistent' } });
}
const many = (n, severity, rule) => Array.from({ length: n }, (_, i) => ({ rule, severity, file: `src/${rule}-${i}.ts`, line: 1, message: 'm' }));

test('038: an audit with many findings lists 50, blockers first, and counts the rest by rule', (t) => {
  const r = check(t, { findings: [...many(60, 'warn', 'size'), ...many(5, 'blocker', 'naming')], status: 1 });
  assert.equal(r.status, 1);
  const lines = r.stdout.trim().split('\n');
  assert.equal(lines.filter((l) => /^(blocker|warn) \S+ src\//.test(l)).length, 50);
  assert.match(lines[0], /^blocker naming /);
  assert.ok(lines.includes('Not listed: warn size x15'), r.stdout);
  assert.ok(lines.includes('Summary: 5 blocker, 60 warn, 0 info'));
});

test('038: the engine error line is cut', (t) => {
  const r = check(t, { err: `boom ${'x'.repeat(2000)}`, status: 7 });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^rules-check: boom/);
  assert.ok(r.stderr.trim().length <= 320, String(r.stderr.length));
});
