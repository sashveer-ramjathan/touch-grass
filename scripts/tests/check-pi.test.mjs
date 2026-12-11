// Tests for scripts/check-pi.mjs. Run: node --test scripts/tests/check-pi.test.mjs
// Every "personal" value in here is made up.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { kindOf, leadingCd, mask, native, readDenylist, safeEmail, scanDiff, scanLine, scanPeople, scanText, written } from '../check-pi.mjs';

const script = fileURLToPath(new URL('../check-pi.mjs', import.meta.url));

/** A new repository in a temporary folder, with a safe identity, one commit and a private word list. */
function repository({ email = '1+someone@users.noreply.github.com' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'check-pi-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'someone');
  git('config', 'user.email', email);
  git('config', 'commit.gpgsign', 'false');
  writeFileSync(join(dir, '.gitignore'), '.pi-denylist\nignored/\n');
  writeFileSync(join(dir, '.pi-denylist'), 'Springfield\n');
  writeFileSync(join(dir, 'README.md'), 'hello\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'chore: start');
  return { dir, git };
}

/** Runs the checker as Claude Code would run it as a hook, and says how it ended. */
function asHook(dir, call) {
  const env = { ...process.env, CLAUDE_PROJECT_DIR: dir };
  delete env.PI_DENYLIST;
  const done = spawnSync(process.execPath, [script, '--hook'], { cwd: dir, env, input: JSON.stringify({ hook_event_name: 'PreToolUse', cwd: dir, ...call }), encoding: 'utf8' });
  return { code: done.status, said: done.stderr };
}
const bash = (command) => ({ tool_name: 'Bash', tool_input: { command } });

const rules = (line, words) => scanLine(line, words).map((find) => find.rule);

test('a real-looking e-mail address is found, and never printed whole', () => {
  const [find] = scanLine('contact: jo.bloggs@bigcorp.co.za');
  assert.equal(find.rule, 'an e-mail address');
  assert.ok(!find.found.includes('bloggs'));
});

test('addresses that name nobody are left alone', () => {
  for (const address of ['12345+someone@users.noreply.github.com', 'noreply@github.com', 'you@example.com', 'git@github.com', 'support@github.com']) {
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
  assert.deepEqual(rules('the weather in SPRINGFIELD', words), ['a word from the denylist']);
  // A denylist word is never shown, not even in part.
  assert.equal(scanLine('SPRINGFIELD', words)[0].found, 'hidden');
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
  const row = (...fields) => fields.join('\x1f');
  const log = [
    row('aaaaaaa1', 'someone', '1+a@users.noreply.github.com', 'GitHub', 'noreply@github.com'),
    row('bbbbbbb2', 'someone', 'jo@bigcorp.com', 'someone', '1+a@users.noreply.github.com'),
  ].join('\n');
  const problems = scanPeople(log);
  assert.equal(problems.length, 1);
  assert.equal(problems[0].where, 'commit bbbbbbb');
  assert.match(problems[0].rule, /author/);
});

test('a name on a commit is checked against the denylist', () => {
  const log = ['ccccccc3', 'Jo Bloggs', '1+a@users.noreply.github.com', 'GitHub', 'noreply@github.com'].join('\x1f');
  assert.deepEqual(scanPeople(log), []);
  const [problem] = scanPeople(log, ['bloggs']);
  assert.match(problem.rule, /author's name/);
  assert.equal(problem.found, 'hidden');
});

test('a co-author trailer with a real address is found in loose text, a no-reply one is not', () => {
  assert.equal(scanText('fix: a thing\n\nCo-authored-by: Jo <jo@bigcorp.com>', 'the message').length, 1);
  assert.deepEqual(scanText('Co-authored-by: A Bot <noreply@example-vendor.com>', 'the message'), []);
  assert.deepEqual(scanText('Signed-off-by: dependabot[bot] <support@github.com>', 'the message'), []);
  assert.equal(scanText('Signed-off-by: Jo <support@bigcorp.com>', 'the message').length, 1);
  assert.equal(scanText('one\ntwo jo@bigcorp.com', 'the title')[0].where, 'the title, line 2');
});

test('the hook knows a commit, a push and a post to GitHub from everything else', () => {
  assert.deepEqual(kindOf('git commit -m "x"'), { commits: true, pushes: false, adds: false, posts: false });
  assert.ok(kindOf('git add -A && git commit -m x').adds);
  assert.ok(kindOf('git commit -am x').adds);
  assert.ok(kindOf('cd /repo && git -c core.x=y push -u origin HEAD').pushes);
  assert.ok(kindOf('gh pr create --title "feat: x" --body "y"').posts);
  assert.ok(kindOf('gh issue comment 3 --body hi').posts);
  assert.ok(kindOf('gh api -X POST repos/o/r/issues -f title=x').posts);
  for (const quiet of ['ls', 'git status', 'git log --oneline', 'gh pr view 3', 'gh api repos/o/r', 'echo commit']) {
    const kind = kindOf(quiet);
    assert.ok(!kind.commits && !kind.pushes && !kind.posts, quiet);
  }
});

test('a command that starts by changing folder says which folder', () => {
  assert.equal(leadingCd('cd /c/work/repo && git commit -m x'), '/c/work/repo');
  assert.equal(leadingCd('cd "C:/My Repos/x" && git push'), 'C:/My Repos/x');
  assert.equal(leadingCd('git commit -m "cd nowhere && x"'), null);
});

test('mask keeps the ends and hides the middle', () => {
  assert.equal(mask('abcdefgh'), 'ab****gh');
  assert.equal(mask('abc'), '***');
});

test('a Git Bash path becomes a Windows one, and only on Windows', () => {
  assert.equal(native('/c/work/repo', 'win32'), 'C:/work/repo');
  assert.equal(native('C:/work/repo', 'win32'), 'C:/work/repo');
  assert.equal(native('/c/work/repo', 'linux'), '/c/work/repo');
  assert.equal(native('/home', 'win32'), '/home');
});

test('what a file-writing tool is about to write is gathered from every shape of call', () => {
  assert.equal(written({ content: 'a' }), 'a');
  assert.equal(written({ old_string: 'jo@bigcorp.com', new_string: 'b' }), 'b');
  assert.equal(written({ edits: [{ new_string: 'c' }, { new_string: 'd' }] }), 'c\nd');
  assert.equal(written({}), '');
});

test('as a hook, commands that publish nothing pass, in or out of a repository', () => {
  const { dir } = repository();
  for (const command of ['ls', 'git status', 'npm test', 'gh pr view 3']) assert.equal(asHook(dir, bash(command)).code, 0, command);
  assert.equal(asHook(tmpdir(), bash('git status')).code, 0);
  assert.equal(asHook(dir, { tool_name: 'Read', tool_input: { file_path: join(dir, 'README.md') } }).code, 0);
});

test('as a hook, a clean commit passes and one that adds something personal is stopped with exit 2', () => {
  const { dir, git } = repository();
  writeFileSync(join(dir, 'notes.md'), 'the weather in Reykjavik\n');
  git('add', '-A');
  assert.equal(asHook(dir, bash('git commit -m "docs: notes"')).code, 0);
  writeFileSync(join(dir, 'notes.md'), 'write to jo.bloggs@bigcorp.com\n');
  // Not staged, so a plain commit would not take it, but "commit -a" and "add && commit" would.
  assert.equal(asHook(dir, bash('git commit -m "docs: notes"')).code, 0);
  for (const command of ['git commit -am "docs: notes"', 'git add -A && git commit -m "docs: notes"']) {
    const { code, said } = asHook(dir, bash(command));
    assert.equal(code, 2, command);
    assert.match(said, /an e-mail address/);
    assert.ok(!said.includes('bloggs'), 'the address is never printed whole');
  }
  assert.equal(asHook(dir, { tool_name: 'PowerShell', tool_input: { command: 'git commit -am "docs: notes"' } }).code, 2);
});

test('as a hook, a new file with a word from the private list is stopped, and the word is not shown', () => {
  const { dir } = repository();
  writeFileSync(join(dir, 'city.md'), 'I live in Springfield\n');
  const { code, said } = asHook(dir, bash('git add -A && git commit -m "docs: city"'));
  assert.equal(code, 2);
  assert.match(said, /a word from the denylist/);
  assert.ok(!/springfield/i.test(said));
});

test('as a hook, a push of commits made with a real address is stopped', () => {
  const { dir, git } = repository();
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  assert.equal(asHook(dir, bash('git push origin HEAD')).code, 0);
  git('config', 'user.email', 'jo.bloggs@bigcorp.com');
  writeFileSync(join(dir, 'a.md'), 'a\n');
  git('add', '-A');
  assert.equal(asHook(dir, bash('git commit -m "docs: a"')).code, 2);
  git('commit', '-q', '-m', 'docs: a');
  const { code, said } = asHook(dir, bash('git push origin HEAD'));
  assert.equal(code, 2);
  assert.match(said, /author's e-mail address is a real one/);
});

test('as a hook, a real co-author or a real address typed into the command is stopped', () => {
  const { dir } = repository();
  assert.equal(asHook(dir, bash('git commit --allow-empty -m "fix: x" -m "Co-authored-by: Jo <jo.bloggs@bigcorp.com>"')).code, 2);
  assert.equal(asHook(dir, bash('git commit --allow-empty -m "fix: x" -m "Co-authored-by: A Bot <noreply@example-vendor.com>"')).code, 0);
  assert.equal(asHook(dir, bash('gh pr create --title "feat: x" --body "ask jo.bloggs@bigcorp.com"')).code, 2);
  assert.equal(asHook(dir, bash('gh pr create --title "feat: x" --body "greetings from Springfield"')).code, 2);
  assert.equal(asHook(dir, bash('gh pr create --title "feat: x" --body "a hedgehog that sighs"')).code, 0);
});

test('as a hook, writing something personal into a file of the repository is stopped', () => {
  const { dir } = repository();
  mkdirSync(join(dir, 'ignored'));
  const write = (file, content) => asHook(dir, { tool_name: 'Write', tool_input: { file_path: file, content } });
  assert.equal(write(join(dir, 'notes.md'), 'the weather in Reykjavik').code, 0);
  assert.equal(write(join(dir, 'notes.md'), 'write to jo.bloggs@bigcorp.com').code, 2);
  assert.equal(write(join(dir, 'notes.md'), 'I live in Springfield').code, 2);
  assert.equal(asHook(dir, { tool_name: 'Edit', tool_input: { file_path: join(dir, 'notes.md'), old_string: 'a', new_string: 'jo.bloggs@bigcorp.com' } }).code, 2);
  // Taking something personal out is never stopped.
  assert.equal(asHook(dir, { tool_name: 'Edit', tool_input: { file_path: join(dir, 'notes.md'), old_string: 'jo.bloggs@bigcorp.com', new_string: 'someone' } }).code, 0);
  // The private list, an ignored file and a file outside the repository are not git's to publish.
  assert.equal(write(join(dir, '.pi-denylist'), 'Springfield\nBigCorp').code, 0);
  assert.equal(write(join(dir, 'ignored', 'scratch.md'), 'jo.bloggs@bigcorp.com').code, 0);
  assert.equal(write(join(tmpdir(), 'elsewhere.md'), 'jo.bloggs@bigcorp.com').code, 0);
});

test('as a hook, input that cannot be read does not stop anything', () => {
  const done = spawnSync(process.execPath, [script, '--hook'], { input: 'not json', encoding: 'utf8' });
  assert.equal(done.status, 0);
});
