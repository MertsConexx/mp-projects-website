// Site checks that run on every pull request (GitHub Actions) and locally with `npm test`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));
const site = join(repo, 'site');

async function walk(dir, skip = ['node_modules', '.git', '.wrangler']) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (skip.includes(entry.name)) continue;
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(p, skip)));
    else out.push(p);
  }
  return out;
}

const exists = async p => { try { return (await stat(p)).isFile(); } catch { return false; } };
const htmlFiles = async () => (await walk(site)).filter(f => f.endsWith('.html'));
const rel = f => relative(site, f).split(sep).join('/');

test('/health page answers ok', async () => {
  const html = await readFile(join(site, 'health.html'), 'utf8');
  assert.match(html, /<pre>ok\b/);
  assert.match(html, /noindex/);
});

test('every page has a language, a title and a description', async () => {
  for (const f of await htmlFiles()) {
    if (rel(f) === 'health.html') continue;
    const html = await readFile(f, 'utf8');
    assert.match(html, /<html lang="en"/, `${rel(f)}: lang`);
    assert.match(html, /<title>[^<]{5,}<\/title>/, `${rel(f)}: title`);
    assert.match(html, /<meta name="description" content="[^"]{20,}"/, `${rel(f)}: description`);
  }
});

test('home page keeps the brand', async () => {
  const html = await readFile(join(site, 'index.html'), 'utf8');
  const css = (await walk(site)).filter(f => f.endsWith('.css'));
  const allCss = html + (await Promise.all(css.map(f => readFile(f, 'utf8')))).join('\n');
  assert.match(html, /Where Ideas Meet Implementation/);
  assert.match(html, /alt="MP logo"/);
  for (const colour of ['#4F5BE8', '#21B6A8', '#17A99B', '#1B2348']) {
    assert.ok(allCss.toUpperCase().includes(colour), `brand colour ${colour}`);
  }
  assert.match(allCss, /Bricolage Grotesque/);
  assert.match(allCss, /Spline Sans/);
});

test('internal links and assets point at files that exist', async () => {
  const missing = [];
  for (const f of await htmlFiles()) {
    const html = await readFile(f, 'utf8');
    for (const [, url] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|mailto:|tel:|data:|#|javascript:)/.test(url)) continue;
      const path = url.split(/[?#]/)[0];
      if (path === '' ) continue;
      const base = path.startsWith('/') ? join(site, path) : join(f, '..', path);
      const candidates = path.endsWith('/')
        ? [join(base, 'index.html')]
        : [base, base + '.html', join(base, 'index.html')];
      let ok = false;
      for (const c of candidates) if (await exists(c)) { ok = true; break; }
      if (!ok) missing.push(`${rel(f)} -> ${url}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('no secrets in the repo', async () => {
  const patterns = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /\bgh[pousr]_[A-Za-z0-9]{30,}/,
    /\bAKIA[0-9A-Z]{16}\b/,
    /\b(api[_-]?key|api[_-]?token|secret|password)\s*[:=]\s*['"][^'"\s]{12,}['"]/i,
  ];
  const files = (await walk(repo)).filter(f => /\.(html|js|mjs|css|json|md|ya?ml|toml|txt|sh|ps1)$/.test(f));
  for (const f of files) {
    if (f.endsWith(`tests${sep}site.test.mjs`)) continue;
    const text = await readFile(f, 'utf8');
    for (const p of patterns) assert.doesNotMatch(text, p, `${relative(repo, f)} looks like it holds a secret`);
  }
});

test('the associate panel page is gone and nothing links to it', async () => {
  assert.equal(await exists(join(site, 'associates.html')), false);
  for (const f of [...(await htmlFiles()), join(site, 'sitemap.xml')]) {
    assert.doesNotMatch(await readFile(f, 'utf8'), /associates?\b/i, rel(f));
  }
});

test('the basic retainer card shows the one price, the same as calc.js', async () => {
  const html = await readFile(join(site, 'index.html'), 'utf8');
  const { RETAINER_FROM, rand } = await import('../site/assets/js/calc.js');
  const shown = [...html.matchAll(/class="retainer-from">([^<]+)</g)].map(m => m[1]);
  assert.equal(shown.length, 2, 'support card and calculator');
  const norm = t => t.replace(/\s/g, ' ');
  for (const v of shown) assert.equal(norm(v), norm(rand(RETAINER_FROM)));
  assert.match(html, /id="retainer"[\s\S]*excl\. VAT/);
  for (const item of ['Office space included', 'Travel to site included', 'not timesheets']) assert.ok(html.includes(item), item);
  assert.doesNotMatch(html, /R\s?10[\s ]?000|R10k/);
});

test('unknown pages get a real 404 page, and robots keep /health out of search', async () => {
  assert.ok(await exists(join(site, '404.html')), '404.html');
  const robots = await readFile(join(site, 'robots.txt'), 'utf8');
  assert.match(robots, /Disallow: \/health/);
});

test('workflow has no one-line run: command with ": " inside (GitHub would ignore the whole file)', async () => {
  const yml = await readFile(join(repo, '.github', 'workflows', 'ci.yml'), 'utf8');
  const bad = yml.split('\n').filter(l => /^\s*(- )?run: (?![|>])/.test(l) && /run: .*: /.test(l));
  assert.deepEqual(bad, []);
});

test('every element the page script looks up by id exists on the home page', async () => {
  const js = await readFile(join(site, 'assets', 'js', 'main.js'), 'utf8');
  const html = await readFile(join(site, 'index.html'), 'utf8');
  const ids = new Set([...js.matchAll(/\$\('#([A-Za-z][\w-]*)/g)].map(m => m[1]));
  for (const m of js.matchAll(/getElementById\('([\w-]+)'\)/g)) ids.add(m[1]);
  const fields = /const FIELDS = \[([^\]]+)\]/.exec(js)[1].match(/'(\w+)'/g).map(s => s.slice(1, -1));
  fields.forEach(f => ids.add(f));
  const missing = [...ids].filter(id => !html.includes(`id="${id}"`));
  assert.deepEqual(missing, []);
});

test('page script never treats a single $() element as a list (use $$() for that)', async () => {
  const js = await readFile(join(site, 'assets', 'js', 'main.js'), 'utf8');
  const bad = js.split('\n').filter(l => /(^|[^$\w])\$\([^()]*\)\.(forEach|map|filter|some|every)\b/.test(l));
  assert.deepEqual(bad, []);
});

test('the head office vs local chart has both bars, a table view and the retainer price', async () => {
  const html = await readFile(join(site, 'index.html'), 'utf8');
  const block = /<div class="compare" id="compare">([\s\S]*?)<a class="cmp-link"/.exec(html)?.[1] ?? '';
  for (const id of ['cmpRemoteBar', 'cmpLocalBar', 'cmpTable', 'cmpTip', 'cmpDiff']) assert.ok(block.includes(`id="${id}"`), id);
  assert.match(block, /class="retainer-from"/);
  assert.match(block, /aria-describedby="cmpTable"/);
});
