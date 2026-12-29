/* Countries as raised shapes with their real flag laid across them, plus small flag plates for the ones too small to see.
   A shape is split into parts that lie far from each other (Alaska, French Guiana, Borneo). Each part gets a whole flag of its own, placed on a flat map of that part,
   so the main part always carries a readable flag. Where the flag sits, how large it is and how it leans comes from fits.js; beyond its edge the outermost colours run on. */
import * as K from '../globe.js';
import { flagAt } from '../draw.js';
import { PLACES, byIso } from './countries.js';
import { FITS } from './fits.js';
const { G, THREE, V, TOP, clamp, ramp, ll, latLon } = K;
export const CELL = [128, 96];

/* ---------- pieces of the map ---------- */
let index; const shapeNo = name => { index ??= new Map(Array.from({ length: K.countryCount() }, (_, i) => [K.countryInfo(i).name, i]).reverse()); return index.get(name); };
const crimea = (lat, lon) => lat > 44.2 && lat < 46.25 && lon > 32.4 && lon < 36.62, CUT = Math.sin(27.667 * K.rad) * TOP; // the line between Morocco and Western Sahara runs along 27° 40' north
// The count follows the United Nations' list, so the shapes do too: the map file splits or joins these differently.
const MIX = {
  so: [['Somalia'], ['Somaliland']], cy: [['Cyprus'], ['N. Cyprus']],
  ru: [['Russia', { keep: (a, o) => !crimea(a, o) }]], ua: [['Ukraine'], ['Russia', { keep: crimea }]],
  ma: [['Morocco', { above: true }]], eh: [['W. Sahara'], ['Morocco', { above: false }]],
};
const mid3 = (p, i) => { const x = (p[i] + p[i + 3] + p[i + 6]) / 3, y = (p[i + 1] + p[i + 4] + p[i + 7]) / 3, z = (p[i + 2] + p[i + 5] + p[i + 8]) / 3; return latLon({ x, y, z, length: () => Math.hypot(x, y, z) }); };
function filterTris(pos, nor, keep) { const p = [], n = []; for (let i = 0; i < pos.length; i += 9) if (keep(...mid3(pos, i))) for (let k = i; k < i + 9; k++) { p.push(pos[k]); if (nor) n.push(nor[k]); } return [p, n]; }
/** Keep the triangles on one side of the plane y = CUT, cutting those that cross it. */
function cutTris(pos, nor, above) {
  const p = [], n = [], s = above ? 1 : -1;
  for (let i = 0; i < pos.length; i += 9) {
    const v = [0, 3, 6].map(k => [pos[i + k], pos[i + k + 1], pos[i + k + 2]]), out = [];
    v.forEach((a, k) => { const b = v[(k + 1) % 3], da = (a[1] - CUT) * s, db = (b[1] - CUT) * s; if (da >= 0) out.push(a); if (da * db < 0) { const x = da / (da - db); out.push(a.map((q, j) => q + (b[j] - q) * x)); } });
    for (let k = 1; k + 1 < out.length; k++) for (const q of [out[0], out[k], out[k + 1]]) { p.push(...q); if (nor) n.push(nor[i], nor[i + 1], nor[i + 2]); }
  } return [p, n];
}
/* globe.js cannot fill Antarctica, whose outline runs around the pole, and leaves it hollow. Seen from below on a flat map it is an ordinary shape. */
let south = null;
function antarctica() {
  if (south) return south; const out = [], split = (a, b, c) => { const x = a.distanceTo(b), y = b.distanceTo(c), z = c.distanceTo(a), m = Math.max(x, y, z), half = (p, q) => p.clone().add(q).normalize().multiplyScalar(TOP); if (m < .045) { for (const v of [a, b, c]) out.push(v.x, v.y, v.z); return; } if (m === x) { const p = half(a, b); split(a, p, c); split(p, b, c); } else if (m === y) { const p = half(b, c); split(a, b, p); split(a, p, c); } else { const p = half(c, a); split(a, b, p); split(p, b, c); } };
  for (const rings of K.countryInfo(shapeNo('Antarctica')).shape) {
    // The mainland has two rings: a tiny one around the pole, then the coast.
    const top = q => Math.max(...q.map(x => x[1])), r = [...rings].sort((p, q) => top(q) - top(p))[0].slice(0, -1); const pt = r.map(([lon, lat]) => new THREE.Vector2((90 + lat) * Math.sin(lon * K.rad), (90 + lat) * Math.cos(lon * K.rad))).filter((q, i, a) => !i || q.distanceTo(a[i - 1]) > 1e-4), put = q => ll(q.length() - 90, Math.atan2(q.x, q.y) / K.rad, TOP);
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(pt, [])) { const v = [pt[i], pt[j], pt[k]].map(put), up = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).dot(v[0]) > 0; split(v[0], up ? v[1] : v[2], up ? v[2] : v[1]); }
  } return south = out;
}
function source(o) {
  const parts = MIX[o.iso] || (o.shape ? [[o.shape]] : []), top = [], side = [], sideN = [];
  for (const [name, how] of parts) {
    const i = shapeNo(name); if (i === undefined) continue; const lift = K.makeLift(i, new THREE.Group()), a = [lift.top.geometry.attributes.position.array], b = [lift.side.geometry.attributes.position.array, lift.side.geometry.attributes.normal.array];
    let p = a[0], q = b; if (name === 'Antarctica') { p = antarctica(); const [w, wn] = b, a2 = [], b2 = []; for (let j = 0; j < w.length; j += 18) if (w[j + 1] > -.99 && !(Math.abs(w[j]) < .0005 && Math.abs(w[j + 6]) < .0005)) for (let e = j; e < j + 18; e++) { a2.push(w[e]); b2.push(wn[e]); } q = [a2, b2]; } else if (how?.keep) { p = filterTris(p, null, how.keep)[0]; q = filterTris(...b, how.keep); } else if (how) { p = cutTris(p, null, how.above)[0]; q = cutTris(...b, how.above); }
    for (const x of p) top.push(x); for (const x of q[0]) side.push(x); for (const x of q[1]) sideN.push(x); for (const m of [lift.top, lift.side]) { m.geometry.dispose(); m.material.dispose(); }
  }
  return { top, side, sideN };
}

/* ---------- parts ---------- */
const triArea = (p, i) => { const ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2]; return Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / 2; };
/** Islands and mainlands: triangles that share corners. Returns [{ tris: [index of first number], area, c, pts }], largest first. */
function islands(p) {
  const n = p.length / 3, up = new Int32Array(n), first = new Map(), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) { const k = (Math.round((p[i * 3] + 2) * 5e4) * 2e5 + Math.round((p[i * 3 + 1] + 2) * 5e4)) * 2e5 + Math.round((p[i * 3 + 2] + 2) * 5e4), f = first.get(k); if (f === undefined) { first.set(k, i); up[i] = i; } else up[i] = f; }
  const join = (a, b) => { a = root(a); b = root(b); if (a !== b) up[b] = a; }; for (let i = 0; i < n; i += 3) { join(i, i + 1); join(i, i + 2); }
  const by = new Map(); for (let i = 0; i < n; i += 3) { const r = root(i); if (!by.has(r)) by.set(r, []); by.get(r).push(i * 3); }
  return [...by.values()].map(tris => {
    let area = 0; const c = new V(); for (const i of tris) { const a = triArea(p, i); area += a; c.x += a * (p[i] + p[i + 3] + p[i + 6]); c.y += a * (p[i + 1] + p[i + 4] + p[i + 7]); c.z += a * (p[i + 2] + p[i + 5] + p[i + 8]); }
    const step = Math.max(1, Math.floor(tris.length / 40)), pts = []; for (let k = 0; k < tris.length; k += step) for (const j of tris.length < 12 ? [0, 3, 6] : [(k % 3) * 3]) pts.push(new V(p[tris[k] + j], p[tris[k] + j + 1], p[tris[k] + j + 2]).normalize());
    return { tris, area, c: c.normalize(), pts };
  }).sort((a, b) => b.area - a.area);
}
/** Join islands that lie near each other into parts. */
function group(list) {
  const left = [...list], out = []; const NEAR = 4.4 * K.rad;
  while (left.length) {
    const g = [left.shift()], reach = clamp(Math.sqrt(g[0].area) * .5, 1.6 * K.rad, NEAR);
    for (let k = 0; k < g.length; k++) for (let j = left.length - 1; j >= 0; j--) { const cos = Math.cos(reach); if (g[k].pts.some(a => left[j].pts.some(b => a.dot(b) > cos))) g.push(...left.splice(j, 1)); }
    out.push({ all: g, area: g.reduce((s, x) => s + x.area, 0), tris: g.flatMap(x => x.tris) });
  } return out.sort((a, b) => b.area - a.area);
}
/* A flat, equal-area map around direction c, seen as the camera sees it: x east, y north. */
export const basis = c => { const n = K.north(c); return { c, n, e: n.clone().cross(c) }; };
const flat = (B, x, y, z) => { const l = Math.hypot(x, y, z), d = (x * B.c.x + y * B.c.y + z * B.c.z) / l, k = Math.sqrt(2 / Math.max(.02, 1 + d)) / l; return [k * (x * B.e.x + y * B.e.y + z * B.e.z), k * (x * B.n.x + y * B.n.y + z * B.n.z)]; };
const unflat = (B, x, y) => { const r = Math.hypot(x, y); if (r < 1e-6) return B.c.clone(); const w = 2 * Math.asin(Math.min(1, r / 2)); return B.c.clone().multiplyScalar(Math.cos(w)).addScaledVector(B.e, Math.sin(w) * x / r).addScaledVector(B.n, Math.sin(w) * y / r); };
/** Triangles on the flat map: middle and area, for measuring. */
const spots = (p, part, B) => part.tris.map(i => { const [x, y] = flat(B, p[i] + p[i + 3] + p[i + 6], p[i + 1] + p[i + 4] + p[i + 7], p[i + 2] + p[i + 5] + p[i + 8]); return [x, y, triArea(p, i)]; });
/** The box that holds all but a sliver of the land, [x0, y0, x1, y1]: stray islets do not stretch it. */
function extent(p, part, B, trim = .006) {
  const corners = [0, 1].map(k => { const v = part.tris.flatMap(i => { const a = triArea(p, i) / 3; return [0, 3, 6].map(j => [flat(B, p[i + j], p[i + j + 1], p[i + j + 2])[k], a]); }).sort((a, b) => a[0] - b[0]), all = v.reduce((s, x) => s + x[1], 0); let s = 0, lo = v[0][0], hi = v.at(-1)[0]; for (const [x, a] of v) { s += a; if (s < all * trim) lo = x; if (s <= all * (1 - trim)) hi = x; } return [lo, hi]; });
  return [corners[0][0], corners[1][0], corners[0][1], corners[1][1]];
}

/* ---------- the flag as a material ---------- */
let atlas = null; const spare = () => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; };
export function sheetTexture() {
  if (atlas) return atlas; if (!G.flags) return atlas = spare(); atlas = new THREE.Texture(G.flags); atlas.flipY = false; atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter; atlas.needsUpdate = true; return atlas;
}
const HEAD = `
uniform sampler2D atlas; uniform vec2 cell, sheet; uniform vec3 blank, edge; uniform float show, soft, wave, clock, plainOnly;
varying vec2 vF; varying vec3 vD; varying vec4 vO;
vec4 cub(float t){float s=1.-t;return vec4(s*s*s,4.-6.*t*t+3.*t*t*t,4.-6.*s*s+3.*s*s*s,t*t*t)/6.;}
// The sheet holds small flags. Enlarged, each colour edge is redrawn crisp: a smooth curve through the pixels, pushed towards the two colours it lies between.
vec3 flagAt(vec2 uv){
  vec2 q=uv*vec2(${CELL[0]}.,${CELL[1]}.);float rho=max(length(dFdx(q)),length(dFdy(q)));
  float lod=clamp(log2(max(rho,1e-4)),0.,4.),m=max(1.5,.5*exp2(ceil(lod)));vec2 far=clamp(q,vec2(m),vec2(${CELL[0]}.,${CELL[1]}.)-m); // the outer pixels of a cell are tinted by the flag next to it
  vec3 tiny=textureLod(atlas,(cell+far)/sheet,lod).rgb;if(rho>1.25)return tiny;
  vec2 p=clamp(q,vec2(1.5),vec2(${CELL[0]}.,${CELL[1]}.)-1.5)-.5,i=floor(p),f=p-i;vec4 wx=cub(f.x),wy=cub(f.y);vec3 px[16],sum=vec3(0.),avg=vec3(0.);
  for(int n=0;n<16;n++){int x=n%4,y=n/4;px[n]=texelFetch(atlas,ivec2(cell+clamp(i+vec2(float(x)-1.,float(y)-1.),vec2(1.),vec2(${CELL[0] - 2}.,${CELL[1] - 2}.))),0).rgb;sum+=px[n]*wx[x]*wy[y];avg+=px[n]/16.;}
  // The two colours that meet here: the pixel furthest from the average, and the one furthest from that. Then the mean of the pixels close to each, which leaves out the noise of the sheet.
  vec3 A=avg,B;float best=-1.;for(int n=0;n<16;n++){vec3 v=px[n]-avg;float q=dot(v,v);if(q>best){best=q;A=px[n];}}B=A;best=-1.;for(int n=0;n<16;n++){vec3 v=px[n]-A;float q=dot(v,v);if(q>best){best=q;B=px[n];}}
  vec3 ax=B-A;float len=dot(ax,ax);vec3 crisp=sum;if(len>.004){vec3 a2=vec3(0.),b2=vec3(0.);float wa=1e-4,wb=1e-4;for(int n=0;n<16;n++){float q=clamp(dot(px[n]-A,ax)/len,0.,1.),u=pow(1.-q,5.),v=pow(q,5.);a2+=px[n]*u;wa+=u;b2+=px[n]*v;wb+=v;}
    a2/=wa;b2/=wb;ax=b2-a2;float k=clamp(rho*.6,.07,.5),q=dot(sum-a2,ax)/max(dot(ax,ax),1e-4);crisp=mix(sum,mix(a2,b2,smoothstep(.5-k,.5+k,q)),smoothstep(.004,.02,len));}
  return mix(crisp,tiny,smoothstep(.75,1.25,rho));
}
vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
`;
/** A material that shows a flag spreading over its shape. Uniforms: show 0-1 (how far), wave (cloth ripple), clock. */
export function flagMaterial(iso) {
  const i = flagAt(iso), u = { atlas: { value: sheetTexture() }, sheet: { value: new THREE.Vector2(G.flags?.width || 1, G.flags?.height || 1) }, cell: { value: new THREE.Vector2(i % 16 * CELL[0], Math.floor(i / 16) * CELL[1]) }, blank: { value: new THREE.Color('#fff') }, edge: { value: new THREE.Color('#fff') }, show: { value: 0 }, soft: { value: 0 }, wave: { value: 0 }, clock: { value: 0 }, plainOnly: { value: i < 0 || !G.flags ? 1 : 0 } };
  const m = new THREE.MeshLambertMaterial({ color: '#ffffff' }); m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 fuv;attribute vec4 org;varying vec2 vF;varying vec3 vD;varying vec4 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=fuv;vD=position;vO=org;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <color_fragment>', `
      vec3 cloth=plainOnly>.5?edge:lin(flagAt(vF));cloth*=1.+wave*sin(vF.x*8.+vF.y*3.-clock*7.);
      float at=distance(vD,vO.xyz)*vO.w,w=max(fwidth(at)*1.4,.002),on=1.-smoothstep(show*1.12-w,show*1.12,at),rim=on*smoothstep(show*1.12-.075,show*1.12-.02,at)*step(.001,show)*(1.-smoothstep(.93,1.,show));
      diffuseColor.rgb=mix(blank,mix(cloth,vec3(1.15),rim),on);`);
  };
  m.customProgramCacheKey = () => 'flag'; return m;
}
const colours = new Map(); let small = null;
/** The flag's most typical strong colour, for the sides of the raised shape. */
export function sideColour(iso) {
  if (colours.has(iso)) return colours.get(iso); const i = flagAt(iso); let best = '#8fa3ad';
  if (i >= 0 && G.flags) {
    if (!small) { const c = document.createElement('canvas'), k = 24 / CELL[0]; c.width = G.flags.width * k; c.height = G.flags.height * k; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(G.flags, 0, 0, c.width, c.height); small = x.getImageData(0, 0, c.width, c.height); }
    const d = small.data, bin = new Map(); for (let y = 1; y < 17; y++) for (let x = 1; x < 23; x++) { const k = ((Math.floor(i / 16) * 18 + y) * small.width + i % 16 * 24 + x) * 4, r = d[k], g = d[k + 1], b = d[k + 2], w = .15 + (Math.max(r, g, b) - Math.min(r, g, b)) / 255, key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5), o = bin.get(key) || [0, 0, 0, 0]; o[0] += w; o[1] += r * w; o[2] += g * w; o[3] += b * w; bin.set(key, o); }
    const o = [...bin.values()].sort((a, b) => b[0] - a[0])[0]; best = `rgb(${[1, 2, 3].map(k => Math.round(o[k] / o[0])).join(',')})`;
  } colours.set(iso, best); return best;
}

/* ---------- building ---------- */
const setA = (g, n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(a instanceof Float32Array ? a : Float32Array.from(a), k));
/** Fallback when a part has no entry in fits.js: a flag that covers it. */
const cover = () => [0, 0, 100, 100, 0];
/** fits.js holds whole numbers: the flag's middle in % of the part's box from its middle, its width in % of a flag that covers the box, its stretch in %, its lean in hundredths of a radian. */
const unpackFit = ([a, b, w, tall, lean], [x0, y0, x1, y1]) => [(x0 + x1) / 2 + a / 100 * (x1 - x0), (y0 + y1) / 2 + b / 100 * (y1 - y0), Math.max(x1 - x0, (y1 - y0) * 4 / 3) * w / 100, tall / 100, lean / 100];
export const cache = new Map();
let holder = null, plateGeo = null;
/** Measure a place's shape: its parts, where the camera should look, how big it is. No drawing yet. Used by the page and by the tool that made fits.js. */
export function measure(o) {
  const src = source(o), p = ll(o.lat, o.lon), out = { o, p, src, parts: [], c: p.clone(), hx: .011, hy: .011, big: 0 }; if (!src.top.length) return out;
  const parts = group(islands(src.top)); for (const q of parts) { const c = new V(); for (const x of q.all) c.addScaledVector(x.c, x.area); q.B = basis(c.normalize()); q.box = extent(src.top, q, q.B); }
  out.parts = parts; out.big = Math.sqrt(Math.max(...parts.map(q => q.all[0].area)) / Math.PI);
  // Frame the part people land in, together with any other part that is about as large (Malaysia), unless a much larger part is the real mainland.
  const near = q => Math.min(...q.all.map(x => Math.min(...x.pts.map(a => a.angleTo(p))))), home = parts.filter(q => q.area > parts[0].area * .25).sort((a, b) => near(a) - near(b))[0], seen = parts.filter(q => q === home || q.area > home.area * .45 && q.B.c.angleTo(home.B.c) < .5), all = { tris: seen.flatMap(q => q.tris) };
  const c = new V(); for (const q of seen) c.addScaledVector(q.B.c, q.area); let B = basis(c.normalize()); const e = extent(src.top, all, B, .01); out.c = unflat(B, (e[0] + e[2]) / 2, (e[1] + e[3]) / 2).normalize(); out.hx = Math.max(.012, (e[2] - e[0]) / 2); out.hy = Math.max(.012, (e[3] - e[1]) / 2); out.main = parts.indexOf(home);
  if (out.big < TINY) { out.c = p.clone(); out.hx = out.hy = .011; } return out; // atolls: the plate is what people see, so look at that
}
export { spots, flat };

function flagPlate(iso) {
  if (!plateGeo) {
    const rr = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
    const base = new THREE.ExtrudeGeometry(rr(2.3, 1.8, .22), { depth: .34, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2, curveSegments: 6 }), face = new THREE.ShapeGeometry(rr(2, 1.5, .1), 4).translate(0, 0, .395), q = face.attributes.position;
    setA(face, 'fuv', Array.from({ length: q.count }, (_, i) => [q.getX(i) / 2 + .5, .5 - q.getY(i) / 1.5]).flat(), 2); setA(face, 'org', Array.from({ length: q.count }, () => [0, 0, .395, .5]).flat(), 4); plateGeo = { base, face };
  }
  const g = new THREE.Group(), face = new THREE.Mesh(plateGeo.face, flagMaterial(iso)), base = new THREE.Mesh(plateGeo.base, new THREE.MeshLambertMaterial({ color: '#ffffff' })); base.castShadow = true; base.receiveShadow = face.receiveShadow = true; g.add(base, face); return { g, face, base };
}
const PLATE = .0158, half = d => PLATE * Math.pow(d, .3), TINY = .0055; // TINY: a largest island this small is always shown as a plate
/** Plates of neighbouring small states (the Caribbean, Italy) nudge each other apart, so none is hidden. Call with the lands of one film before using their p and c. */
export function arrange(lands) {
  const list = lands.filter(x => x.plate); for (const x of list) x.at = x.m.p.clone(); const w = half(3.3) * 2.38 * 1.05, h = w * .8;
  for (let n = 0; n < 80; n++) { let calm = true; for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) {
    const a = list[i].at, b = list[j].at; if (a.dot(b) < .995) continue; const B = basis(a), dx = b.dot(B.e), dy = b.dot(B.n), ox = w - Math.abs(dx), oy = h - Math.abs(dy); if (ox <= 1e-4 || oy <= 1e-4) continue; calm = false;
    const s = ox < oy ? B.e.clone().multiplyScalar(ox * .5 * (dx < 0 ? -1 : 1)) : B.n.clone().multiplyScalar(oy * .5 * (dy < 0 ? -1 : 1)); a.addScaledVector(s, -.5).normalize(); b.addScaledVector(s, .5).normalize();
  } if (calm) break; }
  for (const x of list) if (x.m.big < TINY) x.p = x.c = x.at;
}

/** The raised, flagged country. Made on first use and kept. set({ show, lift, wave, clock, d }) each frame. */
export function land(iso) {
  if (cache.has(iso)) return cache.get(iso); const o = byIso.get(iso), m = measure(o), g = new THREE.Group(), side = sideColour(iso); holder.add(g); let top = null, wall = null;
  if (m.parts.length) {
    const p = m.src.top, n = p.length / 3, fuv = new Float32Array(n * 2), org = new Float32Array(n * 4), nor = Float32Array.from(p, x => x / TOP), from = m.p.clone().multiplyScalar(TOP);
    m.parts.forEach((q, k) => {
      const [cx, cy, w, tall, lean] = unpackFit(FITS[iso]?.[k] || cover(), q.box), h = w * .75 * tall, cs = Math.cos(lean), sn = Math.sin(lean), o3 = k === m.main ? from : q.B.c.clone().multiplyScalar(TOP); let far = 1e-8;
      const { c: Q, e: E, n: N } = q.B; for (const i of q.tris) for (let j = 0; j < 3; j++) {
        const v = i / 3 + j, a = p[i + j * 3], b = p[i + j * 3 + 1], c = p[i + j * 3 + 2], z = Math.sqrt(2 / Math.max(.02, 1 + (a * Q.x + b * Q.y + c * Q.z) / TOP)) / TOP, X = z * (a * E.x + b * E.y + c * E.z) - cx, Y = z * (a * N.x + b * N.y + c * N.z) - cy;
        fuv[v * 2] = (X * cs + Y * sn) / w + .5; fuv[v * 2 + 1] = .5 - (Y * cs - X * sn) / h; org[v * 4] = o3.x; org[v * 4 + 1] = o3.y; org[v * 4 + 2] = o3.z; far = Math.max(far, (a - o3.x) ** 2 + (b - o3.y) ** 2 + (c - o3.z) ** 2);
      }
      far = 1 / Math.sqrt(far); for (const i of q.tris) for (let j = 0; j < 3; j++) org[(i / 3 + j) * 4 + 3] = far;
    });
    const tg = new THREE.BufferGeometry(); setA(tg, 'position', p, 3); setA(tg, 'normal', nor, 3); setA(tg, 'fuv', fuv, 2); setA(tg, 'org', org, 4); top = new THREE.Mesh(tg, flagMaterial(iso));
    const sg = new THREE.BufferGeometry(); setA(sg, 'position', m.src.side, 3); setA(sg, 'normal', m.src.sideN, 3); wall = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
    for (const x of [top, wall]) { x.castShadow = x.receiveShadow = true; g.add(x); } if (top.material.userData.u.plainOnly.value) top.material.userData.u.edge.value.set('#7fb2c9');
  }
  delete m.src; const small = o.small || !m.parts.length, plate = small ? flagPlate(iso) : null; if (plate) { holder.add(plate.g); if (plate.face.material.userData.u.plainOnly.value) plate.face.material.userData.u.edge.value.set('#7fb2c9'); }
  const dark = new THREE.Color(side).multiplyScalar(.62), grey = new THREE.Color(), q = new THREE.Quaternion(), M = new THREE.Matrix4();
  const it = { iso, o, m, g, top, wall, plate, p: m.p, c: m.c, at: m.p, hx: m.hx, hy: m.hy, hide() { g.visible = false; if (plate) plate.g.visible = false; },
    set({ show, lift = show, wave = 0, clock = 0, d }) {
      const on = show > 0 || lift > 0; g.visible = on && !!top; if (g.visible) { g.scale.setScalar(1.0004 + .0085 * lift * clamp(d / 1.15, .24, 1)); const u = top.material.userData.u; u.blank.value.set(G.look.land[0]); u.show.value = show; u.wave.value = wave; u.clock.value = clock; wall.material.color.copy(grey.set(G.look.side)).lerp(dark, clamp(show * 1.6, 0, 1)); }
      if (!plate) return; const r = half(d), k = m.parts.length ? 1 - ramp(m.big / r, .4, .47) : 1, s = r * k * Math.max(0, lift); plate.g.visible = on && s > 1e-5; if (!plate.g.visible) return; 
      const at = m.big < TINY ? it.at : K.slerp(m.p, it.at, ramp(d, .7, 2.4)), B = basis(at); plate.g.quaternion.setFromRotationMatrix(M.makeBasis(B.e, B.n, at)); plate.g.position.copy(at).multiplyScalar(TOP + .001 + .0085 * clamp(d / 1.15, .24, 1) * .5); plate.g.scale.setScalar(s); const u = plate.face.material.userData.u; u.show.value = 1; u.wave.value = wave * .5; u.clock.value = clock;
    } };
  it.hide(); cache.set(iso, it); return it;
}
/** Is the place's largest island too small to read in a wide shot? Worked out once for all, so plates know their neighbours. */
export function begin() {
  if (holder) return; holder = new THREE.Group(); G.scene.add(holder);
  const g = new THREE.BufferGeometry(), p = antarctica(); setA(g, 'position', p.map(x => x * 1.0007), 3); setA(g, 'normal', p.map(x => x / TOP), 3); const ice = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: G.look.land[0] })); ice.receiveShadow = true; holder.add(ice);
  for (const o of PLACES) { const parts = MIX[o.iso] ? 99 : o.shape && shapeNo(o.shape) !== undefined ? largest(shapeNo(o.shape)) : 0; o.small = parts < half(5) * .47; }
}
function largest(i) { let best = 0; for (const rings of K.countryInfo(i).shape) { const r = rings[0]; let a = 0; for (let k = 1; k < r.length; k++) a += (r[k][0] - r[k - 1][0]) * K.rad * (2 + Math.sin(r[k][1] * K.rad) + Math.sin(r[k - 1][1] * K.rad)) / 2; best = Math.max(best, Math.abs(a)); } return Math.sqrt(best / Math.PI); }
