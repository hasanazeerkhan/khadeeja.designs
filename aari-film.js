/**
 * Khadeeja Designs homepage: the "From your blouse to hand Aari work" film.
 *
 * A close-up of one medallion being made, drawn on a canvas: the blouse fabric is laced onto the
 * wooden frame, the motif is traced, the hooked Aari needle works it in chain stitch, beads and
 * stones go on, and the camera pulls back to the real blouse. The medallion is modelled on the one at
 * the centre front of the hero photo (PHOTO below), so the last shot lands on the real embroidery.
 *
 * Decoration only: every word is in the static HTML. It plays once while on screen, pauses off
 * screen, and has step, pause and replay buttons. Visitors who ask for reduced motion keep the
 * static photo and the list of steps.
 *
 * Every frame is a pure function of the film time, so steps can be jumped to in any order.
 * World units: 0,0 is the centre of the medallion, which is about 200 units in radius.
 */
(function () {
  'use strict';

  const section = document.querySelector('.making');
  const canvas = section?.querySelector('.making__film');
  if (!canvas?.getContext || !('IntersectionObserver' in window)) return;
  if (!window.matchMedia || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const ctx = canvas.getContext('2d');
  const TAU = Math.PI * 2;
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const span = (t, a, b) => clamp((t - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const polar = (r, deg) => [r * Math.cos(deg * TAU / 360), r * Math.sin(deg * TAU / 360)];
  const layer = (w, h = w) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
  // Repeatable "random" numbers, so the wood grain and weave are the same on every visit.
  const noise = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

  /* ------------------------------------------------------------------ the timetable (seconds) */

  const STEPS = [0, 6.2, 15, 21.4];          // when each of the four steps starts
  const END = 27.4;
  const CAPTIONS = [
    [2.3, 'Stretched on the Aari frame'], [6.2, 'Motif traced'], [11, 'Chain stitch, one loop at a time'],
    [15, 'Every petal, by hand'], [18.3, 'Beads and pearls'], [21.4, 'Stones'], [Infinity, 'Your finished blouse'],
  ];
  // The centre-front medallion in the 1280px hero photo, and how many world units one photo pixel is.
  const PHOTO = { x: 640, y: 631.7, w: 1280, h: 853, unit: 6.25 };
  const CLOTH = { x: 0, y: -200, half: 520 };

  /* ------------------------------------------------------------------ the motif */

  const STITCH = 22;                          // distance from one chain loop to the next
  function sampled(fn, steps = 160) {         // a curve as points with running length
    const pts = [];
    let len = 0;
    for (let i = 0; i <= steps; i++) {
      const [x, y] = fn(i / steps);
      if (i) len += Math.hypot(x - pts[i - 1].x, y - pts[i - 1].y);
      pts.push({ x, y, len });
    }
    return { pts, len };
  }
  function at(path, d) {
    const { pts } = path;
    let i = 1;
    while (i < pts.length - 1 && pts[i].len < d) i++;
    const a = pts[i - 1], b = pts[i], t = clamp((d - a.len) / (b.len - a.len || 1));
    return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), angle: Math.atan2(b.y - a.y, b.x - a.x) };
  }
  const ring = (r, from) => sampled(t => polar(r, from + t * 360));
  const line = (y0, y1) => sampled(t => [0, lerp(y0, y1, t)], 4);
  const petal = deg => {
    const p = [polar(122, deg - 9), polar(198, deg - 14), polar(198, deg + 14), polar(122, deg + 9)];
    return sampled(t => {
      const u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      return [0, 1].map(k => p.reduce((sum, q, i) => sum + q[k] * w[i], 0));
    }, 40);
  };
  const paths = [ring(110, -160), ring(58, -90), ...Array.from({ length: 16 }, (_, i) => petal(-90 + i * 22.5)), line(-206, -640), line(206, 250)];

  const stitches = [];
  const dots = [];                            // the tracing
  for (const path of paths) {
    const n = Math.round(path.len / STITCH);
    for (let i = 0; i < n; i++) {
      const a = at(path, path.len * i / n), b = at(path, path.len * (i + 1) / n);
      stitches.push({ x: a.x, y: a.y, angle: Math.atan2(b.y - a.y, b.x - a.x), len: Math.hypot(b.x - a.x, b.y - a.y), tx: b.x, ty: b.y });
    }
    for (let d = 0; d < path.len; d += 7) dots.push(at(path, d));
  }

  const GOLD = ['#4a2e0b', '#b07f2c', '#f0d27e', '#fff8dc'];
  const RED = ['#3d0207', '#b50d1c', '#f0424a', '#fff'];
  const PEARL = ['#8d7a62', '#e9dfcf', '#fffdf7', '#fff'];
  const CORAL = ['#8a3a2c', '#ee9c86', '#ffd9cb', '#fff'];
  const beads = [];                           // { x, y, rx, ry, angle, colours, kind, t: when it lands }
  const string = (from, to, list) => list.forEach((b, i) => beads.push({ angle: 0, ...b, t: lerp(from, to, i / Math.max(1, list.length - 1)) }));
  const around = (n, r, make, start = -90) => Array.from({ length: n }, (_, i) => { const deg = start + i * 360 / n; const [x, y] = polar(r, deg); return { x, y, ...make(deg) }; });
  string(15.7, 16.7, around(16, 151, deg => ({ rx: 27, ry: 14, angle: deg * TAU / 360, colours: GOLD })));
  string(16.5, 17.3, around(22, 84, () => ({ rx: 9.5, ry: 9.5, colours: PEARL })));
  string(17.4, 17.4, [{ x: 0, y: 0, rx: 37, ry: 37, colours: GOLD }]);
  string(17.3, 18.1, around(32, 200, () => ({ rx: 8.5, ry: 8.5, colours: GOLD }), -84.4));
  string(18.7, 20.4, [
    { x: 0, y: 262, rx: 24, ry: 24, colours: CORAL },
    { x: 0, y: -306, rx: 45, ry: 45, colours: RED },
    ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => ({ x: sx * 37, y: -500 + sy * 37, rx: 45, ry: 8.5, angle: -sx * sy * TAU / 8, colours: GOLD, kind: 'tube' })),
    { x: 0, y: -500, rx: 36, ry: 36, colours: RED, kind: 'stone' },
    { x: -80, y: -500, rx: 10, ry: 10, colours: GOLD }, { x: 80, y: -500, rx: 10, ry: 10, colours: GOLD },
    { x: 0, y: -640, rx: 40, ry: 40, colours: RED },
  ]);

  /* ------------------------------------------------------------------ materials, painted once per size */

  let W = 0, H = 0, S = 1;                    // canvas pixels, and pixels per world unit at zoom 1
  let art = null;

  // Light always comes from the top left, so every piece is painted at its own angle.
  function paintBead(b, k) {
    const pad = 12, size = (Math.max(b.rx, b.ry) + pad) * 2 * k;
    const c = layer(size), g = c.getContext('2d');
    g.scale(k, k);
    g.translate(size / k / 2, size / k / 2);
    const body = (dx = 0, dy = 0, grow = 0) => {
      g.save(); g.translate(dx, dy); g.rotate(b.angle); g.beginPath();
      if (b.kind === 'stone') { g.moveTo(b.rx + grow, 0); g.lineTo(0, b.ry + grow); g.lineTo(-b.rx - grow, 0); g.lineTo(0, -b.ry - grow); g.closePath(); }
      else if (b.kind === 'tube') g.rect(-b.rx - grow, -b.ry - grow, (b.rx + grow) * 2, (b.ry + grow) * 2);
      else g.ellipse(0, 0, b.rx + grow, b.ry + grow, 0, 0, TAU);
      g.restore();
    };
    g.fillStyle = 'rgba(58,28,8,.16)';
    for (let i = 4; i > 0; i--) { body(b.ry * 0.12 + 1.5, b.ry * 0.2 + 2, i - 1); g.fill(); }
    const [dark, mid, light, spec] = b.colours;
    const r = Math.min(b.rx, b.ry), R = Math.max(b.rx, b.ry);
    if (b.kind === 'stone') {
      const corners = [[b.rx, 0], [0, b.ry], [-b.rx, 0], [0, -b.ry]];
      const shades = ['#7a0610', '#5a040b', '#c31a28', '#e8404a'];
      corners.forEach((p, i) => { const q = corners[(i + 1) % 4]; g.fillStyle = shades[i]; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.lineTo(q[0] * 0.5, q[1] * 0.5); g.lineTo(p[0] * 0.5, p[1] * 0.5); g.fill(); });
      const table = g.createLinearGradient(-r / 2, -r / 2, r / 2, r / 2);
      table.addColorStop(0, '#ff8d8d'); table.addColorStop(0.35, '#cf1c2b'); table.addColorStop(1, '#6d0510');
      g.fillStyle = table; g.beginPath(); corners.forEach(([x, y]) => g.lineTo(x * 0.5, y * 0.5)); g.fill();
      return c;
    }
    if (b.kind === 'tube') {                    // a bugle bead: a slim metal tube, lit along its length
      g.rotate(b.angle);
      const side = Math.cos(b.angle) + Math.sin(b.angle) < 0.1 ? -1 : 1, tube = g.createLinearGradient(0, -b.ry * side, 0, b.ry * side);
      [[0, mid], [0.25, light], [0.36, spec], [0.5, mid], [0.85, dark], [1, mid]].forEach(([o, v]) => tube.addColorStop(o, v));
      g.fillStyle = tube; g.fillRect(-b.rx, -b.ry, b.rx * 2, b.ry * 2);
      g.fillStyle = 'rgba(50,28,6,.55)'; g.fillRect(-b.rx, -b.ry, 2.5, b.ry * 2); g.fillRect(b.rx - 2.5, -b.ry, 2.5, b.ry * 2);
      return c;
    }
    const shade = g.createRadialGradient(-r * 0.35, -r * 0.42, r * 0.05, 0, 0, R * 1.02);
    shade.addColorStop(0, light); shade.addColorStop(0.42, mid); shade.addColorStop(1, dark);
    body(); g.fillStyle = shade; g.fill();
    g.save(); body(); g.clip();
    const back = g.createRadialGradient(r * 0.5, r * 0.62, 0, r * 0.5, r * 0.62, r * 0.6);   // light bounced back off the silk
    back.addColorStop(0, light); back.addColorStop(1, 'rgba(255,255,255,0)');
    g.globalAlpha = 0.38; g.fillStyle = back; g.fillRect(-R, -R, R * 2, R * 2);
    g.restore();
    const hx = -r * 0.36, hy = -r * 0.42;
    const glint = g.createRadialGradient(hx, hy, 0, hx, hy, r * 0.34);
    glint.addColorStop(0, spec); glint.addColorStop(0.45, spec); glint.addColorStop(1, 'rgba(255,255,255,0)');
    g.globalAlpha = 0.92; g.fillStyle = glint; g.beginPath(); g.arc(hx, hy, r * 0.34, 0, TAU); g.fill();
    return c;
  }

  const TURNS = 32;
  function paintStitch(turn, k) {             // one chain loop of twisted zari, pointing along `turn`
    const box = 76, c = layer(box * k), g = c.getContext('2d');
    const angle = turn * TAU / TURNS;
    const loop = (dx, dy) => {
      g.save(); g.translate(dx, dy); g.rotate(angle); g.beginPath(); g.moveTo(-1, 0);
      g.bezierCurveTo(5, -2, 9, -7, 16.5, -7); g.bezierCurveTo(24, -7, 27, -3.4, 27, 0);
      g.bezierCurveTo(27, 3.4, 24, 7, 16.5, 7); g.bezierCurveTo(9, 7, 5, 2, -1, 0); g.restore();
    };
    g.scale(k, k); g.translate(box / 2, box / 2);
    g.lineCap = g.lineJoin = 'round';
    const pass = (colour, width, dx, dy, dash = []) => { g.setLineDash(dash); g.strokeStyle = colour; g.lineWidth = width; loop(dx, dy); g.stroke(); };
    pass('rgba(58,28,8,.13)', 9, 2.4, 3.2); pass('rgba(58,28,8,.2)', 6.4, 1.6, 2.2);
    pass('#5f3c10', 6, 0, 0); pass('#a87527', 4.8, -0.2, -0.3); pass('#d3a348', 3, -0.6, -0.8);
    pass('rgba(74,44,10,.62)', 5, 0, 0, [0.9, 2.3]);
    pass('#ffeeb0', 1.15, -1, -1.3, [2.2, 1]);
    return c;
  }

  function paintSilk() {
    const c = layer(128), g = c.getContext('2d'), rnd = noise(7);
    for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) {      // 32 threads each way, over and under
      const over = (i + j) % 2, v = rnd() * 0.05;
      g.fillStyle = over ? `rgba(255,236,206,${0.17 + v})` : `rgba(104,58,22,${0.12 + v})`;
      g.fillRect(i * 4, j * 4, over ? 4 : 3, over ? 3 : 4);
    }
    return ctx.createPattern(c, 'repeat');
  }

  function paintWood(k) {
    const w = 1700, h = 84, c = layer(w * k, h * k), g = c.getContext('2d'), rnd = noise(41);
    g.scale(k, k);
    const round = g.createLinearGradient(0, 0, 0, h);
    [[0, '#3a2110'], [0.16, '#8a5a31'], [0.38, '#a9733f'], [0.7, '#734623'], [1, '#2a170a']].forEach(([o, v]) => round.addColorStop(o, v));
    g.fillStyle = round; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      const y = rnd() * h, x = rnd() * w * 0.7, len = 200 + rnd() * 900, bend = (rnd() - 0.5) * 9;
      g.strokeStyle = rnd() > 0.35 ? `rgba(36,16,4,${0.12 + rnd() * 0.22})` : 'rgba(226,170,110,.14)';
      g.lineWidth = 0.6 + rnd() * 1.8;
      g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + len * 0.3, y + bend, x + len * 0.7, y - bend, x + len, y); g.stroke();
    }
    return c;
  }

  function prepare() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const box = canvas.getBoundingClientRect();
    if (box.width < 40 || box.height < 40) { art = null; W = 0; return; }      // not laid out yet: the resize watcher tries again
    W = canvas.width = Math.round(box.width * dpr);
    H = canvas.height = Math.round(box.height * dpr);
    S = Math.min(W, H) / 900;
    const stitchK = Math.min(4, S * 2.5), beadK = S * 1.7;
    const made = new Map();
    for (const b of beads) {
      const key = [b.rx, b.ry, b.angle.toFixed(2), b.colours[1], b.kind].join();
      if (!made.has(key)) made.set(key, paintBead(b, beadK));
      b.art = made.get(key);
    }
    art = { stitchK, beadK, stitch: Array.from({ length: TURNS }, (_, i) => paintStitch(i, stitchK)), silk: paintSilk(), wood: paintWood(S * 0.9), woodK: S * 0.9 };
  }

  /* ------------------------------------------------------------------ what happens when */

  const SLOW = 8;                             // loops shown one at a time before the work speeds up
  const LOOP = [6.5, 11];
  const FAST = [11, 14.7];
  function stitchCount(t) {
    if (t < LOOP[0]) return 0;
    if (t < LOOP[1]) return SLOW * span(t, ...LOOP);
    const u = span(t, ...FAST);
    return SLOW + (stitches.length - SLOW) * (0.12 * u + 0.88 * u * u * (2 - u));
  }
  function headAt(count) {                    // where the needle is, gliding between loops
    const i = Math.min(stitches.length - 1, Math.floor(count)), s = stitches[i], u = clamp(count - i);
    return { x: lerp(s.x, s.tx, u), y: lerp(s.y, s.ty, u) };
  }

  const finalZoom = () => 900 / (PHOTO.w * PHOTO.unit / 0.97) * (W / Math.min(W, H));
  function camera(t) {
    const first = headAt(0), last = headAt(SLOW);
    const shots = [
      [0, 0, -200, 0.57], [2.3, 0, -200, 0.64], [4.9, 0, -140, 0.95], [6.4, first.x, first.y, 2.45],
      [11, last.x, last.y, 2.45], [14.5, 0, -205, 0.98], [15.6, 0, 0, 1.62], [18, 0, -10, 1.5],
      [19.2, 0, -350, 1.22], [20.4, 0, -390, 1.16], [21.4, 0, -205, 0.98],
      [24.4, 0, (PHOTO.h / 2 - PHOTO.y) * PHOTO.unit, finalZoom()], [END, 0, (PHOTO.h / 2 - PHOTO.y) * PHOTO.unit, finalZoom() * 1.02],
    ];
    if (t >= 6.4 && t < 11) { const h = headAt(stitchCount(t)); return { x: h.x + 14, y: h.y - 14, z: 2.45 }; }
    let i = 1;
    while (i < shots.length - 1 && t > shots[i][0]) i++;
    const [t0, x0, y0, z0] = shots[i - 1], [t1, x1, y1, z1] = shots[i];
    const u = ease(span(t, t0, t1));
    const z = z0 * Math.pow(z1 / z0, u);
    // Pan in step with the zoom, so a pull-back keeps its subject in view.
    const p = Math.abs(z1 / z0 - 1) > 0.05 ? (1 / z - 1 / z0) / (1 / z1 - 1 / z0) : u;
    const nudge = i === 4 || i === 5 ? 14 * (1 - u) : i === 3 ? 14 * u : 0;
    return { x: lerp(x0, x1, p) + nudge, y: lerp(y0, y1, p) - nudge, z };
  }

  /* ------------------------------------------------------------------ drawing */

  function drawRoom(alpha = 1) {
    const g = ctx.createRadialGradient(W / 2, H * 0.5, 0, W / 2, H * 0.5, Math.max(W, H) * 0.7);
    g.addColorStop(0, '#33250f'); g.addColorStop(0.55, '#171109'); g.addColorStop(1, '#0b0a08');
    ctx.globalAlpha = alpha; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  }

  function drawFrame(t) {
    const { x: cx, y: cy, half } = CLOTH;
    const slide = 1 - ease(span(t, 0, 0.9));
    const bar = (x, y, turn) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(turn);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-840, -30, 1700, 92);
      ctx.drawImage(art.wood, -850, -42, 1700, 84);
      ctx.restore();
    };
    const gap = half + 128 + slide * 260;
    bar(cx - gap, cy, TAU / 4); bar(cx + gap, cy, TAU / 4);
    bar(cx, cy - gap, 0); bar(cx, cy + gap, 0);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {          // pegs where the bars cross
      const x = cx + sx * gap, y = cy + sy * gap;
      const g = ctx.createRadialGradient(x - 6, y - 8, 2, x, y, 24);
      g.addColorStop(0, '#d9a469'); g.addColorStop(1, '#3a2110');
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.arc(x + 5, y + 7, 24, 0, TAU); ctx.fill();
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 22, 0, TAU); ctx.fill();
    }
    return gap - 42;
  }

  function drawCloth(t, inner, zoom) {
    const { x: cx, y: cy, half } = CLOTH;
    const pull = span(t, 0.7, 2.2);
    const tight = pull >= 1 ? 1 : 1 - Math.pow(1 - pull, 3) * Math.cos(pull * 9);      // a small bounce as it goes taut
    const loose = 1 - tight;
    const n = 9;
    const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    // Eyelets along each side: loose cloth hangs inward between them.
    const point = (side, i) => {
      const [nx, ny] = sides[side], along = lerp(-1, 1, i / n) * (side > 1 ? -1 : 1);
      const reach = half - loose * (46 + (i > 0 && i < n ? 12 * Math.sin(i * 2.1 + side) : 0));
      const wide = along * (half - loose * 46);
      return [cx + nx * reach + (nx ? 0 : wide), cy + ny * reach + (ny ? 0 : wide)];
    };
    const outline = () => {
      ctx.beginPath();
      sides.forEach(([nx, ny], s) => {
        for (let i = 0; i <= n; i++) {
          const [x, y] = point(s, i);
          if (!s && !i) { ctx.moveTo(x, y); continue; }
          if (!i) { ctx.lineTo(x, y); continue; }
          const [px, py] = point(s, i - 1), sag = 5 + loose * 15;
          ctx.quadraticCurveTo((x + px) / 2 - nx * sag, (y + py) / 2 - ny * sag, x, y);
        }
      });
      ctx.closePath();
    };
    // Lacing: a cord from each eyelet round the bar and back, tightened one after another.
    ctx.lineCap = 'round';
    sides.forEach(([nx, ny], s) => {
      for (let i = 0; i < n; i++) {
        const on = ease(span(t, 0.7 + (i / n) * 0.9 + s * 0.08, 0.95 + (i / n) * 0.9 + s * 0.08));
        if (!on) continue;
        const [x, y] = point(s, i + 0.5), [ex, ey] = nx ? [cx + nx * inner, y] : [x, cy + ny * inner];
        for (const d of [-20, 20]) {
          const tx = lerp(x, nx ? ex + nx * 14 : ex + d, on), ty = lerp(y, nx ? ey + d : ey + ny * 14, on);
          ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x + 4, y + 6); ctx.lineTo(tx + 4, ty + 6); ctx.stroke();
          ctx.strokeStyle = '#b9a27c'; ctx.lineWidth = 6.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
          ctx.strokeStyle = '#f0e2c4'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x - 1, y - 1); ctx.lineTo(tx - 1, ty - 1); ctx.stroke();
        }
      }
    });
    ctx.save(); ctx.translate(10, 16); outline(); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fill(); ctx.restore();
    outline();
    const sheen = Math.sin(t * 0.35) * 160;
    const g = ctx.createLinearGradient(cx - half + sheen, cy - half, cx + half + sheen, cy + half);
    [[0, '#d2a47b'], [0.28, '#e6bd95'], [0.46, '#dcae84'], [0.66, '#ebc59f'], [1, '#c79468']].forEach(([o, v]) => g.addColorStop(o, v));
    ctx.fillStyle = g; ctx.fill();
    ctx.save();
    ctx.clip();
    const weave = clamp((zoom - 0.5) / 1.1);
    if (weave) { ctx.save(); ctx.scale(0.5, 0.5); ctx.globalAlpha = weave * 0.85; ctx.fillStyle = art.silk; ctx.fillRect((cx - half) * 2, (cy - half) * 2, half * 4, half * 4); ctx.restore(); }
    if (loose > 0.02) {                                              // creases, smoothed out as it is pulled tight
      for (let i = 0; i < 7; i++) {
        const y = cy - half + 90 + i * 150, sway = 60 * Math.sin(i * 1.9);
        for (const [dy, colour] of [[0, '90,48,18'], [-16, '255,232,204']]) {
          ctx.strokeStyle = `rgba(${colour},${clamp(loose) * 0.2})`; ctx.lineWidth = 24;
          ctx.beginPath(); ctx.moveTo(cx - half, y + dy); ctx.bezierCurveTo(cx - 200, y + sway + dy, cx + 180, y - sway + dy, cx + half, y + sway * 0.6 + dy); ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function drawTracing(t) {
    const p = ease(span(t, 2.3, 5));
    if (!p || t > 15) return;
    const n = Math.floor(dots.length * p);
    ctx.fillStyle = 'rgba(44,72,158,.78)';
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const d = dots[i]; ctx.moveTo(d.x + 2.1, d.y); ctx.arc(d.x, d.y, 2.1, 0, TAU); }
    ctx.fill();
    if (p < 1 && n) {
      const d = dots[n - 1];
      ctx.save(); ctx.translate(d.x, d.y);
      ctx.strokeStyle = 'rgba(58,28,8,.25)'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(8, 6); ctx.lineTo(230, 80); ctx.stroke();
      ctx.rotate(-0.95);                                             // tailor's pencil
      ctx.fillStyle = '#2f4ea8'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(16, -4); ctx.lineTo(16, 4); ctx.fill();
      ctx.fillStyle = '#e3bd88'; ctx.beginPath(); ctx.moveTo(14, -4); ctx.lineTo(44, -12); ctx.lineTo(44, 12); ctx.lineTo(14, 4); ctx.fill();
      const g = ctx.createLinearGradient(0, -12, 0, 12);
      g.addColorStop(0, '#5b7be0'); g.addColorStop(0.45, '#304fae'); g.addColorStop(1, '#172a66');
      ctx.fillStyle = g; ctx.fillRect(43, -12, 300, 24);
      ctx.restore();
    }
  }

  function drawStitch(s, grow, lift, view) {
    if (s.x < view.x0 || s.x > view.x1 || s.y < view.y0 || s.y > view.y1) return;
    const turn = Math.round(s.angle / TAU * TURNS), size = 76;
    ctx.save();
    ctx.translate(s.x - lift * 2, s.y - lift * 7);
    ctx.rotate(s.angle); ctx.scale(grow * s.len / STITCH, 0.55 + 0.45 * grow); ctx.rotate(-turn * TAU / TURNS);
    ctx.drawImage(art.stitch[((turn % TURNS) + TURNS) % TURNS], -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  /* The Aari needle: a fine steel hook in a wooden handle. `up` is how far the tip is above the cloth;
     below zero, the part under the cloth is simply not drawn. */
  function drawNeedle(x, y, up, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.save();                                                      // its shadow meets it where it goes in
    ctx.rotate(0.42); ctx.translate(Math.max(0, up) * 0.9, 0);
    const fade = ctx.createLinearGradient(0, 0, 300, 0);
    fade.addColorStop(0, 'rgba(58,28,8,.34)'); fade.addColorStop(0.4, 'rgba(58,28,8,.18)'); fade.addColorStop(1, 'rgba(58,28,8,0)');
    ctx.fillStyle = fade;
    for (const soft of [1, 1.7, 2.5]) { ctx.globalAlpha = alpha * 0.55; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(120, -4 * soft); ctx.lineTo(300, -13 * soft); ctx.lineTo(300, 13 * soft); ctx.lineTo(120, 4 * soft); ctx.fill(); }
    ctx.restore();
    ctx.rotate(-1.08);
    const from = Math.max(0, -up);
    ctx.translate(up, 0);
    ctx.beginPath(); ctx.rect(from, -60, 700, 120); ctx.clip();
    const steel = ctx.createLinearGradient(0, -4, 0, 4);
    [[0, '#f7f9fb'], [0.35, '#d6dce2'], [0.6, '#8e98a3'], [1, '#474f59']].forEach(([o, v]) => steel.addColorStop(o, v));
    ctx.fillStyle = steel;
    ctx.beginPath(); ctx.moveTo(0, 0.6); ctx.quadraticCurveTo(5, -2.6, 14, -2.6); ctx.lineTo(112, -4); ctx.lineTo(112, 4); ctx.lineTo(17, 2.7);
    ctx.lineTo(12.5, -0.3); ctx.lineTo(9, 2.6); ctx.quadraticCurveTo(3, 2.8, 0, 0.6); ctx.fill();      // the notch is the hook
    const brass = ctx.createLinearGradient(0, -9, 0, 9);
    brass.addColorStop(0, '#fbe6a6'); brass.addColorStop(0.5, '#b98a35'); brass.addColorStop(1, '#5a3a10');
    ctx.fillStyle = brass; ctx.fillRect(104, -7.5, 18, 15);
    const wood = ctx.createLinearGradient(0, -15, 0, 15);
    [[0, '#d99c63'], [0.3, '#a5642f'], [0.7, '#6b3b18'], [1, '#331a08']].forEach(([o, v]) => wood.addColorStop(o, v));
    ctx.fillStyle = wood;
    ctx.beginPath(); ctx.moveTo(121, -8); ctx.bezierCurveTo(150, -19, 200, -17, 240, -12); ctx.bezierCurveTo(300, -8, 340, -15, 360, 0);
    ctx.bezierCurveTo(340, 15, 300, 8, 240, 12); ctx.bezierCurveTo(200, 17, 150, 19, 121, 8); ctx.fill();
    ctx.restore();
  }

  function drawStitching(t, view) {
    const count = stitchCount(t);
    if (!count) {
      if (t > 5.6) { const s = stitches[0]; drawNeedle(s.x, s.y, 60 * (1 - ease(span(t, 5.6, 6.5))), span(t, 5.6, 6)); }
      return;
    }
    const done = Math.floor(count);
    for (let i = 0; i < Math.min(done, stitches.length); i++) drawStitch(stitches[i], 1, 0, view);
    if (t >= FAST[1] + 0.5) return;
    const slow = t < LOOP[1];
    const s = stitches[Math.min(done, stitches.length - 1)];
    if (!slow) {
      const h = headAt(count);
      drawNeedle(h.x, h.y, 9 * Math.sin(t * 34), 1 - span(t, FAST[1], FAST[1] + 0.4));
      return;
    }
    // One loop: down through the cloth, hook the thread, lift it, carry it forward, down again.
    const u = count - done;
    const carry = ease(span(u, 0.42, 0.82));
    const lift = Math.sin(Math.PI * span(u, 0.3, 0.94));
    const up = u < 0.3 ? -24 * Math.sin(Math.PI * u / 0.3) : 20 * lift;
    if (carry || lift) drawStitch(s, 0.16 + 0.84 * carry, lift, view);
    drawNeedle(lerp(s.x, s.tx, carry), lerp(s.y, s.ty, carry), up, 1);
  }

  function drawBeads(t, view) {
    if (t < 15.4) return;
    for (const b of beads) {
      const u = span(t, b.t - 0.42, b.t);
      if (!u || b.x < view.x0 || b.x > view.x1 || b.y < view.y0 || b.y > view.y1) continue;
      const after = t - b.t;
      const hop = after > 0 && after < 0.22 ? Math.sin(after / 0.22 * Math.PI) * 5 : 0;
      const fall = 1 - u * u;
      const size = b.art.width / art.beadK * (1 + fall * 0.45);
      ctx.globalAlpha = clamp(u * 3);
      ctx.drawImage(b.art, b.x - size / 2, b.y - size / 2 - fall * 130 - hop, size, size);
    }
    ctx.globalAlpha = 1;
  }

  function glint(x, y, size, power) {
    if (power <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = power;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
    g.addColorStop(0, 'rgba(255,246,214,1)'); g.addColorStop(0.18, 'rgba(255,220,140,.5)'); g.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = g;
    for (const [sx, sy] of [[1, 0.09], [0.09, 1], [0.42, 0.42]]) { ctx.save(); ctx.scale(sx, sy); ctx.beginPath(); ctx.arc(0, 0, size, 0, TAU); ctx.fill(); ctx.restore(); }
    ctx.restore();
  }

  // Glints on the finished blouse: photo positions of medallions and stones, and when each one flashes.
  const FLASHES = [[640, 632, 24.3], [565, 511, 24.7], [717, 511, 25], [488, 628, 25.3], [792, 625, 25.5], [640, 549, 25.8], [563, 410, 26.1], [717, 410, 26.3]];
  let photo = null;
  let photoLayer = null;
  function drawBlouse(t, cam, scale) {
    const alpha = ease(span(t, 22.1, 23.4));
    if (!alpha || !photo) return;
    const u = PHOTO.unit, x = -PHOTO.x * u, y = -PHOTO.y * u, w = PHOTO.w * u, h = PHOTO.h * u;
    drawRoom(alpha);
    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.scale(scale, scale); ctx.translate(-cam.x, -cam.y);
    ctx.globalAlpha = alpha;
    const sweep = span(t, 24, 25.8);
    if (sweep > 0 && sweep < 1) {                                    // a band of light crosses the embroidery
      photoLayer ||= layer(photo.naturalWidth, photo.naturalHeight);
      const g = photoLayer.getContext('2d'), pw = photoLayer.width, ph = photoLayer.height;
      g.globalCompositeOperation = 'copy'; g.drawImage(photo, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      const at0 = lerp(-0.4, 1.2, sweep) * pw, band = g.createLinearGradient(at0, 0, at0 + pw * 0.3, ph * 0.18);
      band.addColorStop(0, 'rgba(255,238,196,0)'); band.addColorStop(0.5, 'rgba(255,238,196,.42)'); band.addColorStop(1, 'rgba(255,238,196,0)');
      g.fillStyle = band; g.fillRect(0, 0, pw, ph);
      ctx.drawImage(photoLayer, x, y, w, h);
    } else ctx.drawImage(photo, x, y, w, h);
    ctx.globalAlpha = 1;
    for (const [px, py, when] of FLASHES) glint((px - PHOTO.x) * u, (py - PHOTO.y) * u, 420, Math.sin(Math.PI * span(t, when, when + 0.9)));
    ctx.restore();
  }

  function draw(t) {
    if (!art) return;
    const cam = camera(t), scale = S * cam.z;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawRoom();
    if (t < 23.5) {
      const rx = W / 2 / scale + 60, ry = H / 2 / scale + 60;
      const view = { x0: cam.x - rx, x1: cam.x + rx, y0: cam.y - ry, y1: cam.y + ry };
      ctx.save();
      ctx.translate(W / 2, H / 2); ctx.scale(scale, scale); ctx.translate(-cam.x, -cam.y);
      const wide = view.y0 < CLOTH.y - CLOTH.half || view.x0 < -CLOTH.half || view.y1 > CLOTH.y + CLOTH.half;
      const inner = wide ? drawFrame(t) : CLOTH.half + 86;
      drawCloth(t, inner, cam.z);
      drawTracing(t);
      drawStitching(t, view);
      drawBeads(t, view);
      glint(-12, -14, 120, Math.sin(Math.PI * span(t, 17.5, 18.2)));
      glint(-14, -320, 130, Math.sin(Math.PI * span(t, 19.1, 19.9)));
      glint(-8, -508, 150, Math.sin(Math.PI * span(t, 20.3, 21.2)));
      ctx.restore();
    }
    drawBlouse(t, cam, scale);
  }

  /* ------------------------------------------------------------------ playing it */

  let time = 0, playing = true, onScreen = false, lastTick = 0, loop = 0, finished = false;
  const label = section.querySelector('.making__label');
  const bars = section.querySelector('.making__progress');
  const steps = [...section.querySelectorAll('.making__step')];
  const report = (name, tags) => window.kdTrack?.(name, tags);

  const segments = steps.map((step, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `Show step ${i + 1}: ${step.querySelector('h3').textContent}`);
    button.innerHTML = '<span><i></i></span>';
    button.addEventListener('click', () => { seek(STEPS[i]); report('making_step', { making_step: i + 1 }); });
    return button;
  });
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'making__toggle';
  toggle.addEventListener('click', () => { if (time >= END) seek(0); else { playing = !playing; refresh(); } });
  const ICONS = { pause: 'M8 5v14M16 5v14', play: 'M8 5l11 7-11 7z', replay: 'M5 12a7 7 0 1 0 2.2-5.1M5 4v4h4' };
  let shownIcon = '';

  function paintControls() {
    const active = STEPS.filter(s => time >= s).length - 1;
    if (section.dataset.step !== String(active + 1)) {
      section.dataset.step = String(active + 1);
      segments.forEach((b, i) => b.toggleAttribute('aria-current', i === active));
    }
    segments.forEach((b, i) => b.style.setProperty('--fill', span(time, STEPS[i], STEPS[i + 1] || END).toFixed(3)));
    const caption = CAPTIONS.find(([end]) => time < end)[1];
    if (label.textContent !== caption) label.textContent = caption;
    const icon = time >= END ? 'replay' : playing ? 'pause' : 'play';
    if (icon !== shownIcon) {
      shownIcon = icon;
      toggle.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[icon]}"/></svg>`;
      toggle.setAttribute('aria-label', { pause: 'Pause the film', play: 'Play the film', replay: 'Watch it again' }[icon]);
    }
  }
  function tick(now) {
    loop = 0;
    time = Math.min(END, time + Math.min(0.1, (now - lastTick) / 1000));
    lastTick = now;
    draw(time); paintControls();
    if (time >= END && !finished) { finished = true; report('making_story_complete'); }
    refresh();
  }
  function refresh() {
    paintControls();
    const run = playing && onScreen && time < END && !document.hidden;
    if (run && !loop) { if (!lastTick) lastTick = performance.now(); loop = requestAnimationFrame(tick); }
    else if (!run) { if (loop) cancelAnimationFrame(loop); loop = 0; lastTick = 0; }
  }
  function seek(to) { time = to; playing = true; draw(time); refresh(); }

  function start() {
    prepare();
    // A busy phone can wipe a canvas to free memory: paint everything again when it comes back.
    canvas.addEventListener('contextrestored', () => { photoLayer = null; prepare(); draw(time); });
    photo = new Image();
    photo.src = `${canvas.dataset.photo}${W > 900 ? 1280 : 1024}w.webp`;
    photo.decode().catch(() => { photo = null; }).then(() => draw(time));
    bars.append(...segments);
    bars.removeAttribute('aria-hidden');
    section.querySelector('.making__screen').append(toggle);
    section.classList.add('film-ready');
    draw(time); refresh();
    new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; refresh(); }, { threshold: 0.45 }).observe(canvas);
    document.addEventListener('visibilitychange', refresh);
    let width = W;
    new ResizeObserver(() => { const dpr = Math.min(2, window.devicePixelRatio || 1); if (Math.round(canvas.getBoundingClientRect().width * dpr) !== width) { prepare(); width = W; draw(time); } }).observe(canvas);
    // For checking a single frame from the console: kdFilm.seek(9)
    window.kdFilm = { seek: to => { time = to; playing = false; draw(to); refresh(); }, END };
  }
  // Paint the materials only when the section is close, and never while the page is still loading.
  const near = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { near.disconnect(); start(); } }, { rootMargin: '60% 0px' });
  const watch = () => near.observe(section);
  if (document.readyState === 'complete') watch(); else addEventListener('load', watch, { once: true });
})();
