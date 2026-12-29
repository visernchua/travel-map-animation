/* Photos dealt beside a home like prints on a table, then gathered into the house when it is time to go. */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const TILT = [-2.6, 2.2, 1.7, -2.1], NUDGE = [[-.010, .006], [.012, -.008], [-.008, -.010], [.010, .010]];

/** Fit up to four pictures into a w × h area, as rows or as columns, whichever shows them largest. Returns [{ x, y, w, h }] with x, y the middles. */
export function arrange(ratios, w, h, gap) {
  const n = ratios.length; let best = null, most = -1;
  for (let cut = 0; cut < 1 << (n - 1); cut++) for (const rows of [true, false]) {
    const runs = [[0]]; for (let i = 1; i < n; i++) if (cut >> (i - 1) & 1) runs.push([i]); else runs.at(-1).push(i);
    const long = rows ? w : h, r = i => rows ? ratios[i] : 1 / ratios[i], thick = runs.map(q => (long - gap * (q.length - 1)) / q.reduce((s, i) => s + r(i), 0)), sum = thick.reduce((s, x) => s + x, 0) + gap * (runs.length - 1), wide = rows ? h : w, k = Math.min(1, wide / sum);
    let across = (wide - sum * k) / 2; const out = [], area = [];
    runs.forEach((q, j) => { const th = thick[j] * k; let along = (long - (q.reduce((s, i) => s + r(i) * th, 0) + gap * k * (q.length - 1))) / 2; for (const i of q) { const l = r(i) * th, a = along + l / 2, b = across + th / 2; out[i] = rows ? { x: a, y: b, w: l, h: th } : { x: b, y: a, w: th, h: l }; area.push(l * th); along += l + gap * k; } across += th + gap * k; });
    const score = area.reduce((s, x) => s + x, 0) + Math.min(...area) * n * .8; if (score > most) { most = score; best = out; }
  }
  return best;
}
// A finished print: picture, white edge and a soft shadow, kept at the size it is drawn so that every frame is quick.
const made = new WeakMap();
function printOf(bmp, w, h, edge) {
  const key = [w, h, edge].join(); let m = made.get(bmp); if (!m) made.set(bmp, m = new Map()); if (m.has(key)) return m.get(key); if (m.size > 5) m.delete(m.keys().next().value);
  const pad = Math.ceil(edge * 2.6), c = document.createElement('canvas'); c.width = w + 2 * pad; c.height = h + 2 * pad; const x = c.getContext('2d'); x.shadowColor = 'rgba(61,16,41,.42)'; x.shadowBlur = edge * 1.5; x.shadowOffsetY = edge * .6; x.fillStyle = '#fffdf8'; x.beginPath(); x.roundRect(pad, pad, w, h, edge * .22); x.fill(); x.shadowColor = 'transparent';
  x.imageSmoothingQuality = 'high'; x.drawImage(bmp, pad + edge, pad + edge, w - 2 * edge, h - 2 * edge); m.set(key, c); return c;
}
/** @param list [{ bmp }]  @param area { x, y, w, h }  @param stay { t0, t1 }  @param home [x, y] of the house on screen */
export function drawPrints(c, list, area, stay, t, home, u) {
  const n = list.length, first = stay.t0 + Math.min(.8, (stay.t1 - stay.t0) * .12), leave = stay.t1 - Math.min(1.15, (stay.t1 - stay.t0) * .2); if (!n || t < first || t > stay.t1 + .05) return;
  const step = Math.min(1.55, (leave - first) * .62 / n), edge = Math.round((n === 1 ? 17 : 14) * u), inset = 26 * u, cells = arrange(list.map(p => (p.bmp.width + 2 * edge) / (p.bmp.height + 2 * edge)), area.w - 2 * inset, area.h - 2 * inset, 2 * u);
  const order = list.map((_, i) => i);
  for (const i of order) {
    const enter = clamp((t - first - i * step) / Math.min(1.05, step * 1.6), 0, 1); if (enter <= 0) continue; const e = 1 - (1 - enter) ** 3.4, gone = smooth((t - leave - i * .07) / Math.max(.25, stay.t1 - leave - n * .07)); if (gone >= 1) continue;
    const q = cells[i], w = Math.round(q.w), h = Math.round(q.h), pic = printOf(list[i].bmp, w, h, edge), x = area.x + inset + q.x + NUDGE[i][0] * area.w, y = area.y + inset + q.y + NUDGE[i][1] * area.h, fromX = c.canvas.width + w * .75, fromY = y + (area.h * .5) * (1 - i * .2);
    const px = x + (fromX - x) * (1 - e), py = y + (fromY - y) * (1 - e) ** 1.4; c.save(); c.globalAlpha = 1 - smooth((gone - .72) / .28); c.translate(px + (home[0] - px) * gone, py + (home[1] - py) * gone); c.rotate((TILT[i] * (1 - gone) + (1 - e) * 16) * Math.PI / 180); const z = 1 - .95 * gone; c.scale(z, z); c.imageSmoothingQuality = 'high'; c.drawImage(pic, -pic.width / 2, -pic.height / 2); c.restore();
  }
}
/** The second at which every print of a stay lies on the table. */
export const allDealt = (stay, n) => { const len = stay.t1 - stay.t0, first = stay.t0 + Math.min(.8, len * .12), leave = stay.t1 - Math.min(1.15, len * .2); return n ? Math.min(leave - .05, first + (n - 1) * Math.min(1.55, (leave - first) * .62 / n) + 1.1) : stay.t0 + len * .55; };
