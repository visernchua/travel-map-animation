import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import * as topojson from 'topojson-client';
import { tallyModes } from '../src/modes.js';
import { makePaths } from '../src/paths.js';
import { indexCities, parseRoute, search } from '../src/places.js';
import { comfy, least, plan } from '../src/timeline.js';

const read = f => JSON.parse(readFileSync(new URL('../public/' + f, import.meta.url)));
const cities = indexCities(read('cities.json')), first = q => search(cities, q, 1)[0]?.name;
const route = s => { const r = parseRoute(cities, s); return r && r.stops.map((c, i) => (i ? `-${r.modes[i - 1]}-` : '') + c.name).join(''); };

describe('city search', () => {
  for (const [q, name] of [['kl', 'Kuala Lumpur'], ['KUL', 'Kuala Lumpur'], ['bali', 'Denpasar'], ['nyc', 'New York'], ['zurich', 'Zürich'], ['sao paulo', 'São Paulo'], ['del', 'Delhi']]) test(q, () => assert.equal(first(q), name));
  test('nothing found', () => assert.equal(first('qqzz'), undefined));
});
describe('sentences', () => {
  for (const [s, want] of [
    ['Kuala Lumpur take flight to Tokyo', 'Kuala Lumpur-plane-Tokyo'],
    ['Kuala Lumpur to Tokyo to Osaka', 'Kuala Lumpur-plane-Tokyo-plane-Osaka'],
    ['Fly from KL to Tokyo, then take the train to Osaka then drive to Kyoto', 'Kuala Lumpur-plane-Tokyo-train-Osaka-car-Kyoto'],
    ['Singapore by ship to Jakarta', 'Singapore-ship-Jakarta'], ['Paris to London by train', 'Paris-train-London'],
    ['Kuala Lumpur, Malaysia to Bangkok, Thailand', 'Kuala Lumpur-plane-Bangkok'], ['London → Paris → Rome', 'London-plane-Paris-plane-Rome'],
    ['take a ferry from Athens to Istanbul', 'Athens-ship-Istanbul'], ['London fly to The Hague', 'London-plane-The Hague'],
    ['Kuala Lumpur to Singapore by train then ship to Jakarta', 'Kuala Lumpur-train-Singapore-ship-Jakarta'], ['Paris to Lyon by train, then drive to Nice', 'Paris-train-Lyon-car-Nice'], ['Bangkok by train to Kuala Lumpur then to Singapore', 'Bangkok-train-Kuala Lumpur-train-Singapore'],
    ['Tokyo', null], ['Kuala Lumpur to Qqzzxx', null],
  ]) test(s, () => assert.equal(route(s), want));
  test('stops at 30 legs', () => { const r = parseRoute(cities, Array.from({ length: 40 }, (_, i) => i % 2 ? 'Tokyo' : 'Seoul').join(' to ')); assert.equal(r.stops.length, 31); assert.equal(r.modes.length, 30); });
});
describe('timeline', () => {
  for (const [T, n, photos] of [[12, 1, []], [6, 1, []], [89, 30, []], [34, 30, []], [20, 3, [0, 4, 0, 2]], [240, 30, Array(31).fill(6)], [least(2, [6, 6, 6]), 2, [6, 6, 6]]]) test(`${T} s, ${n} legs, ${photos.reduce((a, b) => a + b, 0)} photos`, () => {
    const p = plan({ T, weights: Array(n).fill(.5), photos }); let t = 0;
    for (const s of p.seg) { assert.ok(Math.abs(s.t0 - t) < 1e-9 && s.t1 > s.t0); t = s.t1; } assert.ok(Math.abs(t - T) < 1e-9);
    assert.equal(p.legs.length, n); assert.equal(p.stays.length, photos.filter(Boolean).length); assert.ok(p.legs.every(l => l.t1 - l.t0 > .25), 'every leg is long enough to see');
  });
  test('length grows with legs and photos', () => { assert.equal(comfy(1), 12); assert.ok(comfy(1, [0, 3]) > 12 && comfy(30) > comfy(5)); });
});
describe('paths', () => {
  const world = read('world.json'), polygons = topojson.feature(world, world.objects.countries).features.flatMap(f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates);
  const find = makePaths(polygons), C = n => cities.find(c => c.name === n), dryPart = r => r.dry.filter(x => x > .5).length / r.dry.length;
  for (const [a, b, lo, hi] of [['Singapore', 'Tokyo', 5200, 6300], ['Athens', 'Istanbul', 550, 900], ['London', 'New York', 5500, 6700], ['Mumbai', 'Barcelona', 7500, 10500], ['Sydney', 'Auckland', 2100, 2800], ['Los Angeles', 'Lisbon', 11500, 15500]]) test(`ship ${a} to ${b}`, () => {
    const r = find('ship', C(a), C(b)); assert.ok(r.found); assert.ok(r.km > lo && r.km < hi, `${Math.round(r.km)} km`); assert.ok(dryPart(r) < .12, `${(dryPart(r) * 100).toFixed(0)}% over land`);
  });
  for (const [a, b, lo, hi] of [['Kuala Lumpur', 'Bangkok', 1200, 1700], ['Paris', 'Moscow', 2450, 3000], ['Tokyo', 'Osaka', 380, 560], ['New York', 'Los Angeles', 3900, 4500]]) test(`land ${a} to ${b}`, () => {
    const r = find('train', C(a), C(b)); assert.ok(r.km > lo && r.km < hi, `${Math.round(r.km)} km`); assert.ok(dryPart(r) > .8, `${(dryPart(r) * 100).toFixed(0)}% over land`);
  });
  test('says when a port is far inland', () => assert.ok(find('ship', C('Geneva'), C('Barcelona')).inland[0] > 200));
  test('ends exactly at the cities', () => { const r = find('ship', C('Singapore'), C('Tokyo')), t = C('Tokyo'), z = r.pts.at(-1); assert.ok(Math.abs(Math.asin(z[1]) * 180 / Math.PI - t.lat) < 1e-6); });
});
test('counts by mode', () => assert.equal(tallyModes(['plane', 'train', 'plane']), '2 flights, 1 train ride'));
test('every library the app ships is credited', () => {
  const root = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), texts = root('public/licenses.txt'), credits = root('CREDITS.md');
  for (const n of Object.keys(JSON.parse(root('package.json')).dependencies)) assert.ok(texts.includes(`\n${n}\n`), `${n} is missing: run npm run licenses, and add it to CREDITS.md`);
  for (const n of ['three.js', 'topojson-client', 'Mediabunny', 'FFmpeg', 'Barlow', 'Archivo', 'Caprasimo', 'Shantell Sans', 'EB Garamond', 'IM Fell', 'Jacques Francois Shadow', 'flag-icons', 'Natural Earth', 'OurAirports']) assert.ok(credits.includes(n), n);
});
