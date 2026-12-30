// 015-comprobadores-en-devbooster — rigorkit asks DevBooster for the SDD checks and ships no copies.
// RF-IDs refer to specs/changes/015-comprobadores-en-devbooster/spec.md.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { home, put, run, repo, testRemote, cloneAt, writeState, now, envFor, pty, NEED_PTY } from './update-fixture.mjs';
import { setup } from './027-devbooster-fixture.mjs';

const SCRIPT = path.join(repo, 'packs/core/scripts/verify');
const NODE = path.dirname(process.execPath);
const CHECKS = ['tests', 'trace', 'scenarios'];
const COPIES = ['factory-checks.mjs', 'check-frozen-tests.mjs', 'check-branch-trace.mjs', 'check-scenarios.mjs'];
const read = file => readFileSync(path.join(repo, file), 'utf8');

function temp(t) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'rigorkit-015-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const git = (cwd, args) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], {
  cwd, stdio: 'pipe', env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
});
function executable(file, text) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
  chmodSync(file, 0o755);
}
/** A DevBooster that records where and how it was asked; `has` are the names it answers `supports` for. */
const engine = (log, { has = CHECKS.map(c => `verify-${c}`), code = 0 } = {}) => `#!/bin/sh
printf '%s|%s\\n' "$(pwd -P)" "$*" >> '${log}'
if [ "$1" = supports ]; then
  case ' ${has.join(' ')} ' in *" $2 "*) echo devbooster-supports-v1; exit 0 ;; esac
  exit 1
fi
echo ran-check
exit ${code}
`;

function box(t, options = {}) {
  const root = temp(t);
  const dir = path.join(root, 'project');
  const userHome = path.join(root, 'home');
  const log = path.join(root, 'calls');
  mkdirSync(dir);
  mkdirSync(userHome);
  git(dir, ['init', '-q']);
  const managed = path.join(userHome, '.dev-productivity-suite/bin/devbooster');
  if (options.engine !== false) executable(managed, engine(log, options));
  const env = { PATH: `${NODE}:/usr/bin:/bin`, HOME: userHome };
  const ask = (args, { cwd = dir, extraPath = [] } = {}) => {
    const r = spawnSync('bash', [SCRIPT, ...args], { cwd, encoding: 'utf8', env: { ...env, PATH: [...extraPath, env.PATH].join(':') } });
    return { status: r.status, out: r.stdout ?? '', err: r.stderr ?? '' };
  };
  const calls = () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []);
  return { root, dir, userHome, log, ask, calls };
}

describe('015-comprobadores-en-devbooster: rigorkit script verify', () => {
  for (const check of CHECKS) {
    it(`RF-13.H1: ${check} is asked to DevBooster with the arguments as given`, t => {
      const b = box(t);
      const r = b.ask([check, '--base', 'a b']);
      assert.equal(r.status, 0, r.err);
      assert.match(r.out, /ran-check/);
      assert.deepEqual(b.calls(), [`${b.dir}|supports verify-${check}`, `${b.dir}|verify ${check} --base a b`]);
    });
  }

  it('RF-13.H1: --root says which project is asked about; the check still runs where it was called', t => {
    const b = box(t);
    const other = path.join(b.root, 'other');
    mkdirSync(other);
    b.ask(['tests', '--root', '../other', '--base', 'x']);
    assert.deepEqual(b.calls(), [`${other}|supports verify-tests`, `${b.dir}|verify tests --root ../other --base x`]);
  });

  it('RF-13.E1: an edited copy left in the project is not used', t => {
    const b = box(t);
    put(path.join(b.dir, 'specs/scripts/check-scenarios.mjs'), `require('fs').writeFileSync('${b.root}/copy-ran', '');\n`);
    assert.equal(b.ask(['scenarios']).status, 0);
    assert.equal(existsSync(path.join(b.root, 'copy-ran')), false);
    assert.equal(b.calls().length, 2);
  });

  for (const code of [1, 2]) {
    it(`RF-13.F1: exit ${code} of the check is the exit of the script`, t => {
      assert.equal(box(t, { code }).ask(['trace', '--base', 'x']).status, code);
    });
  }

  it('RF-14.H1: without DevBooster it could not check and says how to install it', t => {
    const r = box(t, { engine: false }).ask(['tests', '--base', 'x']);
    assert.equal(r.status, 2);
    assert.match(r.err, /could not check/);
    assert.match(r.err, /rigorkit update --with-devbooster/);
  });

  it('RF-14.E1: a DevBooster without the check is not run and says to update or raise the pin', t => {
    const b = box(t, { has: ['check'] });
    const r = b.ask(['tests', '--base', 'x']);
    assert.equal(r.status, 2);
    assert.match(r.err, /could not check/);
    assert.match(r.err, /--devbooster-version/);
    assert.match(r.err, /version:/);
    assert.equal(b.calls().filter(line => line.includes('|verify ')).length, 0);
  });

  for (const code of [3, 127, 139]) {
    it(`RF-14.F1: exit ${code} from DevBooster is not a pass`, t => {
      const r = box(t, { code }).ask(['trace', '--base', 'x']);
      assert.equal(r.status, 2);
      assert.match(r.err, /could not check/);
    });
  }

  it('RF-14.F1: an unknown check is not a pass and asks nothing', t => {
    const b = box(t);
    for (const args of [[], ['nothing'], ['../tests']]) assert.equal(b.ask(args).status, 2);
    assert.deepEqual(b.calls(), []);
  });

  it('RF-14.S1: a devbooster that belongs to the project is not run', t => {
    const b = box(t, { engine: false });
    const planted = path.join(b.root, 'planted');
    executable(path.join(b.dir, 'devbooster'), engine(planted));
    executable(path.join(b.dir, 'node_modules/.bin/devbooster'), engine(planted));
    const r = b.ask(['tests', '--base', 'x'], { extraPath: ['.', 'node_modules/.bin', path.join(b.dir, 'node_modules/.bin')] });
    assert.equal(r.status, 2);
    assert.equal(existsSync(planted), false);
  });

  it('RF-14.S1: a devbooster installed outside the project and found on PATH is used', t => {
    const b = box(t, { engine: false });
    const tools = path.join(b.root, 'tools');
    executable(path.join(tools, 'devbooster'), engine(b.log));
    const r = b.ask(['trace', '--base', 'x'], { extraPath: [path.join(b.dir, 'node_modules/.bin'), tools] });
    assert.equal(r.status, 0, r.err);
    assert.equal(b.calls().length, 2);
  });
});

const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);

describe('015-comprobadores-en-devbooster: no copies are published', () => {
  it('RF-15.H1: a new install and a project install carry none of the four copies', t => {
    const h = home(t);
    const project = path.join(h.root, 'project');
    mkdirSync(project);
    for (const scope of [['--global'], ['--project', project]]) {
      const r = run('bash', [path.join(repo, 'install.sh'), ...scope, '--pack', 'sdd', '--agent', 'claude,codex'], { env: envFor(h), cwd: h.HOME });
      assert.equal(r.status, 0, r.out);
    }
    const found = [...walk(h.HOME), ...walk(project)].filter(file => COPIES.includes(path.basename(file)));
    assert.deepEqual(found, []);
    assert.deepEqual([...walk(path.join(repo, 'packs')), ...walk(path.join(repo, 'tools'))].filter(file => COPIES.includes(path.basename(file))), []);
  });

  it('RF-15.H1: skills, templates and docs name the script, not the copies', () => {
    for (const file of ['packs/sdd/skills/sdd-init/SKILL.md', 'packs/sdd/skills/sdd-implement/SKILL.md', 'packs/sdd/skills/sdd-init/templates/scenarios.md', 'packs/sdd/README.md', 'README.md']) {
      assert.doesNotMatch(read(file), /specs\/scripts\/check-|check-frozen-tests|check-branch-trace|check-scenarios\.mjs/, file);
    }
    const implement = read('packs/sdd/skills/sdd-implement/SKILL.md');
    assert.match(implement, /rigorkit script verify tests --base <base> --red <red>/);
    assert.match(implement, /rigorkit script verify trace --base <base>/);
    assert.match(read('packs/sdd/skills/sdd-init/templates/scenarios.md'), /rigorkit script verify scenarios/);
  });

  it('RF-13.H2: the CI installs a DevBooster version explicitly and asks it for the coverage', () => {
    const workflow = read('.github/workflows/pages.yml');
    assert.match(workflow, /lib\/devbooster\.sh --version \d+\.\d+\.\d+/);
    assert.match(workflow, /rigorkit script verify scenarios/);
    assert.doesNotMatch(workflow, /check-scenarios\.mjs/);
  });
});

/** A release before this change: sdd-init carried the four copies. */
const withCopies = dir => COPIES.forEach(name => put(path.join(dir, 'packs/sdd/skills/sdd-init/scripts', name), '// an earlier checker\n'));
function installedEarlier(t) {
  const h = home(t);
  const r = testRemote(t, h.root);
  r.release('0.3.0', withCopies);
  const clone = cloneAt(h.HOME, r.bare, 'v0.3.0');
  const env = envFor(h);
  const installed = run('bash', [path.join(clone, 'install.sh'), '--global', '--pack', 'sdd', '--agent', 'claude'], { env, cwd: h.HOME });
  assert.equal(installed.status, 0, installed.out);
  r.release('0.4.0');
  writeState(h.HOME, { checked: now(), newest: '' });
  const folder = path.join(h.HOME, '.claude/skills/sdd-init');
  const update = steps => pty(path.join(clone, 'bin/rigorkit'), ['update'], { env, steps, eof: true, timeout: 90 });
  const kept = () => COPIES.filter(name => existsSync(path.join(folder, 'scripts', name)));
  return { r, folder, update, kept };
}
const WARNING = /keeps copies of the checkers[^\n]*rigorkit script verify/;

describe('015-comprobadores-en-devbooster: update', { skip: NEED_PTY }, () => {
  it('RF-15.E1: an unedited folder loses its copies and nothing is warned', t => {
    const s = installedEarlier(t);
    assert.equal(s.kept().length, 4);
    const o = s.update([['unedited global copies? [y/N]', 'y']]);
    assert.deepEqual(s.kept(), [], o.out);
    assert.doesNotMatch(o.out, WARNING);
  });

  it('RF-15.F1: an edited folder kept by the owner keeps edits and copies and is named, at every update', t => {
    const s = installedEarlier(t);
    appendFileSync(path.join(s.folder, 'SKILL.md'), '\nmy edit\n');
    const o = s.update([[`${s.folder} was edited. Overwrite or keep? [o/k]`, 'k']]);
    assert.equal(s.kept().length, 4, o.out);
    assert.match(readFileSync(path.join(s.folder, 'SKILL.md'), 'utf8'), /my edit/);
    assert.match(o.out, WARNING);
    assert.ok(o.out.includes(s.folder));
    s.r.release('0.5.0');
    assert.match(s.update([]).out, WARNING);
  });

  it('RF-15.F1: overwriting the edited folder removes the copies and warns nothing', t => {
    const s = installedEarlier(t);
    appendFileSync(path.join(s.folder, 'SKILL.md'), '\nmy edit\n');
    const o = s.update([[`${s.folder} was edited. Overwrite or keep? [o/k]`, 'o']]);
    assert.deepEqual(s.kept(), [], o.out);
    assert.doesNotMatch(o.out, WARNING);
  });
});

describe('015-comprobadores-en-devbooster: the way out that is suggested works', () => {
  for (const [name, options] of [['no DevBooster', { engine: false }], ['a DevBooster without the check', { has: ['check'] }]]) {
    it(`RF-14.H1: with ${name} it names a version that has verify`, t => {
      const r = box(t, options).ask(['tests', '--base', 'x']);
      assert.match(r.err, /rigorkit update --with-devbooster --devbooster-version 2\.1\.0/);
    });
  }

  it('RF-14.E1: it also says the project configuration may be the reason', t => {
    assert.match(box(t, { has: ['check'] }).ask(['tests', '--base', 'x']).err, /\.devbooster\/config\.yaml cannot be read/);
  });

  it('RF-13.H2: the CI prepares Yarn before it builds DevBooster', () => {
    const workflow = read('.github/workflows/pages.yml');
    const enabled = workflow.indexOf('corepack enable');
    assert.ok(enabled >= 0 && enabled < workflow.indexOf('lib/devbooster.sh'));
  });

  it('RF-13.H1: the script can be run by rigorkit script', () => {
    assert.ok(statSync(SCRIPT).mode & 0o100);
  });

  for (const sub of ['', 'src']) {
    it(`RF-14.S1: with HOME as a repository, a dependency of a project is not run (asked from '${sub}')`, t => {
      const b = box(t, { engine: false });
      git(b.userHome, ['init', '-q']);
      const project = path.join(b.userHome, 'proj');
      const planted = path.join(b.root, 'planted');
      mkdirSync(path.join(project, sub), { recursive: true });
      executable(path.join(project, 'node_modules/.bin/devbooster'), engine(planted));
      const r = b.ask(['scenarios'], { cwd: path.join(project, sub), extraPath: [path.join(project, 'node_modules/.bin')] });
      assert.equal(r.status, 2);
      assert.equal(existsSync(planted), false);
    });
  }

  it('RF-14.S1: with HOME as a repository, a devbooster in the current folder is not run', t => {
    const b = box(t, { engine: false });
    git(b.userHome, ['init', '-q']);
    const project = path.join(b.userHome, 'proj');
    const planted = path.join(b.root, 'planted');
    executable(path.join(project, 'bin/devbooster'), engine(planted));
    assert.equal(b.ask(['scenarios'], { cwd: project, extraPath: [path.join(project, 'bin')] }).status, 2);
    assert.equal(existsSync(planted), false);
  });
});

describe('015-comprobadores-en-devbooster: the core pack documents the script', () => {
  it('RF-15.H1: the pack table and the helper examples list verify', () => {
    assert.match(read('packs/core/README.md'), /^\| verify <tests\\\|trace\\\|scenarios>/m);
    assert.match(read('help/helper-scripts.md'), /rigorkit script verify tests --base/);
    assert.doesNotMatch(read('packs/sdd/skills/sdd-init/SKILL.md'), /scenario checker/);
  });
});

describe('015-comprobadores-en-devbooster: update of a registered project', { skip: NEED_PTY }, () => {
  it('RF-15.F1: a project folder the owner keeps is named too', t => {
    const h = home(t);
    const r = testRemote(t, h.root);
    r.release('0.3.0', withCopies);
    const clone = cloneAt(h.HOME, r.bare, 'v0.3.0');
    const env = envFor(h);
    const project = path.join(h.root, 'project');
    mkdirSync(project);
    const installed = run('bash', [path.join(clone, 'install.sh'), '--project', project, '--pack', 'sdd', '--agent', 'claude'], { env, cwd: h.HOME });
    assert.equal(installed.status, 0, installed.out);
    r.release('0.4.0');
    writeState(h.HOME, { checked: now(), newest: '' });
    const folder = path.join(project, '.claude/skills/sdd-init');
    appendFileSync(path.join(folder, 'SKILL.md'), '\nmy edit\n');
    const o = pty(path.join(clone, 'bin/rigorkit'), ['update'], { env, eof: true, timeout: 90, steps: [
      [`Update project ${project} (0.3.0 -> 0.4.0)? [y/N]`, 'y'],
      [`${folder} was edited. Overwrite or keep? [o/k]`, 'k'],
    ] });
    assert.match(o.out, WARNING);
    assert.ok(existsSync(path.join(folder, 'scripts/factory-checks.mjs')), o.out);
  });
});

describe('015-comprobadores-en-devbooster: every station names the new command', () => {
  it('RF-13.E1: sdd-tests and sdd-verify ask rigorkit script verify, not a checker of the project', () => {
    const skill = name => readFileSync(path.join(repo, 'packs/sdd/skills', name, 'SKILL.md'), 'utf8');
    assert.match(skill('sdd-tests'), /rigorkit script verify scenarios/);
    assert.doesNotMatch(skill('sdd-tests'), /Project scenario checker/);
    for (const check of ['tests', 'trace', 'scenarios']) assert.match(skill('sdd-verify'), new RegExp(`rigorkit script verify ${check}`));
  });
});

describe('015-comprobadores-en-devbooster: the default install has the checks', () => {
  const major = s => readFileSync(path.join(s.base, 'major'), 'utf8').trim();

  it('RF-14.E2: the default install takes 2.1.0 or newer and refuses a release without the checks', t => {
    const s = setup(t);
    s.publish('v1.9.0');
    s.publish('v2.1.0');
    assert.equal(s.exec().status, 0);
    assert.equal(s.version(), '2.1.0');
    assert.equal(major(s), '2');
    s.publish('v2.2.0', { supports: ['check', 'code-context', 'git-compact', 'verify-tests', 'verify-trace'] });
    const r = s.exec();
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /supports verify-scenarios/);
    assert.equal(s.version(), '2.1.0');
  });

  it('RF-14.E3: an accepted major below the minimum moves up and is recorded', t => {
    const s = setup(t);
    mkdirSync(s.base, { recursive: true });
    writeFileSync(path.join(s.base, 'major'), '1\n');
    s.publish('v1.9.0');
    s.publish('v2.1.0');
    assert.match(s.exec(['--dry-run']).out, /latest v2\.x/);
    const r = s.exec();
    assert.equal(r.status, 0, r.out);
    assert.equal(s.version(), '2.1.0');
    assert.equal(major(s), '2');
  });
});
