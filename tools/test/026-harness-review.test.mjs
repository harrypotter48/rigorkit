// 026-codex-opencode-harness AMEND-026-B — tests for the defects the independent review found in B1.
// RF-IDs refer to specs/changes/026-codex-opencode-harness/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { run } from './update-fixture.mjs';
import { repo } from './rigorkit-fixture.mjs';

const TOOL = path.join(repo, 'lib/harness-settings.mjs');
const NODE_DIR = path.dirname(process.execPath);
function temp(t) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'rigorkit-026r-')));
  t.after(() => { try { execFileSync('chmod', ['-R', 'u+rwX', dir]); } catch { /* already gone */ } rmSync(dir, { recursive: true, force: true }); });
  return dir;
}
function fakeOpencode(t) {
  const bin = path.join(temp(t), 'bin');
  mkdirSync(bin);
  writeFileSync(path.join(bin, 'opencode'), "#!/bin/sh\nif [ \"$1\" = --version ]; then echo 'opencode v2.4.2'; exit 0; fi\nexit 1\n");
  chmodSync(path.join(bin, 'opencode'), 0o755);
  return bin;
}
const tool = (args, bin) => run('node', [TOOL, ...args], { env: { PATH: `${bin ? bin + ':' : ''}${NODE_DIR}:/usr/bin:/bin`, HOME: '/nonexistent' } });
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

test('026: RF-8.F2 a write failure on one agent leaves the files of the other agents unwritten', (t) => {
  const project = temp(t);
  mkdirSync(path.join(project, '.claude'));
  writeFileSync(path.join(project, 'opencode.json'), '{}\n');
  chmodSync(project, 0o555);   // opencode.json cannot be replaced here, .claude/ still can
  const r = tool(['apply', '--project', project, '--agents', 'claude,opencode'], fakeOpencode(t));
  chmodSync(project, 0o755);
  if (process.getuid?.() === 0) return;   // root ignores the mode bits: the failure cannot be provoked
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /^error: /m);
  assert.equal(existsSync(path.join(project, '.claude/settings.json')), false);
  assert.equal(readFileSync(path.join(project, 'opencode.json'), 'utf8'), '{}\n');
});

test('026: RF-7.S2 a user hook that only chains our command text is neither replaced nor removed', (t) => {
  const project = temp(t);
  const mine = { hooks: [{ type: 'command', command: 'x rigorkit script harness-hook stop && my-own-thing' }] };
  mkdirSync(path.join(project, '.codex'));
  writeFileSync(path.join(project, '.codex/hooks.json'), JSON.stringify({ hooks: { Stop: [mine] } }));
  assert.equal(tool(['apply', '--project', project, '--agents', 'codex']).status, 0);
  assert.deepEqual(readJson(path.join(project, '.codex/hooks.json')).hooks.Stop[0], mine);
  assert.equal(tool(['remove', '--project', project, '--agents', 'codex']).status, 0);
  assert.deepEqual(readJson(path.join(project, '.codex/hooks.json')).hooks, { Stop: [mine] });
});
