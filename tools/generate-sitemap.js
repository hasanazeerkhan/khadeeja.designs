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
const { root, SITE: siteUrl, productIds, products, heroImageOf, LANG_PAIRS, langPair } = require('./lib/site');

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

/**
 * lastmod = the date of the last commit that touched the page (or its product.json), so Google
 * sees real content dates instead of the build date. Falls back to the file's mtime for
 * uncommitted files or shallow clones without history.
 */
function latestDateFor(filePath, ...related) {
  const files = [filePath, ...related].filter(file => fs.existsSync(file));
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...files.map(f => path.relative(root, f))], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const dirty = execFileSync('git', ['status', '--porcelain', '--', ...files.map(f => path.relative(root, f))], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(out) && !dirty) return out;
  } catch {
    /* not a git checkout: fall through */
  }
  const newest = Math.max(...files.map(file => fs.statSync(file).mtimeMs));
  return new Date(newest).toISOString().slice(0, 10);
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
        lastmod: latestDateFor(pagePath, path.join(productDir, 'product.json')),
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
        lastmod: latestDateFor(pagePath),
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
      lastmod: latestDateFor(file),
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
