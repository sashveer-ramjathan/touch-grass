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

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
