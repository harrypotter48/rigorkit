// 029-lane-package — the lane is a package the factory reads.
// RF-IDs refer to specs/changes/029-lane-package/spec.md. Runs the real install.sh, bin/rigorkit and doctor in a temp HOME.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { home, run, envFor, git, STATE, repo, runtimeCopy } from './update-fixture.mjs';

const DEPARTMENTS = ['understand', 'design', 'build', 'verify', 'learn'];
const read = rel => (existsSync(path.join(repo, rel)) ? readFileSync(path.join(repo, rel), 'utf8') : '');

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
// The lane table of the SDD README: department -> stations.
function readmeTable() {
  const lines = read('packs/sdd/README.md').split('\n');
  const start = lines.findIndex(l => l.trim() === '## Software lane');
  const out = {};
  for (const l of lines.slice(start + 1)) {
    if (/^## /.test(l)) break;
    const m = l.match(/^\| (Understand|Design|Build|Verify|Learn) \| (.+) \|$/);
    if (m) out[m[1].toLowerCase()] = m[2].split(',').map(s => s.trim());
  }
  return out;
}
const sameTable = (a, b) => JSON.stringify(DEPARTMENTS.map(d => a[d])) === JSON.stringify(DEPARTMENTS.map(d => b[d]));
const visible = text => text.split('\n').map(l => l.split(/\s+/).filter(w => !w.includes('/')).join(' ')).join('\n');
const SKILL_WORD = /\bskills?\b/i;

function yaml({ name = 'mine', description = 'a lane', packs = ['core'], departments } = {}) {
  const dep = departments ?? { understand: ['core-context'], design: ['core-init'], build: ['core-init'], verify: ['core-context'], learn: ['core-init'] };
  return `schema: 1\nname: ${name}\n${description === null ? '' : `description: ${description}\n`}packs: [${packs.join(', ')}]\ndepartments:\n${Object.entries(dep).map(([d, s]) => `  ${d}: [${s.join(', ')}]`).join('\n')}\n`;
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

// --- RF-1 ----------------------------------------------------------------------------------------------------
test('029: RF-1.H1 the software lane is one definition with name, description, packs and the five departments', () => {
  const lane = parseLane(read('lanes/software/lane.yaml'));
  assert.equal(lane.schema, '1'); assert.equal(lane.name, 'software'); assert.ok(lane.description);
  assert.ok(lane.packs.includes('core') && lane.packs.includes('sdd'));
  assert.deepEqual(Object.keys(lane.departments), DEPARTMENTS);
  for (const d of DEPARTMENTS) {
    assert.ok(lane.departments[d].length > 0, d);
    for (const st of lane.departments[d]) assert.ok(lane.packs.some(p => existsSync(path.join(repo, 'packs', p, 'skills', st, 'SKILL.md'))), `${st} is a station of one of its packs`);
  }
});
test('029: RF-1.E1 the test-preparation station runs in Build', () => {
  assert.ok((parseLane(read('lanes/software/lane.yaml')).departments.build ?? []).includes('sdd-tests'));
});
test('029: RF-1.F1 a definition without a description is refused naming the field and the lane', t => {
  const s = setup(t); s.custom('broken', yaml({ name: 'broken', description: null }));
  const p = s.dir('p1'); const o = s.install(['--lane', 'broken', '--agent', 'claude', '--project', p]);
  assert.notEqual(o.status, 0); assert.match(o.stderr, /lane broken:.*description/);
});

// --- RF-2 ----------------------------------------------------------------------------------------------------
test('029: RF-2.H1 the README lane table equals the definition', () => {
  assert.ok(sameTable(readmeTable(), parseLane(read('lanes/software/lane.yaml')).departments));
});
test('029: RF-2.E1 a station added to the definition makes the comparison fail', () => {
  const lane = parseLane(read('lanes/software/lane.yaml'));
  lane.departments.verify = [...(lane.departments.verify ?? []), 'sdd-extra'];
  assert.equal(sameTable(readmeTable(), lane.departments), false);
});
test('029: RF-2.F1 a hand-edited README table makes the comparison fail', () => {
  const table = readmeTable(); table.learn = [...table.learn, 'sdd-hand-edit'];
  assert.equal(sameTable(table, parseLane(read('lanes/software/lane.yaml')).departments), false);
});

// --- RF-3 ----------------------------------------------------------------------------------------------------
test('029: RF-3.H1 install by lane installs the lane packs in a project and records the lane', t => {
  const s = setup(t); const p = s.dir('p1');
  const o = s.install(['--lane', 'software', '--agent', 'claude', '--project', p]);
  assert.equal(o.status, 0, o.out);
  for (const f of ['.claude/skills/sdd-plan/SKILL.md', '.claude/skills/core-init/SKILL.md', '.claude/agents/security-reviewer.md']) assert.ok(existsSync(path.join(p, f)), f);
  assert.match(s.record(p), /^lane\tsoftware$/m);
});
test('029: RF-3.E1 install by lane in the global scope records the lane in the global record', t => {
  const s = setup(t);
  const o = s.install(['--lane', 'software', '--agent', 'claude', '--global']);
  assert.equal(o.status, 0, o.out);
  assert.ok(existsSync(path.join(s.h.HOME, '.claude/skills/sdd-plan/SKILL.md')));
  assert.match(readFileSync(path.join(STATE(s.h.HOME), 'global'), 'utf8'), /^lane\tsoftware$/m);
});
test('029: RF-3.F1 an unknown lane stops the install and writes nothing', t => {
  const s = setup(t); const p = s.dir('p1');
  const o = s.install(['--lane', 'nope', '--agent', 'claude', '--project', p]);
  assert.notEqual(o.status, 0); assert.match(o.stderr, /lane nope/); assert.ok(nothingWritten(p));
});
test('029: RF-3.S1 a lane name with path separators is rejected and nothing outside the lanes folders is read', t => {
  const s = setup(t); const p = s.dir('p1');
  writeFileSync(path.join(s.h.root, 'lane.yaml'), yaml({ name: 'x' }));
  for (const bad of ['../x', 'a/b', '..', '/etc']) {
    const o = s.install(['--lane', bad, '--agent', 'claude', '--project', p]);
    assert.notEqual(o.status, 0, bad); assert.match(o.stderr, /invalid lane name/, bad); assert.ok(nothingWritten(p), bad);
  }
});

// --- RF-4 ----------------------------------------------------------------------------------------------------
test('029: RF-4.H1 install by pack works as before and records no lane', t => {
  const s = setup(t); const p = s.dir('p1');
  const o = s.install(['--pack', 'core,sdd', '--agent', 'claude', '--project', p]);
  assert.equal(o.status, 0, o.out); assert.ok(existsSync(path.join(p, '.claude/skills/sdd-plan/SKILL.md')));
  assert.doesNotMatch(s.record(p), /^lane\t/m);
});
test('029: RF-4.E1 the help and the listing present lanes before packs', t => {
  const s = setup(t);
  const help = s.install(['--help']).stdout; assert.ok(help.search(/--lane/) >= 0 && help.search(/--lane/) < help.search(/--pack/));
  const list = s.install(['--list']).stdout; assert.ok(list.search(/^lanes/im) >= 0 && list.search(/^lanes/im) < list.search(/^all /m));
  assert.match(list, /software/);
});
test('029: RF-4.F1 neither lane nor pack gives the usage error', t => {
  const s = setup(t); const p = s.dir('p1');
  const o = s.install(['--agent', 'claude', '--project', p]);
  assert.equal(o.status, 1); assert.match(o.out, /Usage: rigorkit install/); assert.ok(nothingWritten(p));
});

// --- RF-5 ----------------------------------------------------------------------------------------------------
test('029: RF-5.H1 a valid lane passes validation with --dry-run and nothing is written', t => {
  const s = setup(t); const p = s.dir('p1');
  const o = s.install(['--lane', 'software', '--agent', 'claude', '--project', p, '--dry-run']);
  assert.equal(o.status, 0, o.out); assert.ok(nothingWritten(p)); assert.equal(s.record(p), '');
});
test('029: RF-5.E1 a missing pack and a missing station are both reported in one error', t => {
  const s = setup(t); s.custom('mine', yaml({ packs: ['core', 'nopack'], departments: { understand: ['core-context'], design: ['core-init'], build: ['nostation'], verify: ['core-context'], learn: ['core-init'] } }));
  const p = s.dir('p1'); const o = s.install(['--lane', 'mine', '--agent', 'claude', '--project', p]);
  assert.notEqual(o.status, 0); assert.match(o.stderr, /lane mine:.*nopack/); assert.match(o.stderr, /lane mine:.*nostation/); assert.ok(nothingWritten(p));
});
test('029: RF-5.E2 a department left without stations is refused naming it', t => {
  const s = setup(t); s.custom('mine', yaml({ departments: { understand: ['core-context'], design: ['core-init'], build: ['core-init'], verify: ['core-context'], learn: [] } }));
  const p = s.dir('p1'); const o = s.install(['--lane', 'mine', '--agent', 'claude', '--project', p]);
  assert.notEqual(o.status, 0); assert.match(o.stderr, /lane mine:.*learn/); assert.ok(nothingWritten(p));
});
test('029: RF-5.F1 a department outside the five fails with --dry-run too, on stderr, writing nothing', t => {
  const s = setup(t); s.custom('mine', yaml({ departments: { understand: ['core-context'], design: ['core-init'], build: ['core-init'], verify: ['core-context'], learn: ['core-init'], marketing: ['core-init'] } }));
  const p = s.dir('p1');
  for (const extra of [[], ['--dry-run']]) {
    const o = s.install(['--lane', 'mine', '--agent', 'claude', '--project', p, ...extra]);
    assert.notEqual(o.status, 0); assert.match(o.stderr, /lane mine:.*marketing/); assert.equal(o.stdout.includes('marketing'), false); assert.ok(nothingWritten(p));
  }
});
test('029: RF-5.S1 a station that points outside the packs is rejected as missing and not followed', t => {
  const s = setup(t); s.custom('mine', yaml({ departments: { understand: ['core-context'], design: ['core-init'], build: ['../../../.rigorkit/lanes'], verify: ['core-context'], learn: ['core-init'] } }));
  const p = s.dir('p1'); const o = s.install(['--lane', 'mine', '--agent', 'claude', '--project', p]);
  assert.notEqual(o.status, 0); assert.match(o.stderr, /lane mine:.*\.\.\/\.\.\/\.\.\/\.rigorkit\/lanes/); assert.ok(nothingWritten(p));
});

// --- RF-6 ----------------------------------------------------------------------------------------------------
test('029: RF-6.H1 a custom lane named like an official one replaces it', t => {
  const s = setup(t); s.custom('software', yaml({ name: 'software' }));
  const p = s.dir('p1'); const o = s.install(['--lane', 'software', '--agent', 'claude', '--project', p]);
  assert.equal(o.status, 0, o.out);
  assert.ok(existsSync(path.join(p, '.claude/skills/core-init/SKILL.md'))); assert.equal(existsSync(path.join(p, '.claude/skills/sdd-plan')), false);
});
test('029: RF-6.E1 a custom lane with a new name is listed as the owner\'s own', t => {
  const s = setup(t); s.custom('mine', yaml());
  assert.match(s.install(['--list']).stdout, /mine\s+\(custom\)/);
});
test('029: RF-6.F1 an invalid custom lane stops like RF-5 and the official one is not used silently', t => {
  const s = setup(t); s.custom('software', yaml({ name: 'software', description: null }));
  const p = s.dir('p1'); const o = s.install(['--lane', 'software', '--agent', 'claude', '--project', p]);
  assert.notEqual(o.status, 0); assert.match(o.stderr, /lane software:.*description/); assert.ok(nothingWritten(p));
});
test('029: RF-6.S1 a lane definition that is a link is not followed', t => {
  const s = setup(t); const real = path.join(s.h.root, 'outside.yaml'); writeFileSync(real, yaml({ name: 'linked' }));
  mkdirSync(path.join(s.clone, 'custom/lanes/linked'), { recursive: true }); symlinkSync(real, path.join(s.clone, 'custom/lanes/linked/lane.yaml'));
  const p = s.dir('p1'); const o = s.install(['--lane', 'linked', '--agent', 'claude', '--project', p]);
  assert.notEqual(o.status, 0); assert.match(o.stderr, /lane linked:.*link/); assert.ok(nothingWritten(p));
});
test('029: RF-6.D doctor reports a custom lane that shadows the official one', t => {
  const s = setup(t); s.custom('software', yaml({ name: 'software' }));
  const o = s.rk(['doctor']);
  assert.match(o.out, /custom lane software shadows the official one/); assert.equal(o.status, 1);
});

// --- RF-7 ----------------------------------------------------------------------------------------------------
const withProject = (s, name) => { const p = s.dir(name); const o = s.install(['--pack', 'sdd', '--agent', 'claude', '--project', p]); assert.equal(o.status, 0, o.out); return p; };
test('029: RF-7.H1 doctor tells a project without a lane that software is assumed and gives the command', t => {
  const s = setup(t); const p = withProject(s, 'p1');
  const o = s.rk(['doctor']);
  assert.match(o.out, /no lane declared.*assuming software/);
  assert.ok(o.out.includes(`rigorkit lane set software --project ${p}`), o.out);
  assert.equal(o.status, 0, o.out);
});
test('029: RF-7.E1 two projects without a lane get one notice each', t => {
  const s = setup(t); withProject(s, 'p1'); withProject(s, 'p2');
  const o = s.rk(['doctor']);
  assert.equal((o.out.match(/no lane declared/g) ?? []).length, 2, o.out);
});
test('029: RF-7.F1 a configuration that cannot be read is reported as unreadable, not as assumed', t => {
  const s = setup(t); const p = withProject(s, 'p1');
  mkdirSync(path.join(p, '.rigorkit/project.yaml'), { recursive: true });
  const o = s.rk(['doctor']);
  assert.match(o.out, /project\.yaml cannot be read/); assert.doesNotMatch(o.out, /assuming software/);
});
test('029: RF-7.D a project that declares its lane gets no notice', t => {
  const s = setup(t); const p = withProject(s, 'p1');
  mkdirSync(path.join(p, '.rigorkit'), { recursive: true }); writeFileSync(path.join(p, '.rigorkit/project.yaml'), 'schema: 1\nlane: software\n');
  assert.doesNotMatch(s.rk(['doctor']).out, /no lane declared/);
});

// --- RF-8 ----------------------------------------------------------------------------------------------------
test('029: RF-8.H1 lane set shows the change and writes it after confirmation, keeping other fields', t => {
  const s = setup(t); const p = s.dir('p1');
  mkdirSync(path.join(p, '.rigorkit')); writeFileSync(path.join(p, '.rigorkit/project.yaml'), 'schema: 1\nother: keep\n');
  const o = s.rk(['lane', 'set', 'software', '--project', p], { input: 'y\n' });
  assert.equal(o.status, 0, o.out); assert.match(o.stdout, /^\+lane: software$/m);
  const y = readFileSync(path.join(p, '.rigorkit/project.yaml'), 'utf8');
  assert.match(y, /^lane: software$/m); assert.match(y, /^other: keep$/m); assert.match(y, /^schema: 1$/m);
});
test('029: RF-8.E1 declining the confirmation writes nothing', t => {
  const s = setup(t); const p = s.dir('p1');
  for (const input of ['n\n', '']) {
    const o = s.rk(['lane', 'set', 'software', '--project', p], { input });
    assert.equal(o.status, 0, o.out); assert.equal(existsSync(path.join(p, '.rigorkit/project.yaml')), false);
  }
});
test('029: RF-8.F1 an unknown lane writes nothing and reports the error as RF-5', t => {
  const s = setup(t); const p = s.dir('p1');
  const o = s.rk(['lane', 'set', 'nope', '--project', p], { input: 'y\n' });
  assert.notEqual(o.status, 0); assert.match(o.stderr, /lane nope/); assert.equal(existsSync(path.join(p, '.rigorkit')), false);
});
test('029: RF-8.S1 a project path that is missing or not a directory is rejected, nothing written', t => {
  const s = setup(t); const f = path.join(s.h.root, 'file'); writeFileSync(f, 'x');
  for (const bad of [path.join(s.h.root, 'missing'), f]) {
    const o = s.rk(['lane', 'set', 'software', '--project', bad], { input: 'y\n' });
    assert.notEqual(o.status, 0, bad); assert.match(o.stderr, /project directory not found/, bad);
  }
  assert.equal(existsSync(path.join(s.h.root, 'missing')), false); assert.equal(existsSync(path.join(f, '.rigorkit')), false);
});
test('029: RF-8.D lane set is documented: help, the command list and the man page', () => {
  assert.ok(existsSync(path.join(repo, 'help/lane.txt'))); assert.match(read('help/rigorkit.txt'), /^\s*lane /m);
});

// --- RF-9 ----------------------------------------------------------------------------------------------------
test('029: RF-9.H1 the texts the owner reads speak of factory, lanes, departments and stations', t => {
  const s = setup(t);
  assert.match(read('help/install.txt'), /lane/); assert.match(read('help/install.txt'), /station/);
  assert.match(read('help/lane.txt'), /department/);
  assert.match(s.install(['--list']).stdout, /station/);
});
test('029: RF-9.E1 file and folder names that contain the word are allowed: only the words the owner reads are checked', () => {
  assert.equal(SKILL_WORD.test(visible('  copy   /home/p/.claude/skills/sdd-plan')), false);
  assert.equal(SKILL_WORD.test(visible('run the skill')), true);
});
test('029: RF-9.F1 no help, listing, report or lane error uses the word skill', t => {
  const s = setup(t); const p = s.dir('p1'); const q = s.dir('p2'); withProject(s, 'p3');
  s.custom('broken', yaml({ name: 'broken', description: null }));
  const texts = {
    ...Object.fromEntries(readdirSync(path.join(repo, 'help')).filter(f => f.endsWith('.txt')).map(f => [`help/${f}`, read(`help/${f}`)])),
    'lane.yaml': read('lanes/software/lane.yaml'),
    'install --list': s.install(['--list']).out,
    'install --lane': s.install(['--lane', 'software', '--agent', 'claude', '--project', p, '--dry-run']).out,
    'install --pack sdd': s.install(['--pack', 'sdd', '--agent', 'claude', '--project', q, '--dry-run']).out,
    'lane error': s.install(['--lane', 'broken', '--agent', 'claude', '--project', p]).out,
    doctor: s.rk(['doctor']).out,
  };
  for (const [name, text] of Object.entries(texts)) assert.equal(SKILL_WORD.test(visible(text)), false, `${name}: ${visible(text).split('\n').find(l => SKILL_WORD.test(l))}`);
});
