#!/usr/bin/env node
/**
 * check-references.js: fails the build if any page or stylesheet points at something that doesn't exist.
 *
 * Checks every local reference, relative or absolute:
 *   HTML  <a href>, <link href> (CSS, fonts, icons, preloads), <script src>, <img src/srcset>,
 *         <source srcset>, data-src / data-srcset / data-fallback-src (gallery swaps), inline style url()
 *   CSS   url() in every stylesheet
 *   #id   in-page anchors (href="#x" and href="page/#x") must match an id on the target page
 *   netlify.toml redirect targets must exist (so a 301 never lands on a 404)
 *
 * seo-compliance.js keeps its own link rules (trailing slash, orphans); this one is only "does it exist".
 * Usage: node tools/check-references.js
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { root, SITE, walk, relPath } = require('./lib/site');

const errors = [];
const idCache = new Map();

/** Resolve a URL found in `fromFile` to a repo file, or null if it isn't local. */
function localTarget(url, fromFile) {
  let u = url.trim();
  if (!u || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(u) && !u.startsWith(SITE)) return null; // external, mailto:, tel:, data:, javascript:
  if (u.startsWith(SITE)) u = u.slice(SITE.length) || '/';
  const [pathPart, fragment = ''] = u.split('#');
  const clean = decodeURI(pathPart.split('?')[0]);
  if (!clean) return { file: fromFile, fragment }; // "#id" on the same page
  const abs = clean.startsWith('/') ? path.join(root, clean) : path.resolve(path.dirname(fromFile), clean);
  if (clean.endsWith('/')) return { file: path.join(abs, 'index.html'), fragment };
  if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) return { file: path.join(abs, 'index.html'), fragment };
  return { file: abs, fragment };
}

function idsOf(file) {
  if (!idCache.has(file)) {
    const html = fs.readFileSync(file, 'utf8');
    idCache.set(file, new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1])));
  }
  return idCache.get(file);
}

function check(url, fromFile, what) {
  const target = localTarget(url, fromFile);
  if (!target) return;
  const where = relPath(fromFile);
  if (!fs.existsSync(target.file)) { errors.push(`${where}: ${what} "${url}" → ${relPath(target.file)} does not exist`); return; }
  // Fragments: only plain ids on HTML pages ("#id=…" on /contact/ is read by script, not an anchor).
  if (target.fragment && target.file.endsWith('.html') && /^[A-Za-z][\w-]*$/.test(target.fragment) && !idsOf(target.file).has(target.fragment)) {
    errors.push(`${where}: ${what} "${url}" → no element with id="${target.fragment}"`);
  }
}

const srcsetUrls = value => value.split(',').map(part => part.trim().split(/\s+/)[0]).filter(Boolean);
const attrValue = (tag, name) => (tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i')) || [])[1];

/* ---------- HTML ---------- */
const pages = walk();
for (const file of pages) {
  // Ignore what the browser never fetches: comments, JSON-LD and inline scripts (their strings are templates).
  const html = fs.readFileSync(file, 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi, '');
  for (const tag of html.match(/<(?:a|link|script|img|source|button|iframe)\b[^>]*>/gi) || []) {
    const name = tag.match(/^<(\w+)/)[1].toLowerCase();
    if (name === 'link' && /rel="(?:preconnect|dns-prefetch|canonical|alternate)"/i.test(tag)) continue; // canonical is checked by seo-compliance
    for (const a of ['href', 'src', 'data-src', 'data-fallback-src']) {
      const v = attrValue(tag, a);
      if (v != null && !v.includes('${')) check(v, file, `<${name} ${a}>`);
    }
    for (const a of ['srcset', 'data-srcset']) {
      const v = attrValue(tag, a);
      if (v) srcsetUrls(v).forEach(u => check(u, file, `<${name} ${a}>`));
    }
  }
  for (const m of html.matchAll(/url\((['"]?)([^'")]+)\1\)/g)) check(m[2], file, 'inline url()');
}

/* ---------- CSS ---------- */
for (const file of walk(root, name => name.endsWith('.css'))) {
  const css = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of css.matchAll(/url\((['"]?)([^'")]+)\1\)/g)) check(m[2], file, 'CSS url()');
}

/* ---------- netlify.toml redirect targets ---------- */
const toml = fs.readFileSync(path.join(root, 'netlify.toml'), 'utf8');
for (const block of toml.split(/\[\[redirects\]\]/).slice(1)) {
  const to = (block.match(/^\s*to\s*=\s*"([^"]+)"/m) || [])[1];
  const status = Number((block.match(/^\s*status\s*=\s*(\d+)/m) || [])[1] || 301);
  if (!to || status === 200 || /[:*]/.test(to) || !to.startsWith('/')) continue; // rewrites, splats and external targets
  const target = localTarget(to, path.join(root, 'index.html'));
  if (target && !fs.existsSync(target.file)) errors.push(`netlify.toml: redirect to "${to}" → ${relPath(target.file)} does not exist`);
}

if (errors.length) {
  console.error(`✖ ${errors.length} broken reference(s):\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`References OK: ${pages.length} pages, stylesheets and netlify.toml redirects all point at files that exist.`);
