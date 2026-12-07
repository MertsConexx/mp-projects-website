// Local preview server with the same URL rules as Cloudflare Pages:
// /about serves about.html, /dir/ serves dir/index.html, unknown paths get 404.html.
// No dependencies. Usage: npm start  (then open http://localhost:8788)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../site/', import.meta.url));
const port = Number(process.env.PORT) || 8788;
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml',
  '.webmanifest': 'application/manifest+json',
};

async function isFile(p) { try { return (await stat(p)).isFile(); } catch { return false; } }

async function resolve(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath)).replace(/^[/\\]+/, '');
  const base = join(root, clean);
  if (!base.startsWith(root)) return null; // no escaping the site folder
  const tries = clean === '' || base.endsWith(sep)
    ? [join(base, 'index.html')]
    : [base, base + '.html', join(base, 'index.html')];
  for (const t of tries) if (await isFile(t)) return t;
  return null;
}

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  let file = await resolve(pathname);
  let status = 200;
  if (!file) { file = join(root, '404.html'); status = 404; if (!(await isFile(file))) file = null; }
  if (!file) { res.writeHead(404).end('Not found'); return; }
  res.writeHead(status, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(await readFile(file));
}).listen(port, '127.0.0.1', () => console.log(`MP website on http://localhost:${port}`));
