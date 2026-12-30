// 015-comprobadores-en-devbooster — `rigorkit clean-checkers` removes the untouched copies of specs/scripts.
// RF-IDs refer to specs/changes/015-comprobadores-en-devbooster/spec.md.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { execFileSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { home, put, run, repo, pty, NEED_PTY } from './update-fixture.mjs';

const NODE = path.dirname(process.execPath);
const COPIES = ['factory-checks.mjs', 'check-frozen-tests.mjs', 'check-branch-trace.mjs', 'check-scenarios.mjs'];
const PUBLISHED = 'packs/sdd/skills/sdd-init/scripts';
const CHECKS = ['tests', 'trace', 'scenarios'];
const PROMPT = '[y/N]';

/** What a release published under `name`: v1 is older, v2 the latest, dev never reached a release. */
const published = (name, version) => `// ${name} ${version}\nexport const version = '${version}';\n`;

const GIT = {
  GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null',
  GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t',
};
const git = (cwd, ...args) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], {
  cwd, stdio: 'pipe', encoding: 'utf8', env: { ...process.env, ...GIT },
});
const commit = (dir, message) => { git(dir, 'add', '-A'); git(dir, 'commit', '-q', '--allow-empty', '-m', message); };

/** A rigorkit clone whose tags published two versions of every checker and then removed them. */
function rigorkit(root, { tags = true } = {}) {
  const dir = path.join(root, 'rigorkit');
  mkdirSync(dir);
  git(dir, 'init', '-q', '-b', 'main');
  for (const entry of ['bin', 'lib', 'help', 'packs/core']) cpSync(path.join(repo, entry), path.join(dir, entry), { recursive: true });
  rmSync(path.join(dir, 'lib/notice.sh'), { force: true });
  for (const [version, tag] of [['v1', 'v0.1.0'], ['v2', 'v0.2.0']]) {
    for (const name of COPIES) put(path.join(dir, PUBLISHED, name), published(name, version));
    commit(dir, version);
    if (tags) git(dir, 'tag', tag);
  }
  git(dir, 'checkout', '-q', '-b', 'dev');
  for (const name of COPIES) put(path.join(dir, PUBLISHED, name), published(name, 'dev'));
  commit(dir, 'not released');
  git(dir, 'checkout', '-q', 'main');
  rmSync(path.join(dir, PUBLISHED), { recursive: true });
  commit(dir, 'removed');
  if (tags) git(dir, 'tag', 'v0.3.0');
  return dir;
}

/** A DevBooster that answers `supports` for the names in `has`. */
const engine = (has = CHECKS.map(c => `verify-${c}`)) => `#!/bin/sh
if [ "$1" = supports ]; then
  case ' ${has.join(' ')} ' in *" $2 "*) echo devbooster-supports-v1; exit 0 ;; esac
  exit 1
fi
exit 0
`;

function box(t, { tags, devbooster = true, has, isGit = true, version = 'v2', copies = COPIES } = {}) {
  const h = home(t);
  const clone = rigorkit(h.root, { tags });
  const dir = path.join(h.root, 'project');
  const scripts = path.join(dir, 'specs/scripts');
  for (const name of copies) put(path.join(scripts, name), published(name, version));
  put(path.join(scripts, 'mine.sh'), '# not a checker\n');
  if (isGit) { git(dir, 'init', '-q', '-b', 'main'); commit(dir, 'project'); }
  const install = answers => put(path.join(h.HOME, '.dev-productivity-suite/bin/devbooster'), engine(answers), 0o755);
  if (devbooster) install(has);
  const env = { HOME: h.HOME, TMPDIR: h.TMPDIR, PATH: `${NODE}:/usr/bin:/bin`, TERM: 'dumb', PYTHONDONTWRITEBYTECODE: '1' };
  const bin = path.join(clone, 'bin/rigorkit');
  /** Without a terminal. */
  const plain = (args = [], { cwd = dir } = {}) => run(bin, ['clean-checkers', ...args], { cwd, env });
  /** In a terminal, answering the question with `answer`. */
  const answer = (reply, args = [], { cwd = dir } = {}) =>
    pty(bin, ['clean-checkers', ...args], { cwd, env, steps: [[PROMPT, reply]], timeout: 40 });
  const left = () => COPIES.filter(name => existsSync(path.join(scripts, name)));
  const file = name => path.join(scripts, name);
  return { h, clone, dir, scripts, install, env, bin, plain, answer, left, file };
}

const removes = (out, name) => new RegExp(`remove +specs/scripts/${name.replace('.', '\\.')}`).test(out);
const keeps = (out, name) => new RegExp(`keep +specs/scripts/${name.replace('.', '\\.')}`).test(out);
const NOTHING_REMOVED = /nothing removed/;

describe('015-comprobadores-en-devbooster: clean-checkers lists, asks and removes', { skip: NEED_PTY }, () => {
  it('RF-16.H1: untouched copies are listed and removed after yes; other files stay', t => {
    const b = box(t);
    const r = b.answer('y');
    assert.equal(r.status, 0, r.out);
    for (const name of COPIES) assert.ok(removes(r.out, name), `${name}\n${r.out}`);
    assert.match(r.out, /removed 4 files/);
    assert.deepEqual(b.left(), []);
    assert.equal(readFileSync(b.file('mine.sh'), 'utf8'), '# not a checker\n');
  });

  it('RF-16.E1: a dry run lists and removes nothing, also in a terminal', t => {
    const b = box(t);
    for (const r of [b.plain(['--dry-run']), pty(b.bin, ['clean-checkers', '--dry-run'], { cwd: b.dir, env: b.env })]) {
      assert.equal(r.status, 0, r.out);
      for (const name of COPIES) assert.ok(removes(r.out, name), `${name}\n${r.out}`);
      assert.match(r.out, /dry run: nothing removed/);
      assert.ok(!r.out.includes(PROMPT), r.out);
    }
    assert.deepEqual(b.left(), COPIES);
  });

  it('RF-16.E2: a second run finds nothing to remove and does not fail, with or without DevBooster', t => {
    const b = box(t);
    assert.equal(b.answer('y').status, 0);
    for (const attempt of [1, 2]) {
      const r = b.plain();
      assert.equal(r.status, 0, r.out);
      assert.match(r.out, /nothing to remove/, `attempt ${attempt}`);
      rmSync(path.join(b.h.HOME, '.dev-productivity-suite'), { recursive: true, force: true });
    }
  });

  it('RF-16.F1: any answer but yes removes nothing', t => {
    const b = box(t);
    for (const reply of ['n', '', 'yess']) {
      const r = b.answer(reply);
      assert.equal(r.status, 0, r.out);
      assert.match(r.out, NOTHING_REMOVED, reply);
      assert.deepEqual(b.left(), COPIES, reply);
    }
  });

  it('RF-16.F1: without a terminal it lists, removes nothing and does not report success', t => {
    const b = box(t);
    const r = b.plain();
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /no terminal to confirm: nothing removed/);
    assert.ok(removes(r.out, 'check-scenarios.mjs'), r.out);
    assert.deepEqual(b.left(), COPIES);
  });

  it('RF-16.S1: a copy that is a link stays, and so does what it points to', t => {
    const b = box(t);
    const outside = put(path.join(b.h.root, 'outside.mjs'), published('check-scenarios.mjs', 'v2'));
    rmSync(b.file('check-scenarios.mjs'));
    symlinkSync(outside, b.file('check-scenarios.mjs'));
    const r = b.answer('y');
    assert.ok(keeps(r.out, 'check-scenarios.mjs'), r.out);
    assert.match(r.out, /is a link/);
    assert.ok(existsSync(outside) && existsSync(b.file('check-scenarios.mjs')), r.out);
    assert.deepEqual(b.left(), ['check-scenarios.mjs']);
  });

  for (const linked of ['specs', 'specs/scripts']) {
    it(`RF-16.S1: with ${linked} linked to outside the project nothing is removed`, t => {
      const b = box(t, { isGit: false });
      const outside = path.join(b.h.root, 'shared');
      const at = path.join(b.dir, linked);
      cpSync(at, outside, { recursive: true });
      rmSync(at, { recursive: true });
      symlinkSync(outside, at);
      const r = b.plain();
      assert.equal(r.status, 1, r.out);
      assert.match(r.out, /is a link/);
      assert.match(r.out, NOTHING_REMOVED);
      assert.deepEqual(b.left(), COPIES);
    });
  }

  it('RF-16.H1: the folder can be named, and a subfolder of a repository means the repository', t => {
    const b = box(t);
    mkdirSync(path.join(b.dir, 'src'));
    for (const [args, cwd] of [[[b.dir], b.h.root], [[], path.join(b.dir, 'src')]]) {
      const r = b.plain(['--dry-run', ...args], { cwd });
      assert.equal(r.status, 0, r.out);
      assert.ok(removes(r.out, 'factory-checks.mjs'), r.out);
    }
  });

  it('RF-16.S1: a repository of dotfiles at HOME does not make HOME the project', t => {
    const b = box(t);
    git(b.h.HOME, 'init', '-q');
    put(path.join(b.h.HOME, 'specs/scripts/check-scenarios.mjs'), published('check-scenarios.mjs', 'v2'));
    const inside = path.join(b.h.HOME, 'work');
    put(path.join(inside, 'specs/scripts/factory-checks.mjs'), published('factory-checks.mjs', 'v2'));
    const r = b.answer('y', [], { cwd: inside });
    assert.equal(r.status, 0, r.out);
    assert.ok(!existsSync(path.join(inside, 'specs/scripts/factory-checks.mjs')), r.out);
    assert.ok(existsSync(path.join(b.h.HOME, 'specs/scripts/check-scenarios.mjs')), r.out);
  });

  it('RF-16.F1: an unknown option or a folder that does not exist touches nothing', t => {
    const b = box(t);
    assert.equal(b.plain(['--yes']).status, 2);
    assert.equal(b.plain([path.join(b.h.root, 'nowhere')]).status, 3);
    assert.equal(b.plain([b.dir, b.dir]).status, 2);
    assert.deepEqual(b.left(), COPIES);
    const help = b.plain(['--help']);
    assert.equal(help.status, 0, help.out);
    assert.match(help.out, /Usage: rigorkit clean-checkers \[--dry-run\] \[<folder>\]/);
  });
});

describe('015-comprobadores-en-devbooster: which copies clean-checkers offers', { skip: NEED_PTY }, () => {
  const offered = (t, content, options) => {
    const b = box(t, options);
    for (const name of COPIES) writeFileSync(b.file(name), content(name));
    const r = b.plain(['--dry-run']);
    assert.equal(r.status, 0, r.out);
    return { b, r };
  };

  it('RF-17.H1: a copy equal to the latest published version is offered', t => {
    const { r } = offered(t, name => published(name, 'v2'));
    for (const name of COPIES) assert.ok(removes(r.out, name), r.out);
  });

  it('RF-17.E1: an untouched copy of an earlier version is offered', t => {
    const { r } = offered(t, name => published(name, 'v1'));
    for (const name of COPIES) assert.ok(removes(r.out, name), r.out);
  });

  it('RF-17.E2: carriage returns and spaces at the end of a line do not make a copy modified', t => {
    const { r } = offered(t, name => published(name, 'v1').replaceAll('\n', ' \t\r\n'));
    for (const name of COPIES) assert.ok(removes(r.out, name), r.out);
  });

  it('RF-17.E2: a difference in indentation is a modification', t => {
    const { r } = offered(t, name => `  ${published(name, 'v2')}`);
    for (const name of COPIES) assert.ok(keeps(r.out, name), r.out);
    assert.match(r.out, /nothing to remove/);
  });

  it('RF-17.E1: content that no release published is kept', t => {
    const { r } = offered(t, name => published(name, 'dev'));
    for (const name of COPIES) assert.ok(keeps(r.out, name), r.out);
  });

  for (const [label, spoil] of [
    ['a clone without release tags', b => { for (const tag of ['v0.1.0', 'v0.2.0', 'v0.3.0']) git(b.clone, 'tag', '-d', tag); }],
    ['a shallow clone', b => {
      const full = `${b.clone}-full`;
      cpSync(b.clone, full, { recursive: true });
      rmSync(b.clone, { recursive: true });
      git(b.h.root, 'clone', '-q', '--depth', '1', `file://${full}`, b.clone);
    }],
    ['a clone that is not a Git repository', b => rmSync(path.join(b.clone, '.git'), { recursive: true })],
  ]) {
    it(`RF-17.F1: with ${label} nothing is removed and it says why`, t => {
      const b = box(t);
      spoil(b);
      const r = b.plain();
      assert.equal(r.status, 1, r.out);
      assert.match(r.out, /cannot tell which versions rigorkit published/);
      assert.match(r.out, NOTHING_REMOVED);
      assert.deepEqual(b.left(), COPIES);
    });
  }
});

describe('015-comprobadores-en-devbooster: what clean-checkers keeps', { skip: NEED_PTY }, () => {
  const touch = (b, name) => writeFileSync(b.file(name), `${published(name, 'v2')}// mine\n`);

  it('RF-18.H1: a modified copy is kept and named, the others are offered', t => {
    const b = box(t);
    touch(b, 'check-scenarios.mjs');
    const r = b.answer('y');
    assert.equal(r.status, 0, r.out);
    assert.ok(keeps(r.out, 'check-scenarios.mjs'), r.out);
    assert.match(r.out, /removed 3 files/);
    assert.deepEqual(b.left(), ['check-scenarios.mjs']);
    assert.match(readFileSync(b.file('check-scenarios.mjs'), 'utf8'), /\/\/ mine/);
  });

  for (const [id, name, what] of [
    ['RF-18.E1', 'factory-checks.mjs', 'keeps the two that use it'],
    ['RF-18.E2', 'check-frozen-tests.mjs', 'keeps factory-checks and, with it, the other one that uses it'],
    ['RF-18.E2', 'check-branch-trace.mjs', 'keeps factory-checks and, with it, the other one that uses it'],
  ]) {
    it(`${id}: a modified ${name} ${what}`, t => {
      const b = box(t);
      touch(b, name);
      const r = b.answer('y');
      for (const kept of COPIES.slice(0, 3)) assert.ok(keeps(r.out, kept), `${kept}\n${r.out}`);
      assert.match(r.out, /removed 1 file\b/);
      assert.deepEqual(b.left(), COPIES.slice(0, 3));
    });
  }

  it('RF-18.F1: a copy that cannot be read is kept and the run does not report a clean project', t => {
    const b = box(t);
    chmodSync(b.file('check-scenarios.mjs'), 0o000);
    const r = b.answer('y');
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /cannot be read/);
    assert.match(r.out, /not everything was cleaned/);
    assert.deepEqual(b.left(), ['check-scenarios.mjs']);
  });

  it('RF-18.F1: a copy that cannot be removed is named and the run does not report a clean project', t => {
    const b = box(t);
    chmodSync(b.scripts, 0o555);
    const r = b.answer('y');
    chmodSync(b.scripts, 0o755);
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /could not remove specs\/scripts\/check-scenarios\.mjs/);
    assert.match(r.out, /not everything was cleaned/);
    assert.doesNotMatch(r.out, /removed 4 files/);
    assert.deepEqual(b.left(), COPIES);
  });
});

describe('015-comprobadores-en-devbooster: clean-checkers needs the three checks', { skip: NEED_PTY }, () => {
  it('RF-19.H1: without DevBooster nothing is removed and it says what to install', t => {
    const b = box(t, { devbooster: false });
    const r = b.plain();
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /rigorkit update --with-devbooster/);
    assert.match(r.out, NOTHING_REMOVED);
    assert.deepEqual(b.left(), COPIES);
  });

  it('RF-19.E1: once DevBooster is installed the copies are offered', t => {
    const b = box(t, { devbooster: false });
    assert.equal(b.plain().status, 1);
    b.install();
    const r = b.answer('y');
    assert.equal(r.status, 0, r.out);
    assert.deepEqual(b.left(), []);
  });

  for (const missing of CHECKS) {
    it(`RF-19.F1: a DevBooster that does not confirm verify-${missing} counts as unavailable`, t => {
      const b = box(t, { has: CHECKS.filter(c => c !== missing).map(c => `verify-${c}`) });
      const r = b.plain();
      assert.equal(r.status, 1, r.out);
      assert.match(r.out, new RegExp(`verify ${missing}`));
      assert.match(r.out, NOTHING_REMOVED);
      assert.deepEqual(b.left(), COPIES);
    });
  }
});

describe('015-comprobadores-en-devbooster: clean-checkers names who still uses the copies', { skip: NEED_PTY }, () => {
  const TEMPLATE = 'specs/templates/validation.md';
  const template = 'Run `node specs/scripts/check-scenarios.mjs`.\n';

  it('RF-20.H1: a tracked file that names a copy is listed before the question and not edited', t => {
    const b = box(t);
    put(path.join(b.dir, TEMPLATE), template);
    commit(b.dir, 'template');
    const r = b.answer('y');
    assert.equal(r.status, 0, r.out);
    const at = r.out.indexOf(TEMPLATE);
    assert.ok(at >= 0 && at < r.out.indexOf(PROMPT), r.out);
    assert.match(r.out.slice(0, r.out.indexOf(PROMPT)), /CI will need DevBooster/);
    assert.equal(readFileSync(path.join(b.dir, TEMPLATE), 'utf8'), template);
  });

  it('RF-20.H1: searching the references runs nothing the project configures', t => {
    const b = box(t);
    const marker = path.join(b.h.root, 'ran');
    const hook = put(path.join(b.h.root, 'hook.sh'), `#!/bin/sh\ntouch '${marker}'\n`, 0o755);
    git(b.dir, 'config', 'core.fsmonitor', hook);
    const r = b.plain(['--dry-run']);
    assert.equal(r.status, 0, r.out);
    assert.ok(!existsSync(marker), r.out);
  });

  it('RF-20.E1: a mention under specs/archive is not listed', t => {
    const b = box(t);
    put(path.join(b.dir, 'specs/archive/001-x/validation.md'), template);
    commit(b.dir, 'archive');
    const r = b.plain(['--dry-run']);
    assert.equal(r.status, 0, r.out);
    assert.ok(!r.out.includes('specs/archive/'), r.out);
    assert.match(r.out, /CI will need DevBooster/);
  });

  it('RF-20.F1: outside Git it says it could not search, before asking', t => {
    const b = box(t, { isGit: false });
    const r = b.answer('y');
    assert.equal(r.status, 0, r.out);
    const at = r.out.indexOf('could not search');
    assert.ok(at >= 0 && at < r.out.indexOf(PROMPT), r.out);
    assert.deepEqual(b.left(), []);
  });
});

describe('015-comprobadores-en-devbooster: clean-checkers in a project that is not trusted', { skip: NEED_PTY }, () => {
  it('RF-20.H1: a missing object never makes Git run the project\'s transport command', t => {
    const b = box(t);
    const marker = path.join(b.h.root, 'fetched');
    const transport = put(path.join(b.h.root, 'transport.sh'), `#!/bin/sh\ntouch '${marker}'\nexit 1\n`, 0o755);
    put(path.join(b.dir, 'note.txt'), 'see check-scenarios.mjs\n');
    commit(b.dir, 'note');
    const blob = git(b.dir, 'rev-parse', 'HEAD:note.txt').trim();
    git(b.dir, 'update-index', '--assume-unchanged', 'note.txt');
    rmSync(path.join(b.dir, '.git/objects', blob.slice(0, 2), blob.slice(2)), { force: true });
    for (const [key, value] of [
      ['core.repositoryformatversion', '1'], ['extensions.partialclone', 'origin'],
      ['remote.origin.url', `ext::${transport}`], ['remote.origin.promisor', 'true'], ['protocol.ext.allow', 'always'],
    ]) git(b.dir, 'config', key, value);
    const r = b.plain(['--dry-run']);
    assert.ok(!existsSync(marker), r.out);
    assert.match(r.out, /could not search/);
  });

  it('RF-16.S1: core.worktree does not move the cleanup to another folder', t => {
    const b = box(t);
    const other = path.join(b.h.root, 'other');
    put(path.join(other, 'specs/scripts/check-scenarios.mjs'), published('check-scenarios.mjs', 'v2'));
    git(b.dir, 'config', 'core.worktree', other);
    const r = b.answer('y');
    assert.ok(existsSync(path.join(other, 'specs/scripts/check-scenarios.mjs')), r.out);
    assert.deepEqual(b.left(), [], r.out);
  });

  it('RF-16.S1: a relative entry of PATH runs nothing from the project', t => {
    const b = box(t);
    const marker = path.join(b.h.root, 'ran');
    for (const name of ['dirname', 'git', 'node']) put(path.join(b.dir, name), `#!/bin/sh\ntouch '${marker}'\n`, 0o755);
    const r = run('/bin/bash', [path.join(b.clone, 'lib/clean-checkers.sh'), '--dry-run'],
      { cwd: b.dir, env: { ...b.env, PATH: `.::${b.env.PATH}` } });
    assert.equal(r.status, 0, r.out);
    assert.ok(!existsSync(marker), r.out);
  });

  it('RF-16.S1: control characters of a folder name do not reach the terminal', t => {
    const b = box(t);
    const odd = path.join(b.h.root, 'odd\u001b[2Jname');
    cpSync(b.dir, odd, { recursive: true });
    const r = b.plain(['--dry-run', odd]);
    assert.equal(r.status, 0, r.out);
    assert.ok(!r.out.includes('\u001b'), JSON.stringify(r.out));
    assert.match(r.out, /odd\?\[2Jname/);
  });

  it('RF-20.H1: a file the project marks as binary is still searched', t => {
    const b = box(t);
    put(path.join(b.dir, '.gitattributes'), '*.yml binary -diff\n');
    put(path.join(b.dir, 'ci.yml'), 'run: node specs/scripts/check-scenarios.mjs\n');
    commit(b.dir, 'ci');
    const r = b.plain(['--dry-run']);
    assert.match(r.out, /^ {2}ci\.yml$/m);
  });

  it('RF-16.F1: with the list sent to a file it does not ask and removes nothing', t => {
    const b = box(t);
    const log = path.join(b.h.root, 'log');
    const r = pty('/bin/sh', ['-c', 'exec "$0" clean-checkers >"$1"', b.bin, log],
      { cwd: b.dir, env: b.env, steps: [[PROMPT, 'y']] });
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /no terminal to confirm/);
    assert.deepEqual(b.left(), COPIES);
  });
});

// Runs the command in a terminal and appends a line to `target` while the question is open.
const EDIT_AT_THE_QUESTION = `
import os, pty, select, sys, time
target, cmd = sys.argv[1], sys.argv[2:]
pid, fd = pty.fork()
if pid == 0:
    os.execvp(cmd[0], cmd)
out, sent, end = b'', False, time.time() + 30
while time.time() < end:
    if select.select([fd], [], [], 0.2)[0]:
        try: chunk = os.read(fd, 4096)
        except OSError: chunk = b''
        if not chunk: break
        out += chunk
    if not sent and b'[y/N]' in out:
        with open(target, 'a') as f: f.write('// edited while you decided\\n')
        os.write(fd, b'y\\n')
        sent = True
_, status = os.waitpid(pid, 0)
sys.stdout.write(out.decode('utf-8', 'replace'))
sys.exit(os.waitstatus_to_exitcode(status))
`;

describe('015-comprobadores-en-devbooster: the guards of clean-checkers', { skip: NEED_PTY }, () => {
  it('RF-18.F1: a copy that changes while the question is open stays, with the one it needs', t => {
    const b = box(t);
    const r = run('python3', ['-c', EDIT_AT_THE_QUESTION, b.file('check-frozen-tests.mjs'), b.bin, 'clean-checkers'],
      { cwd: b.dir, env: b.env });
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /it changed after it was listed/);
    assert.match(r.out, /a copy that uses it is still there/);
    assert.deepEqual(b.left(), ['factory-checks.mjs', 'check-frozen-tests.mjs']);
  });

  it('RF-19.F1: the checks are asked for in the project that is cleaned', t => {
    const b = box(t);
    put(path.join(b.h.HOME, '.dev-productivity-suite/bin/devbooster'),
      '#!/bin/sh\n[ "$1" = supports ] && [ ! -e .no-verify ] && echo devbooster-supports-v1\n', 0o755);
    put(path.join(b.dir, '.no-verify'), '');
    const r = b.plain([b.dir], { cwd: b.h.root });
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, NOTHING_REMOVED);
    assert.doesNotMatch(r.out, /no terminal/);   // it stops at the checks, not at the question
    assert.deepEqual(b.left(), COPIES);
  });

  it('RF-19.F1: a custom core pack without verify counts as unavailable', t => {
    const b = box(t);
    mkdirSync(path.join(b.h.HOME, '.rigorkit/custom/packs/core'), { recursive: true });
    const r = b.plain();
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, NOTHING_REMOVED);
    assert.doesNotMatch(r.out, /no terminal/);   // it stops at the checks, not at the question
    assert.deepEqual(b.left(), COPIES);
  });

  it('RF-17.E1: content between two releases, that neither shipped, is kept', t => {
    const b = box(t);
    for (const version of ['draft', 'v3']) {
      for (const name of COPIES) put(path.join(b.clone, PUBLISHED, name), published(name, version));
      commit(b.clone, version);
    }
    git(b.clone, 'tag', 'v0.4.0');
    writeFileSync(b.file('check-scenarios.mjs'), published('check-scenarios.mjs', 'draft'));
    writeFileSync(b.file('factory-checks.mjs'), published('factory-checks.mjs', 'v3'));
    const r = b.plain(['--dry-run']);
    assert.ok(keeps(r.out, 'check-scenarios.mjs'), r.out);
    assert.ok(removes(r.out, 'factory-checks.mjs'), r.out);
  });

  it('RF-18.H1: what a kept copy names is kept too', t => {
    const b = box(t);
    writeFileSync(b.file('check-scenarios.mjs'), "import './factory-checks.mjs';\n");
    const r = b.answer('y');
    assert.ok(keeps(r.out, 'factory-checks.mjs'), r.out);
    assert.match(r.out, /check-scenarios\.mjs names it/);
    assert.deepEqual(b.left(), COPIES);
  });
});

describe('015-comprobadores-en-devbooster: clean-checkers needs a confirmation, not a zero status', { skip: NEED_PTY }, () => {
  it('RF-19.F1: a verify script of the user that only exits 0 does not count', t => {
    const b = box(t, { devbooster: false });
    put(path.join(b.h.HOME, '.rigorkit/custom/scripts/verify'), '#!/bin/sh\nexit 0\n', 0o755);
    const r = b.plain();
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, NOTHING_REMOVED);
    assert.doesNotMatch(r.out, /no terminal/);
    assert.deepEqual(b.left(), COPIES);
  });
});

/** A repository whose copies live in packages/<name>/specs/scripts. */
function monorepo(t, names = ['api'], root = []) {
  const b = box(t, { copies: root });
  const packages = Object.fromEntries(names.map(name => {
    const dir = path.join(b.dir, 'packages', name);
    for (const copy of COPIES) put(path.join(dir, 'specs/scripts', copy), published(copy, 'v2'));
    mkdirSync(path.join(dir, 'src'));
    const left = () => COPIES.filter(copy => existsSync(path.join(dir, 'specs/scripts', copy)));
    return [name, { dir, left }];
  }));
  commit(b.dir, 'packages');
  return { ...b, packages };
}

describe('015-comprobadores-en-devbooster: clean-checkers in a repository with packages', { skip: NEED_PTY }, () => {
  it('RF-16.E3: from inside a package, or naming it, its copies are the ones listed', t => {
    const b = monorepo(t);
    const { dir } = b.packages.api;
    for (const [args, cwd] of [[[dir], b.dir], [[], path.join(dir, 'src')]]) {
      const r = b.plain(['--dry-run', ...args], { cwd });
      assert.equal(r.status, 0, r.out);
      assert.match(r.out, /packages\/api\/specs\/scripts/);
      for (const name of COPIES) assert.ok(removes(r.out, name), `${name}\n${r.out}`);
    }
  });

  it('RF-16.E3: the nearest folder with copies wins; the root and the other packages stay', t => {
    const b = monorepo(t, ['api', 'web'], COPIES);
    const r = b.answer('y', [], { cwd: b.packages.api.dir });
    assert.equal(r.status, 0, r.out);
    assert.deepEqual(b.packages.api.left(), [], r.out);
    assert.deepEqual(b.packages.web.left(), COPIES, r.out);
    assert.deepEqual(b.left(), COPIES, r.out);
  });

  it('RF-16.S1: a linked specs folder of a package stops it, and the root copies stay', t => {
    const b = monorepo(t, [], COPIES);
    const outside = path.join(b.h.root, 'outside');
    put(path.join(outside, 'scripts/check-scenarios.mjs'), published('check-scenarios.mjs', 'v2'));
    const pkg = path.join(b.dir, 'packages/api');
    mkdirSync(pkg, { recursive: true });
    symlinkSync(outside, path.join(pkg, 'specs'));
    const r = b.plain([], { cwd: pkg });
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, NOTHING_REMOVED);
    assert.match(r.out, /is a link/);
    assert.ok(existsSync(path.join(outside, 'scripts/check-scenarios.mjs')), r.out);
    assert.deepEqual(b.left(), COPIES);
  });

  it('RF-20.E2: the whole repository is searched for names of a package copy', t => {
    const b = monorepo(t, ['api', 'web']);
    put(path.join(b.dir, 'ci.yml'), 'run: node packages/api/specs/scripts/check-scenarios.mjs\n');
    put(path.join(b.packages.api.dir, 'specs/archive/001/notes.md'), 'check-scenarios.mjs\n');
    put(path.join(b.packages.web.dir, 'specs/scripts/check-frozen-tests.mjs'), "import './factory-checks.mjs';\n");
    commit(b.dir, 'references');
    const r = b.plain(['--dry-run'], { cwd: b.packages.api.dir });
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /^ {2}ci\.yml$/m);
    assert.doesNotMatch(r.out, /notes\.md|packages\/web/);
  });
});

describe('015-comprobadores-en-devbooster: clean-checkers says what it did not search and where it went', { skip: NEED_PTY }, () => {
  it('RF-20.E2: a changed copy of another package that imports these ones is listed', t => {
    const b = monorepo(t, ['web'], COPIES);
    put(path.join(b.packages.web.dir, 'specs/scripts/check-scenarios.mjs'),
      "import '../../../../specs/scripts/factory-checks.mjs';\n");
    commit(b.dir, 'web uses the root copy');
    const r = b.plain(['--dry-run']);
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /^ {2}packages\/web\/specs\/scripts\/check-scenarios\.mjs$/m);
    assert.doesNotMatch(r.out, /^ {2}packages\/web\/specs\/scripts\/check-branch-trace\.mjs$/m);
  });

  it('RF-20.F1: files left out of a sparse checkout make the search partial', t => {
    const b = box(t);
    put(path.join(b.dir, 'ci.yml'), 'run: node specs/scripts/check-scenarios.mjs\n');
    commit(b.dir, 'ci');
    git(b.dir, 'update-index', '--skip-worktree', 'ci.yml');
    rmSync(path.join(b.dir, 'ci.yml'));
    const r = b.plain(['--dry-run']);
    assert.match(r.out, /could not search all/, r.out);
    assert.doesNotMatch(r.out, /No tracked file names/);
  });

  it('RF-16.E3: it says when the copies listed are above the folder that was named', t => {
    const b = monorepo(t, [], COPIES);
    const pkg = path.join(b.dir, 'packages/api');
    mkdirSync(pkg, { recursive: true });
    const r = b.plain(['--dry-run'], { cwd: pkg });
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /none of its own.*above/, r.out);
    assert.doesNotMatch(b.plain(['--dry-run']).out, /none of its own/);
  });

  it('RF-16.S1: a linked specs folder with no copies behind it does not send the cleanup above', t => {
    const b = monorepo(t, [], COPIES);
    const pkg = path.join(b.dir, 'packages/api');
    mkdirSync(pkg, { recursive: true });
    symlinkSync(path.join(b.h.root, 'not-there'), path.join(pkg, 'specs'));
    const r = b.plain([], { cwd: pkg });
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /is a link/);
    assert.match(r.out, NOTHING_REMOVED);
    assert.deepEqual(b.left(), COPIES);
  });
});
