/* The trek film. Fly in on the globe, the mountain rises out of the map, someone walks the trail stop by stop, the top at sunrise, and a last look at the whole route.
   film.set(o)  o = { route, d, title, sub, from: city or null, mode, camera: 'follow' | 'whole', dawn, miles, stops: [{ name, on }] in the order of d.stops, length, foot(W, H): px to keep free at the foot when the profile is off, show: { title, names, heights, profile, distance, days, flags, clouds, summary } }
   render(t, ctx) is a pure function of t and the settings. */
import * as K from '../globe.js';
import { flag, labels, pickSides, unit } from '../draw.js';
import * as B from './ground.js';
import * as S from './signs.js';
import { PACE } from '../steps.js';
const { V, clamp, mix, ramp, smooth } = K, TAU = Math.PI * 2, TAN = Math.tan(14 * K.rad);
export const film = { duration: 30, least: 14, natural: 30, timing: null, facts: null, credit: 'Trail © OpenStreetMap contributors' };
let o = null, g = null, P = null, group, fleet, leg = null, pins = [], built = '', flown = '', sides = null, sidesFor = '', last = null, lastFor = '';

/* ---------- light ---------- */
const dir = (az, el) => { const a = az * K.rad, e = el * K.rad; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; }; // az: from north, clockwise
const moods = look => ({ // the sun rises in the true east; by day it stands where the relief reads best
  day: { sun: dir(look + 242, 40), amb: [.62, .65, .73], beam: [.5, .47, .38], sky: null, dark: 0 }, dusk: { sun: dir(276, 13), amb: [.5, .43, .58], beam: [.6, .34, .2], sky: ['#4a3a78', '#f28a57'], dark: 1 },
  night: { sun: dir(look + 236, 48), amb: [.2, .26, .45], beam: [.13, .18, .3], sky: ['#0c1430', '#2a3c6b'], dark: 1 }, dawn: { sun: dir(80, 11), amb: [.58, .5, .6], beam: [.82, .5, .27], sky: ['#3d4c8c', '#ffb072'], dark: 1 } });
const three = (a, b, x) => a.map((v, i) => mix(v, b[i], x));
function lightAt(t) { const M = P.moods, L = P.light; let k = 0; while (k < L.length - 1 && t >= L[k + 1][0]) k++; const a = L[k], b = L[k + 1] || a, x = b === a ? 0 : smooth((t - a[0]) / (b[0] - a[0])), p = M[a[1]], q = M[b[1]], sky = m => m.sky || o.route.sky; return { sun: three(p.sun, q.sun, x), amb: three(p.amb, q.amb, x), beam: three(p.beam, q.beam, x), sky: [0, 1].map(i => K.blendColor(sky(p)[i], sky(q)[i], x)), dark: mix(p.dark, q.dark, x), stars: mix(+(a[1] === 'night'), +(b[1] === 'night'), x) }; }
const inkAt = L => K.blendColor(o.route.ink, '#fff4df', L.dark);

/* ---------- the plan ---------- */
function plan(length) {
  const d = o.d, all = d.stops.map((s, i) => ({ ...s, ...o.stops[i], s: d.along[s.i] / g.far, alt: d.alt[s.i], x: g.path[s.i][0], z: g.path[s.i][2] })), stops = all.filter(s => s.kind !== 'm'), top = stops.findIndex(s => s.kind === 't'), hut = o.dawn && top > 0 ? stops.slice(0, top).findLastIndex(s => s.kind === 'h') : -1;
  const there = o.from ? 4.2 : 0, w0 = there + (o.show.title && o.title ? 3.7 : 2.9), legs = stops.slice(1).map((s, i) => { const share = s.s - stops[i].s; return Math.pow(share, .62) * (o.route.back && top >= 0 && i >= top ? .42 : 1); }), sum = legs.reduce((a, b) => a + b, 0), budget = clamp(5.5 + 1.75 * legs.length, 10, 21); let t = w0;
  const walk = [], at = [w0]; legs.forEach((w, i) => { const s = stops[i + 1], len = Math.max(.7, w / sum * budget); walk.push({ t0: t, t1: t + len, s0: stops[i].s, s1: s.s }); t += len; at.push(t); t += i === legs.length - 1 ? .5 : s.kind === 't' ? 2.6 : i + 1 === hut ? 1.8 : s.on ? .85 : .15; });
  const e0 = t, T = t + (o.show.summary || o.show.title && o.title ? 5 : 3.2), k = length ? length / T : 1, z = x => x * k; for (const w of walk) { w.t0 = z(w.t0); w.t1 = z(w.t1); }
  const p = { T: z(T), natural: T, there: z(there), w0: z(w0), e0: z(e0), k, stops, all, walk, at: at.map(z), top, hut, moods: moods(o.route.look) };
  const leave = i => p.walk[i].t0; p.light = [[0, 'day']]; if (hut >= 0) { const a = p.at[hut], b = leave(hut), c = p.at[top]; p.light.push([a - .8 * k, 'day'], [mix(a, b, .35), 'dusk'], [b + .1 * k, 'night'], [Math.max(b + .2 * k, c - 1.4 * k), 'night'], [c + .5 * k, 'dawn'], [c + 1.9 * k, 'dawn'], [c + 3.6 * k, 'day']); }
  p.days = []; for (const s of all.slice(1)) { const q = p.days.at(-1); if (q?.n === s.day) q.s1 = s.s; else p.days.push({ n: s.day, s0: q ? q.s1 : 0, s1: s.s }); } let sec = 0; for (const w of walk) { w.sec = sec; sec += w.t1 - w.t0; } return p;
}
/** How far along the trail, 0-1. */
function along(t) { const w = P.walk; if (t <= w[0].t0) return 0; for (const q of w) { if (t < q.t0) return q.s0; if (t < q.t1) { const x = (t - q.t0) / (q.t1 - q.t0); return mix(q.s0, q.s1, mix(x, smooth(x), .7)); } } return 1; }
function spot(s) { const a = o.d.along, at = clamp(s, 0, 1) * g.far; let lo = 0, hi = a.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; if (a[m] <= at) lo = m; else hi = m; } const x = clamp((at - a[lo]) / (a[hi] - a[lo] || 1), 0, 1), p = g.path[lo], q = g.path[hi]; return { x: mix(p[0], q[0], x), z: mix(p[2], q[2], x), alt: mix(o.d.alt[lo], o.d.alt[hi], x) }; }
function around(s, w) { let x = 0, z = 0, n = 0; for (let i = -4; i <= 4; i++) { const k = 5 - Math.abs(i), p = spot(s + i / 4 * w); x += p.x * k; z += p.z * k; n += k; } return { x: x / n, z: z / n }; }

film.set = opts => {
  o = film.opts = opts; const R = o.route; if (built !== R.name) { B.drop(g); g = B.build(R, o.d); built = R.name; B.makeClouds(g); } B.setRise(g, 1); B.dress(...(R.coat || [R.trail === '#ffffff' || R.trail === '#fff0c4' ? '#e2442c' : R.trail === '#ffe100' ? '#f2f2f2' : R.trail, R.sign === '#ffd400' ? '#1f4fa3' : R.trail === '#ffe100' ? '#ffe100' : '#f2b632']));
  P = plan(0); film.natural = Math.round(P.natural); film.least = Math.ceil(P.natural * .5); P = plan(o.length); film.duration = o.length || P.natural; lastFor = sidesFor = '';
  const key = o.from ? JSON.stringify([R.name, o.from.lat, o.from.lon, o.mode]) : ''; if (key && key !== flown) { flown = key; const [sea, land, side] = R.globe; K.paint({ name: 'Trek', bg: R.sky[0], glow: R.sky[1], sea, grid: sea, land, side, border: side, hot: R.trail, route: R.trail, dash: '#ffffff', ink: R.sign, paper: R.signInk, halo: R.sky[1], plane: '#ffffff' }); group = K.newGroup(group); fleet?.remove(); fleet = K.newFleet({ accent: R.sign, body: '#ffffff' }); [leg] = K.makeLegs([{ from: o.from, to: R.place, mode: o.mode }], group, { route: R.trail, dash: '#ffffff', edge: R.casing }); pins = [K.makePin(o.from, group, { color: R.sign }), K.makePin(R.place, group, { color: R.trail === '#ffffff' ? R.sign : R.trail })]; K.puffs(leg.some, .022); }
  const f = P.there; film.timing = { T: film.duration, legs: o.from ? [{ t0: f * .13, t1: f * .8, mode: o.mode, side: leg.side }] : [], walk: P.walk.map(w => ({ t0: w.t0, t1: w.t1, high: clamp((spot((w.s0 + w.s1) / 2).alt - 800) / 3000, 0, 1) })), pings: P.stops.slice(1).flatMap((s, i) => s.kind === 't' ? [0, 1, 2, 3].map(n => ({ t: P.at[i + 1] + n * .13, step: 5 + n * 2 - (n > 2 ? 1 : 0), vol: .26 })) : s.on ? [{ t: P.at[i + 1], step: i % 5, vol: .22 }] : []).filter(p => p.t < film.duration - .2) };
  const up = o.d.climb, days = P.days.at(-1).n; film.facts = [[String(days), days > 1 ? 'days' : 'day'], [S.far(g.far / 1000, o.miles), 'on foot'], ...(R.noClimb ? [] : [[S.high(Math.round(up / 50) * 50, o.miles), 'climbed']]), [S.high(Math.max(...o.d.alt), o.miles), 'highest point']];
};
/** A moment when the title stands clear. */
Object.defineProperty(film, 'titleAt', { get: () => P.there + 2.2 * P.k });
/** When each stop is reached, for the page to jump to. Keyed by its place in d.stops. */
film.reach = i => { const s = P.stops.findIndex(q => q === P.all[i]); return s < 0 ? null : P.at[s] + .45 * P.k; };
/** What the walk has come to at second t: { s: 0-1 along the trail, alt in m, day, km }. */
film.at = t => { const s = along(t); return { s, alt: spot(s).alt, day: (P.all.find(p => p.s >= s - 1e-6) || P.all.at(-1)).day, km: s * g.far / 1000, w0: P.w0, e0: P.e0 }; };
/** Where on the last picture the trail begins (0) or ends (1). */
film.end = (i, W, H) => { const p = g.path[i ? g.path.length - 1 : 0]; return B.onScreen(p[0], g.y(p[1]), p[2], W, H); };
film.page = t => { const L = lightAt(t); return { bg: L.sky[0], ink: inkAt(L) }; };

/* ---------- camera ---------- */
const swing = t => (t - P.w0 - (P.e0 - P.w0) / 2) / (P.e0 - P.w0) * 26; // a slow turn over the whole walk
const yawOf = (x, z) => Math.atan2(x, -z) / K.rad;
function raw(t) {
  const R = o.route, unitKm = g.S, s = along(t), p = around(s, R.near * .22 / (g.far / 1000)), near = R.near * unitKm / (2 * TAN), topAt = P.top >= 0 ? P.at[P.top] : -9, onTop = P.top >= 0 && R.back !== undefined || P.top >= 0 && R.dawn ? ramp(t, topAt - .9 * P.k, topAt + .5 * P.k) * (1 - ramp(t, P.walk[P.top]?.t0 ?? 1e9, (P.walk[P.top]?.t0 ?? 1e9) + 1.1 * P.k)) : 0;
  let x = Math.sin(R.look * K.rad), z = -Math.cos(R.look * K.rad); if (R.hero) { const [hx, hz] = P.hero ??= g.fromLatLon(...R.hero), n = near * .75; x += (hx - p.x) / n; z += (hz - p.z) / n; } const l = Math.hypot(x, z), down = R.back && P.top >= 0 && t > (P.walk[P.top]?.t0 ?? 1e9) ? 1 : 0;
  const q = { x: p.x, z: p.z, y: g.y(ground(p.x, p.z)), dx: x / l, dz: z / l, dist: near * mix(1, .8, onTop) * mix(1, 1.45, down), pitch: mix(33, 21, onTop) };
  // room under the camera: how much higher it must sit so that no ridge below comes close
  const yaw = (yawOf(q.dx, q.dz) + swing(t)) * K.rad, a = q.pitch * K.rad, cx = q.x - Math.sin(yaw) * Math.cos(a) * q.dist, cz = q.z + Math.cos(yaw) * Math.cos(a) * q.dist, r = q.dist * .16; let top = -9; if (Math.abs(cx) < g.w / 2 + r && Math.abs(cz) < g.l / 2 + r) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) top = Math.max(top, g.y(g.hAt(cx + i * r, cz + j * r)));
  const soft = q.dist * .05; q.lift = soft * Math.log1p(Math.exp(clamp((top + q.dist * .13 - q.y - Math.sin(a) * q.dist) / soft, -30, 30))); return q;
}
function follow(t) { // average the plan over a moment either side, at fixed samples, so the camera glides
  const span = 1.1, n = 22, dt = 2 * span / n; let W = 0, x = 0, y = 0, z = 0, lift = 0, dx = 0, dz = 0, d = 0, p = 0; for (let k = Math.ceil((t - span) / dt); k * dt < t + span; k++) { const w = Math.cos((k * dt - t) / span * Math.PI / 2) ** 2; if (w < 1e-9) continue; const q = raw(k * dt); W += w; x += q.x * w; y += q.y * w; z += q.z * w; lift += q.lift * w; dx += q.dx * w; dz += q.dz * w; d += Math.log(q.dist) * w; p += q.pitch * w; }
  return { x: x / W, y: y / W, z: z / W, dist: Math.exp(d / W), yaw: yawOf(dx, dz) + swing(t), pitch: p / W, lift: lift / W, oy: .02 };
}
function ground(x, z) { const r = o.route.near * g.S * .12; let h = 0; for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) h += g.hAt(x + a, z + b); return h / 5; }
const turn = (a, b, x) => { let d = ((b - a) % 360 + 540) % 360 - 180; return a + d * x; };
const blend = (a, b, x) => ({ x: mix(a.x, b.x, x), y: mix(a.y, b.y, x), z: mix(a.z, b.z, x), dist: Math.exp(mix(Math.log(a.dist), Math.log(b.dist), x)), yaw: turn(a.yaw, b.yaw, x), pitch: mix(a.pitch, b.pitch, x), lift: mix(a.lift || 0, b.lift || 0, x), ox: mix(a.ox || 0, b.ox || 0, x), oy: mix(a.oy || 0, b.oy || 0, x) });
/** Mix two camera poses. */
film.blend = blend;
function pose(t, W, H, c) {
  const R = o.route, tall = W < H * .8, big = W > H * 1.2, yaw = R.wide[tall ? 1 : 0], foot = o.show.profile ? 1 - S.footHeight(W, H) / H - .02 : o.foot ? 1 - o.foot(W, H) / H - .02 : .97, long = g.w / g.l > 3, pitch = long && tall ? 40 : 36, words = o.show.title && o.title, base = { x: 0, y: 0, z: 0, pitch };
  const open = () => B.fitBlock(g, { ...base, yaw: yaw - 14 + (t - P.there) * 3 }, W, H, { t: words ? S.openingHeight(c, words) + (big ? .04 : .025) : .08, b: tall ? .9 : .97 });
  const end = () => { const q = S.closingPlan(c, words ? o.title : '', o.show.summary ? film.facts : [], long), none = !words && !o.show.summary; return B.fitBlock(g, { ...base, pitch: long ? pitch : 31, yaw: yaw + (t - P.e0) * (long ? 1.5 : 4) }, W, H, q.side && !none ? { l: .4, r: .985, t: .15, b: foot } : { t: none ? .12 : q.h / H + (tall ? .06 : long ? .12 : .07), b: foot }); };
  if (o.camera === 'whole') { const a = open(), whole = B.fitBlock(g, { ...base, yaw: yaw - 10 + (t - P.there) * 1.1 }, W, H, { t: .06, b: foot }), q = blend(a, whole, ramp(t, P.w0 - 1.3 * P.k, P.w0 + .2)); return t > P.e0 - .3 ? blend(q, end(), ramp(t, P.e0 - .3 * P.k, P.e0 + 1.3 * P.k)) : q; }
  const inn = ramp(t, P.w0 - 1.6 * P.k, P.w0 + .9 * P.k), out = ramp(t, P.e0 - .3 * P.k, P.e0 + 1.7 * P.k); if (inn <= 0) return open(); let q = follow(t); if (inn < 1) q = blend(open(), q, inn); if (out > 0) q = blend(q, end(), out); return q;
}

/* ---------- drawing ---------- */
const stars = Array.from({ length: 150 }, (_, i) => { const r = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }; return [r(i), r(i + 500) ** 1.5, .5 + r(i + 900)]; });
function sky(c, L, t) { const W = c.canvas.width, H = c.canvas.height, u = unit(c), q = c.createLinearGradient(0, 0, 0, H); q.addColorStop(0, L.sky[0]); q.addColorStop(1, L.sky[1]); c.globalAlpha = 1; c.fillStyle = q; c.fillRect(0, 0, W, H); if (L.stars > .02) { c.fillStyle = '#fff'; stars.forEach(([x, y, r], i) => { c.globalAlpha = L.stars * (.55 + .35 * Math.sin(t * 2 + i)) * r; c.beginPath(); c.arc(x * W, y * H * .8, r * 2.4 * u, 0, 7); c.fill(); }); c.globalAlpha = 1; } }

function globe(t, c) { // the journey there
  const W = c.canvas.width, H = c.canvas.height, f = P.there, t0 = f * .13, t1 = f * .8, p = smooth((t - t0) / (t1 - t0)), a = { f: leg.mid, d: K.fit(leg.reach, .62) }, b = { f: leg.b, d: Math.min(a.d, .5) }, q = K.blendPose({ ...a, tilt: K.lean(a.d) }, { ...b, tilt: K.lean(b.d) }, ramp(t, f * .5, f * 1.08)), mid = K.aim(q, W, H);
  K.drawLeg(leg, p, q.d, { dashes: true }); fleet.hide(); K.drive(fleet, leg, p, ramp(t, t0 - .2, t0 + .1) * (1 - ramp(t, t1, t1 + .3)), q.d, t); pins[0].set(q.d, K.pop(t, .1)); pins[1].set(q.d, K.pop(t, f * .3)); K.driftClouds(o.show.clouds, t);
  const list = pins.map((n, i) => ({ name: n.s.name, sub: i ? n.s.country : n.s.country, iso: o.show.flags ? n.s.iso : undefined, at: K.toScreen(n.head(), W, H), how: 'up', k: clamp(K.pop(t, i ? f * .32 : .15), 0, 1) * K.facing(n.p, q.d) * (i ? 1 : 1 - ramp(t, f * .62, f * .8)) }));
  if (sidesFor !== W + 'x' + H) { sidesFor = W + 'x' + H; const m = K.aim({ ...a, tilt: K.lean(a.d) }, W, H); void m; sides = pickSides(pins.map(n => ({ name: n.s.name, sub: n.s.country, iso: n.s.iso, at: K.toScreen(n.head(), W, H) })), W, H, 40); K.aim(q, W, H); }
  K.compose(c, mid, { skip: true }); if (o.show.names) labels(c, list.map((l, i) => ({ ...l, how: sides[i] })), [], 20); return K.toScreen(pins[1].p.clone().multiplyScalar(K.TOP), W, H);
}
// Signs for the last shot: chosen once, for one moment, so none of them jumps or covers another.
function lastSigns(c, W, H) {
  const key = W + 'x' + H; if (lastFor === key) return last; lastFor = key; const u = unit(c) * .8, t = Math.min(P.e0 + 2.6 * P.k, P.T), rank = { t: 0, s: 1, e: 1, h: 2, p: 3 }, seen = new Set(), taken = [], stems = [], words = o.show.title && o.title, head = S.closingPlan(c, words ? o.title : '', o.show.summary ? film.facts : [], g.w / g.l > 3), foot = o.show.profile ? H - S.footHeight(W, H) : o.foot ? H - o.foot(W, H) : H; B.setRise(g, 1); B.aim(pose(t, W, H, c), W, H);
  const list = P.stops.filter(s => s.on).map(s => ({ s, p: B.onScreen(s.x, g.y(g.hAt(s.x, s.z)), s.z, W, H) })).sort((a, b) => rank[a.s.kind] - rank[b.s.kind]); last = [];
  for (const { s, p } of list) { if (seen.has(s.name)) continue; seen.add(s.name); const z = S.signSize(c, face(s), u); let best = null;
    for (const pole of [36, 70, 115, 170, 240, 320, 400]) for (const side of p[0] < W * .55 ? [1, -1] : [-1, 1]) { const [x, y] = S.signBox(p[0], p[1], z, side, pole * u, u); if (best || x < 14 * u || x + z.w > W - 14 * u || y < 14 * u || y + z.h > foot || y < head.h && (!head.side || x < W * .4)) continue; const pad = 12 * u, stem = [p[0] - 5 * u, y + z.h, 10 * u, p[1] - y - z.h - 20 * u]; if (stems.some(q => x < q[0] + q[2] && x + z.w > q[0] && y < q[1] + q[3] && y + z.h > q[1]) || taken.some(q => stem[0] < q[0] + q[2] && stem[0] + stem[2] > q[0] && stem[1] < q[1] + q[3] && stem[1] + stem[3] > q[1])) continue; if (taken.some(q => x < q[0] + q[2] + pad && x + z.w + pad > q[0] && y < q[1] + q[3] + pad && y + z.h + pad > q[1])) continue; if (list.some(q => q.s !== s && q.p[0] > x - 6 * u && q.p[0] < x + z.w + 6 * u && q.p[1] > y && q.p[1] < y + z.h)) continue; best = { s, side, pole: pole * u }; taken.push([x, y, z.w, z.h]); stems.push(stem); }
    if (best) last.push(best); } return last;
}
const face = s => ({ name: s.name, sub: o.show.heights ? S.high(s.alt, o.miles) : '', kind: s.kind });

function mountain(t, c) {
  const W = c.canvas.width, H = c.canvas.height, u = unit(c), R = o.route, L = lightAt(t), s = along(t), k = P.k; B.setRise(g, 1); const q = pose(t, W, H, c); B.aim(q, W, H); const up = ramp(t, P.there + .25 * k, P.there + 1.9 * k); B.setRise(g, mix(.012, 1, up) * (1 + .05 * Math.sin(Math.PI * clamp((t - P.there - 1.5 * k) / (.9 * k), 0, 1))));
  const now = P.walk.findIndex(w => t < w.t1), w = P.walk[now < 0 ? P.walk.length - 1 : now], moving = now >= 0 && t >= w.t0 ? Math.min(ramp(t, w.t0, w.t0 + .25), 1 - ramp(t, w.t1 - .25, w.t1)) : 0, sec = w.sec + clamp(t - w.t0, 0, w.t1 - w.t0), here = spot(s), dw = R.near * .035 / (g.far / 1000), a = around(s - dw, dw), b = around(s + dw, dw), out = ramp(t, P.e0, P.e0 + 1.2 * k), topAt = P.top >= 0 ? P.at[P.top] : 1e9, leave = P.walk[P.top]?.t0 ?? 1e9, cheer = ramp(t, topAt, topAt + .35) * (1 - ramp(t, leave - .4, leave)), cam = B.camera.position;
  let face0 = Math.atan2(b.x - a.x, b.z - a.z); const toCam = Math.atan2(cam.x - here.x, cam.z - here.z), dd = Math.atan2(Math.sin(toCam - face0), Math.cos(toCam - face0)); face0 += dd * Math.max(cheer, .18);
  B.picture(c, g, { light: L, walked: s, ahead: ramp(t, P.w0 - 1.9 * k, P.w0 - 1.1 * k), line: o.camera === 'whole' ? 9 : mix(12, 8, Math.max(out, 1 - ramp(t, P.w0 - 1 * k, P.w0 + .4 * k))), dash: Math.round(g.far / 1000 / R.near * 17), clouds: o.show.clouds ? ramp(t, P.there + 1.2 * k, P.there + 2.2 * k) * (o.camera === 'whole' ? 1 : mix(1, .45, ramp(t, P.w0 - 1 * k, P.w0) * (1 - out))) : 0, t, lamp: L.stars, walker: { x: here.x, z: here.z, turn: face0, size: o.camera === 'whole' ? 96 : 138, stride: sec * PACE * Math.PI, go: moving, cheer, on: K.pop(t, P.w0 - .7 * k) * (1 - ramp(t, P.e0 + .2, P.e0 + .8)) } });
  const at = p => { const y = g.y(g.hAt(p.x, p.z)); return [...B.onScreen(p.x, y, p.z, W, H), y]; }, ink = inkAt(L), look = { fill: R.sign, ink: R.signInk };

  // dots for the stops, then the sign of the one being reached
  if (o.show.names && up >= 1) {
    for (const p of P.stops) { if (!p.on) continue; const [x, y, , yy] = at(p), k0 = ramp(t, P.w0 - 1 * k, P.w0 - .5 * k) * B.clear(g, p.x, yy + .01, p.z); if (k0 > .02) { c.globalAlpha = k0; c.fillStyle = R.sign; c.beginPath(); c.arc(x, y, 13 * u, 0, 7); c.fill(); c.fillStyle = R.signInk; c.beginPath(); c.arc(x, y, 6.500 * u, 0, 7); c.fill(); c.globalAlpha = 1; } }
    P.stops.forEach((p, i) => { if (!p.on) return; const a0 = P.at[i] - (i ? .35 : .5) * k, next = P.stops.findIndex((q, j) => j > i && q.on), a1 = i < P.walk.length ? Math.min(P.walk[i].t0 + (p.kind === 't' ? .3 : .75) * k, next > 0 ? P.at[next] - .35 * k - .3 : 1e9) : P.e0 + .1 * k, on = K.pop(t, a0, .5) * (1 - ramp(t, a1, a1 + .35)); if (on <= .01) return; const [x, y] = at(p), top = p.kind === 't', q = S.seat(c, face(p), x, y, (top ? 250 : 190) * u, u, top ? 1.35 : 1); S.sign(c, face(p), { x: x + q.side * 56 * u, y: y + 4 * u, side: q.side, pole: q.pole, k: on, u: q.u, ...look }); });
    if (out > .5) { const signs = lastSigns(c, W, H); B.aim(q, W, H); signs.forEach((q, i) => { const a0 = P.e0 + (1.3 + i * .09) * k, kk = K.pop(t, a0, .45); if (kk > 0) { const [x, y] = at(q.s); S.sign(c, face(q.s), { x, y, side: q.side, pole: q.pole, k: kk, u: u * .8, ...look }); } }); }
  }
  const walkIn = ramp(t, P.w0 - .8 * k, P.w0), full = S.far(g.far / 1000, o.miles); if (o.show.profile) S.profile(c, g, s, walkIn, P.days, { fill: R.foot, walked: R.trail === '#c20f2f' ? '#e2425c' : R.trail, ink: '#ffffff', alt: o.show.heights && out < .5 ? S.high(here.alt, o.miles) : null, dayText: o.show.days });
  const day = (P.all.find(p => p.s >= s - 1e-6) || P.all.at(-1)).day, rows = [...(o.show.days ? [[`Day ${day}`, `Day ${P.days.at(-1).n}`]] : []), ...(o.show.distance ? [[S.far(s * g.far / 1000, o.miles), full]] : []), ...(o.show.heights && !o.show.profile ? [[S.high(here.alt, o.miles), S.high(Math.max(...o.d.alt), o.miles)]] : [])]; if (rows.length && !o.foot) S.edge(c, rows, walkIn * (1 - ramp(t, P.e0 - .2 * k, P.e0 + .4 * k)), look);
  if (o.show.title && o.title && t < P.w0) S.opening(c, { words: o.title, sub: o.sub, flags: o.show.flags ? R.flags : [], ink, x: (t - P.there - .35 * k) / k, off: ramp(t, P.w0 - 1.3 * k, P.w0 - .8 * k) });
  if (t > P.e0 && (o.show.title && o.title || o.show.summary)) S.closing(c, { words: o.show.title ? o.title : '', facts: o.show.summary ? film.facts : [], ink, x: (t - P.e0 - .7 * k) / k, long: g.w / g.l > 3 });
}

film.render = (t, c) => {
  const W = c.canvas.width, H = c.canvas.height, f = P.there, x = f ? clamp((t - f * .9) / (f * .22), 0, 1) : 1, L = lightAt(t); sky(c, L, t); c.globalAlpha = 1; if (x >= 1) return mountain(t, c);
  const to = globe(t, c); if (x <= 0) return; const r = Math.hypot(W, H) * 1.05 * x * x * (3 - 2 * x); c.save(); c.beginPath(); c.arc(to[0], to[1], r + 12 * unit(c), 0, 7); c.fillStyle = o.route.trail; c.fill(); c.beginPath(); c.arc(to[0], to[1], r, 0, 7); c.clip(); sky(c, L, t); mountain(t, c); c.restore(); // the globe opens onto the mountain
};
