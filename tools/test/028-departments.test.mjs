// 028-departments-flow — departments are the flow, the lane fills them.
// RF-IDs refer to specs/changes/028-departments-flow/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const read = (rel) => readFileSync(path.join(repo, rel), 'utf8');
const DEPARTMENTS = ['Understand', 'Design', 'Build', 'Verify', 'Learn'];
const SHARED = 'Label work by department, never by spec/change ID, stage number or skill name; an ID is only a reference.';
const SKILL_HEADER = /^# .* · (Understand|Design|Build|Verify|Learn|Caller department|Current department)/m;
const AGENT_LINE = /^Department: (Understand|Design|Build|Verify|Learn|caller)\b/m;

const skillFiles = () => readdirSync(path.join(repo, 'packs/sdd/skills'), { withFileTypes: true })
  .filter((d) => d.isDirectory()).map((d) => `packs/sdd/skills/${d.name}/SKILL.md`);
const agentFiles = () => readdirSync(path.join(repo, 'packs/sdd/agents')).map((f) => `packs/sdd/agents/${f}`);
const declares = (file, text) => (file.includes('/agents/') ? AGENT_LINE : SKILL_HEADER).test(text);

function stageRows() {
  const lines = read('packs/sdd/README.md').split('\n');
  const start = lines.findIndex((l) => l.trim() === '## Stages');
  const table = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    if (lines[i].startsWith('|')) table.push(lines[i]);
    else if (table.length) break;
  }
  const cells = (l) => l.split('|').slice(1, -1).map((c) => c.trim());
  return { header: cells(table[0]), rows: table.slice(2).map(cells) };
}

function laneSection() {
  const text = read('packs/sdd/README.md');
  const at = text.search(/^## .*lane/mi);
  return at < 0 ? '' : text.slice(at).split(/\n## /)[0];
}

test('028: RF-1.H1 the core rules list the five departments and the open/close format', () => {
  const rules = read('packs/core/rules.md');
  assert.ok(DEPARTMENTS.every((d) => rules.includes(d)), 'five names');
  assert.match(rules, /Understand, Design, Build, Verify, Learn/);
  assert.match(rules, /Department · /);
  assert.match(rules, /result → next/);
});

test('028: RF-1.E1 the core rules say an ID is only a reference', () => {
  assert.ok(read('packs/core/rules.md').includes(SHARED));
});

test('028: RF-1.F1 the old clause that names "the department" without listing them is gone', () => {
  assert.ok(!read('packs/core/rules.md').includes('Factory: entry=department + actions'));
});

test('028: RF-2.H1 every stage row of the SDD README has a Department', () => {
  const { header, rows } = stageRows();
  assert.ok(header.includes('Department'), `header: ${header.join(',')}`);
  const col = header.indexOf('Department');
  assert.ok(rows.length >= 13, `rows: ${rows.length}`);
  for (const row of rows) assert.ok(DEPARTMENTS.includes(row[col]), `row: ${row.join(' | ')}`);
});

test('028: RF-2.E1 the software lane table maps each department to stations and test preparation is in Build', () => {
  const lane = laneSection();
  assert.ok(lane, 'a lane section exists');
  for (const d of DEPARTMENTS) assert.match(lane, new RegExp(`^\\|\\s*${d}\\s*\\|`, 'm'), d);
  const build = lane.split('\n').find((l) => /^\|\s*Build\s*\|/.test(l)) || '';
  assert.match(build, /sdd-tests/);
  assert.match(lane, /lane (defines|decides)/i);
});

test('028: RF-2.F1 no stage row lacks a department', () => {
  const { header, rows } = stageRows();
  const col = header.indexOf('Department');
  assert.ok(col >= 0 && rows.every((r) => r[col]));
});

test('028: RF-3.H1 every SDD skill and agent declares a department or the caller', () => {
  for (const file of [...skillFiles(), ...agentFiles()]) assert.ok(declares(file, read(file)), file);
});

test('028: RF-3.E1 the four shared members take the department of the caller or of the current work', () => {
  assert.match(read('packs/sdd/skills/sdd-explain/SKILL.md'), /^# .* · Caller department/m);
  assert.match(read('packs/sdd/skills/sdd-resume/SKILL.md'), /^# .* · (Current|Caller) department/m);
  assert.match(read('packs/sdd/agents/sdd-explorer.md'), /^Department: caller/m);
  assert.match(read('packs/sdd/agents/sdd-reviewer.md'), /^Department: caller/m);
});

test('028: RF-3.F1 the declaration check fails for a member without a department', () => {
  assert.equal(declares('packs/sdd/skills/x/SKILL.md', '---\nname: x\n---\n\n# Stage 9\n'), false);
  assert.equal(declares('packs/sdd/agents/x.md', '---\nname: x\n---\nDepartment: Cooking.\n'), false);
});

test('028: RF-4.H1 resume reports the department first and the stage inside it', () => {
  const resume = read('packs/sdd/skills/sdd-resume/SKILL.md');
  assert.match(resume, /department first/i);
  assert.match(resume, /then the stage|stage inside/i);
});

test('028: RF-4.E1 resume says the next department or approval from the lane table', () => {
  const resume = read('packs/sdd/skills/sdd-resume/SKILL.md');
  assert.match(resume, /lane table/i);
  assert.match(resume, /next department/i);
});

test('028: RF-4.F1 resume still lists changes and asks when no ID is given', () => {
  assert.match(read('packs/sdd/skills/sdd-resume/SKILL.md'), /Missing ID=>list changes\/ask/);
});

test('028: RF-5.H1 the repository rules and the sdd-init template carry the rule', () => {
  for (const file of ['AGENTS.md', 'packs/sdd/skills/sdd-init/templates/AGENTS.md']) {
    const text = read(file);
    assert.ok(DEPARTMENTS.every((d) => text.includes(d)), file);
    assert.ok(text.includes(SHARED), file);
  }
});

test('028: RF-5.E1 the rule has the same wording in the three homes', () => {
  for (const file of ['packs/core/rules.md', 'AGENTS.md', 'packs/sdd/skills/sdd-init/templates/AGENTS.md']) {
    assert.ok(read(file).includes(SHARED), file);
  }
});

test('028: RF-5.F1 the template adds no project-specific names', () => {
  const template = read('packs/sdd/skills/sdd-init/templates/AGENTS.md');
  assert.doesNotMatch(template, /HU-\d|specs\/changes\/0\d\d|rigorkit\/specs/);
});
