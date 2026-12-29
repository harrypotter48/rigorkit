// BP-105 — commands the hooks let through: suffixed package scripts, `next build`, `playwright test`, pnpm recursive
// runs, and test or build commands dictated to the owner in the final answer.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { repo } from './rigorkit-fixture.mjs';

const HOOK = path.join(repo, 'packs/core/scripts/harness-hook');
const run = (mode, input, env = {}) => spawnSync('node', [HOOK, mode], {
  input: JSON.stringify(input), encoding: 'utf8', env: { PATH: `${path.dirname(process.execPath)}:/usr/bin:/bin`, HOME: '/nonexistent', ...env },
});
const pre = (command) => run('pretool', { session_id: 's1', cwd: '/nonexistent', tool_name: 'Bash', tool_input: { command } }).status;

function stop(t, message) {
  const dir = mkdtempSync(path.join(tmpdir(), 'rigorkit-037-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const r = run('stop', { session_id: 's1', cwd: dir, hook_event_name: 'Stop', last_assistant_message: message }, { TMPDIR: dir });
  assert.equal(r.status, 0);
  return r.stdout ? JSON.parse(r.stdout) : {};
}
const fence = (command, lang = 'bash') => `Run this:\n\n\`\`\`${lang}\n${command}\n\`\`\`\n`;

test('037: suffixed package scripts are refused like their base name', () => {
  for (const c of ['yarn test:backend -- --testPathPattern "x.066" 2>&1 | grep -A4 "+ Array \\[" | head -12',
    'npm run test:unit', 'pnpm build:web', 'yarn lint:fix', 'bun run typecheck:api', 'yarn workspace api test:int']) assert.equal(pre(c), 2, c);
});

test('037: next build, playwright test, tsx --test and recursive pnpm runs are refused', () => {
  for (const c of ['npx next build', 'yarn next build', 'npx playwright test', 'playwright test', 'pnpm exec playwright test',
    'npx tsx --test a.ts', 'pnpm -r test', 'pnpm -r --filter web build', 'pnpm -w lint']) assert.equal(pre(c), 2, c);
});

test('037: scripts that are not test or build stay allowed', () => {
  for (const c of ['yarn dev', 'yarn testdata', 'npm run start:test', 'npx tsx scripts/seed.ts', 'npx playwright install', 'npx next dev',
    'find . -name "*.ts"', 'npm -w api run dev']) assert.equal(pre(c), 0, c);
});

test('037: a test or build command dictated in the final answer blocks the turn', (t) => {
  for (const message of [fence('yarn test:backend -- --testPathPattern "x" | head'), fence('cd app && npx tsc --noEmit', 'sh'), fence('npm test', '')]) {
    const out = stop(t, message);
    assert.equal(out.decision, 'block', message);
    assert.match(out.reason, /run it yourself/);
  }
});

test('037: owner-only commands, rigorkit tools, e2e and other blocks are not flagged', (t) => {
  for (const message of [fence('git push'), fence('rigorkit script test-summary yarn test'), fence('devbooster run test'),
    fence('npx playwright test'), fence('yarn test:e2e'), fence('npm test', 'text'), 'I ran `npm test` and it passed.', fence('yarn dev')]) {
    assert.notEqual(stop(t, message).decision, 'block', message);
  }
});
