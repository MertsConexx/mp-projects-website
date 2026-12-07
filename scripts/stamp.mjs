// Runs in CI just before a deploy (never commit its output):
// 1. writes the commit and build time into site/health.html, so /health on the
//    live site shows exactly which version is running;
// 2. adds ?v=<commit> to the site's own asset URLs, so every deploy reaches
//    returning visitors straight away instead of after their browser cache expires.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { versionHtml, versionJs } from './version-assets.mjs';

const site = fileURLToPath(new URL('../site/', import.meta.url));
const commit = (process.env.GITHUB_SHA || 'local').slice(0, 12);
const built = new Date().toISOString();

async function files(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await files(p)));
    else out.push(p);
  }
  return out;
}

const health = join(site, 'health.html');
await writeFile(health, (await readFile(health, 'utf8')).replace('__COMMIT__', commit).replace('__BUILT__', built));

let changed = 0;
for (const f of await files(site)) {
  const fix = f.endsWith('.html') ? versionHtml : /\.m?js$/.test(f) ? versionJs : null;
  if (!fix) continue;
  const before = await readFile(f, 'utf8');
  const after = fix(before, commit);
  if (after !== before) { await writeFile(f, after); changed++; }
}
console.log(`stamped: ${commit} ${built}; versioned assets in ${changed} files`);
