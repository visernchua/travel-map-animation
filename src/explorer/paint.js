/* Colour and paper. The washes are one soft picture of the whole sheet; the ink on top is drawn from shapes for each tile, at the size the camera needs, so it is always sharp. */
import { noise, rng } from './pen.js';
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const clouds = new Map();
/** Uneven patches as opacity, 0 to 1. */
function cloud(seed, scale = 5) { const k = seed + ',' + scale; if (!clouds.has(k)) { const n = 420, c = canvas(n, n), x = c.getContext('2d'), d = x.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = i / n * scale, b = j / n * scale, v = .5 + .5 * (.55 * noise(a, b, seed) + .28 * noise(a * 2.3, b * 2.3, seed + 1) + .16 * noise(a * 5.1, b * 5.1, seed + 2) + .1 * noise(a * 12, b * 12, seed + 3)); d.data[(j * n + i) * 4 + 3] = clamp(v, 0, 1) * 255; } x.putImageData(d, 0, 0); clouds.set(k, c); } return clouds.get(k); }
function tinted(seed, scale, color) { const s = cloud(seed, scale), c = canvas(s.width, s.height), x = c.getContext('2d'); x.drawImage(s, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); return c; }
let grainTile = null;
/** Fibres and specks around middle grey, for an overlay. */
function grain() { if (grainTile) return grainTile; const n = 512, c = canvas(n, n), x = c.getContext('2d'), d = x.createImageData(n, n), r = rng(77), v = new Float32Array(n * n); for (let i = 0; i < v.length; i++) v[i] = (r() - .5) * 74; for (let k = 0; k < 2600; k++) { let px = r() * n, py = r() * n, a = r() * 7, s = (r() - .5) * 60; for (let q = 0; q < 14 + r() * 22; q++) { v[((py | 0) + n) % n * n + ((px | 0) + n) % n] += s; px += Math.cos(a); py += Math.sin(a); a += (r() - .5) * .4; px = (px + n) % n; py = (py + n) % n; } } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const g = (v[j * n + i] * 2 + v[j * n + (i + 1) % n] + v[(j + 1) % n * n + i]) / 3; const o = (j * n + i) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = clamp(128 + g, 0, 255); d.data[o + 3] = 255; } x.putImageData(d, 0, 0); return grainTile = c; }

function washes(S, C) {
  const R = 1.5, { W, H, map } = S, out = canvas(W * R, H * R), c = out.getContext('2d'); c.scale(W * R / W, H * R / H); c.imageSmoothingQuality = 'high'; c.fillStyle = C.paper; c.fillRect(0, 0, W, H);
  // the sea: a watery wash, deeper where it pools along the shore
  const soft = canvas(W * .5, H * .5), s = soft.getContext('2d'); s.scale(.5, .5); s.lineJoin = 'round'; s.fillStyle = C.sea; s.fillRect(map.x, map.y, map.w, map.h); s.globalAlpha = .5; s.drawImage(tinted(11, 6, C.seaDeep), 0, 0, W, H); s.strokeStyle = C.seaDeep; for (const [w, a] of [[78, .09], [52, .12], [31, .16], [16, .22], [8, .26]]) { s.globalAlpha = a; s.lineWidth = w; s.stroke(S.land); }
  s.globalAlpha = 1; const lay = canvas(W * R, H * R), l = lay.getContext('2d'); l.scale(R, R); l.imageSmoothingQuality = 'high'; l.save(); l.beginPath(); l.rect(map.x, map.y, map.w, map.h); l.clip(); l.drawImage(soft, 0, 0, W, H); l.globalCompositeOperation = 'destination-out'; l.globalAlpha = .26; l.drawImage(cloud(23, 9), 0, 0, W, H); l.globalAlpha = 1; l.lineWidth = 1.2; l.fill(S.land); l.stroke(S.land); l.lineWidth = 8; l.stroke(S.seams); l.restore(); c.globalAlpha = C.wet; c.drawImage(lay, 0, 0, W, H); c.globalAlpha = 1;
  // the lands: a thin tint, stronger along each border, as if coloured by hand
  l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, lay.width, lay.height); l.scale(R, R); l.beginPath(); l.rect(map.x, map.y, map.w, map.h); l.clip(); l.lineJoin = 'round';
  for (const p of S.states) { l.save(); l.clip(p.P); l.strokeStyle = l.fillStyle = C.tints[p.tint]; l.globalAlpha = .27; l.fill(p.P); for (const [w, a] of [[30, .14], [17, .22], [8, .34]]) { l.globalAlpha = a; l.lineWidth = w; l.stroke(p.P); } l.restore(); }
  l.globalCompositeOperation = 'destination-out'; l.globalAlpha = .55; l.drawImage(cloud(37, 11), 0, 0, W, H); l.globalAlpha = 1; l.globalCompositeOperation = 'source-over'; c.globalAlpha = .82; c.drawImage(lay, 0, 0, W, H);
  // age: patches, spots, darkened edges and folds
  c.globalCompositeOperation = 'multiply'; c.globalAlpha = .24; c.drawImage(tinted(51, 4, C.stain), 0, 0, W, H); const r = rng(409); for (let i = 0; i < 7; i++) { const x = r() * W, y = r() * H, q = 60 + r() * 190, g = c.createRadialGradient(x, y, q * .2, x, y, q); g.addColorStop(0, C.stain + '00'); g.addColorStop(.82, C.stain + '30'); g.addColorStop(.93, C.stain + '48'); g.addColorStop(1, C.stain + '00'); c.globalAlpha = .12 + r() * .2; c.fillStyle = g; c.fillRect(x - q, y - q, 2 * q, 2 * q); }
  c.fillStyle = C.stain; for (let i = 0; i < W * H / 9000; i++) { const x = r() * W, y = r() * H, q = .5 + r() ** 4 * 3.6; c.globalAlpha = .1 + r() * .22; c.beginPath(); c.ellipse(x, y, q, q * (.7 + r() * .5), r() * 3, 0, 7); c.fill(); }
  c.strokeStyle = C.stain; c.lineJoin = 'round'; for (let i = 0; i < 26; i++) { const k = i / 25; c.globalAlpha = .018 + .05 * k * k + (i > 22 ? .12 : 0); c.lineWidth = 5 + 225 * (1 - k) ** 1.7; c.stroke(S.outline); }
  const fold = (x, y, w, h, g) => { for (const [mode, a0, a1, col] of [['multiply', .34, 0, C.stain], ['screen', 0, .2, C.sail]]) { const k = c.createLinearGradient(...g); k.addColorStop(0, col + '00'); if (a0) { k.addColorStop(.499, col); k.addColorStop(.5, col + '00'); } else { k.addColorStop(.499, col + '00'); k.addColorStop(.5, col); } k.addColorStop(1, col + '00'); c.globalCompositeOperation = mode; c.globalAlpha = a0 || a1; c.fillStyle = k; c.fillRect(x, y, w, h); } };
  for (const f of S.folds.x) fold(f * W - 46, 0, 92, H, [f * W - 46, 0, f * W + 46, 0]); for (const f of S.folds.y) fold(0, f * H - 46, W, 92, [0, f * H - 46, 0, f * H + 46]);
  c.globalCompositeOperation = 'multiply'; c.fillStyle = C.stain; const xs = [0, ...S.folds.x, 1], ys = [0, ...S.folds.y, 1]; for (let i = 1; i < xs.length; i++) for (let j = 1; j < ys.length; j++) if ((i + j) % 2) { c.globalAlpha = .07; c.fillRect(xs[i - 1] * W, ys[j - 1] * H, (xs[i] - xs[i - 1]) * W, (ys[j] - ys[j - 1]) * H); }
  c.globalCompositeOperation = 'screen'; c.globalAlpha = .1; c.drawImage(tinted(66, 7, C.sail), 0, 0, W, H); return out;
}

const T = 512, G = 2;
function tile(S, C, lv, i, j) {
  const q = 2 ** lv, cv = canvas(T + 2 * G, T + 2 * G), c = cv.getContext('2d', { alpha: false }), box = { x: (i * T - G) / q, y: (j * T - G) / q, w: (T + 2 * G) / q, h: (T + 2 * G) / q }, { W, H } = S; c.setTransform(q, 0, 0, q, G - i * T, G - j * T); const edge = box.x < 26 || box.y < 26 || box.x + box.w > W - 26 || box.y + box.h > H - 26;
  if (edge) { // the table, with the sheet's shadow on it
    c.fillStyle = C.table; c.fillRect(box.x, box.y, box.w, box.h); c.globalCompositeOperation = 'multiply'; c.strokeStyle = '#000'; for (let y = -120; y < H + 120; y += 7) if (y > box.y - 12 && y < box.y + box.h + 12) { c.globalAlpha = .1 + .1 * noise(y, 1, 5); c.lineWidth = 1.2 + 1.6 * noise(y, 2, 6); c.beginPath(); for (let x = box.x - 20 - (box.x - 20) % 20; x < box.x + box.w + 40; x += 20) c.lineTo(x, y + 7 * noise(x / 230, y / 60, 7)); c.stroke(); } c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; if (box.x > W + 60 || box.y > H + 60 || box.x + box.w < -60 || box.y + box.h < -60) return cv;
    c.save(); c.shadowColor = 'rgba(8,3,0,.75)'; c.shadowBlur = 22 * q; c.shadowOffsetX = 4 * q; c.shadowOffsetY = 8 * q; c.fillStyle = C.stain; c.fill(S.outline); c.restore(); c.save(); c.clip(S.outline);
  }
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(S.pig, 0, 0, W, H);
  c.globalCompositeOperation = 'overlay'; for (const [k, a] of [[1.7, .55], [.42, 1], [.13, .8]]) if (k * q > .35) { const p = c.createPattern(grain(), 'repeat'); p.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0])); c.fillStyle = p; c.globalAlpha = a * C.grainK; c.fillRect(box.x, box.y, box.w, box.h); } c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  for (const o of S.ops) if (o.box.x < box.x + box.w && o.box.x + o.box.w > box.x && o.box.y < box.y + box.h && o.box.y + o.box.h > box.y) o.f(c, C, box);
  if (edge) c.restore(); return cv;
}
/** Which tiles a view needs. s: pixels per unit. */
function span(S, x, y, s, W, H) { const lv = Math.ceil(Math.log2(s) - .03), q = 2 ** lv, f = s / q, ox = W / 2 - x * s, oy = H / 2 - y * s, i0 = Math.floor(-ox / f / T), j0 = Math.floor(-oy / f / T), i1 = Math.ceil((W - ox) / f / T), j1 = Math.ceil((H - oy) / f / T); return { lv, f, ox, oy, i0, j0, i1, j1 }; }
function get(S, C, lv, i, j) { const k = lv + ',' + i + ',' + j; let t = S.tiles.get(k); if (t) S.tiles.delete(k); else t = tile(S, C, lv, i, j); S.tiles.set(k, t); return t; }
/** Get the washes ready for a look. */
export function dye(S, key, C) { if (S.dyed !== key) { S.dyed = key; S.tiles.clear(); S.pig = washes(S, C); } }
/** Draw the finished map as seen from x, y (sheet units) at s pixels a unit. */
export function drawMap(c, S, C, x, y, s) {
  const W = c.canvas.width, H = c.canvas.height, v = span(S, x, y, s, W, H), size = (T + 2 * G) * v.f; c.imageSmoothingEnabled = true; for (let j = v.j0; j < v.j1; j++) for (let i = v.i0; i < v.i1; i++) c.drawImage(get(S, C, v.lv, i, j), v.ox + (i * T - G) * v.f, v.oy + (j * T - G) * v.f, size, size);
  const most = Math.max(200, (v.i1 - v.i0) * (v.j1 - v.j0) * 3); while (S.tiles.size > most) S.tiles.delete(S.tiles.keys().next().value);
}
/** Draw up to n missing tiles ahead of time. Returns how many were missing. */
export function ahead(S, C, x, y, s, W, H, n = 1) { const v = span(S, x, y, s, W, H); let miss = 0; for (let j = v.j0; j < v.j1; j++) for (let i = v.i0; i < v.i1; i++) if (!S.tiles.has(v.lv + ',' + i + ',' + j)) { if (miss++ < n) get(S, C, v.lv, i, j); } return miss; }
