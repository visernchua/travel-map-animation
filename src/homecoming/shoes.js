/* Shoes seen from above, toes pointing up. One shoe is about 0.9 wide and 2.5 long, centred on 0, 0. */
import { shade, tint } from './looks.js';
const P = d => new Path2D(d), oval = (c, x, y, a, b, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); }, line = (c, w, s, ...p) => { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
const SOLE = 'M.05-1.23C.36-1.24.47-.93.45-.56.43-.2.31 0 .32.36.34.62.35.84.29 1.01.21 1.25-.21 1.25-.29 1.01-.36.84-.35.6-.31.36-.27 0-.41-.2-.44-.52-.47-.92-.28-1.22.05-1.23Z', POINT = 'M.03-1.32C.16-1.14.4-.8.4-.46.38-.06.25.28.26.6.29 1 .19 1.2 0 1.2-.19 1.2-.28 1-.26.6-.24.28-.38-.06-.39-.44-.38-.8-.13-1.14.03-1.32Z', WIDE = 'M.04-1.2C.42-1.22.54-.9.51-.5.48-.15.39.05.4.4.42.7.42.9.35 1.05.25 1.26-.25 1.26-.35 1.05-.42.9-.42.7-.4.4-.38.05-.48-.15-.51-.48-.54-.9-.34-1.2.04-1.2Z';
let made = null; const paths = () => made ??= { sole: P(SOLE), point: P(POINT), wide: P(WIDE), opening: P('M0-.4C.2-.4.27-.1.22.25.19.6.24 1.03 0 1.05-.24 1.03-.19.6-.22.25-.27-.1-.2-.4 0-.4Z'), apron: P('M-.27.02C-.36-.5-.3-.98.04-1 .36-.98.38-.5.28.02') };
const fill = (c, p, f, x = 1, y = 1) => { c.save(); c.scale(x, y); c.fillStyle = f; c.fill(p); c.restore(); }, inside = (c, p, f) => { c.save(); c.clip(p); f(); c.restore(); };
/** Each draws one left shoe in colour k. */
export const SHOES = {
  trainers: { name: 'Trainers', path: 'sole', draw(c, q, k) {
    fill(c, q.sole, '#ffffff', 1.1, 1.05); fill(c, q.sole, k); inside(c, q.sole, () => { oval(c, .02, -1.16, .5, .3, '#ffffff'); line(c, .07, '#ffffff', [-.5, -.1], [-.24, .22]); line(c, .07, '#ffffff', [.5, -.1], [.24, .22]); line(c, .07, '#ffffff', [-.5, .1], [-.28, .38]); line(c, .07, '#ffffff', [.5, .1], [.28, .38]); });
    c.fillStyle = tint(k, .45); c.beginPath(); c.roundRect(-.17, -.76, .36, .95, .14); c.fill(); for (let i = 0; i < 4; i++) line(c, .075, '#ffffff', [-.23, -.62 + i * .2], [.25, -.58 + i * .2]); oval(c, 0, .6, .25, .47, shade(k, .38)); oval(c, 0, .68, .17, .34, shade(k, .62)); } },
  slippers: { name: 'Slippers', path: 'sole', draw(c, q, k) {
    fill(c, q.sole, shade(k, .55), 1.03, 1.02); fill(c, q.sole, '#f2dcb4', .86, .92); c.strokeStyle = k; c.lineWidth = .15; c.lineCap = 'round'; c.beginPath(); c.moveTo(-.38, .1); c.quadraticCurveTo(-.16, -.36, .07, -.7); c.quadraticCurveTo(.26, -.32, .39, .08); c.stroke(); oval(c, .07, -.7, .085, .085, shade(k, .7)); } },
  heels: { name: 'Heels', path: 'point', draw(c, q, k) {
    fill(c, q.point, k); fill(c, q.opening, shade(k, .45)); fill(c, q.opening, '#f1d3bd', .8, .93); inside(c, q.point, () => oval(c, -.2, -.8, .08, .26, tint(k, .4))); oval(c, -.09, -.46, .13, .075, tint(k, .55)); oval(c, .1, -.46, .13, .075, tint(k, .55)); oval(c, 0, -.46, .055, .055, shade(k, .7)); } },
  loafers: { name: 'Loafers', path: 'sole', draw(c, q, k) {
    const d = shade(k, .6); fill(c, q.sole, shade(k, .3), 1.05, 1.03); fill(c, q.sole, d); c.strokeStyle = tint(d, .3); c.lineWidth = .055; c.stroke(q.apron); oval(c, 0, .52, .26, .52, shade(k, .2)); oval(c, 0, .62, .18, .38, '#c99b6b'); c.fillStyle = tint(d, .16); c.beginPath(); c.roundRect(-.37, -.22, .75, .23, .05); c.fill(); c.fillStyle = shade(k, .24); c.beginPath(); c.roundRect(-.13, -.145, .27, .075, .03); c.fill(); } },
  boots: { name: 'Boots', path: 'wide', draw(c, q, k) {
    fill(c, q.wide, '#4a3528', 1.05, 1.03); fill(c, q.wide, shade(k, .82), .97, .98); inside(c, q.wide, () => { c.strokeStyle = shade(k, .55); c.lineWidth = .06; c.beginPath(); c.arc(.02, -.45, .5, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }); for (let i = 0; i < 3; i++) line(c, .08, '#ffe7b8', [-.2, -.42 + i * .19], [.22, -.38 + i * .19]); oval(c, 0, .55, .41, .55, shade(k, .6)); oval(c, 0, .56, .3, .43, '#2a1c16'); } },
  clogs: { name: 'Clogs', path: 'wide', draw(c, q, k) {
    fill(c, q.wide, shade(k, .7), 1.03, 1.02); fill(c, q.wide, tint(k, .12)); c.fillStyle = shade(k, .78); c.beginPath(); c.moveTo(-.34, .02); c.quadraticCurveTo(0, -.18, .34, .02); c.lineTo(.31, .92); c.quadraticCurveTo(0, 1.2, -.31, .92); c.closePath(); c.fill(); for (const [x, y] of [[-.2, -.92], [.06, -.98], [.28, -.86], [-.27, -.66], [-.02, -.72], [.24, -.62], [-.2, -.42], [.06, -.46], [.29, -.36]]) oval(c, x, y, .055, .06, shade(k, .42)); c.strokeStyle = k; c.lineWidth = .15; c.beginPath(); c.moveTo(-.38, .4); c.quadraticCurveTo(-.4, .98, 0, 1.02); c.quadraticCurveTo(.4, .98, .38, .4); c.stroke(); } },
  small: { name: 'Children’s', path: 'wide', draw(c, q, k) {
    fill(c, q.wide, '#ffffff', 1.08, 1.05); fill(c, q.wide, k); inside(c, q.wide, () => oval(c, .02, -1.12, .55, .34, '#ffffff')); for (const y of [-.52, -.2]) { c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(-.44, y, .84, .2, .09); c.fill(); } oval(c, 0, .55, .3, .46, shade(k, .38)); oval(c, 0, .64, .2, .33, shade(k, .62)); c.fillStyle = k; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? .07 : .16; c.lineTo(.02 + Math.cos(a) * r, -1 + Math.sin(a) * r); } c.fill(); } },
};
/** A pair at x, y. len: length in px. lean: [left, right] turns in radians. k: [left, right] 0-1, how far each has landed. ghost 0-1: a chalk outline for someone still on the way. */
export function pair(c, kind, color, x, y, len, { lean = [0, 0], k = [1, 1], ghost = 0, sun = [.08, .1] } = {}) {
  const S = SHOES[kind] || SHOES.trainers, q = paths(), z = len / 2.5; for (const side of [-1, 1]) {
    const i = side < 0 ? 0 : 1, on = k[i]; c.save(); c.translate(x + side * z * .56, y); c.rotate(lean[i]); c.scale(z * (side < 0 ? 1 : -1), z);
    if (ghost > 0 && on < 1) { const a = c.globalAlpha; c.globalAlpha = a * ghost * (1 - on); c.fillStyle = 'rgba(255,255,255,.34)'; c.fill(q[S.path]); c.setLineDash([.17, .13]); c.lineWidth = .065; c.strokeStyle = '#ffffff'; c.stroke(q[S.path]); c.setLineDash([]); c.globalAlpha = a; }
    if (on > 0) { const up = 1 - on, big = 1 + .55 * up, a = c.globalAlpha; c.globalAlpha = a * Math.min(1, on * 2.4); c.save(); c.translate((sun[0] + up * .5) * (side < 0 ? 1 : -1), sun[1] + up * .7); c.globalAlpha *= .3 * (1 - up * .6); c.fillStyle = '#1a0d08'; c.fill(q[S.path]); c.restore(); c.translate(0, -up * .5); c.scale(big, big); c.lineCap = 'round'; c.lineJoin = 'round'; S.draw(c, q, color); c.globalAlpha = a; }
    c.restore();
  }
}
