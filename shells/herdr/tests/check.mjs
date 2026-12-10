// Checks the Herdr mod without Herdr: its manifest, that its files parse, that the icons it names
// exist, and that the numbers it works out agree with the simulation core's source.
//
//   node shells/herdr/tests/check.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const herdr = join(dirname(fileURLToPath(import.meta.url)), '..');
const mod = join(herdr, 'touch-grass');
const repo = join(herdr, '..', '..');
const read = (...parts) => readFileSync(join(...parts), 'utf8');

// The manifest.
const manifest = JSON.parse(read(mod, 'mod.json'));
assert.equal(manifest.place, 'none', 'the mod must not dock itself into anyone\'s layout');
assert.ok(manifest.title);
for (const entry of manifest.palette) {
  assert.ok(entry.title.startsWith('Touch Grass: '), entry.title);
  assert.ok(['pane.split', 'mod.open'].includes(entry.command), entry.command);
  if (entry.command === 'mod.open') assert.equal(entry.args.name, 'touch-grass');
  if (entry.command === 'pane.split') assert.deepEqual(entry.args.argv, ['touchgrass']);
}

// The files parse as modules (Node will not run them: they import Herdr's own modules), and the
// icons they name are there.
const scratch = mkdtempSync(join(tmpdir(), 'touch-grass-herdr-'));
try {
  for (const file of readdirSync(mod).filter((name) => name.endsWith('.js'))) {
    copyFileSync(join(mod, file), join(scratch, file.replace(/\.js$/, '.mjs')));
    execFileSync(process.execPath, ['--check', join(scratch, file.replace(/\.js$/, '.mjs'))], { stdio: 'pipe' });
  }
  const main = read(mod, 'main.js');
  const icons = [...main.matchAll(/ICON\("([\w-]+)"\)/g)].map(([, name]) => name);
  assert.ok(icons.length >= 2);
  for (const icon of icons) assert.ok(existsSync(join(mod, 'icons', `${icon}.svg`)), `icons/${icon}.svg is named but missing`);

  // The install script copies every file of the mod, and takes them out again. PATH is cut down
  // so that it does not find Herdr and check the copy: this test is about the copying.
  const slashes = (path) => path.replace(/\\/g, '/');
  const home = join(scratch, 'herdr-home');
  mkdirSync(join(home, 'mods'), { recursive: true });
  // Herdr writes jsconfig.json and its type files beside a mod it checks: those are not the mod's.
  const listed = (dir) => readdirSync(dir, { recursive: true }).map((name) => slashes(String(name)))
    .filter((name) => name !== 'jsconfig.json' && !name.endsWith('.d.ts')).sort();
  // On Windows the shell is Git's, and its folder holds the few tools the script needs.
  const tools = process.platform === 'win32'
    ? (process.env.PATH ?? '').split(delimiter).find((dir) => existsSync(join(dir, 'sh.exe')))
    : '/usr/bin:/bin';
  assert.ok(tools, 'no sh on the PATH to run install.sh with');
  const install = (...args) => execFileSync(process.platform === 'win32' ? join(tools, 'sh.exe') : 'sh', [slashes(join(herdr, 'install.sh')), ...args], {
    env: { ...process.env, HERDR_APP_HOME: slashes(home), PATH: tools }, stdio: 'pipe',
  });
  install();
  assert.deepEqual(listed(join(home, 'mods', 'touch-grass')), listed(mod), 'install.sh did not copy the mod as it is');
  install('--remove');
  assert.deepEqual(listed(join(home, 'mods')), []);

  const stats = await import(pathToFileURL(join(scratch, 'stats.mjs')).href);

  // Against the core's source: the regions, the badges and the level curve.
  const slugs = [...read(repo, 'crates', 'grass-core', 'src', 'region.rs').matchAll(/r\(Id::\w+, "([a-z]+)"/g)].map(([, slug]) => slug);
  assert.equal(slugs.length, 12);
  assert.deepEqual(Object.keys(stats.PLACES), slugs, 'the regions differ from crates/grass-core/src/region.rs');
  const progress = read(repo, 'crates', 'grass-core', 'src', 'progress.rs');
  assert.equal(stats.BADGES, Number(/pub const ALL: \[Badge; (\d+)\]/.exec(progress)?.[1]), 'the badge count differs from the core');
  assert.match(progress, /60 \* \(n - 1\) \* n \/ 2/, 'the core\'s level curve changed: update levelOf');
  const xpForLevel = (n) => (60 * (n - 1) * n) / 2;
  for (let level = 1; level <= 40; level++) {
    assert.equal(stats.levelOf(xpForLevel(level)).level, level);
    assert.equal(stats.levelOf(xpForLevel(level + 1) - 1).level, level);
  }
  assert.equal(stats.levelOf(90).part, 0.25, 'level 2 runs from 60 to 180');
  assert.equal(stats.LIMIT_WINDOW_SECS, 5 * 60 * 60);

  // Where the progress file is.
  assert.equal(stats.stateDir('C:\\Users\\me', 'windows'), 'C:/Users/me/AppData/Roaming/touch-grass');
  assert.equal(stats.stateDir('C:\\Users\\me\\'), 'C:/Users/me/AppData/Roaming/touch-grass');
  assert.equal(stats.stateDir('/Users/me'), '/Users/me/Library/Application Support/touch-grass');
  assert.equal(stats.stateDir('/home/me'), '/home/me/.local/state/touch-grass');

  // The limit note.
  const reached = 1_800_000_000;
  assert.equal(stats.readLimit(`${reached}\n`, reached + 10), reached);
  assert.equal(stats.readLimit(`${reached}`, reached + stats.LIMIT_WINDOW_SECS), 0, 'stale');
  assert.equal(stats.readLimit(`${reached}`, reached - 3600), 0, 'from the future');
  for (const bad of [null, undefined, '', 'soon', '-5', '1e9']) assert.equal(stats.readLimit(bad, reached + 10), 0, String(bad));

  // What the panel says.
  assert.equal(stats.parseProgress(''), null);
  assert.equal(stats.parseProgress('[1]'), null);
  assert.equal(stats.parseProgress('{'), null);
  const day = 20_800;
  const noon = (day + 0.5) * 86_400_000;
  const saved = stats.parseProgress(JSON.stringify({
    xp: 700, brushed: 12_345, breaths: 3, streak: 4, best_streak: 9, last_day: day, last_region: 'mara',
    stamps: ['alps', 'cape'], badges: ['deep-breath'], visited: ['alps', 'cape', 'mara'], mastered: ['alps'], breaks: 1,
    daily: { day, done: ['brush', 'travel'] },
  }));
  const today = stats.summary(saved, noon);
  assert.equal(today.level, 5);
  assert.equal(today.mood, 'today');
  assert.equal(today.streak, '4 days · touched today');
  assert.deepEqual(today.tiles.map(([, value]) => value), ['12,345', '3', '2 of 12', '1 of 13', '3 of 12', '2 of 3']);
  assert.deepEqual(today.lines, ['Best streak: 9 days', '1 region mastered', '1 break taken at a Claude limit', 'Last in the Maasai Mara']);
  const tomorrow = stats.summary(saved, noon + 86_400_000);
  assert.equal(tomorrow.streak, '4 days · not yet today');
  assert.equal(tomorrow.tiles.at(-1)[1], '0 of 3', 'yesterday\'s quests are not today\'s');
  const later = stats.summary(saved, noon + 3 * 86_400_000);
  assert.equal(later.mood, 'gone');
  assert.equal(later.streak, 'Not touched lately');
  // A file with nothing in it yet, and one with nonsense, still describe themselves.
  const empty = stats.summary({}, noon);
  assert.equal(empty.level, 1);
  assert.deepEqual(empty.tiles.map(([, value]) => value), ['0', '0', '0 of 12', '0 of 13', '0 of 12', '0 of 3']);
  assert.equal(stats.summary({ xp: 'lots', streak: -3, stamps: 7, last_region: 'atlantis' }, noon).level, 1);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
console.log('the Herdr mod agrees with the core: 12 regions, 13 badges');
