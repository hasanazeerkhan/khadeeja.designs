/**
 * Khadeeja Designs shared site shell.
 *
 * Nav, footer, galleries, reviews, alt text, image sizes and all JSON-LD are written into the HTML at
 * build time (tools/sync-site.js). This file only adds behaviour: the mobile menu, the gallery and
 * review controls, campaign-parameter carry-over and analytics events.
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
  initTestimonials();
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
    const show = index => {
      current = (index + slides.length) % slides.length;
      track.style.transform = `translateX(-${current * 100}%)`;
      slides.forEach((slide, i) => slide.setAttribute('aria-hidden', String(i !== current)));
      const rating = Number(slides[current].dataset.rating) || 5;
      if (stars) {
        stars.textContent = `${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}`;
        stars.setAttribute('aria-label', `${rating} out of 5 stars`);
      }
      fit();
    };
    buttons[0].addEventListener('click', () => show(current - 1));
    buttons[1].addEventListener('click', () => show(current + 1));
    show(0);
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(fit);
      slides.forEach(slide => observer.observe(slide));
    }
  });
}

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

/* ------------------------------------------------------------------ analytics */

function trackMarketingEvent(pixelEvent, gaEvent, parameters) {
  if (typeof window.fbq === 'function') window.fbq('track', pixelEvent, parameters);
  else console.warn(`Meta Pixel is unavailable; ${pixelEvent} was not sent`);
  if (typeof window.gtag === 'function') window.gtag('event', gaEvent, parameters);
  else console.warn(`GA4 is unavailable; ${gaEvent} was not sent`);
}

function installContactLinkTracking() {
  if (window.kdContactLinkTrackingInstalled) return;
  window.kdContactLinkTrackingInstalled = true;
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('[data-contact-method]');
    if (!link) return;
    const method = link.dataset.contactMethod;
    if (method !== 'whatsapp' && method !== 'call') return;

    const designName = document.querySelector('main.product .title')?.textContent.trim();
    trackMarketingEvent('Contact', method === 'whatsapp' ? 'click_whatsapp' : 'click_call', {
      content_name: designName || 'Custom Aari embroidery',
      content_category: method === 'whatsapp' ? 'WhatsApp' : 'Phone'
    });
    if (method === 'whatsapp') trackWhatsAppClick(link.dataset.placement || 'inline');
  });
}

/* whatsapp_click {page_path, placement}: GA4, Meta Pixel (custom event) and Clarity.
   GA4 and the Pixel only receive it once their IDs are set in site-config.json → analytics. */
function trackWhatsAppClick(placement) {
  const params = { page_path: window.location.pathname, placement };
  if (typeof window.gtag === 'function') window.gtag('event', 'whatsapp_click', params);
  if (typeof window.fbq === 'function') window.fbq('trackCustom', 'whatsapp_click', params);
  if (typeof window.clarity === 'function') {
    window.clarity('set', 'whatsapp_placement', placement);
    window.clarity('event', 'whatsapp_click');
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
    const isProductLink = link.classList.contains('product-whatsapp');
    let icon = link.querySelector('.whatsapp-icon');
    if (!icon) {
      icon = document.createElement('img');
      icon.className = 'whatsapp-icon';
      icon.src = '/images/whatsapp-icon.png';
      icon.alt = '';
      icon.setAttribute('aria-hidden', 'true');
      icon.width = 24;
      icon.height = 24;
    }
    if (isProductLink) {
      const prefix = link.querySelector('.whatsapp-prefix') || document.createElement('span');
      prefix.className = 'whatsapp-prefix';
      prefix.textContent = 'Discuss on';
      link.replaceChildren(prefix, icon);
      const currentLabel = link.getAttribute('aria-label') || '';
      link.setAttribute('aria-label', currentLabel.replace(/^Chat about this design on WhatsApp/i, 'Discuss this design on WhatsApp'));
    } else {
      const label = link.querySelector('.whatsapp-label') || document.createElement('span');
      label.className = 'whatsapp-label';
      label.textContent = 'WhatsApp';
      link.replaceChildren(icon, label);
    }
    link.classList.add('whatsapp-link');
  });
}

/* ------------------------------------------------------------------ mobile menu */

function toggleMobileMenu() {
  if (document.getElementById('mob-menu')) { closeMobileMenu(true); return; }
  const hamburger = document.querySelector('.hamburger');

  const menu = document.createElement('div');
  menu.id = 'mob-menu';
  menu.setAttribute('role', 'dialog');
  menu.setAttribute('aria-modal', 'true');
  menu.setAttribute('aria-label', 'Mobile navigation');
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
  cta.textContent = 'Contact';
  cta.href = '/contact/';
  cta.className = 'button button--gold';
  menu.appendChild(cta);

  document.body.appendChild(menu);
  document.body.style.overflow = 'hidden';
  hamburger?.setAttribute('aria-expanded', 'true');
  hamburger?.setAttribute('aria-label', 'Close navigation menu');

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
  hamburger?.setAttribute('aria-label', 'Open navigation menu');
  if (returnFocus) hamburger?.focus();
}
