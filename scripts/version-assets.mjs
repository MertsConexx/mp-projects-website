// Adds ?v=<commit> to the site's own script, style and image URLs at deploy time,
// so browsers fetch each deploy's files fresh instead of reusing a cached older copy
// (Cloudflare lets browsers keep /assets/* for hours). Source files stay unversioned.

/** <link href="/assets/x.css"> and <script src="/assets/x.js"> in HTML. */
export function versionHtml(html, v) {
  return html.replace(/((?:src|href)="\/assets\/[^"?#]+)"/g, `$1?v=${v}"`);
}

/** Relative ES module imports in JS: from './calc.js' and import('./x.js'). */
export function versionJs(js, v) {
  return js
    .replace(/(\bfrom\s*)(['"])(\.{1,2}\/[^'"?#]+\.m?js)\2/g, `$1$2$3?v=${v}$2`)
    .replace(/(\bimport\(\s*)(['"])(\.{1,2}\/[^'"?#]+\.m?js)\2/g, `$1$2$3?v=${v}$2`);
}
