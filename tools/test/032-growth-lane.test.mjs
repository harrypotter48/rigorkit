import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { envFor, home, repo, run } from './update-fixture.mjs';

const stations = {
  understand: 'growth-research',
  design: 'growth-offer',
  build: 'growth-prospect',
  verify: 'growth-verify',
  learn: 'growth-review',
};

test('032: the official catalog discovers Growth and its five stations', t => {
  const sandbox = home(t);
  const result = run('bash', [path.join(repo, 'install.sh'), '--list'], {
    cwd: sandbox.HOME, env: envFor(sandbox),
  });
  assert.equal(result.status, 0, result.out);
  assert.match(result.stdout, /^growth$/m);
  for (const station of Object.values(stations)) {
    assert.match(result.stdout, new RegExp('^ +station  ' + station + '$', 'm'));
  }
  assert.deepEqual(readdirSync(path.join(repo, 'packs/growth/skills')).sort(),
    Object.values(stations).sort());
});

test('032: the actual lane resolver validates each department without custom packs', t => {
  const sandbox = home(t);
  const result = run('bash', ['-c', [
    'set -e',
    'export LANE_ROOT="$1" LANE_CUSTOM="$2"',
    '. "$1/lib/output.sh"',
    '. "$1/lib/lane-def.sh"',
    'lane_resolve growth',
    'for department in $LANE_DEPARTMENTS; do',
    '  printf "%s:" "$department"',
    '  lane_list "$LANE_FILE" "$department" "  " | paste -sd , -',
    'done',
  ].join('\n'), 'growth-lane-check', repo, path.join(sandbox.HOME, 'unused')], {
    cwd: sandbox.HOME, env: envFor(sandbox),
  });
  assert.equal(result.status, 0, result.out);
  assert.deepEqual(result.stdout.trim().split('\n'),
    Object.entries(stations).map(([department, station]) => department + ':' + station));
});

for (const scope of ['project', 'global']) {
  test('032: Growth resolves in an isolated ' + scope + ' installation dry-run', t => {
    const sandbox = home(t);
    const scopeArguments = scope === 'project' ? ['--project', sandbox.HOME] : ['--global'];
    const result = run('bash', [
      path.join(repo, 'install.sh'), '--lane', 'growth', '--agent', 'claude',
      ...scopeArguments, '--dry-run',
    ], { cwd: sandbox.HOME, env: envFor(sandbox) });
    assert.equal(result.status, 0, result.out);
    for (const station of Object.values(stations)) assert.ok(result.stdout.includes(station), station);
    assert.equal(existsSync(path.join(sandbox.HOME, '.claude')), false);
    assert.equal(existsSync(path.join(sandbox.HOME, '.rigorkit-version')), false);
  });
}
