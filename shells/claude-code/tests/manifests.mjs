// Checks the plugin's manifests against each other and against the files they point to: the kind of
// mistake (a renamed script, a version left behind) that only shows up once the plugin is installed.
//
//   node shells/claude-code/tests/manifests.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const plugin = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(plugin, '..', '..');
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));

const manifest = json(join(plugin, '.claude-plugin', 'plugin.json'));
const market = json(join(repo, '.claude-plugin', 'marketplace.json'));
const hooks = json(join(plugin, 'hooks', 'hooks.json'));
const cargo = readFileSync(join(repo, 'Cargo.toml'), 'utf8');

assert.match(manifest.name, /^[a-z][a-z0-9-]*$/, 'the plugin name must be kebab-case');
const version = /\[workspace\.package\][^[]*?\nversion = "([^"]+)"/.exec(cargo)?.[1];
assert.equal(manifest.version, version, 'plugin.json and Cargo.toml disagree on the version');

const listed = market.plugins.find((each) => each.name === manifest.name);
assert.ok(listed, 'the marketplace does not list the plugin');
assert.ok(existsSync(join(repo, listed.source, '.claude-plugin', 'plugin.json')), `the marketplace points at ${listed.source}, which is not the plugin`);

for (const [key, option] of Object.entries(manifest.userConfig ?? {})) {
  assert.ok(option.type && option.title && option.description, `option ${key} needs a type, a title and a description`);
  const env = `CLAUDE_PLUGIN_OPTION_${key.toUpperCase()}`;
  assert.ok(readFileSync(join(plugin, 'scripts', 'limit.sh'), 'utf8').includes(env), `no script reads ${env}`);
}

assert.ok(hooks.hooks && typeof hooks.hooks === 'object', 'hooks.json needs a top-level "hooks" object');
const mentioned = [];
for (const [event, groups] of Object.entries(hooks.hooks)) {
  for (const group of groups) {
    for (const hook of group.hooks) {
      assert.equal(hook.type, 'command', `${event}: only command hooks are expected`);
      mentioned.push(hook.command);
    }
  }
}
const command = readFileSync(join(plugin, 'commands', 'open.md'), 'utf8');
assert.match(command, /^---\n[\s\S]*?\bdescription: .+\n[\s\S]*?---\n/, 'commands/open.md needs frontmatter with a description');
mentioned.push(command);
for (const text of mentioned) {
  for (const [, script] of text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([\w./-]+)/g)) {
    assert.ok(existsSync(join(plugin, script)), `${script} is referred to but does not exist`);
  }
}
console.log(`manifests agree: ${manifest.name} ${manifest.version}, ${Object.keys(hooks.hooks).length} hook events`);
