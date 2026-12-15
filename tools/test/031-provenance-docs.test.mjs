// 031-game-lane, block B4 — provenance (RF-11) and documentation (RF-12, RF-13) of the game and godot packs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { repo } from './update-fixture.mjs';

const read = rel => (existsSync(path.join(repo, rel)) ? readFileSync(path.join(repo, rel), 'utf8') : '');
const UPSTREAM = 'https://github.com/gamedev-skills/awesome-gamedev-agent-skills';
const members = pack => {
  const out = [];
  for (const kind of ['skills', 'agents']) {
    const dir = path.join(repo, 'packs', pack, kind);
    if (!existsSync(dir)) continue;
    for (const e of readdirSync(dir, { withFileTypes: true })) out.push(kind === 'skills' ? `${kind}/${e.name}/SKILL.md` : `${kind}/${e.name}`);
  }
  return out;
};
const names = { game: ['game-iteration', 'game-playtest', 'game-playtest-reviewer'], godot: ['godot-gdscript', 'godot-gdscript-headless-testing'] };

test('031 B4 RF-11.H1 each new pack has a notice naming the source, a license copy and the modifications', () => {
  for (const p of ['game', 'godot']) {
    const n = read(`packs/${p}/NOTICE.md`);
    assert.ok(n.includes(UPSTREAM), `${p} source`); assert.match(n, /Apache License,? (2\.0|Version 2\.0)/); assert.match(n, /badbc5682364339aa7976984c8348c8a754c2671/);
    assert.match(n, /Copyright 2026 Abhishek Barali/); assert.match(n, /modif/i);
    for (const m of names[p]) assert.ok(n.includes(m), `${p} notice lists ${m}`);
    const l = read(`packs/${p}/LICENSE-APACHE-2.0`);
    assert.match(l, /Apache License\s+Version 2\.0, January 2004/); assert.match(l, /END OF TERMS AND CONDITIONS/); assert.ok(l.split('\n').length > 150);
  }
});
test('031 B4 RF-11.F1 every adapted member carries the modification note that points to its pack notice', () => {
  for (const p of ['game', 'godot']) for (const m of members(p)) {
    const b = read(`packs/${p}/${m}`);
    assert.match(b, /Apache-2\.0/, `${p}/${m}`); assert.match(b, /pack notice/i, `${p}/${m}`);
  }
});
test('031 B4 RF-11 the notice names no member that does not exist', () => {
  for (const p of ['game', 'godot']) {
    const listed = new Set((read(`packs/${p}/NOTICE.md`).match(/\b(?:game|godot)-[a-z-]+/g) || []));
    const real = new Set(names[p]);
    for (const l of listed) assert.ok(real.has(l) || l === `${p}-`, `${p}: ${l}`);
  }
});
test('031 B4 RF-12.H1 each pack README lists every member and the game README carries the lane table', () => {
  for (const p of ['game', 'godot']) {
    const r = read(`packs/${p}/README.md`); assert.ok(r.length > 200, `${p} README`);
    for (const m of names[p]) assert.ok(r.includes(m), `${p} README lists ${m}`);
  }
  const g = read('packs/game/README.md');
  for (const d of ['Understand', 'Design', 'Build', 'Verify', 'Learn']) assert.match(g, new RegExp(`\\| ${d} \\|`));
  for (const s of ['game-iteration', 'game-playtest', 'sdd-implement', 'sdd-verify']) assert.ok(g.includes(s));
  assert.match(g, /rigorkit lane set game/); assert.match(g, /godot/i);
});
test('031 B4 RF-12.E1 the docs no longer say software is the only implemented lane and name the game lane', () => {
  for (const f of ['README.md', 'AGENTS.md', 'packs/core/README.md', 'specs/capabilities/factory-lanes/spec.md']) {
    const b = read(f);
    assert.doesNotMatch(b, /software is the only implemented lane/i, f); assert.doesNotMatch(b, /Software is the only implemented lane/, f);
    assert.match(b, /\bgame\b/i, f);
  }
  assert.match(read('README.md'), /rigorkit install --lane game/);
  assert.match(read('specs/capabilities/factory-lanes/spec.md'), /Lanes today: software, game/);
});
test('031 B4 RF-12.F1 the pack names in the docs are the real ones', () => {
  const docs = ['README.md', 'AGENTS.md', 'packs/game/README.md', 'packs/godot/README.md'].map(read).join('\n');
  for (const n of Object.values(names).flat()) assert.ok(docs.includes(n) || n === 'game-playtest-reviewer' || n === 'godot-gdscript-headless-testing', n);
  assert.doesNotMatch(docs, /games-[a-z]+/, 'pack prefix is game-, not games-');
});
test('031 B4 RF-13 the game docs speak of stations, not skills, and carry no Python', () => {
  for (const f of ['packs/game/README.md', 'packs/godot/README.md']) {
    const b = read(f); assert.doesNotMatch(b, /\bskills?\b/i, f); assert.doesNotMatch(b, /\bpython3?\b/i, f);
  }
});
