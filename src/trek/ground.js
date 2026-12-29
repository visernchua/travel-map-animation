/* The mountain: a block of real ground cut out of the map, with contour lines lit from one side so it reads like a stacked paper model.
   Space: x runs east, z south, y up. The longer side of the block is 10 units. Heights go in as metres; ex makes them taller than life. */
import * as K from '../globe.js';
import { fetchFile } from '../page.js';
const { THREE, V, clamp, mix } = K;

/* ---------- reading a data file ---------- */
const sum = a => { let s = 0; return Float64Array.from(a, v => s += v); };
const inflate = async b64 => new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
async function unpack(b64, n) {
  const out = await inflate(b64);
  const [w, h] = n, N = w * h, q = new Int32Array(N); // each height was stored as the difference from what its neighbours suggest
  for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i++) { const z = out[i] | out[i + N] << 8, d = z & 1 ? -(z + 1) / 2 : z / 2; q[i] = d + (j && k ? q[i - w] + q[i - 1] - q[i - w - 1] : k ? q[i - 1] : j ? q[i - w] : 0); }
  return q;
}
const kept = new Map(), line = j => ({ x: sum(j.x), y: sum(j.y), alt: sum(j.alt), along: sum(j.along) });
/** Load a ground, with its trail or its ways if it has any, once: 'trek/tmb' reads public/data/trek/tmb.json. what: how to call it while it loads, say(words): reports progress. */
export async function loadGround(id, say = () => { }, what = 'mountain') {
  if (kept.has(id)) return kept.get(id);
  const r = await fetchFile(`/data/${id}.json`);
  const rd = r.body.getReader(), bits = []; let got = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; bits.push(value); got += value.length; say(`Loading the ${what}, ${Math.round(got / 1024)} KB`); }
  const j = JSON.parse(await new Blob(bits).text()), q = await unpack(j.ground, j.n); delete j.ground; if (j.away) j.away = await inflate(j.away);
  const heights = Float32Array.from(q, v => v * j.step + j.low), d = { ...j, heights, high: heights.reduce((a, b) => Math.max(a, b)), ...(j.x ? line(j) : {}), ways: Object.fromEntries(Object.entries(j.ways || {}).map(([k, w]) => [k, { ...w, ...line(w) }])) }; kept.set(id, d); return d;
}

/* ---------- drawing it ---------- */
const PALETTE = 256, rgb = c => { const n = parseInt(c.slice(1), 16); return new V((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); }; // colours stay as written: no conversion on the way in or out
const VERT = 'uniform float rise,ky,low;attribute float away;varying float off;varying float h;varying vec2 at;varying vec3 w;void main(){h=position.y;at=uv;off=away;vec3 p=vec3(position.x,(position.y-low)*ky*rise,position.z);w=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}';
const LIGHT = `uniform vec3 sun,amb,beam,lamp,lampCol;uniform float lampR;`;
const TOPF = `precision highp float;uniform sampler2D map,tint;uniform float lo,hi,every,ex,ky,low,snow,streaks,rise,px;uniform sampler2D skin;uniform float painted;uniform vec2 perUnit;uniform vec3 water,abroad;${LIGHT}varying float off;varying float h;varying vec2 at;varying vec3 w;
float shade(float y0){float e=sun.y/length(sun.xz);vec2 d=normalize(sun.xz)*perUnit;float far=min(((hi-low)*ky*rise-y0)/e,9.),o=0.;for(int i=0;i<26;i++){float f=(float(i)+.6)/26.,s=far*f*f;vec2 q=at+d*s;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)break;float y=(texture2D(map,q).r*(hi-lo)+lo-low)*ky*rise;o=max(o,(y-y0-s*e)/(s*.1+.012));}return 1.-clamp(o,0.,1.);}
void main(){vec4 m=texture2D(map,at);vec2 g=m.gb*ex*rise;vec3 n=normalize(vec3(-g.x,1.,-g.y));bool wet=m.a<-.5;float band=floor(h/every),ao=clamp(m.a,-.5,1.);
vec3 c=texture2D(tint,vec2(((band+.5)*every-lo)/(hi-lo),.5)).rgb;
if(snow>0.){float k=smoothstep(-150.,250.,h-snow)*smoothstep(.42,.72,n.y+ao*.1);c=mix(c,vec3(.97,.985,1.),k);}
if(streaks>0.){float k=smoothstep(streaks,streaks+450.,h)*smoothstep(.02,-.16,ao);c=mix(c,vec3(1.,.97,.92),k);}
c=mix(c,abroad,smoothstep(.35,.65,off)*.86);
float px1=fwidth(h),gap=every/max(px1,1e-4),d=abs(fract(h/every-.5)-.5)*gap,five=step(4.5,mod(band+step(.5,fract(h/every)),5.)),wide=px*mix(.75,1.35,five),line=(1.-smoothstep(wide-.6,wide+.6,d))*smoothstep(3.,8.,gap);
float toward=dot(normalize(vec2(-g.x,-g.y)+1e-5),normalize(sun.xz));
if(wet){c=water;line=0.;n=vec3(0.,1.,0.);}
if(painted>.5){c=texture2D(skin,at).rgb;line=0.;}
float lam=clamp(dot(n,sun),0.,1.),lit=smoothstep(.02,.95,lam)*shade((h-low)*ky*rise);
c*=mix(.8,1.1,clamp(.5+ao,0.,1.));c=mix(c,toward>0.?c*1.0+vec3(.24):c*.55,line*(.35+.5*abs(toward)));
c*=amb+beam*lit;float r=length(w-lamp)/lampR;c+=c*lampCol*exp(-r*r)*2.4;gl_FragColor=vec4(c,1.);}`;
const SIDEF = `precision highp float;uniform sampler2D tint;uniform float lo,hi,every,low;uniform vec3 side;${LIGHT}uniform vec3 face;varying float h;varying vec2 at;varying vec3 w;
void main(){float band=floor(h/every),d=abs(fract(h/every-.5)-.5)*every/max(fwidth(h),1e-4);vec3 t=texture2D(tint,vec2(((band+.5)*every-lo)/(hi-lo),.5)).rgb,c=mix(side,t,.34);c=mix(c,side,step(h,low));c=mix(c*.86,c,smoothstep(.4,1.4,d)*1.+(1.-step(3.,every/max(fwidth(h),1e-4))));
c*=amb+beam*.75*clamp(dot(face,sun)+.25,0.,1.);gl_FragColor=vec4(c,1.);}`;
const LINEV = `uniform vec2 size;uniform float rise,ky,low,wide,bias;attribute vec4 a,b;varying vec2 q;varying float len,s0,s1;
vec4 put(vec4 p){vec4 c=projectionMatrix*viewMatrix*vec4(p.x,(p.y-low)*ky*rise+.004,p.z,1.);return c;}
void main(){vec4 A=put(a),B=put(b);vec2 pa=A.xy/A.w*size*.5,pb=B.xy/B.w*size*.5,d=pb-pa;len=length(d);d=len>1e-3?d/len:vec2(1.,0.);vec2 n=vec2(-d.y,d.x);float r=wide*.5+1.;bool e=position.x>.5;vec4 C=e?B:A;vec2 p=(e?pb:pa)+d*(e?r:-r)+n*position.y*r;q=vec2(e?len+r:-r,position.y*r);s0=a.w;s1=b.w;
gl_Position=vec4(p/size*2.*C.w,C.z-bias*C.w,C.w);if(A.w<=0.||B.w<=0.)gl_Position=vec4(2.,2.,2.,1.);}`;
const LINEF = `precision highp float;uniform vec3 col;uniform float wide,from,to,op,dash,cap;varying vec2 q;varying float len,s0,s1;
void main(){float x=clamp(q.x,0.,len),s=mix(s0,s1,len>0.?x/len:0.);if(s<from||s>to)discard;if(dash>0.&&fract(s*dash)>.5)discard;float d=length(vec2(q.x-x,q.y));float a=1.-smoothstep(wide*.5-.7,wide*.5+.5,d);if(a<.02)discard;gl_FragColor=vec4(col,a*op);}`;

/** Things drawn in front of the ground, such as the walker. Mark others with userData.extra: they are hidden unless o.front() shows them. */
export const front = new THREE.Scene();
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .02, 90);
export const camera = cam; const TAN = Math.tan(14 * K.rad);
/** Throw a ground away. */
export function drop(g) { if (!g) return; scene.remove(g.group); g.group.traverse(x => { x.geometry?.dispose(); x.material?.dispose(); }); g.tex.forEach(x => x.dispose()); }

/** Build the block for a trek. Returns the ground object used by everything below. */
export function build(route, d) {
  const [nx, ny] = d.n, S = 10 / Math.max(...d.km), w = d.km[0] * S, l = d.km[1] * S, ky = S / 1000 * route.ex, thick = Math.max(.32, (d.high - d.low) * ky * .16), low = d.low, H = d.heights, group = new THREE.Group();
  const X = i => (i / (nx - 1) - .5) * w, Z = j => (j / (ny - 1) - .5) * l, cellX = d.km[0] * 1000 / (nx - 1), cellZ = d.km[1] * 1000 / (ny - 1), wetAt = d.water.length ? v => v <= .5 || d.water.some(q => Math.abs(v - q) < d.step * .75) : v => v <= .5;
  // valleys a little darker, ridges a little lighter: how far each point stands above the ground around it
  const R = Math.round(Math.max(nx, ny) / 45), soft = new Float32Array(H.length), tmp = new Float32Array(H.length);
  const run = (src, out, n, m, step, jump) => { for (let j = 0; j < m; j++) { let s = 0; const at = k => src[j * jump + clamp(k, 0, n - 1) * step]; for (let k = -R; k <= R; k++) s += at(k); for (let k = 0; k < n; k++) { out[j * jump + k * step] = s / (2 * R + 1); s += at(k + R + 1) - at(k - R); } } };
  run(H, tmp, nx, ny, 1, nx); run(tmp, soft, ny, nx, nx, 1); const range = (d.high - d.low) * .2;
  const pos = new Float32Array(nx * ny * 3), uv = new Float32Array(nx * ny * 2), tex = new Uint16Array(nx * ny * 4), half = THREE.DataUtils.toHalfFloat, wet = new Uint8Array(nx * ny);
  if (d.water.length) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = j * nx + i, v = H[o]; if (v <= .5 || wetAt(v) && H[o - 1] === v && H[o + 1] === v && H[o - nx] === v && H[o + nx] === v) wet[o] = 1; } else if (d.low < 1) for (let o = 0; o < H.length; o++) wet[o] = H[o] <= .5 ? 1 : 0;
  for (let j = 0, o = 0; j < ny; j++) for (let i = 0; i < nx; i++, o++) {
    pos[o * 3] = X(i); pos[o * 3 + 1] = H[o]; pos[o * 3 + 2] = Z(j); uv[o * 2] = (i + .5) / nx; uv[o * 2 + 1] = (j + .5) / ny;
    const e = H[o + (i < nx - 1 ? 1 : 0)], f = H[o - (i ? 1 : 0)], s = H[o + (j < ny - 1 ? nx : 0)], n = H[o - (j ? nx : 0)];
    tex[o * 4] = half((H[o] - d.low) / (d.high - d.low)); tex[o * 4 + 1] = half((e - f) / (2 * cellX)); tex[o * 4 + 2] = half((s - n) / (2 * cellZ)); tex[o * 4 + 3] = half(wet[o] ? -1 : clamp((H[o] - soft[o]) / range, -.45, 1));
  }
  const idx = new Uint32Array((nx - 1) * (ny - 1) * 6); for (let j = 0, k = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, e = c + 1; if (i + j & 1) { idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = e; } else { idx[k++] = a; idx[k++] = c; idx[k++] = e; idx[k++] = a; idx[k++] = e; idx[k++] = b; } }
  const map = new THREE.DataTexture(tex, nx, ny, THREE.RGBAFormat, THREE.HalfFloatType); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  const pal = new Uint8Array(PALETTE * 4), T = route.tints.map(([h, c]) => [h, rgb(c)]); for (let i = 0; i < PALETTE; i++) { const h = d.low + (d.high - d.low) * i / (PALETTE - 1); let k = 0; while (k < T.length - 2 && h > T[k + 1][0]) k++; const c = T[k][1].clone().lerp(T[k + 1][1], clamp((h - T[k][0]) / (T[k + 1][0] - T[k][0]), 0, 1)); pal.set([c.x * 255, c.y * 255, c.z * 255, 255], i * 4); }
  const tint = new THREE.DataTexture(pal, PALETTE, 1); tint.minFilter = tint.magFilter = THREE.LinearFilter; tint.needsUpdate = true;
  const skin = route.skin ? new THREE.CanvasTexture(route.skin) : tint; if (route.skin) { skin.flipY = false; skin.anisotropy = 8; skin.generateMipmaps = true; skin.minFilter = THREE.LinearMipmapLinearFilter; }
  const U = { rise: { value: 1 }, ky: { value: ky }, low: { value: low }, map: { value: map }, tint: { value: tint }, lo: { value: d.low }, hi: { value: d.high }, every: { value: route.every }, ex: { value: route.ex }, snow: { value: route.snow || 0 }, streaks: { value: route.streaks || 0 }, px: { value: 1 }, perUnit: { value: new THREE.Vector2(1 / w, 1 / l) }, water: { value: rgb(route.water || '#2f7fc0') }, side: { value: rgb(route.side) }, abroad: { value: rgb(route.abroad || '#b9ada0') }, painted: { value: route.skin ? 1 : 0 }, skin: { value: skin },
    sun: { value: new V(0, 1, 0) }, amb: { value: new V(1, 1, 1) }, beam: { value: new V() }, lamp: { value: new V(0, -99, 0) }, lampCol: { value: new V() }, lampR: { value: .3 } };
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.setAttribute('away', new THREE.BufferAttribute(Float32Array.from({ length: nx * ny }, (_, i) => d.away ? d.away[i >> 3] >> 7 - (i & 7) & 1 : 0), 1));
  const top = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: TOPF })); top.frustumCulled = false; group.add(top);
  // the four cut faces
  const wall = (n, at, face) => { const p = [], q = [], m = low - thick / ky; for (let k = 0; k < n; k++) { const [x, z, h] = at(k); p.push(x, h, z, x, m, z); if (k < n - 1) q.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 2, k * 2 + 1, k * 2 + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(q); const me = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, face: { value: face } }, vertexShader: VERT.replace('at=uv;', 'at=vec2(0.);').replace('(position.y-low)*ky*rise', '(position.y-low)*ky*(position.y<low?1.:rise)'), fragmentShader: SIDEF, side: THREE.DoubleSide })); me.frustumCulled = false; group.add(me); };
  wall(nx, k => [X(k), Z(ny - 1), H[(ny - 1) * nx + k]], new V(0, 0, 1)); wall(nx, k => [X(k), Z(0), H[k]], new V(0, 0, -1)); wall(ny, k => [X(0), Z(k), H[k * nx]], new V(-1, 0, 0)); wall(ny, k => [X(nx - 1), Z(k), H[k * nx + nx - 1]], new V(1, 0, 0));

  /** Height in metres at x, z. */
  const hAt = (x, z) => { const u = clamp((x / w + .5) * (nx - 1), 0, nx - 1.001), v = clamp((z / l + .5) * (ny - 1), 0, ny - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * nx + i; return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + nx] * (1 - a) + H[o + nx + 1] * a) * b; };
  const w0 = w, g = { route, d, S, w, l, ky, tracks: [], low, thick, group, U, hAt, tex: route.skin ? [map, tint, skin] : [map, tint], rise: 1, y: m => (m - low) * ky * g.rise, fromLatLon: (lat, lon) => [((lon - d.box[2]) / (d.box[3] - d.box[2]) - .5) * w, ((d.box[1] - lat) / (d.box[1] - d.box[0]) - .5) * l] };

  // the highest point in each of 8 × 8 squares, to know how much room the mountain needs
  g.peaks = []; for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) { let hi = -1, at = 0; for (let j = Math.floor(a * ny / 8); j < Math.floor((a + 1) * ny / 8); j += 2) for (let i = Math.floor(b * nx / 8); i < Math.floor((b + 1) * nx / 8); i += 2) if (H[j * nx + i] > hi) { hi = H[j * nx + i]; at = j * nx + i; } g.peaks.push([pos[at * 3], hi, pos[at * 3 + 2]]); }
  g.lineOf = w => Array.from(w.x, (q, i) => { const x = (q / 60000 - .5) * w0, z = (w.y[i] / 60000 - .5) * l; return [x, hAt(x, z), z]; }); // it lies on the drawn ground, which is a little smoother than the real one
  if (d.x) { g.track = addTrack(g, g.lineOf(d), d.along); g.path = g.track.path; g.far = g.track.far; } else g.path = [];
  g.group.visible = false; scene.add(group); return g;
}
/** Lay a line over a ground. path: [[x, height in m, z]], along: metres walked at each point. Returns { path, along, far, lines }: pass it to picture() as o.track. */
export function addTrack(g, path, along) {
  const n = path.length, far = along[n - 1], buf = new Float32Array((n - 1) * 8), U = g.U, q = new THREE.InstancedBufferGeometry(); for (let i = 0; i < n - 1; i++) buf.set([...path[i], along[i] / far, ...path[i + 1], along[i + 1] / far], i * 8);
  const ab = new THREE.InstancedInterleavedBuffer(buf, 8, 1); q.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.setAttribute('a', new THREE.InterleavedBufferAttribute(ab, 4, 0)); q.setAttribute('b', new THREE.InterleavedBufferAttribute(ab, 4, 4)); q.instanceCount = n - 1;
  const t = { path, along, far, lines: {} }; for (const [key, order, behind] of [['ghost', 1, true], ['ahead', 2], ['casing', 3], ['walked', 4]]) { const m = new THREE.Mesh(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthFunc: behind ? THREE.GreaterDepth : THREE.LessEqualDepth, side: THREE.DoubleSide, uniforms: { rise: U.rise, ky: U.ky, low: U.low, size: { value: new THREE.Vector2() }, wide: { value: 6 }, bias: { value: behind ? 0 : .0012 }, col: { value: new V() }, from: { value: 0 }, to: { value: 1 }, op: { value: 1 }, dash: { value: 0 }, cap: { value: 1 } }, vertexShader: LINEV, fragmentShader: LINEF })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; g.group.add(m); t.lines[key] = m; }
  g.tracks.push(t); return t;
}

/* ---------- the walker ---------- */
const flat = c => new THREE.MeshLambertMaterial({ color: c }), kit = {};
export const walker = (() => {
  const g = new THREE.Group(), coat = kit.coat = flat('#d81e2c'), dark = kit.dark = flat('#22303a'), skin = flat('#c98d63'), pack = kit.pack = flat('#f2b632'), hat = kit.hat = flat('#efe3c4'), stick = flat('#4a3b2e'), parts = {};
  const add = (geo, mat, x, y, z, to = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m; }, hinge = (x, y, z) => { const h = new THREE.Group(); h.position.set(x, y, z); g.add(h); return h; };
  for (const [k, x] of [['legL', -.075], ['legR', .075]]) { const h = parts[k] = hinge(x, .43, 0); add(new THREE.CapsuleGeometry(.062, .28, 4, 10), dark, 0, -.2, 0, h); add(new THREE.BoxGeometry(.11, .07, .2), stick, 0, -.395, .035, h); }
  add(new THREE.CapsuleGeometry(.145, .22, 6, 14), coat, 0, .6, 0); add(new THREE.BoxGeometry(.27, .36, .17), pack, 0, .64, -.19); add(new THREE.CapsuleGeometry(.052, .2, 4, 8).rotateZ(Math.PI / 2), hat, 0, .87, -.19);
  add(new THREE.SphereGeometry(.105, 20, 14), skin, 0, .89, .02); add(new THREE.CylinderGeometry(.19, .19, .022, 24), hat, 0, .955, .02); add(new THREE.CylinderGeometry(.085, .11, .09, 20), hat, 0, 1, .02);
  for (const [k, x] of [['armL', -.17], ['armR', .17]]) { const h = parts[k] = hinge(x, .74, .02); const a = add(new THREE.CapsuleGeometry(.045, .2, 4, 8), coat, 0, -.1, .06, h); a.rotation.x = -.55; const s = add(new THREE.CylinderGeometry(.012, .012, .72, 6), stick, 0, -.36, .2, h); s.rotation.x = .06; }
  front.add(g, new THREE.HemisphereLight('#ffffff', '#8a94a0', 2.1)); const sun = new THREE.DirectionalLight('#fff4e0', 1.9); front.add(sun, sun.target); return Object.assign(g, { parts, sun });
})();
/** Colour the walker for a trek. */
export function dress(coat, pack) { kit.coat.color.set(coat); kit.pack.color.set(pack); }

/* ---------- clouds ---------- */
export function makeClouds(g, count = 11) {
  let s = 23; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, blobs = [[0, 0, 0, .55], [.62, -.05, .06, .42], [-.6, -.06, 0, .44], [.2, .06, .3, .36], [-.22, .08, -.24, .4], [1.04, -.12, 0, .26], [-1.02, -.12, .05, .27]], spots = [], big = Math.min(g.w, g.l);
  for (let k = 0; k < 500 && spots.length < count; k++) { const e = rnd(), x = (rnd() - .5) * g.w * 1.05, z = (rnd() - .5) * g.l * 1.05, edge = Math.max(Math.abs(x) / g.w, Math.abs(z) / g.l); if (edge < .36) continue; if (g.path.some(p => Math.hypot(p[0] - x, p[2] - z) < big * .13)) continue; if (spots.some(q => Math.hypot(q[0] - x, q[2] - z) < big * .2)) continue; spots.push([x, z, .7 + e * .7, rnd() * 3]); }
  const clouds = g.clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), new THREE.ShaderMaterial({ uniforms: { amb: g.U.amb, beam: g.U.beam, sun: g.U.sun }, vertexShader: 'varying vec3 n;void main(){n=normalize(mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 amb,beam,sun;varying vec3 n;void main(){vec3 m=normalize(n);gl_FragColor=vec4(min(vec3(1.),(amb*(.86+.2*m.y)+beam*smoothstep(-.35,.8,dot(m,sun))*.8)*vec3(1.,.995,.985)),1.);}' }), Math.max(1, spots.length * blobs.length));
  clouds.userData = { spots, blobs, big, g }; clouds.count = spots.length * blobs.length; clouds.frustumCulled = false; g.group.add(clouds);
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion();
function drift(clouds, t, on) {
  if (!clouds) return; clouds.visible = on > .01; if (!clouds.visible) return; const { spots, blobs, big, g } = clouds.userData, z = big * .055 * on, base = Math.max(...spots.map(() => 0), g.y(g.low + (g.d.high - g.low) * .46));
  spots.forEach(([x, y, k, a], i) => { const X = x + Math.sin(t * .05 + a) * big * .05, up = Math.max(base * (.8 + .3 * k), g.y(g.hAt(clamp(x, -g.w / 2, g.w / 2), clamp(y, -g.l / 2, g.l / 2))) + z * 1.6); blobs.forEach((b, j) => { const r = b[3] * z * k; clouds.setMatrixAt(i * blobs.length + j, M.compose(new V(X + b[0] * z * k, up + b[1] * z * k, y + b[2] * z * k), Q.identity(), new V(r, r * .62, r))); }); }); clouds.instanceMatrix.needsUpdate = true;
}

/* ---------- camera and picture ----------
   A pose: { x, y, z: the point looked at, dist, yaw: the way it looks in degrees from north, pitch: degrees down, lift: how much higher the camera stands, ox, oy: shift of the picture as a part of the frame } */
export function aim(q, W, H) {
  const a = W / H, yaw = q.yaw * K.rad, p = q.pitch * K.rad, dx = Math.sin(yaw), dz = -Math.cos(yaw); cam.fov = 2 * Math.atan(TAN / Math.min(a, 1)) / K.rad; cam.aspect = a; cam.near = Math.max(.01, q.dist * .04); cam.far = q.dist * 6 + 40;
  cam.position.set(q.x - dx * Math.cos(p) * q.dist, q.y + Math.sin(p) * q.dist, q.z - dz * Math.cos(p) * q.dist);
  cam.position.y += q.lift || 0;
  cam.up.set(0, 1, 0); cam.lookAt(q.x, q.y, q.z); cam.setViewOffset(W, H, -(q.ox || 0) * W, -(q.oy || 0) * H, W, H); cam.updateMatrixWorld(true);
}
const v4 = new THREE.Vector4();
/** Where a point lands on the picture: [x, y, distance]. */
export function onScreen(x, y, z, W, H) { v4.set(x, y, z, 1).applyMatrix4(cam.matrixWorldInverse); const far = -v4.z; v4.applyMatrix4(cam.projectionMatrix); return [(v4.x / v4.w + 1) / 2 * W, (1 - v4.y / v4.w) / 2 * H, far]; }
/** How large one unit is at distance `far`, in pixels. */
export const perUnit = (far, H) => cam.projectionMatrix.elements[5] * H / 2 / far;
/** 1 when nothing stands between the camera and a point, 0 when a ridge does. */
export function clear(g, x, y, z) { const c = cam.position; let low = 9; for (let i = 1; i < 44; i++) { const k = i / 44, X = mix(x, c.x, k * k), Y = mix(y, c.y, k * k), Z = mix(z, c.z, k * k); if (Math.abs(X) > g.w / 2 || Math.abs(Z) > g.l / 2) break; low = Math.min(low, (Y - g.y(g.hAt(X, Z))) / (k * k * Math.hypot(c.x - x, c.y - y, c.z - z) + .02)); } return K.smooth((low + .03) / .05); }
/** The distance and shift that fit the whole block into a part of the frame: { l, r, t, b }, each 0-1. Keeps q's direction. */
export function fitBlock(g, q, W, H, { l = .03, r = .97, t = .05, b = .95 }) {
  const box = [-1, 1].flatMap(i => [-1, 1].map(j => [i * g.w / 2, -g.thick, j * g.l / 2])).concat(g.peaks.map(([x, h, z]) => [x, g.y(h), z])); let near = 2, far = 90, best = q;
  for (let k = 0; k < 20; k++) { const d = (near + far) / 2; aim({ ...q, dist: d, ox: 0, oy: 0 }, W, H); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of box) { const s = onScreen(...p, W, H), x = s[0] / W, y = s[1] / H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 - x0 > r - l || y1 - y0 > b - t) near = d; else { far = d; best = { ...q, dist: d, ox: (l + r) / 2 - (x0 + x1) / 2, oy: (t + b) / 2 - (y0 + y1) / 2 }; } } return best;
}

/** Draw the block, the trail and the walker onto ctx. o: { rise, light: { sun, amb, beam }, walked, ahead 0-1, line: width in px, walker: { x, z, turn, size, stride, go 0-1, cheer 0-1, on }, lamp 0-1, clouds 0-1, t, track: from addTrack() (else the trail), ghost: how clearly the line shows through what hides it, 0-1, front(): place other things in `front`, returns true if there are any } */
export function picture(ctx, g, o) {
  const W = ctx.canvas.width, H = ctx.canvas.height, gl = K.G.gl, u = Math.min(W, H) / 1080, U = g.U, R = g.route; if (gl.domElement.width !== W || gl.domElement.height !== H) gl.setSize(W, H, false);
  U.px.value = Math.max(1, u * 1.35); U.sun.value.set(...o.light.sun).normalize(); U.amb.value.set(...o.light.amb); U.beam.value.set(...o.light.beam);
  for (const x of scene.children) x.visible = x === g.group; for (const q of g.tracks) for (const m of Object.values(q.lines)) m.visible = false; const L = (o.track || g.track).lines, set = (m, col, wide, from, to, op, dash = 0) => { const q = m.material.uniforms; m.visible = op > 0 && to > from; q.size.value.set(W, H); q.col.value.copy(rgb(col)); q.wide.value = wide * u; q.from.value = from; q.to.value = to; q.op.value = op; q.dash.value = dash; };
  set(L.ghost, R.trail, o.line * .8, 0, o.walked, o.ghost ?? .32); set(L.ahead, R.casing === R.paper && R.ink !== '#ffffff' ? R.casing : R.trail, o.line * .55, o.walked, 1, .95 * o.ahead, o.dash); set(L.casing, R.casing, o.line * 1.75, 0, o.walked, 1); set(L.walked, R.trail, o.line, 0, o.walked, 1); drift(g.clouds, o.t, o.clouds);
  const k = o.walker; if (k?.on > 0) {
    const y = g.y(g.hAt(k.x, k.z)), far = onScreen(k.x, y, k.z, W, H)[2], z = k.size * u / perUnit(far, H) * k.on; walker.position.set(k.x, y, k.z); walker.scale.setScalar(z); walker.rotation.y = k.turn; const s = Math.sin(k.stride), p = walker.parts, go = k.go; p.legL.rotation.x = s * .55 * go; p.legR.rotation.x = -s * .55 * go; p.armL.rotation.x = mix(-s * .4 * go, -2.5, k.cheer); p.armR.rotation.x = mix(s * .4 * go, -2.5, k.cheer); walker.position.y += Math.abs(Math.cos(k.stride)) * z * .03 * go; walker.visible = true;
    U.lamp.value.set(k.x, y + z * .5, k.z); U.lampR.value = z * 1.7; U.lampCol.value.set(1.5, 1.15, .62).multiplyScalar(o.lamp);
  } else { walker.visible = false; U.lampCol.value.set(0, 0, 0); }
  const ahead = cam.getWorldDirection(new V()); walker.sun.position.copy(cam.position).add(new V(0, 4, 0)); walker.sun.target.position.copy(cam.position).addScaledVector(ahead, 7); for (const x of front.children) if (x.userData.extra) x.visible = false; const more = o.front?.() || false; gl.setRenderTarget(null); gl.autoClear = true; gl.render(scene, cam); if (walker.visible || more) { gl.autoClear = false; gl.clearDepth(); gl.render(front, cam); gl.autoClear = true; } ctx.drawImage(gl.domElement, 0, 0);
}
/** How much the ground rises in a pop-up: 0 flat, 1 full height. */
export function setRise(g, r) { g.rise = Math.max(.0001, r); g.U.rise.value = g.rise; }
