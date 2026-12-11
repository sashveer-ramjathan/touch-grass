#!/usr/bin/env node
// Looks for personal details before they reach a public repository: a real e-mail address on a
// commit or in a file, a home folder path with someone's user name in it, a pasted token, and any
// word a contributor has listed for themselves in .pi-denylist (which git ignores).
//
//   node scripts/check-pi.mjs                what is staged, and the identity git would commit with
//   node scripts/check-pi.mjs --range A..B   the commits in a range: who made them, what they add
//   node scripts/check-pi.mjs --all          every tracked file, and every commit on this branch
//   node scripts/check-pi.mjs --text LABEL   text on standard input: a pull request's title or body
//   node scripts/check-pi.mjs --hook         as a Claude Code hook: checks before git commit, git
//                                            push, gh commands that post text to GitHub, and
//                                            before a file in the repository is written
//
// The words to look for come from .pi-denylist and from the PI_DENYLIST environment variable (one a
// line), which is how CI is given them as a secret without their being written down in public.
//
// It exits 1 when it finds something (2 as a hook, which stops the command). It never prints what
// it found in full, and never prints a denylist word at all, so its own output is safe to paste.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Addresses that say nothing about a person. */
const SAFE_EMAIL = [
  /@users\.noreply\.github\.com$/i,
  /^(noreply|no-reply|donotreply|do-not-reply)@/i,
  /^git@/i,
  // Dependabot signs its commits off with GitHub's own public address.
  /^support@github\.com$/i,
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
    if (lower.includes(word)) finds.push({ rule: 'a word from the denylist', found: 'hidden' });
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
        if (file.toLowerCase().includes(word)) problems.push({ where: file, rule: 'a file name with a word from the denylist', found: 'hidden' });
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

/** The format that gives scanPeople its rows: hash, then each person's name and address. */
export const PEOPLE = '--format=%H%x1f%an%x1f%ae%x1f%cn%x1f%ce';

/**
 * What is wrong with the people recorded on some commits: an address that is a real one, or a
 * name with a denylist word in it. `log` is the output of git log with the PEOPLE format.
 */
export function scanPeople(log, denylist = []) {
  const problems = [];
  for (const row of log.split('\n').filter(Boolean)) {
    const [sha, authorName, author, committerName, committer] = row.split('\x1f');
    const where = `commit ${sha.slice(0, 7)}`;
    for (const [who, name, address] of [['author', authorName, author], ['committer', committerName, committer]]) {
      if (address && !safeEmail(address)) {
        problems.push({ where, rule: `the ${who}'s e-mail address is a real one`, found: mask(address) });
      }
      const lower = (name ?? '').toLowerCase();
      if (denylist.some((word) => lower.includes(word))) {
        problems.push({ where, rule: `the ${who}'s name has a word from the denylist`, found: 'hidden' });
      }
    }
  }
  return problems;
}

/** What is wrong with some loose text, such as a pull request's title or body. */
export function scanText(text, label, denylist = []) {
  const problems = [];
  String(text).split(/\r?\n/).forEach((line, index) => {
    for (const find of scanLine(line, denylist)) problems.push({ where: `${label}, line ${index + 1}`, ...find });
  });
  return problems;
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
const tryGit = (...args) => {
  try { return git(...args); } catch { return ''; }
};

function denylist() {
  const top = tryGit('rev-parse', '--show-toplevel').trim();
  const file = `${top || '.'}/.pi-denylist`;
  const mine = existsSync(file) ? readDenylist(readFileSync(file, 'utf8')) : [];
  return [...new Set([...mine, ...readDenylist(process.env.PI_DENYLIST ?? '')])];
}

function identity(words = []) {
  const problems = [];
  const address = tryGit('config', 'user.email').trim();
  if (!address || !safeEmail(address)) {
    problems.push({
      where: 'git config user.email',
      rule: address ? 'git would sign your commits with a real e-mail address' : 'git has no e-mail address set for this repository',
      found: address ? mask(address) : '(none)',
    });
  }
  const name = tryGit('config', 'user.name').trim().toLowerCase();
  if (words.some((word) => name.includes(word))) {
    problems.push({ where: 'git config user.name', rule: 'git would sign your commits with a name from the denylist', found: 'hidden' });
  }
  return problems;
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
    return { problems: [...identity(words), ...problems], pictures };
  }
  if (mode === 'worktree') {
    // What "git add" or "git commit -a" would take: every change since the last commit, and new files.
    const { problems, pictures } = scanDiff(tryGit('diff', 'HEAD', '--no-color', '-U0'), words);
    for (const file of tryGit('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean)) {
      if (PICTURE.test(file)) pictures.push(file);
      if (SKIPPED.test(file) || !existsSync(file) || statSync(file).size > 2_000_000) continue;
      problems.push(...scanText(readFileSync(file, 'utf8'), file, words).map((p) => ({ ...p, where: p.where.replace(', line ', ':') })));
    }
    return { problems: [...identity(words), ...problems], pictures };
  }
  if (mode === 'range') {
    const { problems, pictures } = scanDiff(tryGit('log', '-p', '--no-color', '-U0', '--format=', range), words);
    return { problems: [...scanPeople(tryGit('log', PEOPLE, range), words), ...messages(range, words), ...problems], pictures };
  }
  // Everything: each tracked file as it is now, and everyone on this branch's commits.
  const problems = [...scanPeople(tryGit('log', PEOPLE, 'HEAD'), words), ...messages('HEAD', words)];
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

/** Which kind of command a shell line is, as far as publishing goes. */
export function kindOf(command) {
  const commits = /\bgit\b[^|;&]*\bcommit\b/.test(command);
  const pushes = /\bgit\b[^|;&]*\bpush\b/.test(command);
  const adds = /\bgit\b[^|;&]*\badd\b/.test(command) || /\bcommit\b[^|;&]*\s-[a-zA-Z]*a[a-zA-Z]*\b/.test(command) || /\bcommit\b[^|;&]*--all\b/.test(command);
  const posts = /\bgh\s+(pr|issue|release|gist|repo)\s+(create|edit|comment|review|merge|close)\b/.test(command) || /\bgh\s+api\b[^|;&]*(-X|--method)\s*(POST|PATCH|PUT)\b/i.test(command);
  return { commits, pushes, adds, posts };
}

/** The folder a command changes to before it does anything, if it starts with "cd somewhere &&". */
export function leadingCd(command) {
  const found = /^\s*cd\s+(?:"([^"]+)"|'([^']+)'|([^\s;&|]+))\s*(?:&&|;)/.exec(command);
  return found ? (found[1] ?? found[2] ?? found[3]) : null;
}

/** A path as this program's own system writes it: Git Bash on Windows says /c/work for C:/work. */
export function native(path, platform = process.platform) {
  if (platform !== 'win32') return path;
  return path.replace(/^\/([a-zA-Z])(?=\/|$)/, (_all, drive) => `${drive.toUpperCase()}:`);
}

/** The text a file-writing tool is about to put in a file. */
export function written(toolInput = {}) {
  const parts = [toolInput.content, toolInput.new_string, toolInput.new_source];
  for (const edit of Array.isArray(toolInput.edits) ? toolInput.edits : []) parts.push(edit?.new_string);
  return parts.filter((part) => typeof part === 'string').join('\n');
}

/** Before a file is written: what is about to go into it, if the file is one git would publish. */
function hookForFile(input, root) {
  const file = String(input?.tool_input?.file_path ?? input?.tool_input?.notebook_path ?? '');
  if (!file) return 0;
  const inside = relative(root, resolve(root, native(file))).replaceAll('\\', '/');
  // Outside the repository, the private word list itself, files that are never read, and files git ignores.
  if (!inside || inside.startsWith('..') || isAbsolute(inside)) return 0;
  if (inside === '.pi-denylist' || SKIPPED.test(inside)) return 0;
  try {
    execFileSync('git', ['check-ignore', '-q', inside], { stdio: 'ignore' });
    return 0;
  } catch { /* not ignored (or not a repository): look at it */ }
  return report({ problems: scanText(written(input.tool_input), inside, denylist()), pictures: [] }) ? 2 : 0;
}

/** Before a shell command: only a commit, a push and a post to GitHub are looked at. */
function hookForCommand(input) {
  const command = String(input?.tool_input?.command ?? '');
  const kind = kindOf(command);
  if (!kind.commits && !kind.pushes && !kind.posts) return 0;
  // Work where the command will: any "cd there &&" the command opens with.
  const folder = leadingCd(command);
  if (folder) {
    try { process.chdir(native(folder)); } catch { /* a folder that is not there is the command's problem */ }
  }
  const words = denylist();
  const problems = scanText(command, 'the command itself', words);
  const pictures = [];
  if (tryGit('rev-parse', '--is-inside-work-tree').trim()) {
    const parts = [];
    if (kind.commits) parts.push(check(kind.adds ? 'worktree' : 'staged'));
    if (kind.pushes) parts.push(check('range', tryGit('rev-parse', '--abbrev-ref', '@{upstream}').trim() ? '@{upstream}..HEAD' : 'origin/main..HEAD'));
    for (const part of parts) {
      problems.push(...part.problems);
      pictures.push(...part.pictures);
    }
  }
  return report({ problems, pictures: [...new Set(pictures)] }) ? 2 : 0;
}

/**
 * As a Claude Code PreToolUse hook. It reads the tool call on standard input and exits 2, with the
 * reason on standard error, to stop it. A shell command is stopped when it is a git commit, a git
 * push or a gh command that posts text and something personal would go with it; a file write is
 * stopped when the text being written holds something personal. Everything else passes untouched.
 * If the check itself breaks, the call is stopped too: a check that fails open protects nothing.
 */
function hook() {
  let input = {};
  try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { return 0; }
  try {
    const root = native(process.env.CLAUDE_PROJECT_DIR || input?.cwd || process.cwd());
    try { process.chdir(root); } catch { /* stay where we are */ }
    const tool = input?.tool_name ?? 'Bash';
    if (tool === 'Bash' || tool === 'PowerShell') return hookForCommand(input);
    if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(tool)) return hookForFile(input, process.cwd());
    return 0;
  } catch (error) {
    console.error(`check-pi: the check itself failed (${error?.message ?? error}), so this was stopped. Run "node scripts/check-pi.mjs" to see why.`);
    return 2;
  }
}

function main(args) {
  if (args.includes('--hook')) return hook();
  if (args.includes('--all')) return report(check('all'));
  const text = args.indexOf('--text');
  if (text >= 0) return report({ problems: scanText(readFileSync(0, 'utf8'), args[text + 1] ?? 'the text', denylist()), pictures: [] });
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
