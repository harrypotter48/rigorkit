// 023-atomic-rules-write — instruction files are replaced by rename, the original backup is never replaced,
// partial runs are recorded and update writes only real instruction files.
// Real clone at a release tag, temporary HOME. RF-IDs: specs/changes/023-*/spec.md.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { appendFileSync, chmodSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isRoot, which } from './rigorkit-fixture.mjs';
import { home, run, put, repo, testRemote, cloneAt, writeState, now, envFor, pty, NEED_PTY, RECORD } from './update-fixture.mjs';

const SKIP = NEED_PTY || (isRoot() && 'D4: running as root ignores permission bits');
const read = p => readFileSync(p, 'utf8');
const mode = p => (statSync(p).mode & 0o777).toString(8);
const inode = p => statSync(p).ino;

function setup(t) {
  const h = home(t);
  const r = testRemote(t, h.root);
  r.release('0.3.0');
  const clone = cloneAt(h.HOME, r.bare, 'v0.3.0');
  const env = envFor(h);
  const file = path.join(h.HOME, '.claude/CLAUDE.md');
  const s = { h, r, clone, env, file, bak: `${file}.rigorkit.bak`, last: `${file}.rigorkit.bak.last` };
  s.install = (args = ['--agent', 'claude'], extraEnv = {}) =>
    run('bash', [path.join(clone, 'install.sh'), '--global', '--pack', 'core', '--rules-only', ...args], { env: { ...env, ...extraEnv }, cwd: h.HOME });
  s.changeRules = (text = 'Changed rule.') => appendFileSync(path.join(clone, 'packs/core/rules.md'), `\n${text}\n`);
  return s;
}
const ok = o => assert.equal(o.status, 0, o.out);
const releaseRules = s => s.r.release('0.4.0', dir => appendFileSync(path.join(dir, 'packs/core/rules.md'), '\nNew release rule.\n'),
  { changelog: '## 0.4.0\nGlobal rules: changed\nNew packs: none\n\nTest release 0.4.0.\n' });
const update = (s, file) => {
  writeState(s.h.HOME, { checked: now(), newest: '' });
  return pty(path.join(s.clone, 'bin/rigorkit'), ['update'], { env: s.env, steps: [[`Rewrite the rigorkit block in ${file}? [y/N]`, 'y']], eof: true, timeout: 90 });
};

describe('023-atomic-rules-write', () => {
  test('RF-1.H1: the instruction file is replaced by rename and keeps its mode', t => {
    const s = setup(t);
    put(s.file, 'user text\n', 0o640);
    const before = inode(s.file);
    ok(s.install());
    assert.ok(read(s.file).startsWith('user text\n'));
    assert.notEqual(inode(s.file), before, 'the file was renamed over, not truncated');
    assert.equal(mode(s.file), '640');
  });

  test('RF-1.E1: a symbolic link is kept and its target replaced by rename', t => {
    const s = setup(t);
    const target = put(path.join(s.h.HOME, 'dotfiles/CLAUDE.md'), 'user text\n', 0o644);
    mkdirSync(path.dirname(s.file), { recursive: true });
    symlinkSync(target, s.file);
    const before = inode(target);
    ok(s.install());
    assert.ok(lstatSync(s.file).isSymbolicLink());
    assert.match(read(target), /rigorkit:core:start/);
    assert.notEqual(inode(target), before);
  });

  test('RF-1.S1: update uses no guessable temporary name', () => {
    const writer = read(path.join(repo, 'lib/update.sh')).match(/^replace_file\(\) \{[\s\S]*?^\}/m)[0];   // the instruction file writer
    assert.match(writer, /mktemp/);
    assert.ok(!writer.includes('$$'));
  });

  test('RF-2.F1: when the rename fails the file is unchanged, no temporary is left and the run fails', t => {
    const s = setup(t);
    put(s.file, 'user text\n');
    const bin = path.join(s.h.root, 'stub');
    put(path.join(bin, 'mv'), `#!/bin/sh\nfor last; do :; done\n[ "$last" = '${s.file}' ] && exit 1\nexec '${which('mv')}' "$@"\n`, 0o755);
    const o = s.install(undefined, { PATH: `${bin}:${process.env.PATH}` });
    assert.notEqual(o.status, 0, o.out);
    assert.equal(read(s.file), 'user text\n');
    const extra = readdirSync(path.dirname(s.file)).filter(f => !['CLAUDE.md', 'CLAUDE.md.rigorkit.bak'].includes(f));
    assert.deepEqual(extra, []);
  });

  test('RF-3.H1: the first change saves the original', t => {
    const s = setup(t);
    put(s.file, 'original\n');
    ok(s.install());
    assert.equal(read(s.bak), 'original\n');
  });

  test('RF-4.H1: a second change keeps the original and saves the previous content as .last', t => {
    const s = setup(t);
    put(s.file, 'original\n');
    ok(s.install());
    const previous = read(s.file);
    s.changeRules();
    ok(s.install());
    assert.equal(read(s.bak), 'original\n');
    assert.equal(read(s.last), previous);
  });

  test('RF-4.E1: a re-run over an emptied file keeps the original backup', t => {
    const s = setup(t);
    put(s.file, '');
    put(s.bak, 'original\n');
    ok(s.install());
    assert.equal(read(s.bak), 'original\n');
  });

  test('RF-4.S1: both backups of a 600 file are 600', t => {
    const s = setup(t);
    put(s.file, 'secret\n', 0o600);
    ok(s.install());
    s.changeRules();
    ok(s.install());
    chmodSync(s.file, 0o600);
    assert.equal(mode(s.bak), '600');
    assert.ok(existsSync(s.last), '.last was written');
    assert.equal(mode(s.last), '600');
  });

  test('RF-4.E2: a .bak that is a symbolic link is left alone', t => {
    const s = setup(t);
    put(s.file, 'current\n');
    const kept = put(path.join(s.h.HOME, 'store/original.md'), 'original\n');
    symlinkSync(kept, s.bak);
    ok(s.install());
    assert.ok(lstatSync(s.bak).isSymbolicLink(), 'the link was not replaced');
    assert.equal(read(kept), 'original\n');
    assert.ok(existsSync(s.last), 'the previous content went to .last');
    assert.equal(read(s.last), 'current\n');
  });

  test('RF-5.H1: update and rules removal keep the original backup', { skip: SKIP }, t => {
    const s = setup(t);
    put(s.file, 'original\n');
    ok(s.install());
    const installed = read(s.file);
    releaseRules(s);
    update(s, s.file);
    assert.match(read(s.file), /New release rule\./);
    assert.equal(read(s.bak), 'original\n');
    assert.equal(read(s.last), installed);
    const updated = read(s.file);
    ok(run('bash', [path.join(s.clone, 'install.sh'), '--uninstall-rules', '--agent', 'claude'], { env: s.env, cwd: s.h.HOME }));
    assert.equal(read(s.bak), 'original\n');
    assert.equal(read(s.last), updated);
  });

  test('RF-6.F1: a run that dies on the second file records the first one', t => {
    const s = setup(t);
    mkdirSync(path.join(s.h.HOME, '.codex/AGENTS.md'), { recursive: true });
    const o = s.install(['--agent', 'claude,codex']);
    assert.notEqual(o.status, 0, o.out);
    assert.ok(existsSync(RECORD(s.h.HOME)), 'the record was written');
    assert.match(read(RECORD(s.h.HOME)), /^rules\tcore\tclaude\t/m);
  });

  test('RF-6.E1: a failed second pack is not recorded, the finished first pack is', t => {
    const s = setup(t);
    put(path.join(s.clone, 'custom/packs/zed/rules.md'), 'Zed rule.\n');
    put(path.join(s.clone, 'custom/packs/zed/skills/zed-a/SKILL.md'), '---\nname: zed-a\ndescription: x\n---\n');
    put(s.file, '<!-- rigorkit:zed:start -->\n');   // start without end: the second pack dies after copying its skill
    const o = run('bash', [path.join(s.clone, 'install.sh'), '--global', '--pack', 'core,zed', '--agent', 'claude'], { env: s.env, cwd: s.h.HOME });
    assert.notEqual(o.status, 0, o.out);
    assert.ok(existsSync(RECORD(s.h.HOME)), 'the record was written');
    const record = read(RECORD(s.h.HOME));
    assert.match(record, /^pair\tcore\tclaude$/m);
    assert.match(record, /^rules\tcore\tclaude\t/m);
    assert.doesNotMatch(record, /\tzed\t/);
  });

  test('RF-6.E2: a failed project install does not move the recorded version', t => {
    const s = setup(t);
    const project = path.join(s.h.HOME, 'project');
    mkdirSync(project);
    const install = packs => run('bash', [path.join(s.clone, 'install.sh'), '--project', project, '--pack', packs, '--agent', 'claude', '--force'], { env: s.env, cwd: s.h.HOME });
    ok(install('core'));
    const dir = path.join(path.dirname(RECORD(s.h.HOME)), 'projects');
    const record = () => read(path.join(dir, readdirSync(dir)[0]));
    assert.match(record(), /^version\t0\.3\.0$/m);
    writeFileSync(path.join(s.clone, 'VERSION'), '0.4.0\n');
    const o = install('core,zzz');
    assert.notEqual(o.status, 0, o.out);
    assert.match(record(), /^version\t0\.3\.0$/m);
  });

  test('RF-7.S1: update does not write a recorded file that is not the agent instruction file', { skip: SKIP }, t => {
    const s = setup(t);
    ok(s.install());
    const other = put(path.join(s.h.HOME, 'other.md'), read(s.file));
    const record = RECORD(s.h.HOME);
    writeFileSync(record, read(record).replace(s.file, other));
    const before = read(other);
    releaseRules(s);
    const o = update(s, other);
    assert.equal(read(other), before);
    assert.match(o.out, /is not the claude instructions file/);
  });

  test('RF-7.S1: update creates nothing behind a broken link', { skip: SKIP }, t => {
    const s = setup(t);
    ok(s.install());
    const target = path.join(s.h.HOME, 'gone/CLAUDE.md');
    run('rm', [s.file]);
    symlinkSync(target, s.file);
    releaseRules(s);
    update(s, s.file);
    assert.throws(() => statSync(path.dirname(target)), 'the missing folder was not created');
  });
});
