// 031-game-lane B5 — findings of the independent review (defects 1-2, improvements 3-6). Added after the freeze of 031-game-scripts.test.mjs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { repo } from './update-fixture.mjs';

const IT = path.join(repo, 'packs/game/skills/game-iteration/assets/iteration-log.sh');
const PT = path.join(repo, 'packs/game/skills/game-playtest/assets/playtest-status.sh');
const sh = (script, args, cwd) => spawnSync('sh', [script, ...args], { encoding: 'utf8', cwd });
const out = r => `${r.stdout}${r.stderr}`;
const dir = t => { const d = mkdtempSync(path.join(os.tmpdir(), 'rk game ')); t.after(() => rmSync(d, { recursive: true, force: true })); return d; };
const OWNER = '"fine" owner message 2026-12-14';
const rec = (f, lines) => writeFileSync(f, `# playtest record\n${lines.join('\n')}\n`);
const status = f => sh(PT, ['status', f]);

test('031 review B5 D1: a budget with a leading zero, zero or an absurd length is refused', t => {
  const d = dir(t);
  for (const b of ['08', '0010', '0', '1234567', '-1', '1e3']) { const r = sh(IT, ['init', path.join(d, `j${b}.md`), b]); assert.equal(r.status, 2, `${b}: ${out(r)}`); assert.equal(existsSync(path.join(d, `j${b}.md`)), false); }
  const f = path.join(d, 'tampered.md'); writeFileSync(f, '# iterations (budget: 08)\n- pass 0 | baseline | a | b | c | -\n');
  const s = sh(IT, ['status', f]); assert.equal(s.status, 2, out(s)); assert.equal(sh(IT, ['add', f, 'kept', 'x', 'y', 'z']).status, 2);
});
test('031 review B5 I3: a restore is accepted once, right after its discard', t => {
  const f = path.join(dir(t), 'j.md'); sh(IT, ['init', f, '3']); sh(IT, ['add', f, 'baseline', 'a', 'b', 'c']); sh(IT, ['add', f, 'discarded', 'x', 'y', 'z']);
  assert.equal(sh(IT, ['add', f, 'restored', 'r', 'y', 'c']).status, 0); const before = readFileSync(f, 'utf8');
  const again = sh(IT, ['add', f, 'restored', 'r2', 'y', 'c']); assert.equal(again.status, 2, out(again)); assert.equal(readFileSync(f, 'utf8'), before);
});
test('031 review B5 I5/I6: a matching approved budget passes; a journal named like an option works as a file', t => {
  const d = dir(t); const f = path.join(d, 'j.md'); sh(IT, ['init', f, '3']); sh(IT, ['add', f, 'baseline', 'a', 'b', 'c']);
  assert.equal(sh(IT, ['status', f, '--budget', '3']).status, 0);
  assert.equal(sh(IT, ['init', '-x', '2'], d).status, 0); assert.ok(existsSync(path.join(d, '-x')));
  assert.equal(sh(IT, ['status', '-x'], d).status, 0);
});
test('031 review B5 D2: an invalid, short or mis-cased line never counts as green', t => {
  const d = dir(t);
  const cases = {
    blockedHuman: ['- a | r | automated | green | e | u', '- b | r | human | blocked | e | u'],
    shortLine: ['- a | r | automated | green | e | u', '- b | r | human | green'],
    upperSource: ['- a | r | automated | green | e | u', `- b | r | Human | green | ${OWNER} | u`],
    emptyState: ['- a | r | automated | green | e | u', `- b | r | human |  | ${OWNER} | u`],
    badAutomated: ['- a | r | automated | blocked | e | u', `- b | r | human | green | ${OWNER} | u`],
    noQuoteInFile: ['- a | r | automated | green | e | u', '- b | r | human | green | owner said fine 2026-12-14 | u'],
    fakeDate: ['- a | r | automated | green | e | u', '- b | r | human | green | "x" 2026-99-99 | u'],
  };
  for (const [name, lines] of Object.entries(cases)) {
    const f = path.join(d, `${name}.md`); rec(f, lines); const s = status(f);
    assert.notEqual(s.status, 0, `${name}: ${out(s)}`); assert.doesNotMatch(out(s), /^playtest: green/m, name);
  }
});
test('031 review B5 D2: human pending beside automated green stays pending; no automated check is pending; zero checks is pending', t => {
  const d = dir(t);
  const a = path.join(d, 'a.md'); rec(a, ['- a | r | automated | green | e | u', '- b | r | human | pending | waiting | all']); assert.equal(status(a).status, 2);
  const b = path.join(d, 'b.md'); rec(b, [`- b | r | human | green | ${OWNER} | u`]); const sb = status(b); assert.equal(sb.status, 2, out(sb)); assert.match(out(sb), /no automated check/);
  const c = path.join(d, 'c.md'); rec(c, []); assert.equal(status(c).status, 2);
});
test('031 review B5 D2: a CRLF file with valid records is read correctly', t => {
  const f = path.join(dir(t), 'ok.md'); rec(f, ['- a | r | automated | green | e | u\r', `- b | r | human | green | ${OWNER} | u\r`]);
  const s = status(f); assert.equal(s.status, 0, out(s));
});
test('031 review B5 I4: the station says the script checks the format only and the owner message is the control', () => {
  const b = readFileSync(path.join(repo, 'packs/game/skills/game-playtest/SKILL.md'), 'utf8');
  assert.match(b, /only checks the format/); assert.match(b, /cannot tell who typed them/); assert.match(b, /owner's own chat message/);
});
test('031 review B5 I4: add refuses an impossible date', t => {
  const f = path.join(dir(t), 'p.md'); for (const ev of ['"x" 2026-99-99', '"a" 1234-56-78', '"a" 2026-12-32']) assert.equal(sh(PT, ['add', f, 'c', 'r', 'human', 'green', ev, 'u']).status, 2, ev);
  assert.equal(existsSync(f), false);
});
