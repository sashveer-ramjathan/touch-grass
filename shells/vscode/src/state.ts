// Where progress is kept between sessions. The terminal app keeps it in the same file, in the same
// way (crates/grass-tui/src/store.rs), so both hosts show one level and one streak.

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import * as path from 'node:path';

/** Saved progress is a few hundred bytes. Anything far larger is not progress. */
const MAX_BYTES = 1024 * 1024;

type Env = Record<string, string | undefined>;

/**
 * The state file: `TOUCHGRASS_STATE` if set, otherwise the platform's usual place for app data.
 * Undefined when the environment does not say where that is.
 */
export function statePath(env: Env = process.env, platform: string = process.platform): string | undefined {
  const get = (name: string) => env[name] || undefined;
  const join = platform === 'win32' ? path.win32.join : path.posix.join;
  const given = get('TOUCHGRASS_STATE');
  if (given) return given;
  let base: string | undefined;
  if (platform === 'win32') {
    base = get('APPDATA');
  } else if (platform === 'darwin') {
    const home = get('HOME');
    base = home && join(home, 'Library', 'Application Support');
  } else {
    const home = get('HOME');
    base = get('XDG_STATE_HOME') ?? (home && join(home, '.local', 'state'));
  }
  return base && join(base, 'touch-grass', 'state.json');
}

/** True if `text` could be saved progress: a JSON object of a sensible size. */
export function looksLikeProgress(text: unknown): text is string {
  if (typeof text !== 'string' || text.length === 0 || text.length > MAX_BYTES) return false;
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  } catch {
    return false;
  }
}

/**
 * Loads saved progress as text. A missing file is a fresh start (an empty string). A file that is
 * not progress is moved aside, not overwritten, and `problem` says what happened.
 */
export async function loadState(file: string): Promise<{ progress: string; problem?: string }> {
  let text: string;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { progress: '' };
    return { progress: '', problem: `Could not read ${file}: ${message(error)}` };
  }
  if (looksLikeProgress(text)) return { progress: text };
  const aside = `${file}.unreadable`;
  try {
    await rename(file, aside);
    return { progress: '', problem: `Saved progress was not readable. It was moved to ${aside}.` };
  } catch (error) {
    return { progress: '', problem: `Saved progress was not readable, and it could not be moved aside: ${message(error)}` };
  }
}

/** Saves progress by writing a new file and swapping it in, so a crash cannot leave half a file. */
export async function saveState(file: string, progress: string): Promise<void> {
  if (!looksLikeProgress(progress)) throw new Error('refusing to save something that is not progress');
  await mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.tmp`;
  await writeFile(temp, progress, 'utf8');
  await rename(temp, file);
}

/** The saved progress as it is on disk now, or '' if there is none that can be read. */
export async function peekState(file: string): Promise<string> {
  try {
    const text = await readFile(file, 'utf8');
    return looksLikeProgress(text) ? text : '';
  } catch {
    return '';
  }
}

/**
 * What to do with progress a meadow wants saved. `disk` is what the file holds now and `known` is
 * what this window last read from it or wrote to it. If they differ, another host (the terminal
 * app, another window) has saved since: the meadow must fold that in first, or it would be lost.
 */
export function saveStep(wanted: string, disk: string, known: string): 'merge' | 'write' | 'skip' {
  if (disk && disk !== known) return 'merge';
  return wanted === disk ? 'skip' : 'write';
}

/** A usage limit lasts at most five hours: an older note of one is stale. */
export const LIMIT_WINDOW_SECS = 5 * 60 * 60;

/** Where the Claude Code plugin notes that a usage limit was reached: next to the state file. */
export function limitPath(file: string): string {
  return path.join(path.dirname(file), 'claude-limit');
}

/**
 * When the usage limit that is running now was reached, in seconds since 1970, as the Claude Code
 * plugin noted it. 0 if there is no note, or it is stale, or it is not a time.
 */
export async function readLimit(file: string, now: number = Date.now() / 1000): Promise<number> {
  try {
    const text = (await readFile(limitPath(file), 'utf8')).trim();
    const when = /^\d{1,12}$/.test(text) ? Number(text) : 0;
    return when > 0 && when <= now + 60 && now - when < LIMIT_WINDOW_SECS ? when : 0;
  } catch {
    return 0;
  }
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
