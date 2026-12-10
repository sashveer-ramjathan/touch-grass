// Starts a real VS Code with only this extension in it and runs suite.ts inside it. It uses its own
// throwaway profile and progress file, so it touches neither your settings nor your progress.
//
//   npm run test:integration                 downloads the current VS Code the first time
//   VSCODE_EXE=<path to Code> npm run ...    uses one that is already installed

import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { runTests } from '@vscode/test-electron';
import { SAVED_XP } from './shared';

async function main(): Promise<void> {
  const scratch = await mkdtemp(path.join(tmpdir(), 'touch-grass-vscode-'));
  const state = path.join(scratch, 'state.json');
  await writeFile(state, JSON.stringify({ version: 1, xp: SAVED_XP }));
  try {
    await runTests({
      vscodeExecutablePath: process.env.VSCODE_EXE || undefined,
      extensionDevelopmentPath: path.resolve(__dirname, '..', '..'),
      extensionTestsPath: path.resolve(__dirname, 'suite.js'),
      extensionTestsEnv: { TOUCHGRASS_STATE: state },
      launchArgs: [
        '--disable-extensions',
        '--disable-workspace-trust',
        '--skip-welcome',
        '--skip-release-notes',
        `--user-data-dir=${path.join(scratch, 'profile')}`,
        `--extensions-dir=${path.join(scratch, 'extensions')}`,
      ],
    });
  } finally {
    await rm(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }).catch(() => undefined);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
