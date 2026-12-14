/**
 * Khadeeja Designs: depth for a hero photo (figure[data-depth] containing one img).
 *
 * Decoration only. The blouse rises from a tilted, lying-down pose when the page opens (the same
 * move as the homepage story, where the cut silk stands up), then sways slowly. On desktop it leans
 * toward the mouse and a soft highlight follows the pointer; as the hero scrolls away it tips back.
 * Styles live under HERO DEPTH in shared.css. Nothing runs for visitors who ask for reduced motion.
 */
(function () {
  'use strict';

  if (!window.matchMedia || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  const clamp = (v, lo = -1, hi = 1) => Math.min(hi, Math.max(lo, v));
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  for (const figure of document.querySelectorAll('[data-depth]')) {
    const img = figure.querySelector('img');
    if (!img) continue;
    figure.classList.add('is-3d');
    // The highlight is masked to the photo itself (same image, fit and position), so it never lights the page.
    const fitMask = () => {
      const style = getComputedStyle(img);
      figure.style.setProperty('--depth-mask', `url("${img.currentSrc || img.src}")`);
      figure.style.setProperty('--depth-fit', style.objectFit === 'cover' ? 'cover' : 'contain');
      figure.style.setProperty('--depth-pos', style.objectPosition);
    };
    if (img.complete) fitMask(); else img.addEventListener('load', fitMask, { once: true });
    addEventListener('resize', fitMask);
    const pointer = { x: 0, y: 0 };
    let queued = false;

    function apply() {
      queued = false;
      const box = figure.getBoundingClientRect();
      const away = clamp(-box.top / box.height, 0, 1);     // 0 in view → 1 scrolled past
      figure.style.setProperty('--rx', `${(away * 24 - pointer.y * 6).toFixed(2)}deg`);
      figure.style.setProperty('--ry', `${(pointer.x * 10).toFixed(2)}deg`);
      figure.style.setProperty('--tz', `${(-away * 60).toFixed(1)}px`);
      figure.style.setProperty('--lx', `${(50 + pointer.x * 32).toFixed(1)}%`);
      figure.style.setProperty('--ly', `${(38 + pointer.y * 24).toFixed(1)}%`);
    }
    const request = () => { if (!queued) { queued = true; requestAnimationFrame(apply); } };

    if (fine) {
      const area = figure.closest('section, main') || figure.parentElement;
      area.addEventListener('pointermove', event => {
        const box = figure.getBoundingClientRect();
        pointer.x = clamp((event.clientX - box.left) / box.width * 2 - 1);
        pointer.y = clamp((event.clientY - box.top) / box.height * 2 - 1);
        request();
      });
      area.addEventListener('pointerleave', () => { pointer.x = 0; pointer.y = 0; request(); });
    }
    addEventListener('scroll', request, { passive: true });
    apply();
  }
})();
