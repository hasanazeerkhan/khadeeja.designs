/**
 * The Aari work blouse design planner on /design-your-aari-work-blouse/.
 *
 * The form, the examples and the WhatsApp link are static HTML and work without this file
 * (the link then sends the plain greeting). This adds the live motif preview, the booking-date
 * estimate, a WhatsApp message that carries the visitor's choices, and the colour chart's
 * "Try it" links (a[data-saree][data-thread][data-coverage], plain #plan links without JS).
 *
 * Day counts come from data attributes on the section, so they can be changed in index.html
 * without touching code: data-work-days (turnaround, upper end), data-courier-days (one way),
 * data-brief-days (agreeing the design and quote).
 */
(function () {
  'use strict';

  const section = document.querySelector('.planner');
  const form = section?.querySelector('.planner__form');
  const svg = section?.querySelector('.planner__svg');
  const send = section?.querySelector('.planner__send');
  if (!section || !form || !svg || !send || !window.kdMotif) return;

  const { PARTS, el, beadPoints } = window.kdMotif;
  const motionOk = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const track = (name, tags) => window.kdTrack?.(name, tags);
  const choiceOut = section.querySelector('[data-planner-choice]');
  const timelineOut = section.querySelector('[data-planner-timeline]');
  const dateInput = form.querySelector('input[name="date"]');
  const examples = [...section.querySelectorAll('.planner__examples [data-coverage]')];

  const COVERAGE = {
    Simple: { roles: ['outline', 'flower'], beads: [], note: 'neckline and sleeve borders' },
    Medium: { roles: ['outline', 'flower', 'inner', 'vine'], beads: ['tip', 'centre'], note: 'borders plus motifs on the back' },
    'Heavy bridal': { roles: ['outline', 'flower', 'inner', 'vine', 'leaf'], beads: ['tip', 'centre', 'pearl', 'leaf'], note: 'full back, sleeves and beadwork' },
  };
  const MULTI = { outline: '#D4A017', inner: '#C2304B', flower: '#E07AA0', vine: '#D4A017', leaf: '#3E9A5E' };

  /* ------------------------------------------------------------------ preview drawing */

  const defs = el('defs', {}, svg);
  const weave = el('pattern', { id: 'pl-weave', width: 6, height: 6, patternUnits: 'userSpaceOnUse' }, defs);
  el('path', { d: 'M0 6 L6 0 M-1 1 L1 -1 M5 7 L7 5', stroke: 'rgba(255,255,255,.07)', 'stroke-width': 1 }, weave);
  const glow = el('radialGradient', { id: 'pl-light', cx: '45%', cy: '35%', r: '75%' }, defs);
  el('stop', { offset: '0', 'stop-color': '#fff', 'stop-opacity': '.12' }, glow);
  el('stop', { offset: '1', 'stop-color': '#000', 'stop-opacity': '.35' }, glow);
  const fabric = el('rect', { width: 400, height: 400 }, svg);
  el('rect', { width: 400, height: 400, fill: 'url(#pl-weave)' }, svg);
  el('rect', { width: 400, height: 400, fill: 'url(#pl-light)' }, svg);

  const parts = PARTS.map(part => {
    const g = el('g', { class: 'pl-part', 'data-role': part.role }, svg);
    const t = part.t ? { transform: part.t } : {};
    const base = el('path', { d: part.d, class: 'pl-base', pathLength: 1, ...t }, g);
    const link = el('path', { d: part.d, class: 'pl-link', ...t }, g);
    return { part, g, base, link, shown: false };
  });
  const beadLayer = el('g', {}, svg);
  const beads = PARTS.flatMap(part => beadPoints(part, beadLayer).map(b => ({
    type: part.beads,
    node: el('circle', { cx: b.x, cy: b.y, r: b.r, fill: b.fill, class: 'pl-bead' }, beadLayer),
  })));

  /* ------------------------------------------------------------------ colour helpers */

  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (hex, to, amount) => `rgb(${rgb(hex).map((c, i) => Math.round(c + (to[i] - c) * amount)).join(',')})`;
  const luminance = hex => {
    const [r, g, b] = rgb(hex).map(c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

  /* ------------------------------------------------------------------ state → view */

  const value = name => form.querySelector(`input[name="${name}"]:checked`);
  let first = true;

  const barLink = document.querySelector('.site-contact-bar .mobile-contact-bar__whatsapp');

  function render() {
    const saree = value('saree');
    const thread = value('thread');
    const coverage = value('coverage')?.value || 'Simple';
    const plan = COVERAGE[coverage];
    const sareeHex = saree.dataset.hex;
    const threadHex = thread.dataset.hex;

    fabric.setAttribute('fill', sareeHex);
    for (const p of parts) {
      const colour = threadHex === 'multi' ? MULTI[p.part.role] : threadHex;
      p.base.setAttribute('stroke', mix(colour, [0, 0, 0], 0.38));
      p.link.setAttribute('stroke', colour);
      const show = plan.roles.includes(p.part.role);
      if (show && !p.shown && motionOk && !first) {
        p.g.classList.remove('is-drawing');
        void p.g.getBBox();          // restart the draw animation
        p.g.classList.add('is-drawing');
      }
      p.g.classList.toggle('is-hidden', !show);
      p.shown = show;
    }
    beads.forEach((b, i) => {
      b.node.classList.toggle('is-on', plan.beads.includes(b.type));
      b.node.style.transitionDelay = motionOk ? `${(i % 24) * 18}ms` : '0ms';
    });

    examples.forEach(a => a.classList.toggle('is-match', a.dataset.coverage === coverage));

    const subtle = threadHex !== 'multi' && contrast(sareeHex, threadHex) < 1.7;
    choiceOut.textContent = `${saree.value} saree, ${thread.value.toLowerCase()} thread, ${coverage.toLowerCase()} embroidery (${plan.note}).`
      + (subtle ? ` ${thread.value} on ${saree.value.toLowerCase()} gives a soft tone-on-tone look; ask us about contrast options too.` : '');

    const timeline = estimate(dateInput.value);
    timelineOut.hidden = !timeline;
    timelineOut.textContent = timeline?.text || '';
    timelineOut.classList.toggle('is-urgent', Boolean(timeline?.urgent));

    send.href = whatsappUrl(send.href, [
      "Hi Khadeeja Designs, I'd like Aari work on my blouse.",
      `Saree colour: ${saree.value}`,
      `Thread: ${thread.value}`,
      `Embroidery: ${coverage} (${plan.note})`,
      ...(timeline ? [`Event date: ${formatDate(timeline.event)}`] : []),
      'Here is my saree photo:',
    ].join('\n'));
    if (barLink) barLink.href = send.href;   // the phone bar sends the same plan
    first = false;
  }

  /* ------------------------------------------------------------------ dates */

  const DAY = 86400000;
  const days = key => Number(section.dataset[key]) || 0;
  const formatDate = d => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  function estimate(raw) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw || '');
    if (!m) return null;
    const event = new Date(+m[1], +m[2] - 1, +m[3]);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const reachBy = new Date(event - (days('workDays') + days('courierDays')) * DAY);
    const messageBy = new Date(reachBy - (days('courierDays') + days('briefDays')) * DAY);
    if (event < today) return { event, text: 'That date has already passed. Choose your upcoming event date.' };
    if (today > reachBy) return { event, urgent: true, text: `Your event is close. Message us today and we will tell you honestly whether we can finish in time for ${formatDate(event)}.` };
    if (today > messageBy) return { event, urgent: true, text: `Message us now: your blouse should reach our Trichy studio by ${formatDate(reachBy)}.` };
    return { event, text: `Message us by ${formatDate(messageBy)}. Your blouse should reach our Trichy studio by ${formatDate(reachBy)}.` };
  }

  function whatsappUrl(current, text) {
    // encodeURIComponent, not URLSearchParams: WhatsApp shows a "+" from form encoding literally.
    const url = new URL(current);
    return `${url.origin}${url.pathname}?text=${encodeURIComponent(text)}`;
  }

  /* ------------------------------------------------------------------ wiring */

  const today = new Date();
  dateInput.min = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  let used = false;
  form.addEventListener('change', event => {
    render();
    if (!used) { used = true; track('planner_used'); }
    if (event.target === dateInput && dateInput.value) track('planner_date_set');
  });
  form.addEventListener('submit', event => event.preventDefault());
  document.addEventListener('click', event => {
    const preset = event.target.closest('a[data-saree][data-thread][data-coverage]');
    if (!preset) return;
    for (const name of ['saree', 'thread', 'coverage']) {
      const input = [...form.querySelectorAll(`input[name="${name}"]`)].find(i => i.value === preset.dataset[name]);
      if (input) input.checked = true;
    }
    render();
    track('planner_preset', { planner_saree: preset.dataset.saree, planner_thread: preset.dataset.thread });
  });
  send.addEventListener('click', () => track('planner_sent', {
    planner_coverage: value('coverage')?.value,
    planner_thread: value('thread')?.value,
  }));
  section.classList.add('planner--live');
  render();
})();
