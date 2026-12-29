/* The year, without any drawing: trips in, a timetable and totals out. Runs in Node too, so it can be tested.
   A trip is { id, date: '2026-03-21', stops: [city], modes: [how you got to each stop], back: true, backMode }. */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rad = Math.PI / 180;
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], SHORT = MONTHS.map(m => m.slice(0, 3));
export const LONGEST = 180, MAX_TRIPS = 40, MAX_STOPS = 12, EARTH = 40075;
const parts = date => date.split('-').map(Number);
const leap = y => y % 4 === 0 && y % 100 !== 0 || y % 400 === 0, days = (y, m) => [31, leap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m];
/** 0 on 1 January, 12 at the end of December. Every month is one unit long. */
export const monthAt = date => { const [y, m, d] = parts(date); return m - 1 + (d - 1) / days(y, m - 1); };
export const dayText = date => { const [, m, d] = parts(date); return `${d} ${SHORT[m - 1]}`; };
export const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
export const validDate = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= days(y, m - 1);
export const same = (a, b) => a.name === b.name && a.country === b.country && Math.abs(a.lat - b.lat) < .01 && Math.abs(a.lon - b.lon) < .01;
export const kmBetween = (a, b) => 12742 * Math.asin(Math.sqrt(Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2));

/** Every leg of the year in date order: { from, to, mode, trip, back }. A trip that ends away from home is followed by one that starts at home again. */
export function legsOf(home, trips) {
  return trips.flatMap((t, trip) => {
    const row = [home, ...t.stops], legs = [];
    for (let i = 1; i < row.length; i++) if (!same(row[i - 1], row[i])) legs.push({ from: row[i - 1], to: row[i], mode: t.modes[i - 1] || 'plane', trip, back: false });
    const last = legs.at(-1)?.to; if (t.back && last && !same(last, home)) legs.push({ from: last, to: home, mode: t.backMode || 'plane', trip, back: true });
    return legs;
  });
}

/** What the closing shot counts. Home itself is never a place you visited; its country is, if you travelled inside it. */
export function totals(home, trips, legs) {
  const cities = [], countries = [], modes = {}; let far = null;
  for (const l of legs) {
    modes[l.mode] = (modes[l.mode] || 0) + 1; if (same(l.to, home)) continue;
    if (!cities.some(c => same(c, l.to))) cities.push(l.to); if (!countries.some(c => c.iso === l.to.iso)) countries.push({ iso: l.to.iso, name: l.to.country, trip: l.trip });
    const km = kmBetween(home, l.to); if (!far || km > far.km) far = { city: l.to, km };
  }
  const km = legs.reduce((s, l) => s + l.km, 0);
  return { trips: new Set(legs.map(l => l.trip)).size, km, laps: km / EARTH, cities, countries, modes, far };
}
/** "1.6 times around the Earth", or a share of one lap for a quieter year. */
export const lapText = laps => laps >= .995 ? (laps < 1.05 ? 'Once around the Earth' : `${laps.toFixed(1)} times around the Earth`) : laps >= .01 ? `${Math.round(laps * 100)}% of the way around the Earth` : '';

/* ---------- timing ---------- */
const wish = l => (l.back ? .55 : 1) * (.75 + 1.15 * Math.sqrt(l.w)); // seconds a leg would like: long flights take longer, but not much; going home is quick
const GAP = .7, INTRO = 3.2, END = 7;
const middle = legs => legs.reduce((s, l, i) => s + Math.max(.55, wish(l)) + (i && legs[i - 1].trip !== l.trip ? GAP : 0), 0);
export const comfy = legs => clamp(Math.round(INTRO + END + middle(legs)), 12, LONGEST);
export const least = legs => clamp(Math.round(5 + middle(legs) * .4), 8, LONGEST);

/** @returns segments (intro, gap, leg, end) and, for each leg, its t0 and t1 */
export function timetable(T, legs) {
  const mid = middle(legs), intro = clamp(T * .085, 1.6, INTRO), end = clamp(T * .2, 3, END), k = Math.max(0, T - intro - end) / (mid || 1), seg = [], at = []; let t = 0;
  const add = (kind, d, more) => { seg.push({ kind, t0: t, t1: t + d, ...more }); t += d; };
  add('intro', intro, { leg: 0 });
  legs.forEach((l, i) => { if (i && legs[i - 1].trip !== l.trip) add('gap', GAP * k, { leg: i }); at.push({ t0: t, t1: t + Math.max(.55, wish(l)) * k }); add('leg', Math.max(.55, wish(l)) * k, { leg: i }); });
  const close = t; seg.push({ kind: 'end', t0: t, t1: T, leg: Math.max(0, legs.length - 1) });
  return { T, intro, end: close, seg, legs: at };
}
/** Where the year has got to at second t, in months. It rests during a trip and moves on between trips. */
export function monthNow(t, plan, legs, trips) {
  if (!legs.length) return 0; const stops = [[0, 0]], n = legs.length;
  legs.forEach((l, i) => {
    if (i && legs[i - 1].trip === l.trip) return; let j = i; while (j + 1 < n && legs[j + 1].trip === l.trip) j++;
    const m = monthAt(trips[l.trip].date), next = j + 1 < n ? monthAt(trips[legs[j + 1].trip].date) : 12; stops.push([plan.legs[i].t0, m], [plan.legs[j].t1, m + Math.min((next - m) * .4, .3)]);
  });
  stops.push([plan.end + Math.min(1.1, (plan.T - plan.end) * .3), 12]);
  for (let i = 1; i < stops.length; i++) if (t < stops[i][0]) { const [a, x] = stops[i - 1], [b, y] = stops[i], q = clamp((t - a) / (b - a || 1), 0, 1); return x + (y - x) * q * q * (3 - 2 * q); }
  return 12;
}

/* ---------- reading typed trips ---------- */
const monthOf = w => { w = w.toLowerCase().replace(/[.,]/g, ''); const i = SHORT.findIndex(m => w.startsWith(m.toLowerCase())); return i >= 0 && MONTHS[i].toLowerCase().startsWith(w.slice(0, 9)) || i >= 0 && w === 'sept' ? i + 1 : 0; };
/** "21 Mar Tokyo", "Mar 21: Tokyo", "21/3 Tokyo", "2026-03-21 Tokyo", "March Tokyo" → { date, rest }, or null when it doesn't start with a date. */
export function leadingDate(text, year) {
  const s = text.trim(), end = '(?:st|nd|rd|th)?[\\s,:.-]*'; let m, r = null;
  if (m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[\s,:]*(.*)$/)) r = [+m[2], +m[3], m[4]];
  else if (m = s.match(/^(\d{1,2})[/.](\d{1,2})(?:[/.]\d{2,4})?[\s,:-]+(.*)$/)) r = [+m[2], +m[1], m[3]];
  else if ((m = s.match(new RegExp(`^(\\d{1,2})${end}([A-Za-z]{3,9})\\b(?:\\s+\\d{4})?[\\s,:.-]*(.*)$`))) && monthOf(m[2])) r = [monthOf(m[2]), +m[1], m[3]];
  else if ((m = s.match(new RegExp(`^([A-Za-z]{3,9})\\.?\\s+(\\d{1,2})${end}(.*)$`))) && monthOf(m[1])) r = [monthOf(m[1]), +m[2], m[3]];
  else if ((m = s.match(/^([A-Za-z]{3,9})[\s,:.-]+(.*)$/)) && monthOf(m[1])) r = [monthOf(m[1]), 15, m[2]];
  return r && validDate(year, r[0], r[1]) ? { date: iso(year, r[0], r[1]), rest: r[2].trim() } : null;
}
