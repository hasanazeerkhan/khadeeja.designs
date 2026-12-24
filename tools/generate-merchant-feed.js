#!/usr/bin/env node
/**
 * Writes merchant-feed.xml: a Google Merchant Center product feed (RSS 2.0, g: namespace) for every
 * design in explore/designs/index.json, built from each product.json.
 *
 * The price is for the hand embroidery on a blouse the customer supplies. Google may reject
 * made-to-order items that can't be checked out on the page, so treat the feed as a free test.
 * Usage: node tools/generate-merchant-feed.js   (tools/build.js runs it after the sitemap)
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { root, SITE, config, productIds, products } = require('./lib/site');

const xml = value => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const webp = file => file.replace(/\.(?:png|jpe?g)$/i, '.webp');
const designName = p => p.title.replace(/\s+Blouse$/i, '');

/** Longest handling time in days, from the turnaround in site-config.json ("14–21 days" → 21). */
const maxHandlingDays = Math.max(...String(config.policy.turnaround).match(/\d+/g).map(Number));

function priceOf(p) {
  const price = Number(String(p.newPrice || p.price).replace(/[^\d.]/g, ''));
  if (!Number.isFinite(price) || price <= 0) throw new Error(`${p.id}: no valid price for the merchant feed`);
  return price;
}

function item(id) {
  const p = products[id];
  const dir = path.join(root, 'explore/designs', id);
  const images = p.images.map(file => (fs.existsSync(path.join(dir, webp(file))) ? webp(file) : file))
    .map(file => `${SITE}/explore/designs/${id}/${file}`);
  const tag = (name, value) => `      <g:${name}>${xml(value)}</g:${name}>`;
  return [
    '    <item>',
    tag('id', id),
    tag('title', `${designName(p)} Aari Work Blouse Embroidery`),
    tag('description', `Hand Aari embroidery on the blouse you send us (blouse not included). ${p.description}`),
    tag('link', `${SITE}/explore/designs/${id}/`),
    tag('image_link', images[0]),
    ...images.slice(1).map(url => tag('additional_image_link', url)),
    tag('price', `${priceOf(p).toFixed(2)} INR`),
    tag('availability', 'in_stock'),
    tag('condition', 'new'),
    tag('brand', config.business.name),
    tag('identifier_exists', 'no'),
    tag('google_product_category', 'Apparel & Accessories > Clothing'),
    tag('product_type', `Aari embroidery > ${p.specs.category}`),
    tag('max_handling_time', maxHandlingDays),
    '    </item>',
  ].join('\n');
}

const feed = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
  '  <channel>',
  `    <title>${xml(config.business.name)} Aari embroidery designs</title>`,
  `    <link>${SITE}/explore/</link>`,
  `    <description>${xml('Hand Aari embroidery designs from our Trichy studio, priced for the embroidery on your own blouse.')}</description>`,
  ...productIds.map(item),
  '  </channel>',
  '</rss>',
].join('\n');

fs.writeFileSync(path.join(root, 'merchant-feed.xml'), `${feed}\n`);
console.log(`Generated merchant-feed.xml with ${productIds.length} products.`);
