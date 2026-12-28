/* Travel sounds made from noise and a few tones, in time with the film. Each way to travel has its own. */
export const RATE = 48000;
const STEP = 100; // control points a second
const lerp = (keys, t) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; return b === a ? y : x + (y - x) * (t - a) / (b - a); } return keys.at(-1)[1]; };

/** How hard one kind of vehicle is working, 0 to 1, over the film. */
export function power({ T, legs }, mode) {
  const k = [[0, 0]];
  legs.forEach((l, i) => {
    if (l.mode !== mode) return; const d = l.t1 - l.t0, was = legs[i - 1], free = l.t0 - (was ? was.t1 : 0), lead = Math.min(.9, free * .7);
    if (mode === 'plane') k.push([l.t0 - lead, k.at(-1)[1]], [l.t0 - lead * .35, .16], [l.t0 + d * .12, .95], [l.t0 + d * .24, 1], [l.t0 + d * .45, .66], [l.t0 + d * .74, .6], [l.t0 + d * .93, .36], [l.t1, .2], [l.t1 + .7, .07], [l.t1 + 1.6, 0]);
    else k.push([l.t0 - Math.min(.15, lead), 0], [l.t0 + Math.min(.5, d * .25), 1], [l.t1 - Math.min(.6, d * .3), .85], [l.t1 + .12, 0]);
  });
  // a later leg may start before the last one has faded: keep the points in order
  const keys = [k[0]]; for (const q of k.slice(1)) { while (keys.length > 1 && keys.at(-1)[0] > q[0]) keys.pop(); keys.push(q); } keys.push([Math.max(T - .06, keys.at(-1)[0]), 0]);
  const n = Math.ceil(T * STEP) + 1, raw = Float32Array.from({ length: n }, (_, i) => lerp(keys, i / STEP)), out = new Float32Array(n), r = mode === 'plane' ? 14 : 5;
  for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { s += raw[j]; c++; } out[i] = s / c; }
  out[0] = out[n - 1] = 0; return out;
}
function noise(ac, sec, brown, seed) { // looped without a click: the tail is blended into the head
  const n = Math.round(sec * RATE), x = Math.round(.25 * RATE), b = ac.createBuffer(2, n, RATE); let s = seed;
  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(n + x); let low = 0; for (let i = 0; i < n + x; i++) { s = s * 16807 % 2147483647; const w = s / 1073741823.5 - 1; if (brown) { low = (low + .02 * w) / 1.02; raw[i] = low * 3.4; } else raw[i] = w * .5; }
    const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = raw[i]; for (let i = 0; i < x; i++) { const f = i / x; d[i] = raw[i] * Math.sqrt(f) + raw[n + i] * Math.sqrt(1 - f); }
  } return b;
}

export async function renderTravel(timing) {
  const { T, legs } = timing, ac = new OfflineAudioContext(2, Math.ceil(T * RATE), RATE), n = Math.ceil(T * STEP) + 1;
  const drive = (param, p, f) => param.setValueCurveAtTime(Float32Array.from(p, (v, i) => f(v, i / STEP)), 0, T);
  const loop = (buf, rate = 1) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(); return s; };
  const filter = (type, hz, q = .7) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = hz; b.Q.value = q; return b; };
  const pan = ac.createStereoPanner(); pan.connect(ac.destination);
  drive(pan.pan, new Float32Array(n), (_, t) => { const l = legs.find(q => t >= q.t0 - .3 && t <= q.t1 + .3); if (!l) return 0; const x = Math.min(1, Math.max(0, (t - l.t0) / (l.t1 - l.t0))); return Math.sin(Math.PI * x) * Math.sin(Math.PI * (x - .5)) * .45 * l.side; });
  const lane = (from, chain, p, level) => { let q = from; for (const c of chain) q = q.connect(c); const g = ac.createGain(); drive(g.gain, p, level); q.connect(g).connect(pan); };
  const tone = (type, p, f) => { const o = ac.createOscillator(); o.type = type; drive(o.frequency, p, f); o.start(); return o; };
  const horn = (t, sec, notes, hz, vol) => { const g = ac.createGain(), f = filter('lowpass', hz); f.connect(g).connect(pan); g.gain.setValueAtTime(0, Math.max(0, t)); g.gain.linearRampToValueAtTime(vol, t + .08); g.gain.setValueAtTime(vol, t + sec - .25); g.gain.linearRampToValueAtTime(0, t + sec); for (const h of notes) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = h; o.connect(f); o.start(Math.max(0, t)); o.stop(t + sec + .05); } };
  const sway = t => 1 + .07 * Math.sin(t * 2.3) + .05 * Math.sin(t * 5.1 + 1), white = noise(ac, 5, false, 11), brown = noise(ac, 7, true, 29), has = m => legs.some(l => l.mode === m), of = m => legs.filter(l => l.mode === m);

  if (has('plane')) {
    const p = power(timing, 'plane'), low = f => { const b = filter('lowpass', 400, .5); drive(b.frequency, p, f); return b; };
    lane(loop(white), [filter('highpass', 90), low(v => 260 + 2100 * v ** 1.4), low(v => 420 + 3000 * v ** 1.4)], p, (v, t) => .8 * v ** 1.25 * sway(t));
    lane(loop(white, .83), [filter('bandpass', 420, .8)], p, (v, t) => .42 * v * sway(t + 3)); lane(loop(brown), [filter('lowpass', 150)], p, v => 1.15 * v ** .8);
    for (const [mul, vol] of [[1, .02], [1.507, .011]]) lane(tone('triangle', p, (v, t) => (420 + 1500 * v) * mul * (1 + .002 * Math.sin(t * 9))), [filter('lowpass', 3200)], p, v => vol * v);
  }
  if (has('train')) {
    const p = power(timing, 'train'); lane(loop(brown), [filter('lowpass', 260)], p, v => .75 * v); lane(loop(white), [filter('bandpass', 1700, .6)], p, (v, t) => .05 * v * sway(t));
    const clack = ac.createBuffer(1, RATE * .14, RATE), d = clack.getChannelData(0); let s = 5, y = 0; for (let i = 0; i < d.length; i++) { s = s * 16807 % 2147483647; y += .35 * (s / 1073741823.5 - 1 - y); const t = i / RATE; d[i] = y * Math.exp(-t * 60) * .9 + Math.sin(2 * Math.PI * 95 * t) * Math.exp(-t * 32) * .6; }
    for (const l of of('train')) { // wheels over the rail joints, two by two, quicker as it gets going
      for (let t = l.t0 + .12; t < l.t1 - .1;) { const x = (t - l.t0) / (l.t1 - l.t0), gap = .46 + .4 * Math.max(0, 1 - x * 6) + .4 * Math.max(0, (x - .85) * 6); for (const [dt, v] of [[0, .5], [.13, .36]]) { const b = ac.createBufferSource(), g = ac.createGain(); b.buffer = clack; g.gain.value = v; b.connect(g).connect(pan); b.start(t + dt); } t += gap; }
      horn(l.t0 - .1, .55, [311, 370, 466], 1500, .035);
    }
  }
  if (has('car')) {
    const p = power(timing, 'car'); lane(tone('sawtooth', p, (v, t) => 52 + 52 * v + 2 * Math.sin(t * 3)), [filter('lowpass', 420)], p, v => .16 * v ** .8); lane(tone('triangle', p, (v, t) => 104 + 104 * v + 4 * Math.sin(t * 3)), [filter('lowpass', 700)], p, v => .07 * v);
    lane(loop(white), [filter('bandpass', 760, .5)], p, (v, t) => .3 * v ** 1.5 * sway(t)); lane(loop(brown), [filter('lowpass', 200)], p, v => .4 * v);
  }
  if (has('ship')) {
    const p = power(timing, 'ship'); lane(loop(brown), [filter('lowpass', 120)], p, (v, t) => .95 * v * (1 + .25 * Math.sin(t * 11))); lane(tone('sine', p, () => 46), [], p, (v, t) => .16 * v * (1 + .3 * Math.sin(t * 11)));
    lane(loop(white), [filter('bandpass', 850, .4)], p, (v, t) => .34 * v * (.65 + .35 * Math.sin(t * 1.7) * Math.sin(t * .6 + 1))); for (const l of of('ship')) horn(l.t0 - .15, Math.min(1.4, (l.t1 - l.t0) * .5), [110, 138.6], 420, .085);
  }
  const buf = await ac.startRendering(); let top = 0; for (let c = 0; c < 2; c++) for (const v of buf.getChannelData(c)) if (Math.abs(v) > top) top = Math.abs(v);
  if (top) for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= .85 / top; } return buf;
}
