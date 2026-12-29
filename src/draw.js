/* Lettering for the video, drawn on a 2D canvas. Sizes are in u: u = min(width, height) / 1080, so text keeps its size in every frame shape. */
import { MODES } from './modes.js';
import { flagAt } from './flags.js';
import { G, clamp, smooth } from './globe.js';
export { flagAt };
export let FACE = '"Barlow Condensed","Arial Narrow",sans-serif';
/** Use another typeface for everything on the picture. */
export const setFace = f => { FACE = f; };
export const unit = c => Math.min(c.canvas.width, c.canvas.height) / 1080;
export const font = (c, px, w = 700, face = FACE) => { c.font = `${w} ${px}px ${face}`; };
export const kmText = k => Math.round(k).toLocaleString('en-US') + ' km';
/** Shrink the font until s fits in w. Returns the size used. */
export const short = (c, s, w, px, weight = 700, low = 16, face = FACE) => { font(c, px, weight, face); while (c.measureText(s).width > w && px > low) { px *= .95; font(c, px, weight, face); } return px; };
export const wrap = (c, s, w) => { const out = []; let l = ''; for (const x of s.split(/\s+/).filter(Boolean)) { const n = l ? l + ' ' + x : x; if (l && c.measureText(n).width > w) { out.push(l); l = x; } else l = n; } return l ? [...out, l] : out; };
export const box = (c, x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
/** Draw a country's flag, h tall, 4:3. Returns its width, or 0 when there is none. */
export function flag(c, iso, x, y, h) {
  const i = flagAt(iso); if (i < 0 || !G.flags) return 0; const w = h * 4 / 3;
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, h * .11); c.clip(); c.imageSmoothingQuality = 'high'; c.drawImage(G.flags, i % 16 * 128, Math.floor(i / 16) * 96, 128, 96, x, y, w, h);
  c.lineWidth = h * .05; c.strokeStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.roundRect(x, y, w, h, h * .11); c.stroke(); c.restore(); return w;
}
const icons = {};
/** Draw a travel mode's icon, centred on x, y. */
export function modeIcon(c, mode, x, y, size, color, turn = 0) { c.save(); c.translate(x, y); if (turn) c.rotate(turn); c.scale(size / 24, size / 24); c.translate(-12, -12); c.fillStyle = color; c.fill(icons[mode] ??= new Path2D(MODES[mode].icon), 'evenodd'); c.restore(); }
/** A number whose digits all get the same width, so it doesn't shake while it runs. x is its right edge. Returns its width. */
export function digits(c, value, x, y, px, weight = 700) {
  const s = Math.round(value).toLocaleString('en-US'); font(c, px, weight); const cell = Math.max(...[...'0123456789'].map(d => c.measureText(d).width)), comma = c.measureText(',').width, w = [...s].reduce((a, q) => a + (q === ',' ? comma : cell), 0);
  if (x != null) { const was = c.textAlign; c.textAlign = 'center'; let q = x - w; for (const d of s) { const k = d === ',' ? comma : cell; c.fillText(d, q + k / 2, y); q += k; } c.textAlign = was; } return w;
}
/** A box in the corner with a small label over a running number. max: the largest value, which fixes the width. Returns the box it takes, for labels() to avoid. */
export function counter(c, { label, value, max, unit: tail = '', x, y, right = false, k = 1, ink = G.look.ink, paper = G.look.paper }) {
  const u = unit(c), pad = 26 * u; font(c, 38 * u, 600); const tw = tail ? c.measureText(tail).width + 12 * u : 0; font(c, 29 * u, 500); const lw = c.measureText(label).width, w = Math.max(digits(c, max, null, 0, 66 * u) + tw, lw) + 2 * pad, h = 128 * u; if (right) x -= w; y -= (1 - k) * 40 * u;
  if (k <= 0) return null; c.globalAlpha = k; box(c, x, y, w, h, 16 * u, ink); c.fillStyle = paper; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; font(c, 29 * u, 500); c.fillText(label, x + pad, y + 42 * u);
  if (tail) { font(c, 38 * u, 600); c.fillText(tail, x + w - pad - tw + 12 * u, y + 102 * u); } digits(c, value, x + w - pad - tw, y + 102 * u, 66 * u); c.globalAlpha = 1; c.textAlign = 'left'; return { x: x - 10 * u, y: y - 10 * u, w: w + 20 * u, h: h + 20 * u, k };
}

/* ---------- city labels ---------- */
const FH = 60, probe = document.createElement('canvas').getContext('2d');
/** A label's size. o: { name, sub, iso (leave out for no flag) } */
export function labelSize(o, u) { const f = o.iso && G.flags && flagAt(o.iso) >= 0 ? (FH * 4 / 3 + 16) * u : 0; font(probe, 46 * u); const w1 = probe.measureText(o.name).width; font(probe, 29 * u, 500); return { w: Math.max(w1, o.sub ? probe.measureText(o.sub).width : 0) + 40 * u + f, h: (o.sub ? 96 : 68) * u, f }; }
/** Where a label of size z goes for a point at x, y: [left, top]. Above or below, it slides sideways to stay inside the frame. */
export const place = (x, y, z, u, how, W) => { const g = 20 * u, cx = Math.min(Math.max(x - z.w / 2, g + Math.min(0, x)), W - g + Math.max(0, x - W) - z.w); return how === 'up' ? [cx, y - z.h - g] : how === 'down' ? [cx, y + g * 2.4] : how === 'right' ? [x + g * 1.3, y - z.h / 2] : [x - z.w - g * 1.3, y - z.h / 2]; };
/** Choose a side for each label so they don't cover one another. items: [{ name, sub, iso, at: [x, y] }] as they stand in ONE representative shot; do this once and keep the answer, so labels never jump between frames. Returns 'up' | 'right' | 'left' | 'down' for each. */
export function pickSides(items, W, H, foot = 170) {
  const u = Math.min(W, H) / 1080, done = [];
  return items.map((o, i) => { const z = labelSize(o, u), [x, y] = o.at; let best = 'up', low = 1e9;
    for (const how of ['up', 'right', 'left', 'down']) { const [bx, by] = place(x, y, z, u, how, W); let cost = how === 'up' ? 0 : 1;
      for (const q of done) cost += Math.max(0, Math.min(bx + z.w, q[0] + q[2]) - Math.max(bx, q[0])) * Math.max(0, Math.min(by + z.h, q[1] + q[3]) - Math.max(by, q[1]));
      items.forEach(({ at: [dx, dy] }, j) => { if (j !== i && dx > bx - 14 * u && dx < bx + z.w + 14 * u && dy > by - 14 * u && dy < by + z.h + 14 * u) cost += 2e3 * u; });
      if (bx < 20 * u || bx + z.w > W - 20 * u || by < 20 * u || by + z.h > H - foot * u) cost += 4e3 * u; if (cost < low) { low = cost; best = how; } }
    done.push([...place(x, y, z, u, best, W), z.w, z.h]); return best; });
}
/** Draw one label with its little pointer. o: { name, sub, iso, at: [x, y], how, ink, paper }, z: its size, bx, by: its corner. */
export function drawLabel(c, o, z, bx, by) {
  const u = unit(c), [x, y] = o.at, m = 9 * u, tip = clamp(x, bx + 24 * u, bx + z.w - 24 * u); c.fillStyle = o.ink || G.look.ink; c.beginPath(); c.roundRect(bx, by, z.w, z.h, 12 * u);
  if (o.how === 'up') { c.moveTo(tip - m, by + z.h - 1); c.lineTo(tip, by + z.h + m); c.lineTo(tip + m, by + z.h - 1); } else if (o.how === 'down') { c.moveTo(tip - m, by + 1); c.lineTo(tip + m, by + 1); c.lineTo(tip, by - m); }
  else { const e = o.how === 'right' ? bx + 1 : bx + z.w - 1, d = o.how === 'right' ? -m : m; c.moveTo(e, y - m); c.lineTo(e + d, y); c.lineTo(e, y + m); }
  c.fill(); c.fillStyle = o.paper || G.look.paper; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; if (z.f) flag(c, o.iso, bx + 18 * u, by + (z.h - FH * u) / 2, FH * u); font(c, 46 * u); c.fillText(o.name, bx + 20 * u + z.f, by + 48 * u); if (o.sub) { font(c, 29 * u, 500); c.fillText(o.sub, bx + 20 * u + z.f, by + 80 * u); }
}
/** Draw labels, most important first. items: [{ name, sub, iso, at: [x, y], how, k (0-1), ink, paper }]. A label that would sit on a box in `held` or on an earlier label fades out. foot: height kept free at the bottom, in u. */
export function labels(c, items, held = [], foot = 172) {
  const W = c.canvas.width, H = c.canvas.height, u = unit(c), drawn = held.filter(Boolean);
  for (const o of items) {
    if (!(o.k > .01)) continue; const [x, y] = o.at, z = labelSize(o, u); if (x < -z.w || x > W + z.w || y < -z.h || y > H + z.h) continue; const [bx, by] = place(x, y, z, u, o.how, W);
    let free = smooth((H - foot * u - (by + z.h)) / (46 * u)); for (const q of drawn) { const w = Math.min(bx + z.w, q.x + q.w) - Math.max(bx, q.x), h = Math.min(by + z.h, q.y + q.h) - Math.max(by, q.y); if (w > 0 && h > 0) free = Math.min(free, 1 - q.k * smooth((w * h / (z.w * z.h) - .01) / .16)); }
    const show = o.k * free; if (show < .01) continue; drawn.push({ x: bx, y: by, w: z.w, h: z.h, k: show }); c.globalAlpha = show; drawLabel(c, o, z, bx, by);
  }
  c.globalAlpha = 1;
}
