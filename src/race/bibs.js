/* The things drawn on the race picture: bibs pinned to the map, the pins, and the running track along the foot. Sizes are in u: the frame's shorter side / 1080. */
import { FACE, flag, font, unit, wrap } from '../draw.js';
import { clamp } from '../globe.js';
export const LOOK = { sky: ['#a93018', '#dc5f3c'], ink: '#fff7ec', road: '#1546b8', trail: '#0b7f43', track: '#7f2411', line: '#fff7ec', trailDot: '#ffd23c', paper: '#ffffff', type: '#17181c' };
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** What to call a race of this kind and length. */
export const sort = r => r.kind === 'trail' ? r.km > 42.3 ? 'Ultra trail' : 'Trail run' : r.km > 42.3 ? 'Ultra' : r.km >= 42 ? 'Marathon' : r.km >= 21 && r.km < 21.2 ? 'Half marathon' : 'Road run';
export const long = km => km ? String(km % 1 ? km.toFixed(1) : km) : '';

/** The size of a bib. r: { name, kind, km, when: '9 May', town, time, pace: '6:26 /km' or '', bib: the runner's number or '', iso: for a flag, or none }. With a number, the bib shows it large and the distance moves up beside the kind of race. */
export function bibSize(c, r, u) { font(c, 40 * u, 700); const lines = wrap(c, r.name, 372 * u).slice(0, 2); return { w: 420 * u, h: (212 + lines.length * 43 + (r.time ? 52 : 0) + (r.time && r.pace ? 40 : 0)) * u, lines }; }
/** A race bib with its corner at x, y. k 0-1 pops it in, lean tilts it. */
export function bib(c, r, x, y, u, k = 1, lean = 0) {
  if (k <= .01) return; const z = bibSize(c, r, u), strip = r.kind === 'trail' ? LOOK.trail : LOOK.road, T = LOOK.type; c.save(); c.globalAlpha = Math.min(1, k * 1.6); c.translate(x + z.w / 2, y + z.h); c.rotate(lean); c.scale(Math.min(1.06, .55 + .45 * k), Math.min(1.06, .55 + .45 * k)); c.translate(-z.w / 2, -z.h);
  c.fillStyle = 'rgba(40,8,2,.28)'; c.beginPath(); c.roundRect(7 * u, 11 * u, z.w, z.h, 12 * u); c.fill(); c.fillStyle = LOOK.paper; c.beginPath(); c.roundRect(0, 0, z.w, z.h, 12 * u); c.fill(); c.fillStyle = strip; c.beginPath(); c.roundRect(0, 0, z.w, 54 * u, [12 * u, 12 * u, 0, 0]); c.fill();
  c.textBaseline = 'alphabetic'; c.textAlign = 'center'; c.fillStyle = '#fff'; font(c, 34 * u, 700); c.fillText(r.bib && r.km ? `${sort(r)}, ${long(r.km)} km` : sort(r), z.w / 2, 39 * u, 345 * u);
  c.fillStyle = strip; for (const [a, b] of [[20, 27], [400, 27]]) { c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(a * u, b * u, 8 * u, 0, 7); c.fill(); } for (const a of [20, 400]) { c.fillStyle = 'rgba(23,24,28,.16)'; c.beginPath(); c.arc(a * u, z.h - 22 * u, 8 * u, 0, 7); c.fill(); }
  const n = r.bib || long(r.km); c.fillStyle = T; if (r.bib) { let px = 124 * u; do font(c, px, 800); while (c.measureText(n).width > 380 * u && (px *= .95) > 30 * u); c.fillText(n, z.w / 2, 151 * u); } else if (n) { font(c, 118 * u, 800); const a = c.measureText(n).width; font(c, 46 * u, 700); const b = c.measureText('km').width, s = (z.w - a - b - 10 * u) / 2; c.textAlign = 'left'; font(c, 118 * u, 800); c.fillText(n, s, 150 * u); font(c, 46 * u, 700); c.fillText('km', s + a + 10 * u, 150 * u); }
  c.textAlign = 'center'; font(c, 40 * u, 700); z.lines.forEach((l, i) => c.fillText(l, z.w / 2, (n ? 194 : 130) * u + i * 43 * u, 390 * u)); let q = (n ? 194 : 130) * u + z.lines.length * 43 * u - 6 * u; font(c, 31 * u, 600); c.fillStyle = 'rgba(23,24,28,.78)'; const said = [r.when, r.town].filter(Boolean).join(', '), fw = r.iso ? 40 * u : 0, tw = Math.min(c.measureText(said).width, 350 * u - fw); if (fw) { const was = c.globalAlpha; flag(c, r.iso, z.w / 2 - (tw + fw) / 2, q - 24 * u, 25 * u); c.globalAlpha = was; font(c, 31 * u, 600); c.fillStyle = 'rgba(23,24,28,.78)'; } c.fillText(said, z.w / 2 + fw / 2, q, 350 * u - fw); if (r.time) { font(c, 46 * u, 800); c.fillStyle = strip; c.fillText(r.time, z.w / 2, q + 52 * u); if (r.pace) { font(c, 33 * u, 700); c.fillStyle = 'rgba(23,24,28,.78)'; c.fillText(r.pace, z.w / 2, q + 90 * u); } } c.restore();
}
/** A pin on the map at x, y. */
export function pin(c, r, x, y, u, k, big) { if (k <= .01) return; const h = (big ? 40 : 28) * u * k, q = (big ? 13 : 9) * u * Math.min(1.15, k), trail = r.kind === 'trail'; c.lineCap = 'round'; c.strokeStyle = 'rgba(30,14,10,.8)'; c.lineWidth = 3.5 * u; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke(); c.fillStyle = trail ? LOOK.trail : LOOK.road; c.beginPath(); c.arc(x, y - h, q + 3.5 * u, 0, 7); c.fill(); c.fillStyle = trail ? LOOK.trailDot : '#fff'; c.beginPath(); c.arc(x, y - h, q * .72, 0, 7); c.fill(); }

/** A finisher's medal hanging from x, y. k 0-1 drops it in. */
export function medal(c, kind, x, y, u, k = 1) {
  if (k <= .01) return; const q = Math.min(1.1, k); c.save(); c.translate(x, y); c.globalAlpha *= Math.min(1, k * 1.6); c.scale(q, q); c.fillStyle = kind === 'trail' ? LOOK.trail : LOOK.road; c.beginPath(); c.moveTo(-17 * u, 0); c.lineTo(-3 * u, 0); c.lineTo(9 * u, 32 * u); c.lineTo(-3 * u, 34 * u); c.closePath(); c.fill(); c.beginPath(); c.moveTo(17 * u, 0); c.lineTo(3 * u, 0); c.lineTo(-9 * u, 32 * u); c.lineTo(3 * u, 34 * u); c.closePath(); c.fill();
  c.fillStyle = '#d99a16'; c.beginPath(); c.arc(0, 48 * u, 21 * u, 0, 7); c.fill(); c.fillStyle = '#ffd552'; c.beginPath(); c.arc(0, 47 * u, 17 * u, 0, 7); c.fill(); c.fillStyle = '#d99a16'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = (i % 2 ? 4.4 : 10) * u; c.lineTo(Math.cos(a) * r, 47 * u + Math.sin(a) * r); } c.fill(); c.restore();
}
const bit = i => n => { const v = Math.sin(i * 91.7 + n * 47.3) * 43758.5453; return v - Math.floor(v); };
/** Paper thrown up at the finish line, t seconds after the runner crosses it. */
export function confetti(c, t, k = 1) {
  if (t <= 0 || t > 3.2) return; const W = c.canvas.width, H = c.canvas.height, u = unit(c), x0 = W - 44 * u, y0 = H - 150 * u, colours = ['#fff7ec', LOOK.trailDot, '#8fb0ff', '#7fe0a8', '#ff9c86']; for (let i = 0; i < 110; i++) { const r = bit(i), a = -Math.PI / 2 - .15 - r(1) * 1.05, v = (620 + r(2) * 900) * u, x = x0 + Math.cos(a) * v * (1 - Math.exp(-1.5 * t)) / 1.5, y = y0 + Math.sin(a) * v * (1 - Math.exp(-1.5 * t)) / 1.5 + 230 * u * t * t * (.7 + r(3) * .6); c.save(); c.globalAlpha = k * clamp((3.2 - t) / .8, 0, 1); c.translate(x, y); c.rotate(r(4) * 6 + t * (r(5) * 8 - 4)); c.fillStyle = colours[i % 5]; c.fillRect(-9 * u, -5 * u * Math.abs(Math.cos(t * (3 + r(6) * 5))), 18 * u, 10 * u * Math.abs(Math.cos(t * (3 + r(6) * 5)))); c.restore(); } c.globalAlpha = 1;
}

/* ---------- the year along the foot ---------- */
export const trackHeight = (W, H) => (H > W * 1.2 ? 232 : 206) * Math.min(W, H) / 1080;
function runner(c, x, y, z, phase, go, color) { // y: where the feet land
  const limb = (a, b, l, m) => { const [px, py] = a, p = [px + Math.sin(b) * l, py + Math.cos(b) * l], q = [p[0] + Math.sin(m) * l, p[1] + Math.cos(m) * l]; c.beginPath(); c.moveTo(px, py); c.lineTo(...p); c.lineTo(...q); c.stroke(); }, s = Math.sin(phase), k = Math.cos(phase), hip = [x, y - z * .5 - Math.abs(k) * z * .05 * go], neck = [hip[0] + z * .1, hip[1] - z * .3]; c.strokeStyle = c.fillStyle = color; c.lineCap = c.lineJoin = 'round';
  c.lineWidth = z * .1; limb(hip, s * .95 * go, z * .25, s * .95 * go - (.35 + .85 * Math.max(0, -k)) * go); limb(hip, -s * .95 * go, z * .25, -s * .95 * go - (.35 + .85 * Math.max(0, k)) * go); c.lineWidth = z * .13; c.beginPath(); c.moveTo(...hip); c.lineTo(...neck); c.stroke(); c.lineWidth = z * .075; limb(neck, -s * .9 * go, z * .15, -s * .9 * go + 1.4); limb(neck, s * .9 * go, z * .15, s * .9 * go + 1.4); c.beginPath(); c.arc(neck[0] + z * .06, neck[1] - z * .13, z * .1, 0, 7); c.fill();
}
/** at: how far through the year, 0-1. races: [{ x: 0-1, kind }]. phase: the runner's stride, go: 0-1. k slides the track in. */
export function track(c, at, races, phase, go, k) {
  if (k <= 0) return; const W = c.canvas.width, H = c.canvas.height, u = unit(c), all = trackHeight(W, H), y0 = H + (1 - k) * all, top = y0 - 146 * u, X = v => 44 * u + v * (W - 88 * u); c.fillStyle = LOOK.track; c.fillRect(0, top, W, 150 * u); c.fillStyle = LOOK.line; for (const y of [0, 46, 92]) { c.globalAlpha = .9; c.fillRect(0, top + y * u, W, 4 * u); } c.globalAlpha = 1;
  c.fillRect(X(0) - 4 * u, top, 6 * u, 92 * u); for (let i = 0; i < 2; i++) for (let j = 0; j < 6; j++) { c.fillStyle = i + j & 1 ? '#17181c' : LOOK.line; c.fillRect(X(1) + i * 15 * u - 8 * u, top + 4 * u + j * 14.7 * u, 15 * u, 14.7 * u); }
  for (const r of races) { const on = r.x <= at + 1e-6, trail = r.kind === 'trail'; c.globalAlpha = on ? 1 : .42; c.fillStyle = trail ? LOOK.trailDot : '#fff'; c.beginPath(); c.arc(X(r.x), top + (trail ? 71 : 25) * u, (on ? 8 : 6) * u, 0, 7); c.fill(); } c.globalAlpha = 1;
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; font(c, 34 * u, 700); const short = W / 12 < 128 * u, now = Math.min(11, Math.floor(at * 12)); MONTHS.forEach((m, i) => { c.globalAlpha = i <= now ? 1 : .6; c.fillStyle = LOOK.line; c.fillText(short ? m.slice(0, 1) : m.slice(0, 3), X((i + .5) / 12), top + 132 * u); }); c.globalAlpha = 1; runner(c, X(clamp(at, 0, 1)), top + 6 * u, 104 * u, phase, go, LOOK.line);
}
/** A finish time in seconds, or 0 if it can't be read. "4:32" is hours and minutes for a long race, minutes and seconds for a short one. */
export const seconds = (s, km) => { const p = s.trim().split(/[:.]/).map(Number); if (!s.trim() || p.length < 2 || p.length > 3 || p.some(v => !Number.isInteger(v) || v < 0) || p.slice(1).some(v => v > 59)) return 0; return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : km >= 15 ? p[0] * 3600 + p[1] * 60 : p[0] * 60 + p[1]; };
/** 16330 → "4:32:10" */
export const clock = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), q = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${q}` : `${m}:${q}`; };
/** Pace from a time and a distance: "6:27 /km". A marathon is 42.195 km and a half 21.0975, however they are written. */
export const paceOf = (sec, km) => { if (!(sec > 0 && km > 0)) return ''; const d = km === 42.2 ? 42.195 : km === 21.1 ? 21.0975 : km, p = Math.round(sec / d); return p > 3599 ? '' : `${Math.floor(p / 60)}:${String(p % 60).padStart(2, '0')} /km`; };
