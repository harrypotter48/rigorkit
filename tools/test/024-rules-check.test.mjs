// 024-reviewers-devbooster HU-18 — rules-check entry point (RF-3..RF-6) and the reviewer, caller, skill and README text (RF-1, RF-2, RF-7..RF-13).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, readdirSync, realpathSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SCRIPT = path.join(repo, 'packs/core/scripts/rules-check');
const read = (file) => readFileSync(path.join(repo, file), 'utf8');

function temp(t) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'rigorkit-024-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function git(cwd, args) {
  return execFileSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args], {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
  }).trim();
}

// A project with one tracked rules file; `rules: false` leaves it out and `repo: false` skips git.
function project(t, { rules = true, repo: isRepo = true } = {}) {
  const dir = temp(t);
  if (isRepo) git(dir, ['init', '-q']);
  writeFileSync(path.join(dir, 'a.txt'), 'x\n');
  if (rules) {
    mkdirSync(path.join(dir, '.devbooster'));
    writeFileSync(path.join(dir, '.devbooster/config.yaml'), 'schema: 1\n');
  }
  if (isRepo) git(dir, ['add', '-A']);
  return dir;
}

// A fake engine: the answer, stderr and status come from the environment; the arguments of `check` are recorded.
function fakeEngine(t) {
  const home = temp(t);
  const bin = path.join(home, 'bin');
  mkdirSync(bin);
  const file = path.join(bin, 'devbooster');
  writeFileSync(file, `#!/bin/sh
if [ "$1" = supports ]; then
  [ -n "$FAKE_NO_SUPPORT" ] && exit 1
  [ "$2" = check ] && echo devbooster-supports-v1 && exit 0
  exit 1
fi
if [ "$1" = check ]; then
  shift
  printf '%s\\n' "$*" > "$FAKE_ARGS"
  printf '%s' "$FAKE_OUT"
  printf '%s' "$FAKE_ERR" >&2
  exit "$FAKE_STATUS"
fi
exit 2
`);
  chmodSync(file, 0o755);
  return { home, bin, args: path.join(home, 'args.txt') };
}

function run(cwd, args = [], env = {}) {
  const result = spawnSync('bash', [SCRIPT, ...args], { cwd, encoding: 'utf8', env: { PATH: `/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin:${path.dirname(process.execPath)}`, HOME: '/nonexistent', ...env } });
  return { status: result.status, out: result.stdout, err: result.stderr };
}

const finding = (over = {}) => ({ rule: 'naming-hooks', severity: 'blocker', file: 'src/a.ts', line: 3, message: 'El nombre a.ts no cumple', ...over });
const report = (findings) => JSON.stringify({
  schema: 1, findings,
  summary: { blocker: findings.filter(f => f.severity === 'blocker').length, warn: findings.filter(f => f.severity === 'warn').length, info: findings.filter(f => f.severity === 'info').length },
});
function withEngine(t, { out = report([]), err = '', status = 0, args = [], cwd } = {}) {
  const engine = fakeEngine(t);
  const dir = cwd ?? project(t);
  const result = run(dir, args, { PATH: `${engine.bin}:/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin:${path.dirname(process.execPath)}`, FAKE_OUT: out, FAKE_ERR: err, FAKE_STATUS: String(status), FAKE_ARGS: engine.args });
  let recorded = '';
  try { recorded = readFileSync(engine.args, 'utf8').trim(); } catch { /* the engine was not called */ }
  return { ...result, recorded, dir };
}

test('024: RF-3.H1 the findings are printed compactly with the introduced flag and the counts', (t) => {
  const r = withEngine(t, { out: report([finding({ introduced: true }), finding({ rule: 'naming-types', severity: 'warn', file: 'src/b.ts', line: 7, introduced: false })]), status: 1, args: ['--base', 'main'] });
  assert.match(r.out, /blocker naming-hooks src\/a\.ts:3 El nombre a\.ts no cumple introduced/);
  assert.match(r.out, /warn naming-types src\/b\.ts:7 .* pre-existing/);
  assert.match(r.out, /Summary: 1 blocker, 1 warn, 0 info/);
  assert.equal(r.recorded, '--format json --base main');
});

test('024: RF-3.E1 no findings prints zero counts and exits 0', (t) => {
  const r = withEngine(t);
  assert.equal(r.status, 0);
  assert.match(r.out, /Summary: 0 blocker, 0 warn, 0 info/);
  assert.equal(r.recorded, '--format json');
});

test('024: RF-3.F1 an invalid engine output is one reason line with exit 2 and no findings', (t) => {
  const r = withEngine(t, { out: 'not json' });
  assert.equal(r.status, 2);
  assert.match(r.out + r.err, /^rules-check: /m);
  assert.doesNotMatch(r.out + r.err, /blocker naming/);
});

test('024: RF-3.S1 control characters in a finding are printed escaped', (t) => {
  const r = withEngine(t, { out: report([finding({ message: 'bad \u001b[31m text' })]), status: 1 });
  assert.equal(r.out.includes('\u001b'), false);
  assert.match(r.out, /\\u001b/);
});

test('024: RF-4.H1 a blocker ends with exit 1', (t) => {
  assert.equal(withEngine(t, { out: report([finding()]), status: 1 }).status, 1);
});

test('024: RF-4.E1 only warnings end with exit 0', (t) => {
  assert.equal(withEngine(t, { out: report([finding({ severity: 'warn' })]), status: 0 }).status, 0);
});

test('024: RF-4.F1 a check that could not run ends with exit 2 and one reason line', (t) => {
  const r = withEngine(t, { out: '', err: 'config broken\n', status: 2 });
  assert.equal(r.status, 2);
  assert.equal((r.out + r.err).trim().split('\n').length, 1);
});

test('024: RF-5.H1 an engine that is not installed is one notice with exit 2', (t) => {
  const dir = project(t);
  const r = run(dir);
  assert.equal(r.status, 2);
  assert.match(r.out + r.err, /^rules-check: /m);
  assert.equal((r.out + r.err).trim().split('\n').length, 1);
});

test('024: RF-5.E1 a project without rules is one notice with exit 2', (t) => {
  const r = withEngine(t, { cwd: project(t, { rules: false }) });
  assert.equal(r.status, 2);
  assert.equal(r.recorded, '', 'the engine is not called without rules');
  assert.equal((r.out + r.err).trim().split('\n').length, 1);
});

test('024: RF-5.F1 outside a Git repository is one notice with exit 2', (t) => {
  const r = withEngine(t, { cwd: project(t, { repo: false }) });
  assert.equal(r.status, 2);
  assert.equal((r.out + r.err).trim().split('\n').length, 1);
});

test('024: RF-5.S1 nothing is created or changed in the project', (t) => {
  const dir = project(t);
  const before = readdirSync(dir).sort().join();
  const status = git(dir, ['status', '--porcelain']);
  withEngine(t, { cwd: dir, out: report([finding()]), status: 1 });
  run(dir);
  assert.equal(readdirSync(dir).sort().join(), before);
  assert.equal(git(dir, ['status', '--porcelain']), status);
});

test('024: RF-6.H1 an engine error shows only its first line with exit 2', (t) => {
  const r = withEngine(t, { out: '', err: 'invalid config\nsecond line\n', status: 2 });
  assert.equal(r.status, 2);
  assert.match(r.out + r.err, /invalid config/);
  assert.doesNotMatch(r.out + r.err, /second line/);
});

test('024: RF-6.E1 a multi-line error is cut to one line', (t) => {
  const r = withEngine(t, { out: '', err: 'a\nb\nc\n', status: 2 });
  assert.match(r.out + r.err, /^rules-check: /m);
  assert.equal((r.out + r.err).trim().split('\n').length, 1);
});

test('024: RF-6.F1 an unknown engine exit code is a tool error with exit 2', (t) => {
  assert.equal(withEngine(t, { out: '', err: 'boom\n', status: 7 }).status, 2);
});

test('024: RF-6.S1 control characters in an engine error are printed escaped', (t) => {
  const r = withEngine(t, { out: '', err: 'bad \u001b[31m error\n', status: 2 });
  assert.equal((r.out + r.err).includes('\u001b'), false);
  assert.match(r.out + r.err, /^rules-check: .*\\u001b/m);
});

test('024: INV-6 neither the notices nor the findings name the engine', (t) => {
  const notice = run(project(t));
  const found = withEngine(t, { out: report([finding()]), status: 1 });
  assert.match(notice.out + notice.err, /^rules-check: /m);
  assert.match(found.out, /Summary: 1 blocker/);
  assert.doesNotMatch(notice.out + notice.err, /devbooster/i);
  assert.doesNotMatch(found.out, /devbooster/i);
});

test('024: an unexpected argument or a base that looks like an option is a usage error with exit 2', (t) => {
  const dir = project(t);
  assert.equal(run(dir, ['--nope']).status, 2);
  assert.equal(run(dir, ['--base', '--evil']).status, 2);
});

// Callers (RF-1, RF-2)
for (const skill of ['sdd-implement', 'sdd-verify']) {
  test(`024: RF-1.H1 ${skill} runs the script before the reviewers with the confirmed base`, () => {
    const text = read(`packs/sdd/skills/${skill}/SKILL.md`);
    assert.match(text, /rigorkit script rules-check/);
    assert.match(text, /rules-check[^\n]*(base|--base)/i);
  });
  test(`024: RF-2.H1 ${skill} passes a notice when the check is not available`, () => {
    assert.match(read(`packs/sdd/skills/${skill}/SKILL.md`), /rules-check[^\n]*(notice|unavailable|not available)/i);
  });
}

// Reviewers (RF-7..RF-11)
const reviewers = {
  architecture: 'packs/architecture/agents/architecture-reviewer.md',
  frontend: 'packs/frontend/agents/frontend-reviewer.md',
};
for (const [name, file] of Object.entries(reviewers)) {
  test(`024: RF-7.H1 ${name}-reviewer counts introduced blockers as high and only lists warnings`, () => {
    const text = read(file);
    assert.match(text, /rules-check/);
    assert.match(text, /introduced blocker/i);
    assert.match(text, /warn/i);
  });
  test(`024: RF-10.H1 ${name}-reviewer marks the verdict incomplete without a mechanical result`, () => {
    const text = read(file);
    assert.match(text, /incomplete/i);
    assert.match(text, /exit 2|notice/i);
  });
  test(`024: RF-11.H1 ${name}-reviewer presents audit mechanical findings as debt`, () => {
    assert.match(read(file), /debt/i);
  });
}

test('024: RF-8.H1 architecture-reviewer no longer checks dependency direction or UI networking by itself', () => {
  const text = read(reviewers.architecture);
  assert.doesNotMatch(text, /reversed dependencies/i);
  assert.doesNotMatch(text, /UI networking/i);
  assert.doesNotMatch(text, /fetch\/axios/i);
});

test('024: RF-8.E1 frontend-reviewer no longer checks naming, suffixes or barrels by itself', () => {
  const text = read(reviewers.frontend);
  assert.doesNotMatch(text, /PascalCase/);
  assert.doesNotMatch(text, /\.hook\.ts/);
  assert.doesNotMatch(text, /barrel/i);
});

test('024: RF-9.H1 the reviewers keep their semantic scope', () => {
  assert.match(read(reviewers.architecture), /business logic/i);
  const front = read(reviewers.frontend);
  assert.match(front, /parent/i);
  assert.match(front, /shared/i);
});

test('024: the reviewers stay readonly and keep their top 1% role', () => {
  for (const file of Object.values(reviewers)) {
    const text = read(file);
    assert.match(text, /^readonly: true$/m);
    assert.match(text, /top 1%/i);
  }
});

// Reference skills (RF-12)
test('024: RF-12.H1 the frontend skill drops the naming and barrel tables and checklist', () => {
  const text = read('packs/frontend/skills/frontend-structure/SKILL.md');
  assert.doesNotMatch(text, /\| Kind \| File \| Example \|/);
  assert.doesNotMatch(text, /export \*/);
  assert.doesNotMatch(text, /^- \[ \]/m);
});

test('024: RF-12.H2 the architecture skill drops the rejection list and checklist', () => {
  const text = read('packs/architecture/skills/architecture-boundaries/SKILL.md');
  assert.doesNotMatch(text, /^## Reject/m);
  assert.doesNotMatch(text, /^- \[ \]/m);
});

test('024: RF-12.E1 the skills keep their design guidance and point to the project rules', () => {
  const arch = read('packs/architecture/skills/architecture-boundaries/SKILL.md');
  assert.match(arch, /ports/i);
  assert.match(arch, /New Order operation/);
  const front = read('packs/frontend/skills/frontend-structure/SKILL.md');
  assert.match(front, /shared\//);
  for (const text of [arch, front]) {
    assert.match(text, /\.devbooster\//);
    assert.match(text, /^\*\*Type: reference\.\*\*/m);
  }
});

// Remaining scenarios of the spec, one test per scenario ID.
const callerLine = (skill) => read(`packs/sdd/skills/${skill}/SKILL.md`).split('\n').filter(l => /rules-check/.test(l)).join('\n');
for (const skill of ['sdd-implement', 'sdd-verify']) {
  test(`024: RF-1.E1 ${skill} runs the script without a base in audit mode`, () => {
    assert.match(callerLine(skill), /audit/i);
  });
  test(`024: RF-1.F1 ${skill} passes the notice when the script ends with exit 2`, () => {
    assert.match(callerLine(skill), /exit 2/);
  });
}
test('024: RF-2.E1 a project with the engine but no rules gives the notice the callers pass on', (t) => {
  const r = withEngine(t, { cwd: project(t, { rules: false }) });
  assert.equal(r.status, 2);
  assert.match(r.out + r.err, /^rules-check: /m);
});
test('024: RF-2.F1 the reviewers say the mechanical result is missing when none arrives', () => {
  for (const file of Object.values(reviewers)) assert.match(read(file), /missing|not received|no mechanical/i);
});
test('024: RF-7.E1 the reviewers list pre-existing blockers without counting them', () => {
  for (const file of Object.values(reviewers)) {
    assert.match(read(file), /pre-existing/i);
    assert.match(read(file), /introduced blocker/i);
  }
});
test('024: RF-7.F1 an exit 1 with no listed blocker is passed through and never read as clean', (t) => {
  const r = withEngine(t, { out: report([]), status: 1 });
  assert.equal(r.status, 1);
  for (const file of Object.values(reviewers)) assert.match(read(file), /never clean|not clean/i);
});
test('024: RF-8.F1 a gap in the project rules is not a reviewer finding', () => {
  for (const file of Object.values(reviewers)) assert.match(read(file), /project'?s? rules/i);
});
test('024: RF-9.E1 the frontend reviewer reports a single-use component beside its parent', () => {
  assert.match(read(reviewers.frontend), /single-use/i);
});
test('024: RF-9.F1 the frontend reviewer reports code shared by two or more components', () => {
  assert.match(read(reviewers.frontend), /two or more|2\+/i);
});
test('024: RF-10.E1 the reviewers handle a mechanical output that ended with exit 2 and give its reason', () => {
  for (const file of Object.values(reviewers)) {
    assert.match(read(file), /exit 2/);
    assert.match(read(file), /reason/i);
  }
});
test('024: RF-10.F1 without semantic findings and without a mechanical result the verdict is still incomplete', () => {
  for (const file of Object.values(reviewers)) assert.match(read(file), /incomplete[^\n]*(even|regardless|never clean)|never clean/i);
});
test('024: RF-11.E1 an audit with no mechanical findings states zero', () => {
  for (const file of Object.values(reviewers)) assert.match(read(file), /zero/i);
});
test('024: RF-11.F1 an audit without a mechanical result gives the notice and is incomplete', () => {
  for (const file of Object.values(reviewers)) assert.match(read(file), /audit[^\n]*(notice|incomplete)/i);
});
test('024: RF-12.F1 the skills state no convention of their own', () => {
  for (const file of ['packs/architecture/skills/architecture-boundaries/SKILL.md', 'packs/frontend/skills/frontend-structure/SKILL.md']) {
    assert.match(read(file), /states none|no convention of its own/i);
  }
});
test('024: RF-13.F1 the READMEs no longer describe the removed mechanical conventions', () => {
  assert.doesNotMatch(read('packs/frontend/README.md'), /PascalCase|\.hook\.ts/);
  assert.doesNotMatch(read('packs/architecture/README.md'), /anti-patterns/);
});

// Documentation (RF-13)
test('024: RF-13.H1 the pack READMEs describe the script', () => {
  for (const pack of ['core', 'architecture', 'frontend', 'sdd']) {
    assert.match(read(`packs/${pack}/README.md`), /rules-check/, `${pack} README`);
  }
});

test('024: RF-13.E1 no pack grew against the content ratchet baseline', () => {
  const result = spawnSync('node', ['tools/measure-content.mjs', '--root', '.', '--baseline', 'specs/changes/031-game-lane/baseline.txt'], { cwd: repo, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

// AMEND-024-B: tests for the defects found by the independent review of 024-reviewers-devbooster.
test('024: AMEND-024-B RF-5.E1 a caller in a subdirectory still finds the rules of the repository root', (t) => {
  const dir = project(t);
  const sub = path.join(dir, 'sub', 'pkg');
  mkdirSync(sub, { recursive: true });
  const r = withEngine(t, { cwd: dir });
  const engine = fakeEngine(t);
  const inSub = run(sub, [], { PATH: `${engine.bin}:/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin:${path.dirname(process.execPath)}`, FAKE_OUT: report([]), FAKE_ERR: '', FAKE_STATUS: '0', FAKE_ARGS: engine.args });
  assert.equal(r.status, 0);
  assert.equal(inSub.status, 0);
  assert.match(inSub.out, /Summary: 0 blocker/);
});

test('024: AMEND-024-B RF-6.E1 a multi-line engine error ends cleanly without an escaped newline', (t) => {
  const r = withEngine(t, { out: '', err: 'bad config\nline2\n', status: 2 });
  assert.equal((r.out + r.err).trim(), 'rules-check: bad config');
  assert.doesNotMatch(r.out + r.err, /\\u000a/);
});

test('024: AMEND-024-B RF-6.E1 an engine error whose first line is blank shows the first line with text', (t) => {
  const r = withEngine(t, { out: '', err: '\nreal reason\n', status: 2 });
  assert.equal((r.out + r.err).trim(), 'rules-check: real reason');
});

test('024: AMEND-024-B RF-4.F1 without HOME a clean run still works and never reports a blocker', (t) => {
  const engine = fakeEngine(t);
  const dir = project(t);
  const result = spawnSync('bash', [SCRIPT], {
    cwd: dir, encoding: 'utf8',
    env: { PATH: `${engine.bin}:/usr/bin:/bin:/usr/local/bin:/opt/homebrew/bin:${path.dirname(process.execPath)}`, FAKE_OUT: report([]), FAKE_ERR: '', FAKE_STATUS: '0', FAKE_ARGS: engine.args },
  });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Summary: 0 blocker/);
});

test('024: AMEND-024-B RF-3.F1 a finding without a line or a message is invalid output with exit 2', (t) => {
  for (const bad of [{ rule: 'r', severity: 'blocker', file: 'f', message: 'm' }, { rule: 'r', severity: 'blocker', file: 'f', line: 1 }]) {
    const r = withEngine(t, { out: JSON.stringify({ schema: 1, findings: [bad], summary: {} }), status: 1 });
    assert.equal(r.status, 2);
    assert.match(r.out + r.err, /not valid/);
    assert.doesNotMatch(r.out + r.err, /undefined/);
  }
});

test('024: AMEND-024-B RF-3.F1 an inherited property name is not a severity', (t) => {
  const r = withEngine(t, { out: report([finding({ severity: 'toString' })]), status: 0 });
  assert.equal(r.status, 2);
  assert.match(r.out + r.err, /not valid/);
});

test('024: AMEND-024-B RF-4.H1 the exit status is printed so the reviewer can read it', (t) => {
  assert.match(withEngine(t, { out: report([finding({ introduced: true })]), status: 1 }).out, /\nExit: 1\n$/);
  assert.match(withEngine(t).out, /\nExit: 0\n$/);
});

test('024: AMEND-024-B RF-1.F1 sdd-implement states that an unavailable check never blocks, next to its rule that a missing checker blocks', () => {
  assert.match(callerLine('sdd-implement'), /never blocks/i);
});

test('024: AMEND-024-B RF-7.F1 the reviewers read the Exit line and treat an unflagged blocker as introduced in review', () => {
  for (const file of Object.values(reviewers)) {
    const text = read(file);
    assert.match(text, /`Exit: 1`/);
    assert.match(text, /no pre-existing flag/i);
    assert.match(text, /audit all are pre-existing/i);
  }
});

test('024: AMEND-024-B RF-10.E1 the architecture reviewer still lists mechanical findings when it finds no layers', () => {
  assert.match(read(reviewers.architecture), /still list the mechanical findings/i);
});

test('024: AMEND-024-B RF-12.F1 the skill descriptions no longer promise the removed conventions', () => {
  const front = read('packs/frontend/skills/frontend-structure/SKILL.md').split('\n')[2];
  assert.doesNotMatch(front, /suffix|barrel|nombro/i);
  const arch = read('packs/architecture/skills/architecture-boundaries/SKILL.md').split('\n')[2];
  assert.doesNotMatch(arch, /dependencies/i);
});
