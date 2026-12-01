#!/usr/bin/env node
// harness-settings apply|remove --project DIR [--agents claude,codex,opencode] [--dry-run]
// Adds, updates or removes rigorkit's harness entries in a project (changes 025 and 026):
//   claude   hooks in DIR/.claude/settings.json
//   codex    hooks in DIR/.codex/hooks.json (same entries and merge as Claude)
//   opencode three deny rules in permissions of DIR/opencode.json (or opencode.jsonc), OpenCode 2.x only
// Every target is read and validated before the first write, so a refusal writes nothing for any agent.
// Everything else in a file is kept; files are parsed before any write, written atomically and backed up
// once (INV-1, INV-2, INV-4). Hook entries are recognized by their command text, rules by exact equality.
import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const MARK = 'rigorkit script harness-hook';
const EVENTS = ['Stop', 'PreToolUse'];
const BIN = '"$HOME"/.rigorkit/bin/rigorkit script harness-hook';
const AGENTS = ['claude', 'codex', 'opencode'];
const desired = () => ({
  Stop: { hooks: [{ type: 'command', command: `${BIN} stop`, timeout: 120 }] },
  PreToolUse: { matcher: 'Bash', hooks: [{ type: 'command', command: `${BIN} pretool`, timeout: 10 }] },
});
const RULES = ['git push *', 'git merge *', 'git stash *'].map((resource) => ({ action: 'shell', resource, effect: 'deny' }));
// Ours: the command runs our script with a mode word and at most plain arguments (an older version added
// some); a user command that chains it with other commands is not ours.
const OWN_COMMAND = new RegExp(`(^|[\\s"/])${MARK} (stop|pretool)([ \\t][^;&|<>$\`()\\n]*)?$`);
const isOwnedHook = (hook) => typeof hook?.command === 'string' && OWN_COMMAND.test(hook.command);
const owned = (group) => Array.isArray(group?.hooks) && group.hooks.some(isOwnedHook);
// A group of the user that also holds one of our hooks keeps its other hooks: only ours are taken out.
const withoutOurs = (list) => list.flatMap((group) => {
  if (!owned(group)) return [group];
  const rest = group.hooks.filter((h) => !isOwnedHook(h));
  return rest.length > 0 ? [{ ...group, hooks: rest }] : [];
});
const isOurRule = (rule) => RULES.some((r) => isDeepStrictEqual(r, rule));

function fail(message) {
  process.stderr.write(`error: ${message}\n`);
  process.exit(1);
}

function parseArgs(argv) {
  const [mode, ...rest] = argv;
  const usage = 'usage: harness-settings apply|remove --project DIR [--agents claude,codex,opencode] [--dry-run]';
  if (mode !== 'apply' && mode !== 'remove') fail(usage);
  let project = ''; let dry = false; let agents = ['claude'];
  for (let i = 0; i < rest.length; i += 1) {
    if (rest[i] === '--project') { project = rest[i + 1] ?? ''; i += 1; }
    else if (rest[i] === '--agents') {
      agents = (rest[i + 1] ?? '').split(',').filter(Boolean); i += 1;
      const bad = agents.find((a) => !AGENTS.includes(a));
      if (bad || agents.length === 0) fail(`unknown agent for the harness: ${bad ?? ''}`);
      agents = [...new Set(agents)];
    }
    else if (rest[i] === '--dry-run') dry = true;
    else fail(`unknown option: ${rest[i]}`);
  }
  if (!project) fail('--project DIR is required');
  return { mode, project, dry, agents };
}

function isLink(p) { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } }
function projectRoot(project) {
  let root;
  try { root = realpathSync(project); } catch { fail(`project folder not found: ${project}`); }
  if (!statSync(root).isDirectory()) fail(`project folder not found: ${project}`);
  return root;
}
const inside = (root, p) => p === root || p.startsWith(root + path.sep);
// The file must stay inside the project, links included; a link that stays inside is written through.
function resolveFile(root, file, label) {
  if (!isLink(file)) return file;
  let real;
  try { real = realpathSync(file); } catch { fail(`the ${label} is a broken link`); }
  if (!inside(root, real)) fail(`the ${label} is a link that leaves the project`);
  return real;
}
// A folder that holds the file (.claude, .codex): absent, a folder inside the project, never a file.
function checkFolder(root, dir, name) {
  if (!existsSync(dir) && !isLink(dir)) return;
  let real;
  try { real = realpathSync(dir); } catch { fail(`the ${name} folder cannot be resolved`); }
  if (!inside(root, real)) fail(`the ${name} folder is a link that leaves the project`);
  if (!statSync(real).isDirectory()) fail(`${name} exists and is not a folder`);
}

// A file that is unreadable or not a JSON object is refused, never overwritten.
function load(file, label) {
  if (!existsSync(file)) return { json: {}, existed: false };
  const text = readFileSync(file, 'utf8');
  let json;
  try { json = JSON.parse(text); } catch { fail(`the ${label} is not valid JSON; nothing was written`); }
  if (json === null || typeof json !== 'object' || Array.isArray(json)) fail(`the ${label} is not a JSON object; nothing was written`);
  return { json, existed: true };
}

// All files are staged as temporary files first; only when every one exists are they renamed in place,
// so a write failure on a later target leaves the earlier ones untouched (INV-2).
function writeTargets(targets) {
  const staged = [];
  const cleanup = () => { for (const s of staged) { try { rmSync(s.tmp, { force: true }); } catch { /* already gone */ } } };
  try {
    for (const target of targets) {
      const tmp = `${target.file}.tmp-${process.pid}`;
      mkdirSync(path.dirname(target.file), { recursive: true });
      writeFileSync(tmp, JSON.stringify(target.next, null, 2) + '\n');
      staged.push({ target, tmp });
      if (target.existed) chmodSync(tmp, statSync(target.file).mode & 0o777);
    }
    for (const { target, tmp } of staged) {
      // Keep the first backup of the user's file; never replace it.
      if (target.existed && !existsSync(`${target.file}.rigorkit.bak`)) copyFileSync(target.file, `${target.file}.rigorkit.bak`);
      renameSync(tmp, target.file);
    }
  } catch (error) {
    cleanup();
    fail(`could not write the harness files: ${error.code ?? error.message}`);
  }
}

// ---- hook targets: Claude Code and Codex share the entries and the merge ----
function planHooks(agent, root, dirName, fileName, label, mode) {
  const dir = path.join(root, dirName);
  checkFolder(root, dir, dirName);
  const file = resolveFile(root, path.join(dir, fileName), label);
  const { json, existed } = load(file, label);
  const hooks = json.hooks;
  if (hooks !== undefined && (hooks === null || typeof hooks !== 'object' || Array.isArray(hooks))) fail(`"hooks" in the ${label} is not an object; nothing was written`);
  for (const event of EVENTS) {
    if (hooks?.[event] !== undefined && !Array.isArray(hooks[event])) fail(`"hooks.${event}" in the ${label} is not a list; nothing was written`);
  }
  const next = structuredClone(json);
  const lines = [];
  if (mode === 'apply') {
    const want = desired();
    for (const event of EVENTS) {
      const list = next.hooks?.[event] ?? [];
      const mine = list.filter(owned);
      if (mine.length === 1 && isDeepStrictEqual(mine[0], want[event])) continue;
      lines.push({ done: `${mine.length > 0 ? 'replaced' : 'added'} ${event} hook`, dry: `would ${mine.length > 0 ? 'replace' : 'add'} ${event} hook` });
      next.hooks = { ...(next.hooks ?? {}), [event]: [...withoutOurs(list), want[event]] };
    }
  } else {
    let removed = 0;
    for (const event of EVENTS) {
      const list = next.hooks?.[event];
      if (!list) continue;
      const kept = withoutOurs(list);
      removed += list.filter(owned).reduce((n, g) => n + g.hooks.filter(isOwnedHook).length, 0);
      if (kept.length === 0) delete next.hooks[event]; else next.hooks[event] = kept;
    }
    if (next.hooks && Object.keys(next.hooks).length === 0) delete next.hooks;
    if (removed > 0) { const w = `${removed} hook entr${removed === 1 ? 'y' : 'ies'}`; lines.push({ done: `removed ${w}`, dry: `would remove ${w}` }); }
  }
  return { agent, file, existed, next, lines };
}

// ---- OpenCode: three deny rules in permissions, 2.x only ----
function checkOpenCodeVersion() {
  const r = spawnSync('opencode', ['--version'], { encoding: 'utf8', timeout: 10000 });
  if (r.error) fail('OpenCode is not installed (the opencode command was not found); the harness for OpenCode needs 2.x');
  const m = /(\d+)\.(\d+)\.(\d+)/.exec(`${r.stdout ?? ''}`);
  if (!m) fail('could not read the OpenCode version from `opencode --version`; nothing was written');
  const version = `${m[1]}.${m[2]}.${m[3]}`;
  if (Number(m[1]) < 2) fail(`OpenCode ${version} is not supported: the harness writes the 2.x permissions format`);
}
function planOpenCode(root, mode) {
  const candidates = ['opencode.json', 'opencode.jsonc'].map((n) => path.join(root, n));
  const found = candidates.find((c) => existsSync(c) || isLink(c)) ?? candidates[0];
  const label = `${path.basename(found)} file`;
  const file = resolveFile(root, found, label);
  const { json, existed } = load(file, label);
  if (json.permissions !== undefined && !Array.isArray(json.permissions)) fail(`"permissions" in the ${label} is not a list (the 2.x format is a list of rules); nothing was written`);
  if (mode === 'apply') checkOpenCodeVersion();
  const next = structuredClone(json);
  const lines = [];
  const current = next.permissions ?? [];
  if (mode === 'apply') {
    const missing = RULES.filter((r) => !current.some((c) => isDeepStrictEqual(c, r)));
    if (missing.length > 0) {
      lines.push({ done: `added ${missing.length} deny rules`, dry: `would add ${missing.length} deny rules` });
      next.permissions = [...current, ...missing];
    }
  } else {
    const kept = current.filter((c) => !isOurRule(c));
    const removed = current.length - kept.length;
    if (removed > 0) {
      lines.push({ done: `removed ${removed} deny rules`, dry: `would remove ${removed} deny rules` });
      if (kept.length === 0) delete next.permissions; else next.permissions = kept;
    }
  }
  return { agent: 'opencode', file, existed, next, lines };
}

function plan({ project, agents, mode }) {
  const root = projectRoot(project);
  return agents.map((agent) => {
    if (agent === 'claude') return planHooks(agent, root, '.claude', 'settings.json', 'settings file', mode);
    if (agent === 'codex') return planHooks(agent, root, '.codex', 'hooks.json', 'Codex hooks file', mode);
    return planOpenCode(root, mode);
  });
}

function run({ mode, project, dry, agents }) {
  const targets = plan({ project, agents, mode });   // every refusal happens here, before any write
  const prefix = agents.length === 1 && agents[0] === 'claude' ? () => '' : (t) => `${t.agent}: `;
  if (!dry) writeTargets(targets.filter((t) => t.lines.length > 0));
  for (const target of targets) {
    if (target.lines.length === 0) {
      process.stdout.write(`${prefix(target)}${mode === 'apply' ? 'already current' : 'nothing to remove'}\n`);
      continue;
    }
    for (const line of target.lines) process.stdout.write(`${prefix(target)}${dry ? line.dry : line.done}\n`);
  }
}

run(parseArgs(process.argv.slice(2)));
