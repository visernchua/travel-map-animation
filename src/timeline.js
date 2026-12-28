/* When everything happens. A film is a row of segments: intro, then for each stop an optional photo stay, a turn and a leg, then the closing shot. */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const LONGEST = 240;
/** Seconds a stop's photos would like to have. */
export const stayFor = n => n ? .9 + n * 1.5 : 0;
const all = photos => photos.reduce((s, n) => s + stayFor(n), 0);
/** The length used until someone sets their own. */
export const comfy = (legs, photos = []) => Math.min(LONGEST, clamp(Math.round(5 + legs * 2.8), 12, 120) + Math.ceil(all(photos)));
/** The shortest length that can still be followed. */
export const least = (legs, photos = []) => Math.min(LONGEST, Math.max(6, 4 + legs) + Math.ceil(all(photos) * .5));

/** @param {{T:number, weights:number[], photos:number[]}} o weights: size of each leg; photos: how many at each stop (one more than legs) */
export function plan({ T, weights, photos = [] }) {
  const n = weights.length, want = photos.map(stayFor), sum = want.reduce((a, b) => a + b, 0);
  const share = sum ? Math.min(1, T * .62 / sum, Math.max(.5, T / (comfy(n) + sum))) : 0, stay = i => (want[i] || 0) * share;
  const R = T - sum * share, intro = clamp(R * .17, 1.1, 3), outro = clamp(R * .2, 1.2, 3.4), hold = n > 1 ? Math.min(clamp(R * .06, .3, 1), R * .22 / (n - 1)) : 0;
  const go = R - intro - outro - hold * (n - 1), wt = weights.map(w => Math.sqrt(w) + .15), W = wt.reduce((a, b) => a + b, 0);
  const seg = [], legs = [], stays = []; let t = 0;
  const add = (kind, d, more = {}) => { if (d > 0) { const s = { kind, t0: t, t1: t + d, ...more }; seg.push(s); t += d; return s; } };
  const rest = (i, leg) => { const s = add('stay', stay(i), { stop: i, leg }); if (s) stays.push(s); };
  add('intro', intro); rest(0, 0);
  for (let i = 0; i < n; i++) { legs.push(add('leg', go * wt[i] / W, { leg: i })); rest(i + 1, i); if (i < n - 1) add('turn', hold, { leg: i }); }
  const end = t; add('outro', T - t, { leg: n - 1 });
  return { T, intro, end, seg, legs, stays };
}
