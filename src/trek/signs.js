/* Everything written on the picture: trail signs, the height profile along the foot, the title and the closing figures. Sizes are in u: the frame's shorter side / 1080. */
import { FACE, flag, font, unit, wrap } from '../draw.js';
import { clamp, ramp, smooth } from '../globe.js';
const FT = 3.28084, MI = .621371, whole = x => Math.round(x).toLocaleString('en-US');
export const high = (m, miles) => miles ? whole(m * FT) + ' ft' : whole(m) + ' m';
export const far = (km, miles) => { const x = miles ? km * MI : km; return (x < 99.95 ? x.toFixed(1) : whole(x)) + (miles ? ' mi' : ' km'); };
const text = (c, s, x, y, px, w = 700, color = null) => { font(c, px, w); if (color) c.fillStyle = color; c.fillText(s, x, y); };

/* ---------- trail signs ---------- */
const ICON = { h: 'M12 4 3 11.2h2.4V20h5v-5.4h3.2V20h5v-8.8H21z', p: 'M14.2 5 8.9 13.6 7 10.8 1.5 20h21z', t: 'M5 2.5h2V4c4-2 6.500 1.800 12 0v8.500c-5.500 1.800-8-2-12 0V21.500H5z', s: 'M12 2.200a7 7 0 0 1 7 7c0 4.800-7 12.600-7 12.600S5 14 5 9.200a7 7 0 0 1 7-7zm0 4.400a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400z' }; ICON.e = ICON.t; const paths = {};
const icon = (c, k, x, y, size, color) => { c.save(); c.translate(x, y); c.scale(size / 24, size / 24); c.fillStyle = color; c.fill(paths[k] ??= new Path2D(ICON[k]), 'evenodd'); c.restore(); };
/** How big a sign is. o: { name, sub, kind } */
export function signSize(c, o, u) { font(c, 45 * u, 700); const a = c.measureText(o.name).width; font(c, 32 * u, 600); const b = o.sub ? c.measureText(o.sub).width : 0, h = (o.sub ? 112 : 74) * u, i = 50 * u; return { w: Math.max(a, b) + i + 44 * u + h * .3, h, i, tip: h * .3 }; }
/** Where a sign's board goes: its left, its top. side 1 points right, -1 left. pole: its height. */
export const signBox = (x, y, z, side, pole, u) => [side > 0 ? x - 26 * u : x + 26 * u - z.w, y - pole - z.h];
/** Choose a side, size and pole for the sign at x, y so that it stays in the frame and off the boards in the corner. Returns { side, pole, u }. */
export function seat(c, o, x, y, pole, u, big = 1) {
  const W = c.canvas.width, m = 20 * u, corner = [360 * u, 270 * u]; let best = null; for (const k of [1, .92, .84, .76, .68, .6]) for (const side of [1, -1]) { const z = signSize(c, o, u * big * k), h = Math.min(pole, Math.max(56 * u, y - z.h - m)), [bx, by] = signBox(x, y, z, side, h, u * big * k); if (bx + side * 56 * u < m || bx + side * 56 * u + z.w > W - m) continue; const q = { side, pole: h, u: u * big * k }; best ??= q; if (bx > corner[0] || by > corner[1]) return q; } return best || { side: x < W / 2 ? 1 : -1, pole, u: u * .6 };
}
/** A board on a pole standing at x, y. k 0-1 pops it up. */
export function sign(c, o, { x, y, side = 1, pole, k = 1, u, fill, ink }) {
  if (k <= .01) return; const z = signSize(c, o, u), up = pole * Math.min(1, k * 1.25), [bx, by] = signBox(x, y, z, side, up, u), open = clamp(k * 1.6 - .6, 0, 1.2), r = 9 * u;
  c.save(); c.globalAlpha = Math.min(1, k * 2); c.lineCap = 'round'; c.strokeStyle = fill; c.lineWidth = 8 * u; c.beginPath(); c.moveTo(x, y); c.lineTo(x, by + z.h * .5); c.stroke();
  if (open > 0) {
    c.translate(x, 0); c.scale(Math.min(1, open), 1); c.translate(-x, 0); const flat = side > 0 ? bx : bx + z.w, tip = side > 0 ? bx + z.w : bx, neck = tip - side * z.tip;
    c.beginPath(); c.moveTo(neck, by); c.lineTo(tip, by + z.h / 2); c.lineTo(neck, by + z.h); c.arcTo(flat, by + z.h, flat, by, r); c.arcTo(flat, by, neck, by, r); c.closePath(); c.fillStyle = fill; c.fill();
    c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const tx = bx + (side > 0 ? 20 * u : z.tip + 14 * u); icon(c, o.kind, tx, by + z.h / 2 - 19 * u, 38 * u, ink); text(c, o.name, tx + z.i, by + (o.sub ? 51 : 52) * u, 45 * u, 700, ink); if (o.sub) text(c, o.sub, tx + z.i, by + 92 * u, 32 * u, 600);
  } c.restore();
}
/** Boards that come in from the left edge: ['Day 2', '8.6 km']. */
export function edge(c, lines, k, { fill, ink }) {
  const u = unit(c), h = 86 * u; let y = 56 * u; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  lines.forEach(([s, widest], i) => { font(c, 52 * u, 700); const w = c.measureText(widest).width + 74 * u + h * .3, q = smooth(clamp(k * 1.5 - i * .25, 0, 1)), x = -(1 - q) * (w + 10 * u), tip = h * .3; if (q > 0) { c.fillStyle = fill; c.beginPath(); c.moveTo(x - 2, y); c.lineTo(x + w - tip, y); c.lineTo(x + w, y + h / 2); c.lineTo(x + w - tip, y + h); c.lineTo(x - 2, y + h); c.closePath(); c.fill(); text(c, s, x + 44 * u, y + 60 * u, 52 * u, 700, ink); } y += h + 12 * u; });
}

/* ---------- the heights along the foot ---------- */
/** Height of the profile, in px. */
export const footHeight = (W, H) => (H > W * 1.2 ? 236 : 214) * Math.min(W, H) / 1080;
/** g: the ground (its trail), s: how far along (0-1), k: 0-1 slides it in. days: [{ s0, s1, n }]. o: { fill, walked, ink, alt: '3,272 m' or null, dayText, range: the least difference in height that fills the strip, words(n): what to write for part n instead of its day } */
export function profile(c, g, s, k, days, o) {
  if (k <= 0) return; const W = c.canvas.width, H = c.canvas.height, u = unit(c), all = footHeight(W, H), strip = 62 * u, rise = all - strip - 48 * u, y0 = H + (1 - k) * all, d = g.d; let lo = 1e9, hi = -1e9; for (const v of d.alt) { lo = Math.min(lo, v); hi = Math.max(hi, v); } hi = Math.max(hi, lo + (o.range || 0));
  g.bars ??= (() => { const n = 420, out = []; let i = 0; for (let j = 0; j <= n; j++) { const at = j / n * g.far; while (i < d.along.length - 2 && d.along[i + 1] < at) i++; const w = (at - d.along[i]) / (d.along[i + 1] - d.along[i] || 1); out.push(d.alt[i] + (d.alt[i + 1] - d.alt[i]) * clamp(w, 0, 1)); } return out; })();
  const Y = v => y0 - strip - 10 * u - (v - lo) / (hi - lo) * rise, n = g.bars.length - 1, hill = () => { c.beginPath(); c.moveTo(0, y0 + 2); g.bars.forEach((v, j) => c.lineTo(j / n * W, Y(v))); c.lineTo(W, y0 + 2); c.closePath(); };
  hill(); c.fillStyle = o.fill; c.fill(); const x = s * W; c.save(); c.beginPath(); c.rect(0, 0, x, H); c.clip(); hill(); c.fillStyle = o.walked; c.fill(); c.restore(); c.fillStyle = o.fill; c.fillRect(0, y0 - strip, W, strip + 2);
  c.textBaseline = 'alphabetic'; c.textAlign = 'center'; font(c, 32 * u, 600);
  const fits = f => days.every(q => c.measureText(f(q.n)).width < (q.s1 - q.s0) * W - (days.length > 15 ? 22 : 5) * u), name = o.words ? o.words : fits(n => `Day ${n} `) ? n => `Day ${n}` : fits(n => n) ? n => String(n) : n => n % 5 ? '' : String(n); // one style for all days; when there are too many, every fifth
  if (o.dayText) for (const q of days) { const a = q.s0 * W, b = q.s1 * W; c.globalAlpha = s >= q.s0 - 1e-6 ? 1 : .62; c.fillStyle = o.ink; c.fillText(name(q.n), (a + b) / 2, y0 - 20 * u); c.globalAlpha = .4; if (q.s0 > 0) c.fillRect(a - 1.5 * u, y0 - strip + 10 * u, 3 * u, strip - 20 * u); c.globalAlpha = 1; }
  const yy = Y(g.bars[Math.round(s * n)]); c.fillStyle = o.ink; c.beginPath(); c.arc(x, yy, 14 * u, 0, 7); c.fill(); c.fillStyle = o.fill; c.beginPath(); c.arc(x, yy, 7 * u, 0, 7); c.fill();
  if (o.alt) { font(c, 42 * u, 700); const w = c.measureText(o.alt).width + 36 * u, bx = clamp(x - w / 2, 14 * u, W - w - 14 * u), by = yy - 84 * u; c.fillStyle = o.fill; c.beginPath(); c.roundRect(bx, by, w, 60 * u, 12 * u); c.moveTo(clamp(x, bx + 22 * u, bx + w - 22 * u) - 10 * u, by + 59 * u); c.lineTo(clamp(x, bx + 22 * u, bx + w - 22 * u), by + 70 * u); c.lineTo(clamp(x, bx + 22 * u, bx + w - 22 * u) + 10 * u, by + 59 * u); c.fill(); c.textAlign = 'center'; text(c, o.alt, bx + w / 2, by + 45 * u, 42 * u, 700, o.ink); } c.textAlign = 'left';
}

/* ---------- title and closing figures ---------- */
/** Lines and size for a title, so that it fits `room`: on one line if that takes no more than a fifth off its size, or else on up to `most`. Returns { px, lines, h }. */
export function setTitle(c, words, big, room, u, most = 2) {
  const at = n => { let px = big * u, lines; do { font(c, px, 800); lines = wrap(c, words, room); if (lines.length <= n && lines.every(l => c.measureText(l).width <= room)) break; px *= .97; } while (px > 40 * u); return { px, lines, h: lines.length * px * 1.02 }; }, one = at(1); return one.px >= big * u * .8 || most < 2 ? one : at(most);
}
const openingTitle = (c, words) => { const u = unit(c), W = c.canvas.width; return setTitle(c, words, W > c.canvas.height * 1.2 ? 146 : 130, W - 128 * u, u); };
/** How much height the opening title takes, as a part of the frame. */
export const openingHeight = (c, words) => (74 * unit(c) + openingTitle(c, words).h + 96 * unit(c)) / c.canvas.height;
/** The opening title: words, a line under it, flags. k: 0-1 in, off: 0-1 out. */
export function opening(c, { words, sub, flags, ink, x, off }) {
  const u = unit(c), W = c.canvas.width, T = openingTitle(c, words); let y = 74 * u; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  T.lines.forEach((l, i) => { const k = ramp(x, i * .12, .55 + i * .12) * (1 - off); c.globalAlpha = k; y += T.px * (i ? 1.02 : .82); text(c, l, 64 * u, y + (1 - k) * 40 * u, T.px, 800, ink); });
  const k = ramp(x, .3, .85) * (1 - off); c.globalAlpha = k; let fx = 66 * u; y += 72 * u; for (const f of flags) { const w = flag(c, f, fx, y - 38 * u + (1 - k) * 30 * u, 48 * u); if (w) fx += w + 14 * u; } if (sub) { font(c, 48 * u, 600); let s = 48 * u; while (fx + c.measureText(sub).width > W - 60 * u && s > 24 * u) { s *= .94; font(c, s, 600); } c.fillStyle = ink; c.fillText(sub, fx + (flags.length ? 8 * u : 0), y + (1 - k) * 30 * u); } c.globalAlpha = 1;
}
/** How the closing words are laid out: beside the mountain in a wide frame, above it in the others. long: the ground is a strip that needs the whole width. Returns { side, T: title, cols, px: size of the numbers, row, h: height in px }. */
export function closingPlan(c, words, facts, long = false) {
  const u = unit(c), W = c.canvas.width, wide = W > c.canvas.height * 1.2, tall = W < c.canvas.height * .8, side = wide && !long, room = side ? W * .36 : W - 128 * u, T = words ? setTitle(c, words, side ? 112 : tall ? 104 : 92, room, u, side ? 3 : 2) : { h: 0 }, n = facts.length, cols = side ? (n > 2 ? 2 : 1) : n > 2 && tall ? 2 : n, col = wide && !side ? Math.min(room / (cols || 1), 440 * u) : room / (cols || 1); let px = 92 * u;
  for (const [a, b] of facts) for (; ;) { font(c, px, 800); const w = c.measureText(a).width; font(c, Math.min(38 * u, px * .62), 600); if (Math.max(w, c.measureText(b).width) <= col - (tall || side || n > 4 ? 44 : 22) * u || px < 44 * u) break; px *= .96; }
  const row = (tall || side ? 158 : 150) * u, rows = cols ? Math.ceil(n / cols) : 0; return { side, T, cols, col, px, row, h: 60 * u + T.h + (rows ? rows * row + 24 * u : 0) };
}
/** The closing title and figures: facts = [[number, words], ...]. x: seconds since they began. */
export function closing(c, { words, facts, ink, x, long }) {
  const u = unit(c), q = closingPlan(c, words, facts, long); let y = 60 * u; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = ink;
  if (words) { const k = ramp(x, 0, .5); c.globalAlpha = k; q.T.lines.forEach((l, i) => text(c, l, 64 * u, y + q.T.px * (.8 + i * 1.02) + (1 - k) * 30 * u, q.T.px, 800, ink)); y += q.T.h; }
  facts.forEach(([n, label], i) => { const k = ramp(x, .25 + i * .14, .7 + i * .14), X = 64 * u + i % q.cols * q.col, Y = y + 104 * u + Math.floor(i / q.cols) * q.row + (1 - k) * 30 * u; c.globalAlpha = k; text(c, n, X, Y, q.px, 800, ink); text(c, label, X + 2 * u, Y + 46 * u, Math.min(38 * u, q.px * .62), 600); }); c.globalAlpha = 1;
}
