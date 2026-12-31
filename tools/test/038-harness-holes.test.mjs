// 038 — four controls that could be slipped past: spec approval read from a negated header, a test summary that
// dropped the received value, frozen tests weakened by a second test(red) or an invented amendment, and git rules
// skipped when the command is wrapped inside a rigorkit script.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { repo } from './rigorkit-fixture.mjs';

const HOOK = path.join(repo, 'packs/core/scripts/harness-hook');
const SUMMARY = path.join(repo, 'packs/core/scripts/test-summary');
const ENV = { PATH: `${path.dirname(process.execPath)}:/usr/bin:/bin`, HOME: '/nonexistent' };

function scratch(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'rigorkit-038-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// ------------------------------------------------------------ spec approval ------------------------------------------
function blocksDoneTasks(t, header) {
  const dir = scratch(t);
  const change = path.join(dir, 'specs/changes/001-x');
  mkdirSync(change, { recursive: true });
  writeFileSync(path.join(change, 'spec.md'), `# Spec 001 — x\n\n${header}\n`);
  writeFileSync(path.join(change, 'tasks.md'), '- [x] T1. done\n');
  const r = spawnSync('node', [HOOK, 'stop'], { input: JSON.stringify({ session_id: 's1', cwd: dir }), encoding: 'utf8', env: { ...ENV, TMPDIR: dir } });
  assert.equal(r.status, 0);
  return r.stdout.includes('spec is not approved');
}

test('038: a header that says the spec is not approved is not an approval', (t) => {
  for (const header of [
    '> Status: not approved yet · Tier: story',
    '> Status: proposed, not yet approved',
    '> Estado: pendiente, no aprobado',
    '> Status: clarifying (approved: no)',
    '> Status: draft | approved · Tier: trivial | story',
    '> Status: awaiting approval',
    '> Status: whatever',
    '> Status: ready for approval',
    '> Estado: sin aprobar',
    '> Estado: aún no ha sido aprobada',
    '> Status: draft, to be approved',
    '> Status: not yet been accepted',
    '> Status: draft\n> Origin: HU-1 — owner-approved preview',
    '> Status: clarifying\n> Origin: HU-1 — owner-approved preview',
  ]) assert.equal(blocksDoneTasks(t, header), true, header);
});

test('038: approved and later states still count as approved', (t) => {
  for (const header of [
    '> Status: approved · Tier: story',
    '> Status: approved by user on 2026-10-23 ("go ahead") · DoD: normal',
    '> Status: approved (dueño, 2026-12-25)',
    '> Status: approved scope',
    '> Estado: aprobada · Tier: story',
    '> **Status:** approved',
    'Status: validated',
    '> Status: implementation reviewed; release validation pending',
    '> Status: delivered 2026-11-12 (v0.2.0 published)',
    '> Status: completed and archived by explicit user acceptance',
    '> Status: archived (accepted by the owner) · approved (AMEND-1)',
    '> Status: done',
    '> Status: current · Owner repo: x',
    '> Estado: ampliación semanal aprobada por el usuario; en curso',
    '> Estado: enmienda 1 aprobada 2026-12-05 (spec original aprobada 2026-12-04)',
    '> Estado: clarificada (2 rondas); aprobada por el propietario',
    '> Estado: terminado y aceptado',
    '> Estado: autorizada por el /goal',
    '> Estado: alcance autorizado',
    '> Status: ✅ approved',
    '> Status: Plan approved',
    '> Status: accepted',
    '> Estado: finalizado',
    '> Status: shipped',
    '> Status: frozen (B1..B4)',
    '> Status: in implementation',
    '> Estado: en implementación',
  ]) assert.equal(blocksDoneTasks(t, header), false, header);
});

// ------------------------------------------------------------ test summary -------------------------------------------
const failing = (name, received, line) => `  ● sum › ${name}

    expect(received).toBe(expected) // Object.is equality

    Expected: 3
    Received: ${received}

      at Object.<anonymous> (src/sum.test.ts:${line}:21)
      at Promise.then (node_modules/jest-circus/build/utils.js:298:28)
`;

test('038: the summary keeps each failing name, its received value and where it failed', (t) => {
  const dir = scratch(t);
  const log = path.join(dir, 'jest.txt');
  writeFileSync(log, ` FAIL  src/sum.test.ts\n${failing('adds two numbers', 11, 12)}\n${failing('adds negatives', 11, 20)}\nTest Suites: 1 failed, 1 total\nTests:       2 failed, 2 total\nSnapshots:   0 total\nTime:        1.2 s\nRan all test suites.\n`);
  const r = spawnSync('bash', [SUMMARY, 'sh', '-c', `cat "${log}"; exit 1`], { encoding: 'utf8', env: { ...ENV, TMPDIR: dir } });
  assert.equal(r.status, 1);
  const shown = r.stdout.split('--- last lines')[0];
  for (const text of ['sum › adds two numbers', 'sum › adds negatives', 'src/sum.test.ts:12:21', 'src/sum.test.ts:20:21']) assert.ok(shown.includes(text), text);
  assert.equal(shown.match(/Received: 11/g).length, 2);
  assert.ok(!shown.includes('node_modules'));
});

// ------------------------------------------------------------ noisy logs ---------------------------------------------
function summary(t, content) {
  const dir = scratch(t);
  const log = path.join(dir, 'out.txt');
  writeFileSync(log, content);
  const r = spawnSync('bash', [SUMMARY, 'sh', '-c', `cat "${log}"; exit 1`], { encoding: 'utf8', env: { ...ENV, LANG: 'en_US.UTF-8', TMPDIR: dir } });
  return r.stdout.split('--- last lines')[0];
}
const tail = '\nTests:       1 failed, 1 total\nSnapshots:   0 total\nTime:        1 s\nRan all test suites.\nDone.\n';

test('038: repeated log lines and console frames do not push the failure out', (t) => {
  const noise = Array.from({ length: 80 }, (_, i) => `[api] request received\n  console.log\n    value\n\n      at Object.log (src/noise.ts:${i + 1}:11)\n`).join('');
  const shown = summary(t, `${noise}${failing('adds two numbers', 11, 12)}${tail}`);
  for (const text of ['sum › adds two numbers', 'Received: 11', 'src/sum.test.ts:12:21']) assert.ok(shown.includes(text), text);
});

test('038: a byte that is not UTF-8 does not empty the summary', (t) => {
  const shown = summary(t, Buffer.concat([Buffer.from([0xff, 0xfe, 0x0a]), Buffer.from(`${failing('adds two numbers', 11, 12)}${tail}`)]));
  for (const text of ['sum › adds two numbers', 'Received: 11']) assert.ok(shown.includes(text), text);
});

test('038: node --test and pytest failures keep their name and place', (t) => {
  const shown = summary(t, `  ✖ adds two numbers (1.2ms)\n    actual: 11,\n    expected: 3,\napp/loader.py:41: KeyError\n${tail}`);
  for (const text of ['✖ adds two numbers', 'actual: 11', 'expected: 3', 'app/loader.py:41: KeyError']) assert.ok(shown.includes(text), text);
});

// ------------------------------------------------------------ wrapped git --------------------------------------------
const pre = (command) => spawnSync('node', [HOOK, 'pretool'], {
  input: JSON.stringify({ session_id: 's1', cwd: '/nonexistent', tool_name: 'Bash', tool_input: { command } }), encoding: 'utf8', env: ENV,
}).status;

test('038: git push, merge and stash stay refused inside a rigorkit script', () => {
  for (const command of [
    'rigorkit script test-summary bash -c "git push"',
    "rigorkit script first-error sh -c 'yarn build && git merge main'",
    'rigorkit script test-summary eval "git stash"',
    'rigorkit script test-summary xargs git push',
    'rigorkit script test-summary find . -exec git push ;',
  ]) assert.equal(pre(command), 2, command);
});

test('038: what a rigorkit script is meant to run is still allowed', () => {
  for (const command of ['rigorkit script test-summary bash -c "yarn test"', 'rigorkit script first-error yarn build', 'rigorkit script test-summary sh -c "node --test a.mjs"']) {
    assert.equal(pre(command), 0, command);
  }
});
