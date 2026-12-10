#!/usr/bin/env node
// One version number, written in several files because each host wants it in its own. Cargo.toml
// holds the real one; this script copies it to the others and checks that they agree.
//
//   node scripts/version.mjs get            print the version
//   node scripts/version.mjs check          fail unless every file agrees (CI runs this)
//   node scripts/version.mjs check v1.2.3   ...and unless a tag matches it too
//   node scripts/version.mjs sync           copy Cargo.toml's version to every other file
//   node scripts/version.mjs set 1.2.3      write a version everywhere (the release workflow does
//                                           this for you; by hand only to repair something)

import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z.-]+)?$/;

const CRATES = ['grass-core', 'grass-tui', 'grass-wasm'];

/**
 * Every place the version is written: how to find it in the file's text, and what it is called.
 * Each pattern captures what comes before the version, the version, and what comes after.
 * @type {{file: string, what: string, pattern: RegExp}[]}
 */
export const PLACES = [
  { file: 'Cargo.toml', what: 'the workspace', pattern: /(\[workspace\.package\][^[]*?\nversion = ")([^"]+)(")/ },
  ...CRATES.map((crate) => ({
    file: 'Cargo.lock',
    what: `${crate} in the lock file`,
    pattern: new RegExp(`(\\[\\[package\\]\\]\\r?\\nname = "${crate}"\\r?\\nversion = ")([^"]+)(")`),
  })),
  { file: 'shells/vscode/package.json', what: 'the VS Code extension', pattern: /(^\{\s*(?:"(?!version")[^"]+":\s*(?:"[^"]*"|true|false|\d+),\s*)*"version":\s*")([^"]+)(")/ },
  { file: 'shells/vscode/package-lock.json', what: 'the extension lock file', pattern: /(^\{\s*"name":\s*"[^"]+",\s*"version":\s*")([^"]+)(")/ },
  { file: 'shells/vscode/package-lock.json', what: 'the extension lock file (root package)', pattern: /("packages":\s*\{\s*"":\s*\{\s*"name":\s*"[^"]+",\s*"version":\s*")([^"]+)(")/ },
  { file: 'shells/claude-code/.claude-plugin/plugin.json', what: 'the Claude Code plugin', pattern: /("version":\s*")([^"]+)(")/ },
  { file: 'shells/intellij/src/main/resources/META-INF/plugin.xml', what: 'the JetBrains plugin', pattern: /(<version>)([^<]+)(<\/version>)/ },
];

/** The version a place holds in some text, or null when the place is not there. */
export const find = (text, pattern) => pattern.exec(text)?.[2] ?? null;

/** The text with a place's version replaced. Throws when the place is not there. */
export function put(text, pattern, version, what = 'the version') {
  if (!pattern.test(text)) throw new Error(`cannot find ${what}`);
  return text.replace(pattern, (_all, before, _old, after) => `${before}${version}${after}`);
}

/** Whether a version is one release-please and Cargo will both accept. */
export const valid = (version) => SEMVER.test(version);

const read = (file) => readFileSync(file, 'utf8');

function everything() {
  return PLACES.map((place) => ({ ...place, version: find(read(place.file), place.pattern) }));
}

function check(tag) {
  const places = everything();
  const version = places[0].version;
  const wrong = [];
  if (!version || !valid(version)) wrong.push(`Cargo.toml has no usable version (${version})`);
  for (const place of places.slice(1)) {
    if (place.version === null) wrong.push(`${place.file}: cannot find the version of ${place.what}`);
    else if (place.version !== version) wrong.push(`${place.file}: ${place.what} says ${place.version}, Cargo.toml says ${version}`);
  }
  if (tag && tag !== `v${version}`) wrong.push(`the tag is ${tag} but the version is ${version}`);
  if (wrong.length) {
    for (const line of wrong) console.error(`version: ${line}`);
    console.error('version: run "node scripts/version.mjs sync" to copy Cargo.toml\'s version everywhere');
    return 1;
  }
  console.log(`version: ${version} in all ${places.length} places`);
  return 0;
}

function write(version) {
  if (!valid(version)) {
    console.error(`version: "${version}" is not a version like 1.2.3`);
    return 1;
  }
  const files = new Map();
  for (const place of PLACES) {
    const text = files.get(place.file) ?? read(place.file);
    files.set(place.file, put(text, place.pattern, version, `${place.what} in ${place.file}`));
  }
  let changed = 0;
  for (const [file, text] of files) {
    if (text !== read(file)) {
      writeFileSync(file, text);
      changed += 1;
      console.log(`version: ${file} now says ${version}`);
    }
  }
  if (!changed) console.log(`version: already ${version} everywhere`);
  return 0;
}

function main([command, argument]) {
  if (command === 'get') {
    console.log(find(read('Cargo.toml'), PLACES[0].pattern));
    return 0;
  }
  if (command === 'check') return check(argument);
  if (command === 'sync') return write(find(read('Cargo.toml'), PLACES[0].pattern) ?? '');
  if (command === 'set') return write(String(argument ?? '').replace(/^v/, ''));
  console.error('usage: node scripts/version.mjs get | check [tag] | sync | set <version>');
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
