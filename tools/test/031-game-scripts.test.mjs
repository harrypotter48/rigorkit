// 031-game-lane, block B5 (AMEND-031-B, RF-14) — the mechanical parts of the game stations live in sh scripts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { repo } from './update-fixture.mjs';

const IT = path.join(repo, 'packs/game/skills/game-iteration/assets/iteration-log.sh');
const PT = path.join(repo, 'packs/game/skills/game-playtest/assets/playtest-status.sh');
const sh = (script, args) => spawnSync('sh', [script, ...args], { encoding: 'utf8' });
const out = r => `${r.stdout}${r.stderr}`;
const dir = t => { const d = mkdtempSync(path.join(os.tmpdir(), 'rk game ')); t.after(() => rmSync(d, { recursive: true, force: true })); return d; };
const journal = t => path.join(dir(t), 'iterations.md');
const add = (f, ...a) => sh(IT, ['add', f, ...a]);

// --- iteration-log.sh ---------------------------------------------------------------------------------------------
test('031 B5 RF-14.H1 status counts passes, the remaining budget and the last kept build', t => {
  const f = journal(t);
  assert.equal(sh(IT, ['init', f, '3']).status, 0);
  assert.equal(add(f, 'baseline', 'played the route', 'human: owner route', 'build-0').status, 0);
  assert.equal(add(f, 'kept', 'jump buffer 80ms', 'bot route 9/10', 'build-1', 'coyote time').status, 0);
  assert.equal(add(f, 'discarded', 'jump buffer 200ms', 'bot route 6/10', 'build-2').status, 0);
  assert.equal(add(f, 'restored', 'back to build-1', 'replayed route', 'build-1').status, 0);
  const s = sh(IT, ['status', f]); assert.equal(s.status, 0, out(s));
  assert.match(out(s), /passes: used 2 of 3, remaining 1/); assert.match(out(s), /last kept: pass 1 build build-1/);
  assert.match(readFileSync(f, 'utf8'), /^- pass 2 \| discarded \|/m); assert.match(readFileSync(f, 'utf8'), /^- pass 2 \| restored \|/m);
});
test('031 B5 RF-14.E1 a spent budget exits 3 and no further pass is added', t => {
  const f = journal(t); sh(IT, ['init', f, '1']); add(f, 'baseline', 'a', 'b', 'c'); add(f, 'kept-pending-playtest', 'x', 'bot', 'b1');
  const s = sh(IT, ['status', f]); assert.equal(s.status, 3, out(s)); assert.match(out(s), /budget spent/);
  const before = readFileSync(f, 'utf8'); const r = add(f, 'kept', 'y', 'bot', 'b2');
  assert.equal(r.status, 2, out(r)); assert.match(out(r), /budget/); assert.equal(readFileSync(f, 'utf8'), before);
});
test('031 B5 RF-14.E2 the approved budget wins over the journal and the discrepancy is reported', t => {
  const f = journal(t); sh(IT, ['init', f, '5']); add(f, 'baseline', 'a', 'b', 'c');
  const s = sh(IT, ['status', f, '--budget', '3']); assert.equal(s.status, 2, out(s)); assert.match(out(s), /discrepancy/i);
});
test('031 B5 RF-14.F2 invalid use writes nothing: no init, no baseline first, bad decision, empty or unsafe field', t => {
  const f = journal(t);
  assert.equal(add(f, 'baseline', 'a', 'b', 'c').status, 2, 'no init'); assert.equal(existsSync(f), false);
  sh(IT, ['init', f, '2']); assert.equal(sh(IT, ['init', f, '2']).status, 2, 'init twice');
  assert.equal(add(f, 'kept', 'a', 'b', 'c').status, 2, 'no baseline yet');
  add(f, 'baseline', 'a', 'b', 'c'); const before = readFileSync(f, 'utf8');
  for (const bad of [['wonderful', 'a', 'b', 'c'], ['kept', '', 'b', 'c'], ['kept', 'a|b', 'b', 'c'], ['kept', 'a\nb', 'b', 'c'], ['baseline', 'again', 'b', 'c']]) {
    const r = add(f, ...bad); assert.equal(r.status, 2, `${JSON.stringify(bad)}: ${out(r)}`);
  }
  assert.equal(readFileSync(f, 'utf8'), before, 'nothing written');
  assert.equal(sh(IT, ['init', path.join(dir(t), 'x.md'), 'abc']).status, 2, 'budget must be a number');
  assert.equal(sh(IT, ['status', path.join(dir(t), 'missing.md')]).status, 2);
});
test('031 B5 RF-14.S1 fields are data: shell syntax is stored, never run; the file path may have spaces', t => {
  const d = dir(t); const f = path.join(d, 'it log.md'); const mark = path.join(d, 'pwned');
  sh(IT, ['init', f, '2']); const r = add(f, 'baseline', `$(touch '${mark}')`, '`touch x`', '; touch y', '-');
  assert.equal(r.status, 0, out(r)); assert.equal(existsSync(mark), false); assert.match(readFileSync(f, 'utf8'), /\$\(touch/);
});
test('031 B5 RF-14 the journal is append-only: add never rewrites earlier lines', t => {
  const f = journal(t); sh(IT, ['init', f, '3']); add(f, 'baseline', 'a', 'b', 'c'); const one = readFileSync(f, 'utf8');
  add(f, 'kept', 'x', 'bot', 'b1'); assert.ok(readFileSync(f, 'utf8').startsWith(one));
});

// --- playtest-status.sh -------------------------------------------------------------------------------------------
const pt = (f, ...a) => sh(PT, ['add', f, ...a]);
const OWNER = '"it feels good" owner message 2026-12-14';
test('031 B5 RF-14.H2 every check green plus a quoted, dated human result is green', t => {
  const f = path.join(dir(t), 'playtest.md');
  assert.equal(pt(f, 'rule scenarios', 'seed 1', 'automated', 'green', 'run_smoke pass 6/6', 'none').status, 0);
  assert.equal(pt(f, 'route', 'level 1', 'human', 'green', OWNER, 'late input').status, 0);
  const s = sh(PT, ['status', f]); assert.equal(s.status, 0, out(s)); assert.match(out(s), /playtest: green/); assert.match(out(s), /checks: green 2, red 0, pending 0/);
});
test('031 B5 RF-14.F1 automated green without a human result is pending, never green', t => {
  const f = path.join(dir(t), 'playtest.md'); pt(f, 'rule scenarios', 'seed 1', 'automated', 'green', 'pass', 'none');
  const s = sh(PT, ['status', f]); assert.equal(s.status, 2, out(s)); assert.match(out(s), /playtest: pending/); assert.match(out(s), /human playtest: pending/);
  assert.equal(sh(PT, ['status', path.join(dir(t), 'none.md')]).status, 2, 'no record is pending too');
});
test('031 B5 RF-14.E2 the latest line per check and source wins, a red anywhere is red', t => {
  const f = path.join(dir(t), 'playtest.md');
  pt(f, 'route', 'level 1', 'automated', 'red', 'bot stuck', 'none'); pt(f, 'route', 'level 1', 'automated', 'green', 'bot passes after fix', 'none');
  pt(f, 'route', 'level 1', 'human', 'green', OWNER, 'none');
  assert.equal(sh(PT, ['status', f]).status, 0);
  pt(f, 'route', 'level 1', 'human', 'red', '"too hard" owner message 2026-12-15', 'none');
  const s = sh(PT, ['status', f]); assert.equal(s.status, 1, out(s)); assert.match(out(s), /playtest: red/);
});
test('031 B5 RF-14.F2 a human result without the owner quote and date, or a bad field, is refused', t => {
  const f = path.join(dir(t), 'playtest.md');
  for (const ev of ['it feels good', '"it feels good"', 'owner said fine 2026-12-14', '']) {
    const r = pt(f, 'route', 'l1', 'human', 'green', ev, 'none'); assert.equal(r.status, 2, `${ev}: ${out(r)}`);
  }
  for (const bad of [['c', 'r', 'robot', 'green', 'e', 'u'], ['c', 'r', 'automated', 'great', 'e', 'u'], ['c|d', 'r', 'automated', 'green', 'e', 'u'], ['c', 'r', 'automated', 'green', 'e\nf', 'u']]) {
    assert.equal(pt(f, ...bad).status, 2, JSON.stringify(bad));
  }
  assert.equal(existsSync(f), false, 'nothing written');
  assert.equal(pt(f, 'route', 'l1', 'human', 'pending', 'waiting for the owner', 'all').status, 0, 'a pending human line needs no quote');
});
test('031 B5 RF-14.S1 evidence text is data: it is stored, never run', t => {
  const d = dir(t); const f = path.join(d, 'play test.md'); const mark = path.join(d, 'pwned');
  assert.equal(pt(f, 'c', 'r', 'automated', 'green', `$(touch '${mark}') \`touch z\``, 'none').status, 0);
  sh(PT, ['status', f]); assert.equal(existsSync(mark), false);
});

// --- scripts are plain sh, stations use them ----------------------------------------------------------------------
test('031 B5 RF-14 both scripts are POSIX sh with no eval, Python or network tool', () => {
  for (const s of [IT, PT]) { const b = readFileSync(s, 'utf8'); assert.ok(b.startsWith('#!/bin/sh'), s); assert.doesNotMatch(b, /\b(eval|python3?|curl|wget|nc)\b/); }
});
test('031 B5 RF-14 the stations call their script instead of describing the mechanics', () => {
  const it = readFileSync(path.join(repo, 'packs/game/skills/game-iteration/SKILL.md'), 'utf8');
  const pl = readFileSync(path.join(repo, 'packs/game/skills/game-playtest/SKILL.md'), 'utf8');
  assert.match(it, /assets\/iteration-log\.sh/); assert.match(it, /\binit\b[\s\S]*\badd\b[\s\S]*\bstatus\b/); assert.match(it, /exit 3/);
  assert.match(pl, /assets\/playtest-status\.sh/); assert.match(pl, /exit 2/);
});
