// 031-game-lane — findings of the final independent review (D1, D2, I3, I4, I5).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { repo } from './update-fixture.mjs';
const read = rel => (existsSync(path.join(repo, rel)) ? readFileSync(path.join(repo, rel), 'utf8') : '');

test('031 final D1: the README pack table and AGENTS.md name the game and godot packs', () => {
  const r = read('README.md');
  assert.match(r, /^\| \[game\]\(packs\/game\/README\.md\) \|/m); assert.match(r, /^\| \[godot\]\(packs\/godot\/README\.md\) \|/m);
  assert.match(read('AGENTS.md'), /game \(lane stations\) and godot \(engine specialists\)/);
});
test('031 final D2: the ratchet baseline lives at a stable path that survives archiving the change', () => {
  assert.ok(existsSync(path.join(repo, 'specs/baselines/content-ratchet.txt')));
  assert.equal(existsSync(path.join(repo, 'specs/archive/031-game-lane/baseline.txt')), false);
  assert.match(read('AGENTS.md'), /--baseline specs\/baselines\/content-ratchet\.txt/);
  for (const t of ['011-close-commit', '013-deferred-file', '014-roadmap', '024-rules-check']) assert.match(read(`tools/test/${t}.test.mjs`), /specs\/baselines\/content-ratchet\.txt/, t);
});
test('031 final I3: the manual engine run is recorded in the change', () => {
  const e = read('specs/archive/031-game-lane/evidence.md'); assert.match(e, /Godot 4\.8\.stable/); assert.match(e, /timed out after 3s/); assert.match(e, /Pending \(owner\)/);
  assert.doesNotMatch(read('specs/archive/031-game-lane/tasks.md'), /recorded as pending until executed/);
});
test('031 final I4/I5: the changelog says that --pack all installs both packs and which scripts are sh', () => {
  const c = read('CHANGELOG.md').split('## 0.10.0')[0];
  assert.match(c, /`--pack all` now also installs both packs/); assert.match(c, /run_smoke\.sh/); assert.doesNotMatch(c, /all in sh/);
});
test('031 final I1/I2: the resume state and the spec are no longer stale', () => {
  const t = read('specs/archive/031-game-lane/tasks.md'); const s = read('specs/archive/031-game-lane/spec.md');
  assert.doesNotMatch(t, /baseline size and VERSION bump \(B4\); owner acceptance of B1/); assert.match(t, /Final independent review: needs changes/);
  assert.match(t, /031-game-scripts/); assert.doesNotMatch(s, /^Pending\. No red tests/m); assert.doesNotMatch(s, /^- \[NEEDS CLARIFICATION\]/m);
});
