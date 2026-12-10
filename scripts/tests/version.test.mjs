// Tests for scripts/version.mjs. Run from the top of the repository: node --test scripts/tests/version.test.mjs

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PLACES, find, put, valid } from '../version.mjs';

test('every place is found in the real files, and they all agree', () => {
  const versions = PLACES.map((place) => [place.what, find(readFileSync(place.file, 'utf8'), place.pattern)]);
  for (const [what, version] of versions) assert.ok(version && valid(version), `${what}: ${version}`);
  assert.equal(new Set(versions.map(([, version]) => version)).size, 1, JSON.stringify(versions));
});

test('writing a version changes that place and nothing else', () => {
  for (const place of PLACES) {
    const before = readFileSync(place.file, 'utf8');
    const after = put(before, place.pattern, '9.8.7', place.what);
    assert.equal(find(after, place.pattern), '9.8.7', place.what);
    assert.equal(after.length - before.length, '9.8.7'.length - find(before, place.pattern).length, place.what);
    // Putting the old one back gives the file exactly as it was.
    assert.equal(put(after, place.pattern, find(before, place.pattern)), before, place.what);
  }
});

test('the workspace pattern does not take a dependency version for the workspace', () => {
  const toml = '[workspace.package]\nedition = "2024"\nversion = "1.2.3"\n\n[workspace.dependencies]\nserde = { version = "1" }\n';
  assert.equal(find(toml, PLACES[0].pattern), '1.2.3');
  assert.match(put(toml, PLACES[0].pattern, '2.0.0'), /serde = \{ version = "1" \}/);
});

test('a lock file entry is matched by its crate, not by the one before it', () => {
  const lock = '[[package]]\nname = "grass-core"\nversion = "0.1.0"\n\n[[package]]\nname = "grass-tui"\nversion = "0.1.0"\n';
  const tui = PLACES.find((place) => place.what.startsWith('grass-tui'));
  const after = put(lock, tui.pattern, '0.2.0');
  assert.equal(after, '[[package]]\nname = "grass-core"\nversion = "0.1.0"\n\n[[package]]\nname = "grass-tui"\nversion = "0.2.0"\n');
});

test('a missing place is an error, not a silent skip', () => {
  assert.throws(() => put('<idea-plugin></idea-plugin>', PLACES.at(-1).pattern, '1.0.0', 'the JetBrains plugin'), /cannot find the JetBrains plugin/);
});

test('only real versions are accepted', () => {
  for (const good of ['0.1.0', '1.0.0', '10.20.30', '1.0.0-rc.1']) assert.ok(valid(good), good);
  for (const bad of ['1.0', 'v1.0.0', '01.0.0', '1.0.0.0', '', 'latest']) assert.ok(!valid(bad), bad);
});
