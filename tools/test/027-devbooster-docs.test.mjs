// 027-devbooster-latest B4 — the help, the man page and the README describe the policy, the option, the notices and the trust (RF-10).
// RF-IDs refer to specs/changes/027-devbooster-latest/spec.md.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { run } from './update-fixture.mjs';
import { repo } from './rigorkit-fixture.mjs';

const read = (rel) => readFileSync(path.join(repo, rel), 'utf8');
const DOCS = ['help/install.txt', 'help/update.txt', 'man/man1/rigorkit.1', 'README.md'];

test('027: RF-10.H1 the help, the man page and the README describe the policy, the option and the notices', () => {
  for (const file of DOCS) {
    const text = read(file);
    assert.match(text, /\\?-\\?-devbooster\\?-version/, file);   // the man page escapes hyphens
    assert.match(text, /latest/i, file);
  }
  const readme = read('README.md');
  assert.match(readme, /devbooster_remote/);
  assert.match(readme, /1\.1\.0/);
  assert.match(readme, /new major|higher major/i);
  assert.match(readme, /builds? .*(code|repository)|runs? code from/i);
});

test('027: RF-10.E1 the man page and the help agree (generate-man --check)', () => {
  const r = run(process.execPath, [path.join(repo, 'tools/generate-man.mjs'), '--check', '--root', repo]);
  assert.equal(r.status, 0, r.out);
});

test('027: RF-10.F1 no DevBooster wording mentions SSH or a private repository, and lib/devbooster.sh uses HTTPS only', () => {
  for (const file of ['help/install.txt', 'help/update.txt', 'README.md']) {
    const text = read(file);
    const section = file === 'README.md' ? text.slice(text.indexOf('### Optional DevBooster integration'), text.indexOf('### Optional DevBooster integration') + 2500) : text;
    assert.doesNotMatch(section, /SSH|private/i, file);
  }
  const script = read('lib/devbooster.sh');
  assert.doesNotMatch(script, /git@github\.com|GIT_ALLOW_PROTOCOL=ssh|BatchMode/);
  assert.match(script, /https:\/\/github\.com\/harrypotter48\/dev-productivity-suite\.git/);
});
