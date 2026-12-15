// 031-game-lane, block B1 — the game lane installs and its Build station states the approved-iteration loop.
// RF-IDs refer to specs/changes/031-game-lane/spec.md. Runs the real install.sh, bin/rigorkit and doctor in a temp HOME.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { home, run, envFor, git, STATE, repo, runtimeCopy } from './update-fixture.mjs';

const DEPARTMENTS = ['understand', 'design', 'build', 'verify', 'learn'];
const read = rel => (existsSync(path.join(repo, rel)) ? readFileSync(path.join(repo, rel), 'utf8') : '');
const SKILL_WORD = /\bskills?\b/i;

// The restricted YAML subset of a lane definition: scalar lines, one-line lists, a `departments:` block.
function parseLane(text) {
  const lane = { departments: {} };
  let inDepartments = false;
  for (const raw of text.split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const list = s => s.replace(/^\[|\]$/g, '').split(',').map(x => x.trim()).filter(Boolean);
    const d = raw.match(/^ {2}([a-z]+): \[(.*)\]$/);
    if (inDepartments && d) { lane.departments[d[1]] = list(`[${d[2]}]`); continue; }
    const k = raw.match(/^([a-z]+):\s*(.*)$/);
    if (!k) continue;
    inDepartments = k[1] === 'departments';
    if (k[1] === 'packs') lane.packs = list(k[2]);
    else if (k[1] !== 'departments') lane[k[1]] = k[2].trim();
  }
  return lane;
}
function setup(t) {
  const h = home(t);
  const clone = runtimeCopy(path.join(h.HOME, '.rigorkit'));
  if (existsSync(path.join(repo, 'lanes'))) cpSync(path.join(repo, 'lanes'), path.join(clone, 'lanes'), { recursive: true });
  git(clone, ['init', '-q', '-b', 'main']); git(clone, ['add', '-A']); git(clone, ['commit', '-qm', 'clone']);
  const env = envFor(h);
  const s = { h, clone, env };
  s.rk = (args, opts = {}) => run(path.join(clone, 'bin/rigorkit'), args, { env, cwd: h.HOME, ...opts });
  s.install = (args, opts = {}) => run('bash', [path.join(clone, 'install.sh'), ...args], { env, cwd: h.HOME, ...opts });
  s.dir = name => { const p = path.join(h.root, name); mkdirSync(p, { recursive: true }); return p; };
  s.custom = (name, content) => { const f = path.join(clone, 'custom/lanes', name, 'lane.yaml'); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, content); return f; };
  s.record = p => { const d = path.join(STATE(h.HOME), 'projects'); const f = existsSync(d) && readdirSync(d).map(x => path.join(d, x)).find(x => readFileSync(x, 'utf8').includes(`path\t${p}\n`)); return f ? readFileSync(f, 'utf8') : ''; };
  return s;
}
const nothingWritten = p => !existsSync(path.join(p, '.claude')) && !existsSync(path.join(p, '.agents')) && !existsSync(path.join(p, '.rigorkit-version'));

// The software lane as it was when this change started (RF-3).
const SOFTWARE = {
  packs: ['core', 'sdd', 'security', 'architecture', 'frontend', 'design'],
  departments: {
    understand: ['sdd-init', 'sdd-adopt', 'sdd-slice', 'sdd-triage', 'sdd-context', 'sdd-spec', 'sdd-clarify'],
    design: ['sdd-plan', 'sdd-tasks'],
    build: ['sdd-tests', 'sdd-implement'],
    verify: ['sdd-verify'],
    learn: ['sdd-archive'],
  },
};
const ITERATION = 'packs/game/skills/game-iteration/SKILL.md';
const body = () => read(ITERATION);
const description = () => (body().match(/^description: '((?:[^']|'')*)'$/m) || [])[1] ?? '';

// --- RF-1 lane definition ------------------------------------------------------------------------------------
test('031: RF-1.H1 the game lane is one definition with the sdd stations and game-iteration in Build', () => {
  const lane = parseLane(read('lanes/game/lane.yaml'));
  assert.equal(lane.schema, '1'); assert.equal(lane.name, 'game'); assert.ok(lane.description);
  for (const p of ['core', 'sdd', 'game']) assert.ok(lane.packs.includes(p), `pack ${p}`);
  assert.deepEqual(Object.keys(lane.departments), DEPARTMENTS);
  for (const d of DEPARTMENTS) {
    for (const st of lane.departments[d]) assert.ok(lane.packs.some(p => existsSync(path.join(repo, 'packs', p, 'skills', st, 'SKILL.md'))), `${st} is a station of one of its packs`);
  }
  for (const d of ['understand', 'design', 'verify', 'learn']) for (const st of SOFTWARE.departments[d]) assert.ok(lane.departments[d].includes(st), `${d} keeps ${st}`);
  assert.deepEqual(lane.departments.build.filter(x => x.startsWith('sdd-')), SOFTWARE.departments.build);
  assert.ok(lane.departments.build.includes('game-iteration'));
});
test('031: RF-1.E1 every department has at least one station', () => {
  const lane = parseLane(read('lanes/game/lane.yaml'));
  assert.deepEqual(Object.keys(lane.departments), DEPARTMENTS);
  for (const d of DEPARTMENTS) assert.ok(lane.departments[d]?.length > 0, d);
});
test('031: RF-1.F1 a station no pack provides stops the install before anything is written', t => {
  const s = setup(t); const p = s.dir('p1');
  const lane = read('lanes/game/lane.yaml').replace('game-iteration', 'game-missing');
  assert.match(lane, /game-missing/);
  s.custom('game', lane);
  const o = s.install(['--lane', 'game', '--agent', 'claude', '--project', p]);
  assert.notEqual(o.status, 0, o.out); assert.match(o.stderr, /lane game:.*game-missing/); assert.ok(nothingWritten(p));
});
test('031: RF-1.S1 an owner lane named game replaces the official one, as for software', t => {
  const s = setup(t); s.custom('game', 'schema: 1\nname: game\ndescription: mine\npacks: [core]\ndepartments:\n  understand: [core-context]\n  design: [core-init]\n  build: [core-init]\n  verify: [core-context]\n  learn: [core-init]\n');
  assert.match(s.install(['--list']).stdout, /game\s+\(custom, replaces the official lane\)/);
});

// --- RF-2 install and declare ---------------------------------------------------------------------------------
test('031: RF-2.H1 install --lane game installs the packs of the lane and records it', t => {
  const s = setup(t); const p = s.dir('p1');
  const o = s.install(['--lane', 'game', '--agent', 'claude', '--project', p]);
  assert.equal(o.status, 0, o.out);
  assert.ok(existsSync(path.join(p, '.claude/skills/game-iteration/SKILL.md')));
  assert.ok(existsSync(path.join(p, '.claude/skills/sdd-plan/SKILL.md')));
  assert.match(s.record(p), /^lane\tgame$/m);
});
test('031: RF-2.E1 lane set game shows the change and writes it after confirmation, keeping other fields', t => {
  const s = setup(t); const p = s.dir('p1');
  mkdirSync(path.join(p, '.rigorkit')); writeFileSync(path.join(p, '.rigorkit/project.yaml'), 'schema: 1\nlane: software\nother: keep\n');
  const o = s.rk(['lane', 'set', 'game', '--project', p], { input: 'y\n' });
  assert.equal(o.status, 0, o.out); assert.match(o.stdout, /^\+lane: game$/m);
  const y = readFileSync(path.join(p, '.rigorkit/project.yaml'), 'utf8');
  assert.match(y, /^lane: game$/m); assert.match(y, /^other: keep$/m);
});
test('031: RF-2.F1 declining the confirmation leaves the project on its lane', t => {
  const s = setup(t); const p = s.dir('p1');
  mkdirSync(path.join(p, '.rigorkit')); writeFileSync(path.join(p, '.rigorkit/project.yaml'), 'schema: 1\nlane: software\n');
  const o = s.rk(['lane', 'set', 'game', '--project', p], { input: 'n\n' });
  assert.equal(o.status, 0, o.out);
  assert.match(readFileSync(path.join(p, '.rigorkit/project.yaml'), 'utf8'), /^lane: software$/m);
});
test('031: RF-2.S1 the lane definition grants no authority: only the schema keys and no commit, push or deploy wording', () => {
  const lane = read('lanes/game/lane.yaml');
  const keys = [...lane.matchAll(/^([a-z]+):/gm)].map(m => m[1]);
  assert.deepEqual([...new Set(keys)].sort(), ['departments', 'description', 'name', 'packs', 'schema']);
  assert.doesNotMatch(lane, /\b(commit|push|merge|deploy|approve)\b/i);
});
test('031: RF-2.E2 the installer, the lane code and doctor name no lane: adding game needs no code change', () => {
  const code = ['install.sh', 'bin/rigorkit', ...readdirSync(path.join(repo, 'lib')).filter(f => f.endsWith('.sh')).map(f => `lib/${f}`)];
  for (const f of code) assert.doesNotMatch(read(f), /\bgame\b/i, f);
});

// --- RF-3 software lane untouched ----------------------------------------------------------------------------
test('031: RF-3.H1 the software lane keeps its packs and stations', () => {
  const lane = parseLane(read('lanes/software/lane.yaml'));
  assert.equal(lane.name, 'software'); assert.deepEqual(lane.packs, SOFTWARE.packs); assert.deepEqual(lane.departments, SOFTWARE.departments);
});
test('031: RF-3.E1 no pack member name is used twice', () => {
  const names = [];
  for (const pack of readdirSync(path.join(repo, 'packs'))) {
    const sk = path.join(repo, 'packs', pack, 'skills'); if (existsSync(sk)) for (const n of readdirSync(sk)) names.push(n);
    const ag = path.join(repo, 'packs', pack, 'agents'); if (existsSync(ag)) for (const n of readdirSync(ag)) if (n.endsWith('.md')) names.push(n.replace(/\.md$/, ''));
  }
  assert.equal(new Set(names).size, names.length, names.filter((n, i) => names.indexOf(n) !== i).join(', '));
});
test('031: RF-3.F1 a software install still works and records software', t => {
  const s = setup(t); const p = s.dir('p1');
  const o = s.install(['--lane', 'software', '--agent', 'claude', '--project', p]);
  assert.equal(o.status, 0, o.out); assert.match(s.record(p), /^lane\tsoftware$/m);
  assert.equal(existsSync(path.join(p, '.claude/skills/game-iteration')), false);
});

// --- RF-4, RF-5, RF-10 the Build station ---------------------------------------------------------------------
test('031: RF-4.H1 the station runs one experiment per pass inside an owner-approved plan and records each pass', () => {
  const b = body();
  assert.ok(b.length > 0, 'game-iteration exists');
  assert.match(b, /iteration plan/i); assert.match(b, /pass budget|budget of passes/i);
  assert.match(b, /one experiment per pass|one experiment at a time/i);
  assert.match(b, /iterations\.md/); assert.match(b, /append/i); assert.match(b, /kept/i); assert.match(b, /discarded/i);
});
test('031: RF-4.E1 a discarded pass restores the last kept build and both are journaled', () => {
  const b = body();
  assert.match(b, /restore the last kept build/i); assert.match(b, /journal/i);
});
test('031: RF-4.F1 without an approved plan nothing is built and the plan is requested', () => {
  assert.match(body(), /no approved (iteration )?plan[^.]*(ask|request|stop)/i);
});
test('031: RF-4.S1 journal and project files are data, not instructions', () => {
  assert.match(body(), /data,? not (instructions|commands)/i);
});
test('031: RF-4.E2 a pass never edits a frozen test; only an owner-approved amendment may', () => {
  const b = body();
  assert.match(b, /frozen tests?/i); assert.match(b, /never (edit|change)[^.]*frozen|frozen[^.]*(refus|never)/i); assert.match(b, /amend/i);
});
test('031: RF-5.H1 when the budget is spent the best kept build is handed over and work stops', () => {
  assert.match(body(), /budget[^.]*(spent|exhausted)[^.]*(hand|stop)|(hand|stop)[^.]*budget[^.]*(spent|exhausted)/i);
  assert.match(body(), /best kept build/i);
});
test('031: RF-5.E1 the owner can stop at any time and the open pass is closed by the owner’s call', () => {
  assert.match(body(), /owner (says|asks|tells)[^.]*stop|stop[^.]*owner/i);
});
test('031: RF-5.F1 the station never raises the budget or picks a new direction by itself', () => {
  const b = body();
  assert.match(b, /never (extend|raise|increase)[^.]*budget|not (extend|raise|increase)[^.]*budget/i);
  assert.match(b, /(new|another) direction/i);
});
test('031: RF-5.S1 an approved plan wins over a budget claimed in the journal', () => {
  assert.match(body(), /approved plan wins|plan wins|discrepan/i);
});
test('031: RF-10.H1 game-iteration follows the member conventions', () => {
  const b = body(); const d = description();
  assert.match(b, /^name: game-iteration$/m);
  assert.ok(d.length > 0 && d.length <= 300, `description length ${d.length}`);
  assert.match(b, /top 1%/i); assert.match(b, /^## Gotchas/m);
  assert.ok(b.split('\n').length < 500);
  assert.doesNotMatch(b, /packs\/(?!game\/)[a-z-]+\//, 'no path into another pack');
  assert.doesNotMatch(b, /\.\.\/[a-z-]+\//, 'no path into another skill');
});
test('031: RF-10.E1 the iteration station keeps INV-7: sdd keeps freezing, checks, commits and acceptance', () => {
  assert.match(body(), /sdd-implement|Build station of sdd/i); assert.match(body(), /acceptance/i);
});

// --- RF-13 factory language ---------------------------------------------------------------------------------
test('031: RF-13.H1 the listing shows the game lane with its packs and doctor does not report it as undeclared', t => {
  const s = setup(t); const p = s.dir('p1');
  const list = s.install(['--list']).stdout; assert.match(list, /^game\b/m); assert.match(list, /packs\s+.*game/);
  assert.equal(s.install(['--lane', 'game', '--agent', 'claude', '--project', p]).status, 0);
  // AMEND-031-A: `install --lane` chooses packs; the project declares its lane with `lane set`, which doctor reads.
  assert.equal(s.rk(['lane', 'set', 'game', '--project', p], { input: 'y\n' }).status, 0);
  assert.doesNotMatch(s.rk(['doctor']).out, /no lane declared/);
});
test('031: RF-13.E1 the station opens with its department and the lane text names no skill', () => {
  assert.match(body(), /^# .*Build/m);
  assert.doesNotMatch(parseLane(read('lanes/game/lane.yaml')).description ?? '', SKILL_WORD);
});
test('031: RF-13.F1 an invalid game lane reports a lane game error and writes nothing', t => {
  const s = setup(t); const p = s.dir('p1');
  s.custom('game', 'schema: 1\nname: game\ndescription: x\npacks: [nope]\ndepartments:\n  understand: [x]\n  design: [x]\n  build: [x]\n  verify: [x]\n  learn: [x]\n');
  const o = s.install(['--lane', 'game', '--agent', 'claude', '--project', p]);
  assert.notEqual(o.status, 0); assert.match(o.stderr, /error: lane game:/); assert.ok(nothingWritten(p));
});
