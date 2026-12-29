/* The globe behind the world recap: where it turns, the flights between my races, and where a race lands on the picture.
   film.js draws everything on top. use(o, P) hands over the film's settings and plan. */
import * as K from '../globe.js';
const { V, clamp, mix, ramp, smooth } = K;
const LOOK = { name: 'Track', bg: '#a93018', glow: '#dc5f3c', sea: '#10606f', grid: '#2f7f8b', land: ['#f4e7b9', '#e8dfa2', '#d9d98f', '#efe1ad', '#e0d497'], side: '#8a5a35', border: '#b48f5c', hot: '#ffd23c', route: '#ffffff', dash: '#ffd9c4', ink: '#17181c', paper: '#ffffff', halo: '#ffcfae', plane: '#ffffff' };
/** In the calendar the globe turns at most about this fast on average, in radians a second, and rests this long at a race. */
export const TURN = 1.05, REST = .7;
let o = null, P = null, group = null, fleet = null, legs = [], built = '', stops = [], now = null; const wrap = d => ((d + 180) % 360 + 360) % 360 - 180;
export function set(opts) { // flights only change with the races
  o = opts; const mine = o.mode === 'mine', key = JSON.stringify([mine, mine && o.races.map(r => [r.lat, r.lon])]); if (key === built) return; built = key; K.paint(LOOK); group = K.newGroup(group); fleet ??= K.newFleet({ accent: '#d6431f', body: '#ffffff' }); legs = [];
  if (mine) { const pairs = o.races.slice(1).map((r, i) => ({ i: i + 1, from: o.races[i], to: r })).filter(q => K.ll(q.from.lat, q.from.lon).angleTo(K.ll(q.to.lat, q.to.lon)) > .012); legs = K.makeLegs(pairs.map(q => ({ from: q.from, to: q.to, mode: 'plane' })), group, { route: '#ffffff', dash: '#ffd9c4', edge: '#3a120a' }).map((l, j) => ({ ...l, i: pairs[j].i })); }
  K.puffs(legs.flatMap(l => l.some), .02);
}
/** Angle between two races, for the length of a flight. */
export const apart = (a, b) => K.ll(a.lat, a.lon).angleTo(K.ll(b.lat, b.lon));
export function use(opts, plan) { // the places the globe turns to, with longitudes that never jump the long way round
  o = opts; P = plan; const list = P.mine ? o.races.map((r, i) => ({ r, t: P.at[i] })) : P.bibs.map(b => ({ r: b.r, t: b.t0 })); let lon = list[0]?.r.lon ?? 100; stops = list.map(({ r, t }) => { lon += wrap(r.lon - lon); return { t, lat: r.lat, lon, l: legs.find(q => o.races[q.i] === r) }; });
}
const hold = () => (P.mine ? 1.55 : REST) * P.k;
function raw(t) { // turn from place to place, resting at each
  if (!stops.length) return { lat: 15, lon: 100 + t * 5, d: 2.7 }; const near = P.mine ? 1.05 : 2.3; if (t <= stops[0].t) return { lat: stops[0].lat, lon: stops[0].lon, d: near }; for (let i = 1; i < stops.length; i++) { const a = stops[i - 1], b = stops[i]; if (t > b.t) continue; const from = Math.min(a.t + hold(), b.t - .3), x = smooth((t - from) / (b.t - from)), wide = b.l && P.mine ? Math.max(0, K.fit(b.l.reach, .62) - near) : 0; return { lat: mix(a.lat, b.lat, x), lon: mix(a.lon, b.lon, x), d: near + wide * Math.sin(Math.PI * x) }; } const e = stops.at(-1); return { lat: e.lat, lon: e.lon, d: near };
}
function flight(t) { for (const l of legs) { const from = P.at[l.i - 1] + 1.5 * P.k, to = P.at[l.i] - .05; if (t >= from - .2 && t <= to + .3) return { l, p: smooth((t - from) / (to - from)), from, to }; } return null; }
function pose(t, W, H) {
  const k = P.k, wide = W > H * 1.2, tall = W < H * .8, span = P.mine ? .7 : .55, n = 16, dt = 2 * span / n; let w = 0, lat = 0, lon = 0, d = 0; for (let i = Math.ceil((t - span) / dt); i * dt < t + span; i++) { const e = Math.cos((i * dt - t) / span * Math.PI / 2) ** 2; if (e < 1e-9) continue; const q = raw(clamp(i * dt, P.run0, P.run1)); lat += q.lat * e; lon += q.lon * e; d += Math.log(q.d) * e; w += e; }
  let q = { lat: lat / w * .86, lon: lon / w, d: Math.exp(d / w) * (tall && !P.mine ? 1.25 : 1), ox: wide ? (P.mine ? .08 : .13) : 0, oy: P.mine ? (tall ? .06 : .1) : tall ? .03 : wide ? -.03 : .05 };
  const titled = o.show.title && o.title, first = stops[0] || { lon: 100 }, last = stops.at(-1) || { lon: 100 }, open = { lat: 14, lon: first.lon - 34 + t * 7, d: tall ? 3.3 : 2.75, ox: 0, oy: titled ? (tall ? .08 : wide ? .3 : .24) : 0 }, end = { lat: 16, lon: last.lon + (t - P.end) * 7, d: wide ? 2.95 : 3.35, ox: wide ? .2 : 0, oy: wide ? -.05 : tall ? .12 : .15 }, blend = (a, b, x) => ({ lat: mix(a.lat, b.lat, x), lon: mix(a.lon, b.lon, x), d: Math.exp(mix(Math.log(a.d), Math.log(b.d), x)), ox: mix(a.ox, b.ox, x), oy: mix(a.oy, b.oy, x) });
  q = blend(open, q, ramp(t, P.run0 - 1.2 * k, P.run0 + .4 * k)); if (t > P.end - .6 * k) q = blend(q, end, ramp(t, P.end - .5 * k, P.end + 1.1 * k)); let out = { f: K.ll(clamp(q.lat, -72, 72), q.lon), d: q.d, tilt: K.lean(q.d) * .8, ox: q.ox, oy: q.oy }; const go = P.mine && flight(t); if (go) out = { ...out, ...K.keepInView(out, go.l.dir(go.p), .62) }; return out;
}
let mid = null;
export function aim(t, W, H) { now = pose(t, W, H); mid = K.aim(now, W, H); return now; }
/** Where a race is on the picture: [x, y, how clearly it is on the near side, 0-1]. Call after aim(). */
export function at(r, W, H) { const p = K.ll(r.lat, r.lon), s = K.toScreen(p.clone().multiplyScalar(K.TOP), W, H); return [s[0], s[1], K.facing(p, now.d)]; }
export function draw(c, t) {
  fleet.hide(); for (const l of legs) { const from = P.at[l.i - 1] + 1.5 * P.k, to = P.at[l.i] - .05, p = smooth((t - from) / (to - from)); K.drawLeg(l, p, now.d, { dashes: p > 0 && p < 1, visible: t > from - .1, thick: p >= 1 ? .75 : 1 }); } const go = P.mine && flight(t); if (go) K.drive(fleet, go.l, go.p, ramp(t, go.from - .2, go.from) * (1 - ramp(t, go.to, go.to + .25)), now.d, t); K.driftClouds(o.show.clouds, t); K.compose(c, mid, { skip: true });
}
/** Flights for the travel sound, in story time. */
export const flights = () => legs.map(l => ({ t0: P.at[l.i - 1] + 1.5 * P.k, t1: P.at[l.i] - .05, side: l.side }));
