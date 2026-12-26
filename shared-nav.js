/**
 * Khadeeja Designs shared site shell.
 *
 * Nav, footer, galleries, reviews, alt text, image sizes and all JSON-LD are written into the HTML at
 * build time (tools/sync-site.js). This file only adds behaviour: the mobile menu, the gallery, zoom,
 * front/back compare and review controls, page-to-page photo transitions, campaign-parameter
 * carry-over and analytics events.
 */

const CAMPAIGN_KEY = 'kd-campaign';
const isCampaignParam = key => /^utm_/i.test(key) || key === 'gclid' || key === 'fbclid';

function initPage() {
  document.querySelector('.hamburger')?.addEventListener('click', toggleMobileMenu);
  normaliseLegacyMarkup();
  decorateWhatsAppLinks();
  preserveCampaignParams();
  installContactLinkTracking();
  trackDesignView();
  initProductGallery();
  initProductZoom();
  initFrontBackCompare();
  initTestimonials();
  initContactBar();
}

/* Older pages use page-specific class names; map them onto the shared components. */
function normaliseLegacyMarkup() {
  document.querySelectorAll('.btn-gold, .cta, [data-button="gold"]').forEach(el => el.classList.add('button', 'button--gold'));
  document.querySelectorAll('.btn-ghost, [data-button="ghost"]').forEach(el => el.classList.add('button', 'button--ghost'));
  document.querySelectorAll('.faq, .seo-faq, .contact-faq').forEach(section => {
    if (section.querySelector('details')) section.classList.add('shared-question-section');
  });
  document.querySelectorAll('.product-contact-bar').forEach(bar => {
    bar.classList.add('mobile-contact-bar');
    bar.querySelector('.product-contact-bar__whatsapp')?.classList.add('mobile-contact-bar__whatsapp');
    bar.querySelector('.product-contact-bar__call')?.classList.add('mobile-contact-bar__call');
  });
}

/* ------------------------------------------------------------------ gallery and reviews */

/* Thumbnails are static HTML; swap both src and srcset so the browser really shows the chosen view. */
function initProductGallery() {
  const photo = document.querySelector('main.product .photo');
  const mainImage = photo?.querySelector(':scope > img');
  const buttons = photo ? [...photo.querySelectorAll('.product-gallery__thumbnail')] : [];
  if (!mainImage || buttons.length < 2) return;
  buttons.forEach(button => button.addEventListener('click', () => {
    mainImage.removeAttribute('srcset');
    if (button.dataset.srcset) mainImage.srcset = button.dataset.srcset;
    mainImage.src = button.dataset.src;
    if (button.dataset.alt) mainImage.alt = button.dataset.alt;
    buttons.forEach(item => {
      const selected = item === button;
      item.classList.toggle('is-active', selected);
      item.setAttribute('aria-pressed', String(selected));
    });
  }));
}

/* The phone contact bar steps aside while a section's own WhatsApp button ([data-own-cta]) is on screen. */
function initContactBar() {
  const bar = document.querySelector('.mobile-contact-bar');
  const own = document.querySelectorAll('[data-own-cta]');
  if (!bar || !own.length || !('IntersectionObserver' in window)) return;
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => visible[entry.isIntersecting ? 'add' : 'delete'](entry.target));
    bar.classList.toggle('is-away', visible.size > 0);
  }, { rootMargin: '0px 0px -84px 0px', threshold: 0.4 });   // -84px: the strip the bar itself covers
  own.forEach(el => observer.observe(el));
}

/* Reviews are static HTML; this only adds previous/next behaviour. */
function initTestimonials() {
  document.querySelectorAll('.testimonials').forEach(section => {
    const track = section.querySelector('.testimonials__track');
    const slides = track ? [...track.children] : [];
    const stars = section.querySelector('.testimonials__stars');
    const buttons = section.querySelectorAll('.testimonials__toolbar .testimonials__button');
    if (!slides.length || buttons.length < 2) return;
    let current = 0;
    const fit = () => { track.style.height = `${slides[current].offsetHeight}px`; };
    const show = (index, measure = true) => {
      current = (index + slides.length) % slides.length;
      track.style.transform = `translateX(-${current * 100}%)`;
      slides.forEach((slide, i) => slide.setAttribute('aria-hidden', String(i !== current)));
      const rating = Number(slides[current].dataset.rating) || 5;
      if (stars) {
        stars.textContent = `${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}`;
        stars.setAttribute('aria-label', `${rating} out of 5 stars`);
      }
      if (measure) fit();
    };
    buttons[0].addEventListener('click', () => show(current - 1));
    buttons[1].addEventListener('click', () => show(current + 1));
    show(0, !('ResizeObserver' in window));   // the observer measures after layout, without stalling the load
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(fit);
      slides.forEach(slide => observer.observe(slide));
    }
  });
}

/* Zoom on the main design photo. Mouse: hover to zoom, the zoom follows the pointer.
   Touch: tap to zoom, drag to look around, tap again to close. Keyboard: the Zoom button, then arrow keys. */
function initProductZoom() {
  const photo = document.querySelector('main.product .photo');
  const img = photo?.querySelector(':scope > img');
  if (!img) return;
  const pane = document.createElement('div');
  pane.className = 'photo-zoom';
  pane.setAttribute('aria-hidden', 'true');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'photo-zoom__toggle';
  toggle.setAttribute('aria-pressed', 'false');
  toggle.setAttribute('aria-label', 'Zoom in on the embroidery; use arrow keys to look around');
  toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6"/></svg><span>Zoom</span>';
  img.after(pane, toggle);
  photo.classList.add('has-zoom');

  let active = false;
  let pos = { x: 50, y: 50 };
  let tracked = false;
  let drag = null;
  const place = (x, y) => {
    pos = { x: Math.min(100, Math.max(0, x)), y: Math.min(100, Math.max(0, y)) };
    pane.style.backgroundPosition = `${pos.x}% ${pos.y}%`;
  };
  const fromEvent = event => {
    const box = pane.getBoundingClientRect();
    place((event.clientX - box.left) / box.width * 100, (event.clientY - box.top) / box.height * 100);
  };
  const open = (event, how) => {
    if (photo.classList.contains('is-comparing')) return;
    pane.style.backgroundImage = `url("${new URL(img.getAttribute('src'), window.location.href).href}")`;
    active = true;
    photo.classList.add('is-zoomed');
    toggle.setAttribute('aria-pressed', 'true');
    if (event) fromEvent(event); else place(50, 50);
    if (!tracked) { tracked = true; window.kdTrack?.('design_zoom_used', { zoom_input: how }); }
  };
  const close = () => {
    active = false;
    photo.classList.remove('is-zoomed');
    toggle.setAttribute('aria-pressed', 'false');
  };

  img.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') open(event, 'mouse'); });
  img.addEventListener('click', event => { if (event.pointerType !== 'mouse') open(event, 'touch'); });
  pane.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') close(); });
  pane.addEventListener('pointerdown', event => { drag = { x: event.clientX, y: event.clientY, moved: false }; });
  pane.addEventListener('pointermove', event => {
    if (!active) return;
    if (event.pointerType === 'mouse') { fromEvent(event); return; }
    if (!drag) return;
    // Touch: drag the photo like a magnifier, so the finger never hides the part being looked at.
    const box = pane.getBoundingClientRect();
    place(pos.x - (event.clientX - drag.x) / box.width * 160, pos.y - (event.clientY - drag.y) / box.height * 160);
    drag.moved = drag.moved || Math.abs(event.clientX - drag.x) + Math.abs(event.clientY - drag.y) > 6;
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  pane.addEventListener('pointerup', event => {
    if (event.pointerType !== 'mouse' && drag && !drag.moved) close();
    drag = null;
  });
  toggle.addEventListener('click', () => (active ? close() : open(null, 'button')));
  toggle.addEventListener('keydown', event => {
    if (!active) return;
    const step = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[event.key];
    if (step) { event.preventDefault(); place(pos.x + step[0], pos.y + step[1]); }
    if (event.key === 'Escape') close();
  });
  photo.querySelectorAll('.product-gallery__thumbnail').forEach(button => button.addEventListener('click', close));
}

/* Front and back in one frame with a divider to drag (a range input, so it also works by keyboard). */
function initFrontBackCompare() {
  const photo = document.querySelector('main.product .photo');
  const img = photo?.querySelector(':scope > img');
  const group = photo?.querySelector('.product-gallery__thumbnails');
  const buttons = group ? [...group.querySelectorAll('.product-gallery__thumbnail')] : [];
  const front = buttons.find(b => /front/i.test(b.getAttribute('aria-label') || ''));
  const back = buttons.find(b => /back/i.test(b.getAttribute('aria-label') || ''));
  if (!img || !front || !back) return;

  const compare = document.createElement('button');
  compare.type = 'button';
  compare.className = 'product-gallery__thumbnail product-gallery__compare';
  compare.setAttribute('aria-pressed', 'false');
  compare.setAttribute('aria-label', 'Front / back: compare the two photos');
  compare.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 2v20M8 10l-2 2 2 2M16 10l2 2-2 2"/></svg><span>Front / back</span>';
  group.appendChild(compare);

  let view = null;
  let tracked = false;
  const picture = button => {
    const el = document.createElement('img');
    el.className = 'photo-compare__img';
    el.src = button.dataset.src;
    if (button.dataset.srcset) el.srcset = button.dataset.srcset;
    el.sizes = img.sizes;
    el.alt = '';
    el.width = 1254;
    el.height = 1254;
    return el;
  };
  function open() {
    if (photo.classList.contains('is-zoomed')) photo.querySelector('.photo-zoom__toggle')?.click();
    view = document.createElement('div');
    view.className = 'photo-compare';
    view.style.setProperty('--pos', '50%');
    const backLayer = document.createElement('div');
    backLayer.className = 'photo-compare__back';
    backLayer.appendChild(picture(back));
    const range = document.createElement('input');
    range.type = 'range';
    range.min = '0';
    range.max = '100';
    range.value = '50';
    range.className = 'photo-compare__range';
    range.setAttribute('aria-label', 'Drag to compare the front (left) and back (right) of this design');
    range.addEventListener('input', () => view.style.setProperty('--pos', `${range.value}%`));
    view.append(picture(front), backLayer, range);
    view.insertAdjacentHTML('beforeend', '<span class="photo-compare__label photo-compare__label--front" aria-hidden="true">Front</span><span class="photo-compare__label photo-compare__label--back" aria-hidden="true">Back</span><span class="photo-compare__handle" aria-hidden="true"></span>');
    img.after(view);
    photo.classList.add('is-comparing');
    buttons.forEach(b => b.classList.remove('is-active'));
    compare.classList.add('is-active');
    compare.setAttribute('aria-pressed', 'true');
    if (!tracked) { tracked = true; window.kdTrack?.('design_compare_used'); }
  }
  function close() {
    view?.remove();
    view = null;
    photo.classList.remove('is-comparing');
    compare.classList.remove('is-active');
    compare.setAttribute('aria-pressed', 'false');
    const shown = buttons.find(b => b.dataset.src === img.getAttribute('src'));
    buttons.forEach(b => b.classList.toggle('is-active', b === shown));
  }
  compare.addEventListener('click', () => (view ? close() : open()));
  buttons.forEach(button => button.addEventListener('click', () => { if (view) close(); }));
}

/* ------------------------------------------------------------------ page transitions */

/* Following a design card, its photo grows into the design page's main photo (and shrinks back on the
   way back). Pages opt in with @view-transition in shared.css; the design page's photo carries
   view-transition-name: design-photo (product-page.css) and this names the matching card photo. */
const DESIGN_PATH = /^\/explore\/designs\/[^/]+\/$/;

function nameDesignPhoto(pathname, transition) {
  document.querySelectorAll('img[style*="view-transition-name"]').forEach(img => { img.style.viewTransitionName = ''; });
  if (!transition || document.querySelector('main.product') || !DESIGN_PATH.test(pathname)) return;
  const link = [...document.querySelectorAll('a[href*="/explore/designs/"]')]
    .find(a => a.pathname === pathname && a.querySelector('img') && a.offsetParent !== null);
  const img = link?.querySelector('img');
  if (!img) return;
  img.style.viewTransitionName = 'design-photo';
  transition.finished.finally(() => { img.style.viewTransitionName = ''; });
}
window.addEventListener('pageswap', event => {
  const url = event.activation?.entry?.url;
  if (url) nameDesignPhoto(new URL(url).pathname, event.viewTransition);
});
window.addEventListener('pagereveal', event => {
  const from = window.navigation?.activation?.from?.url;
  if (from) nameDesignPhoto(new URL(from).pathname, event.viewTransition);
});

/* ------------------------------------------------------------------ campaign parameters */

function campaignParamsFrom(params) {
  const campaign = new URLSearchParams();
  params.forEach((value, key) => { if (isCampaignParam(key)) campaign.set(key, value); });
  return campaign;
}

/* Keep utm_* / gclid / fbclid for the session and carry them onto every same-site link that is followed. */
function preserveCampaignParams() {
  const campaign = campaignParamsFrom(new URLSearchParams(window.location.search));
  let saved = '';
  try {
    if (campaign.toString()) sessionStorage.setItem(CAMPAIGN_KEY, campaign.toString());
    saved = sessionStorage.getItem(CAMPAIGN_KEY) || '';
  } catch (error) {
    console.warn('Campaign parameters could not be kept for this session', error);
  }
  if (!saved) saved = campaign.toString();
  if (!saved) return;

  document.addEventListener('click', event => {
    const anchor = event.target.closest('a[href]');
    if (!anchor) return;
    const destination = new URL(anchor.href, window.location.href);
    if (destination.origin !== window.location.origin) return;
    new URLSearchParams(saved).forEach((value, key) => {
      if (!destination.searchParams.has(key)) destination.searchParams.set(key, value);
    });
    anchor.href = destination.href;
  });
}

/* The campaign that brought this visitor: from the URL, else from this session (used by the contact form). */
function getCampaignParams() {
  let campaign = campaignParamsFrom(new URLSearchParams(window.location.search));
  try {
    if (!campaign.toString()) campaign = campaignParamsFrom(new URLSearchParams(sessionStorage.getItem(CAMPAIGN_KEY) || ''));
  } catch (error) {
    console.warn('Campaign parameters are unavailable for this enquiry', error);
  }
  return Object.fromEntries(campaign);
}

/* ------------------------------------------------------------------ thread vines */

/* Gold thread vines (.kd-vine, written by tools/sync-site.js) stitch themselves in when they scroll
   into view, then a glint runs along the thread while they stay on screen. The site-head block sets
   html.vine-ready only when motion is allowed; without it the vines are simply shown drawn. */
(function initThreadVines() {
  if (!document.documentElement.classList.contains('vine-ready')) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      entry.target.classList.toggle('is-live', entry.isIntersecting);
      if (entry.isIntersecting) entry.target.classList.add('is-drawn');
    }
  }, { threshold: 0.25 });
  const watch = () => document.querySelectorAll('.kd-vine').forEach(vine => observer.observe(vine));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch, { once: true });
  else watch();
})();

/* ------------------------------------------------------------------ analytics */

/* Interaction events for Microsoft Clarity (custom events plus session tags), e.g. planner_used or
   design_zoom_used. Clarity queues calls made before its script loads (stub in the site-head block). */
function trackUx(event, tags = {}) {
  if (typeof window.clarity !== 'function') return;
  for (const [key, value] of Object.entries(tags)) {
    if (value != null) window.clarity('set', key, String(value));
  }
  window.clarity('event', event);
}
window.kdTrack = trackUx;

function trackMarketingEvent(pixelEvent, gaEvent, parameters) {
  if (typeof window.fbq === 'function') window.fbq('track', pixelEvent, parameters);
  if (typeof window.gtag === 'function') window.gtag('event', gaEvent, parameters);
}

function installContactLinkTracking() {
  if (window.kdContactLinkTrackingInstalled) return;
  window.kdContactLinkTrackingInstalled = true;
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const reel = event.target.closest('[data-reel-facade]');
    if (reel) { trackClickEvent('reel_facade_click', reel.dataset.placement || 'reel'); return; }
    const link = event.target.closest('[data-contact-method]');
    if (!link) return;
    const method = link.dataset.contactMethod;
    const placement = link.dataset.placement || 'inline';
    if (method === 'reviews') { trackClickEvent('reviews_click', placement); return; }
    if (method === 'directions') { trackClickEvent('directions_click', placement); return; }
    if (method !== 'whatsapp' && method !== 'call') return;

    const designName = document.querySelector('main.product .title')?.textContent.trim();
    trackMarketingEvent('Contact', method === 'whatsapp' ? 'click_whatsapp' : 'click_call', {
      content_name: designName || 'Custom Aari embroidery',
      content_category: method === 'whatsapp' ? 'WhatsApp' : 'Phone'
    });
    trackClickEvent(method === 'whatsapp' ? 'whatsapp_click' : 'call_click', placement);
  });
}

/* whatsapp_click, call_click, directions_click, reel_facade_click {page_path, placement, lang}:
   GA4, Meta Pixel (custom event) and Clarity. GA4 and the Pixel only receive them once their IDs
   are set in site-config.json → analytics. */
function trackClickEvent(name, placement) {
  const params = { page_path: window.location.pathname, placement, lang: document.documentElement.lang || 'en' };
  if (typeof window.gtag === 'function') window.gtag('event', name, params);
  if (typeof window.fbq === 'function') window.fbq('trackCustom', name, params);
  if (typeof window.clarity === 'function') {
    window.clarity('set', `${name.replace(/_click$/, '')}_placement`, placement);
    window.clarity('set', 'lang', params.lang);
    window.clarity('event', name);
  }
}

function trackDesignView() {
  const product = document.querySelector('main.product');
  if (!product || window.kdViewContentTracked) return;
  window.kdViewContentTracked = true;
  const design = product.querySelector('.title')?.textContent.trim() || document.title;
  trackMarketingEvent('ViewContent', 'view_item', {
    content_name: design,
    content_type: 'product',
    items: [{ item_name: design }]
  });
}

/* ------------------------------------------------------------------ WhatsApp links */

/* Links marked data-static-label keep their own markup; the rest get the icon and a standard label. */
function decorateWhatsAppLinks() {
  document.querySelectorAll('a[href*="wa.me/"]:not([data-static-label])').forEach(link => {
    let icon = link.querySelector('.whatsapp-icon');
    if (!icon) {
      icon = document.createElement('img');
      icon.className = 'whatsapp-icon';
      icon.src = '/images/whatsapp-icon.webp';
      icon.alt = '';
      icon.setAttribute('aria-hidden', 'true');
      icon.width = 24;
      icon.height = 24;
    }
    const label = link.querySelector('.whatsapp-label') || document.createElement('span');
    label.className = 'whatsapp-label';
    label.textContent = 'WhatsApp';
    link.replaceChildren(icon, label);
    link.classList.add('whatsapp-link');
  });
}

/* ------------------------------------------------------------------ mobile menu */

/* Labels for the menu's screen-reader text, in the page's language (Tamil pages: <html lang="ta">). */
const MENU_LABELS = {
  en: { dialog: 'Mobile navigation', open: 'Open navigation menu', close: 'Close navigation menu' },
  ta: { dialog: 'மொபைல் வழிசெலுத்தல்', open: 'மெனு திறக்க', close: 'மெனு மூட' }
};
const menuLabels = () => MENU_LABELS[document.documentElement.lang === 'ta' ? 'ta' : 'en'];

function toggleMobileMenu() {
  if (document.getElementById('mob-menu')) { closeMobileMenu(true); return; }
  const hamburger = document.querySelector('.hamburger');

  const menu = document.createElement('div');
  menu.id = 'mob-menu';
  menu.setAttribute('role', 'dialog');
  menu.setAttribute('aria-modal', 'true');
  menu.setAttribute('aria-label', menuLabels().dialog);
  menu.setAttribute('tabindex', '-1');
  menu.className = 'mobile-menu';
  menu.style.top = `${document.querySelector('nav').offsetHeight}px`;

  /* Same links as the desktop nav (written by tools/sync-site.js → NAV_PAGES), so the two menus can't drift. */
  document.querySelectorAll('.nav-center .nav-link').forEach(link => {
    const a = document.createElement('a');
    a.textContent = link.textContent.trim();
    a.href = link.getAttribute('href');
    menu.appendChild(a);
  });
  const cta = document.createElement('a');
  const navCta = document.querySelector('.nav-center .nav-cta');
  cta.textContent = navCta?.textContent.trim() || 'Contact';
  cta.href = navCta?.getAttribute('href') || '/contact/';
  cta.className = 'button button--gold';
  menu.appendChild(cta);

  document.body.appendChild(menu);
  document.body.style.overflow = 'hidden';
  hamburger?.setAttribute('aria-expanded', 'true');
  hamburger?.setAttribute('aria-label', menuLabels().close);

  const onKeydown = e => {
    if (e.key === 'Escape') { e.preventDefault(); closeMobileMenu(true); return; }
    if (e.key !== 'Tab') return;
    const items = [...menu.querySelectorAll('a, button, [tabindex]:not([tabindex="-1"])')];
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  const onOutsideClick = e => {
    if (!menu.contains(e.target) && !hamburger?.contains(e.target)) closeMobileMenu(false);
  };
  menu.addEventListener('keydown', onKeydown);
  document.addEventListener('click', onOutsideClick);
  menu._cleanup = () => {
    menu.removeEventListener('keydown', onKeydown);
    document.removeEventListener('click', onOutsideClick);
  };
  menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => closeMobileMenu(false)));
  setTimeout(() => menu.querySelector('a')?.focus(), 0);
}

function closeMobileMenu(returnFocus) {
  const menu = document.getElementById('mob-menu');
  if (!menu) return;
  const hamburger = document.querySelector('.hamburger');
  menu._cleanup?.();
  menu.remove();
  document.body.style.overflow = '';
  hamburger?.setAttribute('aria-expanded', 'false');
  hamburger?.setAttribute('aria-label', menuLabels().open);
  if (returnFocus) hamburger?.focus();
}
