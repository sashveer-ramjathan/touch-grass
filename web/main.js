// @ts-check
import { start } from './app.js';
import { report } from './host.js';

const root = document.getElementById('meadow');
if (root) {
  start(root).catch((problem) => {
    console.error('touch-grass:', problem);
    const message = problem instanceof Error ? problem.message : String(problem);
    root.textContent = `The meadow could not start: ${message}`;
    report({ type: 'failed', message });
  });
}
