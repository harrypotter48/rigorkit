// 036 — the agent runs test, build, lint and typecheck itself under the hard harness; without it the owner does.
// RF-IDs refer to specs/changes/036-agent-runs-checks/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { repo } from './rigorkit-fixture.mjs';

const read = (file) => readFileSync(path.join(repo, file), 'utf8');
const texts = execFileSync('git', ['ls-files', 'packs', 'specs/templates', 'AGENTS.md', 'README.md', 'site/README.md'], { cwd: repo, encoding: 'utf8' })
  .split('\n').filter((f) => f.endsWith('.md'));
const GATES = [
  /if declared; browser/i,
  /(install|installation)\/build\/lint\/typecheck\/[^.]*(require|need|remain)/i,
  /build, lint, typecheck[^.]*not authorized/i,
  /website check\/build[^.]*stay with the user/i,
  /does not run install\/build/i,
  /heavy commands\/infrastructure need explicit request/i,
];

test('036: RF-4.H1 no pack or project document still asks permission to run test, build, lint or typecheck', () => {
  const found = [];
  for (const file of texts) for (const gate of GATES) if (gate.test(read(file))) found.push(`${file}: ${gate}`);
  assert.deepEqual(found, []);
});

test('036: RF-1.H1 RF-2.H1 RF-5.H1 RF-6.E1 the global rules state who runs the checks', () => {
  const rules = read('packs/core/rules.md');
  assert.match(rules, /Claude\/Codex hooks/);
  assert.match(rules, /devbooster run/);
  assert.match(rules, /unasked/);
  assert.match(rules, /rigorkit install --harness/);
  assert.match(rules, /pending/);
});

test('036: RF-3.E1 an undeclared task is pending and no raw command runs', () => {
  assert.match(read('packs/core/rules.md'), /never raw/);
});

test('036: RF-2.F1 without the hooks a red test waits for the owner result', () => {
  assert.match(read('packs/sdd/skills/sdd-tests/SKILL.md'), /no hooks[^.]*owner[^.]*before commit/i);
});
