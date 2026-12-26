#!/usr/bin/env node
/**
 * sync-reply-window.js: writes the reply window, studio hours and the contact links that use them.
 *
 *   <span data-reply-window>, <span data-studio-hours>   text from site-config.json (marked -static once written)
 *   contact-quick-links, contact-mobile-bar             WhatsApp + Call on the contact page
 *   product-contact-actions, product-contact-bar        quote on WhatsApp, enquiry form, trust points + Call on each design page
 *
 * Usage: node tools/sync-reply-window.js   (run before sync-site.js; tools/build.js does this)
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {
  root, SITE, config, productIds, products, esc, WA_NUMBER: whatsappNumber, whatsappUrl, displayPhone, WA_ICON, rupees, assurancesHtml,
} = require('./lib/site');

for (const key of ['replyWindow', 'studioHours']) {
  if (typeof config[key] !== 'string' || !config[key].trim()) {
    throw new Error(`site-config.json must define a non-empty ${key} string.`);
  }
}

const replyWindow = esc(config.replyWindow.trim());
const studioHours = esc(config.studioHours.trim());

function syncContactLinks() {
  const filePath = 'contact/index.html';
  const absolutePath = path.join(root, filePath);
  const original = fs.readFileSync(absolutePath, 'utf8');
  let html = original;
  const message = "Hi Khadeeja Designs, I'd like to enquire about Aari embroidery.";
  const links = `<!-- contact-quick-links:start -->
      <div class="contact-quick-links" role="group" aria-label="Contact Khadeeja Designs directly">
        <div class="contact-quick-links__actions">
          <a class="button button--ghost contact-quick-link whatsapp-link" href="${whatsappUrl(message)}" aria-label="WhatsApp Khadeeja Designs about Aari embroidery" data-contact-method="whatsapp">${WA_ICON}<span class="whatsapp-label">WhatsApp</span></a>
          <a class="button button--ghost contact-quick-link" href="tel:+${whatsappNumber}" aria-label="Call Khadeeja Designs at ${displayPhone}" data-contact-method="call">Call ${displayPhone}</a>
        </div>
      </div>
      <!-- contact-quick-links:end -->`;
  const mobileBar = `<!-- contact-mobile-bar:start -->
  <div class="mobile-contact-bar contact-contact-bar" role="group" aria-label="Contact Khadeeja Designs">
    <a class="button mobile-contact-bar__whatsapp whatsapp-link" href="${whatsappUrl(message)}" aria-label="WhatsApp Khadeeja Designs about Aari embroidery" data-contact-method="whatsapp">${WA_ICON}<span class="whatsapp-label">WhatsApp</span></a>
    <a class="button mobile-contact-bar__call" href="tel:+${whatsappNumber}" aria-label="Call Khadeeja Designs at ${displayPhone}" data-contact-method="call">Call</a>
  </div>
  <!-- contact-mobile-bar:end -->`;
  const markedBlock = /<!-- contact-quick-links:start -->[\s\S]*?<!-- contact-quick-links:end -->/;
  if (markedBlock.test(html)) {
    html = html.replace(markedBlock, links);
  } else {
    const heading = '<h2 class="form-heading">Get your <em>quote.</em></h2>';
    if (!html.includes(heading)) {
      throw new Error(`Could not find the enquiry heading in ${filePath}.`);
    }
    html = html.replace(heading, `${heading}\n      ${links}`);
  }

  const mobileBarBlock = /<!-- contact-mobile-bar:start -->[\s\S]*?<!-- contact-mobile-bar:end -->/;
  if (mobileBarBlock.test(html)) {
    html = html.replace(mobileBarBlock, mobileBar);
  } else {
    const mainEnd = html.lastIndexOf('</main>');
    if (mainEnd < 0) throw new Error(`Could not find the main element in ${filePath}.`);
    html = `${html.slice(0, mainEnd)}${mobileBar}\n${html.slice(mainEnd)}`;
  }
  html = html.replace(/<body\b([^>]*)>/i, (bodyTag, attributes) => {
    const classAttribute = attributes.match(/\bclass=(["'])(.*?)\1/i);
    if (classAttribute) {
      if (classAttribute[2].split(/\s+/).includes('contact-page')) return bodyTag;
      return bodyTag.replace(classAttribute[0], `class=${classAttribute[1]}${classAttribute[2]} contact-page${classAttribute[1]}`);
    }
    return `<body class="contact-page"${attributes}>`;
  });
  if (html !== original) fs.writeFileSync(absolutePath, html);
}

function syncReplyWindow(filePath) {
  const absolutePath = path.join(root, filePath);
  const original = fs.readFileSync(absolutePath, 'utf8');
  let html = original;

  const markerCounts = { replyWindow: 0, studioHours: 0 };
  html = html.replace(
    /<span\b([^>]*\bdata-(?:reply-window|studio-hours)(?:-static)?\b[^>]*)>[\s\S]*?<\/span>/g,
    (_match, attributes) => {
      const isStudioHours = /\bdata-studio-hours(?:-static)?(?=$|[\s=>])/.test(attributes);
      const key = isStudioHours ? 'studioHours' : 'replyWindow';
      markerCounts[key] += 1;
      const staticAttributes = attributes
        .replace(/\bdata-reply-window(?=$|[\s=>])/g, 'data-reply-window-static')
        .replace(/\bdata-studio-hours(?=$|[\s=>])/g, 'data-studio-hours-static');
      return `<span${staticAttributes}>${isStudioHours ? studioHours : replyWindow}</span>`;
    },
  );

  if (markerCounts.replyWindow === 0) {
    throw new Error(`Could not find a reply-window element in ${filePath}.`);
  }

  if (html !== original) fs.writeFileSync(absolutePath, html);
}

function syncProductContactMarkup(productId, product) {
  const filePath = path.join('explore', 'designs', productId, 'index.html');
  const absolutePath = path.join(root, filePath);
  const original = fs.readFileSync(absolutePath, 'utf8');
  let html = original;
  const title = String(product.title || '').trim();
  if (!title) throw new Error(`product.json must define a title for ${productId}.`);

  const pageUrl = `${SITE}/explore/designs/${productId}/`;
  // Blank lines to fill in: the three things the studio needs before it can quote.
  const message = `Hi Khadeeja Designs, I'd like a quote for ${title} (${rupees(product.price)}).\n${pageUrl}\n\nEvent date: \nMy city: \nMy saree photo: `;
  const escapedTitle = esc(title);
  const actions = `<!-- product-contact-actions:start -->
<div class="product-actions" data-own-cta role="group" aria-label="Enquiry options">
  <a class="button button--gold product-quote whatsapp-link" href="${esc(whatsappUrl(message))}" aria-label="Get my quote on WhatsApp for ${escapedTitle}" data-contact-method="whatsapp" data-placement="product" data-static-label>${WA_ICON}<span>Get my quote on WhatsApp</span></a>
  <a class="button button--ghost product-enquire" href="/contact/#id=${encodeURIComponent(productId)}" aria-label="Use the enquiry form for ${escapedTitle}">Use the enquiry form</a>
</div>
<p class="reply-window-note">We reply within <span data-reply-window-static>${replyWindow}</span>.</p>
${assurancesHtml()}
<!-- product-contact-actions:end -->`;
  // The reply note now sits under the buttons, inside the block above; drop the old copy that sat above them.
  html = html.replace(/<p class="copy reply-window-note">[\s\S]*?<\/p>/g, '');
  const actionsBlock = /<!-- product-contact-actions:start -->[\s\S]*?<!-- product-contact-actions:end -->/;
  if (actionsBlock.test(html)) {
    html = html.replace(actionsBlock, actions);
  } else {
    throw new Error(`Could not find the product-contact-actions block in ${filePath}.`);
  }

  if (!/<body\b[^>]*\bclass="[^"]*\bproduct-page\b/i.test(html)) {
    if (!/<body\b[^>]*>/i.test(html)) throw new Error(`Could not find the body element in ${filePath}.`);
    html = html.replace(/<body\b([^>]*)>/i, '<body class="product-page"$1>');
  }

  const phoneLink = `<a class="button button--ghost product-contact-bar__call" href="tel:+${whatsappNumber}" aria-label="Call Khadeeja Designs at ${displayPhone}" data-contact-method="call">Call</a>`;
  const whatsappLink = `<a class="button button--gold product-contact-bar__whatsapp mobile-contact-bar__whatsapp whatsapp-link" href="${esc(whatsappUrl(message))}" aria-label="Get my quote for ${escapedTitle} on WhatsApp" data-contact-method="whatsapp" data-placement="sticky" data-static-label>${WA_ICON}<span>Get my quote</span></a>`;
  const contactBar = `<!-- product-contact-bar:start -->
<div class="product-contact-bar mobile-contact-bar" role="group" aria-label="Contact Khadeeja Designs about this design">
  ${whatsappLink}
  ${phoneLink.replace('product-contact-bar__call', 'product-contact-bar__call mobile-contact-bar__call')}
</div>
<!-- product-contact-bar:end -->`;
  const barBlock = /<!-- product-contact-bar:start -->[\s\S]*?<!-- product-contact-bar:end -->/;
  if (barBlock.test(html)) {
    html = html.replace(barBlock, contactBar);
  } else {
    const mainEnd = html.indexOf('</main>');
    const footerStart = html.indexOf('<footer', mainEnd);
    if (mainEnd < 0 || footerStart < 0) {
      throw new Error(`Could not find the product main/footer boundary in ${filePath}.`);
    }
    html = `${html.slice(0, footerStart)}${contactBar}\n${html.slice(footerStart)}`;
  }

  if (html !== original) fs.writeFileSync(absolutePath, html);
}

syncReplyWindow('faq/index.html');
syncReplyWindow('contact/index.html');
syncReplyWindow('explore/index.html');
syncReplyWindow(path.join('blog', 'how-to-choose-aari-embroidery-bridal-blouse', 'index.html'));
syncReplyWindow('thankyou/index.html');
syncContactLinks();

// Meta descriptions come from seo-meta.json (scripts/sync-meta.js); this script no longer rewrites them.

for (const productId of productIds) {
  syncProductContactMarkup(productId, products[productId]);
  syncReplyWindow(path.join('explore', 'designs', productId, 'index.html'));
}
