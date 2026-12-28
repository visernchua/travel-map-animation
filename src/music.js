/* Three background tunes, played by the code itself, so there is no licence to clear. Each is one seamless loop:
   notes are written into a circular buffer and their tails wrap round to the start. */
export const RATE = 48000;
export const TUNES = { sunrise: { name: 'Sunrise, bright and light' }, drift: { name: 'Drift, slow and dreamy' }, road: { name: 'Road trip, upbeat' } };
const TAU = Math.PI * 2, hz = m => 440 * 2 ** ((m - 69) / 12);

/** Plain samples, so it can be tested outside a browser: { rate, seconds, channels: [left, right] } */
export function compose(id) {
  const bpm = { sunrise: 100, drift: 72, road: 116 }[id], beat = 60 / bpm, bars = id === 'drift' ? 8 : 16, N = Math.round(bars * 4 * beat * RATE), ch = [new Float32Array(N), new Float32Array(N)];
  let seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 1073741823.5 - 1;
  const put = (b, sec, vol, pan, f) => { // f(t) is the note's own wave
    const i0 = Math.round(b * beat * RATE), n = Math.round(sec * RATE), l = vol * Math.cos((pan + 1) * Math.PI / 4), r = vol * Math.sin((pan + 1) * Math.PI / 4), fade = .02 * RATE;
    for (let i = 0; i < n; i++) { const v = f(i / RATE) * Math.min(1, i / 150, (n - i) / fade), j = (i0 + i) % N; ch[0][j] += v * l; ch[1][j] += v * r; } };
  const mallet = (b, m, vol, pan = 0) => { const f = hz(m); put(b, 1.5, vol, pan, t => Math.sin(TAU * f * t) * Math.exp(-3.4 * t) + .32 * Math.sin(TAU * 2 * f * t) * Math.exp(-6 * t) + .16 * Math.sin(TAU * 4 * f * t) * Math.exp(-13 * t)); };
  const bell = (b, m, vol, pan = 0) => { const f = hz(m); put(b, 3.2, vol, pan, t => Math.sin(TAU * f * t + 1.1 * Math.exp(-3 * t) * Math.sin(TAU * 3 * f * t)) * Math.exp(-1.5 * t)); };
  const strum = (b, ms, vol) => ms.forEach((m, k) => { const f = hz(m); put(b + k * .035, .9, vol, (k - 1.5) * .22, t => { let v = 0; for (let h = 1; h < 7; h++) v += Math.sin(TAU * f * h * t) * Math.exp(-(3 + h * 1.6) * t) / h ** 1.25; return v; }); });
  const pad = (b, ms, beats, vol) => ms.forEach((m, k) => { const f = hz(m), sec = beats * beat + .9; for (const d of [-1, 1]) put(b, sec, vol, d * .55, t => { const e = Math.min(1, t / .8) * Math.min(1, (sec - t) / .9); let v = 0; for (let h = 1; h < 5; h++) v += Math.sin(TAU * f * h * (1 + d * .0014) * t + k + h) / h ** 1.8; return v * e * (1 + .12 * Math.sin(TAU * .23 * t + k)); }); });
  const bass = (b, m, beats, vol) => { const f = hz(m), sec = beats * beat; put(b, sec, vol, 0, t => (Math.sin(TAU * f * t) + .28 * Math.sin(TAU * 2 * f * t) + .08 * Math.sin(TAU * 3 * f * t)) * Math.exp(-1.3 * t)); };
  const kick = (b, vol) => put(b, .32, vol, 0, t => Math.sin(TAU * (46 * t + 5.2 * (1 - Math.exp(-28 * t)) / 1)) * Math.exp(-11 * t));
  const shake = (b, vol, pan = .3) => { let a = 0; put(b, .09, vol, pan, t => { const n = rnd(), v = n - a; a = n; return v * Math.exp(-55 * t); }); };
  const clap = (b, vol) => { let a = 0; put(b, .2, vol, -.1, t => { a += .45 * (rnd() - a); return a * (Math.exp(-22 * t) + (t < .02 ? Math.exp(-150 * (t % .01)) : 0)); }); };

  if (id === 'sunrise') {
    const chords = [[60, 64, 67, 72], [55, 62, 67, 71], [57, 64, 69, 72], [53, 60, 65, 69]], tune = [[0, 76], [1.5, 79], [2.5, 76], [4, 74], [5.5, 71], [6.5, 74], [8, 72], [9.5, 76], [10.5, 72], [12, 69], [13.5, 72], [14.5, 74]];
    for (let r = 0; r < 4; r++) { chords.forEach((c, i) => { const b = (r * 4 + i) * 4; pad(b, c.slice(0, 3), 4, .035); [0, 1, 2, 3, 2, 1, 2, 3].forEach((k, j) => mallet(b + j / 2, c[k] + 12, j % 2 ? .1 : .14, j % 2 ? .35 : -.35)); for (const [x, l] of [[0, 1.5], [1.5, 1], [2.5, 1.4]]) bass(b + x, c[0] - (c[0] > 57 ? 24 : 12), l, .26); if (r) for (let j = 0; j < 8; j++) shake(b + j / 2, j % 2 ? .11 : .05); if (r > 1) { kick(b, .5); kick(b + 2, .42); } }); if (r % 2) for (const [x, m] of tune) mallet(r * 16 + x, m + 12, .13, .1); }
  } else if (id === 'drift') {
    const chords = [[50, 57, 61, 66], [47, 54, 62, 66], [43, 54, 59, 62], [45, 52, 59, 64]], bells = [[0, 81], [2.5, 78], [5, 76], [7, 73], [8, 74], [10.5, 78], [13, 76], [15, 71]];
    for (let r = 0; r < 2; r++) { chords.forEach((c, i) => { const b = (r * 4 + i) * 4; pad(b, c.slice(1), 4, .085); bass(b, c[0] - 12, 4, .26); [0, 1, 2, 3].forEach(k => mallet(b + k + .5, c[1 + k % 3] + 12, .05, k % 2 ? .5 : -.5)); }); for (const [x, m] of bells) bell(r * 16 + x + (r ? .5 : 0), m, .085, x % 2 ? .4 : -.3); }
  } else {
    const chords = [[55, 59, 62, 67], [54, 57, 62, 66], [52, 55, 59, 64], [52, 55, 60, 64]], roots = [43, 38, 40, 36], tune = [[0, 74], [.5, 74], [1.5, 71], [2.5, 74], [4, 76], [5.5, 74], [6.5, 69], [8, 71], [8.5, 71], [9.5, 67], [10.5, 71], [12, 72], [13.5, 71], [14.5, 69]];
    for (let r = 0; r < 4; r++) { chords.forEach((c, i) => { const b = (r * 4 + i) * 4; for (const [x, v] of [[0, .12], [1, .07], [1.5, .09], [2.5, .1], [3, .07], [3.5, .09]]) strum(b + x, c.map(m => m + 12), v); for (const x of [0, 1, 2, 3]) bass(b + x, roots[i], .9, x % 2 ? .2 : .28); kick(b, .55); kick(b + 2, .5); kick(b + 2.5, .3); clap(b + 1, .28); clap(b + 3, .28); for (let j = 0; j < 8; j++) shake(b + j / 2, j % 2 ? .12 : .06); }); if (r % 2) for (const [x, m] of tune) mallet(r * 16 + x, m + 12, .15, .15); }
  }
  // a little room: two echoes, crossing sides, wrapped like everything else
  const d1 = Math.round(beat * .75 * RATE), d2 = Math.round(beat * 1.5 * RATE), dry = ch.map(x => x.slice()); for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) ch[c][i] += dry[1 - c][(i - d1 + N) % N] * .2 + dry[c][(i - d2 + N) % N] * .1;
  let top = 0; for (const x of ch) for (const v of x) if (Math.abs(v) > top) top = Math.abs(v); for (const x of ch) for (let i = 0; i < N; i++) x[i] *= .8 / top;
  return { rate: RATE, seconds: N / RATE, channels: ch };
}
const made = {};
export function tune(id) { return made[id] ??= (() => { const m = compose(id), b = new AudioBuffer({ length: m.channels[0].length, numberOfChannels: 2, sampleRate: m.rate }); m.channels.forEach((x, c) => b.copyToChannel(x, c)); return b; })(); }
