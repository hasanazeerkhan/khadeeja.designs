/**
 * Khadeeja Designs Aari motif: one mango (paisley) motif shared by the homepage "making" story
 * (home-motion.js) and the "Plan your blouse" preview (planner.js). Decoration only.
 *
 * Artwork is in a 400 × 400 viewBox. Each part has a `role` so callers can choose how much of the
 * motif to show, and an optional `beads` type that says what to string along that line.
 */
(function () {
  'use strict';

  const SVG = 'http://www.w3.org/2000/svg';
  const petal = 'M196 232 C186 214 186 200 196 190 C206 200 206 214 196 232';

  const PARTS = [
    { role: 'outline', d: 'M200 342 C128 342 86 290 92 228 C98 160 150 112 214 94 C258 82 298 92 306 122 C313 148 290 166 270 156 C254 148 256 126 274 124', beads: 'pearl' },
    { role: 'outline', d: 'M292 160 C312 210 302 282 262 318 C246 333 224 342 200 342', beads: 'pearl' },
    { role: 'inner', d: 'M200 312 C148 312 120 274 124 228 C128 180 166 146 212 134 C240 127 262 136 266 156 C272 196 268 252 246 286 C234 302 218 312 200 312' },
    ...[0, 60, 120, 180, 240, 300].map(a => ({ role: 'flower', d: petal, t: `rotate(${a} 196 232)`, beads: 'tip' })),
    { role: 'flower', d: 'M188 232 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0', beads: 'centre' },
    { role: 'vine', d: 'M200 342 C170 372 110 378 70 352 C44 335 40 300 62 290' },
    { role: 'vine', d: 'M200 342 C236 370 300 374 336 342 C356 324 356 296 336 290' },
    { role: 'leaf', d: 'M96 362 C80 346 84 328 102 320 C110 338 106 352 96 362', beads: 'leaf' },
    { role: 'leaf', d: 'M300 364 C318 350 318 332 300 322 C290 338 292 352 300 364', beads: 'leaf' },
    { role: 'leaf', d: 'M306 122 C326 102 346 102 360 114 C346 132 326 134 306 122', beads: 'leaf' },
    { role: 'vine', d: 'M92 228 C66 214 56 186 70 168 C80 156 96 162 92 176' },
  ];

  const BEADS = {
    pearl: { r: 3.4, fill: '#F3EAD8' },
    tip: { r: 4.2, fill: '#B3243A' },
    centre: { r: 5.5, fill: '#D4A017' },
    leaf: { r: 3.6, fill: '#2F7D4F' },
  };

  function el(name, attrs = {}, parent) {
    const node = document.createElementNS(SVG, name);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (parent) parent.appendChild(node);
    return node;
  }

  /** Bead positions along one part, in viewBox units. `host` is any SVG element in the document. */
  function beadPoints(part, host) {
    if (!part.beads) return [];
    const probe = el('path', { d: part.d, ...(part.t ? { transform: part.t } : {}) }, host);
    const len = probe.getTotalLength();
    const at = part.beads === 'pearl' ? steps(14, len - 6, 15)
      : part.beads === 'tip' ? [len * 0.5]
      : part.beads === 'centre' ? [0]
      : [len * 0.25, len * 0.75];
    const matrix = part.t ? probe.transform.baseVal.consolidate()?.matrix : null;
    const points = at.map(d => {
      if (part.beads === 'centre') return { x: 196, y: 232 };
      const p = probe.getPointAtLength(d);
      return matrix ? new DOMPoint(p.x, p.y).matrixTransform(matrix) : { x: p.x, y: p.y };
    });
    probe.remove();
    return points.map(p => ({ x: +p.x.toFixed(1), y: +p.y.toFixed(1), ...BEADS[part.beads] }));
  }

  function steps(from, to, step) {
    const out = [];
    for (let v = from; v <= to; v += step) out.push(v);
    return out;
  }

  window.kdMotif = { PARTS, BEADS, el, beadPoints };
})();
