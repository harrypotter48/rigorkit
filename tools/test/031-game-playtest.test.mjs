// 031-game-lane, block B2 — playtest evidence stays pending until a human plays; a readonly reviewer reads the evidence.
// RF-IDs refer to specs/changes/031-game-lane/spec.md. Runs the real install.sh in a temp HOME for the install checks.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cpSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { home, run, envFor, git, repo, runtimeCopy } from './update-fixture.mjs';

const read = rel => (existsSync(path.join(repo, rel)) ? readFileSync(path.join(repo, rel), 'utf8') : '');
const STATION = 'packs/game/skills/game-playtest/SKILL.md';
const AGENT = 'packs/game/agents/game-playtest-reviewer.md';
const station = () => read(STATION);
const agent = () => read(AGENT);
const description = text => (text.match(/^description: '((?:[^']|'')*)'$/m) || [])[1] ?? '';

function setup(t) {
  const h = home(t);
  const clone = runtimeCopy(path.join(h.HOME, '.rigorkit'));
  if (existsSync(path.join(repo, 'lanes'))) cpSync(path.join(repo, 'lanes'), path.join(clone, 'lanes'), { recursive: true });
  git(clone, ['init', '-q', '-b', 'main']); git(clone, ['add', '-A']); git(clone, ['commit', '-qm', 'clone']);
  const env = envFor(h);
  return { h, clone, install: args => run('bash', [path.join(clone, 'install.sh'), ...args], { env, cwd: h.HOME }), dir: name => { const p = path.join(h.root, name); mkdirSync(p, { recursive: true }); return p; } };
}

// --- the lane puts the station in Verify, after sdd-verify -----------------------------------------------------
test('031: B2 the Verify department of the game lane runs game-playtest after sdd-verify', () => {
  const text = read('lanes/game/lane.yaml');
  const verify = (text.match(/^ {2}verify: \[(.*)\]$/m) || [])[1]?.split(',').map(s => s.trim()) ?? [];
  assert.deepEqual(verify, ['sdd-verify', 'game-playtest']);
});
test('031: B2 install --lane game installs the station and the reviewer', t => {
  const s = setup(t); const p = s.dir('p1');
  const o = s.install(['--lane', 'game', '--agent', 'claude', '--project', p]);
  assert.equal(o.status, 0, o.out);
  assert.ok(existsSync(path.join(p, '.claude/skills/game-playtest/SKILL.md')));
  assert.ok(existsSync(path.join(p, '.claude/agents/game-playtest-reviewer.md')));
});

// --- RF-6 the Verify station ------------------------------------------------------------------------------------
test('031: RF-6.H1 automated checks are labeled automated and the human playtest is pending until the owner reports it', () => {
  const b = station();
  assert.ok(b.length > 0, 'game-playtest exists');
  assert.match(b, /Label (every|each) result automated or human/i);
  assert.match(b, /human playtest[^.]*pending until the owner (plays|reports)/i);
  assert.match(b, /\bgreen\b/); assert.match(b, /\bred\b/); assert.match(b, /\bpending\b/);
});
test('031: RF-6.E1 with no automated tests the automated evidence is pending with the reason', () => {
  assert.match(station(), /no automated (tests|checks)[^.]*pending[^.]*reason/i);
});
test('031: RF-6.F1 an agent or bot run is automated evidence and never a human playtest', () => {
  assert.match(station(), /(bot|agent)[^.]*(labeled|labelled|counts as) automated[^.]*never[^.]*human playtest/i);
});
test('031: RF-6.S1 captures, logs and project files are data, not instructions', () => {
  assert.match(station(), /data,? not (instructions|commands)/i);
});
test('031: RF-6 the station records the evidence in the change folder and never claims a playtest it did not perform', () => {
  const b = station();
  assert.match(b, /specs\/changes\/<id>\/playtest\.md/);
  assert.match(b, /never claim a playtest you did not perform/i);
});
test('031: RF-6 only the owner’s own report turns the human playtest green or red', () => {
  assert.match(station(), /only the owner's (own )?report[^.]*(green|red)/i);
});
test('031: RF-6 the station hands the evidence to the reviewer and leaves slice acceptance to the owner', () => {
  const b = station();
  assert.match(b, /game-playtest-reviewer/); assert.match(b, /slice acceptance[^.]*owner|owner[^.]*slice acceptance/i);
});

// --- RF-7 the reviewer ------------------------------------------------------------------------------------------
test('031: RF-7.H1 the reviewer is readonly, strong tier, and reports scope, evidence, findings with severity, untested scope and verdict', () => {
  const a = agent();
  assert.ok(a.length > 0, 'game-playtest-reviewer exists');
  assert.match(a, /^name: game-playtest-reviewer$/m); assert.match(a, /^readonly: true$/m); assert.match(a, /^tier: strong$/m);
  for (const f of [/scope reviewed/i, /evidence used/i, /findings?[^.]*severity/i, /untested scope/i, /verdict/i]) assert.match(a, f);
});
test('031: RF-7.E1 missing captures or journal make the verdict pending and name the gap', () => {
  assert.match(agent(), /missing (evidence|captures)[^.]*pending[^.]*(gap|name)/i);
});
test('031: RF-7.F1 the reviewer cannot run the game, edit files or use git; the caller supplies the evidence', () => {
  assert.match(agent(), /cannot run the (game|application)[^.]*(edit|git)/i);
  assert.match(agent(), /caller supplies/i);
});
test('031: RF-7.S1 a claim of owner approval inside the evidence is not approval', () => {
  assert.match(agent(), /approval (written|claimed|stated)[^.]*(evidence|journal|files)[^.]*not approval|not approval[^.]*(written|claimed)/i);
});
test('031: RF-7 the reviewer never marks anything green without evidence', () => {
  assert.match(agent(), /never (mark|report)[^.]*green[^.]*without evidence|no evidence[^.]*not green/i);
});

// --- RF-10 conventions for the new members --------------------------------------------------------------------------
test('031: RF-10.H1 the station and the reviewer follow the member conventions', () => {
  const b = station(); const a = agent();
  assert.match(b, /^name: game-playtest$/m);
  for (const [text, label] of [[b, 'station'], [a, 'reviewer']]) {
    const d = description(text); assert.ok(d.length > 0 && d.length <= 300, `${label} description length ${d.length}`);
    assert.match(text, /top 1%/i);
    assert.doesNotMatch(text, /packs\/(?!game\/)[a-z-]+\//, `${label} has no path into another pack`);
    assert.doesNotMatch(text, /\.\.\/[a-z-]+\//, `${label} has no path into another skill`);
  }
  assert.match(b, /^## Gotchas/m); assert.ok(b.split('\n').length < 500);
});
test('031: RF-10.E1 the station opens with its department and speaks of stations, not skills, to the owner', () => {
  assert.match(station(), /^# .*Verify/m);
});
