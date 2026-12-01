#!/usr/bin/env node
// harness-settings apply|remove --project DIR [--dry-run]
// Adds, updates or removes rigorkit's hook entries in DIR/.claude/settings.json (change 025).
// Everything else in the file is kept; the file is parsed before any write, written atomically and
// backed up once (INV-1, INV-2, INV-6). Entries of rigorkit are recognized by their command text.
import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const MARK = 'rigorkit script harness-hook';
const EVENTS = ['Stop', 'PreToolUse'];
const BIN = '"$HOME"/.rigorkit/bin/rigorkit script harness-hook';
const desired = () => ({
  Stop: { hooks: [{ type: 'command', command: `${BIN} stop`, timeout: 120 }] },
  PreToolUse: { matcher: 'Bash', hooks: [{ type: 'command', command: `${BIN} pretool`, timeout: 10 }] },
});
const isOwnedHook = (hook) => typeof hook?.command === 'string' && hook.command.includes(MARK);
const owned = (group) => Array.isArray(group?.hooks) && group.hooks.some(isOwnedHook);
// A group of the user that also holds one of our hooks keeps its other hooks: only ours are taken out.
const withoutOurs = (list) => list.flatMap((group) => {
  if (!owned(group)) return [group];
  const rest = group.hooks.filter((h) => !isOwnedHook(h));
  return rest.length > 0 ? [{ ...group, hooks: rest }] : [];
});

function fail(message) {
  process.stderr.write(`error: ${message}\n`);
  process.exit(1);
}

function parseArgs(argv) {
  const [mode, ...rest] = argv;
  if (mode !== 'apply' && mode !== 'remove') fail('usage: harness-settings apply|remove --project DIR [--dry-run]');
  let project = ''; let dry = false;
  for (let i = 0; i < rest.length; i += 1) {
    if (rest[i] === '--project') { project = rest[i + 1] ?? ''; i += 1; }
    else if (rest[i] === '--dry-run') dry = true;
    else fail(`unknown option: ${rest[i]}`);
  }
  if (!project) fail('--project DIR is required');
  return { mode, project, dry };
}

// RF-3.S1: the settings folder and file must stay inside the project, links included.
function locate(project) {
  let root;
  try { root = realpathSync(project); } catch { fail(`project folder not found: ${project}`); }
  if (!statSync(root).isDirectory()) fail(`project folder not found: ${project}`);
  const dir = path.join(root, '.claude');
  const inside = (p) => p === root || p.startsWith(root + path.sep);
  if (existsSync(dir) || isLink(dir)) {
    let real;
    try { real = realpathSync(dir); } catch { fail('the settings folder cannot be resolved'); }
    if (!inside(real)) fail('the settings folder is a link that leaves the project');
    if (!statSync(real).isDirectory()) fail('.claude exists and is not a folder');
  }
  let file = path.join(dir, 'settings.json');
  if (isLink(file)) {
    let real;
    try { real = realpathSync(file); } catch { fail('the settings file is a broken link'); }
    if (!inside(real)) fail('the settings file is a link that leaves the project');
    file = real;   // write through a link that stays inside the project, never replace it
  }
  return { root, dir, file };
}
function isLink(p) { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } }

// RF-3.H1: an unreadable or non-object file is refused, never overwritten.
function load(file) {
  if (!existsSync(file)) return { settings: {}, existed: false, text: '' };
  const text = readFileSync(file, 'utf8');
  let settings;
  try { settings = JSON.parse(text); } catch { fail('the settings file is not valid JSON; nothing was written'); }
  if (settings === null || typeof settings !== 'object' || Array.isArray(settings)) fail('the settings file is not a JSON object; nothing was written');
  const hooks = settings.hooks;
  if (hooks !== undefined && (hooks === null || typeof hooks !== 'object' || Array.isArray(hooks))) fail('"hooks" in the settings file is not an object; nothing was written');
  for (const event of EVENTS) {
    if (hooks?.[event] !== undefined && !Array.isArray(hooks[event])) fail(`"hooks.${event}" in the settings file is not a list; nothing was written`);
  }
  return { settings, existed: true, text };
}

function write(paths, settings, existed) {
  const tmp = `${paths.file}.tmp-${process.pid}`;
  try {
    mkdirSync(path.dirname(paths.file), { recursive: true });
    writeFileSync(tmp, JSON.stringify(settings, null, 2) + '\n');
    if (existed) {
      chmodSync(tmp, statSync(paths.file).mode & 0o777);
      // Keep the first backup of the user's file; never replace it.
      if (!existsSync(`${paths.file}.rigorkit.bak`)) copyFileSync(paths.file, `${paths.file}.rigorkit.bak`);
    }
    renameSync(tmp, paths.file);
  } catch (error) {
    try { rmSync(tmp, { force: true }); } catch { /* already gone */ }
    fail(`could not write ${paths.file}: ${error.code ?? error.message}`);
  }
}

function apply({ project, dry }) {
  const paths = locate(project);
  const { settings, existed } = load(paths.file);
  const want = desired();
  const next = structuredClone(settings);
  const report = [];
  for (const event of EVENTS) {
    const list = next.hooks?.[event] ?? [];
    const mine = list.filter(owned);
    if (mine.length === 1 && isDeepStrictEqual(mine[0], want[event])) continue;
    report.push(`${mine.length > 0 ? 'replaced' : 'added'} ${event} hook`);
    next.hooks = { ...(next.hooks ?? {}), [event]: [...withoutOurs(list), want[event]] };
  }
  if (report.length === 0) { process.stdout.write('already current\n'); return; }
  if (dry) { for (const line of report) process.stdout.write(`would ${line.replace(/^replaced/, 'replace').replace(/^added/, 'add')}\n`); return; }
  write(paths, next, existed);
  for (const line of report) process.stdout.write(`${line}\n`);
}

function remove({ project, dry }) {
  const paths = locate(project);
  const { settings, existed } = load(paths.file);
  const next = structuredClone(settings);
  let removed = 0;
  for (const event of EVENTS) {
    const list = next.hooks?.[event];
    if (!list) continue;
    const kept = withoutOurs(list);
    removed += list.filter(owned).reduce((n, g) => n + g.hooks.filter(isOwnedHook).length, 0);
    if (kept.length === 0) delete next.hooks[event]; else next.hooks[event] = kept;
  }
  if (next.hooks && Object.keys(next.hooks).length === 0) delete next.hooks;
  if (removed === 0) { process.stdout.write('nothing to remove\n'); return; }
  if (dry) { process.stdout.write(`would remove ${removed} hook entr${removed === 1 ? 'y' : 'ies'}\n`); return; }
  write(paths, next, existed);
  process.stdout.write(`removed ${removed} hook entr${removed === 1 ? 'y' : 'ies'}\n`);
}

const args = parseArgs(process.argv.slice(2));
if (args.mode === 'apply') apply(args); else remove(args);
