/* Everything drawn on the map that isn't geography. A drawing is a list of layers [path, colour name, opacity] in its own small coordinates, y down, standing on y = 0. */
import { arc, curve, ink, noise, poly, rng, tube } from './pen.js';
const P2 = () => new Path2D(), PI = Math.PI, mirror = p => p.map(([x, y]) => [-x, y]);

/* ---------- land ---------- */
function hill(r) {
  const w = 23 + r() * 9, h = w * (.66 + r() * .34), px = (r() - .6) * w * .16, L = curve([[-w / 2, 0], [-w * .3, -h * .3], [px - w * .11, -h * .8], [px, -h]], 6), R = curve([[px, -h], [px + w * .1, -h * .78], [w * .2, -h * .42], [w * .34, -h * .2], [w / 2, 0]], 6), ridge = curve([[px, -h], [px + w * .05, -h * .72], [px - w * .03, -h * .46], [px + w * .09, -h * .16], [px + w * .05, 0]], 5);
  const body = poly(P2(), [...L, ...R]), shade = poly(P2(), [...R, ...ridge.slice().reverse()]), line = P2(); ink(line, L, 1, { a: .5, b: .7, seed: r() * 99 }); ink(line, R, 1.75, { a: .8, b: .3, seed: r() * 99 });
  for (let i = 1; i < 8; i++) { const p = R[Math.floor(R.length * i / 8.6)], dy = Math.min(-p[1] - .6, h * (.2 + r() * .16)); if (dy > 1.5) ink(line, [p, [p[0] - w * .035, p[1] + dy * .5], [p[0] - w * .085, p[1] + dy]], .75, { a: 1, b: 0 }); }
  if (r() > .4) ink(line, curve([[-w * .16, -h * .38], [-w * .19, -h * .22], [-w * .14, -h * .1]], 4), .6, { a: .8, b: 0 });
  return { w, h, L: [[body, 'hill', .94], [shade, 'shade', .34], [line, 'ink', .92]] };
}
function broad(r) { // a round-headed tree
  const h = 9 + r() * 3, R = 4.2 + r() * 1.3, cy = -h, n = 8, ring = []; for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, b = (i + .5) / n * PI * 2, k = R * (.92 + r() * .16); ring.push([Math.cos(a) * k * .9, cy + Math.sin(a) * k * .84]); if (i < n) ring.push([Math.cos(b) * k * 1.14, cy + Math.sin(b) * k * 1.06]); }
  ring[ring.length - 1] = ring[0]; const c = curve(ring, 3), line = P2(); ink(line, c, .75, { a: 1, b: 1 }); ink(line, [[-.2, cy + R * .9], [0, 0]], 1.1, { a: 1, b: 1 }); for (let i = 0; i < 3; i++) ink(line, arc(.2, cy, R * (.72 - i * .22), -.5, 1.3, 5), .5);
  ink(line, [[.4, 0], [5, .3]], .6, { b: 0 }); return { w: R * 2.4, h: h + R, L: [[poly(P2(), c), 'leaf', .96], [line, 'ink', .85]] };
}
function pine(r) {
  const h = 14 + r() * 5, w = 3.6 + r(), L = [[0, -h]], n = 4; for (let i = 1; i <= n; i++) { const y = -h + (h - 2) * i / n, k = w * i / n; L.push([k, y], [k * .45, y - .6]); } const R = L.slice(1).map(([x, y]) => [-x, y]).reverse(), line = P2(), body = poly(P2(), [...L, ...R]);
  ink(line, L.slice(0, -1), .8, { a: .6, b: .6 }); ink(line, [...L.slice(0, 1), ...R.slice(1).reverse()], .6, { a: .6, b: .6 }); ink(line, [[0, -3], [0, 0]], 1); for (let i = 1; i < 5; i++) ink(line, [[w * .16 * i * .7, -h + h * .2 * i - 1], [w * .1 * i, -h + h * .2 * i + 1.4]], .6); ink(line, [[.4, 0], [4.4, .3]], .55, { b: 0 });
  return { w: w * 2, h, L: [[body, 'leaf', .96], [line, 'ink', .85]] };
}
function palm(r) {
  const h = 11 + r() * 4, lean = (r() - .5) * 5, top = [lean, -h], line = P2(), leaf = P2(); ink(line, curve([[0, 0], [lean * .2, -h * .5], top], 5), 1.15, { a: 1, b: .8 });
  for (const [x, y] of [[-6, 1], [-5.4, -3], [-1.8, -5.4], [2.4, -5], [5.6, -2.4], [6, 1.4]]) { const c = curve([top, [top[0] + x * .55, top[1] + y * .75 - 1.6], [top[0] + x, top[1] + y + 1]], 4); ink(leaf, c, 2.2, { a: .5, b: 0, rough: .6 }); ink(line, c, .75, { a: 1, b: 0 }); }
  ink(line, [[.4, 0], [5, .3]], .55, { b: 0 }); return { w: 12, h: h + 4, L: [[leaf, 'leaf', .96], [line, 'ink', .85]] };
}
function dune(r) { const line = P2(), w = 13 + r() * 6; ink(line, curve([[-w / 2, 0], [-w * .16, -3.4], [w * .12, -2.6], [w / 2, 0]], 5), .8, { a: 0, b: 0 }); if (r() > .4) ink(line, curve([[-w * .02, 2.6], [w * .24, .4], [w * .66, 2.8]], 5), .6, { a: 0, b: 0 }); for (let i = 0; i < 7; i++) { const x = (r() - .4) * w, y = 1.4 + r() * 4; line.moveTo(x + .5, y); line.arc(x, y, .38 + r() * .2, 0, 7); } return { w, h: 5, L: [[line, 'ink', .62]] }; }
function wave(r) { const line = P2(); for (let i = 0; i < 2 + (r() > .5); i++) { const x = (i - 1) * 7 + r() * 5, y = -i * 3.4 + r(); ink(line, curve([[x - 5, y], [x - 2.6, y - 1.9], [x, y - .2], [x + 2.4, y - 1.7], [x + 5, y + .1]], 4), .7, { a: 0, b: 0 }); } return { w: 20, h: 8, L: [[line, 'seaInk', .6]] }; }
const many = (f, n, s) => { const r = rng(s); return Array.from({ length: n }, () => f(r)); };
export const STAMPS = { hill: many(hill, 14, 5), broad: many(broad, 7, 9), pine: many(pine, 7, 12), palm: many(palm, 7, 14), dune: many(dune, 8, 17), wave: many(wave, 6, 23) };

/* ---------- open water ---------- */
/** A sea serpent, about 190 wide, looking left. */
export function serpent() {
  const line = P2(), body = P2(), shade = P2(), fin = P2(), wet = P2(), part = (mid, w, opts = {}) => {
    const t = tube(curve(mid, 9), w); poly(body, t.all); ink(line, t.left, 1.5, { a: .6, b: .6 }); ink(line, t.right, 1, { a: .6, b: .6 }); const [o, i] = opts.flip ? [t.right, t.left] : [t.left, t.right], n = o.length;
    for (let k = 2; k < n - 1; k++) ink(line, [i[k], [i[k][0] * .68 + o[k][0] * .32, i[k][1] * .68 + o[k][1] * .32 + .6]], .7, { a: 1, b: 0 }); // belly
    if (opts.fins !== false) for (let k = 3; k < n - 3; k += 3) { const a = o[k], b = o[k + 2], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = [(i[k + 1][0]), (i[k + 1][1])], l = Math.hypot(m[0] - q[0], m[1] - q[1]) || 1, tip = [m[0] + (m[0] - q[0]) / l * 5 + 1.6, m[1] + (m[1] - q[1]) / l * 5]; poly(fin, [a, tip, b]); ink(line, [a, tip, b], .8, { a: .8, b: .8 }); } poly(shade, [...i, ...i.map((p, k) => [p[0] * .55 + o[k][0] * .45, p[1] * .55 + o[k][1] * .45]).reverse()]);
  };
  part([[-50, 2], [-54, -18], [-66, -32], [-66, -50], [-78, -58]], t => 15 - 5.5 * t, { flip: true }); part([[-36, 2], [-31, -21], [-13, -33], [5, -20], [9, 2]], t => 13 + 2 * Math.sin(PI * t)); part([[22, 2], [26, -14], [39, -23], [52, -13], [55, 2]], t => 10.5 + 1.5 * Math.sin(PI * t)); part([[67, 2], [71, -10], [79, -15], [87, -8], [89, 2]], t => 7);
  // head, with an open jaw and a crest
  const top = curve([[-71, -52], [-72, -64], [-81, -69], [-92, -66], [-104, -60], [-108, -56]], 5), head = P2(), jaw = curve([[-108, -56], [-98, -56.5], [-90, -55], [-97, -51], [-104, -47], [-98, -46.5], [-86, -48], [-76, -50]], 5); poly(head, [...top, ...jaw]); ink(line, top, 1.5, { a: .7, b: .7 }); ink(line, jaw, 1.1, { a: .7, b: .7 });
  const eye = P2(); eye.arc(-88, -61, 1.7, 0, 7); eye.arc(-103.5, -58.6, .7, 0, 7); ink(line, curve([[-92, -63.5], [-88, -65], [-84, -63]], 4), 1); ink(line, curve([[-104, -53], [-112, -52], [-116, -55]], 4), .9); ink(line, curve([[-111, -52], [-117, -50]], 3), .8);
  for (const [x, y] of [[-64, -76], [-58, -68], [-56, -59]]) { const a = [-72 + (x + 64) * .1, -62 + (y + 76) * .3]; poly(fin, [a, [x, y], [a[0] + 2.5, a[1] + 6]]); ink(line, [a, [x, y], [a[0] + 2.5, a[1] + 6]], .9, { a: .8, b: .8 }); }
  const tail = curve([[99, 2], [102, -12], [98, -23]], 6), tt = tube(tail, t => 5.5 - 3 * t); poly(body, tt.all); ink(line, tt.left, 1.1); ink(line, tt.right, .9); const fl = curve([[98, -22], [88, -29], [84, -38], [93, -34], [98, -27], [104, -36], [112, -39], [108, -29], [98, -22]], 5); poly(fin, fl); ink(line, fl, 1.1, { a: .8, b: .8 });
  for (const [x, w] of [[-50, 15], [-36, 14], [9, 14], [22, 11], [55, 12], [67, 8], [89, 8], [99, 7]]) for (let k = 0; k < 3; k++) ink(wet, arc(x, 1 + k * 1.6, w * .62 + k * 4.6, .12 * PI + k * .08, .88 * PI - k * .08, 8, 2 + k * 1.1), .9 - k * .18, { a: 0, b: 0 });
  return { w: 240, h: 88, x: -120, y: -80, L: [[body, 'beast', 1], [shade, 'shade', .3], [head, 'beast', 1], [fin, 'red', .72], [line, 'ink', .95], [eye, 'ink', 1], [wet, 'seaInk', .85]] };
}
/** A spouting whale, about 130 wide, looking left. */
export function whale() {
  const line = P2(), body = P2(), belly = P2(), wet = P2(), back = curve([[-62, 1], [-64, -14], [-54, -28], [-30, -35], [2, -30], [28, -17], [46, -9], [56, -16], [60, -27]], 7), under = curve([[66, -26], [63, -12], [54, 0], [48, 2]], 5); poly(body, [...back, ...under]); ink(line, back, 1.8, { a: .7, b: .7 }); ink(line, under, 1.1);
  const fluke = curve([[62, -27], [50, -33], [44, -43], [56, -42], [64, -34], [72, -44], [84, -46], [78, -34], [66, -26]], 5); poly(body, fluke); ink(line, fluke, 1.3, { a: .8, b: .8 }); const jaw = curve([[-63, -9], [-50, -7], [-38, -9], [-30, -15]], 6); poly(belly, [...jaw, [-24, 1], [-62, 1]]); ink(line, jaw, 1.2); for (let i = 0; i < 6; i++) ink(line, curve([[-58 + i * 6, -5 + (i > 3 ? -i * .6 : 0)], [-55 + i * 6, 0]], 3), .7, { a: 1, b: 0 });
  const fin = curve([[-22, -8], [-14, 2], [-4, 5], [-8, -6]], 5); poly(body, fin); ink(line, fin, 1.1); for (let i = 0; i < 9; i++) ink(line, [[-46 + i * 9.4, -29 + Math.abs(i - 2.4) * 2.1], [-43.5 + i * 9.4, -23.5 + Math.abs(i - 2.4) * 2.1]], .8, { a: 1, b: 0 });
  const eye = P2(); eye.arc(-41, -15.5, 1.7, 0, 7); ink(line, arc(-41, -15.5, 4, -2.6, -.6, 6), .8); for (const [x, y, z] of [[-16, -15, -3], [-6, -22, -12], [6, -21, -12], [15, -13, -3]]) ink(wet, curve([[-34, -36], [-34 + x * .4, -36 + y * 1.05], [-34 + x, -36 + z * 1.3]], 6), 1.5, { a: .5, b: 0 });
  for (const [x, w] of [[-56, 18], [-10, 26], [46, 16]]) for (let k = 0; k < 3; k++) ink(wet, arc(x, 1 + k * 1.6, w * .62 + k * 4.6, .1 * PI, .9 * PI, 8, 2 + k * 1.1), .9 - k * .18, { a: 0, b: 0 });
  return { w: 156, h: 78, x: -74, y: -66, L: [[body, 'beast', .95], [belly, 'hill', .9], [line, 'ink', .95], [eye, 'ink', 1], [wet, 'seaInk', .9]] };
}
/** A three-masted ship, about 90 wide, sailing right. */
export function galleon() {
  const line = P2(), hull = P2(), sail = P2(), flag = P2(), dark = P2(), wet = P2(), keel = curve([[-37, -24], [-37, -10], [-31, 0], [-10, 3.4], [16, 3], [31, -4], [40, -14]], 5), deck = [[40, -14], [31, -12.5], [22, -13.5], [21, -9.5], [-11, -8.6], [-13, -14.5], [-23, -16], [-24, -22], [-37, -24]]; poly(hull, [...keel, ...deck]);
  ink(line, keel, 1.6, { a: .8, b: .8 }); ink(line, deck, 1.1, { a: .8, b: .8 }); for (const y of [-6, -2.4]) ink(line, curve([[-35, y - 3], [-10, y + 1.4], [18, y + .8], [32, y - 3]], 6), .7); for (let i = 0; i < 6; i++) { dark.moveTo(-23 + i * 8, -3); dark.rect(-25 + i * 8, -4.6 + Math.abs(i - 3) * -.2, 2.6, 2.4); } ink(line, [[38, -13], [56, -23]], 1.1);
  const mast = (x, h) => ink(line, [[x, -9], [x + .4, -h]], 1.3, { a: 1, b: .7 }), cloth = (x, y0, y1, a, b) => { const top = [[x - a, y0], [x + a, y0]], right = curve([[x + a, y0], [x + b + 4.4, (y0 + y1) / 2], [x + b, y1]], 5), foot = curve([[x + b, y1], [x + 1, y1 - 3.6], [x - b, y1]], 5), left = curve([[x - b, y1], [x - b + 3.4, (y0 + y1) / 2], [x - a, y0]], 5); poly(sail, [...top, ...right, ...foot, ...left]); ink(line, top, 1.2, { a: .8, b: .8 }); ink(line, [...right, ...foot.slice(1)], 1); ink(line, left, .8); for (const k of [.3, .55, .8]) ink(line, curve([[x + a * k, y0 + 1], [x + b * k + 3, (y0 + y1) / 2], [x + b * k, y1 - 2.4]], 4), .5); };
  mast(-23, 43); mast(-1, 62); mast(21, 50); cloth(-1, -58, -43, 6.4, 9.6); cloth(-1, -41, -14, 9.6, 13.4); cloth(21, -46, -34, 5, 7.6); cloth(21, -32, -15.5, 7.6, 10.4); const mz = [[-32, -20], [-15, -42], [-14, -21]]; poly(sail, mz); ink(line, [mz[0], mz[1]], 1.2); ink(line, curve([mz[1], [-12, -30], mz[2], [-24, -19], mz[0]], 4), .9);
  for (const [x, y, l] of [[-1, -62, 13], [21, -50, 11], [-23, -43, 9]]) { const f = curve([[x, y], [x - l * .4, y - 1.8], [x - l, y + 1], [x - l * .5, y + 2.4], [x, y + 3.6]], 4); poly(flag, f); ink(line, f, .7, { a: 1, b: 1 }); } for (const [a, b] of [[[21, -49], [55, -22.5]], [[-1, -61], [21, -47]], [[-23, -42], [-36, -24]]]) ink(line, [a, b], .45, { a: 1, b: 1 });
  for (let k = 0; k < 3; k++) { ink(wet, curve([[-46 - k * 3, 3 + k * 3], [-24, 6 + k * 3], [0, 4.4 + k * 3], [24, 6 + k * 3], [44 - k * 5, 2.4 + k * 3]], 6), 1 - k * .2, { a: 0, b: 0 }); } ink(wet, curve([[37, -2], [44, -4], [50, 1]], 4), .9, { a: 0, b: 0 });
  return { w: 112, h: 76, x: -50, y: -66, L: [[sail, 'sail', .97], [hull, 'hull', .95], [flag, 'red', .9], [line, 'ink', .95], [dark, 'ink', .95], [wet, 'seaInk', .85]] };
}

/* ---------- compass ---------- */
/** A compass rose of radius 100, to be turned so that its point shows north. */
export function rose() {
  const line = P2(), dark = P2(), light = P2(), red = P2(), sea = P2(), gold = P2(), disc = P2(), at = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r]; disc.arc(0, 0, 84, 0, 7);
  const ring = (r, w) => ink(line, arc(0, 0, r, 0, PI * 2, 90), w, { a: 1, b: 1, rough: .35 }); ring(84, 1.7); ring(78, .9); ring(50, 1); ring(47, .6); ring(16, 1);
  for (let i = 0; i < 72; i++) { const a = i / 72 * PI * 2; if (i % 2) poly(dark, [...arc(0, 0, 83.4, a, a + PI / 36, 3), ...arc(0, 0, 78.6, a + PI / 36, a, 3)]); } for (let i = 0; i < 32; i++) ink(line, [at(i * PI / 16, 78), at(i * PI / 16, 73)], .8);
  const point = (a, len, half, l, d) => { const tip = at(a, len), s1 = at(a - half[1], half[0]), s2 = at(a + half[1], half[0]); poly(l, [[0, 0], s1, tip]); poly(d, [[0, 0], s2, tip]); ink(line, [s1, tip, s2], 1.1, { a: 1, b: 1 }); ink(line, [[0, 0], tip], .7, { a: 1, b: .6 }); ink(line, [s1, [0, 0], s2], .7, { a: 1, b: 1 }); };
  for (let i = 0; i < 16; i++) if (i % 2) point(i * PI / 8, 60, [20, .22], light, gold); for (let i = 0; i < 4; i++) point(i * PI / 2 + PI / 4, 74, [23, .3], light, sea); for (let i = 0; i < 4; i++) point(i * PI / 2, 97, [25, .42], light, red);
  const core = P2(); core.arc(0, 0, 9, 0, 7); ink(line, arc(0, 0, 9, 0, PI * 2, 24), 1.4, { a: 1, b: 1 }); const pip = P2(); pip.arc(0, 0, 2.6, 0, 7);
  const petal = curve([[0, -126], [6, -118], [5.4, -109], [0, -101]], 5), side = curve([[1.6, -103], [7, -109], [13, -116], [18, -112], [16, -105], [10, -104], [2.4, -99]], 5), lily = P2(); poly(lily, [...petal, ...mirror(petal).reverse()]); poly(lily, side); poly(lily, mirror(side).reverse()); for (const s of [petal, side]) { ink(line, s, 1, { a: .7, b: .7 }); ink(line, mirror(s), 1, { a: .7, b: .7 }); } ink(line, [[-7, -99], [7, -99]], 2, { a: .8, b: .8 });
  return { r: 128, L: [[disc, 'plate', .8], [light, 'sail', 1], [gold, 'gold', .95], [sea, 'seaDeep', .95], [red, 'red', .95], [lily, 'red', .95], [core, 'gold', 1], [pip, 'ink', 1], [dark, 'ink', .92], [line, 'ink', .95]], letters: [['E', 1], ['S', 2], ['W', 3]] };
}

/* ---------- cartouche ---------- */
/** The title's frame, w × h, with scrolls, a shell and laurel. Local coordinates from its top left corner. */
export function plaque(w, h) {
  const line = P2(), panel = P2(), band = P2(), scroll = P2(), leaf = P2(), shell = P2(), hatch = P2(), c = 20, edge = i => { const q = c - i * .55, a = i, b = w - i, d = h - i; return [...arc(i, i, q, PI / 2, 0, 8) , ...arc(w - i, i, q, PI, PI / 2, 8), ...arc(w - i, h - i, q, PI * 1.5, PI, 8), ...arc(i, h - i, q, 0, -PI / 2, 8)].map(p => [Math.min(b, Math.max(a, p[0])), Math.min(d, Math.max(i, p[1]))]); };
  const E0 = edge(0), E1 = edge(11); poly(panel, E0); poly(band, E0); poly(band, E1.slice().reverse()); const round = (e, k, o) => { for (let i = 0; i < e.length; i++) { const a = e[i], b = e[(i + 1) % e.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 12)), pts = Array.from({ length: n + 1 }, (_, j) => { const x = a[0] + (b[0] - a[0]) * j / n, y = a[1] + (b[1] - a[1]) * j / n; return [x + .5 * noise(x / 17, y / 17, 31), y + .5 * noise(x / 17, y / 17, 32)]; }); ink(line, pts, k, { a: 1, b: 1, ...o }); } };
  round(E0, 2, {}); round(E1, 1, {});
  for (let y = c + 6; y < h + 7; y += 2.7) ink(hatch, [[w - 1, y], [w + 8 + 2 * noise(y, 0, 8), y]], .8, { a: 1, b: 0 }); for (let y = h + 1; y < h + 10; y += 2.7) ink(hatch, [[c + 5 + 3 * noise(y, 1, 8), y], [w * .5, y + .2], [w + 5, y]], .8, { a: 0, b: .3 });
  const flips = [p => p, p => p.map(([x, y]) => [w - x, y]), p => p.map(([x, y]) => [x, h - y]), p => p.map(([x, y]) => [w - x, h - y])], spiral = (x, y, r, a0, turns, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = a0 + turns * PI * 2 * t, q = r * (1 - t * .8); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
  flips.forEach((f, i) => { const reach = Math.min(w * .5 - 44, 150), mid = f([[reach, 1], [reach * .74, -7], [reach * .46, -4], [30, -9], ...spiral(9, 4, 13.5, -PI / 2, -1.25)]), t = tube(curve(mid, 3), k => 2 + 7.5 * Math.sin(Math.min(1, k * 1.5) * PI * .62) * (1 - k * .5)); poly(scroll, i === 1 || i === 2 ? t.all.slice().reverse() : t.all); ink(line, t.left, 1.3, { a: .6, b: .6 }); ink(line, t.right, 1.3, { a: .6, b: .6 }); });
  // shell at the top
  const n = 9, lobes = []; for (let i = 0; i < n; i++) { const a = PI + PI * (i + .5) / n, p = PI + PI * i / n, q = PI + PI * (i + 1) / n; lobes.push([w / 2 + Math.cos(p) * 27, 2 + Math.sin(p) * 27], [w / 2 + Math.cos(a) * 32, 2 + Math.sin(a) * 32]); if (i === n - 1) lobes.push([w / 2 + Math.cos(q) * 27, 2 + Math.sin(q) * 27]); ink(line, [[w / 2 + Math.cos(p) * 6, 2 + Math.sin(p) * 6], [w / 2 + Math.cos(p) * 26, 2 + Math.sin(p) * 26]], 1); }
  const L = curve(lobes, 4); poly(shell, L); ink(line, L, 1.6, { a: .8, b: .8 }); ink(line, arc(w / 2, 2, 7, PI, PI * 2, 8), 1.2); ink(line, [[w / 2 - 34, 3], [w / 2 + 34, 3]], 2, { a: .4, b: .4 });
  // laurel up each side
  for (const s of [0, 1]) { const f = ([x, y]) => [s ? w - x : x, y], stem = curve([[-3, h * .8], [-9, h * .62], [-9, h * .42], [-3, h * .22]].map(f), 6); ink(line, stem, 1.1); for (let k = 0; k < 8; k++) for (const q of [-1, 1]) { const y = h * (.75 - k * .068), x = -6.5 - 2.2 * Math.sin(k / 7 * PI), tip = [x + q * 9, y - 8.5], o = curve([[x, y], [x + q * 6.8, y - 1.6], tip, [x + q * 1.6, y - 7], [x, y]].map(f), 4); poly(leaf, o); ink(line, o, .8, { a: .8, b: .8 }); } }
  return { back: [[hatch, 'ink', .7], [leaf, 'leaf', .95]], front: [[panel, 'plate', 1], [band, 'band', .8], [scroll, 'gold', 1], [shell, 'sail', 1], [line, 'ink', .95]] };
}

/* ---------- vehicles: silhouettes about 100 long, moving right, wheels or keel on y = 0 (the airplane is seen from above, its middle at 0, 0) ---------- */
function flyer() {
  const top = [[52, 0], [50.6, -3.6], [46, -6], [36, -7.4], [27, -7.8], [25, -16.4], [31, -16.8], [36.4, -18.6], [38, -21.8], [36.4, -25], [31, -26.8], [23.4, -27.2], [15, -52], [11, -62], [7, -65.4], [2.4, -64], [1, -58], [-2.4, -27], [-4.4, -8], [-24, -5.6], [-39, -3.6], [-43, -17], [-46.6, -23], [-50.6, -23.4], [-52, -19], [-51, -2.6], [-55, 0]], P = P2(), cut = P2(), prop = P2(); poly(P, [...top, ...top.slice(1, -1).map(([x, y]) => [x, -y]).reverse()]);
  for (const s of [1, -1]) { prop.moveTo(41.4, s * 21.8); prop.ellipse(39.6, s * 21.8, 1.7, 14.5, 0, 0, 7); ink(cut, [[29, s * 22], [17, s * 22]], 1.3); ink(cut, [[5.6, s * 60], [2.2, s * 29]], .9); ink(cut, [[-47.6, s * 20], [-47.4, s * 6]], .9); } poly(cut, [[45.4, -3.4], [48.4, 0], [45.4, 3.4], [43, 3], [44, 0], [43, -3]]); ink(cut, [[-30, 0], [-51, 0]], 1.1); return { P, cut, prop, size: 1, top: true };
}
function loco() {
  const P = P2(), cut = P2(), wheel = (x, r) => { P.moveTo(x + r, -r); P.arc(x, -r, r, 0, 7); cut.moveTo(x + r * .62, -r); cut.arc(x, -r, r * .62, 0, 7); cut.moveTo(x + r * .3, -r); cut.arc(x, -r, r * .3, 0, 7, true); };
  P.roundRect(-14, -30, 57, 18, [2, 8, 8, 2]); P.rect(-16, -14, 62, 5); poly(P, [[34, -29], [35.4, -42], [32.6, -46], [43.4, -46], [40.8, -42], [41, -29]]); P.roundRect(14, -36, 9, 8, [4, 4, 0, 0]); P.roundRect(-3, -35, 7, 7, [3, 3, 0, 0]); poly(P, [[-32, -9], [-32, -40], [-35, -43], [-10, -43], [-13, -40], [-13, -9]]); poly(P, [[45, -10], [56, -.6], [44, -.6]]); P.roundRect(42, -28, 4, 6, 1);
  poly(P, [[-66, -9], [-66, -28], [-63, -33], [-40, -33], [-37, -28], [-37, -9]]); P.rect(-68, -10, 34, 3); for (const [x, r] of [[-8, 8], [9.5, 8], [27, 5], [38, 5], [-24, 5], [-60, 4.6], [-50.5, 4.6], [-41, 4.6]]) wheel(x, r); cut.rect(-28, -37, 9, 9); P.rect(-10, -9.6, 24, 2.4); return { P, cut, size: .92 };
}
const coach = () => { const P = P2(), cut = P2(); P.roundRect(-33, -34, 66, 26, [5, 5, 1, 1]); P.rect(-35, -10, 70, 3); for (const x of [-24, -14, 14, 24]) { P.moveTo(x + 4.6, -4.6); P.arc(x, -4.6, 4.6, 0, 7); cut.moveTo(x + 2.4, -4.6); cut.arc(x, -4.6, 2.4, 0, 7); } for (let i = 0; i < 6; i++) cut.roundRect(-28.4 + i * 9.8, -28, 7, 9, 1); return { P, cut, size: .92 }; };
function motor() {
  const P = P2(), cut = P2(); poly(P, curve([[-46, -8], [-47, -18], [-40, -25], [-33, -28], [-27, -40], [-15, -43], [1, -43], [6, -41], [12, -29], [38, -27], [44, -24], [45, -9]], 5)); P.roundRect(43, -26, 4.4, 17, 2); P.rect(-46, -11, 92, 5); poly(P, curve([[16, -8], [19, -20], [29, -23.6], [40, -20], [47, -8]], 5)); poly(P, curve([[-49, -8], [-45, -20], [-34, -23.6], [-23, -19], [-17, -8]], 5)); P.roundRect(46, -9, 6, 3, 1); P.roundRect(-53, -9, 6, 3, 1); P.moveTo(46.4, -26); P.arc(42.6, -26, 3.8, 0, 7);
  for (const x of [31, -33]) { P.moveTo(x + 10, -9.6); P.arc(x, -9.6, 10, 0, 7); cut.moveTo(x + 5.4, -9.6); cut.arc(x, -9.6, 5.4, 0, 7); cut.moveTo(x + 2, -9.6); cut.arc(x, -9.6, 2, 0, 7, true); } poly(cut, [[-24.6, -30], [-20, -38], [-12, -39], [-12, -30]]); poly(cut, [[-9, -30], [-9, -39.2], [0, -39], [6, -30]]); return { P, cut, size: .82 };
}
function steamer() {
  const P = P2(), cut = P2(); poly(P, [[-56, -15], [-52, -3], [-47, 0], [46, 0], [52, -5], [60, -18], [40, -15.4]]); P.rect(-38, -22, 74, 8); P.rect(-30, -28, 58, 7); P.rect(14, -34, 11, 7); for (const x of [-16, 1]) poly(P, [[x - 4.4, -27], [x - 6.4, -46], [x + 2.4, -46], [x + 4.4, -27]]); P.rect(-46, -50, 1.5, 36); P.rect(42, -52, 1.5, 38); ink(P, [[-45, -49], [-16, -45], [1, -45], [43, -51], [59, -18]], .8, { a: 1, b: 1 });
  for (let i = 0; i < 9; i++) { cut.moveTo(-34 + i * 8 + 1.3, -18); cut.arc(-34 + i * 8, -18, 1.3, 0, 7); } for (let i = 0; i < 6; i++) cut.rect(-26 + i * 8.6, -26, 4, 2.6); cut.rect(16, -32, 7, 2.6); for (const x of [-16, 1]) poly(cut, [[x - 5.6, -39], [x - 6, -42], [x + 2.8, -42], [x + 3.2, -39]]); ink(cut, [[-52, -9.5], [50, -9.5]], 1.4, { a: 1, b: 1 }); return { P, cut, size: 1 };
}
export const CRAFT = { plane: flyer(), train: loco(), coach: coach(), car: motor(), ship: steamer() };
export const draw = (c, L, C, k = 1) => { for (const [p, col, a] of L) { c.fillStyle = C[col]; c.globalAlpha = a * k; c.fill(p); } c.globalAlpha = 1; };
