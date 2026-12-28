import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { TUNES, compose } from '../src/music.js';
import { power } from '../src/sound.js';
import { plan } from '../src/timeline.js';
describe('tunes', () => { for (const id of Object.keys(TUNES)) test(id, () => {
  const m = compose(id), [l, r] = m.channels, rms = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length); let top = 0, jump = 0;
  for (const x of [l, r]) for (let i = 0; i < x.length; i++) { top = Math.max(top, Math.abs(x[i])); if (i > x.length - 50 || i < 50) jump = Math.max(jump, Math.abs(x[i] - x[(i + 1) % x.length])); }
  assert.ok(m.seconds > 20 && m.seconds < 45, `${m.seconds} s`); assert.ok(top > .7 && top <= .81); assert.ok(rms(l) > .05 && rms(l) < .35, `loudness ${rms(l)}`); assert.ok(Math.abs(rms(l) / rms(r) - 1) < .3, 'balanced left and right'); assert.ok(jump < .3, `loops without a click, ${jump}`); assert.ok(l.every(Number.isFinite));
}); });
test('each vehicle is only heard on its own legs', () => {
  const modes = ['plane', 'train', 'ship', 'car', 'plane'], p = plan({ T: 30, weights: Array(5).fill(.4), photos: [0, 2, 0, 0, 0, 0] }), timing = { T: 30, legs: p.legs.map((l, i) => ({ ...l, mode: modes[i] })) };
  for (const m of new Set(modes)) { const c = power(timing, m); timing.legs.forEach((l, i) => { const v = c[Math.round((l.t0 + l.t1) / 2 * 100)]; assert.ok(modes[i] === m ? v > .4 : v < .05, `${m} on leg ${i}: ${v}`); }); assert.equal(c[0], 0); assert.equal(c.at(-1), 0); }
});
