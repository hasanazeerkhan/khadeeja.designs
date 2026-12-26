#!/usr/bin/env node
/**
 * Netlify build: sync every generated block, run the checks (a failure stops the deploy),
 * then copy only public files into dist/. README, scripts, tools, reports and config stay private.
 *
 *   node tools/build.js            full build into dist/
 *   node tools/build.js --no-dist  sync + checks only (used in CI before committing)
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const run = (file, ...args) => {
  console.log(`\n▶ node ${file} ${args.join(' ')}`.trimEnd());
  execFileSync(process.execPath, [path.join(root, file), ...args], { cwd: root, stdio: 'inherit' });
};

// 1. Generate: one source of truth → static HTML
run('scripts/sync-meta.js');           // titles, descriptions, canonicals from seo-meta.json / product.json
run('tools/sync-reply-window.js');
run('tools/sync-site.js');
run('tools/generate-sitemap.js');
run('tools/generate-merchant-feed.js'); // Google Merchant Center feed from product.json
run('tools/generate-llms-full.js');

// 2. Gate: any error here exits non-zero and Netlify keeps the previous deploy live
run('scripts/check-meta.js');
run('seo-compliance.js');
run('tools/check-html-standards.js');
run('tools/check-references.js');     // every src/href/srcset/url()/#anchor/redirect target exists
run('tools/check-analytics-config.js');
run('scripts/check-prices.js');

if (process.argv.includes('--no-dist')) process.exit(0);

// 3. K-1: the live site must come from a commit. Netlify sets CONTEXT on every build (CI or CLI).
//    A production build from a folder with uncommitted edits is refused, so nobody can push
//    local changes live that GitHub doesn't have. sitemap.xml and llms-full.txt are excluded
//    because their dates can differ on a shallow clone.
const git = (...args) => {
  try { return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return ''; }
};
const commit = process.env.COMMIT_REF || git('rev-parse', 'HEAD');
const uncommitted = git('status', '--porcelain', '--', '.', ':(exclude)sitemap.xml', ':(exclude)llms-full.txt');
if (process.env.CONTEXT === 'production' && (!commit || uncommitted)) {
  console.error('\n✖ Refusing a production deploy: the files are not an exact GitHub commit.');
  if (uncommitted) console.error(uncommitted);
  console.error('Commit and push to master instead; Netlify deploys it automatically.');
  process.exit(1);
}

// 4. Publish only what visitors need
const PRIVATE = new Set([
  '.git', '.github', '.gitignore', 'node_modules', 'dist', 'scripts', 'tools', 'ScreemingFrogResults',
  'README.md', 'CLAUDE.md', 'SEO.md', 'TAMIL-REVIEW.md', 'netlify.toml', 'package.json', 'package-lock.json',
  'seo-compliance.js', 'seo-meta.json', 'seo-check.json', 'out.json', 'out-content.json', 'site-config.json',
]);
// Belt and braces: hidden folders (tool caches, editor settings) and non-web file types never ship,
// even when they are not listed above. .well-known is the one hidden folder the site needs.
const PUBLIC_EXT = new Set(['.html', '.css', '.js', '.json', '.xml', '.txt', '.webp', '.png', '.jpg', '.jpeg', '.svg', '.ico', '.gif', '.avif', '.woff2', '.woff', '.webmanifest']);
const skipped = [];
fs.rmSync(dist, { recursive: true, force: true });
let files = 0;
(function copy(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (from === root && PRIVATE.has(entry.name)) continue;
    const src = path.join(from, entry.name);
    if (entry.name.startsWith('.') && entry.name !== '.well-known') { skipped.push(path.relative(root, src)); continue; }
    if (entry.isFile() && !PUBLIC_EXT.has(path.extname(entry.name).toLowerCase())) { skipped.push(path.relative(root, src)); continue; }
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copy(src, dest);
    else { fs.copyFileSync(src, dest); files += 1; }
  }
})(root, dist);

// /version.json lets anyone check the live site against GitHub:
//   curl https://khadeejadesigns.in/version.json   → compare "commit" with the latest commit on master
fs.writeFileSync(path.join(dist, 'version.json'), `${JSON.stringify({
  commit: commit || 'unknown',
  branch: process.env.BRANCH || git('rev-parse', '--abbrev-ref', 'HEAD') || 'unknown',
  context: process.env.CONTEXT || 'local',
  deployId: process.env.DEPLOY_ID || null,
  builtAt: new Date().toISOString(),
}, null, 2)}\n`);
if (skipped.length) console.log(`\nNot published (hidden or not a web file): ${skipped.join(', ')}`);
console.log(`\n✔ Copied ${files} public files to dist/ (commit ${String(commit).slice(0, 7) || 'unknown'})`);
