// Runs inside VS Code (see launch.ts). Opens the meadow the way a person would and waits for it to
// say it has drawn a frame, which only happens if the page loaded under its content security policy,
// the WebAssembly core started, the saved progress reached it, and a renderer came up.

import assert from 'node:assert/strict';
import * as vscode from 'vscode';
import type { Api, Started } from '../extension';
import { SAVED_LEVEL } from './shared';

const PATIENCE_MS = 60_000;

function within<T>(promise: Promise<T>, what: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`${what} did not happen in ${PATIENCE_MS / 1000} seconds`)), PATIENCE_MS)),
  ]);
}

function check(started: Started, where: string): void {
  assert.ok(['gpu', 'software'].includes(started.renderer), `${where}: renderer was ${started.renderer}`);
  assert.ok(started.blades > 100, `${where}: only ${started.blades} blades`);
  assert.equal(started.level, SAVED_LEVEL, `${where}: the saved progress did not arrive`);
  console.log(`touch-grass: ${where} started with the ${started.renderer} renderer and ${started.blades} blades`);
}

export async function run(): Promise<void> {
  const extension = vscode.extensions.all.find((each) => each.packageJSON.name === 'touch-grass');
  assert.ok(extension, 'the extension is not installed in the test window');
  const api = (await extension.activate()) as Api;

  const tab = api.nextStart();
  await vscode.commands.executeCommand('touchGrass.open');
  check(await within(tab, 'the meadow tab starting'), 'the editor tab');
  assert.ok(
    vscode.window.tabGroups.all.some((group) => group.tabs.some((each) => each.label === 'Touch Grass')),
    'no Touch Grass tab is open',
  );

  // The same meadow behind the icon in the activity bar, and in the bottom panel next to the terminal.
  for (const [view, where] of [['touchGrass.side', 'the side bar view'], ['touchGrass.meadow', 'the panel view']]) {
    const started = api.nextStart();
    await vscode.commands.executeCommand(`${view}.focus`);
    check(await within(started, `${where} starting`), where);
  }
}
