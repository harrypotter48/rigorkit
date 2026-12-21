// 035-rules-check-run-only — a tracked .devbooster/config.yaml with only `run:` is not a rules file (RF-1, RF-2).
// RF-IDs refer to specs/changes/035-rules-check-run-only/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SCRIPT = path.join(repo, 'packs/core/scripts/rules-check');
const NODE = path.dirname(process.execPath);

function temp(t) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'rigorkit-035-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const git = (cwd, args) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args], {
  cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
}).trim();

// configs: { 'relative/path': 'yaml text' }; engine: false leaves DevBooster out. The fake engine leaves a marker when `check` runs.
function box(t, configs, { engine = true } = {}) {
  const dir = temp(t); const home = temp(t);
  git(dir, ['init', '-q']);
  writeFileSync(path.join(dir, 'a.txt'), 'x\n');
  for (const [file, text] of Object.entries(configs)) {
    mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    writeFileSync(path.join(dir, file), text);
  }
  git(dir, ['add', '-A']);
  const marker = path.join(home, 'called');
  if (engine) {
    const bin = path.join(home, '.dev-productivity-suite/bin'); mkdirSync(bin, { recursive: true });
    writeFileSync(path.join(bin, 'devbooster'), `#!/bin/sh\nif [ "$1" = supports ]; then echo devbooster-supports-v1; exit 0; fi\necho called > '${marker}'\necho '{"schema":1,"findings":[],"summary":{"blockers":0}}'\nexit 0\n`);
    chmodSync(path.join(bin, 'devbooster'), 0o755);
  }
  const env = { PATH: `${NODE}:/usr/bin:/bin`, HOME: home };
  const run = (cwd = dir) => { const r = spawnSync('bash', [SCRIPT], { cwd, encoding: 'utf8', env }); return { status: r.status, err: r.stderr ?? '', out: r.stdout ?? '' }; };
  return { dir, marker, run };
}
const RUN = 'schema: 1\nrun:\n  test: [echo, test]\n';
const NO_RULES = /rules-check: project has no mechanical rules/;

test('035: RF-1.H1 a run-only config means no mechanical rules and the engine is not called', (t) => {
  const b = box(t, { '.devbooster/config.yaml': RUN });
  const r = b.run();
  assert.equal(r.status, 2);
  assert.match(r.err, NO_RULES);
  assert.equal(existsSync(b.marker), false);
});

test('035: RF-1.E1 `rules:` in a comment or indented does not count as rules', (t) => {
  const b = box(t, { '.devbooster/config.yaml': `${RUN}# rules: later\n# rules:\nother:\n  rules: [x]\n` });
  assert.match(b.run().err, NO_RULES);
  assert.equal(existsSync(b.marker), false);
});

test('035: RF-1.F1 a run-only config gives the same notice when the engine is missing', (t) => {
  const r = box(t, { '.devbooster/config.yaml': RUN }, { engine: false }).run();
  assert.equal(r.status, 2);
  assert.match(r.err, NO_RULES);
});

test('035: RF-1.S1 from a subfolder the answer is project-wide and nothing is written', (t) => {
  const b = box(t, { 'pkg/.devbooster/config.yaml': RUN });
  mkdirSync(path.join(b.dir, 'pkg/src'), { recursive: true });
  const before = readdirSync(b.dir).sort().join();
  assert.match(b.run(path.join(b.dir, 'pkg/src')).err, NO_RULES);
  assert.equal(readdirSync(b.dir).sort().join(), before);
});

test('035: RF-2.H1 a config with run and rules runs the engine', (t) => {
  const b = box(t, { '.devbooster/config.yaml': `${RUN}rules:\n  - id: x\n` });
  b.run();
  assert.equal(existsSync(b.marker), true);
});

test('035: RF-2.E1 a config with only schema keeps running the engine', (t) => {
  const b = box(t, { '.devbooster/config.yaml': 'schema: 1\n' });
  b.run();
  assert.equal(existsSync(b.marker), true);
});

test('035: RF-2.F1 one config with rules among run-only configs runs the engine', (t) => {
  const b = box(t, { '.devbooster/config.yaml': RUN, 'pkg/.devbooster/config.yaml': 'schema: 1\nrules:\n  - id: x\n' });
  b.run();
  assert.equal(existsSync(b.marker), true);
});

test('035: RF-2.S1 `rules:` inside a quoted value is not a rules key', (t) => {
  const b = box(t, { '.devbooster/config.yaml': 'schema: 1\nrun:\n  test: [echo, "rules:"]\n' });
  assert.match(b.run().err, NO_RULES);
  assert.equal(existsSync(b.marker), false);
});
