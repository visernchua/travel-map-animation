/* My trips: what is kept, how it fills in each kind of video, and what is never overwritten. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, test } from 'node:test';
import { GROUPS, KINDS } from '../src/kinds.js';
import * as L from '../src/library.js';
import { indexCities } from '../src/places.js';

const at = f => new URL('../' + f, import.meta.url), cities = indexCities(JSON.parse(readFileSync(at('public/cities.json')))), find = (n, c) => cities.find(q => q.name === n && (!c || q.country === c)), city = (n, c) => L.slim(find(n, c)), MY = 'Malaysia', KL = city('Kuala Lumpur', MY);
const lib = (more = {}) => L.read(JSON.stringify({ ...L.blank(), home: { id: 'h', city: KL, year: '2016', line: '' }, ...more })), trip = (date, stops, more = {}) => ({ id: 't' + date.replaceAll('-', ''), name: '', date, stops, modes: stops.map(() => 'plane'), back: true, backMode: 'plane', ...more });
const USES = ['trip', 'explorer', 'year', 'world', 'life', 'meet', 'homecoming', 'trek', 'door'], names = s => s.map(q => q.n);

describe('the front page', () => {
  test('every kind has a page, a clip and a picture, and belongs to a group', () => { assert.equal(KINDS.length, 11); for (const k of KINDS) { assert.ok(existsSync(at(`${k.id}/index.html`)), k.id); assert.ok(GROUPS.some(([g]) => g === k.group), k.id); for (const e of ['mp4', 'jpg']) assert.ok(statSync(at(`public/clips/${k.id}.${e}`)).size < 600000, `${k.id}.${e}`); assert.match(readFileSync(at(`${k.id}/index.html`), 'utf8'), new RegExp(`<html[^>]*data-kind="${k.id}"`)); } });
  test('credits the map data its clips show', () => { const h = readFileSync(at('index.html'), 'utf8'); assert.ok(h.includes('openstreetmap.org/copyright')); });
});

describe('my trips', () => {
  const ex = L.example(find);
  test('the example uses cities the app knows, in the right countries', () => { assert.deepEqual(L.read(JSON.stringify(ex)), ex); assert.equal(ex.trips.length, 16); assert.ok(L.countries(ex).includes('NZ') && !L.countries(ex).includes('ZA')); });
  test('comes back the same after being saved, and leaves out what is broken', () => {
    const good = lib({ trips: [trip('2026-01-17', [city('Bangkok')])] }); assert.deepEqual(L.read(JSON.stringify(good)), good); for (const t of ['', 'null', '[]', '{}', '{"v":2}']) assert.equal(L.read(t), null);
    const bad = L.read(JSON.stringify({ v: 1, home: { city: { n: 'X' } }, trips: [{ date: '2026-01-01', stops: [] }, { date: 'soon', stops: [KL] }, { date: '2026-01-01', stops: [null] }], people: [null, { name: 'A', adults: 99, kids: -3 }], before: 'x' })); assert.equal(bad.home, null); assert.deepEqual(bad.trips, []); assert.deepEqual([bad.people[1].adults, bad.people[1].kids], [4, 0]);
  });
  test('a trip starts from wherever home was that year, and comes back unless told not to', () => {
    const l = lib({ before: [{ id: 'a', city: city('Ipoh', MY), year: '1994', line: '' }, { id: 'b', city: city('George Town', MY), year: '2012', line: '' }] }); assert.deepEqual(['2000-05-01', '2013-05-01', '2016-01-01', '1980-01-01'].map(d => L.homeOn(l, d).n), ['Ipoh', 'George Town', 'Kuala Lumpur', 'Ipoh']);
    assert.deepEqual(names(L.route(l, trip('2013-05-01', [city('Bangkok')])).map(r => r.city)), ['George Town', 'Bangkok', 'George Town']); assert.deepEqual(names(L.route(l, trip('2020-05-01', [city('Bangkok')], { back: false })).map(r => r.city)), ['Kuala Lumpur', 'Bangkok']);
  });
  test('fills in nine kinds, and leaves the race pages alone', () => { for (const k of KINDS) { const f = L.fill(k.id, ex); assert.equal(!!f, USES.includes(k.id), k.id); assert.equal(!!L.status(k.id, ex), USES.includes(k.id), k.id); } });
  test('has nothing to fill in when it is empty', () => { for (const k of USES) { assert.equal(L.status(k, L.blank()), '', k); assert.equal(L.fill(k, L.blank()), null, k); } });
  test('fills in the year, trip or person that was chosen', () => {
    const y = L.fill('year', ex, '2025').state; assert.equal(y.year, 2025); assert.equal(y.trips.length, 4); assert.deepEqual(y.trips.map(t => t.date), [...y.trips.map(t => t.date)].sort()); assert.equal(L.fill('year', ex, '1950').state.year, 2026);
    const t = ex.trips.find(q => q.name === 'Cherry blossom'); assert.deepEqual(names(L.fill('trip', ex, t.id).state.stops), ['Kuala Lumpur', 'Tokyo', 'Kyoto', 'Osaka', 'Kuala Lumpur']); assert.equal(L.fill('explorer', ex, t.id).state.title, 'Cherry blossom'); const p = ex.people.find(q => q.name === 'Mei Yee'); assert.equal(L.fill('meet', ex, p.id).state.b.name, 'Mei Yee');
  });
  test('brings the family home: those living there wait, and you travel too', () => { const { state } = L.fill('homecoming', ex); assert.deepEqual(state.home, ['Ipoh', MY]); assert.deepEqual(state.residents, { name: 'Mum and Dad', count: 2 }); assert.deepEqual(state.people.map(p => p.name), ['Jia Wei and Sarah', 'Mei Yee', 'Xin Yi', 'Uncle Boon’s family', 'Kah Hoe']); });
  test('counts each country once, with home first', () => { const c = L.countries(ex); assert.equal(c[0], 'MY'); assert.equal(new Set(c).size, c.length); });
});

describe('what people made themselves', () => {
  const ex = L.example(find), saved = (k, pick) => L.fill(k, ex, pick).state;
  test('is never taken for something My trips may replace', () => {
    const y = saved('year'), mark = L.fieldsOf('year', y); assert.ok(L.untouched('year', y, mark)); assert.ok(!L.untouched('year', { ...y, title: 'Our big year' }, mark)); assert.ok(!L.untouched('year', y, undefined));
    const life = saved('life'), m = L.fieldsOf('life', life), withPhoto = structuredClone(life); withPhoto.places[0].photos = ['life-1']; assert.ok(L.untouched('life', life, m)); assert.ok(!L.untouched('life', withPhoto, m)); assert.ok(!L.untouched('trip', { title: '', stops: [{ n: 'Kuala Lumpur', photos: ['photo-1'] }, { n: 'Tokyo', photos: [] }] }));
  });
  test('a page nobody has changed may be filled in', () => { for (const k of USES) assert.ok(L.untouched(k, null), k); assert.ok(L.untouched('year', { sample: true })); assert.ok(L.untouched('world', { example: 1 })); assert.ok(L.untouched('homecoming', { example: true })); assert.ok(L.untouched('trek', { from: ['Kuala Lumpur', MY] })); assert.ok(!L.untouched('trek', { from: ['Oslo', 'Norway'] })); });
  test('before version 4 is brought into My trips, but the examples are not', () => {
    const year = { sample: false, year: 2026, home: ['Singapore', 'Singapore'], trips: [{ id: 'x', date: '2026-03-21', stops: [['Tokyo', 'Japan'], ['Osaka', 'Japan']], modes: ['plane', 'train'], back: true, backMode: 'plane' }] }, life = { sample: false, name: 'Aina', living: true, places: [{ city: ['Ipoh', MY], year: '1990', line: 'Born here' }, { city: ['Singapore', 'Singapore'], year: '2010', line: '' }] }, homecoming = { example: false, home: ['Ipoh', MY], residents: { name: 'Mum', count: 1 }, people: [{ name: 'Wei', adults: 2, kids: 1, from: ['London', 'United Kingdom'] }] };
    const l = L.bringIn({ year, life, homecoming }, find); assert.deepEqual(l.from, ['Year in travel', 'Life map', 'Homecoming']); assert.equal(l.example, 0); assert.equal(l.name, 'Aina'); assert.equal(l.home.city.n, 'Singapore'); assert.deepEqual(l.before.map(h => h.city.n + h.year), ['Ipoh1990']); assert.deepEqual(names(l.trips[0].stops), ['Tokyo', 'Osaka']); assert.deepEqual(l.people.map(p => p.name + p.city.n), ['MumIpoh', 'WeiLondon']); assert.equal(l.family.n, 'Ipoh');
    assert.equal(L.bringIn({ year, life: null, homecoming: null }, find).home.city.n, 'Singapore'); assert.equal(L.bringIn({ year: { ...year, sample: true }, life: { ...life, sample: true }, homecoming: { ...homecoming, example: true } }, find), null); assert.equal(L.bringIn({ year: null, life: undefined, homecoming: null }, find), null); assert.equal(L.bringIn({ year: { sample: false, trips: 'x' }, life: { sample: false }, homecoming: { example: false } }, find), null);
  });
});
