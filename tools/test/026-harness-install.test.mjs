// 026-codex-opencode-harness B2 + B4 — the installer wiring, the notes and the documentation (RF-2, RF-3, RF-7..RF-10).
// Temp HOME and project directories and a fake `opencode` on PATH; never touches the real HOME or the network.
// RF-IDs refer to specs/changes/026-codex-opencode-harness/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { home, run, envFor, runtimeCopy } from './update-fixture.mjs';
import { repo } from './rigorkit-fixture.mjs';

const NODE_DIR = path.dirname(process.execPath);
const hooksPath = (project) => path.join(project, '.codex/hooks.json');
const ocPath = (project) => path.join(project, 'opencode.json');
const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const RULES = ['git push *', 'git merge *', 'git stash *'].map((resource) => ({ action: 'shell', resource, effect: 'deny' }));

function setup(t, version = 'opencode v2.4.2') {
  const h = home(t);
  const clone = runtimeCopy(path.join(h.HOME, '.rigorkit'));
  const project = path.join(h.root, 'project');
  mkdirSync(project, { recursive: true });
  const bin = path.join(h.root, 'fakebin');
  mkdirSync(bin);
  if (version !== null) {
    writeFileSync(path.join(bin, 'opencode'), `#!/bin/sh\nif [ "$1" = --version ]; then echo '${version}'; exit 0; fi\nexit 1\n`);
    chmodSync(path.join(bin, 'opencode'), 0o755);
  }
  const install = (args) => run('bash', [path.join(clone, 'install.sh'), ...args], { env: { ...envFor(h), PATH: `${bin}:${NODE_DIR}:${process.env.PATH}` }, cwd: h.HOME });
  return { h, clone, project, install };
}
const harness = (s, agents, extra = []) => s.install(['--harness', '--agent', agents, '--project', s.project, ...extra]);

test('026: RF-2.E1 the global scope is refused for Codex and OpenCode and nothing is written', (t) => {
  const s = setup(t);
  const r = s.install(['--harness', '--agent', 'codex,opencode', '--global']);
  assert.notEqual(r.status, 0);
  assert.match(r.out, /^error: .*(global|project)/m);
  assert.equal(existsSync(path.join(s.h.HOME, '.codex/hooks.json')), false);
  assert.equal(existsSync(path.join(s.h.HOME, '.config/opencode/opencode.json')), false);
});

test('026: RF-3.H1 a Codex install prints the trust note once', (t) => {
  const s = setup(t);
  const r = harness(s, 'codex');
  assert.equal(r.status, 0, r.out);
  assert.equal((r.out.match(/trusted project/g) ?? []).length, 1);
  assert.match(r.out, /\/hooks/);
  assert.equal(ownedStop(readJson(hooksPath(s.project))), true);
});
const ownedStop = (cfg) => (cfg.hooks?.Stop ?? []).some((g) => (g.hooks ?? []).some((h) => String(h.command).includes('rigorkit script harness-hook')));

test('026: RF-3.E1 with --dry-run the note is printed and nothing is written', (t) => {
  const s = setup(t);
  const r = harness(s, 'codex', ['--dry-run']);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /trusted project/);
  assert.match(r.out, /would/i);
  assert.equal(existsSync(path.join(s.project, '.codex')), false);
});

test('026: RF-3.F1 a [hooks] table in .codex/config.toml adds the "Codex will load both" line and the install still succeeds', (t) => {
  const s = setup(t);
  mkdirSync(path.join(s.project, '.codex'));
  writeFileSync(path.join(s.project, '.codex/config.toml'), '[hooks]\n');
  const r = harness(s, 'codex');
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /Codex will load both/);
  assert.equal(ownedStop(readJson(hooksPath(s.project))), true);
});

test('026: RF-7.H1 --uninstall-harness removes the Codex hooks and the OpenCode rules and keeps the rest', (t) => {
  const s = setup(t);
  writeFileSync(ocPath(s.project), JSON.stringify({ model: 'x' }));
  assert.equal(harness(s, 'codex,opencode').status, 0);
  const r = s.install(['--uninstall-harness', '--agent', 'codex,opencode', '--project', s.project]);
  assert.equal(r.status, 0, r.out);
  assert.deepEqual(readJson(ocPath(s.project)), { model: 'x' });
  assert.equal(ownedStop(readJson(hooksPath(s.project))), false);
});

test('026: RF-8.H1 the three agents are written by one install and each reports', (t) => {
  const s = setup(t);
  const r = harness(s, 'claude,codex,opencode');
  assert.equal(r.status, 0, r.out);
  assert.equal(ownedStop(readJson(path.join(s.project, '.claude/settings.json'))), true);
  assert.equal(ownedStop(readJson(hooksPath(s.project))), true);
  assert.deepEqual(readJson(ocPath(s.project)).permissions, RULES);
  assert.match(r.out, /Stop hook/);
});

test('026: RF-8.E1 Cursor gets one line and the other agents are done', (t) => {
  const s = setup(t);
  const r = harness(s, 'cursor,codex');
  assert.equal(r.status, 0, r.out);
  assert.equal((r.out.match(/cursor: no harness/g) ?? []).length, 1);
  assert.equal(ownedStop(readJson(hooksPath(s.project))), true);
});

test('026: RF-8.E2 Cursor alone is refused because no selected agent has a harness', (t) => {
  const s = setup(t);
  const r = harness(s, 'cursor');
  assert.notEqual(r.status, 0);
  assert.match(r.out, /^error: .*claude, codex or opencode/m);
});

test('026: RF-8.F1 a refused OpenCode config stops the whole install and nothing is written', (t) => {
  const s = setup(t);
  writeFileSync(ocPath(s.project), '{ nope');
  const r = s.install(['--pack', 'core', '--agent', 'claude,codex,opencode', '--project', s.project, '--harness']);
  assert.notEqual(r.status, 0);
  assert.match(r.out, /^error: .*valid JSON/m);
  assert.equal(existsSync(hooksPath(s.project)), false);
  assert.equal(existsSync(path.join(s.project, '.claude')), false);
});

test('026: RF-8.S1 an install without the option creates no harness file for any agent', (t) => {
  const s = setup(t);
  const r = s.install(['--pack', 'core', '--agent', 'claude,codex,opencode', '--project', s.project]);
  assert.equal(r.status, 0, r.out);
  assert.equal(existsSync(hooksPath(s.project)), false);
  assert.equal(existsSync(ocPath(s.project)), false);
  assert.equal(existsSync(path.join(s.project, '.claude/settings.json')), false);
});

test('026: RF-9.H1 an OpenCode install names what OpenCode does not enforce', (t) => {
  const s = setup(t);
  const r = harness(s, 'opencode');
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /not enforced/);
  for (const gap of [/end-of-turn/, /steering/, /--no-verify/]) assert.match(r.out, gap);
});

test('026: RF-9.E1 without OpenCode the gap line is not printed', (t) => {
  const s = setup(t);
  const r = harness(s, 'codex');
  assert.equal(r.status, 0, r.out);
  assert.doesNotMatch(r.out, /not enforced/);
});

test('026: RF-9.F1 a refused OpenCode install prints the refusal and not the gap line', (t) => {
  const s = setup(t, '1.9.3');
  const r = harness(s, 'opencode');
  assert.notEqual(r.status, 0);
  assert.match(r.out, /^error: .*1\.9\.3/m);
  assert.doesNotMatch(r.out, /not enforced/);
});

// ---- RF-10 documentation -----------------------------------------------------
const read = (rel) => readFileSync(path.join(repo, rel), 'utf8');

test('026: RF-10.H1 the help, the man page and the core README state the options by agent, the trust note and the gaps', () => {
  for (const [file, needles] of [
    ['help/install.txt', [/codex/i, /opencode/i, /trusted/i]],
    ['man/man1/rigorkit.1', [/\.codex\/hooks\.json/, /opencode/i]],
    ['packs/core/README.md', [/\.codex\/hooks\.json/, /opencode\.json/, /\/hooks/, /not enforce/i]],
  ]) {
    const text = read(file);
    for (const needle of needles) assert.match(text, needle, file);
  }
});

test('026: RF-10.E1 the man page and the help agree (generate-man --check)', () => {
  const r = run(process.execPath, [path.join(repo, 'tools/generate-man.mjs'), '--check', '--root', repo]);
  assert.equal(r.status, 0, r.out);
});

test('026: RF-10.F1 a core README that omits harness-hook fails the existing check', (t) => {
  const h = home(t);
  const root = runtimeCopy(path.join(h.root, 'rigorkit'));
  const file = path.join(root, 'packs/core/README.md');
  writeFileSync(file, readFileSync(file, 'utf8').split('\n').filter((l) => !l.includes('harness-hook')).join('\n'));
  const r = run(process.execPath, [path.join(repo, 'tools/generate-man.mjs'), '--check', '--root', root]);
  assert.notEqual(r.status, 0);
  assert.match(r.out, /harness-hook/);
});
