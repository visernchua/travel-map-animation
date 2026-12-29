/* Homecoming. A family sets off from different cities and arrives at one home. The globe is above; the porch outside the front door is below. Each arrival puts shoes on the porch,
   the view closes in on home as fewer people are still far away, and the day turns to dusk. When everyone is there the porch fills the picture and the door opens.
   film.set(o)  o = { occasion, home: city, residents: { name, count }, people: [{ name, adults, kids, shoe, color, from: city, stops: [{ city, mode }], mode }] in the order they arrive, together: all arrive at once, title, date: words, closing, line, length: 0 for the natural length, miles,
                      show: { title, count, distance, names, flags, clouds, cat, facts } }
   render(t, ctx) is a pure function of t and the settings. */
import * as K from '../globe.js';
import { labelSize, labels, pickSides, unit } from '../draw.js';
import { LOOKS, globeLook, shade, tint } from './looks.js';
import { TEXT, forget, layout, porch } from './porch.js';
const { THREE, V, clamp, mix, ramp, smooth, rad } = K, TAN = Math.tan(16 * rad), KM = 6371, PAUSE = .35;
export const film = { duration: 24, least: 12, natural: 24, timing: null, ready: false, facts: null, trips: [] };
let o = null, look = LOOKS.cny, group, house = null, fleets = [], legs = [], trips = [], pins = [], lift = null, clouds = null, home = new V(0, 0, 1), P = null, built = '', groups = [], plans = new Map(), sides = new Map();
const same = (a, b) => a && b && Math.abs(a.lat - b.lat) < .02 && Math.abs(a.lon - b.lon) < .02, dirOf = c => K.ll(c.lat, c.lon), ease = x => { x = clamp(x, 0, 1); return .7 * smooth(x) + .3 * x; }, wish = l => 1.25 + 2.7 * Math.sqrt(l.w);
const KINDS = ['trainers', 'slippers', 'heels', 'loafers', 'boots', 'clogs'];

/* ---------- the house on the globe ---------- */
// over: pulled towards the camera, so the lines that end here do not cross in front of it
function makeHouse(p) {
  const over = { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -6e5 }, g = new THREE.Group(), m = c => new THREE.MeshLambertMaterial({ color: c, ...over }), wall = m('#fff6e6'), roof = m(look.roof), door = m(look.door), pane = new THREE.MeshBasicMaterial({ color: '#8fa6a8', ...over }), add = (geo, mat, x, y, z) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  add(new THREE.BoxGeometry(1.1, .62, .8), wall, 0, .31, 0); const s = new THREE.Shape(); s.moveTo(-.56, 0); s.lineTo(.56, 0); s.lineTo(0, .5); s.closePath(); const r = new THREE.ExtrudeGeometry(s, { depth: 1.34, bevelEnabled: false }); r.translate(0, 0, -.67); r.rotateY(Math.PI / 2); add(r, roof, 0, .6, 0); add(new THREE.BoxGeometry(.13, .34, .13), wall, .34, .95, -.1);
  add(new THREE.BoxGeometry(.22, .4, .03), door, 0, .2, .405); const panes = [[-.34, .36], [.34, .36]].map(([x, y]) => add(new THREE.BoxGeometry(.22, .22, .03), pane, x, y, .405)); add(new THREE.BoxGeometry(1.3, .05, 1.05), m(tint(look.door, .3)), 0, .025, .06);
  // it leans back a little, so its front can be seen from above
  const east = new V(0, 1, 0).cross(p).normalize(), up = p.clone().applyAxisAngle(east, -.8), south = east.clone().cross(up); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, up, south)); g.position.copy(p).multiplyScalar(K.TOP); group.add(g);
  return { g, set(size, lit) { g.visible = size > 0; g.scale.setScalar(Math.max(1e-6, size)); pane.color.set(K.blendColor('#8fa6a8', '#ffdc7a', lit)); }, panes };
}

/* ---------- setting up ---------- */
film.set = opts => {
  o = opts; look = LOOKS[o.occasion] || LOOKS.any; const people = o.people.filter(p => p.from && o.home), key = JSON.stringify([o.occasion, o.home, people.map(p => [p.from, p.stops, p.mode, p.color])]); film.ready = !!o.home;
  if (key !== built) {
    built = key; K.paint(globeLook(look)); group = K.newGroup(group); fleets.forEach(f => f.remove()); fleets = people.map(p => K.newFleet({ accent: p.color === '#ffffff' ? '#ff9f6b' : p.color, body: '#ffffff' }));
    const list = []; people.forEach((p, who) => { const row = [[p.from], ...p.stops.map(s => [s.city, s.mode]), [o.home, p.mode]]; for (let i = 1; i < row.length; i++) if (!same(row[i - 1][0], row[i][0])) list.push({ from: row[i - 1][0], to: row[i][0], mode: row[i][1], who, color: p.color }); });
    legs = K.makeLegs(list, group, { edge: shade(look.sea, .45), dash: '#ffffff' }); home = o.home ? dirOf(o.home) : K.ll(12, 60); trips = people.map((p, who) => { const l = legs.filter(q => q.who === who); return { who, p, legs: l, start: dirOf(p.from), km: l.reduce((s, q) => s + q.km, 0) }; });
    house = o.home ? makeHouse(home) : null; const at = o.home ? K.countryOf(o.home) : -1; lift = at >= 0 ? K.makeLift(at, group) : null;
    pins = []; for (const q of trips) for (const [i, city] of [q.p.from, ...q.p.stops.map(s => s.city)].entries()) if (!same(city, o.home) && !pins.some(x => same(x.city, city) && x.who === q.who)) pins.push({ who: q.who, first: !i, city, g: K.makePin(city, group, { color: q.p.color, stem: '#ffffff', size: i ? .7 : 1 }) });
    const all = [home, ...legs.flatMap(l => l.some)]; let far = 0; for (const q of all) far = Math.max(far, home.angleTo(q)); clouds = K.puffs(all, clamp(far * .03, .009, .03)); clouds.castShadow = false; clouds.material.transparent = true;
  } else trips.forEach((q, i) => { q.p = people[i]; });
  film.trips = trips; sides.clear();
  // The porch: whoever is home already, then everyone in the order they arrive.
  let n = 5; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647, turn = wild => [-.07 + (rnd() - .5) * wild, .07 + (rnd() - .5) * wild], r = o.residents;
  groups = []; if (r.count > 0) groups.push({ who: -1, name: r.name, color: tint(look.door, .25), shoes: Array.from({ length: r.count }, (_, i) => ({ kind: 'slippers', color: [tint(look.door, .25), look.tiles[3], look.tiles[2], look.tiles[1]][i % 4], lean: turn(.1) })) });
  for (const q of trips) { const at = KINDS.indexOf(q.p.shoe), c = q.p.color; groups.push({ who: q.who, name: q.p.name, color: c, shoes: [...Array.from({ length: q.p.adults }, (_, i) => ({ kind: i ? KINDS[(at + i * 2) % KINDS.length] : q.p.shoe, color: i % 2 ? shade(c, .72) : c === '#ffffff' ? '#f4efe6' : c, lean: turn(.16) })), ...Array.from({ length: q.p.kids }, (_, i) => ({ kind: 'small', small: true, color: i % 2 ? tint(c, .35) : shade(c, .9), lean: turn(.8) }))] }); }
  film.head = groups.reduce((s, g) => s + g.shoes.length, 0); film.km = trips.reduce((s, q) => s + q.km, 0); const lands = new Set(trips.filter(q => q.legs.length).map(q => q.p.from.country)); film.lands = lands.size;
  film.facts = [film.head === 1 ? '1 person' : `${film.head} people`, ...(film.km >= 1 ? [dist(film.km)] : []), ...(lands.size > 1 ? [`from ${lands.size} countries`] : [])].join(', ');
  P = plan(0); film.natural = Math.round(P.T); film.least = Math.max(9, Math.ceil(P.T * .55)); if (o.length) P = plan(o.length); film.duration = P.T; plans.clear(); sound();
};
const dist = km => `${Math.round(o.miles ? km * .621371 : km).toLocaleString('en-US')} ${o.miles ? 'miles' : 'km'}`;

/* ---------- timetable ---------- */
function plan(length) {
  const titled = o.show.title && (o.title || o.date), open = titled ? 2.5 : 1.1, need = trips.map(q => q.legs.reduce((s, l) => s + wish(l), 0) + Math.max(0, q.legs.length - 1) * PAUSE), first = open + .75, gap = o.together ? .16 : trips.length > 6 ? 1.15 : 1.45; let last = first + (trips.length ? .6 : .3); const ends = [];
  trips.forEach((q, i) => { const e = Math.max(i ? ends[i - 1] + gap : 0, first + Math.max(.8, need[i])); ends.push(e); last = Math.max(last, e); }); if (o.together) ends.forEach((_, i) => { ends[i] = last - (ends.length - 1 - i) * gap; });
  const close = last + 1.15, T = close + 6.2, k = length ? length / T : 1, z = v => v * k; trips.forEach((q, i) => { q.t1 = z(ends[i]); q.t0 = z(ends[i] - need[i]); let t = q.t0; for (const l of q.legs) { l.t0 = t; l.t1 = t + z(wish(l)); t = l.t1 + z(PAUSE); } });
  // When each name shows, from and to. Names of places close together would lie on each other, so the later one waits until the earlier one has gone, if there is time.
  trips.forEach((q, i) => { q.said = [q.t0 - .7 * k, mix(q.t0, q.t1, .55)]; for (const p of trips.slice(0, i)) { const gone = p.said[1] + .35 * k; if (p.start.angleTo(q.start) < .2 && gone > q.said[0] && gone < q.said[1] - .8 * k) q.said[0] = gone; } });
  return { T: T * k, k, open: z(open), last: z(last), close: z(close), door: z(close + 1.35), first: z(first) };
}
function sound() {
  const joined = []; for (const mode of ['plane', 'train', 'car', 'ship']) for (const l of legs.filter(x => x.mode === mode).sort((a, b) => a.t0 - b.t0)) { const w = joined.at(-1); if (w && w.mode === mode && l.t0 < w.t1 + .3) w.t1 = Math.max(w.t1, l.t1); else joined.push({ t0: l.t0, t1: l.t1, mode, side: l.side }); }
  film.timing = { T: P.T, legs: joined.sort((a, b) => a.t0 - b.t0), pings: [...trips.map((q, i) => ({ t: q.t1 + .1, step: Math.min(9, 1 + i), vol: .28 })), ...[5, 7, 9].map((s, i) => ({ t: P.door + .15 + i * .17, step: s, vol: .3 - i * .04 }))].filter(p => p.t < P.T - 1.7).sort((a, b) => a.t - b.t) };
}
const strip = L => L.strip, top = (t, L) => Math.min(mix(0, L.H - L.strip, ramp(t, P.open, P.open + 1.05 * P.k)), mix(L.H - L.strip, 0, ramp(t, P.close, P.close + 1.15 * P.k)));
/** Seconds to look at: when person i arrives, the title, the end. */
film.arrive = i => trips[i] ? trips[i].t1 + .6 * P.k : null; film.leave = i => trips[i] ? Math.max(P.open + 1.1 * P.k, trips[i].t0 + .35 * (trips[i].t1 - trips[i].t0)) : null; film.titleAt = 1.2; film.endAt = () => P.T - .3;
const dusk = t => ramp(t, P.first + .5, Math.max(P.first + 1.5, P.last + .4 * P.k)); film.page = t => { const x = Math.max(dusk(t)); return { bg: K.blendColor(look.sky[0], look.dusk[0], x), ink: x > .55 && ['cny', 'deepavali', 'christmas', 'any'].includes(o.occasion) ? '#ffffff' : look.night }; };

/* ---------- where people are ---------- */
/** Traveller q at second t: { l, k, p, dir }. */
function where(q, t) { const n = q.legs.length; if (!n) return { l: null, p: 1, dir: home }; let k = 0; while (k < n - 1 && t >= q.legs[k + 1].t0) k++; const l = q.legs[k], p = ease((t - l.t0) / (l.t1 - l.t0)); return { l, k, p, dir: l.soft(p), next: q.legs[k + 1] }; }
const left = t => trips.reduce((s, q) => s + q.legs.reduce((a, l) => a + l.km * (1 - ease((t - l.t0) / (l.t1 - l.t0))), 0), 0);

/* ---------- camera ---------- */
const wideD = (half, short) => 1 / Math.sin(Math.atan(TAN * half / (short / 2))) - 1;
/** The smallest cap that holds home and everyone travelling now. People fade in just before they leave and out as they arrive, so the view closes in as the last ones come. */
function holdAll(t, F) {
  const pts = [home]; for (const q of trips) { if (!q.legs.length) continue; const w = ramp(t, q.t0 - 1.5 * P.k, q.t0 - .2 * P.k) * (1 - ramp(t, q.t1 - 1.1 * P.k, q.t1 + .3 * P.k)); if (w > 0) pts.push(K.slerp(home, where(q, t).dir, w)); }
  const c = home.clone(); for (let i = 0; i < 40; i++) { let far = -1, at = null; for (const p of pts) { const a = c.angleTo(p); if (a > far) { far = a; at = p; } } if (far < 1e-5) break; c.copy(K.slerp(c, at, 1 / (i + 2))); }
  const r = Math.max(...pts.map(p => c.angleTo(p))), a = Math.min(r, 1.3), d = Math.sin(a) / (F.half * .64 / (F.short / 2) * TAN) - (1 - Math.cos(a)); return { f: c, d: clamp(d * 1.04, .4, F.far) };
}
function pose(t, F) {
  const q = K.glide(x => holdAll(x, F), t, .95 * P.k, 18), d = q.d, lean = K.lean(d) * .9, idle = .16 * (1 - clamp(t / (P.first + 2.5 * P.k), 0, 1)) ** 2;
  return { f: q.f.applyAxisAngle(new V(0, 1, 0), idle), d, tilt: lean, ox: 0, oy: -F.foot / F.H / 2 + .02 };
}
function frame(W, H) { const key = W + 'x' + H; if (plans.has(key)) return plans.get(key); if (plans.size > 3) plans.clear(); const L = layout(W, H, groups), short = Math.min(W, H), half = Math.min(W, H - L.strip) / 2, F = { W, H, short, half, foot: strip(L), u: short / 1080, v: W > H * .8 && W < H * 1.2 ? .78 : 1, far: Math.min(8, wideD(half * .92, short)) }; const r = { L, F }; plans.set(key, r); return r; }

/* ---------- drawing ---------- */
function stage(t, q, F) {
  const d = q.d, R = px => px * F.u / (F.short / 2) * TAN * d, done = trips.filter(x => t >= x.t1).length, lit = (done + (groups[0]?.who === -1 ? .6 : 0)) / Math.max(1, trips.length);
  for (const l of legs) { const s = trips[l.who], x = ramp(t, s.t0 - .9 * P.k, s.t0 - .2 * P.k), p = t < l.t0 ? 0 : t >= l.t1 ? 1 : ease((t - l.t0) / (l.t1 - l.t0)); K.drawLeg(l, p, d, { dashes: true, thick: 1.25, visible: x > 0, opacity: x }); }
  fleets.forEach(f => f.hide());
  trips.forEach((s, i) => { if (!s.legs.length || t < s.t0 - .5 * P.k || t > s.t1 + .05) return; const { l, k, p, next } = where(s, t), change = next && next.mode !== l.mode, wait = next ? clamp((t - l.t1) / Math.max(.01, next.t0 - l.t1), 0, 1) : 0; let g = k ? s.legs[k - 1].mode === l.mode ? 1 : ramp(t, l.t0, l.t0 + .25) : ramp(t, s.t0 - .5 * P.k, s.t0 - .1 * P.k); if (!next) g *= 1 - ramp(t, s.t1 - .32 * P.k, s.t1); else if (change) g *= 1 - ramp(wait, .1, .9); K.drive(fleets[i], l, p, g * 1.15, d, t, next && !change && wait > 0 ? [next, smooth(wait)] : undefined); });
  for (const q2 of pins) { const s = trips[q2.who], l = s.legs.find(x => same(q2.first ? x.from : x.to, q2.city)); q2.g.set(d, K.pop(t, q2.first ? s.t0 - .9 * P.k : (l?.t1 ?? s.t0) - .1)); }
  if (house) { const beat = trips.reduce((a, s) => a + (t > s.t1 && t < s.t1 + .5 ? .16 * Math.sin(Math.PI * (t - s.t1) / .5) : 0), 0); house.set(R(82) * (1 + beat), clamp(lit, 0, 1)); } if (lift) lift.set(look.hot, .35 + .6 * clamp(lit, 0, 1), .5 + .5 * clamp(lit, 0, 1), d);
  const x = dusk(t); K.G.sun.intensity = mix(2.35, 1.45, x); K.G.hemi.intensity = mix(1.55, 1.2, x); K.G.hemi.color.set(K.blendColor('#ffffff', look.dusk[1], x * .75)); const sky = ramp(d, .75, 1.5); K.driftClouds(o.show.clouds && sky > .01, t); if (clouds) { clouds.material.opacity = sky; clouds.scale.setScalar(1 + .05 * (1 - sky)); } // the view drops through the clouds
}
const labelOf = q => ({ name: q.p.name || q.p.from.name, sub: q.p.name ? `from ${q.p.from.name}` : q.p.from.country === q.p.from.name ? '' : q.p.from.country, iso: o.show.flags ? q.p.from.iso : '' });
/** Which side of its pin each name sits on, decided once per frame shape: in a shot early in that person's trip, while the place is in view: away from the others, the house, the two number plates and the edges. */
function sideOf(i, W, H, F) {
  const key = W + 'x' + H; if (!sides.has(key)) { const out = []; trips.forEach((q, i) => { const seen = f => { const x = mix(q.t0, q.t1, f); K.aim(pose(x, F), W, H); const [a, b] = K.toScreen(q.start.clone().multiplyScalar(K.TOP + .03), W, H); return a > 60 * F.u && a < W - 60 * F.u && b > 60 * F.u && b < H - F.foot - 10 * F.u; }, t = mix(q.t0, q.t1, [.3, .22, .15, .08].find(seen) ?? .02), now = trips.map((x, j) => j).filter(j => trips[j].legs.length && t > trips[j].t0 - .6 * P.k && t < trips[j].t0 + .6 * (trips[j].t1 - trips[j].t0)); if (!q.legs.length) return; const v = pose(t, F); K.aim(v, W, H); const list = [i, ...now.filter(j => j !== i)], items = list.map(j => ({ ...labelOf(trips[j]), at: K.toScreen(trips[j].start.clone().multiplyScalar(K.TOP + .03), W, H) })); items.push(...[K.toScreen(home.clone().multiplyScalar(K.TOP + .02), W, H), [90, 60], [260 * F.v, 60], [90, 180 * F.v], [260 * F.v, 180 * F.v], [W / F.u - 90, 60], [W / F.u - 260 * F.v, 60], [W / F.u - 90, 160 * F.v], ...Array.from({ length: Math.ceil(W / F.u / 110) }, (_, x) => [[x * 110, 36], [x * 110, (H - F.foot) / F.u - 14]]).flat()].map((p, n) => ({ name: ' ', at: n ? [p[0] * F.u, p[1] * F.u] : p }))); out[i] = pickSides(items, W, H, F.foot / F.short * 1080 + 4)[0]; }); sides.set(key, out); }
  return sides.get(key)[i] || 'up';
}
/** 1 while a whole label fits in the picture, fading to 0 before any of it would be cut off. Boxes as draw.js places them. */
function whole(q, [x, y], how, u, W, H) { const z = labelSize(q, u), g = 20 * u, off = how === 'right' ? Math.min(x, W - (x + g * 1.3 + z.w)) : how === 'left' ? Math.min(W - x, x - z.w - g * 1.3) : Math.min(x, W - x), t = how === 'up' ? y - z.h - g : how === 'down' ? y + g : y - z.h / 2; return smooth((Math.min(off, t) - 4 * u) / (34 * u)); }
/** The number on the house: how many are home. */
function plate(c, t, F) {
  const u = F.u * F.v, k = ramp(t, P.open + .5 * P.k, P.open + 1.1 * P.k) * (1 - ramp(t, P.close, P.close + .4 * P.k)); if (k <= 0 || !film.head) return null; const here = groups.reduce((s, g) => s + (g.who < 0 || t >= trips[g.who].t1 + .1 ? g.shoes.length : 0), 0), beat = trips.some(q => t > q.t1 + .1 && t < q.t1 + .5) ? 1 : 0, far = left(t), boxes = []; c.save(); c.globalAlpha = k; c.textBaseline = 'alphabetic';
  const draw = (x, w, h, f) => { const y = 44 * u - (1 - k) * 40 * u; c.fillStyle = 'rgba(30,12,6,.24)'; c.beginPath(); c.roundRect(x + 4 * u, y + 8 * u, w, h, 24 * u); c.fill(); c.fillStyle = look.plate; c.beginPath(); c.roundRect(x, y, w, h, 24 * u); c.fill(); c.strokeStyle = look.plateInk; c.lineWidth = 4 * u; c.beginPath(); c.roundRect(x + 10 * u, y + 10 * u, w - 20 * u, h - 20 * u, 16 * u); c.stroke(); c.fillStyle = look.plateInk; f(x, y); boxes.push({ x: x - 8 * u, y: 36 * u, w: w + 16 * u, h: h + 16 * u, k }); };
  if (o.show.count) { c.font = `800 ${120 * u}px ${TEXT}`; const big = Math.max(...[here, film.head].map(n => c.measureText(String(n)).width)); c.font = `700 ${40 * u}px ${TEXT}`; const s1 = `of ${film.head}`, w2 = Math.max(c.measureText(s1).width, c.measureText('home').width); draw(44 * u, big + w2 + 86 * u, 146 * u, (x, y) => { c.font = `800 ${120 * u * (1 + .05 * beat)}px ${TEXT}`; c.textAlign = 'center'; c.fillText(String(here), x + 34 * u + big / 2, y + 114 * u); c.textAlign = 'left'; c.font = `700 ${40 * u}px ${TEXT}`; c.fillText(s1, x + 50 * u + big, y + 68 * u); c.fillText('home', x + 50 * u + big, y + 110 * u); }); }
  if (o.show.distance && film.km >= 1) { c.font = `800 ${54 * u}px ${TEXT}`; const all = dist(film.km), w = Math.max(c.measureText(all).width, 0) + 72 * u; draw(F.W - 44 * u - w, w, 124 * u, (x, y) => { c.textAlign = 'center'; c.font = `800 ${54 * u}px ${TEXT}`; c.fillText(dist(far), x + w / 2, y + 64 * u); c.font = `600 ${32 * u}px ${TEXT}`; c.fillText('still to go', x + w / 2, y + 99 * u); }); } c.restore(); return boxes;
}
film.render = (t, c) => {
  const W = c.canvas.width, H = c.canvas.height, u = unit(c), { L, F } = frame(W, H), y = top(t, L), x = dusk(t); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  if (y > 0) {
    const how = o.show.names && o.home ? trips.map((_, i) => sideOf(i, W, H, F)) : [], q = pose(t, F), mid = K.aim(q, W, H); stage(t, q, F); K.compose(c, mid, { bg: K.blendColor(look.sky[0], look.dusk[0], x), glow: K.blendColor(look.sky[1], look.dusk[1], x) });
    if (house) { const h = K.toScreen(home.clone().multiplyScalar(K.TOP + .004), W, H); for (const s of trips) { const z = clamp((t - s.t1) / (1.1 * P.k), 0, 1); if (z > 0 && z < 1) { const e = 1 - (1 - z) ** 2.5; c.globalAlpha = 1 - z; c.strokeStyle = s.p.color; c.lineWidth = 12 * u * (1 - z) + 2 * u; c.beginPath(); c.ellipse(h[0], h[1], (50 + 190 * e) * u, (34 + 130 * e) * u, 0, 0, 7); c.stroke(); } } c.globalAlpha = 1; }
    const held = plate(c, t, F) || []; if (o.show.names) labels(c, trips.map((s, i) => { if (!s.legs.length) return { k: 0 }; const p = s.start.clone().multiplyScalar(K.TOP + K.pinHeight(q.d) * 1.35), near = K.facing(s.start, q.d), at = K.toScreen(p, W, H); return { ...labelOf(s), at, how: how[i], ink: '#fffaf0', paper: look.matInk, k: near * whole(labelOf(s), at, how[i], u, W, H - L.strip) * ramp(t, s.said[0], s.said[0] + .35 * P.k) * (1 - ramp(t, s.said[1], s.said[1] + .35 * P.k)) }; }), held, L.strip / u + 4);
  }
  const ending = t > P.close - .01, out = ramp(t, P.door, P.door + 1.5 * P.k); for (const g of groups) { const at = g.who < 0 ? -9 : trips[g.who].t1; g.home = g.who < 0 ? 1 : ramp(t, at, at + .35); g.shoes.forEach((s, i) => { const f = j => clamp((t - at - (i * .13 + j * .1)) / .34, 0, 1) ** 1.6; s.k = [f(0), f(1)]; }); }
  porch(c, L, look, y, { groups, words: ending ? { big: o.closing, small: o.line, facts: o.show.facts ? film.facts : '' } : { big: o.show.title ? o.title : '', small: o.show.title ? o.date : '', facts: '' }, open: out, night: ramp(t, P.first, P.close) * .3 + .7 * ramp(t, P.close, P.door), cat: o.show.cat, t, chalk: ramp(t, P.open - .2 * P.k, P.open + .6 * P.k) });
};
film.refit = () => { forget(); plans.clear(); sides.clear(); };
