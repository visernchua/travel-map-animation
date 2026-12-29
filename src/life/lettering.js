/* Everything painted on the door: the paint itself, the growth marks, the big year, and the words. Also the name tags on the globe. */
import { flag, flagAt } from '../draw.js';
import { G, clamp, smooth } from '../globe.js';
export const SHOW = 'Caprasimo,"Cooper Black",Georgia,serif', HAND = '"Shantell Sans",Barlow,"Trebuchet MS",sans-serif';
export const C = { door: '#dc4527', light: '#f0694a', dark: '#b93319', cream: '#fff1e0', ink: '#3d1029', shade: '61,16,41' };
const set = (c, px, face, w) => { c.font = `${face === SHOW ? 400 : w || 500} ${px}px ${face}`; };

/** The frame is a doorway: a painted door post (wide) or a half door with its post (tall, square), and the world outside. All sizes in pixels. */
export function layoutOf(W, H) {
  const a = W / H, u = Math.min(W, H) / 1080, kind = a > 1.2 ? 'wide' : a < .8 ? 'tall' : 'square';
  if (kind === 'wide') { const x = 660 * u; return { W, H, u, kind, post: x, top: H, world: { x, y: 0, w: W - x, h: H }, prints: { x: x + 372 * u, y: 22 * u, w: W - x - 392 * u, h: H - 44 * u }, pin: [x + (W - x) * .5, H * .52], pinAside: [x + 208 * u, H * .55], low: 736 * u, high: 296 * u, big: 236 * u, inner: 644 * u }; }
  if (kind === 'tall') { const x = 110 * u, y = H - 740 * u; return { W, H, u, kind, post: x, top: y, world: { x, y: 0, w: W - x, h: y }, prints: { x: x + 18 * u, y: 24 * u, w: W - x - 32 * u, h: y - 330 * u }, pin: [x + (W - x) * .5, y * .53], pinAside: [x + (W - x) * .5, y - 130 * u], low: H - 60 * u, high: 120 * u, big: 316 * u, inner: 99 * u }; }
  const x = 106 * u, y = H - 432 * u; return { W, H, u, kind, post: x, top: y, world: { x, y: 0, w: W - x, h: y }, prints: { x: x + 296 * u, y: 10 * u, w: W - x - 304 * u, h: y - 20 * u }, pin: [x + (W - x) * .5, y * .56], pinAside: [x + 156 * u, y * .6], low: H - 50 * u, high: 90 * u, big: 188 * u, inner: 95 * u };
}

/* ---------- the door ---------- */
export function door(c, L) {
  const { W, H, u, post, top, kind } = L, b = (kind === 'wide' ? 15 : 11) * u, soft = (kind === 'wide' ? 60 : 44) * u;
  let g = c.createLinearGradient(post, 0, post + soft, 0); g.addColorStop(0, `rgba(${C.shade},.34)`); g.addColorStop(1, `rgba(${C.shade},0)`); c.fillStyle = g; c.fillRect(post, 0, soft, top);
  c.fillStyle = C.door; c.fillRect(0, 0, post, H); c.fillStyle = C.light; c.fillRect(post - b, 0, b, kind === 'wide' ? H : top + b); c.fillStyle = C.dark; c.fillRect(post - b - 3 * u, 0, 3 * u, kind === 'wide' ? H : top + b);
  if (kind !== 'wide') { c.fillStyle = C.door; c.fillRect(0, top + b, W, H - top); c.fillStyle = C.light; c.fillRect(post - b, top, W, b); c.fillStyle = C.dark; c.fillRect(post - b, top + b, W, 3 * u); }
}
/** Growth marks: one small line a year, a long one with its year for every move. low and high are where the first and the last year sit. */
export function marks(c, L, { from, to, now, moves, k = 1, line = true }) {
  const { u, inner, low, high, kind } = L, span = Math.max(1, to - from), y = q => low + (high - low) * clamp((q - from) / span, 0, 1), here = y(now), wide = kind === 'wide', each = (low - high) / span, skip = each < 4.2 * u ? 5 : 1; if (k <= 0) return here;
  c.fillStyle = C.cream; for (let q = Math.ceil(from); q <= now + 1e-6; q++) { const ten = q % 10 === 0; if (q % skip && !ten) continue; const w = (ten ? wide ? 34 : 18 : wide ? 20 : 12) * u, h = (ten ? 4 : 3) * u; c.globalAlpha = k * (ten ? .8 : .5); c.fillRect(inner - w, y(q) - h / 2, w, h); }
  let free = Infinity; const w = (wide ? 122 : inner / u - 6) * u; set(c, (wide ? 31 : 24) * u, HAND, 600); c.textAlign = 'right'; c.textBaseline = 'alphabetic';
  for (const q of moves) { const at = y(q); if (at > free - 36 * u) continue; free = at; const on = k * smooth((at - here - (wide ? 12 : 8) * u) / (34 * u)); if (on <= 0) continue; c.globalAlpha = on; c.fillStyle = C.cream; c.fillRect(inner - w, at - 2.5 * u, w, 5 * u); c.fillText(String(q), inner - (wide ? 44 : 20) * u, at - 10 * u); }
  if (line && !wide) { c.globalAlpha = k; c.fillStyle = C.cream; c.fillRect(0, here - 4 * u, inner, 8 * u); } c.globalAlpha = 1; return here;
}
/** The year, rolling like a counter. at: a number whose fraction is how far the next year has rolled in. Returns its width. */
export function bigYear(c, at, x, base, px) {
  set(c, px, SHOW); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const w = [...'0123456789'].map(d => c.measureText(d).width), n = String(Math.floor(at)).length, step = px * .98; let q = x;
  c.save(); c.beginPath(); c.rect(x - px * .1, base - px * .8, px * 4, px * .88); c.clip(); c.fillStyle = C.cream;
  for (let i = n - 1; i >= 0; i--) { const ten = 10 ** i, whole = Math.floor(at / ten), low = at / ten - whole, roll = i ? clamp((low * ten - (ten - 1)), 0, 1) : low, a = whole % 10, b = (a + 1) % 10, cell = w[a] + (w[b] - w[a]) * roll, m = q + cell / 2; c.fillText(a, m, base - roll * step); if (roll > 0) c.fillText(b, m, base + (1 - roll) * step); q += cell - px * .012; }
  const over = c.createLinearGradient(0, base - px * .8, 0, base + px * .08), clear = 'rgba(220,69,39,0)'; over.addColorStop(0, C.door); over.addColorStop(.07, clear); over.addColorStop(.93, clear); over.addColorStop(1, C.door); if (at % 1) { c.fillStyle = over; c.fillRect(x - px * .02, base - px * .8, q - x + px * .04, px * .88); }
  c.restore(); return q - x;
}

/* ---------- words ---------- */
const cutUp = (c, s, w) => { // lines no wider than w; a word that is too long is cut, and so is text without spaces
  const out = []; let l = ''; for (let x of s.split(/\s+/).filter(Boolean)) { const n = l ? l + ' ' + x : x; if (c.measureText(n).width <= w) { l = n; continue; } if (l) { out.push(l); l = ''; } while (c.measureText(x).width > w && x.length > 1) { let k = x.length - 1; while (k > 1 && c.measureText(x.slice(0, k)).width > w) k--; out.push(x.slice(0, k)); x = x.slice(k); } l = x; } if (l) out.push(l); return out; };
// The same number of lines, but of even length, so no word is left alone at the end.
const pieces = (c, s, w) => { let best = cutUp(c, s, w); if (best.length < 2 || !/\s/.test(s)) return best; const rough = q => { const x = q.map(y => c.measureText(y).width), m = Math.max(...x); return x.reduce((t, y) => t + (m - y) ** 2, 0); }; let low = rough(best); const n = best.length;
  for (let k = .97; k > .5; k -= .03) { const next = cutUp(c, s, w * k); if (next.length > n) break; const r = rough(next); if (r < low) { low = r; best = next; } } return best; };
/** Set a column of text into a box, making it smaller together until it fits.
    rows: [{ text | runs: [[text, face, px]], face, px, lead, gap, iso, k }]: px and gap in pixels, k how visible. foot: true sits it on the bottom of the box. Returns the height used. */
export function column(c, rows, box, { foot = false, color = C.cream, shift = 0 } = {}) {
  rows = rows.filter(r => r.runs || r.text || r.iso); let z = 1, plan, tall;
  for (; ; z *= .93) {
    plan = []; tall = 0; let broken = false;
    for (const r of rows) {
      const gap = plan.length ? (r.gap || 0) * z : 0, fw = r.iso && flagAt(r.iso) >= 0 && G.flags ? r.px * z * 1.22 : 0; tall += gap;
      if (r.runs) { let w = 0; for (const [s, face, px, wt] of r.runs) { set(c, px * z, face, wt); w += c.measureText(s).width; } if (w > box.w) broken = true; plan.push({ r, y: tall, z, h: r.px * z * 1.16 }); tall += r.px * z * 1.16; continue; }
      set(c, r.px * z, r.face, r.weight); let own = z; if (r.one) while (c.measureText(r.text).width > box.w - fw && own > z * (r.low || .64)) { own *= .96; set(c, r.px * own, r.face, r.weight); }
      const l = pieces(c, r.text || '', box.w - fw); if (l.length > (r.most || 9)) broken = true; const h = r.px * own * (r.lead || 1.2) * Math.max(1, l.length); plan.push({ r, l, y: tall, z: own, h, fw: fw && r.px * own * 1.22 }); tall += h;
    }
    if (z < .34 || tall <= box.h && !broken) break;
  }
  const top = box.y + (foot ? box.h - tall : 0) + shift; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = color;
  for (const { r, l, y, z: q, fw, h } of plan) {
    const k = r.k ?? 1; if (k <= 0) continue; c.globalAlpha = k; const up = (1 - k) * 14 * (box.u || 1); if (r.runs) { let x = box.x; for (const [s, face, px, wt] of r.runs) { set(c, px * q, face, wt); c.fillText(s, x, top + y + r.px * q * .9 + up); x += c.measureText(s).width; } continue; }
    set(c, r.px * q, r.face, r.weight); const px = r.px * q, lead = px * (r.lead || 1.2); if (fw) { flag(c, r.iso, box.x, top + y + px * .24 + up, px * .74); c.fillStyle = color; } (l.length ? l : ['']).forEach((s, i) => c.fillText(s, box.x + fw, top + y + lead * i + px * .92 + up)); } c.globalAlpha = 1; return tall;
}

/** Rows of runs set two by two on shared lines, all at one size. Returns the height used. */
export function pairs(c, rows, box, gap) {
  const wide = r => r.runs.reduce((s, [t, face, px, w]) => { set(c, px, face, w); return s + c.measureText(t).width; }, 0), a = Math.max(...rows.filter((_, i) => i % 2 === 0).map(wide)), b = Math.max(0, ...rows.filter((_, i) => i % 2).map(wide)), z = Math.min(1, (box.w - (b ? gap : 0)) / (a + b)), px = rows[0].px * z, lead = px * 1.2, second = box.x + Math.max(a * z + gap, Math.min(box.w - b * z, box.w * .42));
  c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = C.cream; rows.forEach((r, i) => { if (!(r.k > 0)) return; c.globalAlpha = r.k; let x = i % 2 ? second : box.x; for (const [t, face, p, w] of r.runs) { set(c, p * z, face, w); c.fillText(t, x, box.y + lead * (i >> 1) + px * .9 + (1 - r.k) * 14 * box.u); x += c.measureText(t).width; } }); c.globalAlpha = 1; return lead * Math.ceil(rows.length / 2);
}

/* ---------- name tags on the globe ---------- */
const probe = document.createElement('canvas').getContext('2d');
export function tagSize(o, u) { set(probe, 41 * u, SHOW); const a = probe.measureText(o.name).width; set(probe, 28 * u, HAND, 600); const b = o.sub ? probe.measureText(o.sub).width : 0, f = o.iso && flagAt(o.iso) >= 0 && G.flags ? 66 * u : 0; return { w: Math.max(a, b) + f + 40 * u, h: (o.sub ? 92 : 62) * u, f }; }
// A tag stands clear of its houses: at = their middle on screen, rx and ry = half their width and height.
const spot = ({ at: [x, y], rx, ry }, z, u, [dx, dy, far = 0]) => { const g = (far * 92 + 10) * u; return [x + dx * (rx + g + z.w / 2) - z.w / 2, y + dy * (ry + g + z.h / 2) - z.h / 2]; };
const body = ({ at: [x, y], rx, ry }) => [x - rx, y - ry, 2 * rx, 2 * ry];
export const WAYS = [[0, -1], [1, 0], [-1, 0], [0, 1], [.8, -.9], [-.8, -.9], [.8, .9], [-.8, .9], [0, -1, 1], [1, 0, 1], [-1, 0, 1], [0, 1, 1], [.75, -1, 1], [-.75, -1, 1], [.75, 1, 1], [-.75, 1, 1], [0, -1, 2], [0, 1, 2], [-.6, -1, 2], [.6, -1, 2], [-.6, 1, 2], [.6, 1, 2]];
const cover = (a, b, m = 0) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]) + m) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) + m);
// The line from a house to a tag that stands far off: [from, to].
const lead = (s, [x, y], z, u, way) => [[s.at[0] + way[0] * s.rx * .8, s.at[1] + way[1] * s.ry * .9], [clamp(s.at[0], x + 14 * u, x + z.w - 14 * u), clamp(s.at[1], y + 14 * u, y + z.h - 14 * u)]];
/** Find a clear place for every tag in all of the given shots. shots: [[{ at, rx, ry }] per tag]. Several orders are tried and the one that places most, and nearest, wins. Returns a way per tag, or null when there is no room. */
export function settle(items, shots, L) {
  const { u, world: R } = L, m = 14 * u, size = items.map(o => tagSize(o, u)), order = items.map((_, i) => i).sort((a, b) => items[b].rank - items[a].rank); let best = null, most = -Infinity, seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const claim = (s, i, w) => { const p = spot(s[i], size[i], u, w), out = [[...p, size[i].w, size[i].h]]; if (w[2]) { const [a, b] = lead(s[i], p, size[i], u, w); for (let k = 1; k < 12; k++) out.push([a[0] + (b[0] - a[0]) * k / 12 - 4 * u, a[1] + (b[1] - a[1]) * k / 12 - 4 * u, 8 * u, 8 * u]); } return out; };
  for (let go = 0; go < 90; go++) {
    const taken = shots.map(s => s.map((h, i) => ({ i, box: body(h), gap: 2 * u }))), way = items.map(() => null), turn = go ? order.map(i => [i, rnd()]).sort((a, b) => a[1] - b[1]).map(x => x[0]) : order; let score = 0;
    for (const i of turn) for (const [j, w] of WAYS.entries()) {
      const mine = shots.map(s => claim(s, i, w)), clear = mine.every((boxes, k) => { const [x, y, a, b] = boxes[0]; return x > R.x + m * 2 && y > R.y + m && x + a < R.x + R.w - m && y + b < R.y + R.h - m && boxes.every(q => taken[k].every(t => t.i === i || !cover(q, t.box, t.gap))); });
      if (clear) { way[i] = w; score += 40 + items[i].rank * 4 - j * .4 - (w[2] || 0) * 7; mine.forEach((boxes, k) => boxes.forEach((box, q) => taken[k].push({ i, box, gap: q ? 4 * u : m }))); break; }
    }
    if (score > most) { most = score; best = way; }
  }
  return best;
}
/** Draw one tag. free: rectangles it must not cover; it fades as it nears them or the edge of the world. Returns its rectangle. */
export function tag(c, o, s, way, k, L, held = []) {
  const { u, world: R } = L, { at } = s, z = tagSize(o, u), [x, y] = spot(s, z, u, way), b = [x, y, z.w, z.h], edge = Math.min(x - R.x, y - R.y, R.x + R.w - x - z.w, R.y + R.h - y - z.h); k *= smooth((edge + 8 * u) / (20 * u)); for (const q of held) if (q) k *= 1 - smooth(cover(b, q, 8 * u) / (z.w * z.h * .1)); if (k < .01) return null;
  c.globalAlpha = k; if (way[2]) { const [p, q] = lead(s, [x, y], z, u, way); c.strokeStyle = C.cream; c.lineWidth = 4 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.stroke(); }
  c.fillStyle = C.cream; c.beginPath(); c.roundRect(x, y, z.w, z.h, 13 * u); c.fill(); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; if (z.f) flag(c, o.iso, x + 18 * u, y + z.h / 2 - 20 * u, 40 * u);
  c.fillStyle = C.ink; set(c, 41 * u, SHOW); c.fillText(o.name, x + 20 * u + z.f, y + 45 * u); if (o.sub) { set(c, 28 * u, HAND, 600); c.fillText(o.sub, x + 20 * u + z.f, y + 78 * u); } c.globalAlpha = 1; return b;
}
