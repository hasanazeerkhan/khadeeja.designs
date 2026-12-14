#!/usr/bin/env node
/**
 * sync-site.js: writes every shared block into the static HTML at build time.
 *
 * One source of truth:
 *   site-config.json                      business facts, hours, analytics IDs, testimonials, ordering steps
 *   explore/designs/<id>/product.json     each design (price, images, FAQs, schema)
 *
 * Blocks it owns (between <!-- name:start --> and <!-- name:end --> markers, or replaced on first run):
 *   site-head        analytics (Clarity, GA4, Meta Pixel), the single business JSON-LD entity, share-image size
 *   site-nav         primary navigation (with the active page marked)
 *   site-footer      footer
 *   testimonials     customer reviews (home, contact, product and service pages)
 *   ordering-steps   "How ordering works" (home, contact)
 *   product-*        gallery, price + offer note, pricing scope, how-it-works strip, FAQs, related designs + guide, Product JSON-LD
 *   price-table      price bands on the price guide (from product.json)
 *   thread-vine      decorative gold thread SVG, any number per page (also built into the footer)
 *   faq-schema       FAQPage JSON-LD rebuilt from the visible <details> on any page that has one
 *   article-*        blog TOC, "Continue reading", WhatsApp bar + CTA, BlogPosting JSON-LD
 *   price-cta-*      WhatsApp CTAs on the price guide
 *
 * The browser no longer rewrites any of this after load: crawlers and people see the same HTML.
 * Usage: node tools/sync-site.js
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {
  root, SITE, relPath, config, productIds, products, esc, rupees, jsonLd, plain, walk, setBlock, heroImageOf,
  WA_NUMBER, whatsappUrl, displayPhone, WA_ICON,
} = require('./lib/site');

const biz = config.business;
const designName = p => p.title.replace(/\s+Blouse$/i, '');

/* ------------------------------------------------------------------ shared blocks */

/** "₹1,999–₹8,499": the catalogue's lowest and highest listed prices, so schema never drifts from product.json. */
function catalogPriceRange() {
  const prices = productIds.map(id => Number(products[id].price)).filter(Number.isFinite);
  return `${rupees(Math.min(...prices))}–${rupees(Math.max(...prices))}`;
}

/** One WebSite entity on every page, published by the single business entity. */
function websiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE}/#website`,
    url: `${SITE}/`,
    name: biz.name,
    alternateName: biz.alternateName,
    inLanguage: 'en-IN',
    publisher: { '@id': biz.id },
  };
}

function businessSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': biz.type,
    '@id': biz.id,
    name: biz.name,
    alternateName: biz.alternateName,
    description: biz.description,
    url: biz.url,
    email: biz.email,
    telephone: biz.telephone,
    image: biz.image,
    logo: biz.logo,
    priceRange: catalogPriceRange(),
    address: {
      '@type': 'PostalAddress',
      streetAddress: biz.streetAddress,
      addressLocality: biz.addressLocality,
      addressRegion: biz.addressRegion,
      postalCode: biz.postalCode,
      addressCountry: biz.addressCountry,
    },
    geo: { '@type': 'GeoCoordinates', latitude: biz.latitude, longitude: biz.longitude },
    openingHoursSpecification: [{
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: biz.openingDays,
      opens: biz.opens,
      closes: biz.closes,
    }],
    // The city by its official name, linked to Wikipedia so search engines resolve
    // "Trichy", "Tiruchirappalli", "Tiruchchirappalli" and "Tiruchi" to the same place.
    areaServed: [
      { '@type': 'City', name: 'Tiruchirappalli', alternateName: ['Trichy', 'Tiruchchirappalli', 'Tiruchi'], sameAs: 'https://en.wikipedia.org/wiki/Tiruchirappalli' },
      { '@type': 'State', name: 'Tamil Nadu' },
      { '@type': 'Country', name: 'India' },
    ],
    knowsAbout: ['Aari embroidery', 'Bridal blouse embroidery', 'Zardosi embroidery', 'Kanchipuram silk saree blouses'],
    hasMap: biz.hasMap,
    sameAs: biz.sameAs,
  };
}

function headBlock(ogImage) {
  const a = config.analytics || {};
  const ga = String(a.gaMeasurementId || '').trim();
  const pixel = String(a.metaPixelId || '').trim();
  const clarity = String(a.clarityId || '').trim();
  // Thread vines (threadVineSvg) start undrawn only where shared-nav.js will draw them in; set here,
  // before first paint, so a vine already in view never flashes drawn and then redraws.
  const parts = ['\n', `<script>if(window.IntersectionObserver&&matchMedia('(prefers-reduced-motion: no-preference)').matches)document.documentElement.classList.add('vine-ready');</script>\n`];
  if (pixel || ga || clarity) {
    // Analytics load on the visitor's first interaction (scroll, pointer, tap or key), not at page
    // load: the third-party scripts and their cookies stay off the critical path and out of
    // Lighthouse. The fbq / gtag / clarity queues exist immediately, so the PageView and any event
    // fired before the scripts arrive are queued and sent once they load.
    const loader = `(function(w,d){var px=${JSON.stringify(pixel)},ga=${JSON.stringify(ga)},cl=${JSON.stringify(clarity)};`
      + `if(px){var n=w.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!w._fbq)w._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];w.fbq('init',px);w.fbq('track','PageView');}`
      + `if(ga){w.dataLayer=w.dataLayer||[];w.gtag=function(){w.dataLayer.push(arguments)};w.gtag('js',new Date());w.gtag('config',ga);}`
      + `if(cl){w.clarity=w.clarity||function(){(w.clarity.q=w.clarity.q||[]).push(arguments)};}`
      + `var ev=['scroll','pointerdown','pointermove','touchstart','keydown'],o={passive:true},done=0;`
      + `function add(src){var s=d.createElement('script');s.async=1;s.src=src;d.head.appendChild(s);}`
      + `function load(){if(done)return;done=1;ev.forEach(function(e){w.removeEventListener(e,load,o);});`
      + `if(px)add('https://connect.facebook.net/en_US/fbevents.js');if(ga)add('https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(ga));if(cl)add('https://www.clarity.ms/tag/'+cl);}`
      + `ev.forEach(function(e){w.addEventListener(e,load,o);});})(window,document);`;
    parts.push(`<script>${loader}</script>\n`);
  }
  if (ogImage) parts.push('<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:type" content="image/jpeg">\n');
  parts.push(jsonLd(businessSchema(), 'data-business'), '\n', jsonLd(websiteSchema(), 'data-website'), '\n');
  return parts.join('');
}

const NAV_PAGES = [
  { id: 'home', label: 'Home', href: '/' },
  { id: 'explore', label: 'Explore Designs', href: '/explore/' },
  { id: 'design', label: 'Design Yours', href: '/design-your-aari-work-blouse/' },
  { id: 'bridal', label: 'Bridal', href: '/bridal-aari-blouse/' },
  { id: 'trichy', label: 'Trichy Studio', href: '/aari-work-trichy/' },
  { id: 'blog', label: 'Blog', href: '/blog/' },
  { id: 'faq', label: 'FAQ', href: '/faq/' },
];

function navBlock(active) {
  const links = NAV_PAGES.map(p => {
    const on = p.id === active;
    return `<a class="nav-link${on ? ' active' : ''}" href="${p.href}"${on ? ' aria-current="page"' : ''}>${p.label}</a>`;
  }).join('');
  return `<nav class="site-header" aria-label="Primary navigation"><a class="brand" href="/" aria-label="Khadeeja Designs home">Khadeeja Designs</a><div class="nav-center">${links}<a class="nav-cta button button--gold" data-button="gold" href="/contact/">Contact</a></div><button class="hamburger" type="button" aria-label="Open navigation menu" aria-expanded="false"><span></span><span></span><span></span></button></nav>`;
}

const ICONS = {
  instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2c3.2 0 3.6 0 4.8.1 3.2.1 4.8 1.7 4.9 4.9.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 3.2-1.7 4.8-4.9 4.9-1.3.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-3.3-.1-4.8-1.7-4.9-4.9C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8C2.4 3.9 3.9 2.4 7.2 2.3 8.4 2.2 8.8 2.2 12 2.2zM12 0C8.7 0 8.3 0 7.1.1 2.7.3.3 2.7.1 7.1 0 8.3 0 8.7 0 12s0 3.7.1 4.9c.2 4.4 2.6 6.8 7 7 1.2.1 1.6.1 4.9.1s3.7 0 4.9-.1c4.4-.2 6.8-2.6 7-7 .1-1.2.1-1.6.1-4.9s0-3.7-.1-4.9c-.2-4.4-2.6-6.8-7-7C15.7 0 15.3 0 12 0zm0 5.8a6.2 6.2 0 1 0 0 12.4 6.2 6.2 0 0 0 0-12.4zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.4-11.8a1.4 1.4 0 1 0 0 2.9 1.4 1.4 0 0 0 0-2.9z"/></svg>',
  reddit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0C5.4 0 0 5.4 0 12c0 3.3 1.3 6.3 3.5 8.5l-2.3 2.3c-.4.4-.1 1.2.5 1.2H12c6.6 0 12-5.4 12-12S18.6 0 12 0zm4.4 3.2a2 2 0 1 1-1.9 2.5c-1.1.2-2 1.2-2 2.3 1.8.1 3.4.6 4.7 1.4a2.8 2.8 0 1 1 3.1 4.5c-.1 3.3-3.6 5.9-8 5.9s-7.9-2.6-8-5.9a2.8 2.8 0 1 1 3.1-4.5c1.3-.8 2.9-1.3 4.6-1.4 0-1.7 1.3-3 2.9-3.2.2-.9 1-1.6 1.9-1.6zM8.3 11.6c-.8 0-1.5.8-1.5 1.8s.6 1.4 1.4 1.4 1.4-.4 1.4-1.4-.6-1.8-1.3-1.8zm7.4 0c-.8 0-1.4.8-1.3 1.8 0 1 .6 1.4 1.4 1.4s1.5-.4 1.4-1.4c0-1-.7-1.8-1.5-1.8zM12 15.6c-1 0-1.9 0-2.8.1-.1 0-.2.2-.2.3.5 1.2 1.6 2 3 2s2.5-.8 3-2c0-.1-.1-.3-.2-.3-.9-.1-1.8-.1-2.8-.1z"/></svg>',
  medium: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h4.3l3.8 9.2L13.9 5H17v14h-3v-8l-3.1 8H8.8L5.7 11v8H2V5Z"></path><circle cx="20" cy="8" r="2"></circle><circle cx="20" cy="16" r="2"></circle></svg>',
};

/* ------------------------------------------------------------------ thread vine */

/**
 * Decorative gold Aari thread: one chain-stitch vine with three tendrils and five beads, the shape
 * from the homepage hero. Written into the footer and the article CTA here, and wherever a page has
 * <!-- thread-vine:start --><!-- thread-vine:end --> (inside a .vine wrapper that positions it).
 * shared-nav.js stitches it in when it scrolls into view and runs a glint along the thread;
 * without JS or with reduced motion it is simply shown drawn. Styles: .vine / .kd-vine in shared.css.
 */
const VINE_MAIN = 'M0 196 C120 206 180 122 290 140 C390 156 430 212 540 182 C620 160 660 108 760 118';
const VINE_TENDRILS = ['M290 140 C298 110 328 94 356 104', 'M540 182 C546 150 574 134 600 140', 'M160 168 C150 142 126 132 104 140'];
const VINE_BEADS = [[356, 104, 3.4], [600, 140, 3.4], [104, 140, 3.4], [430, 194, 2.6], [700, 112, 2.6]];

function threadVineSvg() {
  return '<svg class="kd-vine" viewBox="0 0 760 220" aria-hidden="true" focusable="false">'
    + `<path class="kd-vine__main" pathLength="1" d="${VINE_MAIN}"/>`
    + VINE_TENDRILS.map(d => `<path class="kd-vine__tendril" pathLength="1" d="${d}"/>`).join('')
    + `<path class="kd-vine__glint" pathLength="1" d="${VINE_MAIN}"/>`
    + VINE_BEADS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')
    + '</svg>';
}

function footerBlock() {
  const nav = [['/explore/', 'Explore Designs'], ['/design-your-aari-work-blouse/', 'Aari Blouse Design Planner'], ['/bridal-aari-blouse/', 'Bridal Aari Blouses'], ['/aari-work-trichy/', 'Visit our Trichy studio'], ['/blog/', 'Blog'], ['/contact/#about', 'About'], ['/faq/', 'FAQ'], ['/contact/', 'Contact']]
    .map(([href, label]) => `<a href="${href}">${label}</a>`).join('<span class="footer-separator" aria-hidden="true">·</span>');
  return `<footer><div class="vine vine--footer" aria-hidden="true">${threadVineSvg()}</div><div class="footer-main"><div class="footer-signature"><a class="footer-brand" href="/">Khadeeja Designs</a><p class="footer-tagline">Boutique Aari embroidery, handcrafted in Trichy</p><address class="footer-contact"><a class="footer-address" href="/aari-work-trichy/"><span>${esc(biz.streetAddress)},</span> <span>${esc(biz.cityDisplay)} ${esc(biz.postalCode)}, Tamil Nadu</span></a><span class="footer-contact-line"><a href="tel:${esc(biz.telephone)}" data-contact-method="call">${displayPhone}</a><span class="footer-separator" aria-hidden="true">·</span><span data-studio-hours-static>${esc(config.studioHours)}</span></span></address></div><nav class="footer-nav" aria-label="Footer navigation">${nav}</nav><nav class="footer-social" aria-label="Social and community links"><a href="https://instagram.com/khadeeja.designs" target="_blank" rel="noopener noreferrer" aria-label="Instagram profile of Khadeeja Designs">${ICONS.instagram}<span>Instagram</span></a><a href="https://www.reddit.com/r/AariEmbroidery/" target="_blank" rel="noopener noreferrer" aria-label="Visit the r/AariEmbroidery community">${ICONS.reddit}<span>r/AariEmbroidery</span></a><a href="https://medium.com/@khadeejadesigns" target="_blank" rel="me noopener noreferrer" aria-label="Medium articles by Khadeeja Designs">${ICONS.medium}<span>Medium</span></a></nav></div><div class="footer-bottom"><span class="footer-copy">&copy; Khadeeja Designs. All rights reserved.</span><span class="footer-bottom-separator" aria-hidden="true">·</span><div class="footer-legal"><a href="/policies/">Order &amp; refund policy</a><span class="footer-bottom-separator" aria-hidden="true">·</span><a href="/privacy/">Privacy Policy</a></div></div></footer>`;
}

function testimonialsBlock(list = config.testimonials) {
  if (!Array.isArray(list) || !list.length) return '';
  const slides = list.map((t, i) => `<div class="testimonials__slide" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${list.length}" data-rating="${Math.max(1, Math.min(5, Number(t.rating) || 5))}"><figure><blockquote>${esc(t.quote)}</blockquote><figcaption>${t.photo ? `<img src="${esc(t.photo)}" alt="" width="48" height="48" loading="lazy">` : ''}<span>${esc(t.name)}${t.city ? ` · ${esc(t.city)}` : ''}</span></figcaption></figure></div>`).join('');
  return `<section class="testimonials" aria-labelledby="testimonials-title"><div class="testimonials__heading"><div class="kicker"><div class="kicker-line"></div><span class="kicker-text">Client reviews</span></div><h2 id="testimonials-title">What our clients say</h2></div><div class="testimonials__carousel" role="group" aria-roledescription="carousel" aria-label="Client testimonials"><div class="testimonials__toolbar"><button class="testimonials__button" type="button" aria-label="Previous review">‹</button><span class="testimonials__stars" role="img" aria-label="5 out of 5 stars">★★★★★</span><button class="testimonials__button" type="button" aria-label="Next review">›</button></div><div class="testimonials__viewport"><div class="testimonials__track" aria-live="polite">${slides}</div></div></div></section>`;
}

function orderingStepsBlock() {
  const steps = config.orderingSteps.map((s, i) => `<li><div class="ordering-steps__title"><span class="ordering-steps__number">Step 0${i + 1}</span><h3>${esc(s.title)}</h3></div><p>${esc(s.description)}</p></li>`).join('');
  return `<section class="ordering-steps" aria-labelledby="ordering-steps-title"><div class="ordering-steps__heading"><div class="kicker"><div class="kicker-line"></div><span class="kicker-text">Simple process</span></div><h2 id="ordering-steps-title">How ordering works</h2></div><ol>${steps}</ol><p class="ordering-steps__policy">Advance, cancellation and refund terms are in our <a href="/policies/">order policy<span aria-hidden="true"> →</span></a></p></section>`;
}

/* ------------------------------------------------------------------ product blocks */

const webp = file => file.replace(/\.(?:png|jpe?g)$/i, '.webp');
const variant = (file, suffix) => webp(file).replace(/\.webp$/, `${suffix}.webp`);

function productPrice(p) {
  const price = Number(String(p.newPrice || p.price).replace(/[^\d.]/g, ''));
  const today = new Date().toISOString().slice(0, 10);
  const offer = Boolean(p.originalPrice && /^\d{4}-\d{2}-\d{2}$/.test(p.offerEndsOn || '') && p.offerEndsOn >= today);
  const original = offer ? Number(String(p.originalPrice).replace(/[^\d.]/g, '')) : 0;
  return { price, offer, original };
}

// Gallery thumbnails show at 96px: use the 240px file (made by tools/make-og-images.py) so they
// don't compete with the main image for bandwidth; fall back to 480px if it hasn't been made yet.
const thumbFor = (id, file) => fs.existsSync(path.join(root, 'explore/designs', id, variant(file, '_240w')))
  ? variant(file, '_240w') : variant(file, '_480w');

function galleryBlock(id, p) {
  // Per-image alt text lives in product.json → imageAlts (same order as images).
  const images = p.images.map((file, i) => ({
    src: `./${webp(file)}`,
    srcset: `./${variant(file, '_480w')} 480w, ./${variant(file, '_720w')} 720w, ./${variant(file, '_960w')} 960w, ./${webp(file)} 1254w`,
    fallback: `./${file}`,
    label: /back/i.test(file) ? 'back view' : 'front view',
    alt: (p.imageAlts && p.imageAlts[i]) || `${p.imageAlt}, ${/back/i.test(file) ? 'back view' : 'front view'}`,
  }));
  const main = images[0];
  const thumbs = images.length < 2 ? '' : `<div class="product-gallery__thumbnails" role="group" aria-label="Design images">${images.map((img, i) => `<button class="product-gallery__thumbnail${i === 0 ? ' is-active' : ''}" type="button" aria-label="Show ${img.label}" aria-controls="design-image-${id}" aria-pressed="${i === 0}" data-src="${img.src}" data-srcset="${img.srcset}" data-alt="${esc(img.alt)}"><img src="./${thumbFor(id, p.images[i])}" alt="${esc(img.alt)}" width="96" height="96" loading="lazy"></button>`).join('')}</div>`;
  return `<div class="photo"><img id="design-image-${id}" loading="eager" src="${main.src}" srcset="${main.srcset}" sizes="(max-width: 900px) calc(100vw - 40px), 48vw" data-fallback-src="${main.fallback}" alt="${esc(main.alt)}" width="1254" height="1254" decoding="async" fetchpriority="high" onerror="if(this.dataset.fallbackSrc){this.removeAttribute('srcset');this.src=this.dataset.fallbackSrc;delete this.dataset.fallbackSrc}">${thumbs}</div>`;
}

function priceBlock(p) {
  const { price, offer, original } = productPrice(p);
  return `<div class="price" aria-label="Embroidery from ${rupees(price)}">${offer ? `<span class="old">${rupees(original)}</span>` : ''}${rupees(price)}</div><p class="offer-note"><strong>Hand Aari work on the blouse you send us.</strong> The price covers the embroidery only; the blouse itself is not included.</p>`;
}

/** One accordion for everything about price and delivery (it used to be three overlapping ones). */
function pricingScopeBlock(p) {
  return `<details class="product-accordion product-accordion--price-scope"><summary>Price &amp; delivery</summary><div class="pricing-scope content-panel"><ul><li><strong>Included:</strong> ${esc(p.priceIncludes)}</li><li><strong>Quoted separately:</strong> ${esc(p.priceExcludes)}</li><li><strong>Delivery:</strong> ${esc(config.policy.shipping)}</li></ul><p>See the full <a href="/policies/">order and refund policy</a>.</p></div></details>`;
}

function howItWorksBlock() {
  return `<ol class="how-it-works" aria-label="How it works"><li><strong>1. Post your blouse</strong><span>Courier it to our Trichy studio after you confirm the quote.</span></li><li><strong>2. We hand-embroider it</strong><span>About ${esc(config.policy.turnaround)} at the frame.</span></li><li><strong>3. Tracked delivery back</strong><span>Anywhere in India, with a tracking link.</span></li></ol>`;
}

function faqBlock(p) {
  const name = designName(p);
  const items = p.faqs.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  return `<section class="product-faqs" aria-labelledby="product-faqs-title"><h2 id="product-faqs-title">${esc(name)} FAQs</h2><div class="faq">${items}</div></section>`;
}

/** A design-specific guide when one exists, otherwise the general guide for its category. */
function relatedGuide(id, p) {
  const specific = {
    'emerald-jhumka-elegance': ['jhumka-blouse-back-designs-aari-work', 'Jhumka blouse back designs with Aari work'],
  }[id];
  if (specific && fs.existsSync(path.join(root, 'blog', specific[0], 'index.html'))) return [`/blog/${specific[0]}/`, specific[1]];
  return p.category === 'bridal'
    ? ['/blog/how-to-choose-aari-embroidery-bridal-blouse/', 'How to choose an Aari embroidery style for your wedding blouse']
    : ['/blog/choose-aari-work-wedding-saree-colour/', 'How to choose Aari work colours for your wedding saree'];
}

/** Two other designs (same category first, then the closest price) and one guide, all from product.json. */
function relatedBlock(id, p) {
  const others = productIds.filter(other => other !== id).map(other => ({ id: other, ...products[other] }))
    .sort((a, b) => (a.category === p.category ? 0 : 1) - (b.category === p.category ? 0 : 1) || Math.abs(a.price - p.price) - Math.abs(b.price - p.price))
    .slice(0, 2);
  const designs = others.map(o => `<li><a href="/explore/designs/${o.id}/">${esc(designName(o))}</a></li>`).join('');
  const guide = relatedGuide(id, p);
  return `<section class="related-designs" aria-labelledby="related-designs-title"><h2 id="related-designs-title">You may also like</h2><ul>${designs}</ul></section>`
    + `<section class="related-guide" aria-label="Related guide"><span class="related-guide-label">From our blog</span><a class="related-guide-link" href="${guide[0]}"><span>Related guide</span><strong>${esc(guide[1])}</strong></a></section>`;
}

function productSchema(id, p) {
  const { price, offer } = productPrice(p);
  const url = `${SITE}/explore/designs/${id}/`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `${designName(p)} – Aari embroidery on your blouse`,
    description: `Hand Aari embroidery service: we embroider this design on the blouse you send us. ${p.description}`,
    image: p.images.map(file => `${SITE}/explore/designs/${id}/${webp(file)}`),
    sku: id,
    category: p.specs.category,
    brand: { '@type': 'Brand', name: 'Khadeeja Designs' },
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'INR',
      price,
      ...(offer ? { priceValidUntil: p.offerEndsOn } : {}),
      // Google's merchant listings reject MadeToOrder; InStock = the service can be ordered now.
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': biz.id },
      // Only the rate we can state honestly: free delivery to Trichy PIN codes (620xxx).
      // Courier elsewhere varies by place, so no rate is published for it.
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: 'IN',
          postalCodePrefix: config.policy.freeDeliveryPostcodePrefix,
        },
        shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'INR' },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: { '@type': 'QuantitativeValue', minValue: 14, maxValue: 21, unitCode: 'DAY' },
          transitTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 2, unitCode: 'DAY' },
        },
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'IN',
        returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
        merchantReturnLink: `${SITE}/policies/`,
      },
    },
  };
}

function syncProduct(html, id, file) {
  const p = products[id];
  html = setBlock(html, 'product-gallery', galleryBlock(id, p), { file, fallback: /<div class="photo">[\s\S]*?<\/div>(?=<div><span class="category">)/ });
  html = setBlock(html, 'product-category', `<span class="category">${esc(p.specs.category)} · Hand Aari on your blouse</span>`, { file, fallback: /<span class="category">[^<]*<\/span>/ });
  html = setBlock(html, 'product-price', priceBlock(p), { file, fallback: /<div class="price"[^>]*>[\s\S]*?<\/div>/ });
  html = setBlock(html, 'product-pricing-scope', pricingScopeBlock(p), {
    file, insert: (h, b) => h.replace('<!-- product-contact-actions:start -->', `${b}<!-- product-contact-actions:start -->`),
  });
  html = setBlock(html, 'product-how-it-works', howItWorksBlock(), { file, insert: (h, b) => h.replace('<!-- product-contact-actions:end -->', `<!-- product-contact-actions:end -->${b}`) });
  html = setBlock(html, 'product-faqs', faqBlock(p), { file, fallback: /<section><h2>[^<]*FAQs<\/h2>[\s\S]*?<\/section>/ });
  html = setBlock(html, 'testimonials', testimonialsBlock(), { file, insert: (h, b) => h.replace(/(<!-- product-faqs:start -->)/, `${b}$1`) });
  html = setBlock(html, 'product-related', relatedBlock(id, p), { file, insert: (h, b) => h.replace(/<\/main>/, `${b}</main>`) });
  html = setBlock(html, 'product-schema', jsonLd(productSchema(id, p), 'data-product'), {
    file, fallback: /<script type="application\/ld\+json">\{"@context":"https:\/\/schema\.org","@type":"Product"[\s\S]*?<\/script>/,
  });
  return html;
}

/* ------------------------------------------------------------------ price guide table */

/** Rupee bands for the price guide, generated from product.json so they always match listed prices. */
function priceTableBlock() {
  const bands = [
    ['Light / accent work', 'Neckline and sleeve borders, scattered motifs', p => p.price < 3000],
    ['Medium / balanced work', 'Several coordinated sections, beads and tassels', p => p.price >= 3000 && p.price < 6000],
    ['Heavy / bridal work', 'Dense motifs over most of the blouse, layered embellishment', p => p.price >= 6000],
  ];
  const rows = bands.map(([name, scope, test]) => {
    const list = productIds.map(id => ({ id, ...products[id] })).filter(test).sort((a, b) => a.price - b.price);
    if (!list.length) return '';
    const lo = list[0].price; const hi = list[list.length - 1].price;
    const range = lo === hi ? `from ${rupees(lo)}` : `${rupees(lo)}–${rupees(hi)}`;
    const links = list.map(p => `<a href="/explore/designs/${p.id}/">${esc(designName(p))}</a> (${rupees(p.price)})`).join(', ');
    return `<tr><th scope="row">${name}</th><td>${range}</td><td>${scope}</td><td>${links}</td></tr>`;
  }).join('');
  return `<div class="price-table-wrap"><table class="price-table"><caption>Khadeeja Designs Aari embroidery prices (embroidery on your blouse; blouse not included; courier outside Trichy quoted separately)</caption><thead><tr><th scope="col">Work level</th><th scope="col">Price</th><th scope="col">Typical coverage</th><th scope="col">Our designs</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

/* ------------------------------------------------------------------ FAQ schema */

/** FAQPage JSON-LD is rebuilt from the visible answers so the two can never disagree. */
function syncFaqSchema(html, file) {
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  const items = [...main.matchAll(/<details\b[^>]*>\s*<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)];
  if (!items.length) throw new Error(`${file}: FAQPage schema present but no visible FAQ items found`);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(([, q, a]) => ({ '@type': 'Question', name: plain(q), acceptedAnswer: { '@type': 'Answer', text: plain(a) } })),
  };
  return setBlock(html, 'faq-schema', jsonLd(schema, 'data-faq'), {
    file, fallback: /<script type="application\/ld\+json">\s*\{\s*"@context":\s*"https:\/\/schema\.org",\s*"@type":\s*"FAQPage"[\s\S]*?<\/script>/,
  });
}

/* ------------------------------------------------------------------ blog articles */
// The table of contents, "Continue reading" cards and community links are written into each
// article's HTML here (not built in the browser), so nothing shifts after load and crawlers see
// them. Titles, dates and order come from each article's own <h1> and <time datetime>.
const BLOG_DIR = path.join(root, 'blog');
const blogArticles = fs.readdirSync(BLOG_DIR, { withFileTypes: true })
  .filter(d => d.isDirectory() && fs.existsSync(path.join(BLOG_DIR, d.name, 'index.html')))
  .map(d => {
    const h = fs.readFileSync(path.join(BLOG_DIR, d.name, 'index.html'), 'utf8');
    const time = h.match(/<time\b[^>]*datetime="([^"]+)"[^>]*>([^<]*)<\/time>/);
    const h1 = h.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/);
    return time && h1 ? { slug: d.name, datetime: time[1], date: time[2].trim(), title: plain(h1[1]) } : null;
  })
  .filter(Boolean)
  .sort((a, b) => a.datetime.localeCompare(b.datetime));

const slugify = text => plain(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function articleContinueBlock(slug) {
  const i = blogArticles.findIndex(a => a.slug === slug);
  const card = (a, label, cls) => a ? `<a class="article-pagination-link ${cls}" href="../${a.slug}/"><span>${label}</span><strong>${esc(a.title)}</strong><small>${esc(a.date)}</small></a>` : '';
  const last = blogArticles.length - 1;
  const cards = i === 0
    ? card(blogArticles[1], 'Next article →', 'article-pagination-link--previous') + card(blogArticles[2], 'Also read', 'article-pagination-link--next')
    : i === last
      ? card(blogArticles[i - 1], '← Previous article', 'article-pagination-link--previous') + card(blogArticles[i - 2], 'Also read', 'article-pagination-link--next')
      : card(blogArticles[i - 1], '← Previous article', 'article-pagination-link--previous') + card(blogArticles[i + 1], 'Next article →', 'article-pagination-link--next');
  return `<div class="vine vine--continue" aria-hidden="true">${threadVineSvg()}</div><nav class="article-pagination" aria-label="Continue reading"><span class="article-pagination-label">Continue reading</span>${cards}</nav>`
    + `<section class="article-community" aria-labelledby="article-community-title"><h2 id="article-community-title">Continue the conversation &amp; read more</h2><p>Discuss Aari embroidery techniques, bridal blouse styling, or share your thoughts with our community.</p><div class="article-community-links"><a href="https://www.reddit.com/r/AariEmbroidery/" target="_blank" rel="noopener noreferrer" aria-label="Discuss Aari embroidery in the r/AariEmbroidery community">Join the community thread ↗</a><a href="https://medium.com/@khadeejadesigns" target="_blank" rel="noopener noreferrer" aria-label="Follow Khadeeja Designs articles on Medium">Follow our articles on Medium ↗</a></div></section>`;
}

function syncArticle(html, slug, file) {
  const open = '<article class="article-copy">';
  const start = html.indexOf(open);
  if (start === -1 || blogArticles.findIndex(a => a.slug === slug) === -1) return html;
  const bodyStart = start + open.length;
  const bodyEnd = (() => {
    const marker = html.indexOf('<!-- article-continue:start -->', bodyStart);
    const close = html.indexOf('</article>', bodyStart);
    return marker !== -1 && marker < close ? marker : close;
  })();

  // Stable ids on the article's own h2s (the contents list links to them).
  const used = new Set();
  const headings = [];
  const body = html.slice(bodyStart, bodyEnd).replace(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/g, (all, attrs, inner) => {
    let id = (attrs.match(/\bid="([^"]+)"/) || [])[1];
    if (!id) {
      const base = slugify(inner) || `section-${headings.length + 1}`;
      id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    }
    used.add(id);
    headings.push({ id, text: plain(inner) });
    const cls = (attrs.match(/\bclass="([^"]*)"/) || [])[1] || '';
    const classes = [...new Set([...cls.split(/\s+/).filter(Boolean), 'article-toc-heading'])].join(' ');
    const rest = attrs.replace(/\s*\b(?:id|class)="[^"]*"/g, '');
    return `<h2 id="${id}" class="${classes}"${rest}>${inner}</h2>`;
  });
  html = html.slice(0, bodyStart) + body + html.slice(bodyEnd);

  if (headings.length > 1) {
    const items = headings.map((h, i) => `<li><a href="#${h.id}"${i === 0 ? ' aria-current="location"' : ''}>${esc(h.text)}</a></li>`).join('');
    const toc = `<nav class="article-toc" aria-label="Table of contents"><span class="article-toc-title">On this page</span><ol>${items}</ol></nav>`;
    html = setBlock(html, 'article-toc', toc, { file, insert: (h, b) => h.replace(open, `${b}${open}`) });
    html = html.replace('<div class="article-layout">', '<div class="article-layout article-layout--with-toc">');
  }
  if (/class="article-byline"/.test(html)) {
    html = setBlock(html, 'article-continue', articleContinueBlock(slug), {
      file, insert: (h, b) => h.replace(/(<p class="article-byline">[\s\S]*?<\/p>)/, `$1${b}`),
    });
  }
  return html;
}

/* ------------------------------------------------------------------ WhatsApp CTAs on blog posts */

/** Fixed WhatsApp + Call bar on every blog post: the same component as the product pages (.mobile-contact-bar, shown under 900px). */
function articleContactBar(slug, title) {
  const message = `Hi Khadeeja Designs, I read "${title}" (${SITE}/blog/${slug}/) and I'd like to ask about Aari work.`;
  return `\n<div class="article-contact-bar mobile-contact-bar" role="group" aria-label="Contact Khadeeja Designs">`
    + `<a class="button button--gold mobile-contact-bar__whatsapp whatsapp-link" href="${esc(whatsappUrl(message))}" aria-label="Ask Khadeeja Designs on WhatsApp" data-contact-method="whatsapp" data-placement="sticky"><span class="whatsapp-label">WhatsApp</span></a>`
    + `<a class="button button--ghost mobile-contact-bar__call" href="tel:+${WA_NUMBER}" aria-label="Call Khadeeja Designs at ${displayPhone}" data-contact-method="call" data-placement="sticky">Call</a>`
    + '</div>\n';
}

/** In-article WhatsApp CTA, placed wherever an article has <!-- article-cta:start --><!-- article-cta:end -->. */
function articleCtaBlock(slug, title) {
  const message = `Hi Khadeeja Designs, I read "${title}" (${SITE}/blog/${slug}/). Can I send you a photo of my design?`;
  return `<div class="article-note article-whatsapp-note"><div class="vine vine--note" aria-hidden="true">${threadVineSvg()}</div><p>Have a reference photo or your saree? Send it on WhatsApp and we will tell you what the design would take. We reply within ${esc(config.replyWindow)}.</p>`
    + `<a class="button button--gold whatsapp-link article-whatsapp-button" href="${esc(whatsappUrl(message))}" data-contact-method="whatsapp" data-placement="inline" data-static-label>${WA_ICON}<span>Send a photo on WhatsApp</span></a></div>`;
}

const PRICE_BANDS = [
  { key: 'light', heading: 'Light / accent work', wording: 'light' },
  { key: 'medium', heading: 'Medium / balanced work', wording: 'medium' },
  { key: 'heavy', heading: 'Heavy / bridal statement work', wording: 'heavy bridal' },
];

/** Price guide: one CTA after the intro and a quote link under each price band, each with its own pre-filled message. */
function syncPriceGuideCtas(html, file) {
  const intro = `<div class="article-note article-whatsapp-note"><p>Not sure which band fits your design? Send us a photo on WhatsApp. We reply within ${esc(config.replyWindow)}.</p>`
    + `<a class="button button--gold whatsapp-link article-whatsapp-button" href="${esc(whatsappUrl("Hi, I saw the price guide. I'd like to know which price band fits my design."))}" data-contact-method="whatsapp" data-placement="intro" data-static-label>${WA_ICON}<span>Send a photo on WhatsApp</span></a></div>`;
  html = setBlock(html, 'price-cta-intro', intro, {
    file, insert: (h, b) => h.replace(/(<article class="article-copy">\s*<p>[\s\S]*?<\/p>)/, `$1${b}`),
  });
  for (const band of PRICE_BANDS) {
    const message = `Hi, I saw the price guide. I'd like a quote for ${band.wording} Aari work.`;
    const link = `<p class="article-whatsapp-quote"><a class="whatsapp-link" href="${esc(whatsappUrl(message))}" data-contact-method="whatsapp" data-placement="band_${band.key}" data-static-label>${WA_ICON}<span>Ask for a quote on WhatsApp</span></a></p>`;
    const heading = new RegExp(`(<h3>${band.heading.replace(/[/]/g, '\\/')}<\\/h3>\\s*<p>[\\s\\S]*?<\\/p>)`);
    html = setBlock(html, `price-cta-${band.key}`, link, { file, insert: (h, b) => h.replace(heading, `$1${b}`) });
  }
  return html;
}

/* ------------------------------------------------------------------ BlogPosting schema */

const metaContentOf = (html, prop) => (html.match(new RegExp(`<meta (?:property|name)="${prop}" content="([^"]*)"`)) || [])[1];
const ORG_REF = { '@type': 'Organization', '@id': biz.id, name: biz.name, url: biz.url, logo: biz.logo };
// Blog posts are bylined to the person who does the work (site-config.json author), not just the business.
const AUTHOR_REF = config.author ? {
  '@type': 'Person', '@id': `${SITE}/#author`, name: config.author.name, jobTitle: config.author.jobTitle,
  description: `${config.author.jobTitle} since ${config.author.since}, working at ${biz.name} in Trichy.`,
  url: `${SITE}/contact/#about`, worksFor: ORG_REF,
} : ORG_REF;

/**
 * BlogPosting built from the page itself: <h1>, meta description, hero image, og:image and dates.
 * datePublished = <time datetime>; dateModified = <meta property="article:modified_time">, which is
 * edited by hand when the article content changes (a git date would differ on Netlify's clone).
 */
function syncArticleSchema(html, slug, file) {
  const url = `${SITE}/blog/${slug}/`;
  const published = (html.match(/<time\b[^>]*datetime="([^"]+)"/) || [])[1];
  const legacyModified = (html.match(/"dateModified":"([^"]+)"/) || [])[1];
  let modified = metaContentOf(html, 'article:modified_time');
  if (!modified) {
    modified = legacyModified || published;
    html = html.replace(/(<meta property="article:published_time" content="[^"]*">)/, `$1\n<meta property="article:modified_time" content="${modified}">`);
  }
  const h1 = (html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '';
  const hero = heroImageOf(html);
  const og = metaContentOf(html, 'og:image');
  const images = [hero && `${url}${hero}`, og].filter(Boolean);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: plain(h1),
    description: metaContentOf(html, 'description'),
    image: [...new Set(images)],
    datePublished: published,
    dateModified: modified,
    author: AUTHOR_REF,
    publisher: ORG_REF,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    inLanguage: 'en-IN',
  };
  return setBlock(html, 'article-schema', jsonLd(schema, 'data-article'), {
    file, fallback: /<script type="application\/ld\+json">\{"@context":"https:\/\/schema\.org","@type":"Article"[\s\S]*?<\/script>/,
  });
}

function ogImageFor(rel) {
  const product = rel.match(/^explore\/designs\/([a-z0-9-]+)\/index\.html$/);
  if (product && fs.existsSync(path.join(root, 'explore/designs', product[1], 'og.jpg'))) return `${SITE}/explore/designs/${product[1]}/og.jpg`;
  const blog = rel.match(/^blog\/([a-z0-9-]+)\/index\.html$/);
  if (blog && fs.existsSync(path.join(root, 'blog', blog[1], 'og.jpg'))) return `${SITE}/blog/${blog[1]}/og.jpg`;
  return `${SITE}/images/og/default.jpg`;
}

let changed = 0;
for (const abs of walk()) {
  const rel = relPath(abs);
  let html = fs.readFileSync(abs, 'utf8');
  const before = html;
  const active = (html.match(/initPage\('([a-z]*)'\)/) || [])[1] || '';

  // Analytics + business entity live in one head block; drop the old per-page Clarity snippet.
  html = html.replace(/<script>\s*window\.addEventListener\("load", function \(\) \{\s*function loadClarity\(\)[\s\S]*?<\/script>\s*/, '');
  const og = ogImageFor(rel);
  const hasOg = /<meta property="og:image" content="[^"]*">/.test(html);
  html = html.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${og}">`)
    .replace(/<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${og}">`);
  html = setBlock(html, 'site-head', headBlock(hasOg), { file: rel, insert: (h, b) => h.replace(/(<meta charset="UTF-8">)/i, `$1\n${b}`) });

  html = setBlock(html, 'site-footer', footerBlock(), { file: rel, fallback: /<footer\b[\s\S]*?<\/footer>/ });
  html = setBlock(html, 'site-nav', navBlock(active), { file: rel, fallback: /<nav\b[^>]*>[\s\S]*?<\/nav>/ });

  if (/<!-- testimonials:start -->/.test(html)) html = setBlock(html, 'testimonials', testimonialsBlock(), { file: rel });
  if (/<!-- ordering-steps:start -->/.test(html)) html = setBlock(html, 'ordering-steps', orderingStepsBlock(), { file: rel });

  if (/<!-- price-table:start -->/.test(html)) html = setBlock(html, 'price-table', priceTableBlock(), { file: rel });
  html = html.replace(/<!-- thread-vine:start -->[\s\S]*?<!-- thread-vine:end -->/g, () => `<!-- thread-vine:start -->${threadVineSvg()}<!-- thread-vine:end -->`);
  if (/"@type":\s*"FAQPage"/.test(html)) html = syncFaqSchema(html, rel);

  const productId = (rel.match(/^explore\/designs\/([a-z0-9-]+)\/index\.html$/) || [])[1];
  if (productId && products[productId]) html = syncProduct(html, productId, rel);

  const articleSlug = (rel.match(/^blog\/([a-z0-9-]+)\/index\.html$/) || [])[1];
  if (articleSlug) html = syncArticle(html, articleSlug, rel);
  const article = articleSlug && blogArticles.find(a => a.slug === articleSlug);
  if (article) {
    html = setBlock(html, 'article-contact-bar', articleContactBar(article.slug, article.title), {
      file: rel, insert: (h, b) => h.replace(/<\/main>/, `</main>${b}`),
    });
  }
  if (article && /<!-- article-cta:start -->/.test(html)) html = setBlock(html, 'article-cta', articleCtaBlock(article.slug, article.title), { file: rel });
  if (articleSlug === 'aari-work-blouse-price-guide') html = syncPriceGuideCtas(html, rel);
  if (article) html = syncArticleSchema(html, articleSlug, rel);

  if (html !== before) { fs.writeFileSync(abs, html); changed += 1; }
}
console.log(`sync-site: ${changed} page(s) updated.`);
