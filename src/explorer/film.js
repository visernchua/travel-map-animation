/* The film: a camera over one old map while a red line grows from city to city. render(t, ctx) depends only on t and the settings; tiles are kept only to save time. */
import { clamp, mix, ramp, smooth } from '../globe.js';
import { CRAFT, draw } from './glyphs.js';
import { plan } from './geo.js';
import { LOOKS, face } from './looks.js';
import { ink, noise, rng } from './pen.js';
import { ahead, drawMap, dye } from './paint.js';
import { citySize, makeSheet } from './sheet.js';
export const film = { duration: 24, least: 8, timing: null, km: 0, natural: 24 };
let o = null, trip = null, sheets = new Map(), madeFor = '', beats = null;
const MILE = 1.609344, say = n => Math.round(n).toLocaleString('en-US');
export const far = (km, unit) => unit === 'miles' ? `${say(km / MILE)} miles` : `${say(km)} km`;

/* ---------- settings ---------- */
/** opts: { stops, modes, title, look, unit, showTitle, showDistance, showNames, drawings, wear, aspect } */
film.set = opts => {
  o = { ...opts, title: (opts.title || '').trim() }; const id = JSON.stringify([o.stops.map(s => [s.name, s.lat, s.lon]), o.modes, !!(o.showTitle && o.title), !!o.showDistance, !!o.drawings]);
  if (id !== madeFor) { madeFor = id; sheets = new Map(); trip = plan(o.stops, o.modes); film.km = trip.km; film.legs = trip.legs; const most = Math.max(...trip.legs.map(l => l.km), 1), open = o.showTitle && o.title ? 3.6 : 2.6; beats = { open, legs: trip.legs.map(l => 1.75 + 1.75 * Math.sqrt(l.km / most)), rest: .8, close: 5.6 }; const n = open + beats.legs.reduce((s, x) => s + x, 0) + beats.rest * (trip.legs.length - 1) + beats.close; film.natural = clamp(Math.round(n), 12, 60); beats.sum = n; film.least = Math.max(8, Math.ceil(n * .5)); }
};
film.forget = () => { sheets = new Map(); };
/** Lay the film out over T seconds. */
film.time = T => {
  film.duration = T; const k = T / beats.sum; let t = beats.open * k; const legs = trip.legs.map((l, i) => { const t0 = t, t1 = t + beats.legs[i] * k; t = t1 + beats.rest * k; return { t0, t1, mode: l.mode, side: l.side }; }), end = legs.at(-1).t1;
  film.timing = { T, legs, pings: [{ t: Math.max(0, legs[0].t0 - .55 * k), step: 0 }, ...legs.map((l, i) => ({ t: l.t1, step: (i + 1) % 10 }))] }; film.plan = { k, legs, end, back: end + .9 * k, wide: end + 3.3 * k };
};
const LOOK = () => LOOKS[o.look] || LOOKS.verdigris;
film.page = () => { const L = LOOK(); return { bg: L.stage, ink: L.stageInk }; };
/** The sheet for a frame shape: made once, then kept. */
film.sheet = (w, h) => {
  const a = [16 / 9, 1, 9 / 16].find(q => Math.abs(w / h / q - 1) < .03) || w / h, key = a.toFixed(3); // a preview rounded to whole pixels gets the same sheet as the export
  let S = sheets.get(key);
  if (!S) { const fr = a >= 1 ? { w: Math.round(1080 * a), h: 1080 } : { w: 1080, h: Math.round(1080 / a) }; S = makeSheet(trip, fr, { title: !!(o.showTitle && o.title), distance: !!o.showDistance, drawings: !!o.drawings }); S.legs.forEach(l => { l.turns = facing(l); l.box = bounds(l.pts); }); sheets.set(key, S); if (sheets.size > 3) sheets.delete(sheets.keys().next().value); }
  dye(S, o.look, LOOK()); return S;
};
const bounds = p => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); } return { x: (a + b) / 2, y: (c + d) / 2, w: b - a, h: d - c }; };
const point = (l, s) => { const k = clamp(s / 2.5, 0, l.pts.length - 1), i = Math.min(l.pts.length - 2, Math.floor(k)), a = l.pts[i], b = l.pts[i + 1], f = clamp((s - a[2]) / (b[2] - a[2] || 1), 0, 1); return [mix(a[0], b[0], f), mix(a[1], b[1], f)]; };
const heading = (l, s, r) => { const a = point(l, Math.max(0, s - r)), b = point(l, Math.min(l.len, s + r)), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
// Side views face left or right. They turn round only when the line really runs the other way.
function facing(l) { const h = heading(l, 0, 60), a = l.pts[0], b = l.pts.at(-1); let f = Math.abs(h[0]) > .35 ? Math.sign(h[0]) : Math.sign(b[0] - a[0]) || 1; const out = [[-1e9, f]]; for (let s = 0; s < l.len; s += 5) { const q = heading(l, s, 26); if (q[0] * f < -.42) { f = -f; out.push([s, f]); } } return out; }
const faces = (l, s, w) => { let v = l.turns[0][1]; for (const [at, f] of l.turns.slice(1)) v = mix(v, f, ramp(s, at - w, at + w)); return Math.abs(v) < .1 ? .1 * (Math.sign(v) || 1) : v; };

/* ---------- camera ---------- x, y: the middle of the view on the sheet; z: 1 shows the whole sheet */
function shotOf(S, i, p) {
  const l = S.legs[i], { w, h } = S.frame, fitZ = Math.min(.6 * w / (l.box.w + 110), .56 * h / (l.box.h + 110)), z = clamp(Math.max(Math.min(fitZ * 1.7, 3.3), fitZ), 2, 3.8), hug = mix(.92, .46, ramp(fitZ / z, .4, .85)), tip = point(l, l.len * p); // near a stop, make room for its name too
  const by = (at, k) => { const j = S.spots.findIndex(q => q.at.includes(at)), q = S.pick[j], n = Math.pow(z, -.36); tip[0] += (q.x + q.w / 2 - S.spots[j].x) * n * k; tip[1] += (q.y + q.h / 2 - S.spots[j].y) * n * k; }; if (o.showNames) { by(i, .8 * (1 - ramp(p, 0, .5))); by(i + 1, .8 * ramp(p, .5, 1)); }
  return { x: mix(l.box.x, tip[0], hug), y: mix(l.box.y, tip[1], hug), z };
}
const mixShot = (a, b, x) => ({ x: mix(a.x, b.x, x), y: mix(a.y, b.y, x), z: Math.exp(mix(Math.log(a.z), Math.log(b.z), x)) });
/** Keep a view on the paper. Two views that are on it can be blended freely: everything between them is on it too. */
const onPaper = (S, q) => { const keep = (v, half, size) => 2 * half >= size - 16 ? size / 2 : clamp(v, half + 8, size - half - 8); return { x: keep(q.x, S.frame.w / 2 / q.z, S.W), y: keep(q.y, S.frame.h / 2 / q.z, S.H), z: q.z }; };
const along = (l, t) => smooth((t - l.t0) / (l.t1 - l.t0));
function travel(S, t) { const L = film.plan.legs, n = L.length, at = (i, p) => onPaper(S, shotOf(S, i, p)); for (let i = 0; i < n; i++) { if (t <= L[i].t1 || i === n - 1) return at(i, along(L[i], t)); if (t < L[i + 1].t0) return mixShot(at(i, 1), at(i + 1, 0), ramp(t, L[i].t1, L[i + 1].t0)); } }
function camera(S, t) {
  const { k, legs, back, wide } = film.plan, { w, h } = S.frame, whole = { x: S.W / 2, y: S.H / 2, z: 1 + .018 * ramp(t, wide, film.duration + 1) }; let q = { x: 0, y: 0, z: 0 }, sum = 0;
  for (let i = 0; i < 17; i++) { const x = (i + 1) / 18 * 2 - 1, g = Math.cos(x * Math.PI / 2) ** 2, s = travel(S, clamp(t + x * .95 * k, legs[0].t0 - .01, legs.at(-1).t1)); q.x += s.x * g; q.y += s.y * g; q.z += Math.log(s.z) * g; sum += g; } q = { x: q.x / sum, y: q.y / sum, z: Math.exp(q.z / sum) };
  const now = Math.max(0, legs.findLastIndex(l => t >= l.t0)), tip = point(S.legs[now], S.legs[now].len * along(legs[now], t)), hold = (d, room) => { const s = room * .2; return Math.sign(d) * s * Math.log1p(Math.exp(clamp((Math.abs(d) - room) / s, -30, 30))); }; q = onPaper(S, { x: q.x + hold(tip[0] - q.x, .29 * w / q.z), y: q.y + hold(tip[1] - q.y, .27 * h / q.z), z: q.z });
  const lead = legs[0].t0, b = o.showTitle && o.title ? S.card?.box : null, z0 = b ? clamp(Math.min(.6 * w / b.w, .52 * h / b.h), 1.35, 2.3) : 1.5, first = S.legs[0].pts[0], start = b ? { x: b.x + b.w / 2, y: b.y + b.h / 2, z: z0 * (1 + .03 * t / lead) } : { x: mix(S.W / 2, first[0], .5), y: mix(S.H / 2, first[1], .5), z: z0 };
  return mixShot(mixShot(onPaper(S, start), q, ramp(t, lead * (b ? .3 : .1), lead)), whole, ramp(t, back, wide));
}
film.camera = (w, h, t) => { const S = film.sheet(w, h); return { S, ...camera(S, t) }; };

/* ---------- the red line ---------- */
function redLine(c, l, upTo, w, C, n) { // two passes: a dark edge where the ink pools, then the bright middle
  const pts = []; for (const p of l.pts) { if (p[2] > upTo) break; pts.push(p); } if (upTo < l.len) pts.push([...point(l, upTo), upTo]); if (pts.length < 2 || upTo <= 0) return; const live = upTo < l.len, swell = i => { const s = (pts[i][2] ?? 0), d = live ? upTo - s : 99; return (1 + .26 * noise(s / 58, n, 7) + .16 * noise(s / 11, n, 8) + .09 * noise(s / 3.7, n, 9)) * (d < w * 2 ? .55 + .45 * d / (w * 2) : 1); };
  const a = new Path2D(), b = new Path2D(); ink(a, pts, w, { a: .7, b: 1, rough: 0, weight: swell }); ink(b, pts, w * .62, { a: .6, b: 1, rough: .25, seed: n + 3, weight: i => swell(i) * (1 + .18 * noise((pts[i][2] ?? 0) / 24, n, 12)) });
  c.globalCompositeOperation = 'multiply'; c.globalAlpha = .4; c.fillStyle = C.route; c.save(); c.translate(w * .1, w * .16); c.fill(a); c.restore(); c.globalCompositeOperation = 'source-over'; c.globalAlpha = .9; c.fillStyle = C.routeEdge; c.fill(a); c.globalAlpha = 1; c.fillStyle = C.route; c.fill(b);
}
function blot(c, x, y, r, seed, C) { const g = rng(seed + 11), shape = k => { const p = new Path2D(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, q = r * k * (1 + .13 * noise(Math.cos(a) * 1.7 + seed * 5, Math.sin(a) * 1.7, 21) + .06 * noise(Math.cos(a) * 5 + seed, Math.sin(a) * 5, 22)); p.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } p.closePath(); return p; }; c.fillStyle = C.routeEdge; c.fill(shape(1)); for (let i = 0; i < 3; i++) { const a = g() * 7, d = r * (1.35 + g() * .8), q = r * (.08 + g() * .13); c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, q, 0, 7); c.fill(); } c.fillStyle = C.route; c.fill(shape(.8)); c.fillStyle = C.sail; c.beginPath(); c.arc(x, y, r * .3, 0, 7); c.fill(); }

/* ---------- the traveller ---------- */
function craft(c, l, s, grow, z, u, t, C) {
  if (grow <= 0) return; const px = u * (.84 + .16 * z) * grow, unit = u * z, v = CRAFT[l.mode], put = (g, at, lift, bob) => {
    const [x, y] = point(l, at), h = heading(l, at, 13), f = faces(l, at, 9), a = clamp(Math.atan2(h[1], Math.abs(h[0])), -.62, .62) * (l.mode === 'ship' ? .4 : .75), k = px * g.size; c.save(); c.translate(x * unit, y * unit); if (g.top) { c.rotate(Math.atan2(h[1], h[0]) + .05 * Math.sin(t * 1.6)); c.scale(k, k); } else { c.rotate(a * f + bob); c.scale(k * f, k); c.translate(0, 1.5); }
    c.save(); c.shadowColor = C.lamp + '99'; c.shadowBlur = lift * .75 * px; c.shadowOffsetX = lift * .7 * px; c.shadowOffsetY = lift * px; c.fillStyle = C.craft; c.fill(g.P); c.restore(); c.fillStyle = C.craftCut; c.fill(g.cut); if (g.prop) { c.fillStyle = C.craft; c.globalAlpha = .3 + .12 * Math.sin(t * 47); c.fill(g.prop); c.globalAlpha = 1; } c.restore();
  };
  if (l.mode === 'train') { const step = 70 * CRAFT.coach.size * px / unit; for (const i of [2, 1]) if (s - i * step > 0) put(CRAFT.coach, s - i * step, 5, 0); }
  if (l.mode === 'train' || l.mode === 'ship') { // smoke, left hanging where the traveller was
    const v0 = l.len * .1; for (let i = 0; i < 6; i++) { const age = (i + (t * 1.7) % 1) / 6, back = age * Math.max(v0, 46), f = faces(l, s, 9), [x, y] = point(l, Math.max(0, s - back)), top = (l.mode === 'ship' ? 47 : 44) * px, [hx] = [f * (l.mode === 'ship' ? 2 : 35) * px]; if (s < back) continue; const [x0, y0] = point(l, s), q = Math.min(1, age * 1.6); c.globalAlpha = .62 * (1 - age) * grow; c.fillStyle = C.sail; c.strokeStyle = C.ink; c.lineWidth = 1.1 * u; c.beginPath(); const X = mix(x0 * unit + hx, x * unit + hx * .4, q), Y = mix(y0, y, q) * unit - top - age * 34 * px, R = (4 + age * 15) * px; for (let j = 0; j < 7; j++) { const a = j / 7 * Math.PI * 2; c.moveTo(X + Math.cos(a) * R * .55 + R * .52, Y + Math.sin(a) * R * .5); c.arc(X + Math.cos(a) * R * .55, Y + Math.sin(a) * R * .5, R * .52, 0, 7); } c.fill(); } c.globalAlpha = 1;
  }
  put(v, s, l.mode === 'plane' ? 17 : 6, l.mode === 'ship' ? .045 * Math.sin(t * 2.1) : l.mode === 'plane' ? 0 : .008 * Math.sin(t * 19));
}

/* ---------- lettering ---------- */
function cityName(c, S, s, q, k, z, u, C) {
  if (k <= 0) return; const shrink = Math.pow(z, -.36), n = u * z, x = (s.x + (q.x + 2 - s.x) * shrink) * n, px = q.px * shrink * n, base = (s.y + (q.y + q.h * .5 - s.y) * shrink) * n + px * .3, w = (q.w - 4) * shrink * n, wet = q.wet ??= S.wetAt(q); c.font = face('city', s.name, px); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  if (q.lead) { c.strokeStyle = C.ink; c.lineWidth = 1.5 * u; c.globalAlpha = Math.min(1, k * 2); c.beginPath(); c.moveTo((s.x + (q.lead[0] - s.x) * shrink) * n, (s.y + (q.lead[1] - s.y) * shrink) * n); c.lineTo((s.x + (q.lead[2] - s.x) * shrink) * n, (s.y + (q.lead[3] - s.y) * shrink) * n); c.stroke(); c.globalAlpha = 1; }
  c.save(); if (k < 1) { const e = x - px * .4 + (w + px * .9) * k; c.beginPath(); c.moveTo(x - px, base - px * 1.3); c.lineTo(e + px * .3, base - px * 1.3); c.lineTo(e - px * .12, base + px * .6); c.lineTo(x - px, base + px * .6); c.clip(); } c.lineJoin = 'round'; c.strokeStyle = wet ? C.seaHalo : C.halo; c.globalAlpha = .34; c.lineWidth = px * .36; c.strokeText(s.name, x, base); c.globalAlpha = .85; c.lineWidth = px * .2; c.strokeText(s.name, x, base); c.globalAlpha = 1; c.fillStyle = wet ? C.cityWet || C.ink : C.ink; c.fillText(s.name, x, base); c.restore();
}
const nice = [1, 2, 5, 10, 20, 50, 100, 200, 300, 500, 1000, 2000, 3000, 5000];
function titleCard(c, S, t, n, C) { // the cartouche: title, scale and distance
  const { card, plaque: p } = S, w = card.w, h = card.h, hasT = o.showTitle && o.title, hasD = o.showDistance; c.save(); c.scale(n, n); c.translate(card.x, card.y); c.scale(card.s, card.s); draw(c, p.back, C); draw(c, p.front, C); c.fillStyle = C.ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const room = w - 64;
  if (hasT) { const T = o.title, size = (s, px, low) => { c.font = face('title', s, px); while (c.measureText(s).width > room && px > low) { px *= .96; c.font = face('title', s, px); } return px; }; let ls = [T], px = size(T, 56, 12); if (px < 40 && T.includes(' ')) { const v = T.split(/\s+/); let best = 1e9; for (let i = 1; i < v.length; i++) { const a = v.slice(0, i).join(' '), b = v.slice(i).join(' '), m = Math.max(c.measureText(a).width, c.measureText(b).width); if (m < best) { best = m; ls = [a, b]; } } px = Math.min(...ls.map(l => size(l, 46, 10))); } const mid = hasD ? (S.kind === 'centred' ? 63 : 76) : 63; ls.forEach((l, i) => { c.font = face('title', l, px); c.fillText(l, w / 2, mid + px * .33 + (i - (ls.length - 1) / 2) * px * 1.12); }); }
  if (hasD) { const y = hasT ? 126 : 34, per = S.perKm / card.s * (o.unit === 'miles' ? MILE : 1), step = nice.findLast(q => q * per * 4 < 236) || 1; if (S.kind === 'centred' && step * per * 4 > 50) { const q = step * per, x0 = w / 2 - q * 2; c.lineWidth = 1; c.strokeStyle = C.ink; for (let i = 0; i < 4; i++) { if (i % 2 === 0) c.fillRect(x0 + i * q, y, q, 5); c.strokeRect(x0 + i * q, y, q, 5); } const s = say(step * 4) + (o.unit === 'miles' ? ' miles' : ' km'); c.font = face('note', s, 15); c.textAlign = 'right'; c.fillText('0', x0 - 6, y + 7); c.textAlign = 'left'; c.fillText(s, x0 + 4 * q + 6, y + 7); c.textAlign = 'center'; }
    const k = ramp(t, film.plan.back + .4 * film.plan.k, film.plan.wide), done = far(film.km * k, o.unit), full = far(film.km, o.unit); if (k < .3) { c.globalAlpha = 1 - ramp(k, 0, .3); flourish(c, w / 2, y + 32, C); c.globalAlpha = 1; } if (k > 0) { c.globalAlpha = ramp(t, film.plan.back + .3 * film.plan.k, film.plan.back + .9 * film.plan.k); c.fillStyle = C.red === C.ink ? C.ink : C.route; let px = 35; c.font = face('note', full, px); const wide = c.measureText(full).width; c.textAlign = 'left'; c.fillText(done, w / 2 + wide / 2 - c.measureText(done).width, y + 45); c.globalAlpha = 1; } }
  else flourish(c, w / 2, h - 27, C); c.restore();
}
function flourish(c, x, y, C) { c.strokeStyle = C.ink; c.fillStyle = C.ink; c.lineWidth = 1.4; for (const s of [1, -1]) { c.beginPath(); c.moveTo(x + s * 9, y); c.bezierCurveTo(x + s * 34, y - 9, x + s * 52, y + 9, x + s * 84, y); c.stroke(); } c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 5, y); c.lineTo(x, y + 5); c.lineTo(x - 5, y); c.fill(); }

/* ---------- light and film ---------- */
function lamp(c, W, H, C) { const g = c.createRadialGradient(W * .47, H * .43, Math.min(W, H) * .35, W * .5, H * .5, Math.hypot(W, H) * .56); g.addColorStop(0, C.lamp + '00'); g.addColorStop(.6, C.lamp + '12'); g.addColorStop(1, C.lamp + '66'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
function worn(c, W, H, u, t) { // a new mark every twelfth of a second, the same ones each time the film is drawn
  const f = Math.floor(t * 12 + 1e-6), r = rng(f * 7919 + 3), fl = noise(t * 7.3, 2, 30) * .6 + noise(t * 2.1, 5, 31) * .4; c.fillStyle = fl > 0 ? `rgba(255,236,200,${(.05 * fl).toFixed(4)})` : `rgba(30,12,0,${(-.075 * fl).toFixed(4)})`; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 5; i++) { const x = r() * W, y = r() * H, q = (.8 + r() ** 3 * 3.4) * u, lite = r() > .45; if (r() < .35) continue; c.fillStyle = lite ? 'rgba(255,244,220,.55)' : 'rgba(25,10,4,.5)'; c.beginPath(); c.ellipse(x, y, q, q * (.4 + r() * .6), r() * 3, 0, 7); c.fill(); } if (r() < .3) { c.strokeStyle = 'rgba(25,10,4,.42)'; c.lineWidth = 1.3 * u; const x = r() * W, y = r() * H; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + (r() - .5) * 60 * u, y + (r() - .5) * 60 * u, x + (r() - .5) * 60 * u, y + (r() - .5) * 60 * u, x + (r() - .5) * 50 * u, y + (r() - .5) * 50 * u); c.stroke(); }
  for (let i = 0; i < 3; i++) { const span = Math.floor(t / 1.3 + i * .37), g = rng(span * 131 + i * 17 + 5); if (g() < .5) continue; const x = g() * W + noise(t * 9, i, 33) * 2.4 * u, y = g() * H * .7, h = H * (.12 + g() * .3), k = c.createLinearGradient(0, y, 0, y + h), a = .1 + .1 * r(); k.addColorStop(0, 'rgba(255,240,210,0)'); k.addColorStop(.5, `rgba(255,240,210,${a})`); k.addColorStop(1, 'rgba(255,240,210,0)'); c.fillStyle = k; c.fillRect(x, y, (.8 + g()) * u, h); }
}

/* ---------- one frame ---------- */
film.render = (t, c) => {
  const W = c.canvas.width, H = c.canvas.height; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; if (!o || !trip) return; const S = film.sheet(W, H), C = LOOK(), u = Math.min(W, H) / 1080, q = camera(S, t), z = q.z, n = u * z, P = film.plan, now = P.legs.findLastIndex(l => t >= l.t0 - .3 * P.k);
  drawMap(c, S, C, q.x, q.y, n); const ox = W / 2 - q.x * n, oy = H / 2 - q.y * n; c.translate(ox, oy); const seen = b => b.x * n + ox < W && (b.x + b.w) * n + ox > 0 && b.y * n + oy < H && (b.y + b.h) * n + oy > 0; if (S.card && seen(S.card.box)) titleCard(c, S, t, n, C);
  const w = 6.4 * Math.pow(z, -.36); c.save(); c.scale(n, n); S.legs.forEach((l, i) => { if (t > P.legs[i].t0) redLine(c, l, t >= P.legs[i].t1 ? l.len : l.len * along(P.legs[i], t), w, C, i); });
  const when = s => Math.min(...s.at.map(i => i ? P.legs[i - 1].t1 : P.legs[0].t0 - .75 * P.k)); S.spots.forEach((s, i) => { const k = ramp(t, when(s) - .05, when(s) + .5 * P.k); if (k > 0) blot(c, s.x, s.y, 9.4 * Math.pow(z, -.42) * (.35 + .65 * k), i, C); }); c.restore();
  if (o.showNames) S.spots.forEach((s, i) => cityName(c, S, s, S.pick[i], ramp(t, when(s) - .3 * P.k, when(s) + .55 * P.k), z, u, C));
  if (now >= 0) { const l = P.legs[now], grow = ramp(t, l.t0 - .3 * P.k, l.t0 + .05 * P.k) * (1 - ramp(t, l.t1 + .1 * P.k, l.t1 + .4 * P.k)); craft(c, S.legs[now], S.legs[now].len * along(l, t), grow, z, u, t, C); }
  c.setTransform(1, 0, 0, 1, 0, 0); lamp(c, W, H, C); if (o.wear) worn(c, W, H, u, t); c.globalAlpha = 1;
};
/** Draw tiles the film will need soon, a little at a time, starting from second `from`. Returns false when there is nothing left to do. */
film.ahead = (W, H, from, ms = 7) => {
  const end = performance.now() + ms, S = film.sheet(W, H), C = LOOK(), u = Math.min(W, H) / 1080, key = [W, o.look, film.duration].join(); if (S.warm?.key !== key || from < S.warm.from) S.warm = { key, from, t: from }; const g = S.warm;
  while (performance.now() < end) { if (g.t > film.duration || S.tiles.size > 190) return false; const q = camera(S, g.t); if (ahead(S, C, q.x, q.y, u * q.z, W, H, 1) <= 1) g.t += .2; } return true;
};
