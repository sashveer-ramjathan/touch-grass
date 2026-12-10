// @ts-check
import { start } from './app.js';

const root = document.getElementById('meadow');
if (root) {
  start(root).catch((problem) => {
    console.error('touch-grass:', problem);
    root.textContent = `The meadow could not start: ${problem instanceof Error ? problem.message : problem}`;
  });
}
