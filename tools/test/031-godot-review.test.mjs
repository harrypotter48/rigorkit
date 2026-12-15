// 031-game-lane B3 — findings of the independent review (D1, D2, I1..I10). Added after the freeze of 031-godot.test.mjs.
// The smoke script runs against a configurable fake `godot`; the real engine was exercised by hand on 4.8 (see tasks.md).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { repo } from './update-fixture.mjs';

const read = rel => (existsSync(path.join(repo, rel)) ? readFileSync(path.join(repo, rel), 'utf8') : '');
const GD = 'packs/godot/skills/godot-gdscript';
const HT = 'packs/godot/skills/godot-gdscript-headless-testing';
const SMOKE = path.join(repo, HT, 'assets/run_smoke.sh');

function fixture(t) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'rk-godot-r-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const project = path.join(root, 'game'); mkdirSync(path.join(project, 'tests'), { recursive: true });
  writeFileSync(path.join(project, 'project.godot'), 'config_version=5\n[application]\nconfig/features=PackedStringArray("4.3")\n');
  writeFileSync(path.join(project, 'tests/test_runner.gd'), 'extends SceneTree\n');
  const bin = path.join(root, 'bin'); mkdirSync(bin);
  const fake = path.join(bin, 'godot');
  writeFileSync(fake, `#!/bin/sh
case "$1" in --version) printf '%s\\n' "$FAKE_VERSION"; exit 0;; esac
case " $* " in
  *" --import "*) echo $$ > "$FAKE_PIDS/import"; [ -n "$FAKE_IMPORT_HANG" ] && exec sleep 30; printf '%s' "$FAKE_IMPORT_OUT"; exit 0;;
esac
echo $$ > "$FAKE_PIDS/run"
[ -n "$FAKE_RUN_HANG" ] && exec sleep 30
printf '%s' "$FAKE_RUN_OUT"; exit "\${FAKE_RUN_RC:-0}"
`);
  chmodSync(fake, 0o755);
  const pids = path.join(root, 'pids'); mkdirSync(pids);
  const tmpdir = path.join(root, 'tmp'); mkdirSync(tmpdir);
  const env = extra => ({ ...process.env, GODOT_BIN: fake, FAKE_PIDS: pids, FAKE_VERSION: '4.8.stable.official.abc', GODOT_SMOKE_TIMEOUT: '20', TMPDIR: tmpdir, FAKE_RUN_OUT: 'PASS a\nResults: 1 passed, 0 failed\n', ...extra });
  const smoke = (extra = {}, args = [project]) => spawnSync('sh', [SMOKE, ...args], { encoding: 'utf8', env: env(extra) });
  const alive = name => { try { process.kill(Number(readFileSync(path.join(pids, name), 'utf8').trim()), 0); return true; } catch { return false; } };
  return { root, project, pids, tmpdir, env, smoke, alive };
}
const out = r => `${r.stdout}${r.stderr}`;

test('031 review B3 D1: an engine error that appears only in the import log fails the run', t => {
  const f = fixture(t); const r = f.smoke({ FAKE_IMPORT_OUT: 'ERROR: import broke\n' });
  assert.equal(r.status, 1, out(r)); assert.match(out(r), /engine errors in the log/); assert.match(out(r), /ERROR: import broke/);
});
test('031 review B3 D2: zero passing checks, a non-zero exit with a clean log, and failures with exit 0 all fail', t => {
  const f = fixture(t);
  const a = f.smoke({ FAKE_RUN_OUT: 'Results: 0 passed, 0 failed\n' }); assert.equal(a.status, 1, out(a)); assert.match(out(a), /no passing check/);
  const b = f.smoke({ FAKE_RUN_OUT: 'PASS a\nResults: 1 passed, 0 failed\n', FAKE_RUN_RC: '3' }); assert.equal(b.status, 1, out(b)); assert.match(out(b), /exited with 3/);
  const c = f.smoke({ FAKE_RUN_OUT: 'PASS a\nFAIL b\nResults: 1 passed, 1 failed\n' }); assert.equal(c.status, 1, out(c)); assert.match(out(c), /1 passed, 1 failed/);
});
test('031 review B3 I7: USER ERROR, USER SCRIPT ERROR and SHADER ERROR lines fail the run', t => {
  const f = fixture(t);
  for (const line of ['USER ERROR: x', 'USER SCRIPT ERROR: x', 'SHADER ERROR: x', '  ERROR: indented']) {
    const r = f.smoke({ FAKE_RUN_OUT: `PASS a\n${line}\nResults: 1 passed, 0 failed\n` }); assert.equal(r.status, 1, `${line}: ${out(r)}`);
  }
});
test('031 review B3 I5: a hung import is stopped by the watchdog too', t => {
  const f = fixture(t); const r = f.smoke({ FAKE_IMPORT_HANG: '1', GODOT_SMOKE_TIMEOUT: '1' });
  assert.equal(r.status, 1, out(r)); assert.match(out(r), /import timed out/); assert.equal(f.alive('import'), false, 'import child is gone');
});
test('031 review B3 I11: after a timeout the engine child is gone, not orphaned', t => {
  const f = fixture(t); const r = f.smoke({ FAKE_RUN_HANG: '1', GODOT_SMOKE_TIMEOUT: '1' });
  assert.equal(r.status, 1, out(r)); assert.equal(f.alive('run'), false, 'runner child is gone');
});
test('031 review B3 I6: an interrupt stops the engine child and removes the temporary folder', async t => {
  const f = fixture(t);
  const child = spawn('sh', [SMOKE, f.project], { env: f.env({ FAKE_RUN_HANG: '1' }), stdio: 'ignore' });
  const closed = new Promise(resolve => child.on('close', (code, signal) => resolve({ code, signal })));
  for (let i = 0; i < 100 && !existsSync(path.join(f.pids, 'run')); i += 1) await new Promise(r => setTimeout(r, 100));
  assert.ok(existsSync(path.join(f.pids, 'run')), 'the runner started');
  child.kill('SIGTERM'); const res = await closed;
  assert.ok(res.code === 130 || res.signal === 'SIGTERM', JSON.stringify(res));
  await new Promise(r => setTimeout(r, 500));
  assert.equal(f.alive('run'), false, 'runner child is gone');
  assert.deepEqual(readdirSync(f.tmpdir).filter(n => n.startsWith('godot-smoke.')), [], 'temporary folder removed');
});
test('031 review B3 I8: an unreadable editor version is not reported as a mismatch', t => {
  const f = fixture(t); const r = f.smoke({ FAKE_VERSION: '' });
  assert.equal(r.status, 0, out(r)); assert.match(out(r), /version: project 4\.3, editor unknown/); assert.doesNotMatch(out(r), /mismatch/);
});
test('031 review B3 I8: a runner that is not a res:// path is pending, and a bad timeout is announced', t => {
  const f = fixture(t);
  const a = f.smoke({}, [f.project, 'tests/test_runner.gd']); assert.equal(a.status, 2, out(a)); assert.match(out(a), /res:\/\/ path/);
  const b = f.smoke({ GODOT_SMOKE_TIMEOUT: 'abc' }); assert.equal(b.status, 0, out(b)); assert.match(out(b), /not a positive number of seconds; using 120/);
});
test('031 review B3 I1/I2: the compile check exits 2 when it found no script and asks for is_abstract only when it exists', () => {
  const c = read(`${GD}/assets/check_scripts_compile.gd`);
  assert.match(c, /if total == 0:[\s\S]*quit\(2\)/); assert.match(c, /has_method\("is_abstract"\)/);
  assert.match(read(`${GD}/SKILL.md`), /exit 2 means no script was found/);
});
test('031 review B3 I3/I4/I10: the assert hang and the resource note are conditional, and tests extend RefCounted', () => {
  const s = read(`${HT}/SKILL.md`); const r = read(`${HT}/assets/test_runner.gd`);
  assert.match(s, /reported to hang on 4\.7 \(unverified here\)/); assert.match(s, /trust the exit code only for what the runner passes to `quit\(\)`/);
  assert.match(s, /The smoke script fails on any `ERROR:` line, so fix the leak/); assert.match(s, /Tests extend `RefCounted`/);
  assert.match(r, /on some versions a failed assert stops the runner/); assert.match(r, /extend RefCounted/);
});
test('031 review B3 I11: both Version notes label what was not reproduced', () => {
  for (const d of [GD, HT]) assert.match((read(`${d}/SKILL.md`).split('## Version notes')[1] ?? ''), /unverified/);
  assert.match(read(`${HT}/SKILL.md`), /The exit codes above are those of `run_smoke\.sh`, not of the engine/);
});
