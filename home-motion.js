/**
 * Khadeeja Designs homepage scroll storytelling.
 *
 * Decoration only: every word, link and image is already in the static HTML. This file
 *   1. makes the hero's bridal blouse as the visitor scrolls: a length of silk is marked, cut and
 *      stitched into the blouse, then embroidered (tracing → gold thread → beads → finished),
 *   2. turns the Selected designs row into a pinned horizontal scroll (phones and desktop).
 * Nothing runs for visitors who ask for reduced motion; they get the static page.
 */
(function () {
  'use strict';

  if (!window.matchMedia || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!('IntersectionObserver' in window) || !CSS.supports('position', 'sticky')) return;

  const root = document.documentElement;
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const span = (p, a, b) => clamp((p - a) / (b - a));
  const ease = t => t * t * (3 - 2 * t);
  let requestFrame = () => {};
  const report = (name, tags) => window.kdTrack?.(name, tags);

  /* ------------------------------------------------------------------ blouse stitching */

  /* The story plays on the same bridal blouse as the hero. Three images, made by
     tools/make-story-images.py from the hero cut-out:
       hero_{W}w.webp   the finished blouse,
       plain_{W}w.webp  the same blouse with the embroidery taken away (just the silk),
       mask_{W}w.png    which pixels are gold thread work (grey) and which are beads/pearls/stones (white).
     Before the embroidery there is a prelude drawn from the same images: a length of silk (made in
     code, in the blouse's own colour) unrolls, the blouse outline is chalked on it and cut out from
     the neckline round both sides, the offcut drops away, and a running seam is sewn just inside the
     edge before the flat cloth takes on the blouse's real shape (crossfade to the plain image).
     Each embroidery pixel gets a turn once, in the browser: the work spreads out from the point of
     the neckline, flowing along each strand and medallion (a breadth-first walk through the connected
     gold work), so the thread seems to travel. Every frame then shows the silk, the blue tracing
     on it, and every stitch or bead whose turn has come. */
  function buildStitch(canvas) {
    // The preparation below is heavy, so it runs in short slices and hands the main thread back
    // between them; one long run would freeze taps and scrolling on a phone.
    let began = 0;
    const tired = () => performance.now() - began > 8;
    const rest = async () => {
      await (window.scheduler?.yield ? scheduler.yield() : new Promise(done => setTimeout(done, 0)));
      began = performance.now();
    };
    const wide = canvas.getBoundingClientRect().width * Math.min(2, window.devicePixelRatio || 1) > 800;
    const W = wide ? 1024 : 768;
    const H = wide ? 683 : 512;
    const base = canvas.dataset.base;
    const load = src => { const img = new Image(); img.src = src; return img.decode().then(() => img); };
    return Promise.all([`${base}hero_${W}w.webp`, `${base}plain_${W}w.webp`, `${base}mask_${W}w.png`].map(load)).then(async ([full, plain, mask]) => {
      await rest();
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const pixels = img => { ctx.clearRect(0, 0, W, H); ctx.drawImage(img, 0, 0, W, H); return new Uint32Array(ctx.getImageData(0, 0, W, H).data.buffer.slice(0)); };
      const fullPx = pixels(full);
      await rest();
      const plainPx = pixels(plain);
      await rest();
      const maskPx = pixels(mask);
      await rest();
      ctx.clearRect(0, 0, W, H);
      const total = W * H;
      const kind = new Uint8Array(total);              // 0 silk, 1 gold work, 2 beads
      for (let i = 0; i < total; i++) { const v = maskPx[i] & 255; kind[i] = v > 192 ? 2 : v > 64 ? 1 : 0; }

      // Turn order: distance from the point of the neckline, then along the work itself.
      const ox = W / 2, oy = H * 0.45;
      const reach = Math.hypot(W / 2, H * 0.55);
      const order = new Float32Array(total);
      const seen = new Uint8Array(total);
      const queue = new Int32Array(total);
      const depth = new Float32Array(total);
      const list = [];
      let maxT = 0;
      for (let start = 0; start < total; start++) {
        if (!(start & 4095) && tired()) await rest();
        if (!kind[start] || seen[start]) continue;
        // Collect the connected piece (same kind), find its pixel nearest the neckline point.
        const k = kind[start];
        let head = 0, tail = 0;
        queue[tail++] = start; seen[start] = 1;
        let seed = start, best = Infinity;
        while (head < tail) {
          if (!(head & 4095) && tired()) await rest();
          const i = queue[head++];
          const x = i % W, y = (i / W) | 0;
          const d = (x - ox) ** 2 + (y - oy) ** 2;
          if (d < best) { best = d; seed = i; }
          if (x > 0 && !seen[i - 1] && kind[i - 1] === k) { seen[i - 1] = 1; queue[tail++] = i - 1; }
          if (x < W - 1 && !seen[i + 1] && kind[i + 1] === k) { seen[i + 1] = 1; queue[tail++] = i + 1; }
          if (y > 0 && !seen[i - W] && kind[i - W] === k) { seen[i - W] = 1; queue[tail++] = i - W; }
          if (y < H - 1 && !seen[i + W] && kind[i + W] === k) { seen[i + W] = 1; queue[tail++] = i + W; }
        }
        const piece = queue.slice(0, tail);
        const from = Math.sqrt(best);
        if (k === 2 && tail < W * H * 0.002) {
          // A bead (or a small cluster): it goes on all at once.
          for (const i of piece) { order[i] = from; list.push(i); }
          if (from > maxT) maxT = from;
          continue;
        }
        // Thread (and long bead runs such as the tassel fringe): walk outward from the seed.
        for (const i of piece) depth[i] = -1;
        head = 0; tail = 0;
        queue[tail++] = seed; depth[seed] = 0;
        while (head < tail) {
          if (!(head & 4095) && tired()) await rest();
          const i = queue[head++];
          const t = from + depth[i];
          order[i] = t; list.push(i);
          if (t > maxT) maxT = t;
          const x = i % W;
          for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
            if (j < 0 || j >= total || kind[j] !== k || depth[j] !== -1) continue;
            depth[j] = depth[i] + 1;
            queue[tail++] = j;
          }
        }
      }
      for (const i of list) order[i] /= maxT || 1;
      await rest();

      // Tracing: dotted outlines of all the work, drawn on the silk only.
      const edge = new Uint8Array(total);
      for (const i of list) {
        const x = i % W, y = (i / W) | 0;
        if ((plainPx[i] >>> 24) < 160) continue;
        const k = kind[i];
        if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || kind[i - 1] !== k || kind[i + 1] !== k || kind[i - W] !== k || kind[i + W] !== k) {
          edge[i] = (x + y) % 2 === 0 ? 1 : 0;
        }
      }
      const traceAt = new Float32Array(total);        // the tracing sweeps out in plain distance
      for (const i of list) if (edge[i]) traceAt[i] = Math.hypot(i % W - ox, ((i / W) | 0) - oy) / reach;

      await rest();
      /* ---- prelude: cloth, chalk outline, cut, seam ---- */
      const sc = W / 768;
      const plainA = new Uint8Array(total);
      let bx0 = W, bx1 = 0, by0 = H, by1 = 0, sr = 0, sg = 0, sb = 0, sn = 0;
      for (let i = 0; i < total; i++) {
        const a = plainPx[i] >>> 24;
        plainA[i] = a;
        if (a < 128) continue;
        const x = i % W, y = (i / W) | 0;
        if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
        if (a > 250 && !kind[i]) { const c = plainPx[i]; sr += c & 255; sg += (c >>> 8) & 255; sb += (c >>> 16) & 255; sn++; }
      }
      sn = sn || 1;
      const silk = [sr / sn, sg / sn, sb / sn];
      // The cloth: the blouse's bounding box plus a margin, with soft folds, a fine weave and zari borders.
      const cx0 = Math.max(2, Math.round(bx0 - W * 0.05)), cx1 = Math.min(W - 3, Math.round(bx1 + W * 0.05));
      const cy0 = Math.max(2, Math.round(by0 - H * 0.06)), cy1 = Math.min(H - 3, Math.round(by1 + H * 0.06));
      const band = Math.round(16 * sc);
      const clothPx = new Uint32Array(total);
      const rgba = (r, g, b, a = 255) => ((a << 24) | (Math.max(0, Math.min(255, b | 0)) << 16) | (Math.max(0, Math.min(255, g | 0)) << 8) | Math.max(0, Math.min(255, r | 0))) >>> 0;
      for (let y = cy0; y <= cy1; y++) {
        if (tired()) await rest();
        for (let x = cx0; x <= cx1; x++) {
          const fold = 1 + 0.03 * Math.sin(x * 0.011 / sc + Math.sin(y * 0.007 / sc) * 0.9) + 0.012 * Math.sin(y * 0.028 / sc);
          const weave = (x ^ y) & 1 ? 1.018 : 0.982;
          const edge = Math.min(x - cx0, cx1 - x, y - cy0, cy1 - y) < 1 ? 0.8 : 1;
          const by = Math.min(y - cy0, cy1 - y);
          let c = silk;
          if (by < band) {
            const line = by < 2 * sc || (by > band - 4 * sc && by < band - 2 * sc);
            c = line ? [150, 108, 40] : [200, 156, 70];
          }
          const k = fold * weave * edge;
          clothPx[y * W + x] = rgba(c[0] * k, c[1] * k, c[2] * k);
        }
      }
      // Distance in from the edge of the blouse (for the cut line and the seam).
      const dist = new Uint16Array(total);
      {
        let head = 0, tail = 0;
        for (let i = 0; i < total; i++) {
          if (plainA[i] < 128) continue;
          const x = i % W;
          if (x === 0 || x === W - 1 || i < W || i >= total - W || plainA[i - 1] < 128 || plainA[i + 1] < 128 || plainA[i - W] < 128 || plainA[i + W] < 128) { dist[i] = 1; queue[tail++] = i; }
        }
        while (head < tail) {
          if (!(head & 4095) && tired()) await rest();
          const i = queue[head++];
          const x = i % W;
          for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
            if (j < 0 || j >= total || plainA[j] < 128 || dist[j]) continue;
            dist[j] = dist[i] + 1;
            queue[tail++] = j;
          }
        }
      }
      // A ring of pixels gets an order along its length, starting at the top of the neckline and running
      // down both sides at once; side says which way (0 left, 1 right). Only the biggest ring is kept.
      const ring = async test => {
        await rest();
        const ids = [];
        for (let i = 0; i < total; i++) if (test(i)) ids.push(i);
        const ord = new Float32Array(total).fill(-1);
        const mark = new Uint8Array(total);
        for (const i of ids) mark[i] = 1;
        let best = [];
        for (const start of ids) {
          if (mark[start] !== 1) continue;
          if (tired()) await rest();
          const comp = [start]; mark[start] = 2;
          for (let h = 0; h < comp.length; h++) {
            if (!(h & 1023) && tired()) await rest();
            const i = comp[h], x = i % W;
            for (let dy = -W; dy <= W; dy += W) for (let dx = -1; dx <= 1; dx++) {
              const j = i + dy + dx;
              if ((dx < 0 && x === 0) || (dx > 0 && x === W - 1) || j < 0 || j >= total || mark[j] !== 1) continue;
              mark[j] = 2; comp.push(j);
            }
          }
          if (comp.length > best.length) best = comp;
        }
        let seed = best[0], score = Infinity;
        for (const i of best) { const x = i % W, y = (i / W) | 0; const v = (x - ox) ** 2 * 4 + y * y; if (v < score) { score = v; seed = i; } }
        const inBest = new Uint8Array(total); for (const i of best) inBest[i] = 1;
        const d = new Int32Array(total).fill(-1);
        const q = [seed]; d[seed] = 0; let maxD = 1;
        for (let h = 0; h < q.length; h++) {
          if (!(h & 1023) && tired()) await rest();
          const i = q[h], x = i % W;
          for (let dy = -W; dy <= W; dy += W) for (let dx = -1; dx <= 1; dx++) {
            const j = i + dy + dx;
            if ((dx < 0 && x === 0) || (dx > 0 && x === W - 1) || j < 0 || j >= total || !inBest[j] || d[j] !== -1) continue;
            d[j] = d[i] + 1; if (d[j] > maxD) maxD = d[j]; q.push(j);
          }
        }
        const sx = seed % W;
        const side = new Uint8Array(total);
        for (const i of q) { ord[i] = d[i] / maxD; side[i] = i % W >= sx ? 1 : 0; }
        return { list: q, ord, side, len: d };
      };
      const cutRing = await ring(i => dist[i] === 1);
      const seamD = Math.round(9 * sc);
      const seamRing = await ring(i => dist[i] === seamD || dist[i] === seamD + 1);
      const dash = Math.max(3, Math.round(4 * sc));

      /* ---- relief: embroidery is raised (beads most), so it catches a moving light ---- */
      const height = new Float32Array(total);
      for (let i = 0; i < total; i++) height[i] = kind[i] === 2 ? 1 : kind[i] === 1 ? 0.55 : 0;
      {
        const tmp = new Float32Array(total), r = Math.max(1, Math.round(2 * sc));
        for (let pass = 0; pass < 2; pass++) {
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            if (!x && tired()) await rest();
            let s = 0, n = 0;
            for (let d = -r; d <= r; d++) { const xx = x + d; if (xx >= 0 && xx < W) { s += height[y * W + xx]; n++; } }
            tmp[y * W + x] = s / n;
          }
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            if (!x && tired()) await rest();
            let s = 0, n = 0;
            for (let d = -r; d <= r; d++) { const yy = y + d; if (yy >= 0 && yy < H) { s += tmp[yy * W + x]; n++; } }
            height[y * W + x] = s / n;
          }
        }
      }
      await rest();
      const normX = new Float32Array(total), normY = new Float32Array(total);
      for (const i of list) {
        const x = i % W;
        normX[i] = (x > 0 ? height[i - 1] : height[i]) - (x < W - 1 ? height[i + 1] : height[i]);
        normY[i] = (i >= W ? height[i - W] : height[i]) - (i < total - W ? height[i + W] : height[i]);
      }
      const lit = (c, s) => {
        if (s === 0) return c;
        const add = s > 0 ? s * 150 : 0, mul = s > 0 ? 1 + s * 0.35 : 1 + s * 0.9;
        const r = Math.min(255, (c & 255) * mul + add), g = Math.min(255, ((c >>> 8) & 255) * mul + add * 0.85), b = Math.min(255, ((c >>> 16) & 255) * mul + add * 0.55);
        return ((c & 0xff000000) | (Math.max(0, b) << 16) | (Math.max(0, g) << 8) | Math.max(0, r)) >>> 0;
      };

      const out = ctx.createImageData(W, H);
      const px = new Uint32Array(out.data.buffer);
      // little-endian ABGR helpers
      const BLUE = [52, 84, 178];                       // Aari tracing powder
      const tint = c => {
        const r = c & 255, g = (c >>> 8) & 255, b = (c >>> 16) & 255;
        return ((c & 0xff000000) | ((b + (BLUE[2] - b) * 0.9) << 16) | ((g + (BLUE[1] - g) * 0.9) << 8) | (r + (BLUE[0] - r) * 0.9)) >>> 0;
      };
      const brighten = c => {
        const r = Math.min(255, (c & 255) * 1.35 + 40), g = Math.min(255, ((c >>> 8) & 255) * 1.35 + 32), b = Math.min(255, ((c >>> 16) & 255) * 1.2 + 12);
        return ((c & 0xff000000) | (b << 16) | (g << 8) | r) >>> 0;
      };
      const fade = (c, a) => (((c & 0x00ffffff) | (Math.round((c >>> 24) * a) << 24)) >>> 0);

      const mix = (c, d, t) => {
        const r = (c & 255) + ((d & 255) - (c & 255)) * t;
        const g = ((c >>> 8) & 255) + (((d >>> 8) & 255) - ((c >>> 8) & 255)) * t;
        const b = ((c >>> 16) & 255) + (((d >>> 16) & 255) - ((c >>> 16) & 255)) * t;
        return ((b << 16) | (g << 8) | r) >>> 0;              // rgb only
      };
      const CHALK = rgba(232, 236, 246);
      const THREAD = rgba(122, 86, 34);

      function scissors(x, y, angle, open, size) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(size, size);
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#e6e8ec';
        ctx.lineWidth = 1.6;
        const o = 0.18 + open * 0.32;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(-2, 0);
          ctx.lineTo(13, s * o * 6);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(-6.5, s * (2.6 + o * 2), 3.4, 2.3, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#c9a84c';
        ctx.beginPath(); ctx.arc(-1, 0, 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      function needle(x, y, size) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, size);
        g.addColorStop(0, 'rgba(255,240,200,.95)');
        g.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, size, 0, Math.PI * 2); ctx.fill();
      }
      // The front of a ring on each side: where the scissors or needle are now, and where they were a moment ago.
      function fronts(r, t) {
        const now = [-1, -1], was = [-1, -1], nowO = [-1, -1], wasO = [-1, -1];
        for (const i of r.list) {
          const o = r.ord[i], sd = r.side[i];
          if (o <= t && o > nowO[sd]) { nowO[sd] = o; now[sd] = i; }
          if (o <= t - 0.025 && o > wasO[sd]) { wasO[sd] = o; was[sd] = i; }
        }
        return [0, 1].filter(sd => now[sd] >= 0).map(sd => {
          const i = now[sd], j = was[sd] >= 0 ? was[sd] : i;
          const x = i % W, y = (i / W) | 0;
          return { x, y, angle: Math.atan2(y - ((j / W) | 0), x - (j % W)) };
        });
      }

      function prelude(st) {
        const front = st.cloth < 1 ? cy0 + (cy1 - cy0) * st.cloth : Infinity;
        const roll = 7 * sc;
        if (st.drop <= 0) {
          for (let y = 0; y < H; y++) {
            const row = y * W;
            if (y > front) { px.fill(0, row, row + W); continue; }
            const shade = front - y < roll ? 1.12 - (front - y) / roll * 0.12 : 1;
            for (let x = 0; x < W; x++) {
              const c = clothPx[row + x];
              px[row + x] = shade === 1 || !c ? c : rgba((c & 255) * shade, ((c >>> 8) & 255) * shade, ((c >>> 16) & 255) * shade);
            }
          }
        } else {
          const shift = Math.round(st.drop * st.drop * H * 0.4) * W;
          const offA = Math.round(255 * (1 - st.drop));
          for (let i = 0; i < total; i++) {
            const a = plainA[i];
            if (a) {
              px[i] = (st.shape > 0 ? mix(clothPx[i], plainPx[i], st.shape) : clothPx[i] & 0xffffff) | (a << 24);
              px[i] >>>= 0;
            } else {
              const j = i - shift;
              px[i] = j >= 0 && offA && !plainA[j] && clothPx[j] ? ((clothPx[j] & 0xffffff) | (offA << 24)) >>> 0 : 0;
            }
          }
        }
        // chalk outline, then the cut line
        if (st.drop < 1) {
          const cutA = 1 - st.drop;
          for (const i of cutRing.list) {
            const o = cutRing.ord[i];
            if (st.cut >= o && st.cut > 0) px[i] = (((px[i] & 0xff000000) | mix(px[i], 0, 0.5 * cutA)) >>> 0);
            else if (st.chalk >= o && st.chalk > 0 && ((cutRing.len[i] / dash) | 0) % 2 === 0) px[i] = (((px[i] & 0xff000000) | mix(px[i], CHALK, 0.9)) >>> 0);
          }
        }
        // the running seam, which sinks into the blouse as it takes shape
        if (st.sew > 0) {
          const k = 0.9 * (1 - st.shape);
          for (const i of seamRing.list) {
            const o = seamRing.ord[i];
            if (st.sew < o || ((seamRing.len[i] / dash) | 0) % 2) continue;
            px[i] = (((px[i] & 0xff000000) | mix(px[i], THREAD, k)) >>> 0);
          }
        }
        ctx.putImageData(out, 0, 0);
        if (st.cut > 0 && st.cut < 1) {
          for (const f of fronts(cutRing, st.cut)) scissors(f.x, f.y, f.angle, Math.abs(Math.sin(st.cut * 90)), 1.5 * sc);
        }
        if (st.sew > 0 && st.sew < 1) {
          for (const f of fronts(seamRing, st.sew)) needle(f.x, f.y, 7 * sc);
        }
      }

      return function draw(st) {
        if (st.shape < 1) { prelude(st); return; }
        const { trace, stitch, beads } = st;
        const lx = 1.6 * (st.light || 0), ly = 1.1;    // light from above, swinging side to side as the piece turns
        px.set(plainPx);
        for (let n = 0; n < list.length; n++) {
          const i = list[n];
          const t = order[i];
          if (kind[i] === 2) {
            if (beads > t) {
              // beads on the silk pop on; the hanging tassels (no silk behind them) fade in
              const a = Math.min(1, (beads - t) * 12);
              px[i] = (plainPx[i] >>> 24) > 128 ? lit(fullPx[i], normX[i] * lx + normY[i] * ly) : fade(fullPx[i], a);
            }
            else if (edge[i] && trace >= traceAt[i]) px[i] = tint(plainPx[i]);
          } else if (stitch >= t && stitch > 0) {
            px[i] = stitch < 1 && stitch - t < 0.014 ? brighten(fullPx[i]) : lit(fullPx[i], normX[i] * lx + normY[i] * ly);
          } else if (edge[i] && trace >= traceAt[i]) {
            px[i] = tint(plainPx[i]);
          }
        }
        ctx.putImageData(out, 0, 0);
      };
    });
  }

  /* ------------------------------------------------------------------ the making */

  // What the visual is showing, by scroll position (the caption on the picture).
  const LABELS = [
    [0.08, 'Silk, marked out'], [0.2, 'Cut to shape'], [0.36, 'Your blouse, ready for Aari'], [0.475, 'Motif traced'],
    [0.675, 'Gold chain stitch'], [0.815, 'Beads, pearls and tassels'], [Infinity, 'Finished'],
  ];

  function initMaking() {
    const section = document.querySelector('.making');
    const canvas = section?.querySelector('.making__motif');
    if (!section || !canvas?.getContext) return null;
    const stage = section.querySelector('.making__stage');
    const label = section.querySelector('.making__label');
    let draw = null;
    let last = -1;
    let lastLight = 0;
    // On desktop the piece also leans a little toward the mouse.
    const pointer = { x: 0, y: 0 };
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      section.addEventListener('pointermove', event => {
        const box = stage.getBoundingClientRect();
        pointer.x = clamp((event.clientX - box.left) / box.width * 2 - 1, -1, 1);
        pointer.y = clamp((event.clientY - box.top) / box.height * 2 - 1, -1, 1);
        requestFrame();
      });
      section.addEventListener('pointerleave', () => { pointer.x = 0; pointer.y = 0; requestFrame(); });
    }
    let state = null;

    // Work out the stitching order only when the section is about to be seen, and never while the
    // page is still loading: on phones the section starts just below the hero, whose photo comes first.
    const near = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      near.disconnect();
      buildStitch(canvas).then(fn => {
        draw = fn;
        if (state) draw(state);
      }).catch(error => console.warn('Blouse stitching unavailable', error));
    }, { rootMargin: '150% 0px' });
    const watch = () => near.observe(section);
    const whenIdle = () => (window.requestIdleCallback ? requestIdleCallback(watch, { timeout: 1000 }) : setTimeout(watch, 200));
    if (document.readyState === 'complete') whenIdle(); else addEventListener('load', whenIdle, { once: true });

    return function update() {
      const rect = section.getBoundingClientRect();
      const travel = section.offsetHeight - stage.offsetHeight;
      if (rect.bottom < -50 || rect.top > innerHeight + 50 || travel <= 0) return;
      const raw = -rect.top / travel;                 // below 0 while the section scrolls into view
      const p = clamp(raw);
      // Depth: flat on the cutting table (tilted back) until it is cut, stands up while it is sewn,
      // then turns gently left and right during the embroidery and settles facing front to finish.
      const lift = ease(span(p, 0.19, 0.36));
      const turn = span(p, 0.37, 0.8);
      const settle = 1 - span(p, 0.8, 0.95);
      const swing = Math.sin(turn * Math.PI * 2) * settle;
      const rx = 58 * (1 - lift) + 4 * lift * settle - pointer.y * 5;
      const ry = 15 * swing + pointer.x * 8;
      const tz = 40 * Math.sin(lift * Math.PI);
      section.style.setProperty('--rx', rx.toFixed(2) + 'deg');
      section.style.setProperty('--ry', ry.toFixed(2) + 'deg');
      section.style.setProperty('--tz', tz.toFixed(1) + 'px');
      section.style.setProperty('--lift', lift.toFixed(3));
      const light = clamp(swing + pointer.x * 0.5, -1, 1);
      if (Math.abs(raw - last) < 0.0005 && Math.abs(light - lastLight) < 0.01) return;
      last = raw;
      lastLight = light;
      // Step 1 is the longest: the silk unrolls as the section arrives, is chalked, cut and sewn
      // into the blouse, then traced. Step 2 stitches, step 3 adds beads, step 4 is the finished photo.
      state = {
        cloth: span(raw, -0.25, 0), chalk: span(p, 0.01, 0.08), cut: span(p, 0.08, 0.17), drop: span(p, 0.17, 0.22),
        sew: span(p, 0.22, 0.31), shape: span(p, 0.31, 0.36), trace: span(p, 0.37, 0.47),
        stitch: span(p, 0.48, 0.67), beads: span(p, 0.68, 0.8), light,
      };
      if (draw) draw(state);
      section.style.setProperty('--reveal', span(p, 0.83, 0.97).toFixed(4));
      section.dataset.step = p < 0.475 ? '1' : p < 0.675 ? '2' : p < 0.815 ? '3' : '4';
      const caption = LABELS.find(([end]) => p < end)[1];
      if (label && label.textContent !== caption) label.textContent = caption;
      if (p > 0.97 && !section.dataset.tracked) { section.dataset.tracked = '1'; report('making_story_complete'); }
    };
  }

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
  const making = initMaking();
  const gallery = initGallery();
  let queued = false;

  function frame() {
    queued = false;
    making?.();
    gallery?.update();
  }
  function request() {
    if (!queued) { queued = true; requestAnimationFrame(frame); }
  }
  requestFrame = request;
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
