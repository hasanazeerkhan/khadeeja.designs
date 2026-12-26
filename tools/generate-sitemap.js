#!/usr/bin/env node
/**
 * Writes sitemap.xml: the main pages, every design (with all its photos), every blog post (with its hero image)
 * and the Tamil pages. Pages with a translation (lib/site.js LANG_PAIRS) list en / ta / x-default alternates.
 * Usage: node tools/generate-sitemap.js   (run after sync-site.js)
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { root, SITE: siteUrl, productIds, products, relPath, heroImageOf, LANG_PAIRS, langPair } = require('./lib/site');

const pageRoots = [
  '/',
  '/explore/',
  '/blog/',
  '/faq/',
  '/contact/',
  '/bridal-aari-blouse/',
  '/design-your-aari-work-blouse/',
  '/policies/',
  '/aari-work-trichy/',
  ...Object.values(LANG_PAIRS), // Tamil pages
];

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeUrl(urlPath) {
  const formatted = urlPath.startsWith('/') ? urlPath : `/${urlPath}`;
  return `${siteUrl}${formatted}`;
}

/* ------------------------------------------------------------------ lastmod */

/**
 * lastmod = the date the page's own content last changed, so a sitewide rebuild (nav, footer, reviews,
 * markup, image sizes) doesn't re-date every page:
 *   - blog posts: their article:modified_time, the same date as the BlogPosting schema;
 *   - other pages: the oldest commit since which the page's visible text and image alts are unchanged.
 */

/** Generated blocks repeated across pages: a change here is not a change to the page itself. */
const SHARED_BLOCKS = [
  'site-[a-z-]+', 'thread-vine', 'testimonials', 'google-reviews', 'ordering-steps', 'trichy-steps',
  'product-related', 'product-how-it-works', 'product-contact-[a-z-]+', 'contact-[a-z-]+',
  'assurances', 'hero-proof', 'site-contact-bar',
].join('|');
const sharedBlock = new RegExp(`<!-- (${SHARED_BLOCKS}):start -->[\\s\\S]*?<!-- \\1:end -->`, 'g');

/** The page's own words: body text and image alts, without shared blocks, markup or whitespace. */
function contentOf(html) {
  return html
    .replace(/<head\b[\s\S]*?<\/head>/i, '')
    .replace(sharedBlock, '')
    .replace(/<(script|style|svg|nav|footer)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<img\b[^>]*?\balt="([^"]*)"[^>]*>/gi, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, '');
}

const git = (args, input) => execFileSync('git', args, { cwd: root, input, maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'ignore'] });

/** Contents of many "<commit>:<path>" objects in one git call (null where the file doesn't exist). */
function readObjects(specs) {
  const out = git(['cat-file', '--batch'], `${specs.join('\n')}\n`);
  let at = 0;
  return specs.map(() => {
    const eol = out.indexOf(10, at);
    const header = out.toString('utf8', at, eol);
    at = eol + 1;
    const size = (header.match(/ blob (\d+)$/) || [])[1];
    if (size === undefined) return null;
    const text = out.toString('utf8', at, at + Number(size));
    at += Number(size) + 1;
    return text;
  });
}

const now = new Date();
const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');

/** Without full history (no git, shallow clone) keep the dates already in the committed sitemap. */
const hasHistory = (() => {
  try { return git(['rev-parse', '--is-shallow-repository']).toString().trim() === 'false'; } catch { return false; }
})();
const sitemapFile = path.join(root, 'sitemap.xml');
const previousDates = new Map(fs.existsSync(sitemapFile)
  ? [...fs.readFileSync(sitemapFile, 'utf8').matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map(m => [m[1], m[2]])
  : []);

function lastmodFor(file, loc) {
  const html = fs.readFileSync(file, 'utf8');
  const modified = (html.match(/<meta property="article:modified_time" content="(\d{4}-\d{2}-\d{2})/) || [])[1];
  if (modified) return modified;
  if (!hasHistory) return previousDates.get(loc) || today;

  const rel = relPath(file);
  const commits = git(['log', '--format=%H %cs', '--', rel]).toString().trim().split('\n').filter(Boolean).map(line => line.split(' '));
  const versions = readObjects(commits.map(([hash]) => `${hash}:${rel}`));
  const current = contentOf(html);
  let date = today; // new page, or content edited but not committed yet
  for (let i = 0; i < commits.length; i++) {
    if (versions[i] === null || contentOf(versions[i]) !== current) break;
    date = commits[i][1];
  }
  return date;
}

/** Image sitemap entries: every image listed for the page (design photos, blog hero). */
/** hreflang alternates for a page that has a translation. */
function buildAlternateTags(loc) {
  const pair = langPair(loc.slice(siteUrl.length));
  if (!pair) return '';
  return [['en', pair.en], ['ta', pair.ta], ['x-default', pair.en]]
    .map(([lang, href]) => `\n    <xhtml:link rel="alternate" hreflang="${lang}" href="${xmlEscape(siteUrl + href)}"/>`).join('');
}

/** Design photos shown in a page's Trichy gallery block (the full-size WebP of each). */
function galleryImagesOf(file) {
  const html = fs.readFileSync(file, 'utf8');
  const block = (html.match(/<!-- trichy-gallery:start -->[\s\S]*?<!-- trichy-gallery:end -->/) || [''])[0];
  return [...block.matchAll(/<img src="(\/explore\/designs\/[a-z0-9-]+\/[a-z0-9-]+)_480w\.webp"/g)].map(m => `${m[1]}.webp`);
}

function buildImageTags(imagePaths = []) {
  return imagePaths.filter(Boolean).map(imagePath => {
    const normalized = imagePath.startsWith('http') ? imagePath : `${siteUrl}${imagePath}`;
    return `\n    <image:image><image:loc>${xmlEscape(normalized)}</image:loc></image:image>`;
  }).join('');
}

function collectProductUrls() {
  return productIds
    .filter(id => id.trim())
    .map(id => {
      const productDir = path.join(root, 'explore', 'designs', id);
      const pagePath = path.join(productDir, 'index.html');
      if (!fs.existsSync(pagePath)) return null;

      // Every photo of the design (front, back, …), full-size WebP when it exists.
      const images = (Array.isArray(products[id].images) ? products[id].images : []).map(file => {
        const webp = file.replace(/\.[^.]+$/, '.webp');
        const chosen = fs.existsSync(path.join(productDir, webp)) ? webp : file;
        return `/explore/designs/${encodeURIComponent(id)}/${encodeURIComponent(chosen)}`;
      });

      return {
        loc: normalizeUrl(`/explore/designs/${id}/`),
        lastmod: lastmodFor(pagePath, normalizeUrl(`/explore/designs/${id}/`)),
        images,
      };
    })
    .filter(Boolean);
}

function collectBlogUrls() {
  const blogDir = path.join(root, 'blog');
  if (!fs.existsSync(blogDir)) return [];

  return fs
    .readdirSync(blogDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => {
      const pagePath = path.join(blogDir, entry.name, 'index.html');
      if (!fs.existsSync(pagePath)) return null;
      // The article's hero image (largest WebP in its <picture>), as used in the BlogPosting schema.
      const html = fs.readFileSync(pagePath, 'utf8');
      const hero = heroImageOf(html);
      return {
        loc: normalizeUrl(`/blog/${entry.name}/`),
        lastmod: lastmodFor(pagePath, normalizeUrl(`/blog/${entry.name}/`)),
        images: hero ? [`/blog/${entry.name}/${hero}`] : [],
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.loc.localeCompare(b.loc));
}

function collectPages() {
  const collected = pageRoots.map(pagePath => {
    const file = pagePath === '/'
      ? path.join(root, 'index.html')
      : path.join(root, pagePath.replace(/^\//, '').replace(/\/$/, ''), 'index.html');

    if (!fs.existsSync(file)) return null;
    let images = galleryImagesOf(file);
    // The Tamil price guide shares the English article's hero image.
    if (pagePath === '/ta/blog/aari-work-blouse-price-guide/') {
      const hero = heroImageOf(fs.readFileSync(path.join(root, 'blog/aari-work-blouse-price-guide/index.html'), 'utf8'));
      if (hero) images = [`/blog/aari-work-blouse-price-guide/${hero}`];
    }
    return {
      loc: normalizeUrl(pagePath),
      lastmod: lastmodFor(file, normalizeUrl(pagePath)),
      images,
    };
  }).filter(Boolean);

  return [...collected, ...collectProductUrls(), ...collectBlogUrls()];
}

function dedupeByLocation(items) {
  const seen = new Set();
  return items.filter(item => {
    const key = item.loc;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const entries = dedupeByLocation(collectPages()).sort((a, b) => a.loc.localeCompare(b.loc));
const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ...entries.map(({ loc, lastmod, images }) => `  <url>\n    <loc>${xmlEscape(loc)}</loc>\n    <lastmod>${xmlEscape(lastmod)}</lastmod>${buildAlternateTags(loc)}${buildImageTags(images)}\n  </url>`),
  '</urlset>',
].join('\n');

fs.writeFileSync(path.join(root, 'sitemap.xml'), `${xml}\n`);
console.log(`Generated sitemap.xml with ${entries.length} URLs.`);
