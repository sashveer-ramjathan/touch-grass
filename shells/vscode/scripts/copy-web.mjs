// Copies the shared web bundle (/web, with the WebAssembly core built into /web/pkg) into media/,
// which is what the extension ships and its webview loads, and the licence next to package.json.
import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, '..', '..', '..', 'web');
const media = join(here, '..', 'media');
const core = ['grass_wasm.js', 'grass_wasm_bg.wasm'];

for (const file of core) {
  await stat(join(web, 'pkg', file)).catch(() => {
    console.error(`copy-web: web/pkg/${file} is missing. Build it first with scripts/build-web.sh.`);
    process.exit(1);
  });
}

await rm(media, { recursive: true, force: true });
await mkdir(join(media, 'pkg'), { recursive: true });
const pages = (await readdir(web)).filter((name) => name.endsWith('.js') || name.endsWith('.css'));
for (const name of pages) await cp(join(web, name), join(media, name));
for (const name of core) await cp(join(web, 'pkg', name), join(media, 'pkg', name));
await cp(join(web, '..', 'LICENSE'), join(here, '..', 'LICENSE'));
console.log(`copy-web: ${pages.length + core.length} files in media/`);
