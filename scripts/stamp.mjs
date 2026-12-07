// Writes the commit and build time into site/health.html before a deploy,
// so /health on the live site shows exactly which version is running.
import { readFile, writeFile } from 'node:fs/promises';

const file = new URL('../site/health.html', import.meta.url);
const commit = (process.env.GITHUB_SHA || 'local').slice(0, 12);
const built = new Date().toISOString();
const html = await readFile(file, 'utf8');
await writeFile(file, html.replace('__COMMIT__', commit).replace('__BUILT__', built));
console.log(`health stamped: ${commit} ${built}`);
