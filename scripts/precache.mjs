import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';

import { relative, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../dist/', import.meta.url);
const worker = new URL('sw.js', root);
const paths = (await readdir(root, { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile() && entry.name !== 'sw.js')
  .map(entry => relative(fileURLToPath(root), join(entry.parentPath, entry.name)))
  .filter(path => !path.startsWith('models/') || /^models\/building-shell-[12]\.glb$/.test(path))
  .sort();
const hash = createHash('sha256');
for (const path of paths) hash.update(path).update(await readFile(new URL(path, root)));
const version = hash.digest('hex').slice(0, 12);
const cache = `campusbook-shell-${version}`;
const page = new URL('index.html', root);
const assets = new Set(['campus.css', 'campus.js', 'models/building-shell-1.glb', 'models/building-shell-2.glb']);
const assetUrl = path => `./${path}?v=${version}`;
// An older worker may still control an open PWA window during an update.
// Use new URLs so the new page cannot receive its old styles or scripts.
let html = await readFile(page, 'utf8');
for (const asset of assets) html = html.replace(`"./${asset}"`, `"${assetUrl(asset)}"`);
await writeFile(page, html);
const template = await readFile(worker, 'utf8');
await writeFile(worker, template
  .replace("'campusbook-shell-v3'", JSON.stringify(cache))
  .replace(/^const shell=.*;$/m, `const shell=${JSON.stringify(['./', ...paths.map(path => assets.has(path) ? assetUrl(path) : './' + path)])};`));
