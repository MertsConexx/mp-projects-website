// Deploys add ?v=<commit> to asset URLs so returning visitors never mix new HTML with old scripts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { versionHtml, versionJs } from '../scripts/version-assets.mjs';

test('HTML asset links get the version; outside links and anchors do not', () => {
  const html = '<link rel="stylesheet" href="/assets/css/site.css"><script type="module" src="/assets/js/main.js"></script>'
    + '<img src="/assets/img/logo.png"><a href="/associates">x</a><a href="https://wa.me/1">w</a><a href="#cost">c</a>';
  const out = versionHtml(html, 'abc123');
  assert.match(out, /href="\/assets\/css\/site\.css\?v=abc123"/);
  assert.match(out, /src="\/assets\/js\/main\.js\?v=abc123"/);
  assert.match(out, /src="\/assets\/img\/logo\.png\?v=abc123"/);
  assert.match(out, /href="\/associates"/);
  assert.match(out, /href="https:\/\/wa\.me\/1"/);
  assert.match(out, /href="#cost"/);
});

test('relative module imports get the version, so main.js never loads an old calc.js', () => {
  const js = "import {\n  a, b,\n} from './calc.js';\nconst m = import('./lazy.js');\nimport x from 'node:fs';";
  const out = versionJs(js, 'abc123');
  assert.match(out, /from '\.\/calc\.js\?v=abc123'/);
  assert.match(out, /import\('\.\/lazy\.js\?v=abc123'\)/);
  assert.match(out, /from 'node:fs'/);
});

test('versioning is not applied twice', () => {
  const once = versionHtml('<script src="/assets/js/main.js"></script>', 'v1');
  assert.equal(versionHtml(once, 'v1'), once);
  const js = versionJs("import {a} from './calc.js';", 'v1');
  assert.equal(versionJs(js, 'v1'), js);
});

test('the real home page and script are covered', async () => {
  const html = await readFile(new URL('../site/index.html', import.meta.url), 'utf8');
  const js = await readFile(new URL('../site/assets/js/main.js', import.meta.url), 'utf8');
  assert.match(versionHtml(html, 'T'), /\/assets\/js\/main\.js\?v=T"/);
  assert.match(versionHtml(html, 'T'), /\/assets\/css\/site\.css\?v=T"/);
  assert.match(versionJs(js, 'T'), /\.\/calc\.js\?v=T'/);
});
