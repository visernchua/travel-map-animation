/* Treks, Door to door and the two race pages: their data files, and the sums made from them. */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { describe, test } from 'node:test';
import { inflateSync } from 'node:zlib';
import { TRIPS, WAYS } from '../src/door/trips.js';
import { flagAt } from '../src/flags.js';
import { ROUTES } from '../src/trek/routes.js';

globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }) };
const { clock, paceOf, seconds, sort } = await import('../src/race/bibs.js');
const data = f => JSON.parse(readFileSync(new URL(`../public/data/${f}.json`, import.meta.url))), names = d => readdirSync(new URL(`../public/data/${d}/`, import.meta.url)).map(f => f.replace('.json', '')).sort(), sum = a => a.reduce((s, v) => s + v, 0);
const km = (lat, lon) => { let s = 0; for (let i = 1; i < lat.length; i++) s += 111.2 * Math.hypot(lat[i] - lat[i - 1], (lon[i] - lon[i - 1]) * Math.cos(lat[i] * Math.PI / 180)); return s; }, running = a => { let s = 0; return a.map(v => (s += v) / 1e5); };

describe('ground files', () => {
  const all = ['trek', 'door', 'race'].flatMap(d => names(d).map(n => [`${d}/${n}`, data(`${d}/${n}`)])).filter(([, j]) => j.ground);
  test('hold two bytes for every point of their grid', () => { assert.ok(all.length > 20); for (const [n, j] of all) assert.equal(inflateSync(Buffer.from(j.ground, 'base64')).length, 2 * j.n[0] * j.n[1], n); });
  test('say where they are', () => { for (const [n, { box: [a, b, c, d], km: size }] of all) assert.ok(a < b && c < d && Math.abs(size[1] / ((b - a) * 111.2) - 1) < .02, n); });
});

describe('treks', () => {
  test('every trek has its file, and every file its trek', () => assert.deepEqual(names('trek'), Object.keys(ROUTES).sort()));
  test('the trail is as long as it says, and its stops come in order', () => {
    for (const id of Object.keys(ROUTES)) { const d = data('trek/' + id), n = d.x.length; for (const k of ['y', 'alt', 'along']) assert.equal(d[k].length, n, `${id} ${k}`); assert.ok(Math.abs(sum(d.along) / 1000 - d.dist) < .02, id); assert.equal(d.stops[0].i, 0, id); assert.equal(d.stops.at(-1).i, n - 1, id); d.stops.forEach((s, i) => { if (i) assert.ok(s.i > d.stops[i - 1].i && s.day >= d.stops[i - 1].day, `${id}: ${s.name}`); }); }
  });
  test('every trek has flags the app can draw', () => { for (const [id, r] of Object.entries(ROUTES)) for (const f of r.flags) assert.ok(flagAt(f) >= 0, `${id} ${f}`); });
});

describe('door to door', () => {
  test('every trip has a trek, and a line on the map for each way to get there', () => { assert.deepEqual(names('door'), Object.keys(TRIPS).sort()); for (const [id, t] of Object.entries(TRIPS)) { const d = data('door/' + id); assert.ok(ROUTES[t.trek], id); for (const w of t.ways) assert.ok(d.ways[WAYS[w].line]?.x.length > 100, `${id} by ${w}`); assert.ok(t.gate.lat > d.box[0] && t.gate.lat < d.box[1] && t.gate.lon > d.box[2] && t.gate.lon < d.box[3], id); } });
});

describe('races', () => {
  const lists = { malaysia: data('race/races-malaysia-2026'), world: data('race/races-world-2026') }, all = Object.values(lists).flat();
  test('each has a real date in 2026, a place and a distance, and is listed once', () => {
    assert.equal(new Set(all.map(r => r.id)).size, all.length);
    for (const r of all) { const d = new Date(r.date + 'T00:00:00Z'); assert.equal(d.toISOString().slice(0, 10), r.date, r.name); assert.ok(r.date.startsWith('2026-'), r.name); assert.ok(r.name && r.town && Math.abs(r.lat) <= 90 && Math.abs(r.lon) <= 180, r.name); assert.ok(r.km.every(k => k > 0 && k < 1000), r.name); assert.ok(!r.url || r.url.startsWith('http'), r.name); }
  });
  test('Malaysian races are on the map of Malaysia, and the others have a flag', () => { const [a, b, c, d] = data('race/malaysia').box; for (const r of lists.malaysia) assert.ok(r.lat > a && r.lat < b && r.lon > c && r.lon < d, r.name); for (const r of lists.world) assert.ok(flagAt(r.iso) >= 0, r.name); });
  test('a course belongs to a race, says where it comes from, and is about as long as the race', () => { for (const c of data('race/courses')) { assert.ok(all.some(r => r.id === c.race), c.race); assert.ok(c.open === 1 || c.year, c.race); assert.ok(c.lat.length === c.lon.length && c.lat.length === c.ele.length, c.race); assert.ok(Math.abs(km(running(c.lat), running(c.lon)) / c.km - 1) < .1, c.race); } });
  test('reads finish times', () => { for (const [s, k, sec] of [['4:32:10', 42.2, 16330], ['4:32', 42.2, 16320], ['52:30', 10, 3150], ['1.05.00', 10, 3900], ['', 10, 0], ['four hours', 42.2, 0], ['4:75:00', 42.2, 0]]) assert.equal(seconds(s, k), sec, s); });
  test('works out the pace', () => { assert.equal(paceOf(4 * 3600, 42.2), '5:41 /km'); assert.equal(paceOf(3000, 10), '5:00 /km'); assert.equal(paceOf(0, 42.2), ''); assert.equal(clock(16330), '4:32:10'); assert.equal(clock(125), '2:05'); });
  test('names each kind of race', () => { for (const [kind, k, name] of [['road', 42.2, 'Marathon'], ['road', 21.1, 'Half marathon'], ['road', 10, 'Road run'], ['road', 87, 'Ultra'], ['trail', 25, 'Trail run'], ['trail', 100, 'Ultra trail']]) assert.equal(sort({ kind, km: k }), name); });
});

test('pages with OpenStreetMap data say so', () => { for (const p of ['trek', 'door', 'marathons', 'malaysia']) assert.ok(readFileSync(new URL(`../${p}/index.html`, import.meta.url), 'utf8').includes('href="https://www.openstreetmap.org/copyright"'), p); });
