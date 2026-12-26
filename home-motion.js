/**
 * Khadeeja Designs homepage: turns the Selected designs row into a pinned horizontal scroll (phones and
 * desktop). Decoration only: every word, link and image is already in the static HTML. Nothing runs for
 * visitors who ask for reduced motion. The "making" film above it is aari-film.js.
 */
(function () {
  'use strict';

  if (!window.matchMedia || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!('IntersectionObserver' in window) || !CSS.supports('position', 'sticky')) return;

  const root = document.documentElement;
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const span = (p, a, b) => clamp((p - a) / (b - a));
  const ease = t => t * t * (3 - 2 * t);
  const report = (name, tags) => window.kdTrack?.(name, tags);

  /* ------------------------------------------------------------------ horizontal gallery */

  function initGallery() {
    const section = document.querySelector('.home-gallery');
    const inner = section?.querySelector('.home-gallery__inner');
    const track = section?.querySelector('.home-gallery__track');
    if (!section || !inner || !track) return null;
    const images = [...track.querySelectorAll('.gallery-card__media img')];
    let maxX = 0;

    function measure() {
      maxX = Math.max(0, track.scrollWidth - inner.clientWidth);
      section.style.setProperty('--gallery-h', `${inner.offsetHeight + maxX}px`);
    }

    // Keyboard users: tabbing to a card that is off to the side scrolls the page to bring it in.
    track.addEventListener('focusin', event => {
      if (!maxX) return;
      const item = event.target.closest('.home-gallery__item');
      if (!item) return;
      const want = clamp((item.offsetLeft - 52) / maxX);
      const top = section.getBoundingClientRect().top + scrollY;
      scrollTo({ top: top + want * maxX, behavior: 'instant' });
    });

    return {
      measure,
      update() {
        if (!maxX) return;
        const rect = section.getBoundingClientRect();
        if (rect.bottom < -50 || rect.top > innerHeight + 50) return;
        const p = clamp(-rect.top / maxX);
        const x = p * maxX;
        section.style.setProperty('--gx', x.toFixed(1));
        section.style.setProperty('--gp', p.toFixed(4));
        if (p > 0.98 && !section.dataset.tracked) { section.dataset.tracked = '1'; report('gallery_scrolled_to_end'); }
        // Images drift slightly against the scroll: depth without heavy work.
        const mid = inner.clientWidth / 2;
        for (const img of images) {
          const box = img.parentElement.getBoundingClientRect();
          const offset = (box.left + box.width / 2 - mid) / mid;
          img.style.setProperty('--px', `${(-offset * 8).toFixed(1)}px`);
        }
      },
    };
  }

  /* ------------------------------------------------------------------ loop */

  root.classList.add('motion-ready');
  const nav = document.querySelector('nav.site-header');
  const gallery = initGallery();
  let queued = false;

  function frame() {
    queued = false;
    gallery?.update();
  }
  function request() {
    if (!queued) { queued = true; requestAnimationFrame(frame); }
  }
  function measure() {
    root.style.setProperty('--nav-h', `${nav ? nav.offsetHeight : 0}px`);
    gallery?.measure();
    request();
  }

  measure();
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', measure);
  addEventListener('load', measure);
  document.fonts?.ready.then(measure);
})();
