/* My trips: what a person enters once and every video can use. No drawing here, so it can be tested.
   It is kept in this browser under KEY: { v, example: 2 for the example traveller, 1 once someone has changed it, else 0, name, home: { city, year, line } | null, before: earlier homes, [{ id, city, year, line }], family: city | null (where the family gathers), trips: [{ id, name, date, stops: [city], modes, back, backMode }], people: [{ id, name, city, adults, kids }], from: pages it was brought in from }
   A city is { n: name, c: country, i: 'MY', lat, lon }. A trip starts from wherever home was that year. */
import { COLORS } from './homecoming/looks.js';
export const KEY = 'my-trips', FILLED = 'my-trips-filled', UNDO = 'my-trips-undo';
export const slim = c => ({ n: c.name, c: c.country, i: c.iso, lat: c.lat, lon: c.lon }), same = (a, b) => !!a && !!b && a.n === b.n && a.c === b.c, pair = c => [c.n, c.c];
export const newId = () => Math.random().toString(36).slice(2, 9);
const rad = Math.PI / 180;
export const km = (a, b) => 12742 * Math.asin(Math.sqrt(Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2));
const way = (a, b) => km(a, b) > 600 ? 'plane' : 'car', many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;

export const blank = () => ({ v: 1, example: 0, name: '', home: null, before: [], family: null, trips: [], people: [], from: [] });
/** Read what is stored, or null. Anything broken is left out rather than trusted. */
export function read(text) {
  let q; try { q = JSON.parse(text); } catch { } if (!q || typeof q !== 'object' || q.v !== 1) return null;
  const str = (v, n = 60) => typeof v === 'string' ? v.slice(0, n) : '', city = c => c && typeof c.n === 'string' && typeof c.c === 'string' && Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180 ? { n: c.n, c: c.c, i: str(c.i, 2), lat: c.lat, lon: c.lon } : null, list = v => Array.isArray(v) ? v : [], id = v => /^\w{1,24}$/.test(v) ? v : newId(), year = v => /^\d{4}$/.test(v) ? String(v) : '', mode = m => ['plane', 'train', 'car', 'ship'].includes(m) ? m : 'plane', count = (v, low, high) => Math.min(high, Math.max(low, v | 0));
  const home = h => { const c = city(h?.city); return c ? { id: id(h.id), city: c, year: year(h.year), line: str(h.line, 140) } : null; };
  return { v: 1, example: q.example === 1 ? 1 : q.example ? 2 : 0, name: str(q.name, 28), home: home(q.home), before: list(q.before).map(home).filter(Boolean), family: city(q.family), trips: list(q.trips).map(t => ({ id: id(t?.id), name: str(t?.name, 48), date: /^\d{4}-\d\d-\d\d$/.test(t?.date) ? t.date : '', stops: list(t?.stops).map(city), modes: list(t?.modes).map(mode), back: t?.back !== false, backMode: mode(t?.backMode) })).filter(t => t.date && t.stops.length && t.stops.every(Boolean)).map(t => ({ ...t, modes: t.stops.map((_, i) => t.modes[i] || 'plane') })), people: list(q.people).map(p => ({ id: id(p?.id), name: str(p?.name, 28), city: city(p?.city), adults: count(p?.adults, 1, 4), kids: count(p?.kids, 0, 4) })), from: list(q.from).filter(x => typeof x === 'string').slice(0, 4) };
}

/* ---------- looking things up ---------- */
export const byDate = l => [...l.trips].sort((a, b) => b.date.localeCompare(a.date)), years = l => [...new Set(l.trips.map(t => t.date.slice(0, 4)))].sort().reverse();
/** Every home, oldest first. */
export const homes = l => [...l.before, ...(l.home ? [l.home] : [])].map((h, i) => ({ h, i, y: +h.year || (h === l.home ? 9999 : 0) })).sort((a, b) => a.y - b.y || a.i - b.i).map(x => x.h);
/** Where home was on a date. */
export function homeOn(l, date) { const y = +date.slice(0, 4), all = homes(l).filter(h => h.year); return (all.filter(h => +h.year <= y).at(-1) || all[0] || l.home)?.city || l.home?.city || null; }
/** A trip as a full route, home included: [{ city, mode }], the first without a mode that matters. */
export function route(l, t) { const home = homeOn(l, t.date), r = [...(home ? [{ city: home, mode: 'plane' }] : []), ...t.stops.map((city, i) => ({ city, mode: t.modes[i] }))]; if (t.back && home && !same(r.at(-1).city, home)) r.push({ city: home, mode: t.backMode }); return r.filter((s, i) => !i || !same(s.city, r[i - 1].city)); }
export const lengthOf = (l, t) => route(l, t).reduce((s, q, i, r) => i ? s + km(r[i - 1].city, q.city) : 0, 0);
/** Two-letter codes of every country lived in or visited, in the order they came: the present home first. */
export function countries(l) { const out = l.home ? [l.home.city.i] : []; for (const c of [...homes(l).map(h => ({ at: h.year || '0000', c: h.city })), ...l.trips.flatMap(t => t.stops.map(c => ({ at: t.date, c })))].sort((a, b) => a.at.localeCompare(b.at)).map(x => x.c)) if (c.i && !out.includes(c.i)) out.push(c.i); return out; }
export const places = t => t.stops.map(c => c.n).filter((n, i, a) => a.indexOf(n) === i).join(', '), titleOf = t => t.name || places(t);
const gather = l => l.family || l.home?.city || null, away = l => l.people.filter(p => p.city && !same(p.city, gather(l)));

/* ---------- filling in a video ---------- */
/** What can be chosen on a page: [{ value, label }], best first. An empty list means nothing to choose; null means the page does not use My trips. */
export function picks(kind, l) {
  if (kind === 'trip' || kind === 'explorer') return byDate(l).map(t => ({ value: t.id, label: `${titleOf(t)}, ${t.date.slice(0, 4)}` })); if (kind === 'year') return years(l).map(y => ({ value: y, label: `${y}, ${many(l.trips.filter(t => t.date.startsWith(y)).length, 'trip')}` }));
  if (kind === 'meet') return l.home ? l.people.filter(p => p.city && !same(p.city, l.home.city)).sort((a, b) => km(b.city, l.home.city) - km(a.city, l.home.city)).map(p => ({ value: p.id, label: `You and ${p.name || p.city.n}` })) : []; return ['door', 'trek', 'world', 'life', 'homecoming'].includes(kind) ? [] : null;
}
/** A line for the front page: what this kind would use. Empty when there is nothing yet. */
export function status(kind, l) {
  const n = l.trips.length, p = picks(kind, l); if (kind === 'trip' || kind === 'explorer') return n ? `${many(n, 'trip')} to choose from` : ''; if (kind === 'year') return p[0] ? `${many(l.trips.filter(t => t.date.startsWith(p[0].value)).length, 'trip')} in ${p[0].value}` : ''; if (kind === 'world') return countries(l).length > 1 ? `${countries(l).length} countries so far` : ''; if (kind === 'life') return homes(l).length > 1 ? `${homes(l).length} homes${homes(l)[0].year ? ` since ${homes(l)[0].year}` : ''}` : '';
  if (kind === 'meet') return p[0]?.label || ''; if (kind === 'homecoming') { const a = away(l), all = l.people.reduce((s, q) => s + q.adults + q.kids, 1); return a.length && gather(l) ? `${all} people, home to ${gather(l).n}` : ''; } if (kind === 'door' || kind === 'trek') return l.home ? `Sets off from ${l.home.city.n}` : ''; return '';
}
/** The fields a page needs, in that page's own form, or null when there is nothing to fill it with. pick: one of picks(). */
export function fill(kind, l, pick) {
  const p = picks(kind, l); if (!p || !status(kind, l)) return null; const id = p.some(x => x.value === pick) ? pick : p[0]?.value, home = l.home?.city, done = state => ({ pick: id, state });
  if (kind === 'trip') { const t = l.trips.find(x => x.id === id), r = route(l, t).slice(0, 31); return r.length < 2 ? null : done({ stops: r.map(s => ({ n: s.city.n, c: s.city.c, code: '', mode: s.mode, photos: [] })), title: t.name, auto: true }); }
  if (kind === 'explorer') { const t = l.trips.find(x => x.id === id), r = route(l, t).slice(0, 12); return r.length < 2 ? null : done({ trip: r.map(s => ({ c: pair(s.city), m: s.mode })), title: titleOf(t).slice(0, 48), example: false, auto: true }); }
  if (kind === 'year') return home || l.trips.length ? done({ year: +id, home: pair(homeOn(l, id + '-07-01') || home), trips: l.trips.filter(t => t.date.startsWith(id)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 40).map(t => ({ id: 't' + t.id, date: t.date, stops: t.stops.slice(0, 12).map(pair), modes: t.modes.slice(0, 12), back: t.back, backMode: t.backMode })), sample: false, title: `My ${id} in travel`, auto: true }) : null;
  if (kind === 'world') { const list = countries(l).map(i => i.toLowerCase()); return done({ list, home: home ? home.i.toLowerCase() : '', homeAdded: false, example: 0, auto: true }); }
  if (kind === 'life') { const all = homes(l), a = all[0].city, b = all.at(-1).city; return done({ name: l.name, title: `From ${a.n} to ${b.n}`, closing: '', living: true, end: '', places: all.map((h, i) => ({ id: 'h' + h.id, city: pair(h.city), year: h.year, mode: i ? way(all[i - 1].city, h.city) : 'plane', line: h.line, photos: [] })), sample: false, auto: true }); }
  if (kind === 'meet') { const q = l.people.find(x => x.id === id), there = [l.family, home, q.city].find(c => c && !same(c, home) && !same(c, q.city)); return done({ a: { name: l.name || 'Me', color: '#f8639d', from: pair(home), stops: [], mode: way(home, there || q.city) }, b: { name: q.name, color: '#ffc82c', from: pair(q.city), stops: [], mode: way(q.city, there || home) }, place: there ? pair(there) : pair(home), onward: { on: false, c: null, mode: 'train' }, title: `${l.name || 'Me'} and ${q.name || q.city.n}`, date: '', message: '', example: false, auto: true }); }
  if (kind === 'homecoming') {
    const to = gather(l), shoes = ['loafers', 'heels', 'trainers', 'slippers', 'boots', 'clogs'], here = l.people.filter(q => q.city && same(q.city, to)), me = home && !same(home, to) ? [{ name: l.name || 'Me', city: home, adults: 1, kids: 0 }] : [], come = [...away(l), ...me].sort((a, b) => km(b.city, to) - km(a.city, to)).slice(0, 8);
    return done({ home: pair(to), residents: { name: here.map(q => q.name).filter(Boolean).join(', ').slice(0, 28) || (me.length ? '' : l.name), count: Math.min(6, here.reduce((s, q) => s + q.adults + q.kids, 0) + (me.length ? 0 : 1)) }, people: come.map((q, i) => ({ name: q.name, adults: q.adults, kids: q.kids, shoe: shoes[i % 6], color: COLORS[i], from: pair(q.city), stops: [], mode: way(q.city, to) })), together: false, example: false, auto: true });
  }
  if (kind === 'trek') return done({ from: pair(home) }); if (kind === 'door') return done({ home: pair(home) }); return null;
}
/** Is a page's saved video safe to replace? Yes when nothing was saved, when it is still that page's example, or when it is just as My trips filled it. mark: the fields as they were after filling. */
export function untouched(kind, old, mark) {
  if (!old) return true; if (mark && fieldsOf(kind, old) === mark) return true; const kl = JSON.stringify(['Kuala Lumpur', 'Malaysia']);
  if (kind === 'trip') return !old.title && !old.stops?.some(s => s.photos?.length) && (old.stops || []).map(s => s.n).join() === 'Kuala Lumpur,Tokyo'; if (kind === 'trek') return JSON.stringify(old.from) === kl; if (kind === 'door') return JSON.stringify(old.home) === kl; return kind === 'world' ? old.example > 0 : !!(old.sample || old.example);
}
const FIELDS = { trip: ['stops', 'title'], explorer: ['trip', 'title'], year: ['year', 'home', 'trips', 'title'], world: ['list', 'home'], life: ['name', 'title', 'places'], meet: ['a', 'b', 'place', 'title'], homecoming: ['home', 'residents', 'people'], trek: ['from'], door: ['home'] };
/** The fields that My trips fills on a page, as one string to compare. Codes and made-up ids do not count. */
export const fieldsOf = (kind, st) => JSON.stringify((FIELDS[kind] || []).map(k => st[k]), (k, v) => k === 'id' || k === 'code' ? undefined : v);

/** Before version 4 every page kept its own trips. This makes My trips out of what someone had entered there, leaving out the examples; null when there is nothing of theirs.
    old: { year, life, homecoming }, each as that page saved it. One trip and Explorer map have no dates, so their trips stay where they are. */
export function bringIn(old, find) {
  const l = blank(), city = p => { const c = Array.isArray(p) && find(p[0], p[1]); return c ? slim(c) : null; }, { year, life, homecoming } = old; let home = null;
  if (year && year.sample === false && Array.isArray(year.trips)) { for (const t of year.trips) { const stops = (t?.stops || []).map(city); if (stops.length && stops.every(Boolean)) l.trips.push({ id: newId(), name: '', date: t.date, stops, modes: t.modes || [], back: t.back !== false, backMode: t.backMode }); } if (l.trips.length) { home = city(year.home); l.from.push('Year in travel'); } }
  if (life && life.sample === false && Array.isArray(life.places)) { const all = life.places.map(p => ({ id: newId(), city: city(p?.city), year: String(p?.year ?? ''), line: p?.line || '' })).filter(h => h.city); if (all.length) { if (life.living !== false) l.home = all.pop(); l.before = all; l.name = life.name || ''; l.from.push('Life map'); } }
  if (homecoming && homecoming.example === false && Array.isArray(homecoming.people)) { const to = city(homecoming.home), r = homecoming.residents, all = [...(to && r?.count > 0 && r.name ? [{ name: r.name, city: to, adults: r.count, kids: 0 }] : []), ...homecoming.people.map(p => ({ name: p?.name || '', city: city(p?.from), adults: p?.adults, kids: p?.kids }))].filter(p => p.city); if (all.length) { l.people = all.map(p => ({ id: newId(), ...p })); l.family = to; l.from.push('Homecoming'); } }
  if (!l.home && home) l.home = { id: newId(), city: home, year: '', line: '' }; return l.from.length ? read(JSON.stringify(l)) : null;
}

/** An invented traveller, to show what My trips does. find(name, country): looks up a city. */
export function example(find) {
  const C = (n, c) => slim(find(n, c)), T = (date, stops, modes, backMode = modes[0], name = '') => ({ id: newId(), name, date, stops: stops.map(s => C(...[s].flat())), modes, back: true, backMode }), P = (name, city, adults = 1, kids = 0) => ({ id: newId(), name, city: C(...city), adults, kids }), MY = 'Malaysia', H = (city, year, line) => ({ id: newId(), city: C(city, MY), year, line });
  return { v: 1, example: 2, name: 'Kah Hoe', home: H('Kuala Lumpur', '2016', 'My first flat, on the ninth floor'), before: [H('Ipoh', '1994', 'Born above the coffee shop'), H('George Town', '2012', 'University by the sea')], family: C('Ipoh', MY),
    trips: [T('2026-01-17', ['Bangkok'], ['plane']), T('2026-02-14', [['George Town', MY]], ['car']), T('2026-03-21', ['Tokyo', 'Kyoto', 'Osaka'], ['plane', 'train', 'train'], 'plane', 'Cherry blossom'), T('2026-05-09', ['Singapore'], ['car']), T('2026-06-19', [['London', 'United Kingdom'], ['Paris', 'France'], ['Barcelona', 'Spain']], ['plane', 'train', 'train'], 'plane', 'Three weeks in Europe'), T('2026-08-22', ['Denpasar', 'Mataram'], ['plane', 'ship']), T('2026-10-03', [['Sydney', 'Australia']], ['plane']), T('2026-11-28', ['Seoul'], ['plane']),
      T('2025-02-08', ['Hanoi', 'Da Nang'], ['plane', 'train']), T('2025-05-30', ['Taipei'], ['plane']), T('2025-09-13', ['Istanbul', 'Cairo'], ['plane', 'plane'], 'plane', 'Two old cities'), T('2025-12-20', ['Sapporo'], ['plane'], 'plane', 'First snow'), T('2024-03-16', ['Siem Reap'], ['plane']), T('2024-06-08', [['Auckland', 'New Zealand'], ['Queenstown', 'New Zealand']], ['plane', 'plane']), T('2024-11-02', ['Kathmandu'], ['plane']), T('2023-04-22', [['Rome', 'Italy'], ['Florence', 'Italy'], ['Venice', 'Italy']], ['plane', 'train', 'train'])],
    people: [P('Mum and Dad', ['Ipoh', MY], 2), P('Jia Wei and Sarah', ['London', 'United Kingdom'], 2, 1), P('Mei Yee', ['Melbourne', 'Australia']), P('Xin Yi', ['Singapore', 'Singapore']), P('Uncle Boon’s family', ['Johor Bahru', MY], 2, 2)], from: [] };
}
