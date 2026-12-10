// Touch Grass for VS Code: shows the meadow (the shared web bundle in media/) in an editor tab and
// in the bottom panel, hands it the settings and the saved progress, and writes progress back to
// the file the terminal app also uses.

import { homedir } from 'node:os';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { pageHtml } from './html';
import { readPicture } from './image';
import { loadState, looksLikeProgress, peekState, readLimit, saveState, saveStep, statePath } from './state';
import { type Summary, readSummary, statusText } from './summary';

const SUMMARY_KEY = 'summary';

/** What a meadow says once it has drawn its first frame. */
export interface Started {
  renderer: string;
  blades: number;
  level: number;
}

/** What `activate` returns, for the integration test. */
export interface Api {
  /** Settles when the next meadow to open has drawn a frame, or has failed to start. */
  nextStart(): Promise<Started>;
}

export function activate(context: vscode.ExtensionContext): Api {
  const waiting: { resolve(started: Started): void; reject(error: Error): void }[] = [];
  const media = vscode.Uri.joinPath(context.extensionUri, 'media');
  const file = statePath();
  const open = new Set<vscode.Webview>();
  let panel: vscode.WebviewPanel | undefined;
  let warned = false;
  /** Saves run one after another, so two never write the temporary file at once. */
  let saving: Promise<void> = Promise.resolve();
  /** What this window last read from the state file or wrote to it. */
  let known = '';
  /** The Claude limit the open meadows have been told about. */
  let toldLimit = 0;

  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 50);
  status.command = 'touchGrass.open';
  context.subscriptions.push(status);
  const showStatus = (summary: Summary | undefined) => {
    const { text, tooltip } = statusText(summary);
    status.text = text;
    status.tooltip = tooltip;
    if (config().get<boolean>('statusBar', true)) status.show();
    else status.hide();
  };
  showStatus(readSummary(context.globalState.get(SUMMARY_KEY)));

  const warn = (problem: string) => {
    if (warned) return;
    warned = true;
    void vscode.window.showWarningMessage(`Touch Grass: ${problem}`);
  };

  /** Puts the meadow in a webview and answers its messages. */
  const attach = (webview: vscode.Webview): vscode.Disposable => {
    webview.options = { enableScripts: true, localResourceRoots: [media] };
    webview.html = pageHtml({
      cspSource: webview.cspSource,
      styleUri: webview.asWebviewUri(vscode.Uri.joinPath(media, 'style.css')).toString(),
      scriptUri: webview.asWebviewUri(vscode.Uri.joinPath(media, 'main.js')).toString(),
    });
    open.add(webview);
    const listening = webview.onDidReceiveMessage(async (message: Record<string, unknown>) => {
      if (message.type === 'started') {
        const started = { renderer: String(message.renderer), blades: Number(message.blades), level: Number(message.level) };
        for (const waiter of waiting.splice(0)) waiter.resolve(started);
      } else if (message.type === 'failed') {
        const problem = `The meadow could not start: ${String(message.message).slice(0, 300)}`;
        warn(problem);
        for (const waiter of waiting.splice(0)) waiter.reject(new Error(problem));
      } else if (message.type === 'ready') {
        const loaded = file ? await loadState(file) : { progress: '', problem: 'No folder to keep progress in was found, so it will not be saved.' };
        if (loaded.problem) warn(loaded.problem);
        known = loaded.progress;
        toldLimit = file ? await readLimit(file) : 0;
        void webview.postMessage({ type: 'init', progress: loaded.progress, settings: settings(), limit: toldLimit });
      } else if (message.type === 'progress' && looksLikeProgress(message.json)) {
        const json = message.json;
        const summary = readSummary(message.summary);
        if (summary) {
          showStatus(summary);
          void context.globalState.update(SUMMARY_KEY, summary);
        }
        if (file) {
          saving = saving
            .then(async () => {
              const step = saveStep(json, await peekState(file), known);
              if (step === 'merge') {
                // Another host saved since this window last looked. The meadow folds that in and
                // sends the result straight back, and that is what gets written.
                known = await peekState(file);
                void webview.postMessage({ type: 'merge', json: known, reply: true });
                return;
              }
              if (step === 'write') {
                await saveState(file, json);
                known = json;
                // The other meadows in this window keep their own copy: tell them.
                for (const other of open) if (other !== webview) void other.postMessage({ type: 'merge', json });
              }
              const limit = await readLimit(file);
              if (limit !== toldLimit) {
                toldLimit = limit;
                for (const each of open) void each.postMessage({ type: 'limit', limit });
              }
            })
            .catch((error: unknown) => warn(`Progress could not be saved: ${error instanceof Error ? error.message : String(error)}`));
        }
      } else if (message.type === 'image') {
        // The recap card: a page in here cannot download a file, so it is saved for it.
        const picture = readPicture(message);
        if (!picture) {
          warn('The meadow sent a picture that could not be saved.');
          return;
        }
        try {
          const target = await vscode.window.showSaveDialog({
            title: 'Save the recap card',
            defaultUri: vscode.Uri.file(path.join(homedir(), picture.name)),
            filters: { 'PNG image': ['png'] },
          });
          if (!target) return;
          await vscode.workspace.fs.writeFile(target, picture.bytes);
          void vscode.window.showInformationMessage(`Touch Grass: saved ${target.fsPath}`);
        } catch (error) {
          warn(`The picture could not be saved: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
    });
    return new vscode.Disposable(() => {
      open.delete(webview);
      listening.dispose();
    });
  };

  context.subscriptions.push(
    vscode.commands.registerCommand('touchGrass.open', () => {
      if (panel) {
        panel.reveal();
        return;
      }
      panel = vscode.window.createWebviewPanel('touchGrass', 'Touch Grass', vscode.ViewColumn.Active);
      panel.iconPath = vscode.Uri.joinPath(context.extensionUri, 'resources', 'grass.svg');
      const attached = attach(panel.webview);
      panel.onDidDispose(() => {
        attached.dispose();
        panel = undefined;
      });
    }),
    // vscode://touch-grass.touch-grass/open opens the meadow from outside: the Claude Code plugin's
    // /touch-grass command uses it. Nothing else in the link is read.
    vscode.window.registerUriHandler({
      handleUri(uri) {
        if (uri.path === '/open') void vscode.commands.executeCommand('touchGrass.open');
      },
    }),
    // The same meadow behind the activity bar icon and in the bottom panel.
    ...['touchGrass.side', 'touchGrass.meadow'].map((id) =>
      vscode.window.registerWebviewViewProvider(id, {
        resolveWebviewView(view) {
          const attached = attach(view.webview);
          view.onDidDispose(() => attached.dispose());
        },
      }),
    ),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (!event.affectsConfiguration('touchGrass')) return;
      showStatus(readSummary(context.globalState.get(SUMMARY_KEY)));
      for (const webview of open) void webview.postMessage({ type: 'settings', settings: settings() });
    }),
  );

  return {
    nextStart: () => new Promise<Started>((resolve, reject) => waiting.push({ resolve, reject })),
  };
}

export function deactivate(): void {}

function config(): vscode.WorkspaceConfiguration {
  return vscode.workspace.getConfiguration('touchGrass');
}

/** The settings the meadow understands (web/host.js reads them). */
function settings(): { frameRate: number; renderer: string; region: string; showStats: boolean; city: string } {
  const from = config();
  return {
    frameRate: from.get<number>('frameRate', 60),
    renderer: from.get<string>('renderer', 'auto'),
    region: from.get<string>('region', '').trim().toLowerCase(),
    showStats: from.get<boolean>('showStats', false),
    city: from.get<string>('city', '').trim(),
  };
}
