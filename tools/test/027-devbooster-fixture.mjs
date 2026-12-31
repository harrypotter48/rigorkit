// 027-devbooster-latest — shared fixture: a fake public DevBooster repository (a local bare git repository,
// config key devbooster_remote), a stub `yarn` on PATH and a temporary HOME. Never touches the real HOME or the network.
// Serves the scenarios RF-1.H1 to RF-9.H1 of the resolve and wiring tests and INV-2 (a failure leaves the previous release).
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { run } from './update-fixture.mjs';
import { repo } from './rigorkit-fixture.mjs';

export const SCRIPT = path.join(repo, 'lib/devbooster.sh');
export const NODE_DIR = path.dirname(process.execPath);
export const GIT_ENV = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };

export function temp(t) {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'rigorkit-027-')));
  t.after(() => { try { execFileSync('chmod', ['-R', 'u+rwX', dir]); } catch { /* already gone */ } rmSync(dir, { recursive: true, force: true }); });
  return dir;
}
export const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', env: GIT_ENV, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

const MAIN_JS = (version, supports) => `const VERSION = ${JSON.stringify(version)}; const SUPPORTS = ${JSON.stringify(supports)};
const [a, b] = process.argv.slice(2);
if (a === '--version') console.log(VERSION);
else if (a === 'supports') { if (SUPPORTS.includes(b)) console.log('devbooster-supports-v1'); else { console.error('unknown'); process.exit(1); } }
`;

// A fake DevBooster repository (bare remote + work tree) and a HOME configured to use it.
export function setup(t) {
  const root = temp(t);
  const bare = path.join(root, 'remote.git');
  const work = path.join(root, 'work');
  const HOME = path.join(root, 'home');
  const stub = path.join(root, 'stub');
  mkdirSync(work); mkdirSync(HOME); mkdirSync(stub);
  git(root, ['init', '--quiet', '--bare', bare]);
  git(work, ['init', '--quiet', '-b', 'main']);
  git(work, ['remote', 'add', 'origin', bare]);
  writeFileSync(path.join(stub, 'yarn'), '#!/bin/sh\necho "$@" >> "$HOME/yarn.log"\n[ -f BUILD_FAIL ] && exit 1\nexit 0\n');
  chmodSync(path.join(stub, 'yarn'), 0o755);
  mkdirSync(path.join(HOME, '.config/rigorkit'), { recursive: true });
  const config = (remote = bare) => writeFileSync(path.join(HOME, '.config/rigorkit/config'), `devbooster_remote=${remote}\n`);
  config();
  let n = 0;
  // Publishes a tag on a new commit; returns the commit.
  const publish = (tag, { version = tag.replace(/^v/, ''), supports = ['check', 'code-context', 'git-compact', 'verify-tests', 'verify-trace', 'verify-scenarios'], buildFail = false, annotated = false } = {}) => {
    mkdirSync(path.join(work, 'dist'), { recursive: true });
    writeFileSync(path.join(work, 'package.json'), JSON.stringify({ name: 'devbooster', version }) + '\n');
    writeFileSync(path.join(work, 'dist/main.js'), MAIN_JS(version, supports));
    if (buildFail) writeFileSync(path.join(work, 'BUILD_FAIL'), '1'); else rmSync(path.join(work, 'BUILD_FAIL'), { force: true });
    writeFileSync(path.join(work, 'n.txt'), `${n++}\n`);
    git(work, ['add', '-A']);
    git(work, ['commit', '--quiet', '-m', `release ${tag}`]);
    git(work, annotated ? ['tag', '-f', '-a', tag, '-m', tag] : ['tag', '-f', tag]);
    git(work, ['push', '--quiet', '--force', 'origin', `refs/tags/${tag}`]);
    return git(work, ['rev-parse', 'HEAD']);
  };
  const base = path.join(HOME, '.dev-productivity-suite');
  const env = { HOME, TMPDIR: root, PATH: `${stub}:${NODE_DIR}:/usr/bin:/bin` };
  const exec = (args = []) => run('bash', [SCRIPT, ...args], { env, cwd: root });
  const launcher = (args) => run(path.join(base, 'bin/devbooster'), args, { env });
  const version = () => (existsSync(path.join(base, 'bin/devbooster')) ? launcher(['--version']).stdout.trim() : null);
  return { root, bare, work, HOME, base, config, publish, exec, launcher, version, yarnLog: () => (existsSync(path.join(HOME, 'yarn.log')) ? readFileSync(path.join(HOME, 'yarn.log'), 'utf8') : '') };
}
const read = (file) => readFileSync(file, 'utf8');

