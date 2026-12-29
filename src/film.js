/* The film: a 3D globe, a route and its vehicles, drawn as a pure function of time.
   Film.render(t, ctx) draws second t of the video into any 2D canvas, so the preview and the export are the same picture. */
import { LOOKS, TOP, V, aim, blendPose as blend, clamp, compose, countryOf, drawLeg, drive, driftClouds, facing, fit, init, ll, makeLegs, makeLift, makePin, mix, newFleet, newGroup, paint, pinHeight, pop, puffs, rad, ramp, smooth, toScreen } from './globe.js';
import { counter, drawLabel, flag as drawFlag, font, kmText, labelSize, modeIcon, place, short, unit, wrap } from './draw.js';
import { tallyModes } from './modes.js';
import { drawPhotos, photoFrame } from './photos.js';
import { plan } from './timeline.js';

export const Film = { LOOKS, ready: false, duration: 12 };
const F = Film; let fleet, trip = null, group = null, placed = null, look = LOOKS.marigold, size = '';
F.init = (world, cities) => { init(world, cities); fleet = newFleet(); F.ready = true; };

/* ---------- a trip ---------- */
const tangentRef = (m, dir) => new V(0, 1, 0).addScaledVector(m, -m.y).normalize().multiplyScalar(.8).addScaledVector(dir, .2).normalize();

F.setTrip = o => {
  const key = JSON.stringify([o.stops, o.modes]), fresh = !trip || trip.key !== key, newLook = look !== LOOKS[o.look] || !trip;
  look = LOOKS[o.look]; if (newLook) { paint(look); fleet.paint.accent.color.set(look.route); fleet.paint.white.color.set(look.plane); }
  if (fresh || newLook) {
    group = newGroup(group); const legs = makeLegs(o.modes.map((mode, i) => ({ from: o.stops[i], to: o.stops[i + 1], mode })), group);
    for (const l of legs) l.ref = tangentRef(l.mid, l.b.clone().sub(l.a).normalize());
    const pins = []; // one per place, even when the route passes it twice
    o.stops.forEach((s, i) => { const p = ll(s.lat, s.lon), old = pins.find(q => q.p.angleTo(p) < 1e-4); if (old) old.at.push(i); else pins.push(Object.assign(makePin(s, group), { at: [i] })); });
    const homes = new Map(); o.stops.forEach((s, i) => { const k = countryOf(s); if (k >= 0 && !homes.has(k)) homes.set(k, i); });
    const lifts = [...homes].map(([k, i]) => ({ lift: makeLift(k, group), i }));
    const sum = new V(), path = []; legs.forEach(l => { for (const q of l.some) { path.push(q); sum.add(q); } });
    const mid = sum.length() > .5 ? sum.normalize() : legs[0].mid.clone(), spread = Math.max(...path.map(q => q.angleTo(mid))), big = Math.max(...legs.map(l => l.w));
    puffs(path, clamp(big * .05, .007, .045), big, clamp(big * .13, .012, .13));
    trip = { key, legs, pins, lifts, mid, spread, km: legs.reduce((s, l) => s + l.km, 0) };
  }
  Object.assign(trip, { o, T: o.length }); placed = null;
  const time = plan({ T: o.length, weights: trip.legs.map(l => l.w), photos: (o.photos || []).map(p => p.length) });
  trip.legs.forEach((l, i) => { l.t0 = time.legs[i].t0; l.t1 = time.legs[i].t1; }); Object.assign(trip, { intro: time.intro, end: time.end, time });
  F.timing = { T: time.T, intro: time.intro, end: time.end, legs: trip.legs.map(l => ({ t0: l.t0, t1: l.t1, mode: l.mode, side: l.side })) };
  F.duration = time.T; F.km = trip.km; F.inland = trip.legs.flatMap((l, i) => l.inland ? l.inland.map((km, k) => ({ km, stop: i + k })) : []).filter(x => x.km > 150);
};

/* ---------- camera ---------- */
const legPose = (l, p) => {
  if (trip.o.camera === 'overview') return { f: l.mid, d: Math.max(fit(l.mode === 'plane' ? l.w / 2 : l.reach, .62), l.h * 3), tilt: .42, r: l.ref, h: l.h * .4 };
  const s = Math.sin(Math.PI * p);
  return { f: l.soft(clamp(p * .92 + .04, 0, 1)), d: l.near * mix(.78, 1.12, s), tilt: mix(.66, .86, s), r: l.ref, h: l.h * s * .6 };
};
const north = f => tangentRef(f, new V());
function endPose() { const wide = trip.spread > 1; return { f: trip.mid, d: wide ? 3.5 : Math.max(fit(trip.spread, .58), trip.legs[0].h * 3), tilt: wide ? .08 : .34, r: trip.legs.length > 1 ? north(trip.mid) : trip.legs[0].ref, h: 0 }; }
function openPose() { const m = trip.mid, lat = Math.asin(clamp(m.y, -1, 1)) / rad, lon = Math.atan2(m.x, m.z) / rad, f = ll(clamp(lat * .55, -35, 40), lon - 24); return { f, d: 3.25, tilt: 0, r: north(f), h: 0, ...(trip.o.showTitle && trip.o.title ? aspect > 1.2 ? { ox: .185 } : { oy: aspect < .8 ? .07 : .13 } : {}) }; }

let aspect = 16 / 9;
function stateAt(t) {
  const L = trip.legs, s = trip.time.seg.find(q => t < q.t1) || trip.time.seg.at(-1), i = s.leg ?? 0, x = clamp((t - s.t0) / (s.t1 - s.t0), 0, 1);
  if (s.kind === 'intro') return { leg: 0, p: 0, pose: blend(openPose(), legPose(L[0], 0), Math.pow(smooth(x), 1.7)) };
  if (s.kind === 'leg') { const p = smooth(x); return { leg: i, p, pose: legPose(L[i], p) }; }
  if (s.kind === 'turn') { const e = smooth(x); return { leg: i, p: 1, turn: e, pose: blend(legPose(L[i], 1), legPose(L[i + 1], 0), e) }; }
  if (s.kind === 'stay') { // the map moves over to make room for the photos
    const p = s.stop ? 1 : 0, at = legPose(L[i], p), k = ramp(t, s.t0, s.t0 + .6) * (1 - ramp(t, s.t1 - .6, s.t1)), f = photoFrame(aspect); return { leg: i, p, stay: s, pose: { ...at, ox: f.ox * k, oy: f.oy * k } };
  }
  return { leg: i, p: 1, done: true, pose: blend(legPose(L[i], 1), endPose(), ramp(t, trip.end + .1, trip.end + (trip.T - trip.end) * .8)) };
}

/* ---------- one frame ---------- */
F.render = (t, ctx) => {
  const W = ctx.canvas.width, H = ctx.canvas.height; aspect = W / H; if (size !== W + 'x' + H) { size = W + 'x' + H; placed = null; } t = clamp(t, 0, trip.T);
  const s = stateAt(t), q = s.pose, L = trip.legs, l = L[s.leg];
  if (!placed) placeLabels(W, H);
  const mid = aim(q, W, H); L.forEach((g, i) => drawLeg(g, i < s.leg ? 1 : i > s.leg ? 0 : s.p, q.d, { dashes: true }));
  fleet.hide(); const next = s.turn != null ? L[s.leg + 1] : null, swing = next && next.mode === l.mode && (l.mode === 'plane' || l.mode === 'car');
  if (next && !swing) { if (s.turn < .5) drive(fleet, l, 1, 1 - s.turn * 2, q.d, t); else drive(fleet, next, 0, s.turn * 2 - 1, q.d, t); } // one vehicle leaves, the next arrives
  else drive(fleet, l, s.p, 1, q.d, t, swing ? [next, s.turn] : null);
  const pin = pinHeight(q.d); for (const a of trip.pins) a.set(q.d, seen(a, t));
  for (const c of trip.lifts) { const t0 = c.i ? L[c.i - 1].t1 - .25 : trip.intro * .45; c.lift.set(look.hot, ramp(t, t0, t0 + .8), undefined, q.d); }
  driftClouds(trip.o.clouds, t - trip.T / 2); compose(ctx, mid);
  if (s.stay) { const at = legPose(l, s.p).f.clone().multiplyScalar(TOP + pin); drawPhotos(ctx, trip.o.photos[s.stay.stop], s.stay, t, toScreen(at, W, H)); }
  const o = trip.o, u = unit(ctx), held = [o.distance && counter(ctx, { label: 'Total distance', value: flown(s), max: trip.km, unit: 'km', x: 48 * u, y: 48 * u, k: ramp(t, trip.intro * .72, trip.intro) * (1 - ramp(t, trip.end + .1, trip.end + .6)) })].filter(Boolean);
  if (s.stay) { const f = photoFrame(aspect), k = ramp(t, s.stay.t0 + .2, s.stay.t0 + .6) * (1 - ramp(t, s.stay.t1 - .5, s.stay.t1)); held.push({ x: (f.cx - f.w / 2) * W, y: (f.cy - f.h / 2) * H, w: f.w * W, h: f.h * H, k }); } if (o.names) labels(ctx, W, H, t, q.d, s.leg, held); if (o.showTitle && o.title) titleCard(ctx, W, H, t); strip(ctx, W, H, t, s);
  ctx.globalAlpha = 1;
};
const seen = (a, t) => { const i = a.at[0]; return pop(t, i ? Math.max(trip.intro * .5, trip.legs[i - 1].t0 - .2) : trip.intro * .4); };

/* ---------- lettering ---------- */
const flag = (c, iso, x, y, h) => trip.o.flags ? drawFlag(c, iso, x, y, h) : 0;
const words = a => ({ name: a.s.name, sub: a.s.country, iso: trip.o.flags ? a.s.iso : '' }), tag = (a, u) => labelSize(words(a), u);
// Choose each label's side once, against the closing shot, so labels never jump between frames.
function placeLabels(W, H) {
  const u = Math.min(W, H) / 1080, q = endPose(), pin = pinHeight(q.d), done = []; aim(q, W, H); placed = true;
  const front = trip.pins.map(a => facing(a.p, q.d) > .5);
  const dots = trip.pins.map(a => toScreen(a.p.clone().multiplyScalar(TOP + pin * 1.35), W, H));
  trip.pins.forEach((a, i) => {
    const z = tag(a, u), [x, y] = dots[i]; let best = 'up', low = 1e9; a.keep = false; a.how = 'up'; if (!front[i]) return;
    for (const how of ['up', 'right', 'left', 'down']) {
      const [bx, by] = place(x, y, z, u, how, W); let cost = how === 'up' ? 0 : 1;
      for (const o of done) cost += Math.max(0, Math.min(bx + z.w, o[0] + o[2]) - Math.max(bx, o[0])) * Math.max(0, Math.min(by + z.h, o[1] + o[3]) - Math.max(by, o[1]));
      dots.forEach(([dx, dy], j) => { if (j !== i && front[j] && dx > bx - 14 * u && dx < bx + z.w + 14 * u && dy > by - 14 * u && dy < by + z.h + 14 * u) cost += 2e3 * u; });
      if (bx < 20 * u || bx + z.w > W - 20 * u || by < 20 * u || by + z.h > H - 170 * u) cost += 4e3 * u;
      if (cost < low) { low = cost; best = how; }
    }
    a.how = best; const [bx, by] = place(x, y, z, u, best, W); a.end = [bx, by, z.w, z.h]; done.push(a.end);
  });
  // In the closing shot a label is either shown in full or not at all.
  const kept = [];
  for (const a of ranked(trip.legs.length - 1)) {
    if (!front[trip.pins.indexOf(a)] || a.end[1] + a.end[3] > H - (closing() || trip.o.distance ? 172 : 20) * u) continue; const e = a.end;
    if (kept.every(o => e[0] >= o[0] + o[2] || o[0] >= e[0] + e[2] || e[1] >= o[1] + o[3] || o[1] >= e[1] + e[3])) { a.keep = true; kept.push(e); }
  }
}
// The current flight's two cities come first, then home, then the latest visited. A label that would sit on one already drawn fades out; its pin stays.
const ranked = leg => { const rank = a => a.at.includes(leg + 1) ? 0 : a.at.includes(leg) ? 1 : a.at.includes(0) ? 2 : 100 - Math.max(...a.at.filter(i => i <= leg), 0); return [...trip.pins].sort((p, q) => rank(p) - rank(q)); };
function labels(c, W, H, t, d, leg, held) {
  const u = Math.min(W, H) / 1080, pin = pinHeight(d), drawn = held, close = ramp(t, trip.end, trip.end + (trip.T - trip.end) * .5);
  for (const a of ranked(leg)) {
    const on = seen(a, t), k = clamp(on, 0, 1) * facing(a.p, d); if (k < .01) continue;
    const [x, y] = toScreen(a.p.clone().multiplyScalar(TOP + pin * 1.35 * Math.min(on, 1)), W, H), z = tag(a, u); if (x < -z.w || x > W + z.w || y < -z.h || y > H + z.h) continue;
    const [bx, by] = place(x, y, z, u, a.how, W), clear = t < trip.intro * .72 ? 1 : smooth((H - 172 * u - (by + z.h)) / (46 * u)); let free = 1; for (const o of drawn) { const w = Math.min(bx + z.w, o.x + o.w) - Math.max(bx, o.x), h = Math.min(by + z.h, o.y + o.h) - Math.max(by, o.y); if (w > 0 && h > 0) free = Math.min(free, 1 - o.k * smooth((w * h / (z.w * z.h) - .01) / .16)); }
    const show = k * mix(clear * free, a.keep ? 1 : 0, close); if (show < .01) continue; drawn.push({ x: bx, y: by, w: z.w, h: z.h, k: show }); c.globalAlpha = show; drawLabel(c, { ...words(a), at: [x, y], how: a.how }, z, bx, by);
  }
}
function titleCard(c, W, H, t) {
  const k = 1 - ramp(t, trip.intro * .28, trip.intro * .5); if (k <= 0) return;
  const u = Math.min(W, H) / 1080, wide = W / H > 1.2, m = 84 * u, w = wide ? W * .37 : W - 2 * m, max = wide ? 5 : 3; let px = (wide ? 148 : 128) * u, ls;
  for (; px > 40 * u; px *= .94) { font(c, px); ls = wrap(c, trip.o.title, w); if (ls.length <= max && ls.every(x => c.measureText(x).width <= w)) break; }
  const lh = px * .94, sub = 50 * u, tall = ls.length * lh + sub * 1.5; let y = (wide ? (H - tall) / 2 : m) + px * .78;
  c.globalAlpha = k; c.fillStyle = look.ink; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  for (const x of ls) { c.fillText(x, m, y); y += lh; }
  { const say = [trip.o.distance ? kmText(trip.km) : '', trip.legs.length > 1 ? tallyModes(trip.o.modes) : ''].filter(Boolean).join(', '); let px = sub; for (font(c, px, 600); c.measureText(say).width > (wide ? W * .42 : W - 2 * m) && px > 24 * u; font(c, px, 600)) px *= .95; c.fillText(say, m, y - lh + sub * 1.45); }
}
// Kilometres flown so far on the whole trip, counting every finished flight.
const flown = s => trip.legs.reduce((k, l, i) => k + (i < s.leg ? l.km : i === s.leg ? l.km * s.p : 0), 0);
const closing = () => trip.o.showTitle ? trip.o.title || trip.o.route : ''; // the name shown at the end, if any
function strip(c, W, H, t, s) {
  const u = Math.min(W, H) / 1080, over = ramp(t, trip.end + .1, trip.end + .6), name = closing(), far = trip.o.distance;
  const k = ramp(t, trip.intro * .72, trip.intro) * mix(trip.o.names ? 1 : 0, name || far ? 1 : 0, over); if (k <= 0) return;
  const m = 48 * u, wide = Math.min(W - 2 * m, 1240 * u), h = 124 * u, gone = ramp(over, 0, .4), end = ramp(over, .6, 1), d = kmText(trip.km); // old text fades, the strip resizes, new text fades in
  // The closing strip holds the name, the distance or both, and is only as wide as it needs to be.
  font(c, 38 * u, 600); const lead = c.measureText('Total distance').width + 26 * u; font(c, 58 * u); const dw = c.measureText(d).width, last = name && far ? wide : Math.min(wide, 68 * u + (name ? c.measureText(name).width : lead + dw));
  const w = mix(trip.o.names ? wide : last, last, ramp(over, .3, .8)), x = (W - w) / 2, y = H - m - h + (1 - k) * 60 * u;
  c.globalAlpha = k; c.fillStyle = look.ink; c.beginPath(); c.roundRect(x, y, w, h, 16 * u); c.fill();
  c.fillStyle = look.paper; c.textBaseline = 'middle'; const cy = y + h / 2, pad = 34 * u, third = w * .25, fh = 46 * u, fg = 16 * u;
  if (gone < 1 && trip.o.names) {
    c.globalAlpha = k * (1 - gone); const i = s.turn > .5 ? s.leg + 1 : s.leg, p = s.turn > .5 ? 0 : s.p, a = trip.o.stops[i], b = trip.o.stops[i + 1], l = trip.legs[i], n = trip.legs.length;
    const fa = flag(c, a.iso, x + pad, cy - fh / 2, fh), fb = flag(c, b.iso, x + w - pad - fh * 4 / 3, cy - fh / 2, fh), la = fa ? fa + fg : 0, lb = fb ? fb + fg : 0;
    c.fillStyle = look.paper; c.textAlign = 'left'; short(c, a.name, third, 50 * u); c.fillText(a.name, x + pad + la, cy); const lw = Math.min(third, c.measureText(a.name).width);
    c.textAlign = 'right'; short(c, b.name, third, 50 * u); c.fillText(b.name, x + w - pad - lb, cy); const rw = Math.min(third, c.measureText(b.name).width);
    const x0 = x + pad + la + lw + 32 * u, x1 = x + w - pad - lb - rw - 32 * u, ly = n > 1 ? cy + 24 * u : cy, px = mix(x0, x1, p);
    c.lineWidth = 5 * u; c.lineCap = 'round'; c.strokeStyle = look.paper; c.globalAlpha *= .35; c.beginPath(); c.moveTo(x0, ly); c.lineTo(x1, ly); c.stroke(); c.globalAlpha = k * (1 - gone);
    c.strokeStyle = look.hot; c.beginPath(); c.moveTo(x0, ly); c.lineTo(px, ly); c.stroke(); c.fillStyle = look.ink; c.beginPath(); c.arc(px, ly, 27 * u, 0, 7); c.fill(); modeIcon(c, l.mode, px, ly, 45.6 * u, look.hot, l.mode === 'plane' ? Math.PI / 2 : 0);
    if (n > 1) {
      c.fillStyle = look.paper; c.textAlign = 'center'; const full = `${trip.o.modes.every(q => q === 'plane') ? 'Flight' : 'Leg'} ${i + 1} of ${n}` + (far ? `, ${kmText(l.km * p)}` : ''); let fs = 38 * u;
      for (font(c, fs, 600); c.measureText(full).width > x1 - x0 && fs > 26 * u; font(c, fs, 600)) fs *= .95; c.fillText(c.measureText(full).width > x1 - x0 ? `${i + 1} of ${n}` : full, (x0 + x1) / 2, cy - 14 * u);
    }
  }
  if (end > 0) {
    c.globalAlpha = k * end; c.fillStyle = look.paper;
    if (far) { c.textAlign = 'right'; font(c, 58 * u); c.fillText(d, x + w - pad, cy); }
    c.textAlign = 'left'; if (name) { short(c, name, w - 2 * pad + 1 - (far ? dw + 40 * u : 0), 58 * u); c.fillText(name, x + pad, cy); } else if (far) { font(c, 38 * u, 600); c.fillText('Total distance', x + pad, cy + 2 * u); }
  }
}
/** When a stop's photos are on screen, or undefined. */
F.photoAt = i => trip?.time.stays.find(s => s.stop === i);
/** Measure the labels again, after a font arrives. */
F.relabel = () => { placed = null; };
