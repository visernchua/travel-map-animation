import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { flagAt } from '../src/flags.js';
import { planFilm, yearsOf } from '../src/life/plan.js';
import { indexCities } from '../src/places.js';
import { CONTINENTS, PLACES, WORLD, inContinent, named, readList } from '../src/world/countries.js';
import * as Y from '../src/year/year.js';

const file = f => new URL('../' + f, import.meta.url), read = f => readFileSync(file(f), 'utf8');
const cities = indexCities(JSON.parse(read('public/cities.json'))), C = (n, k) => cities.find(c => c.name === n && (!k || c.country === k)), KL = C('Kuala Lumpur');

describe('the pages', () => {
  const VIDEOS = ['trip/', 'door/', 'trek/', 'year/', 'meet/', 'homecoming/', 'life/', 'world/', 'explorer/', 'marathons/', 'malaysia/'], PAGES = ['', 'my-trips/', ...VIDEOS], html = Object.fromEntries(PAGES.map(p => [p, read(p + 'index.html')])), nav = p => html[p].match(/<nav[\s\S]*<\/nav>/)[0];
  test('all carry the name and the same menu', () => { for (const p of PAGES) { assert.match(html[p], /<title>[^<]*VS Travel Animation<\/title>/); assert.equal(nav(p).replace(' aria-current="page"', ''), nav('').replace(' aria-current="page"', ''), p); assert.equal(html[p].match(/<h1/g).length, 1, p); } });
  test('mark themselves in the menu, if they are in it', () => { for (const p of ['', 'my-trips/']) assert.ok(nav(p).includes(`href="/${p}" aria-current="page"`), p); for (const p of VIDEOS) assert.ok(!nav(p).includes('aria-current'), p); });
  test('have a line of their own for search engines', () => { const said = PAGES.map(p => html[p].match(/name="description" content="([^"]+)"/)[1]); assert.equal(new Set(said).size, PAGES.length); });
  test('are all built, and load only files that exist here', () => {
    const config = read('vite.config.js'); for (const p of PAGES) { assert.ok(config.includes(`"${p}"`), `${p} is not in vite.config.js`); for (const [, f] of html[p].matchAll(/(?:src|href)="\/(src\/[^"]+)"/g)) assert.ok(existsSync(file(f)), f); assert.doesNotMatch(html[p], /<script(?![^>]*src=)|<(?:script|link|img)[^>]*(?:src|href)="https?:/, `${p}: the security rules block inline scripts and other sites`); }
  });
  test('all link to the code on GitHub', () => { const url = JSON.parse(read('package.json')).repository.url.replace(/^git\+|\.git$/g, ''); for (const p of PAGES) assert.ok(html[p].includes(`<a class="repo" href="${url}" target="_blank" rel="noopener">`), p); });
});

describe('year in travel', () => {
  const trips = [{ date: '2026-01-17', stops: [C('Bangkok')], modes: ['plane'], back: true, backMode: 'plane' }, { date: '2026-02-14', stops: [C('George Town', 'Malaysia')], modes: ['car'], back: true, backMode: 'car' }, { date: '2026-03-01', stops: [C('Tokyo'), C('Osaka'), C('Osaka')], modes: ['plane', 'train', 'train'], back: false }];
  const legs = Y.legsOf(KL, trips).map(l => { const km = Y.kmBetween(l.from, l.to); return { ...l, km, w: km / 6371 }; });
  test('reads a date at the start of a line', () => {
    for (const [s, d, r] of [['21 Mar Tokyo', '2026-03-21', 'Tokyo'], ['Mar 21: Tokyo', '2026-03-21', 'Tokyo'], ['21/3 Tokyo', '2026-03-21', 'Tokyo'], ['2026-03-21 Tokyo', '2026-03-21', 'Tokyo'], ['March Tokyo then train to Osaka', '2026-03-15', 'Tokyo then train to Osaka'], ['3rd September 2026 - Lima', '2026-09-03', 'Lima']]) assert.deepEqual(Y.leadingDate(s, 2026), { date: d, rest: r }, s);
    for (const s of ['Tokyo', 'Marrakesh then Fes', '31 Feb Oslo', '40/13 Oslo', '']) assert.equal(Y.leadingDate(s, 2026), null, s);
  });
  test('29 February only in a leap year', () => { assert.ok(!Y.validDate(2026, 2, 29)); assert.ok(Y.validDate(2028, 2, 29)); });
  test('goes home after a trip, unless told not to', () => assert.deepEqual(legs.map(l => l.back), [false, true, false, true, false, false]));
  test('counts places visited, but not home', () => { const s = Y.totals(KL, trips, legs); assert.equal(s.trips, 3); assert.deepEqual(s.countries.map(c => c.iso), ['TH', 'MY', 'JP']); assert.equal(s.cities.length, 4); assert.deepEqual(s.modes, { plane: 3, car: 2, train: 1 }); assert.equal(s.far.city.name, 'Tokyo'); });
  test('says how far around the Earth', () => { assert.equal(Y.lapText(1.62), '1.6 times around the Earth'); assert.equal(Y.lapText(1), 'Once around the Earth'); assert.equal(Y.lapText(.62), '62% of the way around the Earth'); });
  test('the timetable is gapless and the year never runs back', () => {
    for (const T of [8, 14, 40, 180]) { const p = Y.timetable(T, legs); let t = 0; for (const g of p.seg) { assert.ok(Math.abs(g.t0 - t) < 1e-9 && g.t1 >= g.t0); t = g.t1; } assert.ok(Math.abs(t - T) < 1e-9); let was = -1; for (let x = 0; x <= T; x += T / 300) { const m = Y.monthNow(x, p, legs, trips); assert.ok(m >= was - 1e-9 && m <= 12); was = m; } assert.equal(was, 12); }
  });
});

describe('life map', () => {
  const life = (years, more = {}) => planFilm({ places: years.map(year => ({ city: ['x', 'y'], year, mode: 'plane', photos: [] })), km: years.slice(1).map(() => 2000), end: 2026, titled: true, closing: true, auto: true, length: 60, ...more });
  test('fills in missing years between their neighbours', () => assert.deepEqual(yearsOf([{ year: 1990 }, { year: null }, { year: 2000 }], 2026).at, [1990, 1995, 2000]));
  test('the year only counts up, from the first to the last', () => { for (const years of [[1956, 1963, 1974, 1979, 1985, 2008], [1926, 2020], [2025], [1990, 1990, 1990]]) { const p = life(years); let was = -1; for (let t = 0; t <= p.T; t += p.T / 300) { const y = p.year(t); assert.ok(y >= was - 1e-9, `${years} at ${t}`); was = y; } assert.equal(Math.floor(p.year(0)), years[0]); assert.ok(Math.floor(was + 1e-6) >= 2026); } });
  test('stays within the longest film, and copes with no homes', () => { assert.ok(life(Array.from({ length: 24 }, (_, i) => 1930 + i * 4)).T <= 180); assert.ok(life([]).T > 0); });
});

describe('fill the world', () => {
  // The 193 member states of the United Nations, written out here on their own to check the app's list against.
  const UN = 'af al dz ad ao ag ar am au at az bs bh bd bb by be bz bj bt bo ba bw br bn bg bf bi cv kh cm ca cf td cl cn co km cg cd cr ci hr cu cy cz dk dj dm do ec eg sv gq er ee sz et fj fi fr ga gm ge de gh gr gd gt gn gw gy ht hn hu is in id ir iq ie il it jm jp jo kz ke ki kp kr kw kg la lv lb ls lr ly li lt lu mg mw my mv ml mt mh mr mu mx fm md mc mn me ma mz mm na nr np nl nz ni ne ng mk no om pk pw pa pg py pe ph pl pt qa ro ru rw kn lc vc ws sm st sa sn rs sc sl sg sk si sb so za ss es lk sd sr se ch sy tj tz th tl tg to tt tn tr tm tv ug ua ae gb us uy uz vu ve vn ye zm zw'.split(' ');
  test('counts the 193 members and two observers, and nothing else', () => { assert.equal(UN.length, 193); assert.equal(WORLD, 195); assert.deepEqual(PLACES.filter(p => p.counted).map(p => p.iso).sort(), [...UN, 'va', 'ps'].sort()); });
  test('the continents add up', () => assert.equal(CONTINENTS.reduce((s, [k]) => s + inContinent(k), 0), 195));
  test('every counted country has a flag and somewhere to land', () => { for (const p of PLACES.filter(q => q.counted)) { assert.ok(flagAt(p.iso) >= 0, p.name); assert.ok(Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180, p.name); } });
  test('knows countries by their other names', () => { for (const [s, iso] of [['USA', 'us'], ['UK', 'gb'], ['Holland', 'nl'], ['Czech Republic', 'cz'], ['Ivory Coast', 'ci'], ['south korea', 'kr']]) assert.equal(named(s)?.iso, iso, s); assert.ok(readList('Japan, Peru\nKenya')); });
});
