/* Colours. Two inks on a paper globe: one per traveller. Where they overlap they print a third colour, and that third colour is the meeting. */
import { clamp } from '../globe.js';

const base = { grid: '#c4d8da', land: ['#fffdf8', '#fbf6ec', '#f7f1e4', '#fdf9f0', '#f5eedf'], side: '#b9aea0', border: '#cfc4b2', halo: '#ffffff', plane: '#ffffff', hot: '#ffffff' };
/** Four pairs that work well. a, b: the travellers. mix: the colour of the meeting. The rest is the globe and the lettering. */
export const PAIRS = {
  candy: { name: 'Pink and yellow', a: '#f7639b', b: '#ffc629', mix: '#e4321b', sea: '#b9dfe2', ink: '#40102b', paper: '#fffaf0' },
  lemon: { name: 'Blue and lemon', a: '#45aee6', b: '#ffd83a', mix: '#1b8a4c', sea: '#cfe6df', ink: '#0d2f3d', paper: '#fffdf2' },
  formal: { name: 'Green and wine', a: '#17694f', b: '#a3244a', mix: '#eba61c', sea: '#d5ddd0', ink: '#1c2b24', paper: '#fffaf0' },
  bay: { name: 'Aqua and coral', a: '#2dbfc4', b: '#ff8069', mix: '#2348b5', sea: '#dcebe6', ink: '#13244f', paper: '#fffbf4' },
};
export const lookOf = p => ({ ...base, stage: p.paper, stageInk: p.ink, bg: p.a, glow: p.a, route: p.mix, dash: p.ink, ...p, name: p.name });

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), hex = v => '#' + v.map(x => Math.round(clamp(x, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
const lin = x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4, gam = x => x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055;
const lab = h => { const [r, g, b] = rgb(h).map(lin), l = Math.cbrt(.4122 * r + .5363 * g + .0815 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .6300 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
const unlab = ([L, a, b]) => { const l = (L + .3963 * a + .2158 * b) ** 3, m = (L - .1056 * a - .0639 * b) ** 3, s = (L - .0894 * a - 1.2915 * b) ** 3; return hex([4.0767 * l - 3.3077 * m + .2310 * s, -1.2684 * l + 2.6098 * m - .3413 * s, -.0042 * l - .7034 * m + 1.7076 * s].map(x => gam(clamp(x, 0, 1)))); };
export const light = h => { const [r, g, b] = rgb(h).map(lin); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
/** How different two colours look, 0 to about 1. Under .12 people mix them up. */
export const apart = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
/** The lettering colour that reads best on a field. */
export const inkOn = (field, ink, paper) => contrast(field, paper) >= 3.4 || contrast(field, paper) > contrast(field, ink) ? paper : ink;
/** Print one colour over the other. Two dark inks would print nearly black and two opposites print mud, so those turn to a clear warm colour instead. */
export function overprint(a, b) {
  const p = rgb(a), q = rgb(b), m = lab(hex(p.map((x, i) => x * q[i]))), c = Math.hypot(m[1], m[2]);
  const pick = m[0] > .42 && c > .085 ? unlab([clamp(m[0], .52, .72), ...[m[1], m[2]].map(x => x * clamp(.17 / c, 1, 1.5))]) : ['#eba61c', '#e4321b', '#2348b5'].sort((x, y) => Math.min(apart(y, a), apart(y, b)) - Math.min(apart(x, a), apart(x, b)))[0];
  return Math.min(apart(pick, a), apart(pick, b)) < .1 ? ['#e4321b', '#2348b5', '#1b8a4c'].sort((x, y) => Math.min(apart(y, a), apart(y, b)) - Math.min(apart(x, a), apart(x, b)))[0] : pick;
}
/** A darker shade of the same colour, for outlines. */
export const shade = (h, k = .62) => { const [L, a, b] = lab(h); return unlab([L * k, a * .9, b * .9]); };
export const validHex = h => typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h);
