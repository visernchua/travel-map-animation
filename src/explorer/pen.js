/* A pen with uneven weight, and the seeded chance that keeps every frame the same. All lines are filled shapes, so they stay sharp at any zoom. */
export const rng = seed => { let s = seed >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** Smooth noise, -1 to 1. */
export function noise(x, y = 0, s = 1) {
  const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
  const p = hash(i, j, s), q = hash(i + 1, j, s), r = hash(i, j + 1, s), t = hash(i + 1, j + 1, s); return (p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b) * 2 - 1;
}
/** Move a point the way a hand would: the same place always moves the same way, so shores, washes and borders keep together. */
export const shake = (x, y, k = 1) => [x + k * (1.1 * noise(x / 13, y / 13, 3) + .5 * noise(x / 4.3, y / 4.3, 5)), y + k * (1.1 * noise(x / 13, y / 13, 4) + .5 * noise(x / 4.3, y / 4.3, 6))];

/** Add one pen stroke to path P. pts: [[x, y], ...], w: full weight. a, b: weight at the two ends (0 is a point). weight(i, x, y, nx, ny): extra factor per point. */
export function ink(P, pts, w, { a = .25, b = .1, rough = .3, seed = 1, weight = null } = {}) {
  const n = pts.length; if (n < 2) return; const L = [], R = []; let run = 0, tot = 0; for (let i = 1; i < n; i++) tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (!tot) return;
  const end = Math.min(tot / 2, w * 7);
  for (let i = 0; i < n; i++) {
    if (i) run += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n - 1, i + 1)]; let nx = q[1] - p[1], ny = p[0] - q[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const [x, y] = pts[i];
    let k = 1 + rough * noise(run / (w * 6 + 2), seed * 7.3, 9); if (run < end) k *= a + (1 - a) * Math.sqrt(run / end); if (tot - run < end) k *= b + (1 - b) * Math.sqrt((tot - run) / end); if (weight) k *= weight(i, x, y, nx, ny); k *= w / 2;
    L.push(x + nx * k, y + ny * k); R.push(x - nx * k, y - ny * k);
  }
  P.moveTo(L[0], L[1]); for (let i = 2; i < L.length; i += 2) P.lineTo(L[i], L[i + 1]); for (let i = R.length - 2; i >= 0; i -= 2) P.lineTo(R[i], R[i + 1]); P.closePath();
}
/** Points along a smooth curve through the given points. */
export function curve(k, n = 8) {
  const o = []; for (let i = 0; i < k.length - 1; i++) { const a = k[Math.max(0, i - 1)], b = k[i], c = k[i + 1], d = k[Math.min(k.length - 1, i + 2)]; for (let j = 0; j < n; j++) { const t = j / n, u = t * t, v = u * t; o.push([0, 1].map(z => .5 * (2 * b[z] + (c[z] - a[z]) * t + (2 * a[z] - 5 * b[z] + 4 * c[z] - d[z]) * u + (3 * b[z] - a[z] - 3 * c[z] + d[z]) * v))); } } o.push(k.at(-1)); return o;
}
export const arc = (x, y, r, a0, a1, n = 12, ry = r) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * r, y + Math.sin(a) * ry]; });
/** A body of changing thickness around a centre line. Returns { left, right, all } outlines. */
export function tube(mid, w) { const left = [], right = []; mid.forEach((p, i) => { const a = mid[Math.max(0, i - 1)], b = mid[Math.min(mid.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = w(i / (mid.length - 1)) / 2, nx = (b[1] - a[1]) / l * k, ny = (a[0] - b[0]) / l * k; left.push([p[0] + nx, p[1] + ny]); right.push([p[0] - nx, p[1] - ny]); }); return { left, right, all: [...left, ...right.slice().reverse()] }; }
export const poly = (P, pts, close = true) => { pts.forEach((p, i) => i ? P.lineTo(p[0], p[1]) : P.moveTo(p[0], p[1])); if (close) P.closePath(); return P; };

/** Drop points that change a line by less than tol. */
export function thin(p, tol) {
  const n = p.length; if (n < 3) return p; const keep = new Uint8Array(n), st = [[0, n - 1]], t2 = tol * tol; keep[0] = keep[n - 1] = 1;
  while (st.length) { const [a, b] = st.pop(); let best = t2, at = -1; const ax = p[a][0], ay = p[a][1], dx = p[b][0] - ax, dy = p[b][1] - ay, l = dx * dx + dy * dy; for (let i = a + 1; i < b; i++) { let x = p[i][0] - ax, y = p[i][1] - ay; if (l) { const t = Math.max(0, Math.min(1, (x * dx + y * dy) / l)); x -= t * dx; y -= t * dy; } const d = x * x + y * y; if (d > best) { best = d; at = i; } } if (at > 0) { keep[at] = 1; st.push([a, at], [at, b]); } }
  return p.filter((_, i) => keep[i]);
}
/** Round the corners, then split long pieces so the hand can shake them. */
export function soften(p, closed, step = 3) {
  { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], k = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 11); for (let j = 1; j < k; j++) o.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); o.push(b); } p = o; } // so that a corner loses only its tip
  for (let r = 0; r < 2; r++) { const o = []; if (!closed) o.push(p[0]); const n = p.length; for (let i = 0; i < n - 1; i++) { const a = p[i], b = p[i + 1]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.4) { o.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); continue; } o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } o.push(closed ? o[0] : p[n - 1]); p = o; }
  const o = [p[0]]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], k = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / step); for (let j = 1; j <= k; j++) o.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); } return o;
}
/** Points every step units along a line, with the length so far as the third number. */
export function even(p, step) {
  const o = [[p[0][0], p[0][1], 0]]; let run = 0, next = step; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); while (d && next <= run + d) { const t = (next - run) / d; o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, next]); next += step; } run += d; } if (run - o.at(-1)[2] > step * .2 || o.length < 2) o.push([...p.at(-1).slice(0, 2), run]); return o;
}
export const hit = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
/** Paths sorted into squares of the sheet, so a tile draws only what it can see. */
export class Bins {
  constructor(size = 170) { this.size = size; this.m = new Map(); }
  at(x, y, x1 = x, y1 = y, pad = 2) { const k = Math.floor(x / this.size) + ',' + Math.floor(y / this.size); let b = this.m.get(k); if (!b) this.m.set(k, b = { P: new Path2D(), x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }); b.x0 = Math.min(b.x0, x - pad, x1 - pad); b.y0 = Math.min(b.y0, y - pad, y1 - pad); b.x1 = Math.max(b.x1, x + pad, x1 + pad); b.y1 = Math.max(b.y1, y + pad, y1 + pad); return b.P; }
  line(pts, w, o) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } ink(this.at(x0, y0, x1, y1, w), pts, w, o); }
  /** A long line, cut into short overlapping pieces. */
  long(pts, w, o = {}) { const n = pts.length; for (let i = 0; i < n - 1; i += 40) { const s = Math.max(0, i - 1), part = pts.slice(s, Math.min(n, i + 42)); this.line(part, w, { ...o, a: i ? 1 : o.a ?? .4, b: i + 41 < n ? 1 : o.b ?? .4, weight: o.weight && ((j, x, y, nx, ny) => o.weight(j + s, x, y, nx, ny)) }); } }
  draw(c, box, color, alpha = 1) { c.fillStyle = color; c.globalAlpha = alpha; for (const b of this.m.values()) if (b.x0 < box.x + box.w && b.x1 > box.x && b.y0 < box.y + box.h && b.y1 > box.y) c.fill(b.P); c.globalAlpha = 1; }
}
