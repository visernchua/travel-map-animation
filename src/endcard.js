/* The end card: a short "made with" picture after the film, in the film's own colours. People can switch it off. */
import { FACE } from './draw.js';
import { clamp, ramp } from './globe.js';
/** Seconds the end card adds. */
export const CARD = 2.4;
const NAME = 'VS Travel Animation', HOME = 'travel-map-animation.vs-ai-tech.com';
/** The address on the card: this site's own, or the public one while working on a computer. */
export const address = (host = location.hostname) => /^(localhost|127\.|\[?::1|.*\.localhost$|0\.0\.0\.0)/.test(host) || !host ? HOME : host.replace(/^www\./, '');

const land = 'M14 32q6-12 15-14l5 7-7 6 3 9-8 9q-8-7-8-17zM40 20l9 5 4 13-6 13-9-2-5-10z', route = 'M16 38Q30 8 50 30', LONG = 50; // the app's icon, 64 × 64, and the length of its red line
let shapes = null;
const text = (c, s, x, y, px, weight, room) => { do c.font = `${weight} ${px}px ${FACE}`; while (c.measureText(s).width > room && (px *= .96) > 8); c.fillText(s, x, y); };

/** A small credit for the map data: on the end card (x: seconds into it), or without one up the right edge for the film's last seconds (left: seconds still to go). */
export function drawCredit(c, words, { x, left, card, bg, ink }) {
  const W = c.canvas.width, H = c.canvas.height, u = Math.min(W, H) / 1080, k = card ? ramp(x, .8, 1.2) : ramp(-left, -3.2, -2.8); if (k <= 0) return;
  c.save(); c.globalAlpha = k; c.font = `500 ${28 * u}px ${FACE}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink;
  if (card) c.fillText(words, W / 2, H - 56 * u, W - 60 * u); else { const w = c.measureText(words).width + 30 * u; c.translate(W - 21 * u, H * .44); c.rotate(-Math.PI / 2); c.fillStyle = bg; c.beginPath(); c.roundRect(-w / 2, -21 * u, w, 42 * u, 8 * u); c.fill(); c.fillStyle = ink; c.fillText(words, 0, 0); } c.restore();
}
/** Draw second x of the card over the film's last frame. colours: { bg, ink }. */
export function drawEndCard(c, x, { bg, ink }) {
  const W = c.canvas.width, H = c.canvas.height, u = Math.min(W, H) / 1080, cx = W / 2, cy = H / 2, open = ramp(x, 0, .6), room = W - 120 * u; shapes ??= { land: new Path2D(land), route: new Path2D(route) };
  const rise = (from, len = .45) => { const k = ramp(x, from, from + len); c.globalAlpha = k; return (1 - k) * 34 * u; };
  c.save(); c.globalAlpha = 1; c.fillStyle = bg; c.beginPath(); c.arc(cx, cy, Math.hypot(W, H) / 2 * open + 1, 0, 7); c.fill();
  const pop = clamp((x - .3) / .5, 0, 1), size = pop <= 0 ? 0 : 1 + 2.2 * (pop - 1) ** 3 + 1.2 * (pop - 1) ** 2, z = 330 * u / 64 * size;
  if (z > 0) { // the globe pops in, then its line is drawn
    c.save(); c.translate(cx, cy - 170 * u); c.scale(z, z); c.translate(-32, -36); c.fillStyle = '#0f7079'; c.beginPath(); c.arc(32, 38, 22, 0, 7); c.fill(); c.fillStyle = '#fbf4e2'; c.fill(shapes.land);
    c.strokeStyle = '#d3291b'; c.lineWidth = 4; c.lineCap = 'round'; const k = ramp(x, .6, 1.2); if (k > 0) { c.setLineDash([LONG * k, LONG * 2]); c.stroke(shapes.route); } c.restore();
  }
  c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  let y = rise(.55); text(c, 'Made with', cx, cy + 62 * u + y, 48 * u, 500, room);
  y = rise(.65); text(c, NAME, cx, cy + 176 * u + y, 126 * u, 700, room);
  y = rise(.8); text(c, address(), cx, cy + 256 * u + y, 50 * u, 500, room); c.restore();
}
