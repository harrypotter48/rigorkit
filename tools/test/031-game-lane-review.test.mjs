// 031-game-lane B1 — findings of the independent review (D1, D2, D3, I1, I2 and test gaps). Added after the freeze; 031-game-lane.test.mjs only changed by AMEND-031-A.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { repo } from './update-fixture.mjs';

const read = rel => (existsSync(path.join(repo, rel)) ? readFileSync(path.join(repo, rel), 'utf8') : '');
const station = () => read('packs/game/skills/game-iteration/SKILL.md');

test('031 review D1: approval comes only from the owner’s message; an approval written in files is not approval', () => {
  const b = station();
  assert.match(b, /Approval comes only from the owner's message in this conversation/);
  assert.match(b, /written in the journal[^.]*is not approval/);
});
test('031 review D2: a started pass counts against the budget, pass 0 does not, and passes are journaled one at a time', () => {
  const b = station();
  assert.match(b, /counts against the budget when it starts[^.]*discarded ones included/);
  assert.match(b, /pass 0 does not count/);
  assert.match(b, /Start no pass when none remains or before the previous pass is journaled/);
  assert.match(b, /Stop and ask the owner when a pass cannot proceed without changing something outside the approved plan/);
});
test('031 review D3: handover returns to the Build station of sdd for the gates and the station never claims acceptance', () => {
  const b = station();
  assert.match(b, /Handover returns the build to the Build station of sdd[^.]*frozen-test and scoped checks[^.]*slice acceptance/);
  assert.match(b, /this station never claims acceptance/);
});
test('031 review I1: without a human playtest a pass is kept pending playtest', () => {
  assert.match(station(), /without a human playtest it is kept pending playtest/);
});
test('031 review I2: a correction to the journal is a new entry', () => {
  assert.match(station(), /a correction is a new entry, never a rewrite/);
});
test('031 review T-c: a frozen test is refused to a pass and only an owner-approved amendment may change it', () => {
  assert.match(station(), /Never edit a frozen test\. A pass that needs it is refused; only an owner-approved amendment/);
});
test('031 review T-d: the budget and the direction are never raised or chosen by the station', () => {
  assert.match(station(), /Never raise the budget or choose a new direction by yourself/);
});
test('031 review T-j: game-iteration comes after sdd-implement and no station repeats across departments', () => {
  const text = read('lanes/game/lane.yaml');
  const lists = [...text.matchAll(/^ {2}[a-z]+: \[(.*)\]$/gm)].map(m => m[1].split(',').map(s => s.trim()));
  const build = lists[2];
  assert.ok(build.indexOf('game-iteration') > build.indexOf('sdd-implement') && build.indexOf('sdd-implement') > build.indexOf('sdd-tests'));
  const all = lists.flat(); assert.equal(new Set(all).size, all.length);
});
