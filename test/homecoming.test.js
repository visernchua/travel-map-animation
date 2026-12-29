/* Homecoming: its occasions and dates, its shoes, and where everything goes on the porch. */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

globalThis.document ??= { createElement: () => ({ getContext: () => ({ measureText: s => ({ width: s.length * 16 }) }) }) };
const { COLORS, LOOKS, christmasEve, reunionDinner } = await import('../src/homecoming/looks.js'), { SHOES } = await import('../src/homecoming/shoes.js'), { layout } = await import('../src/homecoming/porch.js');

describe('occasions', () => {
  test('every one has all its colours and words', () => { const want = Object.keys(LOOKS.any).sort(); for (const [k, L] of Object.entries(LOOKS)) { assert.deepEqual(Object.keys(L).sort(), want, k); for (const c of [...L.sky, ...L.dusk, ...L.land, ...L.tiles, L.sea, L.door, L.step, L.mat, L.matInk, L.night, L.plate, L.plateInk]) assert.match(c, /^#[0-9a-f]{6}$/, k); assert.ok(L.words.title && L.words.closing, k); assert.match(L.words.date, /^(\d{4}-\d\d-\d\d)?$/, k); } });
  test('the reunion dinner is the evening before Chinese New Year', () => { for (const [on, eve] of [[[2026, 11, 29], '2027-02-05'], [[2027, 1, 5], '2027-02-05'], [[2027, 1, 6], '2028-01-25'], [[2030, 1, 2], '2030-02-02'], [[2040, 0, 1], '']]) assert.equal(reunionDinner(new Date(...on, 12)), eve); });
  test('Christmas Eve moves on once it has passed', () => { assert.equal(christmasEve(new Date(2026, 11, 24, 12)), '2026-12-24'); assert.equal(christmasEve(new Date(2026, 11, 25, 12)), '2027-12-24'); });
  test('eight groups get eight different colours', () => assert.equal(new Set(COLORS).size, 8));
});

describe('the porch', () => {
  const group = (n, name) => ({ name, shoes: Array.from({ length: n }, (_, i) => ({ kind: Object.keys(SHOES)[i % 7], small: i > 3 })) }), SHAPES = [[1920, 1080], [1080, 1920], [1080, 1080], [320, 180]];
  const FAMILIES = [[], [1], [2, 3, 1, 1, 4, 1], [8, 8, 8, 8, 8, 8, 8, 8], [6, 8, 8, 8, 8, 8, 8, 8, 8], [1, 1, 1, 1, 1, 1, 1, 1, 1]].map(f => f.map((n, i) => group(n, 'Name number ' + i)));
  test('everyone has a place for their shoes, inside the picture and apart from the next pair', () => {
    for (const [W, H] of SHAPES) for (const f of FAMILIES) { const L = layout(W, H, f), at = `${W}x${H}, ${f.length} groups`; assert.equal(L.spots.length, f.reduce((s, g) => s + g.shoes.length, 0), at); assert.ok(L.strip > 0 && L.strip < H * .62, at);
      for (const s of L.spots) assert.ok(s.x - s.len * .42 > 0 && s.x + s.len * .42 < W && s.y - s.len / 2 > H - L.strip && s.y + s.len / 2 < H, at);
      L.spots.forEach((a, i) => L.spots.slice(i + 1).forEach(b => { if (Math.abs(a.y - b.y) < a.len * .3) assert.ok(Math.abs(a.x - b.x) > Math.max(a.len, b.len) * .7, at); })); }
  });
  test('name tags stay in the picture and do not overlap', () => { for (const [W, H] of SHAPES) for (const f of FAMILIES) { const { tags } = layout(W, H, f); tags.forEach((a, i) => { assert.ok(a.x - a.w / 2 >= 0 && a.x + a.w / 2 <= W && a.y + a.h / 2 <= H); const b = tags[i + 1]; if (b && Math.abs(a.y - b.y) < 1) assert.ok(a.x + a.w / 2 <= b.x - b.w / 2); }); } });
  test('the doormat lies between the door and the shoes', () => { for (const [W, H] of SHAPES) for (const f of FAMILIES) { const { mat, sill, strip } = layout(W, H, f); assert.ok(mat.y >= sill - 1 && mat.y + mat.h <= H - strip + 1 && mat.x > 0 && mat.x + mat.w < W, `${W}x${H}, ${f.length} groups`); } });
});
