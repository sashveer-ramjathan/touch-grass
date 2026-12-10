#!/usr/bin/env node
// Looks for personal details before they reach a public repository: a real e-mail address on a
// commit or in a file, a home folder path with someone's user name in it, a pasted token, and any
// word a contributor has listed for themselves in .pi-denylist (which git ignores).
//
//   node scripts/check-pi.mjs                what is staged, and the identity git would commit with
//   node scripts/check-pi.mjs --range A..B   the commits in a range: who made them, what they add
//   node scripts/check-pi.mjs --all          every tracked file, and every commit on this branch
//   node scripts/check-pi.mjs --hook         as a Claude Code hook: checks before git commit or push
//
// It exits 1 when it finds something (2 as a hook, which stops the command). It never prints what
// it found in full, so its own output is safe to paste.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Addresses that say nothing about a person. */
const SAFE_EMAIL = [
  /@users\.noreply\.github\.com$/i,
  /^noreply@github\.com$/i,
  /^git@/i,
  /@(example|test|localhost)\.(com|org|net|invalid)$/i,
  /@example$/i,
];

/** Folder names that stand for "whoever you are", not for somebody. */
const ANYBODY = new Set([
  'runner', 'runneradmin', 'user', 'username', 'you', 'your-name', 'yourname', 'name', 'me', 'someone',
  'public', 'default', 'shared', 'root', 'node', 'vscode', 'gradle', 'circleci', 'jovyan', 'ubuntu',
]);

/** Generated files full of things that look like addresses, and this check's own made-up examples. */
const SKIPPED = /(^|\/)(Cargo\.lock|package-lock\.json|gradle-wrapper\.jar|gradlew(\.bat)?|scripts\/tests\/check-pi\.test\.mjs)$|\.(png|jpg|jpeg|gif|webp|ico|wasm|jar|zip|vsix|svg)$/i;
const PICTURE = /\.(png|jpg|jpeg|gif|webp)$/i;

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const HOME = /(?:[A-Za-z]:[\\/]+Users[\\/]+|\/Users\/|\/home\/)([A-Za-z0-9._-]+)/g;
const TOKEN = /\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|gh[ousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|xox[abprs]-[A-Za-z0-9-]{10,}|sk-ant-[A-Za-z0-9_-]{10,})\b|-----BEGIN [A-Z ]*PRIVATE KEY-----/g;

/** Shows enough of a find to locate it, and no more. */
export function mask(text) {
  if (text.length <= 4) return '*'.repeat(text.length);
  return `${text.slice(0, 2)}${'*'.repeat(Math.min(text.length - 4, 12))}${text.slice(-2)}`;
}

export const safeEmail = (address) => SAFE_EMAIL.some((pattern) => pattern.test(address));

/** The words a contributor never wants published: one a line, `#` starts a comment. */
export function readDenylist(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => line.toLowerCase());
}

/**
 * What is wrong with one line of text.
 * @param {string} line
 * @param {string[]} denylist lower-cased words
 * @returns {{rule: string, found: string}[]}
 */
export function scanLine(line, denylist = []) {
  const finds = [];
  for (const [address] of line.matchAll(EMAIL)) {
    if (!safeEmail(address)) finds.push({ rule: 'an e-mail address', found: mask(address) });
  }
  for (const [, name] of line.matchAll(HOME)) {
    const plain = name.toLowerCase();
    if (!ANYBODY.has(plain) && !/^[.$%<{]/.test(name) && plain !== '...') {
      finds.push({ rule: 'a home folder with a user name in it', found: mask(name) });
    }
  }
  for (const [token] of line.matchAll(TOKEN)) finds.push({ rule: 'what looks like a secret', found: mask(token) });
  const lower = line.toLowerCase();
  for (const word of denylist) {
    if (lower.includes(word)) finds.push({ rule: 'a word from your .pi-denylist', found: mask(word) });
  }
  return finds;
}

/**
 * Reads a unified diff and scans the lines it adds.
 * @param {string} diff
 * @param {string[]} denylist
 */
export function scanDiff(diff, denylist = []) {
  const problems = [];
  const pictures = [];
  let file = '';
  let line = 0;
  for (const text of diff.split('\n')) {
    if (text.startsWith('+++ ')) {
      file = text.slice(4).replace(/^b\//, '');
      if (PICTURE.test(file)) pictures.push(file);
      for (const word of denylist) {
        if (file.toLowerCase().includes(word)) problems.push({ where: file, rule: 'a file name with a word from your .pi-denylist', found: mask(word) });
      }
    } else if (text.startsWith('@@')) {
      line = Number(/\+(\d+)/.exec(text)?.[1] ?? 1) - 1;
    } else if (text.startsWith('+')) {
      line += 1;
      if (file === '/dev/null' || SKIPPED.test(file)) continue;
      for (const find of scanLine(text.slice(1), denylist)) problems.push({ where: `${file}:${line}`, ...find });
    } else if (!text.startsWith('-')) {
      line += 1;
    }
  }
  return { problems, pictures: [...new Set(pictures)] };
}

/** What is wrong with the people recorded on some commits. `log` is lines of "sha|author|committer". */
export function scanPeople(log) {
  const problems = [];
  for (const row of log.split('\n').filter(Boolean)) {
    const [sha, author, committer] = row.split('|');
    for (const [who, address] of [['author', author], ['committer', committer]]) {
      if (address && !safeEmail(address)) {
        problems.push({ where: `commit ${sha.slice(0, 7)}`, rule: `the ${who}'s e-mail address is a real one`, found: mask(address) });
      }
    }
  }
  return problems;
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
const tryGit = (...args) => {
  try { return git(...args); } catch { return ''; }
};

function denylist() {
  const top = tryGit('rev-parse', '--show-toplevel').trim();
  const file = `${top || '.'}/.pi-denylist`;
  return existsSync(file) ? readDenylist(readFileSync(file, 'utf8')) : [];
}

function identity() {
  const address = tryGit('config', 'user.email').trim();
  if (address && safeEmail(address)) return [];
  return [{
    where: 'git config user.email',
    rule: address ? 'git would sign your commits with a real e-mail address' : 'git has no e-mail address set for this repository',
    found: address ? mask(address) : '(none)',
  }];
}

function messages(range, words) {
  const problems = [];
  for (const row of tryGit('log', '--format=%H%x00%B%x01', range).split('\x01')) {
    const [sha, body] = row.trim().split('\x00');
    if (!sha || !body) continue;
    for (const text of body.split('\n')) {
      for (const find of scanLine(text, words)) problems.push({ where: `message of commit ${sha.slice(0, 7)}`, ...find });
    }
  }
  return problems;
}

function check(mode, range) {
  const words = denylist();
  if (mode === 'staged') {
    const { problems, pictures } = scanDiff(tryGit('diff', '--cached', '--no-color', '-U0'), words);
    return { problems: [...identity(), ...problems], pictures };
  }
  if (mode === 'range') {
    const { problems, pictures } = scanDiff(tryGit('log', '-p', '--no-color', '-U0', '--format=', range), words);
    return { problems: [...scanPeople(tryGit('log', '--format=%H|%ae|%ce', range)), ...messages(range, words), ...problems], pictures };
  }
  // Everything: each tracked file as it is now, and everyone on this branch's commits.
  const problems = [...scanPeople(tryGit('log', '--format=%H|%ae|%ce', 'HEAD')), ...messages('HEAD', words)];
  for (const file of git('ls-files').split('\n').filter(Boolean)) {
    if (SKIPPED.test(file) || !existsSync(file)) continue;
    readFileSync(file, 'utf8').split('\n').forEach((text, index) => {
      for (const find of scanLine(text, words)) problems.push({ where: `${file}:${index + 1}`, ...find });
    });
  }
  return { problems, pictures: [] };
}

const FIX = `
How to fix it:
  an e-mail on a commit   git config user.email "<id>+<login>@users.noreply.github.com"
                          (GitHub: Settings, Emails shows yours), then for commits already made:
                          git rebase -r <base> --exec "git commit --amend --reset-author --no-edit"
  something in a file     take it out, or use a stand-in: ~ or $HOME, you@example.com, Reykjavik
  a false alarm           say so in the pull request; do not weaken the check to get past it
Nothing above was printed in full. See .claude/skills/pi-check/SKILL.md.`;

function report({ problems, pictures }, out = console.error) {
  for (const picture of pictures) {
    out(`look at ${picture} before publishing it: a picture can show a name, a path or a city that this check cannot read`);
  }
  if (!problems.length) return 0;
  out(`\ncheck-pi: ${problems.length} thing${problems.length === 1 ? '' : 's'} that should not be published:`);
  for (const { where, rule, found } of problems.slice(0, 40)) out(`  ${where}: ${rule} (${found})`);
  if (problems.length > 40) out(`  ... and ${problems.length - 40} more`);
  out(FIX);
  return 1;
}

/** As a Claude Code PreToolUse hook: only git commit and git push are looked at. */
function hook() {
  let input = {};
  try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { return 0; }
  const command = String(input?.tool_input?.command ?? '');
  if (!/\bgit\b[^|;&]*\b(commit|push)\b/.test(command)) return 0;
  if (!tryGit('rev-parse', '--is-inside-work-tree').trim()) return 0;
  const found = /\bpush\b/.test(command) && !/\bcommit\b/.test(command)
    ? check('range', tryGit('rev-parse', '--abbrev-ref', '@{upstream}').trim() ? '@{upstream}..HEAD' : 'origin/main..HEAD')
    : check('staged');
  return report(found) ? 2 : 0;
}

function main(args) {
  if (args.includes('--hook')) return hook();
  if (args.includes('--all')) return report(check('all'));
  const at = args.indexOf('--range');
  if (at >= 0) {
    if (!args[at + 1]) { console.error('check-pi: --range needs a range, such as origin/main..HEAD'); return 1; }
    return report(check('range', args[at + 1]));
  }
  return report(check('staged'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const code = main(process.argv.slice(2));
  if (code === 0 && !process.argv.includes('--hook')) console.log('check-pi: nothing personal found');
  process.exit(code);
}
