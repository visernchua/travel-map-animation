/* Two paths meet. Each traveller is an ink: a disc of their colour printed on a paper globe. The gap between their names is the distance between them.
   When they arrive the discs lie on top of each other, the gap shuts, and the third colour that makes floods the picture.
   film.set(options) builds the geometry, film.words(options) changes lettering and switches only, film.plan(seconds) makes the timetable. render(t) is pure. */
import * as K from '../globe.js';
import { labels, labelSize, pickSides, unit } from '../draw.js';
import { inkOn, overprint, shade, PAIRS, lookOf } from './looks.js';
import { layout, drawBand, drawCard } from './lettering.js';
const { THREE, V, clamp, mix, ramp, smooth, rad } = K;
const TAN = Math.tan(16 * rad), Y = new V(0, 1, 0), KM = 6371, PAUSE = .5;
export const film = { duration: 24, least: 10, timing: null, natural: 24, ready: false, legs: [], trips: [] };
let o, group, fleets = [], caps = [], grounds = [], rings = [], lifts = [], legs = [], trips = [], onward = null, pins = [], P = null, plan = null, side = [0, 1], turns = [], look, colors, shots = new Map(), sides = null, land = null, ext = .5, heart = new V(0, 0, 1);
const same = (a, b) => a && b && Math.abs(a.lat - b.lat) < .01 && Math.abs(a.lon - b.lon) < .01;
const dirOf = c => K.ll(c.lat, c.lon);
const ease = x => { x = clamp(x, 0, 1); return .72 * smooth(x) + .28 * x; }; // never quite still, so the number keeps moving
const wish = l => 1.8 + 3.4 * Math.sqrt(l.w); // seconds a leg would like: long ones take longer, but not in proportion

/* ---------- discs printed on the ground ---------- */
const disc = (() => { const R = 48, S = 96, q = [], idx = []; for (let i = 0; i <= R; i++) for (let j = 0; j <= S; j++) q.push(i / R, j / S * Math.PI * 2, 0); for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * (S + 1) + j, b = a + S + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(idx); return g; })();
/** A flat disc or ring on the globe that multiplies what lies under it, like ink on paper. set(centre, inner, outer: angles, colour, height). */
function makeDisc(paper = false) { // paper: a pale ground that covers instead, laid under the ink so it prints clean over the sea
  const m = new THREE.Mesh(disc.clone(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: paper ? THREE.SrcAlphaFactor : THREE.DstColorFactor, blendDst: paper ? THREE.OneMinusSrcAlphaFactor : THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { n: { value: new V(0, 0, 1) }, x: { value: new V(1, 0, 0) }, y: { value: new V(0, 1, 0) }, r0: { value: 0 }, r1: { value: .1 }, h: { value: 1 }, c: { value: new V(1, 1, 1) }, o: { value: 1 } },
    vertexShader: 'uniform vec3 n,x,y;uniform float r0,r1,h;void main(){float a=mix(r0,r1,position.x);vec3 p=(cos(a)*n+sin(a)*(cos(position.y)*x+sin(position.y)*y))*h;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: 'uniform vec3 c;uniform float o;void main(){gl_FragColor=vec4(c,o);}' }));
  m.frustumCulled = false; m.renderOrder = paper ? -2 : -1; group.add(m); const u = m.material.uniforms;
  return { hide() { m.visible = false; }, set(n, r0, r1, color, h, o = 1) { m.visible = r1 > 0 && o > 0 && (paper || color !== '#ffffff'); u.o.value = o; if (!m.visible) return; const x = Math.abs(n.y) < .9 ? Y.clone().cross(n).normalize() : new V(1, 0, 0).cross(n).normalize(); u.n.value.copy(n); u.x.value.copy(x); u.y.value.copy(n).cross(x); u.r0.value = r0; u.r1.value = r1; u.h.value = h; u.c.value.set(...[1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255)); } };
}

/* ---------- setting up ---------- */
/** options: { a, b: { name, color, from, stops: [{ city, mode }], mode }, place, onward: { city, mode } | null, pair, title, date, message, km, miles, cities, flags, clouds, card } */
film.set = opts => {
  o = opts; const pair = PAIRS[o.pair] || PAIRS.candy, own = o.a.color === pair.a && o.b.color === pair.b; colors = { a: o.a.color, b: o.b.color, mix: own ? pair.mix : overprint(o.a.color, o.b.color), ink: pair.ink, paper: pair.paper };
  colors.list = [colors.a, colors.b, colors.mix]; look = lookOf({ ...pair, ...colors }); K.paint(look); K.G.halo.visible = false; film.colors = colors;
  group = K.newGroup(group); fleets.forEach(f => f.remove()); fleets = colors.list.map(c => K.newFleet({ accent: shade(c, .82), body: '#ffffff' }));
  const list = [], add = (pts, modes, who) => { for (let i = 1; i < pts.length; i++) if (!same(pts[i - 1], pts[i])) list.push({ from: pts[i - 1], to: pts[i], mode: modes[i - 1], who, color: colors.list[who] }); };
  [o.a, o.b].forEach((q, who) => { const row = [[q.from], ...q.stops.map(s => [s.city, s.mode]), [o.place, q.mode]].filter(r => r[0]); add(row.map(r => r[0]), row.slice(1).map(r => r[1]), who); });
  film.ready = !!(o.a.from && o.b.from && o.place); if (film.ready && o.onward?.city) add([o.place, o.onward.city], [o.onward.mode], 2);
  legs = film.legs = K.makeLegs(list, group, { edge: '#000000', dash: colors.ink }); for (const l of legs) l.edge.material.uniforms.a.value.set(shade(colors.list[l.who], .6));
  trips = film.trips = [o.a, o.b].map((q, who) => ({ who, legs: legs.filter(l => l.who === who), home: dirOf(q.from || o.place || { lat: 10, lon: 20 }) })); onward = legs.find(l => l.who === 2) || null; P = o.place ? dirOf(o.place) : null;
  // A pin for each place once; the meeting place wins over a start or a stop in the same city.
  pins = []; const pin = (city, kind, who) => { if (!city || pins.some(p => same(p.city, city))) return; const g = K.makePin(city, group, { color: kind === 'meet' ? colors.ink : colors.list[who], stem: colors.ink, size: kind === 'stop' ? .8 : 1 }); pins.push({ g, city, kind, who, p: g.p }); };
  pin(o.place, 'meet', 2); pin(o.a.from, 'start', 0); pin(o.b.from, 'start', 1); [o.a, o.b].forEach((q, who) => q.stops.forEach(s => pin(s.city, 'stop', who))); if (onward) pin(o.onward.city, 'on', 2);
  // Home countries wear the traveller's colour; the country they meet in waits for the third.
  lifts = []; const at = [o.a.from, o.b.from, o.place].map(c => c ? K.countryOf(c) : -1); land = at[2] >= 0 && P ? spread(at[2]) : null;
  if (at[2] >= 0) lifts.push({ g: K.makeLift(at[2], group), color: colors.mix, meet: true }); [0, 1].forEach(i => { if (at[i] >= 0 && at[i] !== at[2] && at[0] !== at[1]) lifts.push({ g: K.makeLift(at[i], group), color: colors.list[i] }); });
  caps = [0, 1, 2].map(() => makeDisc()); grounds = [0, 1, 2].map(() => makeDisc(true)); rings = [0, 1, 2].map(() => makeDisc());
  const all = [...legs.flatMap(l => l.some), ...pins.map(p => p.p)]; ext = 0; for (const a of all) for (const b of all) ext = Math.max(ext, a.angleTo(b)); heart = all.length ? all.reduce((s, q) => s.add(q), new V()).normalize() : heart; K.puffs(all, clamp(ext * .035, .009, .032));
  film.plan(film.duration);
};
/** Lettering and switches only; the globe stays as it is. */
film.words = opts => { o = { ...o, ...opts }; shots.clear(); sides = null; };

/** The middle and the reach of the piece of land the meeting place is on. */
function spread(i) {
  let best = 9, pts = null; for (const poly of K.countryInfo(i).shape) { const v = poly[0].map(([x, y]) => K.ll(y, x)), d = Math.min(...v.map(q => q.angleTo(P))); if (d < best) { best = d; pts = v; } }
  const mid = pts.reduce((s, q) => s.add(q), new V()).normalize(); return { mid, reach: Math.max(...pts.map(q => q.angleTo(mid))) };
}

/* ---------- timetable ---------- */
film.plan = T => {
  film.duration = T; shots.clear(); sides = null; const need = trips.map(q => q.legs.reduce((s, l) => s + wish(l), 0) + Math.max(0, q.legs.length - 1) * PAUSE), most = Math.max(...need, 2), n = { intro: 1.7, meet: 3.4, on: onward ? wish(onward) + .5 : 0, card: o.card ? 6.6 : 3.4 };
  const want = n.intro + most + n.meet + n.on + n.card, k = T / want; film.natural = film.ready ? clamp(Math.round(want), 15, 40) : 12; film.least = onward ? 12 : 10;
  if (!film.ready) { plan = { T, intro: 2.4, said: 5, tm: 1e6, t1: 1e6, tOn: 1e6, tc: 1e6, most: 0 }; film.timing = { T, legs: [], pings: [] }; return; }
  const intro = clamp(n.intro * k, 1, 2.6), meet = clamp(n.meet * k, 2, 3.8), on = onward ? clamp(n.on * k, 1.8, 14) : 0, card = clamp(n.card * k, 2.8, 9), trav = T - intro - meet - on - card, tm = intro + trav;
  trips.forEach((q, i) => { if (!q.legs.length) { q.t0 = tm; return; } const span = trav * clamp(need[i] / most, Math.min(1, 2.2 / trav), 1), s = span / need[i]; let t = q.t0 = tm - span; q.legs.forEach((l, j) => { l.t0 = t; l.t1 = t + wish(l) * s; t = l.t1 + PAUSE * s; }); });
  plan = { T, intro, said: Math.max(1.9, intro + Math.min(1.1, trav * .2)), trav, tm, t1: tm + clamp(meet * .3, .7, 1.05), tOn: tm + meet, tc: tm + meet + on, most };
  if (onward) { onward.t0 = plan.tOn; onward.t1 = plan.tc - .2; }
  plan.far = 0; for (let i = 0; i <= 240; i++) plan.far = Math.max(plan.far, gap(tm * i / 240)); film.plan.now = plan; sort();
  // Sound: two of the same kind at once are one sound, so join them.
  const joined = []; for (const mode of ['plane', 'train', 'car', 'ship']) for (const l of legs.filter(x => x.mode === mode).sort((a, b) => a.t0 - b.t0)) { const w = joined.at(-1); if (w && w.mode === mode && l.t0 < w.t1 + .3) w.t1 = Math.max(w.t1, l.t1); else joined.push({ t0: l.t0, t1: l.t1, mode, side: l.side }); }
  const stops = trips.flatMap(q => q.legs.slice(0, -1).map(l => ({ t: l.t1, step: 1, vol: .16 }))), end = T - 1.8;
  film.timing = { T, legs: joined.sort((a, b) => a.t0 - b.t0), pings: [...stops, { t: tm, step: 5, vol: .34 }, { t: tm + .02, step: 7, vol: .2 }, { t: plan.t1, step: 8, vol: .3 }, { t: plan.t1 + .16, step: 9, vol: .26 }, { t: plan.t1 + .32, step: 10, vol: .24 }, ...(onward ? [{ t: onward.t1, step: 6, vol: .24 }] : [])].filter(p => p.t < end).sort((a, b) => a.t - b.t) };
};

/** Where traveller i is at second t: { l: the leg, p: how far along, dir }. */
function where(i, t) {
  const q = trips[i], n = q.legs.length; if (!n) return { l: null, p: 0, dir: q.home }; let k = 0; while (k < n - 1 && t >= q.legs[k + 1].t0) k++;
  const l = q.legs[k], p = film.ready ? ease((t - l.t0) / (l.t1 - l.t0)) : 0; return { l, k, p, dir: l.dir(p), next: q.legs[k + 1] };
}
const gap = t => { const a = where(0, t).dir.angleTo(where(1, t).dir); return a < 1e-5 ? 0 : a * KM; };
/** Kilometres between them at second t. */
film.gap = t => gap(Math.min(t, plan.tm));

/** Whoever is further west goes on the left, judged when both first fit on one side of the globe. If long detours pull them apart again, each later split gets its own order,
    so nobody has to cross the seam: turns lists [from, to, swapped] in seconds. */
function sort() {
  side = [0, 1]; turns = []; if (!film.ready) return; const n = 400, at = i => plan.tm * i / n, look = i => { const a = where(0, at(i)).dir, b = where(1, at(i)).dir, w = a.angleTo(b), v = w > 1e-3 && w < 3.1 ? Y.clone().cross(a.clone().add(b)).normalize().dot(b.clone().sub(a)) : 0; return { w, v }; }, all = Array.from({ length: n + 1 }, (_, i) => look(i));
  const first = all.find(q => q.w < 1.74 && Math.abs(q.v) > .02); if (first && first.v < 0) side = [1, 0];
  for (let i = 1; i <= n; i++) if (all[i].w > 1.74 && all[i - 1].w <= 1.74) { let j = i; while (j < n && all[j].w > 1.74) j++; turns.push([at(i) - 1, at(j) + 1, (all[j].v < 0) !== (side[0] === 1)]); }
}
const halves = t => turns.some(([a, b, swap]) => swap && t > a && t < b) ? [side[1], side[0]] : side;

/* ---------- camera ---------- */
const reachD = (a, px, short) => Math.sin(a) / (TAN * px / (short / 2)) - (1 - Math.cos(a)), ballD = (px, short) => 1 / Math.sin(Math.atan(TAN * px / (short / 2))) - 1;
/** Would point q be inside ± X, ± Y pixels, and on the near side, seen from distance d above f? The same sums as globe.js's aim(), without moving the camera. */
function holds(q, f, up, d, X, Yy, F) {
  const fwd = up.clone().addScaledVector(f, -up.dot(f)).normalize(), t = K.lean(d), cam = f.clone().multiplyScalar(1 + Math.cos(t) * d).addScaledVector(fwd, -Math.sin(t) * d), v = q.clone().sub(cam), z = v.dot(f) * -Math.cos(t) + v.dot(fwd) * Math.sin(t), k = F.short / 2 / TAN / z;
  return z > 0 && q.dot(cam) > q.length() ** 2 + .05 * d && Math.abs(v.dot(fwd.clone().cross(f)) * k) <= X && Math.abs((v.dot(f) * Math.sin(t) + v.dot(fwd) * Math.cos(t)) * k) <= Yy;
}
/** Where traveller i's vehicle really is, which for a plane is well above the ground. */
const air = (i, t) => { const n = where(i, t); return n.dir.clone().multiplyScalar(n.l ? n.l.rise(n.p) : K.TOP); };
/** The plan for one moment before they meet: where each half looks (l, r), which way is up, and how far away the camera is. */
function look2(t, F) {
  const [i, j] = halves(t), a = where(i, t).dir, b = where(j, t).dir, w = a.angleTo(b), M = a.clone().add(b); if (P) M.addScaledVector(P, .03); M.normalize();
  const n = K.north(M), across = b.clone().sub(a); across.addScaledVector(M, -across.dot(M)); let turn = 0, tilt = 0;
  if (across.length() > 1e-4) { across.normalize(); const up = M.clone().cross(across); let psi = Math.atan2(n.clone().cross(up).dot(M), n.dot(up)); if (Math.abs(psi) > Math.PI / 2) psi -= Math.sign(psi) * Math.PI; const pole = ramp(Math.abs(K.latLon(M)[0]), 62, 80) * ramp(w, .1, .5), lim = 48 * rad; turn = mix((psi - clamp(psi, -lim, lim)) * ramp(w, .9, 1.7), psi, pole); tilt = psi - turn; }
  const up = n.applyAxisAngle(M, turn), k = ramp(w, .02, 1), X = Math.min(F.rw / 2 * mix(.5, .8, k), F.rw / 2 - 165 * F.u), Yy = Math.min(F.rh / 2 * mix(.42, .74, k), F.rh / 2 - 130 * F.u), all = [a, b, ...[0, 1].map(i => air(i, t))];
  let low = Math.log(F.near), high = Math.log(F.far * 1.4); for (let n = 0; n < 9; n++) { const m = (low + high) / 2; if (all.every(q => holds(q, M, up, Math.exp(m), X, Yy, F))) high = m; else low = m; } let d = Math.min(F.far * 1.4, Math.exp(high) * 1.04); // the closest view that still holds both
  const s = ramp(w, 1.72, 2.4), out = (v, e) => { const [lat, lon] = K.latLon(v); return K.ll(lat * .72, lon + e * Math.min(48, 31 / Math.cos(lat * .72 * rad))); }, one = (v, e) => { if (s <= 0) return [M, up]; const f = out(v, e); return [K.slerp(M, f, s), up.clone().lerp(K.north(f), s).normalize()]; };
  d = Math.exp(mix(Math.log(d), Math.log(F.far), Math.max(s, 1 - ramp(t, plan.intro * .3, plan.intro + Math.min(3, plan.trav * .4))))); return { l: one(a, 1), r: one(b, -1), d, s };
}
/** Average the plan over about a second and a half, so nothing jumps. */
function glide(t, F) {
  const n = 15, span = Math.min(.85, plan.trav * .16), z = { lf: new V(), lr: new V(), rf: new V(), rr: new V(), d: 0, s: 0 }; let W = 0;
  for (let i = 0; i < n; i++) { const x = (i + 1) / (n + 1) * 2 - 1, w = Math.cos(x * Math.PI / 2) ** 2, q = look2(Math.min(t + x * span, plan.tm), F); z.lf.addScaledVector(q.l[0], w); z.lr.addScaledVector(q.l[1], w); z.rf.addScaledVector(q.r[0], w); z.rr.addScaledVector(q.r[1], w); z.d += Math.log(q.d) * w; z.s += q.s * w; W += w; }
  for (const k of ['lf', 'lr', 'rf', 'rr']) z[k].normalize(); z.d = Math.exp(z.d / W); z.s /= W; return z;
}
/** The camera for both halves at second t. While they are on the same side of the globe the two are identical. */
function poses(t, F, L) {
  const oy = -L.bandAt(t, plan) / F.H / 2;
  if (!film.ready) { const known = pins.map(p => p.p), f = known.length ? known.reduce((s, q) => s.add(q), new V()).normalize() : K.ll(14, 20), q = { f: f.applyAxisAngle(Y, -.25 + t * .03), d: F.far, tilt: 0, ox: 0, oy }; return [q, q]; }
  const z = glide(t, F), idle = .2 * (1 - clamp(t / (plan.intro + 3.4), 0, 1)) ** 2, turn = (f, r, e) => { const a = idle * (z.s ? mix(1, e, z.s) : 1); return [f.applyAxisAngle(Y, a), r.applyAxisAngle(Y, a)]; }, [lf, lr] = turn(z.lf, z.lr, 1), [rf, rr] = turn(z.rf, z.rr, -1);
  const lean = K.lean(z.d), up = Math.sin(lean) / (z.d + Math.cos(lean)) / TAN * F.short / 2 / F.H * ramp(z.d, F.far * .45, F.far); // a leaning camera drops the globe a little: lift it back when all of it shows
  let two = [{ f: lf, r: lr }, { f: rf, r: rr }].map(q => ({ ...q, d: z.d, tilt: lean, ox: 0, oy: oy - up }));
  const near = land ? clamp(reachD(land.reach * 1.12, F.half * .74, F.short), F.near * .78, 1.45) : F.near * 1.3, home = { f: land ? K.slerp(P, land.mid, .6 * clamp(.2 / land.reach, 0, 1)) : P, d: near, tilt: K.lean(near), ox: 0, oy };
  const x = ramp(t, plan.tm - .2, plan.tm + 1.7); if (x > 0) two = two.map(q => K.blendPose(q, home, x));
  if (onward) { const y = ramp(t, onward.t0 - .7, onward.t0 + 1); if (y > 0) { const g = K.glide(q => { const p = smooth((q - onward.t0) / (onward.t1 - onward.t0)); return { f: K.slerp(onward.mid, onward.dir(p), .45), d: clamp(reachD(onward.reach, F.half * .74, F.short), F.near, F.far) }; }, t, .8), v = { ...K.keepInView(g, onward.dir(smooth((t - onward.t0) / (onward.t1 - onward.t0))), .55 * F.half / (F.short / 2)), tilt: K.lean(g.d), ox: 0, oy }; two = two.map(q => K.blendPose(q, v, y)); } }
  const e = ramp(t, plan.tc - .1, plan.tc + 1.9);
  if (e > 0) { const E = L.end, [lat, lon] = K.latLon(onward ? onward.mid : K.slerp(P, heart, .5 * (1 - E.south / 30))), end = { f: K.ll(clamp(lat - E.south, -72, 72), lon + Math.min(4, 1.6 * E.d) * (t - plan.tc) / (plan.T - plan.tc) - Math.min(2, .8 * E.d)), d: E.d, tilt: E.tilt, ox: 0, oy: E.cy / F.H - .5 }; two = two.map(q => K.blendPose(q, end, e)); }
  return two;
}

/* ---------- drawing ---------- */
/** Everything that depends only on the frame's shape and the settings. */
function shot(W, H) {
  const key = W + 'x' + H; if (shots.has(key)) return shots.get(key); if (shots.size > 3) shots.clear();
  const c = document.createElement('canvas').getContext('2d'), L = layout(c, W, H, { o, colors, side, far: plan.far || 0, ready: film.ready }), short = Math.min(W, H), rw = W, rh = H - L.bandAt(0, plan), half = Math.min(rw, rh) / 2;
  const F = { W, H, u: short / 1080, rw, rh, half, short, far: ballD(Math.min(half * .9, short * .445), short), near: clamp(ext * .95, .24, .52) }; const E = L.end, ball = ballD(E.r, short), free = H - L.card; // the closing view: the whole globe for long trips, closer in for short ones
  E.d = Math.min(ball, Math.max(.42, reachD(Math.min(1.2, ext * .62), Math.min(free, W) * .36, short))); const x = ramp(E.d / ball, .4, .95); E.south = mix(0, E.south, x); E.cy = mix(free * .54, E.cy, x); E.tilt = K.lean(E.d) * (1 - x);
  const s = { L, F }; shots.set(key, s); return s;
}
const legNow = (t, l, p) => l.who === 2 ? smooth((t - l.t0) / (l.t1 - l.t0)) : t < l.t0 ? 0 : t >= l.t1 ? 1 : p;
/** Put everything on the globe for second t at camera distance d. The same for both halves. */
function stage(t, d, F) {
  const { tm, t1, tc } = plan, u = F.short / 1080, joined = ramp(t, t1, t1 + .8), R = (px) => px * u / (F.short / 2) * TAN * d, now = [0, 1].map(i => where(i, t));
  for (const l of legs) { const on = l.who === 2, p = film.ready ? legNow(t, l, l === now[l.who]?.l ? now[l.who].p : 0) : 0, x = on ? ramp(t, l.t0 - .5, l.t0) : 1; K.drawLeg(l, p, d, { dashes: true, thick: 1.15, visible: x > 0, opacity: x }); }
  fleets.forEach(f => f.hide());
  now.forEach((n, i) => {
    if (!n.l || t > tm + .15) return; const { l, p, next } = n, first = n.k === 0, change = next && next.mode !== l.mode, wait = next ? (t - l.t1) / (next.t0 - l.t1) : 0; let g = first ? 1 : trips[i].legs[n.k - 1].mode === l.mode ? 1 : ramp(t, l.t0, l.t0 + .3);
    if (!next) g *= 1 - ramp(t, tm - .22, tm + .12); else if (change) g *= 1 - ramp(wait, .1, .9); K.drive(fleets[i], l, p, g, d, t, next && !change && wait > 0 ? [next, smooth(wait)] : undefined);
  });
  if (onward && t > onward.t0 - .6) { const p = smooth((t - onward.t0) / (onward.t1 - onward.t0)); K.drive(fleets[2], onward, p, ramp(t, onward.t0 - .6, onward.t0 - .1) * (1 - ramp(t, onward.t1 - .1, onward.t1 + .3)), d, t); }
  for (const q of pins) { const i = q.who, on = q.kind === 'meet' ? (t < tm ? K.pop(t, .5) : 1 + .55 * Math.max(0, K.pop(t, tm, .5)) - .15 * ramp(t, tm + .5, tm + .9)) : !film.ready ? 1 : q.kind === 'on' ? K.pop(t, onward.t1 - .1) : K.pop(t, leaves(q) + .25); q.g.set(d, on); if (q.kind === 'meet') q.g.color.set(t < tm ? colors.ink : colors.mix); }
  for (const q of lifts) { const x = q.meet ? ramp(t, tm - .05, tm + .7) : ramp(t, .1, .9); q.g.set(q.color, x, q.meet ? x * (1 + .5 * Math.sin(Math.PI * ramp(t, tm, tm + 1))) : x * .6, d); }
  // The two inks. At the meeting they lie on each other and turn into the third colour, then run out over the globe.
  const run = clamp((t - t1) / 1.05, 0, 1), gone = ramp(t, t1 + .75, t1 + 1.7), beat = t >= tm ? .35 * Math.sin(Math.PI * clamp((t - tm) / .45, 0, 1)) : 0, base = R(102) * (1 + beat); [...caps, ...grounds].forEach(c => c.hide()); rings.forEach(c => c.hide());
  if (film.ready && gone < 1) [0, 1].forEach(i => { const at = t >= tm ? P : now[i].dir, rest = now[i].l ? clamp((trips[i].t0 - t) / .6, 0, 1) : 1 - ramp(t, tm - .6, tm), r = run > 0 ? Math.exp(mix(Math.log(base), Math.log(3), run * run * (1.6 - .6 * run))) : base * (1 + .07 * rest * Math.sin(t * 4)), x = ramp(t, tm, tm + .5), ink = K.blendColor(colors.list[i], i ? '#ffffff' : colors.mix, x); const h = t >= tm ? 1.0215 : K.TOP + .0022; caps[i].set(at, 0, r, K.blendColor(ink, '#ffffff', gone), h); grounds[i].set(at, 0, r, look.land[0], h - .0002, t >= tm && i ? 0 : .72 * (1 - ramp(t, t1, t1 + .4))); });
  if (onward && t > onward.t0 - .5) { const p = smooth((t - onward.t0) / (onward.t1 - onward.t0)); caps[2].set(onward.dir(p), 0, R(102) * ramp(t, onward.t0 - .5, onward.t0) * (1 - ramp(t, onward.t1, onward.t1 + .4)), K.blendColor('#ffffff', colors.mix, .8), K.TOP + .0022); grounds[2].set(onward.dir(p), 0, R(102) * ramp(t, onward.t0 - .5, onward.t0) * (1 - ramp(t, onward.t1, onward.t1 + .4)), look.land[0], K.TOP + .002, .72); }
  if (film.ready) rings.forEach((c, i) => { const x = clamp((t - tm - i * .16) / 1.15, 0, 1); if (x > 0 && x < 1) { const e = 1 - (1 - x) ** 2.4, r = R(102 + 330 * e); c.set(P, r - R(26) * (1 - x) - R(4), r, K.blendColor(colors.list[i], '#ffffff', ramp(x, .45, 1)), 1.0213); } });
  K.driftClouds(o.clouds, t); return joined;
}
const leaves = q => { for (const [i, s] of trips.entries()) { const l = s.legs.find(x => same(x.from, q.city)); if (l) return l.t0; } return 0; };
const arrives = q => { for (const s of trips) { const l = s.legs.find(x => same(x.to, q.city)); if (l) return l.t1; } return 0; };
const labelOf = q => ({ name: q.city.name, sub: q.city.country === q.city.name ? '' : q.city.country, iso: o.flags ? q.city.iso : '' });

/** Which side of its pin each label sits on: decided once per frame shape, at the start for the starting places and at the end for the rest. */
function choose(W, H, F, L) {
  const key = W + 'x' + H; if (sides?.key === key) return sides; const at = t => { const two = poses(t, F, L); return q => { const i = q.who === side[1] ? 1 : 0; K.aim(two[i], W, H); q.g.set(two[i].d, 1); return K.toScreen(q.g.head(), W, H); }; };
  const res = new Map(), run = (t, list, keep) => { const f = at(t), items = list.map(q => ({ ...labelOf(q), at: f(q) })), how = pickSides(items, W, H, L.bandAt(t, plan) / F.short * 1080 + 20); list.forEach((q, i) => { if (keep(q)) res.set(q, how[i]); }); };
  run(film.ready ? plan.intro * .6 : 1, pins.filter(q => q.kind !== 'stop' && q.kind !== 'on'), () => true); if (film.ready) run(plan.tm + 1, pins.filter(q => q.kind !== 'on'), q => q.kind !== 'start'); if (onward) run(plan.tc - .3, pins.filter(q => q.kind === 'meet' || q.kind === 'on'), q => q.kind === 'on'); return sides = { key, res };
}

/** 1 while a whole label fits in the picture, fading to 0 before any of it would be cut off. Boxes as draw.js places them. */
function whole(q, at, how, u, W) {
  const z = labelSize(q, u), g = 20 * u, [x, y] = at, off = how === 'right' ? Math.min(x, W - (x + g * 1.3 + z.w)) : how === 'left' ? Math.min(W - x, x - z.w - g * 1.3) : Math.min(x, W - x), top = how === 'up' ? y - z.h - g : how === 'down' ? y + g : y - z.h / 2;
  return smooth((Math.min(off, top) - 4 * u) / (34 * u));
}
film.render = (t, c) => {
  const W = c.canvas.width, H = c.canvas.height, u = unit(c), { L, F } = shot(W, H), how = choose(W, H, F, L), { tm, t1, tc } = plan, two = poses(t, F, L), off = two[0].f.angleTo(two[1].f), split = off > .0015, views = split ? [0, 1] : [0];
  c.globalAlpha = 1; c.fillStyle = colors.list[side[0]]; c.fillRect(0, 0, W, H); c.fillStyle = colors.list[side[1]]; c.fillRect(W / 2, 0, W, H);
  stage(t, two[0].d, F); const flood = ramp(t, t1 + .12, t1 + 1.15), items = []; let origin = [W / 2, H / 2];
  for (const i of views) {
    const mid = K.aim(two[i], W, H); if (P && !i) origin = K.toScreen(P.clone().multiplyScalar(K.TOP), W, H);
    if (!i && flood > 0) { c.fillStyle = colors.mix; c.beginPath(); c.arc(...origin, flood * Math.hypot(W, H) * 1.1, 0, 7); c.fill(); }
    c.save(); if (split) { c.beginPath(); c.rect(i ? W / 2 : 0, 0, W / 2, H); c.clip(); } K.compose(c, mid, { skip: true }); c.restore();
    if (o.cities) for (const q of pins) {
      const at = K.toScreen(q.g.head(), W, H), text = labelOf(q), where = how.res.get(q) || 'up'; if (split && (at[0] > W / 2) !== !!i) continue; if (items.some(x => x.q === q)) continue;
      const near = q.kind === 'meet' ? ramp(t, .5, 1) : q.kind === 'start' ? 1 : q.kind === 'on' ? ramp(t, onward.t1 - 1.2, onward.t1 - .7) : ramp(t, arrives(q) - 1.1, arrives(q) - .6); if (q.kind === 'start' && trips[q.who].legs.length) { const room = 44 * u * (1 - ramp(t, leaves(q) + .1, leaves(q) + 1)); at[0] += where === 'right' ? room : where === 'left' ? -room : 0; at[1] += where === 'up' ? -room * .4 : where === 'down' ? room : 0; } // clear of the vehicle while it waits
      items.push({ q, ...text, at, how: where, k: near * whole(text, at, where, u, W) * (1 - ramp(t, tc - .3, tc + .4)) * K.facing(q.p, two[i].d) });
    }
  }
  if (split) { c.globalAlpha = ramp(off, .0015, .2); c.fillStyle = colors.paper; c.fillRect(W / 2 - 5 * u, 0, 10 * u, H); c.globalAlpha = 1; }
  labels(c, items, [], L.bandAt(t, plan) / u + 12);
  drawBand(c, t, L, plan, film.ready ? film.gap(t) : 0); drawCard(c, t, L, plan);
};
/** The page around the video: a pale tint of whoever's colour is on top. */
film.page = t => { const x = plan ? ramp(t, plan.t1 + .1, plan.t1 + 1.1) : 0, m = colors || { mix: '#e4321b', a: '#f7639b', b: '#ffc629', paper: '#fffaf0', ink: '#40102b' }; return { bg: K.blendColor(K.blendColor(m.paper, m.a, .22), K.blendColor(m.paper, m.mix, .3), x), ink: m.ink }; };
