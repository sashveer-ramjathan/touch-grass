// Tests for scripts/check-pi.mjs. Run: node --test scripts/tests/check-pi.test.mjs
// Every "personal" value in here is made up.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mask, readDenylist, safeEmail, scanDiff, scanLine, scanPeople } from '../check-pi.mjs';

const rules = (line, words) => scanLine(line, words).map((find) => find.rule);

test('a real-looking e-mail address is found, and never printed whole', () => {
  const [find] = scanLine('contact: jo.bloggs@bigcorp.co.za');
  assert.equal(find.rule, 'an e-mail address');
  assert.ok(!find.found.includes('bloggs'));
});

test('addresses that name nobody are left alone', () => {
  for (const address of ['12345+someone@users.noreply.github.com', 'noreply@github.com', 'you@example.com', 'git@github.com']) {
    assert.ok(safeEmail(address), address);
  }
  assert.deepEqual(scanLine('clone git@github.com:owner/repo.git or write to you@example.com'), []);
});

test('things with an @ that are not addresses are left alone', () => {
  for (const line of ['uses: actions/checkout@v4', 'wasm-bindgen-cli@0.2.100', '"@types/node": "^22.0.0"', '@Test fun reads()', 'touch-grass@touch-grass']) {
    assert.deepEqual(scanLine(line), [], line);
  }
});

test('a home folder with a user name in it is found on every system', () => {
  for (const line of ['C:\\Users\\jbloggs\\AppData\\Roaming', 'C:/Users/jbloggs/x', '/home/jbloggs/.config', '/Users/jbloggs/Library']) {
    assert.deepEqual(rules(line), ['a home folder with a user name in it'], line);
  }
});

test('a home folder that stands for anybody is left alone', () => {
  for (const line of ['/home/runner/.cache/touch-grass-tools', 'C:\\Users\\...', '/Users/<you>/Library', 'C:\\Users\\%USERNAME%', '/home/$USER/x', 'C:\\Users\\runneradmin']) {
    assert.deepEqual(scanLine(line), [], line);
  }
});

test('a pasted token is found', () => {
  assert.deepEqual(rules(`token = ghp_${'a'.repeat(36)}`), ['what looks like a secret']);
  assert.deepEqual(rules('-----BEGIN OPENSSH PRIVATE KEY-----'), ['what looks like a secret']);
});

test('the denylist is read without comments, and matches whatever the case', () => {
  const words = readDenylist('# mine\nBigCorp\n\n  Springfield  \n');
  assert.deepEqual(words, ['bigcorp', 'springfield']);
  assert.deepEqual(rules('the weather in SPRINGFIELD', words), ['a word from your .pi-denylist']);
  assert.deepEqual(rules('the weather in Reykjavik', words), []);
});

test('only the lines a diff adds are looked at, with the right line number', () => {
  const diff = [
    'diff --git a/notes.md b/notes.md',
    '--- a/notes.md',
    '+++ b/notes.md',
    '@@ -3,0 +4,2 @@',
    '+fine',
    '+mail jo.bloggs@bigcorp.com',
    '-old.person@bigcorp.com was here',
  ].join('\n');
  const { problems } = scanDiff(diff);
  assert.equal(problems.length, 1);
  assert.equal(problems[0].where, 'notes.md:5');
});

test('lock files are skipped and pictures are pointed out', () => {
  const diff = ['+++ b/Cargo.lock', '@@ -0,0 +1 @@', '+someone@bigcorp.com', '+++ b/docs/images/new.png', 'Binary files differ'].join('\n');
  const { problems, pictures } = scanDiff(diff);
  assert.deepEqual(problems, []);
  assert.deepEqual(pictures, ['docs/images/new.png']);
});

test('a commit made with a real address is found, a no-reply one is not', () => {
  const log = ['aaaaaaa1|1+a@users.noreply.github.com|noreply@github.com', 'bbbbbbb2|jo@bigcorp.com|1+a@users.noreply.github.com'].join('\n');
  const problems = scanPeople(log);
  assert.equal(problems.length, 1);
  assert.equal(problems[0].where, 'commit bbbbbbb');
  assert.match(problems[0].rule, /author/);
});

test('mask keeps the ends and hides the middle', () => {
  assert.equal(mask('abcdefgh'), 'ab****gh');
  assert.equal(mask('abc'), '***');
});
