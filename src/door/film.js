/* The door-to-door film: fly there, ride to the mountains, walk the trek, and come home the same way.
   film.set(o)  o = { trip, route, d (the trek), r (the land between), title, sub, start: 'YYYY-MM-DD' or '', out: [{ city, mode }], back: [{ city, mode }] (each: how you got there; out begins at home), way, wayBack, nights: { gate, base, after, last }, home: true to show the way home, dawn, miles, length, show: { title, days, distance, heights, names, flags, line, clouds, summary } }
   render(t, ctx) is a pure function of t and the settings. The walk in the middle is the trek film (trek/film.js), drawn at its own pace. */
import * as K from '../globe.js';
import { labels, pickSides, unit } from '../draw.js';
import { buildVehicles, paints } from '../vehicles.js';
import * as B from '../trek/ground.js';
import * as S from '../trek/signs.js';
import { film as trek } from '../trek/film.js';
import { ribbon, ribbonHeight } from './ribbon.js';
import { BOOT, WAYS } from './trips.js';
const { THREE, V, clamp, mix, ramp, smooth } = K, TAN = Math.tan(14 * K.rad), IRIS = .95;
export const film = { duration: 50, least: 25, natural: 50, timing: null, facts: null, credit: 'Trail, roads and railways © OpenStreetMap contributors' };
let o = null, P = null, g = null, built = '', track = null, tracks = {}, land = null, off = null, group, fleet, legs = [], pins = [], flown = '', sides = new Map(), riders = null;
const same = (a, b) => a.lat === b.lat && a.lon === b.lon, whole = x => Math.round(x).toLocaleString('en-US'), dist = km => whole(o.miles ? km * .621371 : km) + (o.miles ? ' mi' : ' km');

/* ---------- vehicles on the ground ---------- */
function bus() {
  const g = new THREE.Group(), add = (w, h, l, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); b.position.set(x, y, z); g.add(b); return b; }, P = paints;
  add(.32, .34, .98, P.white, 0, .3, 0); add(.326, .07, .984, P.accent, 0, .2, 0); add(.328, .13, .8, P.glass, 0, .36, -.03); add(.27, .16, .02, P.glass, 0, .35, .485); add(.3, .03, .9, P.accent, 0, .485, 0);
  for (const z of [-.3, .31]) for (const x of [-.14, .14]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.085, .085, .06, 16).rotateZ(Math.PI / 2), P.dark); w.position.set(x, .09, z); g.add(w); } return g;
}
function crew() { const f = buildVehicles(); f.bus = { size: .62, parts: [bus()] }; for (const v of Object.values(f)) for (const p of v.parts) { p.userData.extra = true; p.visible = false; B.front.add(p); } return f; }
const on3 = (t, s) => { const a = t.along, at = clamp(s, 0, 1) * t.far; let lo = 0, hi = a.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; if (a[m] <= at) lo = m; else hi = m; } const x = clamp((at - a[lo]) / (a[hi] - a[lo] || 1), 0, 1), p = t.path[lo], q = t.path[hi]; return [mix(p[0], q[0], x), mix(p[1], q[1], x), mix(p[2], q[2], x)]; };
/** Put a vehicle on a line at s (0-1). px: its length on the picture. dir -1: driving back. */
function put(kind, t, s, px, dir, grow, H) {
  if (grow <= 0) return; const v = riders[kind], here = on3(t, s), far = B.onScreen(here[0], g.y(here[1]), here[2], 100, H)[2], size = px / B.perUnit(far, H) * v.size * 1.6, gap = v.gap ? v.gap * size / t.size : 0;
  v.parts.forEach((p, i) => { const x = s - dir * i * gap; if (x < 0 || x > 1) return; const e = Math.max(.004, size * .4 / t.size), at = on3(t, x), a = on3(t, x - e), b = on3(t, x + e), nose = new V(b[0] - a[0], g.y(b[1]) - g.y(a[1]), b[2] - a[2]).multiplyScalar(dir).normalize(), up = new V(0, 1, 0).addScaledVector(nose, -nose.y).normalize(); p.visible = true; p.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(nose), up, nose)); p.scale.setScalar(size * Math.min(1, grow)); p.position.set(at[0], g.y(at[1]) + size * (kind === 'plane' ? .12 : .01), at[2]); });
}
const lineOn = (path, along) => { const t = B.addTrack(g, path, along); t.size = path.reduce((s, p, i) => i ? s + Math.hypot(p[0] - path[i - 1][0], p[2] - path[i - 1][2]) : 0, 0); return t; };
// the last part of a flight: in over the edge of the block and down to the airport
function glideIn(from) {
  const [x, z] = P0(), a = o.trip.gate, r = K.rad, dl = (from.lon - a.lon) * r, az = Math.atan2(Math.sin(dl) * Math.cos(from.lat * r), Math.cos(a.lat * r) * Math.sin(from.lat * r) - Math.sin(a.lat * r) * Math.cos(from.lat * r) * Math.cos(dl)), far = Math.min(g.w, g.l) * .62, h = g.hAt(x, z), high = (g.d.high - g.low) * .85, n = 60, path = [], along = [];
  for (let i = 0; i <= n; i++) { const q = 1 - i / n; path.push([x + Math.sin(az) * far * q, h + high * q ** 1.5, z - Math.cos(az) * far * q]); along.push(i); } return lineOn(path, along);
}
const P0 = () => g.fromLatLon(o.trip.gate.lat, o.trip.gate.lon);

/* ---------- the plan ---------- */
function plan(length) {
  const n = o.nights, days = o.d.stops.at(-1).day, day = { out: 1 }; day.ride = 1 + n.gate; day.trek = day.ride + n.base; day.top = day.trek + days - 1; day.back = day.top + n.after; day.home = day.back + n.last; day.all = o.home ? day.home : day.top;
  const hop = l => clamp(1.5 + l.w * .8, 1.7, 3), T = [], outs = legs.slice(0, o.out.length - 1), backs = legs.slice(o.out.length - 1); let t = o.show.title && o.title ? 2.1 : .7; for (const l of outs) { const len = hop(l); T.push([l, t, t + len]); t += len + .35; }
  const a = {}; a.region = t + .1; const flies = outs.at(-1)?.mode === 'plane'; a.land = a.region + .35; a.landed = a.land + (flies ? 1.7 : .5); a.go = a.landed + .55; a.there = a.go + (o.way === 'plane' ? 3.8 : 4.6); a.trek = a.there + .95;
  a.walk = clamp(trek.natural * .66, 14, 27); a.region2 = a.trek + a.walk; if (o.home) { a.go2 = a.region2 + 1; a.back = a.go2 + 2.9; const up = backs[0]?.mode === 'plane'; a.off = a.back + .35; a.away = a.off + (up ? 1.5 : .3); a.globe2 = a.away; t = a.globe2 + .6; for (const l of backs) { const len = hop(l) * .9; T.push([l, t, t + len]); t += len + .3; } a.end = t; } else a.end = a.region2 + .9;
  const natural = a.end + (o.show.summary || o.show.title && o.title ? 4.9 : 2.4), k = length ? length / natural : 1; for (const q in a) a[q] *= k; for (const [l, x, y] of T) { l.t0 = x * k; l.t1 = y * k; } return { ...a, k, T: natural * k, natural, day, outs, backs, flies };
}
film.set = opts => {
  o = opts; const R = o.route, C = o.trip; riders ??= crew(); trek.set({ route: R, d: o.d, title: '', sub: '', from: null, mode: 'plane', camera: 'follow', dawn: !!R.dawn && o.dawn, miles: o.miles, stops: o.d.stops.map(s => ({ name: s.name, on: s.kind !== 'm' })), length: 0, foot: o.show.line ? ribbonHeight : null, show: { title: false, names: o.show.names, heights: o.show.heights, profile: false, distance: false, days: false, flags: false, clouds: o.show.clouds, summary: false } });
  const list = [...o.out.slice(1).map((s, i) => ({ from: o.out[i].city, to: s.city, mode: s.mode })), ...(o.home ? o.back.map((s, i) => ({ from: i ? o.back[i - 1].city : C.gate, to: s.city, mode: s.mode })) : [])], key = JSON.stringify([C.trek, list.map(l => [l.from.lat, l.from.lon, l.to.lat, l.to.lon, l.mode])]);
  if (key !== flown) { flown = key; const [sea, ground, side] = R.globe; K.paint({ name: 'Trip', bg: R.sky[0], glow: R.sky[1], sea, grid: sea, land: ground, side, border: side, hot: R.trail, route: R.trail, dash: '#ffffff', ink: R.sign, paper: R.signInk, halo: R.sky[1], plane: '#ffffff' }); group = K.newGroup(group); fleet?.remove(); fleet = K.newFleet({ accent: R.sign, body: '#ffffff' }); legs = K.makeLegs(list, group, { route: R.trail, dash: '#ffffff', edge: R.casing }); pins = []; for (const c of [...o.out.map(s => s.city), ...(o.home ? o.back.map(s => s.city) : [])]) if (!pins.some(p => same(p.s, c))) pins.push(K.makePin(c, group, { color: same(c, C.gate) && R.trail !== '#ffffff' ? R.trail : R.sign })); K.puffs(legs.flatMap(l => l.some), clamp(Math.min(...legs.map(l => l.w)) * .1, .006, .024)); }
  const from = o.out.at(-2)?.city, to = o.home && o.back[0]?.city, id = JSON.stringify([C.trek, from?.lat, from?.lon, to?.lat, to?.lon]);
  if (built !== id) { built = id; B.drop(g); g = B.build({ ...R, ex: C.ex, every: C.every, snow: C.snow || 0, streaks: 0, water: C.water || R.water }, o.r); tracks = {}; for (const [m, w] of Object.entries(o.r.ways)) tracks[m] = lineOn(m === 'plane' ? over(w) : g.lineOf(w), w.along); g.path = Object.values(tracks).flatMap(t => t.path); B.makeClouds(g, 6); land = from ? glideIn(from) : null; off = to ? glideIn(to) : null; }
  P = plan(0); film.natural = Math.round(P.natural); film.least = Math.ceil(P.natural * .55); if (o.length) P = plan(o.length); film.duration = o.length || P.natural; const walk = P.region2 - P.trek; trek.set({ ...trek.opts, length: walk }); sides.clear();
  const out = tracks[WAYS[o.way].line], back = tracks[WAYS[o.wayBack].line], km = {}, add = (m, x) => { km[m] = (km[m] || 0) + x; }; for (const l of legs) add(l.mode, l.km); add(o.way, out.far / 1000); if (o.home) add(o.wayBack, back.far / 1000); P.km = km;
  const on = Object.keys(km).filter(m => m !== 'plane'), names = { train: 'train', bus: 'bus', car: 'car', ship: 'ship' }; film.facts = [[String(P.day.all), P.day.all > 1 ? 'days' : 'day'], ...(km.plane ? [[dist(km.plane), 'flown']] : []), ...(on.length ? [[dist(on.reduce((s, m) => s + km[m], 0)), 'by ' + on.map(m => names[m]).join(' and ')]] : []), [S.far(o.d.dist, o.miles), 'on foot']];
  const tt = trek.timing, ride = (m, a, b) => ({ t0: a, t1: b, mode: WAYS[m].sound, side: 1 }); film.timing = { T: film.duration, legs: [...P.outs.map(l => ({ t0: l.t0, t1: l.t1, mode: l.mode, side: l.side })), ride(o.way, P.go, P.there), ...(o.home ? [ride(o.wayBack, P.go2, P.back), ...P.backs.map(l => ({ t0: l.t0, t1: l.t1, mode: l.mode, side: l.side }))] : [])], walk: tt.walk.map(w => ({ ...w, t0: w.t0 + P.trek, t1: w.t1 + P.trek })), pings: [{ t: P.landed, step: 0, vol: .2 }, { t: P.there, step: 2, vol: .22 }, ...tt.pings.map(p => ({ ...p, t: p.t + P.trek })), ...(o.home && P.backs.length ? [{ t: P.backs.at(-1).t1, step: 4, vol: .26 }] : [])].filter(p => p.t < film.duration - .2) };
  P.parts = parts();
};
// a small plane keeps clear of the hills under it
function over(w) { const p = g.lineOf(w), n = p.length - 1, a = p[0][1], b = p[n][1]; let up = 1500; p.forEach(([, h], i) => { const s = i / n; if (s > .1 && s < .9) up = Math.max(up, (h + 500 - mix(a, b, s)) / Math.sin(Math.PI * s)); }); return p.map(([x, , z], i) => [x, mix(a, b, i / n) + up * Math.sin(Math.PI * i / n), z]); }
/** A moment when the title stands clear, and the start of each stage, for the page. */
film.titleAt = 1.4; film.stages = () => ({ out: P.outs[0]?.t0 ?? 0, ride: P.go + .6, trek: P.trek + 5 * P.k, back: o.home ? P.go2 + .6 : P.end, home: o.home ? P.backs[0]?.t0 ?? P.end : P.end, end: film.duration }); film.day = () => P.day;

/* ---------- the globe ---------- */
const span = list => { const f = list.reduce((s, q) => s.add(q), new V()).normalize(); return { f, reach: Math.max(...list.map(q => q.angleTo(f)), .12) }; };
function globe(t, c, back) {
  const W = c.canvas.width, H = c.canvas.height, wide = W > H * 1.2, tall = W < H * .8, set = back ? P.backs : P.outs, k = P.k, gate = K.ll(o.trip.gate.lat, o.trip.gate.lon), i = Math.max(0, set.findLastIndex(l => t >= l.t0 - .15)), l = set[i], raw = x => { const j = Math.max(0, set.findLastIndex(q => x >= q.t0 - .15)), q = set[j]; if (!q) return { f: gate, d: 1 }; return { f: K.slerp(q.mid, q.dir(smooth((x - q.t0) / (q.t1 - q.t0))), .4), d: K.fit(q.reach, .62) }; };
  const near = { f: gate, d: .5, tilt: K.lean(.5) }, title = !back && o.show.title && o.title ? 1 - ramp(t, 1.5 * k, 2.6 * k) : 0; let q = { ...K.glide(raw, t, .7), ox: wide ? .07 : 0, oy: tall ? 0 : -.03 }; if (l) q = K.keepInView(q, l.dir(smooth((t - l.t0) / (l.t1 - l.t0)))); q.tilt = K.lean(q.d); const far = Math.max(q.d * 1.12, tall ? 3.3 : 2.7); q = K.blendPose(q, { ...q, d: far, tilt: K.lean(far), ox: 0, oy: tall ? .08 : wide ? .3 : .24 }, title);
  if (!back) q = K.blendPose(q, near, ramp(t, P.region - 1.1 * k, P.region + .5 * k)); else { q = K.blendPose(near, q, ramp(t, P.globe2 + .2 * k, P.globe2 + 1.4 * k)); const all = span(legs.flatMap(z => z.some)), e = ramp(t, P.end - .3 * k, P.end + 1.4 * k), end = closingPose(all, W, H); q = K.blendPose(q, end, e); }
  const mid = K.aim(q, W, H); legs.forEach((z, j) => { const mine = set.includes(z), before = back && P.outs.includes(z), p = before ? 1 : mine ? smooth((t - z.t0) / (z.t1 - z.t0)) : 0; K.drawLeg(z, p, q.d, { dashes: mine && z === l && t < z.t1, thick: before ? .7 : 1, visible: before ? t > P.end - 1 * k : mine, opacity: before ? ramp(t, P.end - 1 * k, P.end) : 1 }); });
  fleet.hide(); if (l) K.drive(fleet, l, smooth((t - l.t0) / (l.t1 - l.t0)), ramp(t, l.t0 - .25, l.t0) * (1 - ramp(t, l.t1 + .05, l.t1 + .3)), q.d, t); const seen = pins.map(p => { const at = [...P.outs, ...P.backs].filter(z => back || P.outs.includes(z)); return back ? 1 : at.some(z => same(z.from, p.s) || same(z.to, p.s)) ? K.pop(t, same(p.s, o.out[0].city) ? .2 : Math.max(.3, (P.outs.find(z => same(z.to, p.s))?.t0 ?? 0) - .3)) : 0; }); pins.forEach((p, j) => p.set(q.d, seen[j])); K.driftClouds(o.show.clouds, t);
  const item = p => ({ name: p.s.name, sub: p.s.country, iso: o.show.flags ? p.s.iso : undefined, at: K.toScreen(p.head(), W, H) }), key = [W, H, back].join(); if (!sides.has(key)) { const save = { ...q }; if (back) { sides.set(key, []); globeAim(P.T, W, H); } sides.set(key, pickSides(pins.map(item), W, H, 230)); K.aim(save, W, H); }
  K.compose(c, mid, { skip: true }); if (o.show.names) labels(c, pins.map((p, j) => ({ ...item(p), how: sides.get(key)[j] || 'up', k: clamp(seen[j], 0, 1) * K.facing(p.p, q.d) * (1 - title * .999) })), [], o.show.line ? 215 : 20); return K.toScreen(gate.clone().multiplyScalar(K.TOP), W, H);
}
const closingPose = (all, W, H) => { const wide = W > H * 1.2, tall = W < H * .8, d = Math.max(K.fit(all.reach, .6) * 1.1, wide ? 2.95 : 3.3); return { f: all.f, d, tilt: K.lean(d) * .5, ox: wide ? .2 : 0, oy: wide ? -.05 : tall ? .1 : .13 }; };
function globeAim(t, W, H) { K.aim(closingPose(span(legs.flatMap(z => z.some)), W, H), W, H); }

/* ---------- the land between ---------- */
const swing = (t, back) => { const a = back ? P.region2 : P.region, b = back ? P.end : P.trek; return (t - (a + b) / 2) / (b - a) * 16; };
const riding = (t, back) => back ? 1 - smooth((t - P.go2) / (P.back - P.go2)) : smooth((t - P.go) / (P.there - P.go));
function regionPose(t, back, W, H) {
  const C = o.trip, tr = tracks[WAYS[back ? o.wayBack : o.way].line], near = C.near * g.S / (2 * TAN), tall = W < H * .8, k = P.k, foot = o.show.line ? 1 - ribbonHeight(W, H) / H - .02 : .97, n = 20, dt = 2 / n; let w = 0, x = 0, y = 0, z = 0;
  for (let i = Math.ceil((t - 1) / dt); i * dt < t + 1; i++) { const e = Math.cos((i * dt - t) * Math.PI / 2) ** 2; if (e < 1e-9) continue; const p = on3(tr, riding(i * dt, back)); x += p[0] * e; y += g.y(g.hAt(p[0], p[2])) * e; z += p[2] * e; w += e; }
  const mid = on3(tr, .5), pull = .22, follow = { x: mix(x / w, mid[0], pull), y: y / w, z: mix(z / w, mid[2], pull), dist: near, yaw: C.look + swing(t, back), pitch: 35, oy: -.02 }, wide = yaw => B.fitBlock(g, { x: 0, y: 0, z: 0, yaw, pitch: 36 }, W, H, { t: .12, b: foot }), blend = trek.blend;
  if (!back) return blend(wide(C.wide[tall ? 1 : 0] + (t - P.region) * 3), follow, ramp(t, P.region + .5 * k, P.go + .3 * k));
  if (o.home) return blend(follow, wide(C.wide[tall ? 1 : 0] + (t - P.back) * 3), ramp(t, P.back - .5 * k, P.away + .2 * k));
  const q = S.closingPlan(cap, o.show.title ? o.title : '', o.show.summary ? film.facts : []); return B.fitBlock(g, { x: 0, y: 0, z: 0, yaw: C.wide[tall ? 1 : 0] + (t - P.end) * 3, pitch: 33 }, W, H, q.side ? { l: .4, r: .985, t: .14, b: foot } : { t: q.h / H + .06, b: foot });
}
let cap = null;
function region(t, c, back) {
  cap = c; const W = c.canvas.width, H = c.canvas.height, u = unit(c), R = o.route, k = P.k, way = back ? o.wayBack : o.way, tr = tracks[WAYS[way].line], s = back && !o.home ? 1 : riding(t, back); B.setRise(g, 1); B.aim(regionPose(t, back, W, H), W, H); if (!back) B.setRise(g, mix(.03, 1, ramp(t, P.region + .1 * k, P.region + 1.3 * k)));
  const a = R.look + 0, L = { sun: sunAt(o.trip.look + 242, 40), amb: [.62, .65, .73], beam: [.5, .47, .38] }; void a; const go = back ? P.go2 : P.go, stop = back ? P.back : P.there, rides = !back || o.home;
  B.picture(c, g, { track: tr, light: L, walked: back ? 1 : s, ahead: back ? 0 : ramp(t, P.landed - .2 * k, P.go), line: 9, dash: Math.round(tr.far / 1000 / o.trip.near * 15), clouds: o.show.clouds ? .75 : 0, t, lamp: 0, front: () => {
    if (rides) put(way, tr, s, (way === 'plane' ? 135 : 112) * u, back ? -1 : 1, K.pop(t, go - .45 * k, .4) * (1 - ramp(t, stop + .35 * k, stop + .7 * k)), H);
    if (!back && P.flies && land && t < P.landed + .4 * k) { const x = clamp((t - P.land) / (P.landed - P.land), 0, 1); put('plane', land, 1 - (1 - x) ** 1.7, 135 * u, 1, 1 - ramp(t, P.landed + .05 * k, P.landed + .35 * k), H); }
    if (back && o.home && off && P.backs[0]?.mode === 'plane' && t > P.off - .3 * k) { const x = clamp((t - P.off) / (P.away + .6 * k - P.off), 0, 1); put('plane', off, 1 - x ** 1.7, 135 * u, -1, K.pop(t, P.off - .3 * k, .3), H); } return true; } });
  const spot = i => { const p = on3(tr, i); return B.onScreen(p[0], g.y(g.hAt(p[0], p[2])), p[2], W, H); }, G = spot(0), E = spot(1), look = { fill: R.sign, ink: R.signInk };
  if (o.show.names) { for (const q of [G, E]) { const z = back ? 1 : ramp(t, P.land + .4 * k, P.landed); c.globalAlpha = z; c.fillStyle = R.sign; c.beginPath(); c.arc(q[0], q[1], 13 * u, 0, 7); c.fill(); c.fillStyle = R.signInk; c.beginPath(); c.arc(q[0], q[1], 6.5 * u, 0, 7); c.fill(); c.globalAlpha = 1; } const h = i => o.show.heights ? S.high(i ? tr.path.at(-1)[1] : tr.path[0][1], o.miles) : ''; const show = (q, name, kind, i, t0, t1) => { const z = K.pop(t, t0, .5) * (1 - ramp(t, t1, t1 + .35)); if (z > .01) { const f = { name, sub: h(i), kind }, m = S.seat(c, f, q[0], q[1], 175 * u, u); S.sign(c, f, { x: q[0], y: q[1], side: m.side, pole: m.pole, k: z, u: m.u, ...look }); } };
    if (!back) { show(G, o.trip.gate.name, 's', 0, P.landed - .3 * k, P.go + 1 * k); show(E, o.trip.base.name, 'h', 1, P.there - .5 * k, 1e9); } else if (o.home) { show(E, o.trip.base.name, 'h', 1, P.region2, P.go2 + .5 * k); show(G, o.trip.gate.name, 's', 0, P.back - .4 * k, 1e9); } else { show(E, o.trip.base.name, 'h', 1, P.end + .2, 1e9); show(G, o.trip.gate.name, 's', 0, P.end + .35, 1e9); } }
  return { gate: G, base: E };
}
const sunAt = (az, el) => { const a = az * K.rad, e = el * K.rad; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; };

/* ---------- all together ---------- */
function sky(c) { const H = c.canvas.height, q = c.createLinearGradient(0, 0, 0, H); q.addColorStop(0, o.route.sky[0]); q.addColorStop(1, o.route.sky[1]); c.globalAlpha = 1; c.fillStyle = q; c.fillRect(0, 0, c.canvas.width, H); }
function parts() { // the line along the foot: how wide each stage is, and what is drawn there
  const name = (a, b) => b > a ? `Days ${a} to ${b}` : `Day ${a}`, few = (a, n) => Array.from({ length: n + 1 }, (_, i) => a[Math.round(i / n * (a.length - 1))]), D = P.day, land = way => way === 'plane' ? null : few(tracks[WAYS[way].line].path.map(p => p[1]), 60), mode = l => WAYS[l?.mode]?.icon || WAYS.plane.icon, fly = set => Math.min(.12 + .05 * (Math.max(1, set.length) - 1), .22);
  const list = [{ wide: fly(P.outs), arcs: Math.max(1, P.outs.length), icon: mode(P.outs[0]), words: name(1, 1) }, { wide: .12, arcs: o.way === 'plane' ? 1 : 0, land: land(o.way), icon: WAYS[o.way].icon, words: name(D.ride, D.ride) }, { wide: .46, arcs: 0, land: few(o.d.alt, 260), icon: BOOT, words: name(D.trek, D.top) }];
  if (o.home) list.push({ wide: .12, arcs: o.wayBack === 'plane' ? 1 : 0, land: land(o.wayBack)?.reverse(), icon: WAYS[o.wayBack].icon, words: name(D.back, D.back) }, { wide: fly(P.backs), arcs: Math.max(1, P.backs.length), icon: mode(P.backs[0]), words: name(D.home, D.home) }); const sum = list.reduce((s, p) => s + p.wide, 0); let x = 0; for (const p of list) { p.x0 = x; x += p.wide / sum; p.x1 = x; } return list;
}
function progress(t) { // where the dot is on that line, 0-1
  const L = P.parts, at = (i, f) => mix(L[i].x0, L[i].x1, clamp(f, 0, 1)), hops = set => { if (!set.length) return 1; let s = 0; for (const l of set) s += smooth((t - l.t0) / (l.t1 - l.t0)); return s / set.length; }; if (t < P.landed) return at(0, hops(P.outs)); if (t < P.trek + .2) return at(1, riding(t, false)); if (t < P.region2 || !o.home) return at(2, trek.at(clamp(t - P.trek, 0, P.region2 - P.trek)).s); return t < P.off ? at(3, 1 - riding(t, true)) : at(4, hops(P.backs));
}
const monthDay = n => { const d = new Date(o.start + 'T12:00:00'); d.setDate(d.getDate() + n - 1); return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]} ${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]}`; };
function state(t) { // the day, and how far by what
  const D = P.day, sum = (set, x) => set.reduce((s, l) => s + l.km * smooth((x - l.t0) / (l.t1 - l.t0)), 0), fly = [...P.outs, ...(o.home ? P.backs : [])], air = `${dist(sum(fly.filter(l => l.mode === 'plane'), t))} flown`;
  if (t < P.landed + .2) return [D.out, air]; if (t < P.trek + .5) return [t < P.go - .3 && D.ride > 1 && t < P.landed + .3 ? D.out : D.ride, `${dist(tracks[WAYS[o.way].line].far / 1000 * riding(t, false))} ${WAYS[o.way].by}`];
  if (t < P.region2 + .4) { const q = trek.at(t - P.trek); return [D.trek + q.day - 1, `${S.far(q.km, o.miles)} on foot`]; } if (!o.home) return [D.top, `${S.far(o.d.dist, o.miles)} on foot`]; if (t < P.off) return [D.back, `${dist(tracks[WAYS[o.wayBack].line].far / 1000 * (1 - riding(t, true)))} ${WAYS[o.wayBack].by}`]; return [D.home, air];
}
film.page = t => t > P.trek + .5 && t < P.region2 ? trek.page(t - P.trek) : { bg: o.route.sky[0], ink: o.route.ink };
film.render = (t, c) => {
  const W = c.canvas.width, H = c.canvas.height, u = unit(c), R = o.route, k = P.k, len = IRIS * Math.min(1, k), full = Math.hypot(W, H) * 1.04, ease = x => x * x * (3 - 2 * x), walk = P.region2 - P.trek;
  const round = (at, r, f) => { c.save(); c.beginPath(); c.arc(at[0], at[1], r + 12 * u, 0, 7); c.fillStyle = R.trail; c.fill(); c.beginPath(); c.arc(at[0], at[1], r, 0, 7); c.clip(); f(); c.restore(); }, hike = x => trek.render(clamp(x, 0, walk), c); sky(c);
  if (t < P.region) globe(t, c, false);
  else if (t < P.region + len) { const at = globe(t, c, false); round(at, full * ease((t - P.region) / len), () => { sky(c); region(t, c, false); }); }
  else if (t < P.trek) region(t, c, false);
  else if (t < P.trek + len) { const at = region(t, c, false).base; round(at, full * ease((t - P.trek) / len), () => hike(t - P.trek)); }
  else if (t < P.region2) hike(t - P.trek);
  else if (t < P.region2 + len) { const at = region(t, c, true).base; round(at, full * ease(1 - (t - P.region2) / len), () => hike(walk)); }
  else if (!o.home || t < P.globe2) region(t, c, true);
  else if (t < P.globe2 + len) { const at = globe(t, c, true); round(at, full * ease(1 - (t - P.globe2) / len), () => { sky(c); region(t, c, true); }); }
  else globe(t, c, true);
  const inn = ramp(t, (o.show.title && o.title ? 1.6 : .1) * k, (o.show.title && o.title ? 2.3 : .7) * k), out = ramp(t, P.end - .1 * k, P.end + .5 * k), look = { fill: R.sign, ink: R.signInk }; if (o.show.line) ribbon(c, P.parts, progress(t), inn, { fill: R.foot, done: R.trail === '#c20f2f' ? '#e2425c' : R.trail, ink: '#ffffff', tag: o.show.heights && t > P.trek + len && t < P.region2 ? S.high(trek.at(t - P.trek).alt, o.miles) : '' });
  const [day, km] = state(t), rows = [...(o.show.days ? [[`Day ${day}`, `Day ${P.day.all}`], ...(o.start ? [[monthDay(day), 'Wed 28 May']] : [])] : []), ...(o.show.distance ? [[km, km.replace(/\d/g, '8')]] : [])]; if (rows.length) S.edge(c, rows, (o.show.title && o.title ? ramp(t, 2.2 * k, 2.75 * k) : inn) * (1 - out), look); // the title leaves first
  if (o.show.title && o.title && t < 2.8 * k) S.opening(c, { words: o.title, sub: o.sub, flags: o.show.flags ? [...new Set([o.trip.gate.iso.toLowerCase(), ...R.flags])] : [], ink: R.ink, x: (t - .1) / k, off: ramp(t, 1.7 * k, 2.3 * k) });
  if (t > P.end && (o.show.summary || o.show.title && o.title)) S.closing(c, { words: o.show.title ? o.title : '', facts: o.show.summary ? film.facts : [], ink: R.ink, x: (t - P.end - .6 * k) / k });
};
