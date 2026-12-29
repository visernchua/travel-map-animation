/* Year in travel: every trip of one year on one globe, in date order. Each month has its own colour, so lines, visited countries,
   the sky and the ruler at the bottom all tell when. render(t, ctx) is a pure function of time. */
import * as K from '../globe.js';
import { box, counter, digits, flag, flagAt, font, kmText, labelSize, labels, pickSides, short, unit, wrap } from '../draw.js';
import { MODES } from '../modes.js';
import { SHORT, dayText, kmBetween, lapText, least, legsOf, monthAt, monthNow, same, timetable, totals } from './year.js';
const { clamp, mix, ramp, smooth, blendColor } = K;

export const TINT = ['#2f74b5', '#5560bd', '#159488', '#3f9a48', '#8c9618', '#d79300', '#e8720c', '#e0452b', '#c5274f', '#a2378c', '#7447a6', '#24479b'];
const SKY = ['#a9cde8', '#bcc0ec', '#9fdacf', '#b2dca6', '#dbde8a', '#f8d468', '#fbb974', '#f6a08a', '#eb97a8', '#d79fcd', '#b6a0d6', '#93a8d9'], NIGHT = { bg: '#13203c', glow: '#2f4f82' };
export const LOOKS = { seasons: { ...K.LOOKS.plaster, name: 'Seasons', monthly: true }, marigold: K.LOOKS.marigold, toy: K.LOOKS.toy, blossom: K.LOOKS.blossom, midnight: K.LOOKS.midnight };

export const film = { duration: 20, least: 8, timing: null, km: 0, trips: [], legs: () => legs, pose: t => pose(t) };
let o = null, look, key = '', group, fleet = null, legs = [], pins = [], lifts = [], trips = [], plan, sum, mid, span = .5, sides = {}, sidesFor = '';
const tintOf = date => look.monthly ? TINT[clamp(Math.floor(monthAt(date)), 0, 11)] : look.route;

film.set = opts => {
  o = opts; const id = JSON.stringify([o.home, o.trips, o.look]);
  if (id !== key) { key = id; build(); }
  film.least = least(legs); film.duration = o.length; plan = timetable(o.length, legs); legs.forEach((l, i) => Object.assign(l, plan.legs[i])); sides = {}; sidesFor = '';
  trips.forEach(t => { t.t0 = legs[t.first].t0; t.t1 = legs[t.last].t1; }); film.trips = o.trips.map((_, i) => trips.find(t => t.i === i) || null);
  for (const p of pins) p.t0 = p.home ? plan.intro * .45 : legs[p.leg].t0 - .15; for (const c of lifts) for (const e of c.events) e.t = e.leg < 0 ? plan.intro * .4 : legs[e.leg].t1 - .25;
  const long = legs.map(l => l.t1 - l.t0).sort((a, b) => a - b); span = clamp((long[long.length >> 1] || 1) * .42, .22, .7);
  const news = lifts.filter(c => c.visit).sort((a, b) => a.visit.t - b.visit.t); film.order = news;
  film.timing = { T: o.length, legs: legs.map(l => ({ t0: l.t0, t1: l.t1, mode: l.mode, side: l.side })), pings: [...news.map((c, i) => ({ t: c.visit.t + .25, step: i % 10, vol: .22 })), ...(legs.length ? [2, 4, 7].map((step, i) => ({ t: Math.min(o.length - .5, plan.end + 1.1 + i * .16), step, vol: .26 })) : [])] };
};

function build() {
  look = LOOKS[o.look] || LOOKS.seasons; K.paint(look); group = K.newGroup(group); fleet?.remove(); fleet = K.newFleet();
  legs = K.makeLegs(legsOf(o.home, o.trips).map(l => ({ ...l, color: tintOf(o.trips[l.trip].date) })), group, { edge: look.monthly ? '#ffffff' : null });
  trips = []; legs.forEach((l, i) => { let t = trips.at(-1); if (!t || t.i !== l.trip) trips.push(t = { i: l.trip, first: i, last: i, date: o.trips[l.trip].date, tint: l.color, places: [], km: 0, pins: [0] }); t.last = i; t.km += l.km; if (!same(l.to, o.home) && !t.places.some(p => same(p.city, l.to))) t.places.push({ city: l.to, leg: i }); l.t = t; });
  pins = [Object.assign(K.makePin(o.home, group, { color: look.monthly ? '#16222b' : look.route, size: 1.15 }), { home: true })];
  legs.forEach((l, i) => { if (same(l.to, o.home)) return; let k = pins.findIndex(p => same(p.s, l.to)); if (k < 0) { k = pins.push(Object.assign(K.makePin(l.to, group, { color: l.color }), { leg: i })) - 1; } if (!l.t.pins.includes(k)) l.t.pins.push(k); });
  // The home country is marked from the start; a country takes the colour of the month you first travelled to it.
  const at = new Map(), put = (city, e) => { const k = K.countryOf(city); if (k < 0) return null; if (!at.has(k)) at.set(k, { lift: K.makeLift(k, group), events: [], iso: city.iso, name: city.country }); const c = at.get(k); c.events.push(e); return c; };
  put(o.home, { leg: -1, color: look.monthly ? '#c9bfa8' : blendColor(look.hot, look.land[0], .55) });
  const seen = []; legs.forEach((l, i) => { if (same(l.to, o.home) || seen.includes(l.to.iso)) return; seen.push(l.to.iso); const e = { leg: i, color: look.monthly ? l.color : look.hot }, c = put(l.to, e); if (c) { if (!c.visit) c.visit = e; } });
  lifts = [...at.values()];
  const path = legs.flatMap(l => l.some.filter((_, i) => i % 3 === 0)); K.puffs(path, .03);
  const c = path.reduce((s, q) => s.add(q), new K.V()); mid = c.length() > path.length * .08 ? c.normalize() : K.ll(o.home.lat, o.home.lon);
  sum = totals(o.home, o.trips, legs); film.sum = sum; film.km = sum.km; if (sum.far) sum.far.km = kmBetween(o.home, sum.far.city);
}

/* ---------- when and where ---------- */
function where(t) {
  if (!legs.length) return { i: -1, p: 0, kind: 'none' }; const s = plan.seg.find(q => t < q.t1) || plan.seg.at(-1), x = clamp((t - s.t0) / (s.t1 - s.t0 || 1), 0, 1);
  if (s.kind === 'leg') return { i: s.leg, p: smooth(x), kind: 'leg' }; if (s.kind === 'gap') return { i: x < .5 ? s.leg - 1 : s.leg, p: x < .5 ? 1 : 0, kind: 'gap', x, next: s.leg };
  return s.kind === 'intro' ? { i: 0, p: 0, kind: 'intro', x } : { i: legs.length - 1, p: 1, kind: 'end', x };
}
const spot = s => { if (s.kind === 'gap') { const a = legs[s.next - 1], b = legs[s.next]; return K.slerp(a.dir(1), b.dir(0), smooth(s.x)); } return legs[s.i].dir(s.p); };
const raw = t => { const { i, p } = where(t), l = legs[i]; return { f: K.slerp(l.mid, l.dir(p), .4), d: Math.max(K.fit(l.reach, .8), o.camera === 'globe' ? 2.9 : .36) }; };
let aspect = 16 / 9;
const follow = t => { const q = K.keepInView(K.glide(raw, t, span), spot(where(t)), .56); return { ...q, tilt: K.lean(q.d), oy: aspect > .8 ? -.045 : -.02 }; };
const homeDir = () => K.ll(o.home.lat, o.home.lon);
function openPose(t) { const [lat, lon] = K.latLon(homeDir()); return { f: K.ll(clamp(lat * .6, -30, 38), lon - 30 + t * 3), d: 3.3, tilt: 0, ...(o.showTitle && o.title ? aspect > 1.2 ? { ox: .19 } : aspect < .8 ? { oy: .09 } : { oy: .17, d: 4.6 } : {}) }; }
const room = () => aspect > 1.2 ? { ox: .215, oy: 0, d: 3.55 } : aspect < .8 ? { ox: 0, oy: -.2, d: 3.9 } : { ox: 0, oy: -.262, d: 6.1 };
function pose(t) {
  if (!legs.length) return openPose(t);
  if (t < plan.intro) return K.blendPose(openPose(t), follow(t), Math.pow(ramp(t, o.showTitle && o.title ? plan.intro * .3 : 0, plan.intro), 1.5)); // the title has the stage first
  if (t <= plan.end) return follow(t);
  // The closing shot turns the globe once, so every line passes by, and comes to rest on the middle of the year's travels.
  const a = follow(plan.end), x = clamp((t - plan.end) / (plan.T - plan.end), 0, 1), k = ramp(t, plan.end, plan.end + 1.5), e = 1 - Math.pow(1 - Math.pow(x, 1.35), 2.7), [la, oa] = K.latLon(a.f), [lb, ob] = K.latLon(mid), turn = ((ob - oa) % 360 + 540) % 360 - 180, r = room();
  return { f: K.ll(mix(la, clamp(lb * .7, -22, 30), k), oa + (turn + 360) * e), d: Math.exp(mix(Math.log(a.d), Math.log(r.d), k)), tilt: mix(a.tilt, 0, k), ox: mix(0, r.ox, k), oy: mix(a.oy, r.oy, k) };
}
/** Background colours: they follow the months, and night falls for the closing shot. */
function sky(t) {
  if (!look.monthly) return { bg: look.bg, glow: look.glow, night: 0 }; const m = clamp(legs.length ? monthNow(t, plan, legs, o.trips) - .5 : 0, 0, 11), i = Math.min(10, Math.floor(m)), n = legs.length ? ramp(t, plan.end + .2, plan.end + 1.7) : 0, base = blendColor(SKY[i], SKY[i + 1], m - i);
  return { bg: blendColor(base, NIGHT.bg, n), glow: blendColor(blendColor(base, '#ffffff', .62), NIGHT.glow, n), night: n };
}
film.page = t => { if (!look.monthly) return { bg: look.stage, ink: look.stageInk }; const s = sky(t); return { bg: blendColor(s.bg, '#0b1424', s.night > .5 ? .2 : .07), ink: s.night > .5 ? '#ffffff' : '#16222b' }; };

/* ---------- one frame ---------- */
film.render = (t, c) => {
  const W = c.canvas.width, H = c.canvas.height, u = unit(c); aspect = W / H; t = clamp(t, 0, film.duration); if (sidesFor !== W + 'x' + H) { sidesFor = W + 'x' + H; sides = {}; for (const r of trips) sides[r.i] = settle(r, W, H); }
  const s = where(t), q = pose(t), centre = K.aim(q, W, H), l = legs[s.i], over = legs.length ? ramp(t, plan.end, plan.end + .6) : 0;
  legs.forEach((g, i) => { const now = l && g.trip === l.trip && over < 1, p = i < s.i ? 1 : i > s.i ? 0 : s.p; K.drawLeg(g, p, q.d, { dashes: now && s.kind !== 'intro' && t < plan.end, thick: i === s.i && !over ? 1.15 : mix(.72, .9, over), visible: p > 0 || now }); });
  fleet.hide();
  if (l && over < 1) {
    const g = 1 - over; fleet.paint.accent.color.set(l.color);
    if (s.kind === 'gap') { const a = legs[s.next - 1], b = legs[s.next], stay = same(a.to, b.from) && a.mode === b.mode && (a.mode === 'plane' || a.mode === 'car'); if (stay) K.drive(fleet, a, 1, 1, q.d, t, [b, smooth(s.x)]); else if (s.x < .5) K.drive(fleet, a, 1, 1 - s.x * 2, q.d, t); else K.drive(fleet, b, 0, s.x * 2 - 1, q.d, t); }
    else K.drive(fleet, l, s.p, s.kind === 'intro' ? ramp(s.x, .5, .8) : g, q.d, t);
  }
  for (const p of pins) p.set(q.d, K.pop(t, legs.length ? p.t0 : .3) * (over ? mix(1, .7, over) : 1));
  for (const a of lifts) { let color = look.land[0], k = 0, was = null; for (const e of a.events) if (t > e.t) { const x = ramp(t, e.t, e.t + .7); color = was ? blendColor(was, e.color, x) : e.color; k = was ? 1 : x; was = e.color; } a.lift.set(color, k, k * (a.visit && t > a.visit.t ? 1 : .35), q.d); }
  K.driftClouds(o.clouds, t - film.duration / 2); const s0 = sky(t); K.compose(c, centre, s0);
  const held = []; if (legs.length) { if (o.distance) held.push(counter(c, { label: 'Total distance', value: legs.slice(0, s.i).reduce((k, g) => k + g.km, 0) + l.km * s.p, max: film.km, unit: 'km', x: 48 * u, y: 48 * u, k: ramp(t, plan.intro * .72, plan.intro) * (1 - over) })); if (o.countries) held.push(...passport(c, t, W, u, over)); }
  if (o.names && legs.length) cityNames(c, t, s, q, W, H, held, over); if (!legs.length && o.names) labels(c, [{ name: o.home.name, sub: 'Home', iso: o.flags ? o.home.iso : '', at: K.toScreen(pins[0].head(), W, H), how: 'up', k: clamp(K.pop(t, .3), 0, 1) }], held, 20);
  if (o.showTitle && o.title) titleCard(c, W, H, u, t); if (legs.length) { strip(c, W, H, u, t, s, over); finale(c, W, H, u, t, s0.night); } c.globalAlpha = 1;
};

/* ---------- lettering ---------- */
const HEAD = 250; // height the ruler takes at the bottom, in u
const tag = (a, W, H) => ({ name: a.s.name, sub: a.home ? 'Home' : a.s.country, iso: o.flags ? a.s.iso : '', at: K.toScreen(a.head(), W, H) });
// Choose each label's side once per trip, as the picture stands when that city is reached, so labels never jump.
function settle(r, W, H) {
  const out = {}; for (const k of r.pins) { const a = pins[k], i = a.home ? r.first : legs.findIndex((l, j) => j >= r.first && same(l.to, a.s)), q = follow(a.home ? r.t0 + .02 : legs[i].t1); K.aim(q, W, H); for (const j of r.pins) pins[j].set(q.d, 1);
    const near = r.pins.filter(j => pins[j].p.angleTo(q.f) < 1.2); if (!near.includes(k)) near.push(k); out[k] = pickSides(near.map(j => tag(pins[j], W, H)), W, H, HEAD)[near.indexOf(k)]; } return out;
}
function cityNames(c, t, s, q, W, H, held, over) {
  const r = legs[s.i].t, l = legs[s.i], k0 = (1 - over) * ramp(t, plan.intro * .5, plan.intro * .8), first = p => same(pins[p].s, l.to) ? 0 : same(pins[p].s, l.from) ? 1 : 2;
  const items = [...r.pins].sort((a, b) => first(a) - first(b)).map(p => { const a = pins[p], i = a.home ? -1 : legs.findIndex((g, j) => j >= r.first && same(g.to, a.s)); const from = a.home ? 0 : legs[i].t0 - .1, out = a.home ? 1 : 1 - ramp(t, r.t1 + .05, r.t1 + .35); const o1 = tag(a, W, H), how = sides[r.i]?.[p] || 'up', u = unit(c), z = labelSize(o1, u), top = how === 'up' ? o1.at[1] - z.h - 20 * u : how === 'down' ? o1.at[1] + 48 * u : o1.at[1] - z.h / 2, left = how === 'right' ? o1.at[0] + 26 * u : how === 'left' ? o1.at[0] - z.w - 26 * u : 0, right = how === 'right' || how === 'left' ? left + z.w : 0; // a label leaves before the frame would cut it
    const whole = ramp(top, -14 * u, 14 * u) * ramp(left, -14 * u, 0) * (1 - ramp(right, W, W + 14 * u)) * (how === 'up' || how === 'down' ? ramp(o1.at[0], -20 * u, 10 * u) * (1 - ramp(o1.at[0], W - 10 * u, W + 20 * u)) : 1);
    return { ...o1, how, k: k0 * ramp(t, from, from + .35) * out * whole * K.facing(a.p, q.d) }; }); labels(c, items, held, HEAD);
}
// Countries so far, with their flags collected underneath.
function passport(c, t, W, u, over) {
  const k = ramp(t, plan.intro * .72, plan.intro) * (1 - over); if (k <= 0) return []; const got = film.order.filter(a => t >= a.visit.t), b = counter(c, { label: 'Countries', value: got.length, max: Math.max(10, sum.countries.length), x: W - 48 * u, y: 48 * u, right: true, k }), out = [b];
  if (o.flags && got.length) { const h = 42 * u, w = h * 4 / 3 + 10 * u, per = aspect < .8 ? 5 : 6, show = got.slice(-per * 2), y = 192 * u; show.forEach((a, i) => { const e = K.pop(t, a.visit.t + .1, .5), x = W - 48 * u - (i % per + 1) * w + 10 * u, yy = y + Math.floor(i / per) * (h + 10 * u), z = Math.max(.01, e); c.save(); c.globalAlpha = k * clamp(e * 2, 0, 1); c.translate(x + (w - 10 * u) / 2, yy + h / 2); c.scale(z, z); flag(c, a.iso, -(w - 10 * u) / 2, -h / 2, h); c.restore(); }); const n = Math.min(per, show.length); out.push({ x: W - 48 * u - n * w, y, w: n * w, h: Math.ceil(show.length / per) * (h + 10 * u), k }); } return out;
}
function titleCard(c, W, H, u, t) {
  const k = legs.length ? 1 - ramp(t, plan.intro * .4, plan.intro * .6) : 1; if (k <= 0) return; const wide = aspect > 1.2, m = 84 * u, w = wide ? W * .4 : W - 2 * m, max = wide ? 4 : 2; let px = (wide ? 168 : 138) * u, ls;
  for (; px > 40 * u; px *= .94) { font(c, px); ls = wrap(c, o.title, w); if (ls.length <= max && ls.every(x => c.measureText(x).width <= w)) break; }
  const lh = px * .93, sub = 52 * u, tall = ls.length * lh + (legs.length ? sub * 1.5 : 0); let y = (wide ? (H - tall) / 2 : m) + px * .78; c.globalAlpha = k; c.fillStyle = look.ink; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; font(c, px);
  for (const x of ls) { c.fillText(x, m, y); y += lh; } if (legs.length) { const say = `${sum.trips} ${sum.trips > 1 ? 'trips' : 'trip'} from ${o.home.name}`; short(c, say, w, sub, 600); c.fillText(say, m, y - lh + sub * 1.5); }
}
const light = hex => { const n = parseInt(hex.slice(1), 16), f = x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255); };
const on = hex => light(hex) > .36 ? '#16222b' : '#ffffff';
const monthTint = i => look.monthly ? TINT[i] : look.hot;
/** The year as a ruler of twelve months, with a dot for each trip. */
function ruler(c, x, y, w, h, u, m, paper) {
  const g = 5 * u, cw = (w - 11 * g) / 12, px = v => { const i = Math.min(11, Math.floor(v)); return x + i * (cw + g) + (v - i) * cw; }, a = c.globalAlpha; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  for (let i = 0; i < 12; i++) { const cx = x + i * (cw + g), f = clamp(m - i, 0, 1), col = monthTint(i); c.globalAlpha = a * .32; box(c, cx, y, cw, h, 5 * u, col); if (f > 0) { c.globalAlpha = a; c.save(); c.beginPath(); c.rect(cx, y, cw * f, h); c.clip(); box(c, cx, y, cw, h, 5 * u, col); c.restore(); } c.globalAlpha = a * (m >= i ? 1 : .55); font(c, 27 * u, 600); c.fillStyle = paper; c.fillText(SHORT[i], cx + cw / 2, y + h + 34 * u); }
  for (const r of trips) { const v = monthAt(r.date); c.globalAlpha = a * (v <= m + .01 ? 1 : .6); c.fillStyle = '#fff'; c.beginPath(); c.arc(px(v), y + h / 2, 6.5 * u, 0, 7); c.fill(); }
  c.globalAlpha = a; const mx = px(Math.min(12, m)); c.fillStyle = '#fff'; c.strokeStyle = '#16222b'; c.lineWidth = 6 * u; c.beginPath(); c.arc(mx, y + h / 2, 19 * u, 0, 7); c.fill(); c.stroke(); return a;
}
function strip(c, W, H, u, t, s, over) {
  const k = ramp(t, plan.intro * .72, plan.intro) * (1 - over); if (k <= 0) return; const w = Math.min(W - 96 * u, 1320 * u), h = 188 * u, x = (W - w) / 2, y = H - 48 * u - h + (1 - k) * 60 * u, pad = 34 * u, r = legs[s.i].t, m = monthNow(t, plan, legs, o.trips), n = trips.indexOf(r) + 1;
  c.globalAlpha = k; box(c, x, y, w, h, 18 * u, look.ink); const a = k * (s.kind === 'gap' ? Math.abs(s.x - .5) * 2 : 1), cy = y + 56 * u; c.globalAlpha = a; c.textBaseline = 'middle'; c.textAlign = 'left';
  font(c, 46 * u); const day = dayText(r.date), dw = c.measureText(day).width + 36 * u; box(c, x + pad, cy - 32 * u, dw, 64 * u, 10 * u, look.monthly ? r.tint : look.hot); c.fillStyle = on(look.monthly ? r.tint : look.hot); c.fillText(day, x + pad + 18 * u, cy + 2 * u);
  font(c, 36 * u, 600); c.textAlign = 'right'; c.fillStyle = look.paper; const count = `${aspect > .8 ? 'Trip ' : ''}${n} of ${trips.length}`, nw = c.measureText(count).width; c.fillText(count, x + w - pad, cy + 2 * u);
  let left = x + pad + dw + 28 * u; const space = x + w - pad - nw - 30 * u - left; c.textAlign = 'left';
  if (o.names) { // cities still to come on this trip wait in a paler tone
    let px = 50 * u, list = r.places, more = 0; const wide = () => { font(c, px); return list.reduce((q, p) => q + c.measureText(p.city.name).width + (o.flags && flagAt(p.city.iso) >= 0 ? px * 1.45 : 0) + px * .55, more ? c.measureText(`and ${more} more`).width : -px * .55); };
    while (wide() > space && px > 34 * u) px *= .95; while (wide() > space && list.length > 1) { const now = Math.max(0, r.places.findLastIndex(p => p.leg <= s.i)), from = clamp(now - list.length + 2, 0, r.places.length - list.length + 1); list = r.places.slice(from, from + list.length - 1); more = r.places.length - list.length; }
    for (const p of list) { c.globalAlpha = a * mix(.5, 1, clamp((t - legs[p.leg].t0) / .3, 0, 1)); if (o.flags) { const fw = flag(c, p.city.iso, left, cy - px * .44, px * .88); if (fw) left += fw + px * .27; } font(c, px); c.fillStyle = look.paper; c.fillText(p.city.name, left, cy + 2 * u, x + w - pad - nw - 30 * u - left); left += c.measureText(p.city.name).width + px * .55; }
    if (more) { c.globalAlpha = a * .7; font(c, px * .8, 600); c.fillText(`and ${more} more`, left, cy + 2 * u); }
  }
  c.globalAlpha = k; ruler(c, x + pad, y + 108 * u, w - 2 * pad, 24 * u, u, m, look.paper);
}
// The largest flags that let n of them stand in at most `most` rows, without leaving one alone in the last row where a little shrinking avoids it.
function flagFit(n, w, u, top, most) { for (let r = 1; r <= most; r++) { const per = Math.ceil(n / r), h = Math.min(top, ((w + 14 * u) / Math.max(1, per) - 14 * u) * .75); if (h >= (r < most ? top * .74 : 26 * u)) return [h, per]; } const h = 26 * u; return [h, Math.floor((w + 14 * u) / (h * 4 / 3 + 14 * u))]; }
function finale(c, W, H, u, t, night) {
  const T0 = plan.end + .9; if (t < T0) return; const wide = aspect > 1.2, tall = aspect < .8, m = wide ? 96 * u : 72 * u, w = wide ? W * .43 : W - 2 * m, ink = look.monthly ? '#ffffff' : look.ink; let n = 0;
  const plural = (k, one, many) => [k, k === 1 ? one : many], stats = [plural(sum.trips, 'trip', 'trips'), ...(o.countries ? [plural(sum.countries.length, 'country', 'countries')] : []), plural(sum.cities.length, 'city', 'cities'), ...Object.entries(MODES).filter(([k]) => sum.modes[k]).map(([k, g]) => plural(sum.modes[k], g.one, g.many))];
  const lap = o.distance ? lapText(sum.laps) : '', per = 4, rows = Math.min(wide || tall ? 2 : 1, Math.ceil(stats.length / per)), title = o.showTitle && o.title, far = o.distance && !(!wide && !tall) && sum.far && trips.length > 1 && sum.far.km > 300, isos = o.flags && o.countries ? sum.countries.filter(x => flagAt(x.iso) >= 0) : [], most = wide || tall ? 3 : 2, [fh, perRow] = flagFit(isos.length, w, u, (wide || tall ? 58 : 46) * u, most), fw = fh * 4 / 3 + 14 * u, flags = isos.slice(0, perRow * most), big = (wide ? 190 : tall ? 210 : 132) * u;
  // measure, then set the block: centred beside the globe, or standing on the bottom edge
  const parts = [title && ['title', 78], o.distance && ['big', big / u * .86 + (lap ? 62 : 6)], ...Array.from({ length: rows }, (_, i) => ['row' + i, (wide || tall ? 138 : 118)]), far && ['far', 58], flags.length && ['flags', Math.ceil(flags.length / perRow) * (fh / u + 14) + 8]].filter(Boolean), gap = wide || tall ? 26 : 14, all = (parts.reduce((q, p) => q + p[1], 0) + gap * (parts.length - 1)) * u; let y = wide ? (H - all) / 2 : H - (tall ? 72 : 54) * u - all;
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  for (const [kind, h] of parts) {
    const e = ramp(t, T0 + n * .16, T0 + n * .16 + .55); n++; c.save(); c.globalAlpha = e; c.translate(0, (1 - e) * 26 * u); c.fillStyle = ink;
    if (kind === 'title') { short(c, o.title, w, 72 * u, 600); c.fillText(o.title, m, y + 62 * u); }
    if (kind === 'big') { const show = sum.km * ramp(t, T0, T0 + 1.1); let px = big; while (digits(c, sum.km, null, 0, px) + px * .62 > w) px *= .96; const dw = digits(c, show, null, 0, px); digits(c, show, m + dw, y + big * .78, px); font(c, px * .46, 600); c.fillText('km', m + dw + px * .13, y + big * .78); if (lap) { short(c, lap, w, 54 * u, 600); c.fillText(lap, m, y + big * .86 + 54 * u); } }
    if (kind.startsWith('row')) { const i = +kind.slice(3), cw = w / per; stats.slice(i * per, i * per + per).forEach(([v, name], j) => { font(c, (wide || tall ? 96 : 84) * u); c.fillText(v, m + j * cw, y + (wide || tall ? 78 : 68) * u); c.globalAlpha = e * .82; short(c, name, cw - 14 * u, 38 * u, 500); c.fillText(name, m + j * cw, y + (wide || tall ? 122 : 108) * u); c.globalAlpha = e; }); }
    if (kind === 'far') { const say = `Farthest from home: ${sum.far.city.name}, ${kmText(sum.far.km)}`; short(c, say, w, 42 * u, 500); c.fillText(say, m, y + 42 * u); }
    if (kind === 'flags') flags.forEach((f, i) => flag(c, f.iso, m + i % perRow * fw, y + Math.floor(i / perRow) * (fh + 14 * u), fh));
    c.restore(); y += (h + gap) * u;
  }
}
