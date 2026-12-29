/* Life map: the world seen through a painted doorway. The year climbs the door post like a child's height, and one yellow thread ties the homes together.
   film.set(o)  o = { name, title, closing, places: [{ city, year | null, line, mode, photos: [{ bmp }] }], end, living, miles, auto, length, show: { title, names, flags, homes, countries, years, distance } } */
import * as K from '../globe.js';
import { makeHome } from './homes.js';
import { HAND, SHOW, bigYear, column, door, layoutOf, marks, pairs, settle, tag } from './lettering.js';
import { planFilm } from './plan.js';
import { allDealt, drawPrints } from './prints.js';
const { V, clamp, mix, ramp, smooth } = K;
const LOOK = { name: 'Doorway', stage: '#f6b48f', stageInk: '#3d1029', bg: '#ffbb8f', glow: '#ffe3c6', sea: '#74284a', grid: '#8a4263', land: ['#ffe5cc', '#ffd9b8', '#ffdfc3', '#ffecd9', '#ffd0a8'], side: '#c4705a', border: '#d99c7a', hot: '#ff9a72', route: '#ffd233', dash: '#fff1e0', ink: '#3d1029', paper: '#fff1e0', halo: '#ffe0c4', plane: '#fffaf0' };
const HOUSE = { wall: '#fff8ec', roof: '#dc4527', dark: '#74284a', lit: '#ffd233' }, BY = { plane: 'By plane', train: 'By train', car: 'By car', ship: 'By ship' };
export const film = { duration: 60, least: 6, timing: null, km: 0, plan: null };
let o = null, P = null, group, fleet, legs = [], legOf = [], homes = [], dirs = [], lifts = [], towns = [], built = '', rest = [0, 0], all = { f: K.ll(20, 0), reach: 0 }, start = K.ll(20, 0), near = .62, span = 1.2, ways = new Map();
const key = c => c.lat + ',' + c.lon, group3 = x => Math.round(x).toLocaleString('en-US'), many = (n, one, more) => n === 1 ? one : more;

/* ---------- building ---------- */
function build() {
  const places = o.places, now = JSON.stringify(places.map((p, i) => [key(p.city), i ? p.mode : ''])); if (now === built) return; built = now;
  K.paint(LOOK); K.G.hemi.color.set('#fff4e8'); K.G.hemi.groundColor.set('#d8a79a'); K.G.sun.color.set('#fff0dc'); group = K.newGroup(group); fleet ??= K.newFleet({ accent: '#dc4527', body: '#fffaf0' });
  dirs = places.map(p => K.ll(p.city.lat, p.city.lon)); const list = []; legOf = []; for (let i = 1; i < places.length; i++) { const far = dirs[i - 1].angleTo(dirs[i]) > 2e-4; legOf.push(far ? list.length : -1); if (far) list.push({ from: places[i - 1].city, to: places[i].city, mode: places[i].mode }); }
  legs = K.makeLegs(list, group, { edge: '#5c1c3a' });
  // Near a pole "north is up" would spin the picture, so for those moves the globe turns on its axis instead and the thread runs over the top.
  for (const l of legs) if (l.w > .4 && l.some.some(q => Math.abs(q.y) > .9)) { const [a, x] = K.latLon(l.a), [b, z] = K.latLon(l.b), turn = ((z - x) % 360 + 540) % 360 - 180, top = Math.sign(l.mid.y) * 44; l.over = q => [clamp(mix(a, b, q) + (top - mix(a, b, q)) * .7 * Math.sin(Math.PI * q), -58, 58), x + turn * q]; }
  towns = []; homes = places.map((p, i) => { let t = towns.find(q => q.key === key(p.city)); if (!t) towns.push(t = { key: key(p.city), city: p.city, p: dirs[i], who: [] }); t.who.push(i); return makeHome(dirs[i], dirs.slice(0, i).filter(q => q.angleTo(dirs[i]) < .014).length, group, HOUSE); });
  const lands = new Map(); places.forEach((p, i) => { const k = K.countryOf(p.city); if (k >= 0 && !lands.has(k)) lands.set(k, i); }); lifts = [...lands].map(([k, first]) => ({ first, k, lift: K.makeLift(k, group) }));
  // the smallest round view that holds every home and the whole thread
  const pts = [...dirs, ...legs.flatMap(l => l.some)]; if (pts.length) { const f = pts.reduce((s, q) => s.add(q), new V()); if (f.length() < pts.length * .08) f.copy(K.slerp(dirs[0], dirs.at(-1), .5)); f.normalize(); for (let k = 1; k < 90; k++) { const far = pts.reduce((a, q) => f.angleTo(q) > f.angleTo(a) ? q : a, pts[0]); f.copy(K.slerp(f, far, 1 / (k + 2))); } const wide = v => Math.max(...pts.map(q => v.angleTo(q))); all = { f, reach: wide(f) };
    if (Math.abs(f.y) > .885) { const up = Math.sign(f.y) * 62; let low = 9; for (let b = -180; b < 180; b += 8) { const v = K.ll(up, b), r = wide(v); if (r < low) { low = r; all = { f: v, reach: r }; } } } } else all = { f: K.ll(24, 10), reach: 0 };
  if (dirs.length) { const [a, b] = K.latLon(dirs[0]); start = K.ll(clamp(a * .55, -30, 34), b - 24); near = clamp(.34 + all.reach * 2, .36, .64); } else near = .64; let most = -1; for (let a = -36; a <= 40; a += 19) for (let b = -180; b < 180; b += 10) { const f = K.ll(a, b), n = towns.reduce((q, t) => q + smooth((1.25 - f.angleTo(t.p)) / .5) + .25 * Math.max(0, f.dot(t.p)), 0) - Math.abs(a) * .002; if (n > most) { most = n; rest = [a, b]; } } ways.clear();
}
film.set = opts => {
  o = opts; build(); const n = o.places.length, km = o.places.slice(1).map((_, i) => legOf[i] < 0 ? 0 : legs[legOf[i]].km), s = o.show;
  film.km = km.reduce((a, b) => a + b, 0); o.head = s.title ? [o.name, o.title].filter(Boolean) : []; const Y = o.places.some(p => Number.isFinite(p.year)), nations = new Set(o.places.map(p => p.city.country)).size, far = film.km * (o.miles ? .621371 : 1), round = far >= 1000 ? Math.round(far / 10) * 10 : Math.round(far);
  P = film.plan = planFilm({ places: o.places, km, end: o.end, titled: !!o.head.length, closing: !!(o.closing || s.homes || s.countries || s.years || s.distance), auto: o.auto, length: o.length }); const age = P.Y.to - P.Y.from;
  o.sums = !n ? [] : [s.homes && [String(n), many(n, 'home', 'homes')], s.countries && [String(nations), many(nations, 'country', 'countries')], s.years && Y && age > 0 && [String(age), many(age, 'year', 'years')], s.distance && film.km >= 1 && [group3(round), o.miles ? many(round, 'mile moved', 'miles moved') : 'km moved']].filter(Boolean);
  film.duration = P.T; film.least = P.least; const short = Math.min(9, ...P.stays.map(q => q.t1 - q.t0), ...P.moves.map(q => q.t1 - q.t0)); span = clamp(short * .4, .3, 1.5);
  film.timing = { T: P.T, legs: P.moves.flatMap((m, i) => legOf[i] < 0 ? [] : [{ t0: m.t0, t1: m.t1, mode: legs[legOf[i]].mode, side: legs[legOf[i]].side }]), pings: P.stays.map((q, i) => ({ t: Math.max(.05, q.t0 - .1), step: [0, 2, 3, 4, 5, 7][i % 6], vol: .16 })) }; ways.clear();
  for (const t of towns) { const ys = [...new Set(t.who.map(i => o.places[i].year).filter(Number.isFinite))]; t.sub = ys.length > 3 ? `${ys[0]} to ${ys.at(-1)}` : ys.length > 1 ? ys.slice(0, -1).join(', ') + ' and ' + ys.at(-1) : ys[0] ? String(ys[0]) : ''; }
};
/** "1956 to 1963", "Since 2004", "1974". */
function yearsLine(i) {
  const a = o.places[i].year, next = o.places[i + 1]; if (!Number.isFinite(a)) return ''; if (!next) return o.living ? a >= P.Y.to ? String(a) : `Since ${a}` : a >= P.Y.to ? String(a) : `${a} to ${P.Y.to}`;
  return !Number.isFinite(next.year) ? `From ${a}` : next.year <= a ? String(a) : `${a} to ${next.year}`;
}
/** A second that shows place i with its photos on the table, and no digit half way round. */
film.at = i => { if (!P?.stays[i]) return 0; const t = allDealt(P.stays[i], o.places[i].photos.length), q = P.turns.findLast(x => x.t <= t); return q && t < q.t + q.len ? q.t + q.len + .01 : t; };

/* ---------- camera ---------- */
// Homes too far apart for one view: the closing shot turns past them and comes to rest (after REST of its time) on the side with the most homes.
const REST = .62, far = () => all.reach > 1.02;
const room = L => Math.min(L.world.w, L.world.h) / Math.min(L.W, L.H);
const homeward = (i, x, k) => ({ f: dirs[i], d: near / k * mix(1.07, .93, x) });
function raw(t, L) {
  const k = clamp(room(L), .5, 1); if (!dirs.length) return { f: K.ll(18, t * 5 - 20), d: 3.4 / k }; const { stays, moves, open, close } = P;
  if (t < open.t1) { const x = smooth((t + .3) / (open.t1 + .3)), h = homeward(0, 0, k); return { f: K.slerp(start, dirs[0], x), d: Math.exp(mix(Math.log(3.7 / k), Math.log(h.d), x)) }; }
  if (t >= close.t0) { const x = clamp((t - close.t0) / (close.t1 - close.t0), 0, 1), one = towns.length < 2; if (far()) return { f: K.ll(rest[0], rest[1] - 95 * (1 - smooth(x / REST))), d: 3.25 / k };
    return { f: K.slerp(all.f, K.ll(...K.latLon(all.f).map((v, j) => v + (j ? 2.5 : 0))), x * Math.min(1, all.reach * 3)), d: clamp(K.fit(all.reach * 1.04, (L.kind === 'wide' ? .8 : .76) * k), one ? 1.5 : near / k * 1.12, 3.3) * mix(1, 1.05, x) }; }
  for (let i = 0; i < stays.length; i++) {
    const s = stays[i], m = moves[i]; if (t < s.t1 || !m) return homeward(i, clamp((t - s.t0) / (s.t1 - s.t0), 0, 1), k);
    if (t < m.t1) { const l = legs[legOf[i]], x = smooth((t - m.t0) / (m.t1 - m.t0)); return l ? l.over ? { f: K.ll(l.over(x)[0], l.over(x)[1]), d: Math.max(near / k, mix(near / k, 3.2 / k, Math.min(1, Math.sin(Math.PI * x) * 1.6))) } : { f: K.slerp(l.mid, l.dir(x), .5), d: Math.max(near / k, K.fit(l.reach, .66 * k)) } : { f: dirs[i], d: near / k * 1.18 }; }
  }
  return homeward(0, 0, k);
}
const aside = t => { let k = 0; P.stays.forEach((s, i) => { if (o.places[i].photos.length) k = Math.max(k, ramp(t, s.t0 - .7, s.t0 + Math.min(1.3, (s.t1 - s.t0) * .3)) * (1 - ramp(t, s.t1 - Math.min(.5, (s.t1 - s.t0) * .1), s.t1 + .9))); }); return k; };
/** Where the person is at second t: at home, or on the thread. */
function whereabouts(t) { for (let i = 0; i < P.moves.length; i++) { const m = P.moves[i]; if (t < m.t0) return dirs[i]; if (t < m.t1) return legOf[i] < 0 ? dirs[i] : legs[legOf[i]].dir(smooth((t - m.t0) / (m.t1 - m.t0))); } return dirs.at(-1); }
function pose(t, L) {
  const q = K.glide(x => raw(x, L), t, span, 17), hold = dirs.length ? 1 - ramp(t, P.close.t0, P.close.t0 + Math.max(.8, span * 1.4)) : 0; if (hold > 0) q.f = K.slerp(q.f, K.keepInView(q, whereabouts(t), .62 * clamp(room(L), .5, 1)).f, hold);
  const k = aside(t), at = [0, 1].map(j => mix(L.pin[j], L.pinAside[j], k)); q.tilt = K.lean(q.d); q.ox = at[0] / L.W - .5; q.oy = at[1] / L.H - .5; return q;
}
const screen = (p, L) => K.toScreen(p, L.W, L.H);
/** Put houses in their places for a camera pose; on(i) and hop(i) say how they stand. */
const settleHomes = (d, on, hop) => homes.forEach((h, i) => h.set(d, on(i) * K.facing(dirs[i], d), hop(i)));
/** Where a town's houses are on screen: { at: their middle, rx, ry: half their width and height }. */
const spotOf = (t, L) => { const s = t.who.map(i => [screen(homes[i].foot(), L), screen(homes[i].head(), L)]), h = Math.max(24 * L.u, Math.abs(s[0][0][1] - s[0][1][1])), x = s.map(q => q[0][0]), y = s.flat().map(q => q[1]), x0 = Math.min(...x), x1 = Math.max(...x), y0 = Math.min(...y), y1 = Math.max(...y); return { at: [(x0 + x1) / 2, (y0 + y1) / 2], rx: (x1 - x0) / 2 + h * .5, ry: (y1 - y0) / 2 + h * .06 }; };
function waysFor(L) { // where each tag stands in the closing shot, chosen once for a frame shape
  const id = L.W + 'x' + L.H; if (!ways.has(id)) { const { t0, t1 } = P.close, times = (far() ? [.8, 1] : [.42, .7, 1]).map(x => mix(t0, t1, x)), hid = new Set(), shots = times.map(t => { const q = pose(t, L); K.aim(q, L.W, L.H); settleHomes(q.d, () => 1, () => 0); return towns.map((w, i) => { if (K.facing(w.p, q.d) < .7) hid.add(i); return hid.has(i) ? { at: [-1e6, -1e6], rx: 1, ry: 1 } : spotOf(w, L); }); }); ways.set(id, settle(towns.map((w, i) => ({ ...tagOf(w), rank: w.who.length * 2 + (i ? 0 : 9) + (w.who.includes(homes.length - 1) ? 5 : 0) })), shots, L)); } return ways.get(id);
}
const tagOf = w => ({ name: w.city.name, sub: w.sub, iso: o.show.flags ? w.city.iso : '' });

/* ---------- drawing ---------- */
film.page = () => ({ bg: LOOK.stage, ink: LOOK.stageInk });
film.render = (t, c) => {
  const W = c.canvas.width, H = c.canvas.height, L = layoutOf(W, H), { u } = L, n = homes.length, tags = n && o.show.names, way = tags && t > P.close.t0 - 1 ? waysFor(L) : null, q = pose(t, L), mid = K.aim(q, W, H), { stays, moves, close } = P;
  const m = moves.findIndex(s => t >= s.t0 && t < s.t1), went = i => { const s = moves[i]; return !s ? 0 : smooth((t - s.t0) / (s.t1 - s.t0)); }, born = i => stays[i].t0 - .35; fleet?.hide();
  legOf.forEach((j, i) => { if (j >= 0) K.drawLeg(legs[j], went(i), q.d, { thick: i === m ? 1.25 : 1.05 }); });
  if (m >= 0 && legOf[m] >= 0) { const l = legs[legOf[m]], p = went(m), s = moves[m], big = smooth((t - s.t0) / .5) * smooth((s.t1 - t) / .5); if (l.w > .012) K.drive(fleet, l, p, .82 * big, q.d, t); }
  settleHomes(q.d, i => K.pop(t, i ? born(i) : Math.max(0, stays[0].t0 - 1.5), .8), i => { const x = (t - close.t0 - Math.min(2, (close.t1 - close.t0) * .3) - i * Math.min(.32, 2.6 / n)) / .55; return x > 0 && x < 1 ? Math.sin(Math.PI * x) * .55 : 0; });
  for (const { first, lift, k } of lifts) { let live = 0; o.places.forEach((p, i) => { if (K.countryOf(p.city) === k) live = Math.max(live, ramp(t, born(i) - .4, born(i) + .8) * (1 - ramp(t, stays[i].t1 + .2, stays[i].t1 + 1.6))); }); const on = ramp(t, first ? born(first) - .4 : Math.max(0, stays[0].t0 - 2), first ? born(first) + .8 : stays[0].t0); lift.set(LOOK.hot, on * mix(.62, 1, live), on * mix(.5, 1, live), q.d); }
  K.compose(c, mid);

  if (tags) {
    const len = close.t1 - close.t0, from = close.t0 + (far() ? len * (REST - .04) : Math.min(1.1, len * .2)), end = ramp(t, from, from + Math.min(.9, len * .16)), spots = towns.map(w => spotOf(w, L));
    if (t >= close.t0) towns.forEach((w, i) => { if (way[i]) tag(c, tagOf(w), spots[i], way[i], end * K.facing(w.p, q.d), L); });
    else if (m >= 0 && legOf[m] >= 0) { const s = moves[m], k = ramp(t, s.t0 + .5, s.t0 + 1.1) * (1 - ramp(t, s.t1 - .8, s.t1 - .25)), held = [spots[towns.findIndex(w => w.who.includes(m + 1))]].map(z => [z.at[0] - z.rx * 1.2, z.at[1] - z.ry * 1.2, z.rx * 2.4, z.ry * 2.4]), l = legs[legOf[m]], [vx, vy] = screen(l.dir(went(m)).multiplyScalar(l.rise(went(m))), L); held.push([vx - 46 * u, vy - 46 * u, 92 * u, 92 * u]);
      const seen = towns.map((w, i) => ({ w, i })).filter(({ w }) => w.who[0] <= m).sort((a, b) => Math.max(...b.w.who.filter(x => x <= m)) - Math.max(...a.w.who.filter(x => x <= m))); for (const { w, i } of seen.slice(0, 1)) tag(c, tagSoFar(w, m), spots[i], sideOf(legs[legOf[m]]), k * K.facing(w.p, q.d), L, held); }
  }
  stays.forEach((s, i) => { const pics = o.places[i].photos; if (pics.length && t > s.t0 && t < s.t1 + .1) { const h = screen(homes[i].foot().lerp(homes[i].head(), .5), L); drawPrints(c, pics, L.prints, s, t, h, u); } });
  door(c, L); words(c, t, L);
};
const tagSoFar = (w, m) => { const ys = [...new Set(w.who.filter(i => i <= m).map(i => o.places[i].year).filter(Number.isFinite))]; return { ...tagOf(w), sub: ys.length ? String(ys.at(-1)) : '' }; };
// On a journey the tag of the place left behind sits away from the direction of travel. The side is fixed for the whole move.
const sideOf = l => l.dir(.12).y > l.a.y ? [0, 1] : [0, -1];

function words(c, t, L) {
  const { u, W, H, kind } = L, n = homes.length, { stays, moves, open, close, Y } = P, wide = kind === 'wide', tall = kind === 'tall', timed = n && Y.known, pad = wide ? 48 * u : tall ? 150 * u : 142 * u, inTitle = o.head.length ? 1 - ramp(t, open.t1 - .75, open.t1 - .2) : 0;
  let roll = Y.from; if (timed) for (let j = 0; j < P.turns.length && P.turns[j].t < t; j++) roll += smooth((t - P.turns[j].t) / P.turns[j].len); roll = Math.min(roll, Y.to);
  const now = timed ? Math.min(P.year(t), Math.max(Y.to, P.year(1e9))) : 0, line = timed ? marks(c, L, { from: Y.from, to: Math.max(Y.to, Y.from + 1), now: Math.min(now, Math.max(Y.to, Y.from)), moves: [...new Set(o.places.map(p => p.year).filter(Number.isFinite))] }) : L.low;
  // where the year stands, and the space left for words beside or under it
  let box;
  if (wide) { const y = timed ? Math.round(line) : 296 * u; if (timed) { bigYear(c, roll, pad - 6 * u, y - 26 * u, L.big); c.fillStyle = '#fff1e0'; c.fillRect(0, y - 4 * u, L.inner, 8 * u); } box = { x: pad, y: y + 34 * u, w: 438 * u, h: H - y - 34 * u - 40 * u, u }; }
  else if (tall) { const y = L.top + (timed ? 312 : 0) * u; if (timed) bigYear(c, roll, pad - 8 * u, y - 24 * u, L.big); box = { x: pad, y: y + (timed ? 14 : 70) * u, w: W - pad - 56 * u, h: H - y - (timed ? 66 : 130) * u, u }; }
  else { const y = L.top + 206 * u; if (timed) bigYear(c, roll, pad - 5 * u, y, L.big); const x = timed ? 622 * u : pad; box = { x, y: L.top + 52 * u, w: W - x - 40 * u, h: H - L.top - 92 * u, u }; }
  // the opening
  if (inTitle > 0) { const [a, b] = o.head, top = wide ? { x: pad, y: 78 * u, w: L.inner - pad - 40 * u, h: (timed ? L.low - L.big - 78 * u : H - 160 * u), u } : box, k = inTitle, two = b != null; column(c, two ? [{ text: a, face: SHOW, px: (wide ? 128 : tall ? 132 : 92) * u, lead: 1.02, one: true, most: 2, k }, { text: b, face: HAND, weight: 500, px: (wide ? 50 : tall ? 54 : 41) * u, lead: 1.24, gap: 22 * u, most: 5, k }] : [{ text: a, face: SHOW, px: (wide ? 96 : tall ? 104 : 72) * (a === o.name ? 1.34 : 1) * u, lead: 1.08, one: a === o.name, most: 5, k }], top); }
  // at home, on the way, and the last shot
  stays.forEach((s, i) => { const len = s.t1 - s.t0, k = ramp(t, s.t0 - .15, s.t0 + Math.min(.5, len * .25)) * (1 - ramp(t, s.t1 - Math.min(.45, len * .15), s.t1)); if (k <= 0) return; const p = o.places[i], b = k * ramp(t, s.t0 + .1, s.t0 + Math.min(.8, len * .35)), d = k * ramp(t, s.t0 + Math.min(.5, len * .15), s.t0 + Math.min(1.3, len * .5)), ys = yearsLine(i) || (o.show.flags && o.show.names ? p.city.country : ''), iso = o.show.flags && ys ? p.city.iso : '';
    column(c, [{ text: o.show.names ? p.city.name : '', face: SHOW, px: (wide ? 86 : tall ? 112 : 76) * u, lead: 1.06, one: true, most: 2, k }, { text: ys, iso, face: HAND, weight: 600, px: (wide ? 41 : tall ? 50 : 38) * u, gap: (tall ? 12 : 8) * u, k: b }, { text: p.line, face: HAND, weight: 500, px: (wide ? 45 : tall ? 56 : 41) * u, lead: 1.24, gap: (tall ? 22 : 16) * u, most: 5, k: d }], box); });
  moves.forEach((s, i) => { const k = ramp(t, s.t0 + .1, s.t0 + .55) * (1 - ramp(t, s.t1 - .6, s.t1 - .18)); if (k <= 0) return; const p = o.places[i + 1], hop = legOf[i] < 0, text = hop ? o.show.names ? `Another home in ${p.city.name}` : 'Another home' : o.show.names ? `${BY[p.mode] || BY.plane} to ${p.city.name}` : BY[p.mode] || BY.plane; column(c, [{ text, face: HAND, weight: 500, px: (wide ? 50 : tall ? 60 : 44) * u, lead: 1.2, most: 4, k }], box); });
  if (t > close.t0 && n) {
    const len = close.t1 - close.t0, k = i => ramp(t, close.t0 + Math.min(.5, len * .08) + i * Math.min(.42, len * .055), close.t0 + Math.min(1.2, len * .2) + i * Math.min(.42, len * .055)), big = (wide ? 82 : tall ? 88 : 56) * u, small = (wide ? 45 : tall ? 46 : 36) * u, S = o.sums, last = { text: o.closing, face: HAND, weight: 500, lead: 1.24, k: k(S.length + 1) }, row = (s, i) => ({ runs: [[s[0], SHOW, big], [' ' + s[1], HAND, small, 500]], px: big, k: k(i), gap: (wide ? 6 : 2) * u });
    if (!S.length) column(c, [{ ...last, px: (wide ? 64 : tall ? 72 : 48) * u, most: 7 }], box);
    else if (wide) { const used = column(c, S.map(row), { ...box, h: o.closing ? 400 * u : box.h }); column(c, [{ ...last, px: 47 * u, most: 6 }], { ...box, y: box.y + used + 44 * u, h: box.h - used - 44 * u, w: 470 * u }); }
    else if (tall) { const h = pairs(c, S.map(row), box, 46 * u); column(c, [{ ...last, px: 53 * u, most: 5 }], { ...box, y: box.y + h + 30 * u, h: box.h - h - 30 * u }); }
    else { column(c, S.map(row), box); if (timed) column(c, [{ ...last, px: 38 * u, most: 5 }], { x: pad, y: L.top + 250 * u, w: 430 * u, h: H - L.top - 290 * u, u }); else if (o.closing) column(c, [{ ...last, px: 38 * u, most: 5 }], { ...box, x: 600 * u, w: W - 640 * u }); }
  }
}
