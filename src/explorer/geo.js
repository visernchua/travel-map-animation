/* From the round world to a flat sheet: outlines, a projection chosen for the trip, and where things fit on the paper. */
import { countryCount, countryInfo, findPath, latLon, ll } from '../globe.js';
const rad = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/* ---------- outlines ---------- */
let known = null;
/** Every country as rings of [lon, lat], and the same outlines split into shores and borders so that a shared border is drawn once. */
export function world() {
  if (known) return known; const ids = new Map(), seg = new Map(), rings = [], near = [], coast = [], border = [], names = [];
  const key = p => { const k = Math.round((((p[0] % 360) + 540) % 360) * 1e4) * 2e6 + Math.round((p[1] + 90) * 1e4); let i = ids.get(k); if (i === undefined) ids.set(k, i = ids.size); return i; };
  const cut = p => Math.abs(Math.abs(((p[0] + 540) % 360) - 180) - 180) < .02;
  for (let i = 0; i < countryCount(); i++) { const c = countryInfo(i); names.push(c.name); near.push(new Set()); for (const poly of c.shape) rings.push({ i, group: poly.map(r => ({ r, k: r.map(key) })) }); }
  const pair = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a;
  for (const g of rings) for (const { k } of g.group) for (let j = 1; j < k.length; j++) { const q = pair(k[j - 1], k[j]), was = seg.get(q); if (was === undefined) seg.set(q, g.i); else if (was !== g.i) { near[g.i].add(was); near[was].add(g.i); seg.set(q, -1); } }
  const sent = new Set();
  for (const g of rings) for (const { r, k } of g.group) {
    let run = null, kind = ''; const flush = () => { if (run?.length > 1) (kind === 'coast' ? coast : border).push(run); run = null; };
    for (let j = 1; j < r.length; j++) {
      const q = pair(k[j - 1], k[j]), at180 = cut(r[j - 1]) && cut(r[j]), pole = r[j - 1][1] < -89 || r[j][1] < -89; let now = at180 || pole ? '' : seg.get(q) === -1 ? sent.has(q) ? '' : 'border' : 'coast'; if (now === 'border') sent.add(q);
      if (now !== kind || !run) { flush(); kind = now; run = now ? [r[j - 1]] : null; } if (run) run.push(r[j]);
    } flush();
  }
  const tint = []; names.forEach((_, i) => { const used = new Set([...near[i]].map(j => tint[j])); let k = i * 7 % 5; for (let n = 0; n < 5 && used.has(k); n++) k = (k + 1) % 5; tint[i] = k; });
  const span = l => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of l) { if (x < a) a = x; if (x > b) b = x; if (y < c) c = y; if (y > d) d = y; } return [a, b, c, d]; };
  // a coarse picture of land and sea, for choosing where things go before the sheet is drawn
  const G = document.createElement('canvas'); G.width = 1440; G.height = 720; const g = G.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.setTransform(4, 0, 0, -4, 720, 360);
  for (const o of rings) { g.beginPath(); for (const { r } of o.group) r.forEach((p, j) => j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.fill('evenodd'); }
  const bits = g.getImageData(0, 0, 1440, 720).data, isLand = (lon, lat) => { const x = Math.floor((((lon + 180) % 360 + 360) % 360) * 4), y = clamp(Math.floor((90 - lat) * 4), 0, 719); return bits[(y * 1440 + x) * 4 + 3] > 127; };
  return known = { polys: rings.map(o => ({ i: o.i, rings: o.group.map(q => q.r), span: span(o.group[0].r) })), coast: coast.map(l => ({ l, span: span(l) })), border: border.map(l => ({ l, span: span(l) })), names, tint, isLand };
}

/* ---------- projections ---------- */
const FAR = 128 * rad;
/** Equal-area view centred on the trip. Good up to about a quarter of the globe each way; north stays up at the centre. */
function centred(lat0, lon0) {
  const s0 = Math.sin(lat0 * rad), c0 = Math.cos(lat0 * rad), edge = Math.cos(FAR), R = 2 * Math.sin(FAR / 2);
  const f = (lon, lat) => { const a = lat * rad, d = (lon - lon0) * rad, s = Math.sin(a), c = Math.cos(a), e = s0 * s + c0 * c * Math.cos(d), x = c * Math.sin(d), y = c0 * s - s0 * c * Math.cos(d); if (e < edge) { const h = Math.hypot(x, y) || 1; return [x / h * R, -y / h * R, 1]; } const k = Math.sqrt(2 / (1 + e)); return [k * x, -k * y, 0]; };
  f.inv = (x, y) => { y = -y; const r = Math.hypot(x, y); if (r > R) return null; if (r < 1e-9) return [lon0, lat0]; const c = 2 * Math.asin(r / 2), s = Math.sin(c); return [lon0 + Math.atan2(x * s, r * c0 * Math.cos(c) - y * s0 * s) / rad, Math.asin(clamp(Math.cos(c) * s0 + y * s * c0 / r, -1, 1)) / rad]; };
  f.kind = 'centred'; f.lon0 = lon0; f.lat0 = lat0; f.R = R; return f;
}
/** Gall's stereographic cylinder (1855) for trips that go far round the world. The sheet may be wider than the world, so the line never has to break. */
function cylinder(lon0) {
  const kx = rad * Math.SQRT1_2, ky = 1 + Math.SQRT1_2, f = (lon, lat) => [(lon - lon0) * kx, -ky * Math.tan(lat * rad / 2), 0]; f.inv = (x, y) => [lon0 + x / kx, 2 * Math.atan(-y / ky) / rad];
  f.kind = 'cylinder'; f.lon0 = lon0; f.top = -ky * Math.tan(42.6 * rad); f.low = ky * Math.tan(39.5 * rad); return f;
}

/* ---------- the trip ---------- */
const eq = (a, b) => a.lat === b.lat && a.lon === b.lon;
/** Turn stops and modes into legs with their course over the ground, longitudes running on past 180° so nothing jumps. */
export function plan(stops, modes) {
  let lon = stops[0].lon; const at = [{ lon, lat: stops[0].lat }], legs = [];
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1], b = stops[i], mode = modes[i - 1] || 'plane', A = ll(a.lat, a.lon), B = ll(b.lat, b.lon), w = A.angleTo(B), near = (x, to) => x + 360 * Math.round((to - x) / 360), pair = legs.filter(l => eq(l.from, a) && eq(l.to, b) || eq(l.from, b) && eq(l.to, a)).length;
    let geo, km = w * 6371, wet = 0, inland = [0, 0];
    if (mode === 'plane') geo = [[lon, a.lat], [near(b.lon, lon), b.lat]];
    else { const p = findPath(mode, a, b); km = p.km; let at = lon; geo = p.pts.map(v => { const [y, x] = latLon({ x: v[0], y: v[1], z: v[2], length: () => Math.hypot(...v) }); at = near(x, at); return [at, y]; }); geo[0] = [lon, a.lat]; geo[geo.length - 1] = [near(b.lon, geo.at(-2)[0]), b.lat]; wet = 1 - p.dry.reduce((s, x) => s + x, 0) / p.dry.length; inland = p.inland; }
    lon = geo.at(-1)[0]; at.push({ lon, lat: b.lat }); legs.push({ from: a, to: b, mode, geo, km, wet, inland, pair, side: Math.sign(geo.at(-1)[0] - geo[0][0]) || 1 });
  } return { stops, at, legs, km: legs.reduce((s, l) => s + l.km, 0) };
}
/** The middle of the smallest circle round the trip, and its radius in radians. */
function middle(trip) {
  const p = trip.legs.flatMap(l => l.mode === 'plane' ? Array.from({ length: 9 }, (_, k) => { const a = ll(l.from.lat, l.from.lon), b = ll(l.to.lat, l.to.lon); return a.lerp(b, k / 8).normalize(); }) : l.geo.filter((_, k) => k % 6 === 0).map(q => ll(q[1], q[0]))).filter(v => v.lengthSq() > .5), c = p[0].clone();
  for (let k = 1; k < 260; k++) { let far = p[0], d = -1; for (const q of p) { const x = c.angleTo(q); if (x > d) { d = x; far = q; } } c.lerp(far, 1 / (k + 1)).normalize(); } const [lat, lon] = latLon(c); return { lat, lon, r: Math.max(...p.map(q => c.angleTo(q))) };
}
const box = p => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); } return { x: (a + b) / 2, y: (c + d) / 2, w: b - a, h: d - c }; };
/** Choose the projection for a map area w × h. */
export function choose(trip, w, h) {
  const m = trip.legs.length ? middle(trip) : { lat: trip.at[0].lat, lon: trip.at[0].lon, r: 0 }, f = centred(m.lat, m.lon), all = trip.legs.flatMap(l => l.geo), b = box(all.map(p => f(p[0], p[1]))), k = Math.min(.72 * w / b.w, .62 * h / b.h), corner = 2 * Math.asin(Math.min(1, Math.hypot(w / k / 2 + Math.abs(b.x), h / k / 2 + Math.abs(b.y)) / 2)) / rad;
  const lons = all.map(p => p[0]), lo = Math.min(...lons), hi = Math.max(...lons), high = Math.max(...all.map(p => Math.abs(p[1])));
  return m.r < 72 * rad && hi - lo < 300 && (corner < 100 || corner < 122 && high > 66) ? f : cylinder((lo + hi) / 2);
}
/** Place the projection on the sheet. area: the map's rectangle, part: how much of it the trip may fill, dx, dy: shift as a part of the spare room (-1 to 1). */
export function fit(trip, f, area, part = 1, dx = 0, dy = 0) {
  const all = trip.legs.flatMap(l => l.geo).map(p => f(p[0], p[1])), b = box(all), wide = f.kind === 'cylinder' && b.w > 3.2, most = Math.sqrt(area.w * area.h) / (640 / 6371), k = Math.min(most, part * (wide ? .84 : .74) * area.w / Math.max(b.w, 1e-6), part * .64 * area.h / Math.max(b.h, 1e-6));
  let cx = area.x + area.w / 2 + dx * (area.w - b.w * k) * .22, cy = area.y + area.h / 2 + dy * (area.h - b.h * k) * .22, map = { ...area };
  if (f.kind === 'cylinder') { // the world has a top and a bottom: keep them outside the frame, or give the map its own frame between two plain panels
    const top = f.top * k, low = f.low * k; let oy = cy - b.y * k; if (low - top >= area.h) oy = clamp(oy, area.y + area.h - low, area.y - top); else { const spare = area.h - (low - top); if (spare < 150) oy = area.y + area.h / 2 - (top + low) / 2; else { oy = spare < 520 ? area.y + area.h - low : area.y + area.h / 2 - (top + low) / 2; map = { x: area.x, y: oy + top, w: area.w, h: low - top }; } } cy = oy + b.y * k;
  }
  const ox = cx - b.x * k, oy = cy - b.y * k, to = (lon, lat) => { const p = f(lon, lat); return [ox + p[0] * k, oy + p[1] * k, p[2]]; }; to.inv = (x, y) => f.inv((x - ox) / k, (y - oy) / k); return { f, k, ox, oy, map, to, perKm: k / 6371 };
}
