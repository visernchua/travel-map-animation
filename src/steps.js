/* Footsteps on gravel and the wind up high, added to the travel sounds. timing.walk = [{ t0, t1, high: 0-1, night }] */
import { RATE } from './sound.js';
export const PACE = 2.9; // steps a second, a little brisk to match the film
export function addSteps(buffer, { walk = [] }) {
  if (!walk.length) return; const L = buffer.getChannelData(0), R = buffer.getChannelData(1); let s = 77; const rnd = () => (s = s * 16807 % 2147483647) / 1073741823.5 - 1;
  for (const w of walk) {
    const n = Math.floor((w.t1 - w.t0) * PACE);
    for (let k = 0; k < n; k++) { // a soft heel, then a crunch
      const i0 = Math.round((w.t0 + (k + .5) / PACE) * RATE), left = k % 2 ? .62 : 1, right = k % 2 ? 1 : .62, vol = .15 * (.8 + .2 * Math.abs(rnd())), tone = .16 + .1 * Math.abs(rnd()); let a = 0, b = 0;
      for (let i = 0; i < RATE * .16 && i0 + i < L.length; i++) { const t = i / RATE, x = rnd(); a += tone * (x - a); b += .03 * (x - b); const v = vol * ((a - b) * 1.7 * Math.exp(-26 * t) * (.35 + .65 * Math.abs(Math.sin(190 * t + 2 * a))) * Math.min(1, t * 160) + .5 * Math.sin(6.2832 * 78 * t) * Math.exp(-46 * t)); L[i0 + i] += v * left; R[i0 + i] += v * right; }
    }
    const i0 = Math.round(w.t0 * RATE), m = Math.min(L.length - i0, Math.round((w.t1 - w.t0) * RATE)); let p = 0, q = 0; // wind
    for (let i = 0; i < m; i++) { const t = i / RATE, e = Math.min(1, t / .8, (m - i) / RATE / .8), f = .021 + .009 * Math.sin(t * .9) + .006 * Math.sin(t * 2.3 + 1); p += f * (rnd() - p); q += f * (rnd() - q); const v = e * (.12 + .55 * w.high) * (.75 + .25 * Math.sin(t * 1.3)); L[i0 + i] += p * v; R[i0 + i] += q * v; }
  }
}
