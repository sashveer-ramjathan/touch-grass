import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import { contentSecurityPolicy, pageHtml } from '../html';
import { MAX_IMAGE_BYTES, readPicture } from '../image';
import { LIMIT_WINDOW_SECS, limitPath, loadState, looksLikeProgress, peekState, readLimit, saveState, saveStep, statePath } from '../state';
import { readSummary, statusText } from '../summary';

async function scratch(): Promise<string> {
  return mkdtemp(path.join(tmpdir(), 'touch-grass-test-'));
}

test('the state file is where the terminal app keeps it', () => {
  assert.equal(statePath({ APPDATA: 'C:\\Users\\me\\AppData\\Roaming' }, 'win32'), 'C:\\Users\\me\\AppData\\Roaming\\touch-grass\\state.json');
  assert.equal(statePath({ HOME: '/Users/me' }, 'darwin'), '/Users/me/Library/Application Support/touch-grass/state.json');
  assert.equal(statePath({ HOME: '/home/me' }, 'linux'), '/home/me/.local/state/touch-grass/state.json');
  assert.equal(statePath({ HOME: '/home/me', XDG_STATE_HOME: '/state' }, 'linux'), '/state/touch-grass/state.json');
});

test('TOUCHGRASS_STATE overrides the usual place, and an empty value does not', () => {
  assert.equal(statePath({ TOUCHGRASS_STATE: '/tmp/x.json', HOME: '/home/me' }, 'linux'), '/tmp/x.json');
  assert.equal(statePath({ TOUCHGRASS_STATE: '', HOME: '/home/me' }, 'linux'), '/home/me/.local/state/touch-grass/state.json');
});

test('no known folder means no state file', () => {
  assert.equal(statePath({}, 'win32'), undefined);
  assert.equal(statePath({}, 'linux'), undefined);
});

test('progress survives a save and a load, and leaves no temporary file', async () => {
  const dir = await scratch();
  const file = path.join(dir, 'nested', 'state.json');
  const progress = JSON.stringify({ version: 1, xp: 77 });
  await saveState(file, progress);
  await saveState(file, progress);
  assert.deepEqual(await loadState(file), { progress });
  assert.deepEqual(await readdir(path.dirname(file)), ['state.json']);
  await rm(dir, { recursive: true });
});

test('a missing file is a fresh start', async () => {
  const dir = await scratch();
  assert.deepEqual(await loadState(path.join(dir, 'state.json')), { progress: '' });
  await rm(dir, { recursive: true });
});

test('a file that is not progress is moved aside, not overwritten', async () => {
  const dir = await scratch();
  const file = path.join(dir, 'state.json');
  await writeFile(file, 'not json at all');
  const loaded = await loadState(file);
  assert.equal(loaded.progress, '');
  assert.match(loaded.problem ?? '', /moved to/);
  assert.equal(await readFile(`${file}.unreadable`, 'utf8'), 'not json at all');
  assert.deepEqual(await readdir(dir), ['state.json.unreadable']);
  await rm(dir, { recursive: true });
});

test('only a JSON object of a sensible size is saved', async () => {
  assert.equal(looksLikeProgress('{"xp":1}'), true);
  for (const bad of ['', '[]', '7', 'null', '{', undefined, { xp: 1 }, `{"x":"${'y'.repeat(2_000_000)}"}`]) {
    assert.equal(looksLikeProgress(bad), false);
  }
  const dir = await scratch();
  await assert.rejects(saveState(path.join(dir, 'state.json'), '[1,2]'));
  assert.deepEqual(await readdir(dir), []);
  await rm(dir, { recursive: true });
});

test('the page loads only from the extension and allows WebAssembly', () => {
  const policy = contentSecurityPolicy('vscode-webview://abc');
  assert.match(policy, /^default-src 'none';/);
  assert.match(policy, /script-src vscode-webview:\/\/abc 'wasm-unsafe-eval'/);
  assert.match(policy, /connect-src vscode-webview:\/\/abc https:\/\/api\.open-meteo\.com https:\/\/geocoding-api\.open-meteo\.com https:\/\/get\.geojs\.io(;|$)/);
  assert.doesNotMatch(policy, /'unsafe-inline'|'unsafe-eval'|\*|http:/);
  assert.equal(policy.match(/https:/g)?.length, 3);

  const html = pageHtml({ cspSource: 'vscode-webview://abc', styleUri: 'vscode-webview://abc/style.css', scriptUri: 'vscode-webview://abc/main.js?a=1&b="2"' });
  assert.match(html, /<div id="meadow"><\/div>/);
  assert.match(html, /src="vscode-webview:\/\/abc\/main\.js\?a=1&amp;b=&quot;2&quot;"/);
  assert.equal(html.match(/<script/g)?.length, 1);
});

test('the status bar shows level and streak once the meadow has reported them', () => {
  assert.equal(statusText(undefined).text, '$(sparkle) Touch grass');
  assert.equal(statusText({ level: 4, streak: 1, brushed: 4081 }).text, '$(sparkle) Lv 4 · 1 day');
  assert.equal(statusText({ level: 9, streak: 12, brushed: 0 }).text, '$(sparkle) Lv 9 · 12 days');
  assert.match(statusText({ level: 4, streak: 1, brushed: 4081 }).tooltip, /4,081 blades/);
});

test('a summary that is not three sensible numbers is ignored', () => {
  assert.deepEqual(readSummary({ level: 4.9, streak: 2, brushed: 10, extra: true }), { level: 4, streak: 2, brushed: 10 });
  for (const bad of [undefined, null, 'x', {}, { level: 1, streak: 1 }, { level: '1', streak: 1, brushed: 1 }, { level: -1, streak: 1, brushed: 1 }, { level: NaN, streak: 1, brushed: 1 }]) {
    assert.equal(readSummary(bad), undefined);
  }
});

test('progress another host saved is folded in before it is overwritten', async () => {
  const mine = '{"xp":5}';
  const theirs = '{"xp":9}';
  // Nothing on disk yet, or only what this window last wrote: write.
  assert.equal(saveStep(mine, '', ''), 'write');
  assert.equal(saveStep(mine, '{"xp":4}', '{"xp":4}'), 'write');
  // Nothing new to write.
  assert.equal(saveStep(mine, mine, mine), 'skip');
  // The file changed under this window: merge first, whatever is wanted.
  assert.equal(saveStep(mine, theirs, '{"xp":4}'), 'merge');
  assert.equal(saveStep(mine, theirs, ''), 'merge');

  const dir = await scratch();
  const file = path.join(dir, 'state.json');
  assert.equal(await peekState(file), '');
  await saveState(file, theirs);
  assert.equal(await peekState(file), theirs);
  await writeFile(file, 'not progress');
  assert.equal(await peekState(file), '');
  await rm(dir, { recursive: true });
});

test('a Claude limit counts only while its note is fresh', async () => {
  const dir = await scratch();
  const file = path.join(dir, 'state.json');
  const reached = 1_800_000_000;
  assert.equal(limitPath(file), path.join(dir, 'claude-limit'));
  assert.equal(await readLimit(file, reached + 10), 0, 'no note');
  await writeFile(limitPath(file), `${reached}
`);
  assert.equal(await readLimit(file, reached + 10), reached);
  assert.equal(await readLimit(file, reached + LIMIT_WINDOW_SECS), 0, 'stale');
  assert.equal(await readLimit(file, reached - 3600), 0, 'from the future');
  for (const bad of ['', 'soon', '-5', '1e9', '18000000001800000000']) {
    await writeFile(limitPath(file), bad);
    assert.equal(await readLimit(file, reached + 10), 0, bad);
  }
  await rm(dir, { recursive: true });
});

test('a picture from the meadow is saved only if it is a PNG with a plain name', () => {
  // The eight bytes a PNG starts with, then "the rest of a picture".
  const data = 'iVBORw0KGgp0aGUgcmVzdCBvZiBhIHBpY3R1cmU=';
  const picture = readPicture({ type: 'image', name: 'touch-grass-week-to-10-december-2026.png', data });
  assert.equal(picture?.name, 'touch-grass-week-to-10-december-2026.png');
  assert.equal(picture?.bytes.length, 29);
  assert.equal(picture?.bytes[1], 0x50);

  for (const name of ['../x.png', 'C:\\x.png', 'x/y.png', 'x.exe', '.png', 'a b.png', 'x.png.exe', '', 7, undefined]) {
    assert.equal(readPicture({ name, data }), undefined, String(name));
  }
  const text = Buffer.from('<svg onload=alert(1)>').toString('base64');
  for (const bad of [text, '', 'not base64!', `${data}\n<script>`, 7, undefined]) {
    assert.equal(readPicture({ name: 'x.png', data: bad }), undefined, String(bad).slice(0, 20));
  }
  const huge = Buffer.concat([Buffer.from(data, 'base64'), Buffer.alloc(MAX_IMAGE_BYTES)]).toString('base64');
  assert.equal(readPicture({ name: 'x.png', data: huge }), undefined, 'too large');
});
