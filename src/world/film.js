/* Fill the world. The frame is two flat fields: a pale, empty world, and a blue panel that counts. Colour arrives only with the flags.
   The first countries are flown to one by one, each hop a little quicker than the last. When the list is too long for that, the globe turns once and the rest light up
   from one side to the other. Then it turns once more past everything that was filled in. */
import * as K from '../globe.js';
import { box, flag, font, short, wrap } from '../draw.js';
import { CONTINENTS, WORLD, inContinent } from './countries.js';
import { arrange, begin, land } from './shapes.js';
const { G, clamp, ll, latLon, mix, pop, ramp, slerp, smooth, rad } = K, minTan = Math.tan(16 * rad);

export const LOOK = { ...K.LOOKS.plaster, bg: '#d3e6f0', glow: '#f5fafc', sea: '#bddbe9', grid: '#a3c6d8', land: ['#e9edec', '#e4e9e9', '#edf0ef', '#e1e7e7', '#e7ebea'], side: '#8fabb9', border: '#9db3bd', route: '#f2502b', dash: '#f2502b', halo: '#ffffff', plane: '#ffffff', ink: '#12284a', paper: '#ffffff' };
const C = { panel: '#1a5ccb', slot: '#164dad', rail: '#114096', text: '#ffffff', soft: '#d3e2fa', accent: '#ffcf33', ink: '#12284a' };
const HOPS = 12, ALL = 27; // a list of up to ALL places is flown from start to end; a longer one flies the first HOPS

export const film = { duration: 30, least: 10, timing: null, flown: 0, waved: 0, count: 0, others: 0, plan: null };
let o = null, group, fleet = null, legs = [], stops = [], P = null, turn = null;

/* ---------- when things happen ---------- */
const gap0 = i => Math.max(1.3, 2.7 * Math.pow(.9, i)), stretch = w => .82 + .36 * Math.min(1, w / 1.5);
const waveFor = n => clamp(4 + (n - HOPS - 1) * .075, 4.5, 15.5);
/** Seconds that suit a list: slower for the first few, quicker as it grows, and never more than a minute. angles: how far apart the stops are. */
export function goodLength(n, angles) {
  if (!n) return 10; if (n === 1) return 12; const hops = (n > ALL ? angles.slice(0, HOPS) : angles).reduce((s, w, i) => s + gap0(i) * stretch(w), 0);
  return Math.round(clamp(2.3 + hops + 1 + (n > ALL ? waveFor(n) : 0) + 8.6, 14, 60));
}
function schedule(n, angles, T) {
  const intro = clamp(T * (n < 4 ? .11 : .075), 1, 2.3), close = n < 2 ? T * .62 : clamp(T * .27, 4.4, 9), mid = T - intro - close; if (!n) return { lands: [], leaves: [], flown: 0, spin: 0, wave: 0, close: T - close };
  let flown = n - 1, wave = 0; if (n > 1 && (mid - .8 < (n - 1) * .95 || n > ALL && mid < (n - 1) * 1.5) || n > 46) { const w = waveFor(n), f = 2.3 * HOPS * .8; wave = clamp(mid * w / (w + f), Math.min(mid, 4.6), 26); flown = Math.min(n - 1, clamp(Math.floor((mid - wave) / 1.35), 0, HOPS)); if (!flown) wave = mid; }
  const rest = n - 1 > flown, tail = flown ? .8 : rest ? .5 : 1, raw = angles.slice(0, flown).map((w, i) => gap0(i) * stretch(w)), sum = raw.reduce((a, b) => a + b, 0) || 1, k = (mid - wave - (flown ? tail : 0)) / sum, lands = [intro]; for (const g of raw) lands.push(lands.at(-1) + g * k);
  const leaves = raw.map((g, i) => { const d = lands[i + 1] - lands[i]; return lands[i + 1] - Math.min(4.2, d * .59); }), spin = rest ? lands.at(-1) + tail : T - close; return { intro, lands, leaves, flown, spin: Math.min(spin, T - close), wave: rest ? T - close - Math.min(spin, T - close) : 0, close: T - close };
}
/** How far the globe has turned, in degrees, during the wave and the last shot: up to speed, on without a jolt, and slower at the end. */
function spinTable(S, T, last) {
  const N = 600, dt = (T - S.spin) / N, a = t => S.wave ? 1 - ramp(t, S.close - .7, S.close + .7) : 0, env = t => ramp(t, S.spin, S.spin + 1.4) * (1 - .9 * ramp(t, T - 2.2, T)); let m = [[0, 0], [0, 0]];
  for (let i = 0; i < N; i++) { const t = S.spin + (i + .5) * dt, r = S.wave && t < S.close ? 0 : 1; m[r][0] += env(t) * a(t) * dt; m[r][1] += env(t) * (1 - a(t)) * dt; }
  let v1 = 0, v2 = last / m[1][1]; if (S.wave) { const D = m[0][0] * m[1][1] - m[0][1] * m[1][0]; v1 = (360 * m[1][1] - m[0][1] * last) / D; v2 = (m[0][0] * last - m[1][0] * 360) / D; }
  const x = new Float32Array(N + 1); for (let i = 0; i < N; i++) { const t = S.spin + (i + .5) * dt; x[i + 1] = x[i] + env(t) * (v1 * a(t) + v2 * (1 - a(t))) * dt; }
  return { at: t => { const q = clamp((t - S.spin) / dt, 0, N), i = Math.min(N - 1, q | 0); return mix(x[i], x[i + 1], q - i); }, when: deg => { let i = 0; while (i < N && x[i] < deg) i++; return S.spin + i * dt; } };
}

/* ---------- setting up ---------- */
/** opts: { list: [flag codes in order, home first], home, title, show: { title, counter, tally, names, continents, plane, clouds }, length, auto } */
film.set = opts => {
  o = opts; begin(); if (G.look !== LOOK) K.paint(LOOK); for (const s of stops) s.land.hide(); group = K.newGroup(group); fleet ??= K.newFleet({ accent: LOOK.route, body: '#ffffff' }); fleet.hide();
  arrange(o.list.map(land)); stops = o.list.map(iso => { const l = land(iso), [lat, lon] = latLon(l.p); return { iso, o: l.o, place: { lat, lon }, land: l, p: l.p, c: l.c, lon: latLon(l.c)[1] }; }); const n = stops.length, angles = stops.slice(1).map((s, i) => stops[i].p.angleTo(s.p));
  film.count = stops.filter(s => s.o.counted).length; film.others = n - film.count; const T = film.duration = o.length = o.auto ? goodLength(n, angles) : Math.max(film.least, o.length); P = schedule(n, angles, T); film.flown = P.flown; film.waved = n ? n - 1 - P.flown : 0; film.plan = P;
  // End on the side with the most filled land: the last turn is a full one, or a little less or more.
  const from = n ? stops[P.flown].lon : 20, back = x => stops.reduce((s, q) => s + Math.max(0, Math.cos((q.lon - from - x) * rad) - .2) * (.4 + Math.min(1, q.land.hx * 3)), 0); let end = 360, high = back(360) * 1.05; for (let x = 330; x <= 430; x += 5) if (back(x) > high) { high = back(x); end = x; }
  if (P.wave && T - P.close < 7) end = (T - P.close) * 44; // a short film: every country has just passed by while lighting up, so the last turn need not be a full one
  turn = spinTable(P, T, end); P.from = from; const south = stops.length ? stops.reduce((s, q) => s + latLon(q.c)[0], 0) / n : 12; P.lat = clamp(south * .7, -8, 22);
  // The rest of a long list lights up as it comes round, a little ahead of the middle.
  const edge = 26; stops.forEach((s, i) => { if (i <= P.flown) { s.t = P.lands[i]; return; } s.t = Math.min(P.close - .1, turn.when((((s.lon - from - edge) % 360) + 360) % 360)); });
  stops.forEach((s, i) => { const next = i < P.flown ? P.lands[i + 1] - s.t : 1.6; s.long = i > P.flown ? .5 : clamp(next * .5, .4, 1.15); s.order = i; });
  const inTime = [...stops].sort((a, b) => a.t - b.t || a.order - b.order); inTime.forEach((s, i) => { s.rank = i; }); film.inTime = inTime;
  legs = o.show.plane && P.flown ? K.makeLegs(stops.slice(0, P.flown).map((s, i) => ({ from: s.place, to: stops[i + 1].place, mode: 'plane' })), group, { edge: '#ffffff' }) : []; legs.forEach((l, i) => { l.t0 = P.leaves[i]; l.t1 = P.lands[i + 1]; });
  const keep = stops.flatMap(s => { const x = K.north(s.c), e = x.clone().cross(s.c), r = [s.c, s.p]; if (n < 60) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [.6, .6], [-.6, .6], [.6, -.6], [-.6, -.6]]) r.push(s.c.clone().addScaledVector(e, a * s.land.hx * .9).addScaledVector(x, b * s.land.hy * .9).normalize()); return r; });
  const key = o.list.join(); if (key !== film.cloudKey) { film.cloudKey = key; for (let i = 0; i < 26; i++) keep.push(ll(Math.asin(1 - 2 * (i + .5) / 26) / rad, i * 137.5)); K.puffs(keep, .026); } // a few points all over, so clouds don't crowd around a short list
  const pings = []; let was = -1; inTime.forEach((s, i) => { const wave = i > P.flown; if (wave && s.t - was < .13) return; was = s.t; pings.push({ t: s.t, step: n > 1 ? wave ? 5 + pings.length % 10 : Math.round(i / Math.max(8, Math.min(n - 1, HOPS + 2)) * 14) % 15 : 4, vol: wave ? .13 : .26 }); });
  film.timing = { T, legs: legs.map(l => ({ t0: l.t0, t1: l.t1, mode: 'plane', side: l.side })), pings: pings.filter(p => p.t < T - .2) };
  return film;
};

/* ---------- where things stand in the frame ---------- */
const CAP = .7; // cap height of the typeface, as a part of its size
const probe = document.createElement('canvas').getContext('2d');
/** Break a title into lines, smaller only when it has to be. */
const fitTitle = (s, w, px, most, low) => { let lines; for (; ;) { font(probe, px, 700); lines = wrap(probe, s, w); if (lines.length <= most && lines.every(l => probe.measureText(l).width <= w) || px <= low) return { px, lines: lines.slice(0, most) }; px *= .95; } };
function layout(W, H) {
  const u = Math.min(W, H) / 1080, s = o.show, title = s.title && o.title ? o.title : '', count = s.counter, any = title || count || s.tally, need = any || s.continents, side = W / H > 1.2, small = !side && H / W < 1.25, L = { u, W, H, side, small, title, count, rest: s.tally || s.continents, need, late: !any && s.continents }, m = (small ? 44 : 56) * u;
  if (!need) return { ...L, px: 0, py: 0 };
  if (side) {
    const w = 620 * u; Object.assign(L, { px: w, py: 0, x: m, w: w - 2 * m }); let y = 60 * u; if (title) { L.words = { y, ...fitTitle(title, L.w, (count || L.rest ? 78 : 118) * u, count || L.rest ? 3 : 5, 30 * u) }; y += (L.words.lines.length - 1) * L.words.px * 1.02 + L.words.px * CAP + 58 * u; } else y += 20 * u;
    if (count) { L.num = { x: m, px: 390 * u, y: y + 274 * u }; L.of = { x: m, y: L.num.y + 78 * u, px: 64 * u }; L.notes = { x: m, y: L.of.y + 58 * u, px: 40 * u, step: 50 * u }; y = L.notes.y + (film.others ? 84 : 34) * u; }
    if (L.rest) L.block = { x: m, y, w: w - 2 * m, h: H - m - y };
  } else {
    let y = (small ? 40 : 60) * u; Object.assign(L, { x: m, w: W - 2 * m }); if (title) { L.words = { y, ...fitTitle(title, L.w, (small ? 60 : 78) * u, 2, 26 * u) }; y += (L.words.lines.length - 1) * L.words.px * 1.02 + L.words.px * CAP + (small ? 40 : 60) * u; } const top = y, half = count && L.rest ? (small ? 400 : 500) * u : W - 2 * m;
    if (count) { const n = (small ? 225 : 370) * u; L.num = { x: m, px: n, y: y + n * .71 }; L.of = { x: m, y: L.num.y + (small ? 56 : 76) * u, px: (small ? 48 : 64) * u }; L.notes = { x: m, y: L.of.y + (small ? 40 : 54) * u, px: (small ? 32 : 40) * u, step: (small ? 38 : 48) * u }; y = L.notes.y + (film.others ? L.notes.step : 0); }
    const x = count ? m + half + 40 * u : m, h = count ? Math.max(0, y - top) : (small ? 250 : 330) * u; if (L.rest) { L.block = { x, y: top, w: W - m - x, h }; y = Math.max(y, top + h); } L.px = 0; L.py = y + (small ? 28 : 40) * u - (title && !count && !L.rest ? 30 * u : 0);
  } return L;
}

/* ---------- camera ---------- */
const dist = (a, k) => Math.sin(Math.min(a, 1.35)) / (k * minTan) - (1 - Math.cos(Math.min(a, 1.35)));
/** Camera distance at which the whole globe has radius r, as a part of half the frame's shorter side. */
const whole = r => 1 / Math.sin(Math.atan(r * minTan)) - 1;
let view = null, viewKey = '';
function cameraFor(W, H) {
  const key = W + 'x' + H; if (viewKey === key && view?.P === P) return view; viewKey = key; const L = layout(W, H), m = Math.min(W, H), rw = W - L.px, rh = H - L.py, far = whole(Math.min(rw, rh) / m * .87), fits = stops.slice(0, P.flown + 1).map(s => clamp(Math.max(dist(s.land.hy, .56 * rh / m), dist(s.land.hx, .7 * rw / m)), .27, far * .8));
  const peak = legs2().map((w, i) => Math.min(far, Math.max(fits[i], fits[i + 1], dist(Math.min(1.3, w / 2 + .04), .74 * Math.min(rw, rh) / m)))), d = fits.map((x, i) => { const g = Math.min(i ? P.lands[i] - P.lands[i - 1] : 9, i < P.flown ? P.lands[i + 1] - P.lands[i] : 9), p = Math.max(peak[i - 1] || 0, peak[i] || 0); return Math.min(far * .86, Math.max(x, p / Math.exp(.78 * g))); });
  return view = { P, L, far, d, peak };
}
const legs2 = () => stops.slice(1, P.flown + 1).map((s, i) => stops[i].c.angleTo(s.c));
const where = t => { let i = 0; while (i < P.flown && t >= P.lands[i + 1]) i++; const p = i < P.flown ? clamp((t - P.leaves[i]) / (P.lands[i + 1] - P.leaves[i]), 0, 1) : 0; return { i, p }; };
function hop(t, v) {
  const { i, p } = where(t), a = stops[i], end = i < P.flown ? P.leaves[i] : P.spin, near = v.d[i] * (1 - .05 * ramp(t, a.t, Math.max(end, a.t + .5))); if (!p) return { f: a.c, d: near };
  const s = smooth(p), low = mix(Math.log(near), Math.log(v.d[i + 1]), s), lift = Math.max(0, Math.log(v.peak[i] * 1.02) - (Math.log(near) + Math.log(v.d[i + 1])) / 2); return { f: slerp(a.c, stops[i + 1].c, s), d: Math.exp(low + lift * Math.sin(Math.PI * p) ** 2) };
}
function pose(t, v) {
  const T = film.duration, spin = x => ({ f: ll(P.lat, P.from + turn.at(x)), d: v.far, tilt: .1 }); if (!stops.length) return { f: ll(12, 20 + t * 9), d: v.far, tilt: .1 };
  let q; const a = stops[0], open = { f: ll(clamp(latLon(a.c)[0] * .5, -10, 25), a.lon - 46 + 9 * t), d: v.far, tilt: .1 };
  if (t < P.intro + .8) { const h = K.glide(x => hop(x, v), t, .28, 9); h.tilt = lean(h.d); q = K.blendPose(open, h, ramp(t, P.intro * .22, P.intro + .1)); }
  else if (t < P.spin + 2) { q = K.glide(x => hop(x, v), t, .28, 9); q.tilt = lean(q.d); }
  if (t > P.spin) { const e = spin(t); q = q ? K.blendPose(q, e, ramp(t, P.spin, P.spin + 1.7)) : e; } return q;
}
const lean = d => mix(.42, .1, ramp(d, .5, 3));

/* ---------- lettering ---------- */
/** A mechanical counter: each digit rolls up to the next. v may lie between two numbers while it rolls. */
function rolling(c, v, x, y, px) {
  font(c, px, 800); const whole = Math.floor(v + 1e-6), part = clamp(v - whole, 0, 1), line = px * .84, wide = d => c.measureText(d).width; let X = x; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.save(); c.beginPath(); c.rect(x - px * .2, y - px * (CAP + .035), px * 4, px * (CAP + .07)); c.clip();
  for (let k = String(whole + 1).length - 1; k >= 0; k--) { const ten = 10 ** k, there = whole >= ten || !k, now = String(Math.floor(whole / ten) % 10), next = String((+now + 1) % 10), q = part > 0 && (whole + 1) % ten === 0 ? smooth(part) : 0; if (there) c.fillText(now, X, y - q * line); if (q) c.fillText(next, X, y + (1 - q) * line); X += mix(there ? wide(now) : 0, wide(next), q); }
  c.restore();
}
export const share = n => { const p = n / WORLD * 100; return (p && p < 1 ? p.toFixed(1) : String(Math.round(p))) + '%'; };
const text = (c, s, x, y, px, w, color, max) => { short(c, s, max || 1e9, px, w, 12); c.fillStyle = color; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); };
/** Flags already collected, in order, each in its slot. */
function tally(c, b, t, k, u) {
  const n = stops.length; if (!n || b.h < 30 * u) return; const g = r => r * .14; let cols = 1, h = 0; for (let q = 1; q <= n; q++) { const rows = Math.ceil(n / q), one = Math.min(b.w / (q * (4 / 3 + .14)), b.h / (rows * 1.14), 112 * u); if (one > h - .01) { h = one; cols = q; } }
  const w = h * 4 / 3; for (const s of stops) { const i = s.rank, x = b.x + (i % cols) * (w + g(h)), y = b.y + Math.floor(i / cols) * (h + g(h)), on = pop(t, s.t + .05, .45); c.globalAlpha = k; box(c, x, y, w, h, h * .11, C.slot); if (on <= 0) continue; const z = h * on; if (!flag(c, s.iso, x + (w - z * 4 / 3) / 2, y + (h - z) / 2, z)) box(c, x + (w - z * 4 / 3) / 2, y + (h - z) / 2, z * 4 / 3, z, z * .11, '#7fb2c9'); } c.globalAlpha = 1;
}
function bars(c, b, t, t0, k, u) {
  const row = Math.min(b.h / 6, 74 * u), two = row > 55 * u, px = two ? 36 * u : Math.min(34 * u, row * .82); CONTINENTS.forEach(([id, name], i) => {
    const all = inContinent(id), n = stops.filter(s => s.o.cont === id && s.t <= t).length, y = b.y + (b.h - row * 6) * (two ? 1 : .5) + i * row, a = k * ramp(t, t0 + i * .07, t0 + i * .07 + .35), grow = ramp(t, t0 + .2 + i * .07, t0 + 1.1 + i * .07), says = `${n} of ${all}`; if (a <= 0) return; c.globalAlpha = a; c.textBaseline = 'alphabetic';
    const base = y + (two ? 34 * u : row * .5 + px * CAP / 2), th = two ? 13 * u : Math.min(16 * u, row * .4); font(c, px, 600); c.fillStyle = C.text; c.textAlign = 'left'; c.fillText(name, b.x, base); c.textAlign = 'right'; font(c, px, n ? 700 : 500); c.fillStyle = n ? C.text : C.soft; c.fillText(says, b.x + b.w, base); c.textAlign = 'left';
    font(c, px, 600); const lx = two ? b.x : b.x + c.measureText('North America').width + 18 * u; font(c, px, 700); const rx = two ? b.x + b.w : b.x + b.w - c.measureText('54 of 54').width - 18 * u, ty = two ? base + 11 * u : y + row / 2 - th / 2; box(c, lx, ty, rx - lx, th, th / 2, C.rail); if (n) box(c, lx, ty, Math.max(th, (rx - lx) * n / all * grow), th, th / 2, C.accent);
  }); c.globalAlpha = 1;
}
function panel(c, L, t) {
  const { u } = L, late = P.close + .5, slide = L.late ? ramp(t, P.close - .2, P.close + .7) : 1; if (!L.need || slide <= 0) return; c.save(); if (L.side) c.translate(-(1 - slide) * L.px, 0); else c.translate(0, -(1 - slide) * L.py);
  c.fillStyle = C.panel; c.fillRect(0, 0, L.side ? L.px : L.W, L.side ? L.H : L.py);
  if (L.words) { const { px, y, lines } = L.words; font(c, px, 700); c.fillStyle = C.text; c.textBaseline = 'alphabetic'; c.textAlign = 'left'; lines.forEach((l, i) => c.fillText(l, L.x, y + px * CAP + i * px * 1.02, L.w)); }
  if (L.count) {
    let v = 0, bump = 0; for (const s of stops) if (s.o.counted) { v += clamp((t - s.t) / .3 + .1, 0, 1); const x = (t - s.t) / .42; if (x > 0 && x < 1) bump = Math.max(bump, Math.sin(Math.PI * x) * (1 - x * .4)); } if (v > film.count - .001) v = film.count;
    const { x, y, px } = L.num, z = 1 + .11 * bump * (film.waved && t > P.spin ? .35 : 1); c.save(); c.translate(x, y); c.scale(z, z); c.fillStyle = K.blendColor(C.text, C.accent, bump); rolling(c, v, 0, 0, px); c.restore();
    text(c, `of ${WORLD} countries`, L.of.x, L.of.y, L.of.px, 700, C.text, L.side ? L.w : L.block ? L.block.x - L.x - 24 * u : L.w);
    const max = L.side ? L.w : L.block ? L.block.x - L.x - 24 * u : L.w, other = stops.filter(s => !s.o.counted && t >= s.t).length, first = Math.min(...stops.filter(s => !s.o.counted).map(s => s.t), 1e9), a = ramp(t, late, late + .5); let y0 = L.notes.y; if (film.others) { c.globalAlpha = ramp(t, first, first + .4); text(c, `Also visited: ${other}`, L.notes.x, y0 + a * L.notes.step, L.notes.px, 500, C.soft, max); }
    c.globalAlpha = a; text(c, `${share(film.count)} of the world’s countries`, L.notes.x, y0, L.notes.px, 600, C.accent, max); c.globalAlpha = 1;
  }
  if (L.block) { const swap = o.show.continents ? ramp(t, P.close + .1, P.close + .6) : 0; if (o.show.tally && swap < 1) tally(c, L.block, t, 1 - swap, u); if (o.show.continents && t > P.close + .4) bars(c, L.block, t, P.close + .5, 1, u); }
  c.restore();
}
function names(c, L, t, W, H) {
  const { u } = L; stops.slice(0, P.flown + 1).forEach((s, i) => {
    const gone = i < P.flown ? mix(P.leaves[i], P.lands[i + 1], .38) : P.spin + .25, k = ramp(t, s.t - .1, s.t + .25) * (1 - ramp(t, gone - .1, gone + .3)); if (k <= .01) return; const l = s.land, B = K.north(s.c), hy = Math.max(l.hy, l.plate ? .016 : 0), foot = s.c.clone().addScaledVector(B, -Math.tan(Math.min(.9, hy))).normalize().multiplyScalar(K.TOP), [x, y] = K.toScreen(foot, W, H);
    const fh = 58 * u, pad = 18 * u; font(c, 50 * u, 700); const tw = c.measureText(s.o.name).width, hasFlag = 1, w = tw + pad * 2 + fh * 4 / 3 + 16 * u, h = 90 * u, m = 28 * u, x0 = L.px + m, x1 = W - m - w, y0 = L.py + m, y1 = H - m - h, bx = clamp(x - w / 2, x0, Math.max(x0, x1)), by = clamp(y + 40 * u + (1 - k) * 18 * u, y0, y1);
    if (y > H + 200 * u || x < L.px - 200 * u || x > W + 200 * u) return; c.globalAlpha = k; box(c, bx, by, w, h, 14 * u, C.ink); let tx = bx + pad; if (hasFlag && flag(c, s.iso, tx, by + (h - fh) / 2, fh)) tx += fh * 4 / 3 + 16 * u; font(c, 50 * u, 700); c.fillStyle = '#ffffff'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(s.o.name, tx, by + h / 2 + 50 * u * CAP / 2); c.globalAlpha = 1;
  });
}

/* ---------- a frame ---------- */
film.render = (t, c) => {
  const W = c.canvas.width, H = c.canvas.height; if (!P) return; const v = cameraFor(W, H), { L } = v, q = pose(t, v), slide = L.late ? ramp(t, P.close - .2, P.close + .7) : 1; q.ox = L.px / 2 / W * slide; q.oy = L.py / 2 / H * slide; const mid = K.aim(q, W, H);
  for (const s of stops) { const x = (t - s.t) / s.long; s.land.set({ show: smooth(x), lift: pop(t, s.t - .12, .6), wave: x > 0 ? .2 * Math.exp(-(t - s.t) * 1.9) : 0, clock: t, d: q.d }); }
  fleet.hide(); const { i, p } = where(t); legs.forEach((l, k) => { const now = k === i && p > 0, was = k === i - 1 || k === i && p >= 1, fade = was ? 1 - ramp(t, l.t1, l.t1 + .32) : 1; K.drawLeg(l, now ? smooth(p) : was ? 1 : 0, q.d, { dashes: false, thick: .85, opacity: fade, visible: now || was && fade > 0 }); if (now) K.drive(fleet, l, smooth(p), 1.25 * Math.min(ramp(p, 0, .1), 1 - ramp(p, .9, 1)), q.d, t); });
  K.driftClouds(o.show.clouds, t); K.compose(c, mid, { bg: LOOK.bg, glow: LOOK.glow }); if (o.show.names) names(c, L, t, W, H); panel(c, L, t);
};
film.angles = () => stops.slice(1).map((s, i) => stops[i].p.angleTo(s.p));
film.page = () => ({ bg: '#c9d7dc', ink: '#12284a' });
