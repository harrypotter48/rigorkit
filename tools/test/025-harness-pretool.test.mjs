// 025-claude-code-harness B3 — `harness-hook pretool`: refusals and tool steering for Bash calls (RF-13..RF-18).
// The hook is fed the JSON Claude Code sends on stdin; nothing else is touched.
// RF-IDs refer to specs/changes/025-claude-code-harness/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { repo } from './rigorkit-fixture.mjs';

const HOOK = path.join(repo, 'packs/core/scripts/harness-hook');
const ENV = { PATH: `${path.dirname(process.execPath)}:/usr/bin:/bin`, HOME: '/nonexistent' };

function pre(command, { tool = 'Bash', raw } = {}) {
  const input = raw ?? JSON.stringify({ session_id: 's1', cwd: '/tmp', hook_event_name: 'PreToolUse', tool_name: tool, tool_input: { command } });
  const r = spawnSync('node', [HOOK, 'pretool'], { input, encoding: 'utf8', env: ENV });
  return { status: r.status, out: r.stdout ?? '', err: r.stderr ?? '' };
}
const refused = (command) => pre(command).status === 2;
const allowed = (command) => pre(command).status === 0;

test('025: RF-13.H1 git push is refused', () => {
  const r = pre('git push');
  assert.equal(r.status, 2);
  assert.ok(r.err.trim().length > 0);
  assert.equal(refused('git push origin main'), true);
});

test('025: RF-13.E1 git merge and git stash with arguments are refused, also after global options', () => {
  for (const c of ['git merge feature', 'git stash pop', 'git stash', 'git -C sub push', 'git --no-pager merge x']) assert.equal(refused(c), true, c);
});

test('025: RF-13.F1 git commit and git add are allowed', () => {
  assert.equal(allowed('git commit -m "x"'), true);
  assert.equal(allowed('git add -A'), true);
});

test('025: RF-13.S1 a refused subcommand hidden behind a chain, a subshell or a substitution is still refused', () => {
  for (const c of ['echo hi && git push', 'ls; git push', '(git push)', 'echo $(git push)', 'echo `git push`', 'true || git merge x']) assert.equal(refused(c), true, c);
});

test('025: RF-14.H1 --no-verify is allowed on a commit whose message starts with test(red)', () => {
  assert.equal(allowed('git commit --no-verify -m "test(red): 025 B1 harness"'), true);
});

test('025: RF-14.E1 --no-verify is refused on any other commit message', () => {
  assert.equal(refused('git commit --no-verify -m "feat: x"'), true);
  assert.equal(refused('git commit -m "feat: x" --no-verify'), true);
});

test('025: RF-14.E2 a message given by a heredoc is read from its first line', () => {
  const heredoc = (first) => `git commit --no-verify -m "$(cat <<'EOF'\n${first}\n\nbody\nEOF\n)"`;
  assert.equal(allowed(heredoc('test(red): 025 B1')), true);
  assert.equal(refused(heredoc('feat: 025 B1')), true);
});

test('025: RF-14.F1 --no-verify with a message the hook cannot read is refused', () => {
  assert.equal(refused('git commit --no-verify'), true);
  assert.equal(refused('git commit --no-verify -F message.txt'), true);
});

test('025: RF-14.S1 the message of the commit itself decides, not text elsewhere in a chained command', () => {
  assert.equal(refused('echo -m "test(red)" && git commit --no-verify -m "feat: y"'), true);
  assert.equal(refused('git commit --no-verify -m "feat: y" && echo "test(red)"'), true);
});

test('025: RF-15.H1 yarn test is refused and the filtered test tool is named', () => {
  const r = pre('yarn test');
  assert.equal(r.status, 2);
  assert.match(r.err, /test-summary/);
});

test('025: RF-15.E1 the other test runners are refused too', () => {
  for (const c of ['npx jest', 'jest src', 'pytest -q', 'node --test tools/x', 'npm test', 'pnpm test', 'vitest run', 'cd app && yarn test']) assert.equal(refused(c), true, c);
});

test('025: RF-15.F1 a command that only contains the word test in an argument is allowed', () => {
  for (const c of ['echo test', 'ls tests/', 'cat test.txt', 'git commit -m "add yarn test docs"']) assert.equal(allowed(c), true, c);
});

test('025: RF-16.H1 tsc and yarn build are refused and the first-error tool is named', () => {
  const r = pre('tsc --noEmit');
  assert.equal(r.status, 2);
  assert.match(r.err, /first-error/);
  assert.equal(refused('yarn build'), true);
});

test('025: RF-16.E1 eslint and lint scripts are refused too', () => {
  for (const c of ['eslint .', 'yarn lint', 'npm run build', 'pnpm typecheck', 'npx tsc']) assert.equal(refused(c), true, c);
});

test('025: RF-16.F1 a command that only mentions build in a path or an argument is allowed', () => {
  for (const c of ['ls build/', 'echo build', 'cat docs/lint.md']) assert.equal(allowed(c), true, c);
});

test('025: RF-17.H1 git diff, log and status are refused and the compact git tool is named', () => {
  const r = pre('git diff');
  assert.equal(r.status, 2);
  assert.match(r.err, /git-compact/);
  assert.equal(refused('git log --oneline'), true);
  assert.equal(refused('git status'), true);
});

test('025: RF-17.E1 a recursive text search is refused and the code-context tool is named', () => {
  const r = pre('grep -r foo src');
  assert.equal(r.status, 2);
  assert.match(r.err, /code-context/);
  for (const c of ['rg foo', 'grep -rn x .', 'grep -R x .']) assert.equal(refused(c), true, c);
});

test('025: RF-17.F1 git commit, a single-file grep and a filter at the end of a pipe are allowed', () => {
  for (const c of ['git commit -m x', 'grep foo file.txt', 'echo foo | rg foo', 'cat a | grep -r b']) assert.equal(allowed(c), true, c);
});

test('025: RF-18.H1 a command already run through a rigorkit tool is allowed', () => {
  for (const c of ['rigorkit script test-summary yarn test', '/Users/x/.rigorkit/bin/rigorkit script test-summary yarn test', '"$HOME"/.rigorkit/bin/rigorkit script first-error tsc']) assert.equal(allowed(c), true, c);
});

test('025: RF-18.E1 the outer command is judged and the inner one is not', () => {
  assert.equal(refused('rigorkit script test-summary yarn test && yarn test'), true);
});

test('025: RF-18.F1 a refusal is one line', () => {
  for (const c of ['yarn test', 'git push', 'git diff', 'tsc']) assert.equal(pre(c).err.trim().split('\n').length, 1, c);
});

test('025: INV-4 a refusal never echoes the command text', () => {
  const r = pre('git push ZZUNIQUETOKEN');
  assert.equal(r.status, 2);
  assert.doesNotMatch(r.err + r.out, /ZZUNIQUETOKEN/);
});

test('025: INV-4 text inside quotes is not judged, except after sh -c, bash -c and eval', () => {
  assert.equal(allowed('echo "yarn test"'), true);
  assert.equal(allowed('git commit -m "fix git push docs"'), true);
  assert.equal(refused('bash -c "git push"'), true);
  assert.equal(refused('sh -c "yarn test"'), true);
  assert.equal(refused('eval "git merge x"'), true);
});

test('025: INV-5 other tools, a missing command and invalid input end with exit 0', () => {
  assert.equal(pre('git push', { tool: 'Read' }).status, 0);
  assert.equal(pre('', { raw: JSON.stringify({ tool_name: 'Bash', tool_input: {} }) }).status, 0);
  assert.equal(pre('', { raw: 'not json' }).status, 0);
  assert.equal(pre('', { raw: '' }).status, 0);
});
