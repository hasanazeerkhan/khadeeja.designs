/**
 * Shared helpers for the build tools (sync-site, sync-reply-window, generate-sitemap, generate-llms-full).
 * One copy of the site facts, the catalogue, escaping, WhatsApp links and the marked-block writer,
 * so the generators can't drift apart.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const SITE = 'https://khadeejadesigns.in';

/** Folders that never hold public pages. */
const SKIP_DIRS = new Set(['.git', '.github', 'node_modules', 'dist', 'scripts', 'tools', 'ScreemingFrogResults']);

const readJson = file => JSON.parse(fs.readFileSync(path.isAbsolute(file) ? file : path.join(root, file), 'utf8'));
const relPath = abs => path.relative(root, abs).split(path.sep).join('/');

const config = readJson('site-config.json');

/* ------------------------------------------------------------------ catalogue */

const productIds = readJson('explore/designs/index.json');
if (!Array.isArray(productIds) || productIds.some(id => typeof id !== 'string')) {
  throw new Error('explore/designs/index.json must contain an array of product IDs.');
}
const products = Object.fromEntries(productIds.map(id => [id, readJson(`explore/designs/${id}/product.json`)]));

/* ------------------------------------------------------------------ text and markup */

const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const rupees = amount => `₹${Math.round(amount).toLocaleString('en-IN')}`;
const jsonLd = (data, attr) => `<script type="application/ld+json" ${attr}>${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

/** Inline HTML → plain text (for schema and headings): tags dropped, common entities decoded, spaces collapsed. */
const plain = fragment => fragment.replace(/<\/?(?:a|strong|em|span|b|i|code)\b[^>]*>/gi, '').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/\s+/g, ' ').trim();

/** Every public HTML file under `dir` whose name passes `match`. */
function walk(dir = root, match = name => name.endsWith('.html'), out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) { if (!SKIP_DIRS.has(entry.name)) walk(path.join(dir, entry.name), match, out); }
    else if (match(entry.name)) out.push(path.join(dir, entry.name));
  }
  return out;
}

/** Replace a marked block; if no markers yet, replace `fallback` (regex) or insert via `insert(html, block)`. */
function setBlock(html, name, content, { fallback, insert, file } = {}) {
  const block = `<!-- ${name}:start -->${content}<!-- ${name}:end -->`;
  const marked = new RegExp(`<!-- ${name}:start -->[\\s\\S]*?<!-- ${name}:end -->`);
  if (marked.test(html)) return html.replace(marked, () => block);
  if (fallback && fallback.test(html)) return html.replace(fallback, () => block);
  if (insert) {
    const next = insert(html, block);
    if (next !== html) return next;
  }
  throw new Error(`${file}: could not place the "${name}" block`);
}

/** The largest WebP in a blog article's hero <picture> (e.g. name_1254w.webp), or null. */
function heroImageOf(html) {
  const figure = (html.match(/<figure class="article-hero">[\s\S]*?<\/figure>/) || [''])[0];
  const files = [...figure.matchAll(/\.\/([a-z0-9-]+_(\d+)w\.webp)/g)].sort((a, b) => b[2] - a[2]);
  return files.length ? files[0][1] : null;
}

/* ------------------------------------------------------------------ languages */

/** English page → its Tamil version. Both list each other (and x-default → English) as hreflang alternates. */
const LANG_PAIRS = {
  '/': '/ta/',
  '/aari-work-trichy/': '/ta/aari-work-trichy/',
  '/blog/aari-work-blouse-price-guide/': '/ta/blog/aari-work-blouse-price-guide/',
};
/** "aari-work-trichy/index.html" → "/aari-work-trichy/" */
const urlPathOf = rel => `/${rel.replace(/(^|\/)index\.html$/, '$1')}`.replace(/^\/\/$/, '/');
const langOf = urlPath => (urlPath === '/ta/' || urlPath.startsWith('/ta/') ? 'ta' : 'en');
/** { en, ta } URL paths for a page that has a translation, otherwise null. */
function langPair(urlPath) {
  if (LANG_PAIRS[urlPath]) return { en: urlPath, ta: LANG_PAIRS[urlPath] };
  const en = Object.keys(LANG_PAIRS).find(key => LANG_PAIRS[key] === urlPath);
  return en ? { en, ta: urlPath } : null;
}

/* ------------------------------------------------------------------ WhatsApp and phone */

const WA_NUMBER = String(config.whatsappNumber || '').replace(/\D/g, '');
if (!/^[1-9]\d{7,14}$/.test(WA_NUMBER)) throw new Error('site-config.json must define a valid international whatsappNumber.');

/** encodeURIComponent plus the characters it leaves alone, so wa.me never misreads the message. */
const encodeQueryValue = value => encodeURIComponent(value).replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const whatsappUrl = message => `https://wa.me/${WA_NUMBER}?text=${encodeQueryValue(message)}`;
/** "+91 86674 54391" for an Indian mobile number, otherwise "+<digits>". */
const displayPhone = WA_NUMBER.startsWith('91') && WA_NUMBER.length === 12
  ? `+91 ${WA_NUMBER.slice(2, 7)} ${WA_NUMBER.slice(7)}`
  : `+${WA_NUMBER}`;
const WA_ICON = '<img class="whatsapp-icon" src="/images/whatsapp-icon.webp" alt="" aria-hidden="true" width="24" height="24">';

/* ------------------------------------------------------------------ trust points */

/** The three promises shown beside enquiry buttons. Each restates /policies/: change both together. */
const assurancesHtml = () => `<ul class="assurances" aria-label="How we protect your order"><li><strong>Price agreed first</strong> <span>You get a written quote, and pay nothing until you accept it.</span></li><li><strong>${esc(config.policy.advancePercent)}% to start</strong> <span>The balance is due only after we send you photos of the finished piece.</span></li><li><strong>Free fixes</strong> <span>If the work doesn't match the agreed design, tell us within ${esc(config.policy.reworkDays)} days of delivery.</span></li></ul>`;

module.exports = {
  root, SITE, SKIP_DIRS, readJson, relPath, config, productIds, products,
  esc, rupees, jsonLd, plain, walk, setBlock, heroImageOf,
  WA_NUMBER, encodeQueryValue, whatsappUrl, displayPhone, WA_ICON, assurancesHtml,
  LANG_PAIRS, urlPathOf, langOf, langPair,
};
