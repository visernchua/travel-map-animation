/* The film: a 3D globe, a route and its vehicles, drawn as a pure function of time.
   Film.render(t, ctx) draws second t of the video into any 2D canvas, so the preview and the export are the same picture. */
import * as THREE from 'three';
import * as topojson from 'topojson-client';
import { MODES, tallyModes } from './modes.js';
import { makePaths } from './paths.js';
import { drawPhotos, photoFrame } from './photos.js';
import { plan } from './timeline.js';
import { buildVehicles, paints } from './vehicles.js';

const V = THREE.Vector3, rad = Math.PI / 180, TOP = 1.012, FACE = '"Barlow Condensed","Arial Narrow",sans-serif';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, x) => a + (b - a) * x;
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const ramp = (x, a, b) => smooth((x - a) / (b - a));
const ll = (lat, lon, r = 1) => { const a = lat * rad, b = lon * rad, c = Math.cos(a) * r; return new V(c * Math.sin(b), Math.sin(a) * r, c * Math.cos(b)); };
const slerp = (a, b, x) => { const w = a.angleTo(b); if (w < 1e-5) return a.clone(); const s = Math.sin(w); return a.clone().multiplyScalar(Math.sin((1 - x) * w) / s).addScaledVector(b, Math.sin(x * w) / s).normalize(); };
const kmText = k => Math.round(k).toLocaleString('en-US') + ' km';

const LOOKS = {
  marigold: { name: 'Marigold', stage: '#dc9410', stageInk: '#14262b', bg: '#f2a91f', glow: '#ffd469', sea: '#0f7079', grid: '#3f9198', land: ['#fbf4e2', '#f4e6c6', '#efdcb2', '#f8edd4', '#ead3a2'], side: '#c08e4a', border: '#b78f55', hot: '#f2866a', route: '#d3291b', dash: '#ffffff', ink: '#14262b', paper: '#fff6df', halo: '#ffe7a8', plane: '#ffffff' },
  toy: { name: 'Toy globe', stage: '#3f9fd0', stageInk: '#0d2b47', bg: '#6cc3ea', glow: '#c9edfb', sea: '#1f64ad', grid: '#4a86c4', land: ['#a7cf6d', '#93c25c', '#b9d880', '#86b553', '#c8dd8e'], side: '#5f8437', border: '#5f8b3a', hot: '#ffd045', route: '#ee4423', dash: '#ffffff', ink: '#0d2b47', paper: '#ffffff', halo: '#dff5ff', plane: '#ffffff' },
  blossom: { name: 'Blossom', stage: '#e58c9f', stageInk: '#3d1024', bg: '#f3a9b8', glow: '#fdd9df', sea: '#fdf0ec', grid: '#f0cfcb', land: ['#dd6b86', '#d65d7a', '#e47c94', '#cf5372', '#e98ca0'], side: '#93324d', border: '#a83e5b', hot: '#7d1f42', route: '#2137b4', dash: '#5a2338', ink: '#3d1024', paper: '#fff4f2', halo: '#ffffff', plane: '#ffffff' },
  midnight: { name: 'Midnight', stage: '#03181d', stageInk: '#f6ecd2', bg: '#06272e', glow: '#13525a', sea: '#0b4851', grid: '#1f626a', land: ['#2f807b', '#2a7672', '#358a83', '#256c69', '#3b938b'], side: '#124a4f', border: '#64aea4', hot: '#f08a6c', route: '#ff6b4a', dash: '#f6ecd2', ink: '#f6ecd2', paper: '#06272e', halo: '#58c4b9', plane: '#fff8e8', lights: '#ffe9b0' },
};

export const Film = { LOOKS, ready: false, duration: 12 };
const F = Film;
let gl, scene, cam, sun, hemi, sea, land, walls, borders, grid, haze, halo, clouds, lights, fleet, landGeo, parts = [], countries, paths = null;
let trip = null, group = null, placed = null, look = LOOKS.marigold;

/* ---------- land ---------- */
const gap = (a, b) => Math.hypot((a[0] - b[0]) * Math.cos((a[1] + b[1]) / 2 * rad), a[1] - b[1]);
const half = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const split = (a, b, out) => { if (gap(a, b) > 4) { const m = half(a, b); split(a, m, out); split(m, b, out); } else out(a, b); };
// Long triangles would cut through the sphere, so halve the longest edge until every one is short. Neighbours split a shared edge the same way.
function tri(a, b, c, out) {
  const x = gap(a, b), y = gap(b, c), z = gap(c, a), m = Math.max(x, y, z);
  if (m <= 4) { const w = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (w > 0) out(a, b, c); else if (w < 0) out(a, c, b); return; }
  if (m === x) { const p = half(a, b); tri(a, p, c, out); tri(p, b, c, out); }
  else if (m === y) { const p = half(b, c); tri(a, b, p, out); tri(a, p, c, out); }
  else { const p = half(c, a); tri(a, b, p, out); tri(p, b, c, out); }
}
// Outlines that hop across the 180° meridian (Fiji) must not run back around the world.
const unwrap = l => { let o = 0; return l.map((p, i) => { if (i) { const d = p[0] - l[i - 1][0]; if (Math.abs(d) > 180 && Math.abs(p[1]) < 80) o -= Math.sign(d) * 360; } return [p[0] + o, p[1]]; }); };
const polys = f => f.geometry ? f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates : [];
const attr = (g, n, a, k = 3) => g.setAttribute(n, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), k));

function wallGeo(lines) {
  const p = [], n = [], put = (...vs) => vs.forEach(v => p.push(v.x, v.y, v.z));
  for (const line of lines) for (let i = 1; i < line.length; i++) split(line[i - 1], line[i], (a, b) => {
    const A = ll(a[1], a[0], TOP), B = ll(b[1], b[0], TOP), a0 = ll(a[1], a[0], .996), b0 = ll(b[1], b[0], .996);
    put(A, b0, B, A, a0, b0);
    const q = b0.clone().sub(A).cross(B.clone().sub(A)).normalize();
    for (let k = 0; k < 6; k++) n.push(q.x, q.y, q.z);
  });
  const g = new THREE.BufferGeometry(); attr(g, 'position', p); attr(g, 'normal', n); return g;
}

function buildLand(world) {
  const obj = world.objects.countries, near = topojson.neighbors(obj.geometries);
  countries = topojson.feature(world, obj).features;
  for (const f of countries) for (const p of polys(f)) p.forEach((ring, i) => { p[i] = unwrap(ring); });
  const pos = [], tint = [];
  countries.forEach((f, i) => {
    const used = new Set(near[i].map(j => tint[j])); let k = i % 5; for (let n = 0; n < 5 && used.has(k); n++) k = (k + 1) % 5; tint[i] = k;
    const start = pos.length / 3;
    const out = (...t) => t.forEach(q => { const a = q[1] * rad, b = q[0] * rad, c = Math.cos(a); pos.push(c * Math.sin(b) * TOP, Math.sin(a) * TOP, c * Math.cos(b) * TOP); });
    for (const rings of polys(f)) {
      const rs = rings.map(r => r.slice(0, -1)).filter(r => r.length > 2); if (!rs.length) continue;
      const all = rs.flat(), vec = rs.map(r => r.map(p => new THREE.Vector2(p[0], p[1])));
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(vec[0], vec.slice(1))) tri(all[a], all[b], all[c], out);
    }
    parts[i] = { start, count: pos.length / 3 - start, tint: k };
  });
  landGeo = new THREE.BufferGeometry(); attr(landGeo, 'position', pos);
  attr(landGeo, 'normal', Float32Array.from(pos, x => x / TOP)); attr(landGeo, 'color', new Float32Array(pos.length));
  land = new THREE.Mesh(landGeo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  walls = new THREE.Mesh(wallGeo(topojson.mesh(world, obj, (a, b) => a === b).coordinates.map(unwrap)), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
  const bp = [];
  for (const l of topojson.mesh(world, obj, (a, b) => a !== b).coordinates.map(unwrap)) for (let i = 1; i < l.length; i++) split(l[i - 1], l[i], (a, b) => { for (const q of [a, b]) { const v = ll(q[1], q[0], TOP + .0012); bp.push(v.x, v.y, v.z); } });
  const bg = new THREE.BufferGeometry(); attr(bg, 'position', bp);
  borders = new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ transparent: true, opacity: .55 }));
  land.castShadow = land.receiveShadow = walls.castShadow = walls.receiveShadow = true;
  scene.add(land, walls, borders);
}

const inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
function countryAt(lat, lon) {
  let i = countries.findIndex(f => polys(f).some(p => inRing(p[0], lon, lat) && !p.slice(1).some(h => inRing(h, lon, lat))));
  if (i >= 0) return i;
  let best = 2.5; // coastal cities can sit just off a simplified shore
  countries.forEach((f, k) => { for (const p of polys(f)) for (const q of p[0]) { const d = gap(q, [lon, lat]); if (d < best) { best = d; i = k; } } });
  return i;
}

/* ---------- setup ---------- */
const glow = (side, frag) => new THREE.ShaderMaterial({ side, transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color() } },
  vertexShader: 'varying float f;void main(){vec4 p=modelViewMatrix*vec4(position,1.);f=dot(normalize(normalMatrix*normal),normalize(-p.xyz));gl_Position=projectionMatrix*p;}',
  fragmentShader: `uniform vec3 c;varying float f;void main(){gl_FragColor=vec4(c,${frag});\n#include <colorspace_fragment>\n}` });
const tubeMat = (ground) => new THREE.ShaderMaterial({ transparent: true, depthWrite: !ground, uniforms: { r: { value: .003 }, drop: { value: 0 }, p: { value: 0 }, n: { value: 40 }, a: { value: new THREE.Color() }, b: { value: new THREE.Color() } },
  vertexShader: 'uniform float r,drop;attribute float wet;varying float u;varying vec3 m;void main(){u=uv.x;m=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position*(1.-drop*wet)+normal*r,1.);}',
  fragmentShader: ground ? 'uniform float p;varying float u;void main(){if(u>p)discard;gl_FragColor=vec4(0.,.03,.04,.3);}'
    : 'uniform float p,n;uniform vec3 a,b;varying float u;varying vec3 m;void main(){float k=.82+.18*m.y;if(u>p){if(fract(u*n)>.5)discard;gl_FragColor=vec4(b*k,.9);}else gl_FragColor=vec4(a*k,1.);\n#include <colorspace_fragment>\n}' });

function dot() { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 3, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#fffc'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); }
F.init = (world, cities) => {
  gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  gl.setPixelRatio(1); gl.setClearAlpha(0); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(32, 1, .01, 20);
  hemi = new THREE.HemisphereLight('#ffffff', '#b8c4c8', 1.55); sun = new THREE.DirectionalLight('#fff6e6', 2.35);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .002; sun.shadow.radius = 3;
  scene.add(hemi, sun, sun.target);
  sea = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 100), new THREE.MeshPhongMaterial({ shininess: 26, specular: '#3a3a3a' })); sea.receiveShadow = true;
  const gp = []; const arc = (f, a, b) => { for (let x = a; x < b; x += 3) for (const q of [x, x + 3]) { const v = f(q); gp.push(v.x, v.y, v.z); } };
  for (let o = -180; o < 180; o += 15) arc(q => ll(q, o, 1.0012), -75, 75);
  for (let a = -75; a <= 75; a += 15) arc(q => ll(a, q, 1.0012), -180, 180);
  const gg = new THREE.BufferGeometry(); attr(gg, 'position', gp);
  grid = new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ transparent: true, opacity: .6 }));
  haze = new THREE.Mesh(new THREE.SphereGeometry(1.014, 96, 64), glow(THREE.FrontSide, 'pow(1.-max(f,0.),3.5)*.6'));
  halo = new THREE.Mesh(new THREE.SphereGeometry(1.16, 96, 64), glow(THREE.BackSide, 'pow(clamp(-f*1.75,0.,1.),2.6)*.7'));
  scene.add(sea, grid, halo, haze);
  buildLand(world);
  fleet = buildVehicles(); for (const v of Object.values(fleet)) for (const p of v.parts) scene.add(p);
  const lp = cities.slice(0, 2200).map(c => ll(c[2], c[3], TOP + .002)); const lg = new THREE.BufferGeometry(); attr(lg, 'position', lp.flatMap(v => [v.x, v.y, v.z]));
  lights = new THREE.Points(lg, new THREE.PointsMaterial({ size: .0055, transparent: true, depthWrite: false, map: dot() })); scene.add(lights);
  F.gl = gl; F.ready = true;
};

function paint() {
  const L = look, col = landGeo.attributes.color, tints = L.land.map(c => new THREE.Color(c));
  for (const p of parts) { const c = tints[p.tint]; for (let i = p.start; i < p.start + p.count; i++) col.setXYZ(i, c.r, c.g, c.b); }
  col.needsUpdate = true;
  walls.material.color.set(L.side); borders.material.color.set(L.border); sea.material.color.set(L.sea); grid.material.color.set(L.grid);
  haze.material.uniforms.c.value.set(L.halo); halo.material.uniforms.c.value.set(L.halo);
  paints.white.color.set(L.plane); paints.accent.color.set(L.route); paints.foam.opacity = L.lights ? .3 : .55; sea.material.specular.set(L.lights ? '#0c2a2e' : '#33383a'); lights.visible = !!L.lights; if (L.lights) lights.material.color.set(L.lights);
  hemi.intensity = L.lights ? 1.15 : 1.55; sun.intensity = L.lights ? 1.8 : 2.35;
}

/* ---------- a trip ---------- */
class Line extends THREE.Curve { // a leg's line, drawn at height h(x) above the ground
  constructor(dir, h) { super(); Object.assign(this, { dir, h }); }
  getPoint(x) { return this.dir(x).multiplyScalar(this.h(x)); }
  getUtoTmapping(u) { return u; } // keep the drawn line in step with the vehicle
}
const vecs = p => p.map(q => new V(...q));
function tube(line, dry, seg, sides, ground) {
  const g = new THREE.TubeGeometry(line, seg, 0, sides), wet = new Float32Array((seg + 1) * (sides + 1));
  for (let i = 0; i <= seg; i++) wet.fill(1 - dry(i / seg), i * (sides + 1), (i + 1) * (sides + 1)); attr(g, 'wet', wet, 1);
  const m = new THREE.Mesh(g, tubeMat(ground)); m.frustumCulled = false; return m;
}
const tangentRef = (m, dir) => new V(0, 1, 0).addScaledVector(m, -m.y).normalize().multiplyScalar(.8).addScaledVector(dir, .2).normalize();
const minTan = Math.tan(16 * rad);
const fit = (a, k = .7) => clamp(Math.sin(Math.min(a, 1.35)) / (k * minTan) - (1 - Math.cos(Math.min(a, 1.35))), .22, 3.5);

F.setTrip = o => {
  const key = JSON.stringify([o.stops, o.modes]), fresh = !trip || trip.key !== key, newLook = look !== LOOKS[o.look] || !trip;
  look = LOOKS[o.look]; if (newLook) paint();
  if (fresh || newLook) {
    if (group) { scene.remove(group); group.traverse(x => { x.geometry?.dispose(); x.material?.dispose(); }); }
    group = new THREE.Group(); scene.add(group);
    const pts = o.stops.map(s => ll(s.lat, s.lon)), legs = [];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]; let b = pts[i]; if (a.angleTo(b) > 3.12) b = b.clone().add(new V(.03, .02, .01)).normalize();
      // A route flown both ways, or more than once, bows to the airplane's own right each time, so the lines stay apart.
      const same = (p, q) => p.angleTo(q) < 1e-4, pair = j => j && (same(pts[j - 1], pts[i - 1]) && same(pts[j], pts[i]) ? 1 : same(pts[j - 1], pts[i]) && same(pts[j], pts[i - 1]) ? -1 : 0);
      const again = pts.filter((_, j) => j < i && pair(j) === 1).length, shared = pts.some((_, j) => j !== i && pair(j));
      const mode = o.modes[i - 1], fly = mode === 'plane', path = fly ? null : F.findPath(mode, o.stops[i - 1], o.stops[i]), w = path ? path.len : a.angleTo(b), h = fly ? clamp(w * .16, .01, .34) : 0;
      let dir, dry = () => 1;
      if (fly) { const side = b.clone().cross(a).normalize(), bow = shared ? Math.min(w * .075, .09) * (1 + again * .9) : 0; dir = x => slerp(a, b, x).addScaledVector(side, bow * Math.sin(Math.PI * x)).normalize(); }
      else {
        const q = vecs(path.pts), n = q.length - 1, lane = shared ? Math.min(w * .02, .006) * (1 + again * .9) : 0; // each direction keeps to its own side
        const on = x => { const k = clamp(x, 0, 1) * n, j = Math.min(n - 1, k | 0); return q[j].clone().lerp(q[j + 1], k - j).normalize(); };
        dir = x => { const p = on(x); if (!lane) return p; const f = on(x + .01).sub(on(x - .01)); return p.addScaledVector(f.cross(p).normalize(), lane * Math.min(1, x * 9, (1 - x) * 9)).normalize(); };
        if (mode === 'ship') dry = x => { const k = clamp(x, 0, 1) * n, j = Math.min(n - 1, k | 0); return mix(path.dry[j], path.dry[j + 1], k - j); };
      }
      const seg = Math.ceil(clamp(w * 160, 60, 420)), rise = x => TOP + .003 + h * Math.sin(Math.PI * x), line = tube(new Line(dir, rise), dry, seg, 10, false); group.add(line);
      const under = fly ? tube(new Line(dir, () => TOP + .0016), dry, seg, 6, true) : null; if (under) group.add(under);
      line.material.uniforms.a.value.set(look.route); line.material.uniforms.b.value.set(look.dash); line.material.uniforms.n.value = Math.round(clamp(w * 34, 14, 70));
      const some = Array.from({ length: 25 }, (_, k) => dir(k / 24)), mid = fly ? slerp(a, b, .5) : some.reduce((s, q) => s.add(q), new V()).normalize(), reach = Math.max(...some.map(q => q.angleTo(mid))), span = fly ? w : Math.max(...some.map(q => q.angleTo(a)));
      const soft = fly ? x => slerp(a, b, x) : x => { const s = new V(); for (let k = -3; k <= 3; k++) s.add(dir(clamp(x + k * .025, 0, 1))); return s.normalize(); };
      legs.push({ a, b, w, h, mode, dir, dry, rise, soft, some, reach, line, under, mid, ref: tangentRef(mid, b.clone().sub(a).normalize()), km: w * 6371, near: clamp(span * 1.2, fly ? .17 : .12, 1.65), inland: path?.inland });
    }
    const pins = []; // one per place, even when the route passes it twice
    pts.forEach((p, i) => {
      const old = pins.find(q => q.p.angleTo(p) < 1e-4); if (old) { old.at.push(i); return; }
      const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: look.route }), w = new THREE.MeshLambertMaterial({ color: look.plane });
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(.045, .03, 1, 10).translate(0, .5, 0), w), ball = new THREE.Mesh(new THREE.SphereGeometry(.24, 24, 16).translate(0, 1.1, 0), m), foot = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .05, 24), m);
      for (const x of [stem, ball, foot]) { x.castShadow = true; g.add(x); }
      g.quaternion.setFromUnitVectors(new V(0, 1, 0), p); group.add(g);
      pins.push({ p, g, at: [i], s: o.stops[i] });
    });
    const homes = new Map(); o.stops.forEach((s, i) => { const k = countryAt(s.lat, s.lon); if (k >= 0 && !homes.has(k)) homes.set(k, i); });
    const lifts = [...homes].map(([k, i]) => {
      const q = parts[k], geo = new THREE.BufferGeometry(); for (const n of ['position', 'normal']) attr(geo, n, landGeo.attributes[n].array.slice(q.start * 3, (q.start + q.count) * 3));
      const top = new THREE.Mesh(geo, new THREE.MeshLambertMaterial()), side = new THREE.Mesh(wallGeo(polys(countries[k]).flat()), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
      const g = new THREE.Group(); g.add(top, side); for (const m of [top, side]) m.castShadow = m.receiveShadow = true; group.add(g);
      return { g, top, side, i, base: new THREE.Color(look.land[q.tint]), hot: new THREE.Color(look.hot), dark: new THREE.Color(look.hot).multiplyScalar(.55), s0: new THREE.Color(look.side) };
    });
    const sum = new V(), path = []; legs.forEach(l => { for (const q of l.some) { path.push(q); sum.add(q); } });
    const mid = sum.length() > .5 ? sum.normalize() : legs[0].mid.clone(), spread = Math.max(...path.map(q => q.angleTo(mid)));
    puffs(path, legs);
    trip = { key, legs, pins, lifts, mid, spread, km: legs.reduce((s, l) => s + l.km, 0) };
  }
  Object.assign(trip, { o, T: o.length }); placed = null;
  const time = plan({ T: o.length, weights: trip.legs.map(l => l.w), photos: (o.photos || []).map(p => p.length) });
  trip.legs.forEach((l, i) => { l.t0 = time.legs[i].t0; l.t1 = time.legs[i].t1; }); Object.assign(trip, { intro: time.intro, end: time.end, time });
  F.timing = { T: time.T, intro: time.intro, end: time.end, legs: trip.legs.map(l => ({ t0: l.t0, t1: l.t1, mode: l.mode, side: Math.sign(l.b.dot(new V(0, 1, 0).cross(l.a))) || 1 })) };
  F.duration = time.T; F.km = trip.km; F.inland = trip.legs.flatMap((l, i) => l.inland ? l.inland.map((km, k) => ({ km, stop: i + k })) : []).filter(x => x.km > 150);
};
F.findPath = (mode, a, b) => { paths ??= makePaths(countries.flatMap(polys)); return paths(mode, a, b); };

function puffs(path, legs) {
  if (clouds) { scene.remove(clouds); clouds.geometry.dispose(); clouds.material.dispose(); }
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  const big = Math.max(...legs.map(l => l.w)), size = clamp(big * .05, .007, .045), keep = clamp(big * .13, .012, .13), spots = [];
  for (let k = 0; k < 900 && spots.length < 46; k++) {
    const local = k < 260, c = local ? path[Math.floor(rnd() * path.length)] : null, p = new V(rnd() - .5, (rnd() - .5) * .9, rnd() - .5).normalize();
    if (local) p.multiplyScalar(big * (.25 + rnd() * .55)).add(c).normalize();
    if (path.every(q => q.angleTo(p) > keep) && spots.every(q => q.p.angleTo(p) > size * 3.4) && (local ? spots.length < 20 : true)) spots.push({ p, k: .7 + rnd() * .7, a: (rnd() - .5) * .7 });
  }
  const blobs = [[0, 0, 0, .55], [.6, -.06, .05, .4], [-.58, -.08, 0, .42], [.2, .02, .34, .36], [-.2, .2, -.12, .38], [1, -.14, 0, .24], [-.98, -.15, .06, .24]];
  clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshLambertMaterial({ color: look.lights ? '#8fc9c2' : '#ffffff', emissive: look.lights ? '#0a3a40' : '#4a4a48' }), spots.length * blobs.length);
  const up = new V(0, 1, 0), M = new THREE.Matrix4(), G = new THREE.Matrix4(), q = new THREE.Quaternion();
  spots.forEach((c, i) => {
    const east = up.clone().cross(c.p).normalize(); q.setFromRotationMatrix(M.makeBasis(east, c.p, east.clone().cross(c.p))).multiply(new THREE.Quaternion().setFromAxisAngle(up, c.a)); const z = size * c.k;
    G.compose(c.p.clone().multiplyScalar(TOP + size * 1.5), q, new V(z, z, z));
    blobs.forEach((b, j) => { M.compose(new V(b[0], b[1], b[2]), new THREE.Quaternion(), new V(b[3], b[3] * .72, b[3])).premultiply(G); clouds.setMatrixAt(i * blobs.length + j, M); });
  });
  clouds.castShadow = true; clouds.frustumCulled = false; scene.add(clouds);
}

/* ---------- camera ---------- */
const legPose = (l, p) => {
  if (trip.o.camera === 'overview') return { f: l.mid, d: Math.max(fit(l.mode === 'plane' ? l.w / 2 : l.reach, .62), l.h * 3), tilt: .42, r: l.ref, h: l.h * .4 };
  const s = Math.sin(Math.PI * p);
  return { f: l.soft(clamp(p * .92 + .04, 0, 1)), d: l.near * mix(.78, 1.12, s), tilt: mix(.66, .86, s), r: l.ref, h: l.h * s * .6 };
};
const blend = (a, b, x) => ({ f: slerp(a.f, b.f, x), d: Math.exp(mix(Math.log(a.d), Math.log(b.d), x)), tilt: mix(a.tilt, b.tilt, x), r: a.r.clone().lerp(b.r, x).normalize(), h: mix(a.h, b.h, x), ox: mix(a.ox || 0, b.ox || 0, x), oy: mix(a.oy || 0, b.oy || 0, x) });
const north = f => tangentRef(f, new V());
function endPose() { const wide = trip.spread > 1; return { f: trip.mid, d: wide ? 3.5 : Math.max(fit(trip.spread, .58), trip.legs[0].h * 3), tilt: wide ? .08 : .34, r: trip.legs.length > 1 ? north(trip.mid) : trip.legs[0].ref, h: 0 }; }
function openPose() { const m = trip.mid, lat = Math.asin(clamp(m.y, -1, 1)) / rad, lon = Math.atan2(m.x, m.z) / rad, f = ll(clamp(lat * .55, -35, 40), lon - 24); return { f, d: 3.25, tilt: 0, r: north(f), h: 0, ...(trip.o.showTitle && trip.o.title ? aspect > 1.2 ? { ox: .185 } : { oy: aspect < .8 ? .07 : .13 } : {}) }; }

let aspect = 16 / 9;
function stateAt(t) {
  const L = trip.legs, s = trip.time.seg.find(q => t < q.t1) || trip.time.seg.at(-1), i = s.leg ?? 0, x = clamp((t - s.t0) / (s.t1 - s.t0), 0, 1);
  if (s.kind === 'intro') return { leg: 0, p: 0, pose: blend(openPose(), legPose(L[0], 0), Math.pow(smooth(x), 1.7)) };
  if (s.kind === 'leg') { const p = smooth(x); return { leg: i, p, pose: legPose(L[i], p) }; }
  if (s.kind === 'turn') { const e = smooth(x); return { leg: i, p: 1, turn: e, pose: blend(legPose(L[i], 1), legPose(L[i + 1], 0), e) }; }
  if (s.kind === 'stay') { // the map moves over to make room for the photos
    const p = s.stop ? 1 : 0, at = legPose(L[i], p), k = ramp(t, s.t0, s.t0 + .6) * (1 - ramp(t, s.t1 - .6, s.t1)), f = photoFrame(aspect); return { leg: i, p, stay: s, pose: { ...at, ox: f.ox * k, oy: f.oy * k } };
  }
  return { leg: i, p: 1, done: true, pose: blend(legPose(L[i], 1), endPose(), ramp(t, trip.end + .1, trip.end + (trip.T - trip.end) * .8)) };
}
function aim(q, W, H) {
  const fwd = q.r.clone().addScaledVector(q.f, -q.r.dot(q.f)).normalize(), at = q.f.clone().multiplyScalar(1 + q.h), a = W / H;
  cam.position.copy(at).addScaledVector(q.f, Math.cos(q.tilt) * q.d).addScaledVector(fwd, -Math.sin(q.tilt) * q.d);
  cam.up.copy(q.f).multiplyScalar(Math.sin(q.tilt)).addScaledVector(fwd, Math.cos(q.tilt)); cam.lookAt(at);
  cam.aspect = a; cam.fov = 2 * Math.atan(minTan / Math.min(a, 1)) / rad; cam.near = Math.max(.004, q.d * .04);
  const x = q.ox || 0, y = q.oy || 0;
  cam.setViewOffset(W, H, -x * W, -y * H, W, H); cam.updateMatrixWorld(true);
  const right = fwd.clone().cross(q.f);
  sun.target.position.copy(at); sun.position.copy(at).addScaledVector(q.f, 2.1).addScaledVector(fwd, 1.25).addScaledVector(right, -1.6);
  const s = clamp(q.d * .95, .16, 1.3), c = sun.shadow.camera; if (Math.abs(c.right - s) > 1e-6) { c.left = c.bottom = -s; c.right = c.top = s; c.near = .3; c.far = 5; c.updateProjectionMatrix(); }
  return { x: W * (.5 + x), y: H * (.5 + y) };
}

/* ---------- one frame ---------- */
F.resize = (W, H) => { const s = gl.domElement; if (s.width !== W || s.height !== H) { gl.setSize(W, H, false); placed = null; } };
F.render = (t, ctx) => {
  const W = ctx.canvas.width, H = ctx.canvas.height; aspect = W / H; F.resize(W, H); t = clamp(t, 0, trip.T);
  const s = stateAt(t), q = s.pose, L = trip.legs, l = L[s.leg];
  if (!placed) placeLabels(W, H);
  const mid = aim(q, W, H), thick = .0027 * Math.pow(q.d, .8);
  // Close to the ground the sea sits higher, so coastlines keep toy-sized edges on short hops.
  const deep = clamp(q.d / 1.15, .2, 1), level = 1 + .012 * (1 - deep); sea.scale.setScalar(level); grid.scale.setScalar(level);
  L.forEach((g, i) => { const p = i < s.leg ? 1.01 : i > s.leg ? 0 : s.p >= 1 ? 1.01 : s.p; for (const m of [g.line, g.under]) if (m) { const u = m.material.uniforms; u.p.value = p; u.r.value = m === g.line ? thick : thick * .9; u.drop.value = (TOP - level) / TOP; } });
  for (const v of Object.values(fleet)) for (const p of v.parts) p.visible = false;
  const next = s.turn != null ? L[s.leg + 1] : null, swing = next && next.mode === l.mode && (l.mode === 'plane' || l.mode === 'car');
  if (next && !swing) { if (s.turn < .5) drive(l, 1, 1 - s.turn * 2, q.d, level, t); else drive(next, 0, s.turn * 2 - 1, q.d, level, t); } // one vehicle leaves, the next arrives
  else drive(l, s.p, 1, q.d, level, t, swing ? [next, s.turn] : null);
  const pin = .035 * Math.pow(q.d, .85);
  for (const a of trip.pins) { const on = seen(a, t); a.g.visible = on > 0; a.g.position.copy(a.p).multiplyScalar(TOP); a.g.scale.set(pin, pin * Math.max(.01, on), pin); }
  for (const c of trip.lifts) {
    const t0 = c.i ? L[c.i - 1].t1 - .25 : trip.intro * .45, e = ramp(t, t0, t0 + .8); c.g.visible = e > 0; c.g.scale.setScalar(1.0004 + .006 * e * clamp(q.d / 1.15, .2, 1));
    c.top.material.color.copy(c.base).lerp(c.hot, e); c.side.material.color.copy(c.s0).lerp(c.dark, e);
  }
  lights.material.size = .0062 * Math.pow(Math.min(q.d, 1.6), .75);
  clouds.visible = trip.o.clouds; clouds.rotation.y = (t - trip.T / 2) * .004;
  gl.render(scene, cam);

  const g = ctx.createRadialGradient(mid.x, mid.y, Math.min(W, H) * .2, mid.x, mid.y, Math.max(W, H) * .62);
  g.addColorStop(0, look.glow); g.addColorStop(1, look.bg); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(gl.domElement, 0, 0);
  if (s.stay) { const at = legPose(l, s.p).f.clone().multiplyScalar(TOP + pin); drawPhotos(ctx, trip.o.photos[s.stay.stop], s.stay, t, toScreen(at, W, H)); }
  const o = trip.o, held = [o.distance && tally(ctx, W, H, t, s)].filter(Boolean);
  if (s.stay) { const f = photoFrame(aspect), k = ramp(t, s.stay.t0 + .2, s.stay.t0 + .6) * (1 - ramp(t, s.stay.t1 - .5, s.stay.t1)); held.push({ x: (f.cx - f.w / 2) * W, y: (f.cy - f.h / 2) * H, w: f.w * W, h: f.h * H, k }); } if (o.names) labels(ctx, W, H, t, pin, s.leg, held); if (o.showTitle && o.title) titleCard(ctx, W, H, t); strip(ctx, W, H, t, s);
  ctx.globalAlpha = 1;
};
// Put a leg's vehicle at p, along the line, upright on the ground and nose first.
function drive(l, p, grow, d, level, t, swing) {
  const v = fleet[l.mode], big = .112 * v.size * Math.pow(l.near, .4) * Math.pow(d, .6), step = v.gap ? v.gap * big / l.w : 0, place = x => { const k = l.dry(x); return l.dir(x).multiplyScalar(l.rise(x) - (TOP - level) * (1 - k)); };
  const head = (g, x) => { const e = .004; return g.dir(Math.min(1, x + e)).multiplyScalar(g.rise(Math.min(1, x + e))).sub(g.dir(Math.max(0, x - e)).multiplyScalar(g.rise(Math.max(0, x - e)))).normalize(); };
  v.parts.forEach((part, i) => {
    const x = p - i * step, size = big * grow * clamp(1 + x / (step || 1), 0, 1); if (size <= 0) return; // coaches roll out of the station one by one
    const at = place(Math.max(0, x)), nose = head(l, clamp(x, 0, 1));
    if (swing) { const nx = head(swing[0], 0); if (nose.angleTo(nx) < 3.1) nose.copy(slerp(nose, nx, swing[1])); else if (swing[1] > .5) nose.copy(nx); }
    const up = at.clone().normalize(); up.addScaledVector(nose, -up.dot(nose)).normalize();
    part.visible = true; part.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(nose), up, nose)); part.scale.setScalar(size);
    if (l.mode === 'plane') part.rotateZ(Math.sin(t * 1.7) * .07 * Math.sin(Math.PI * p)); else if (l.mode === 'ship') { part.rotateZ(Math.sin(t * 2.1) * .05); part.rotateX(Math.sin(t * 1.6 + 1) * .03); }
    part.position.copy(at).addScaledVector(up, size * (l.mode === 'plane' ? .05 : 0) - .002);
  });
}
const seen = (a, t) => { const i = a.at[0], t0 = i ? Math.max(trip.intro * .5, trip.legs[i - 1].t0 - .2) : trip.intro * .4; const x = clamp((t - t0) / .55, 0, 1); return x <= 0 ? 0 : 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2); };

/* ---------- lettering ---------- */
const font = (c, px, w = 700) => { c.font = `${w} ${px}px ${FACE}`; };
const probe = document.createElement('canvas').getContext('2d');
// Flags come from one sheet, 16 to a row (flag-icons, MIT, see CREDITS.md).
const FLAGS = 'ad ae af ag ai al am ao ar as at au aw az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bw by bz ca cc cd cf cg ch ci ck cl cm cn co cr cu cv cw cx cy cz de dj dk dm do dz ec ee eg eh er es et fi fj fk fm fo fr ga gb gd ge gf gg gh gi gl gm gn gp gq gr gt gu gw gy hk hn hr ht hu id ie il im in iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz om pa pe pf pg ph pk pl pm pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sk sl sm sn so sr ss st sv sx sy sz tc td tg th tj tl tm tn to tr tt tv tw tz ua ug um us uy uz va vc ve vg vi vn vu wf ws xk ye yt za zm zw'.split(' ');
F.flagAt = iso => FLAGS.indexOf((iso || '').toLowerCase());
function flag(c, iso, x, y, h) {
  const i = F.flagAt(iso); if (i < 0 || !F.flags || !trip.o.flags) return 0; const w = h * 4 / 3;
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, h * .11); c.clip(); c.imageSmoothingQuality = 'high'; c.drawImage(F.flags, i % 16 * 128, Math.floor(i / 16) * 96, 128, 96, x, y, w, h);
  c.lineWidth = h * .05; c.strokeStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.roundRect(x, y, w, h, h * .11); c.stroke(); c.restore(); return w;
}
const FH = 60; // flag height on a city label
function tag(a, u) { const f = trip.o.flags && F.flags && F.flagAt(a.s.iso) >= 0 ? (FH * 4 / 3 + 16) * u : 0; font(probe, 46 * u); const w1 = probe.measureText(a.s.name).width; font(probe, 29 * u, 500); return { w: Math.max(w1, probe.measureText(a.s.country).width) + 40 * u + f, h: 96 * u, f }; }
// Labels above or below a pin slide sideways to stay inside the frame, and leave only when the pin does.
const box = (x, y, z, u, how, W) => { const g = 20 * u, cx = Math.min(Math.max(x - z.w / 2, g + Math.min(0, x)), W - g + Math.max(0, x - W) - z.w); return how === 'up' ? [cx, y - z.h - g] : how === 'down' ? [cx, y + g * 2.4] : how === 'right' ? [x + g * 1.3, y - z.h / 2] : [x - z.w - g * 1.3, y - z.h / 2]; };
function toScreen(p, W, H) { const v = p.clone().project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }
// Choose each label's side once, against the closing shot, so labels never jump between frames.
function placeLabels(W, H) {
  const u = Math.min(W, H) / 1080, q = endPose(), pin = .035 * Math.pow(q.d, .85), done = []; aim(q, W, H); placed = true;
  const front = trip.pins.map(a => facing(a, pin) > .5);
  const dots = trip.pins.map(a => toScreen(a.p.clone().multiplyScalar(TOP + pin * 1.35), W, H));
  trip.pins.forEach((a, i) => {
    const z = tag(a, u), [x, y] = dots[i]; let best = 'up', low = 1e9; a.keep = false; a.how = 'up'; if (!front[i]) return;
    for (const how of ['up', 'right', 'left', 'down']) {
      const [bx, by] = box(x, y, z, u, how, W); let cost = how === 'up' ? 0 : 1;
      for (const o of done) cost += Math.max(0, Math.min(bx + z.w, o[0] + o[2]) - Math.max(bx, o[0])) * Math.max(0, Math.min(by + z.h, o[1] + o[3]) - Math.max(by, o[1]));
      dots.forEach(([dx, dy], j) => { if (j !== i && front[j] && dx > bx - 14 * u && dx < bx + z.w + 14 * u && dy > by - 14 * u && dy < by + z.h + 14 * u) cost += 2e3 * u; });
      if (bx < 20 * u || bx + z.w > W - 20 * u || by < 20 * u || by + z.h > H - 170 * u) cost += 4e3 * u;
      if (cost < low) { low = cost; best = how; }
    }
    a.how = best; const [bx, by] = box(x, y, z, u, best, W); a.end = [bx, by, z.w, z.h]; done.push(a.end);
  });
  // In the closing shot a label is either shown in full or not at all.
  const kept = [];
  for (const a of ranked(trip.legs.length - 1)) {
    if (!front[trip.pins.indexOf(a)] || a.end[1] + a.end[3] > H - (closing() || trip.o.distance ? 172 : 20) * u) continue; const e = a.end;
    if (kept.every(o => e[0] >= o[0] + o[2] || o[0] >= e[0] + e[2] || e[1] >= o[1] + o[3] || o[1] >= e[1] + e[3])) { a.keep = true; kept.push(e); }
  }
}
// The current flight's two cities come first, then home, then the latest visited. A label that would sit on one already drawn fades out; its pin stays.
const ranked = leg => { const rank = a => a.at.includes(leg + 1) ? 0 : a.at.includes(leg) ? 1 : a.at.includes(0) ? 2 : 100 - Math.max(...a.at.filter(i => i <= leg), 0); return [...trip.pins].sort((p, q) => rank(p) - rank(q)); };
// A pin's head still shows when its foot is just over the horizon, so its label does too.
const facing = (a, pin) => smooth((Math.acos(TOP / cam.position.length()) + Math.acos(TOP / (TOP + pin * 1.2)) - a.p.angleTo(cam.position)) / .05);
function labels(c, W, H, t, pin, leg, held) {
  const u = Math.min(W, H) / 1080, drawn = held, close = ramp(t, trip.end, trip.end + (trip.T - trip.end) * .5);
  for (const a of ranked(leg)) {
    const on = seen(a, t), k = clamp(on, 0, 1) * facing(a, pin); if (k < .01) continue;
    const [x, y] = toScreen(a.p.clone().multiplyScalar(TOP + pin * 1.35 * Math.min(on, 1)), W, H), z = tag(a, u); if (x < -z.w || x > W + z.w || y < -z.h || y > H + z.h) continue;
    const [bx, by] = box(x, y, z, u, a.how, W), m = 9 * u, tip = clamp(x, bx + 24 * u, bx + z.w - 24 * u), clear = t < trip.intro * .72 ? 1 : smooth((H - 172 * u - (by + z.h)) / (46 * u)); let free = 1; for (const o of drawn) { const w = Math.min(bx + z.w, o.x + o.w) - Math.max(bx, o.x), h = Math.min(by + z.h, o.y + o.h) - Math.max(by, o.y); if (w > 0 && h > 0) free = Math.min(free, 1 - o.k * smooth((w * h / (z.w * z.h) - .01) / .16)); }
    const show = k * mix(clear * free, a.keep ? 1 : 0, close); if (show < .01) continue; drawn.push({ x: bx, y: by, w: z.w, h: z.h, k: show }); c.globalAlpha = show; c.fillStyle = look.ink; c.beginPath(); c.roundRect(bx, by, z.w, z.h, 12 * u);
    if (a.how === 'up') { c.moveTo(tip - m, by + z.h - 1); c.lineTo(tip, by + z.h + m); c.lineTo(tip + m, by + z.h - 1); } else if (a.how === 'down') { c.moveTo(tip - m, by + 1); c.lineTo(tip + m, by + 1); c.lineTo(tip, by - m); }
    else { const e = a.how === 'right' ? bx + 1 : bx + z.w - 1, d = a.how === 'right' ? -m : m; c.moveTo(e, y - m); c.lineTo(e + d, y); c.lineTo(e, y + m); }
    c.fill(); c.fillStyle = look.paper; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; if (z.f) flag(c, a.s.iso, bx + 18 * u, by + (z.h - FH * u) / 2, FH * u); font(c, 46 * u); c.fillText(a.s.name, bx + 20 * u + z.f, by + 48 * u); font(c, 29 * u, 500); c.fillText(a.s.country, bx + 20 * u + z.f, by + 80 * u);
  }
}
const wrap = (c, s, w) => { const out = []; let l = ''; for (const x of s.split(/\s+/)) { const n = l ? l + ' ' + x : x; if (l && c.measureText(n).width > w) { out.push(l); l = x; } else l = n; } return l ? [...out, l] : out; };
function titleCard(c, W, H, t) {
  const k = 1 - ramp(t, trip.intro * .28, trip.intro * .5); if (k <= 0) return;
  const u = Math.min(W, H) / 1080, wide = W / H > 1.2, m = 84 * u, w = wide ? W * .37 : W - 2 * m, max = wide ? 5 : 3; let px = (wide ? 148 : 128) * u, ls;
  for (; px > 40 * u; px *= .94) { font(c, px); ls = wrap(c, trip.o.title, w); if (ls.length <= max && ls.every(x => c.measureText(x).width <= w)) break; }
  const lh = px * .94, sub = 50 * u, tall = ls.length * lh + sub * 1.5; let y = (wide ? (H - tall) / 2 : m) + px * .78;
  c.globalAlpha = k; c.fillStyle = look.ink; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  for (const x of ls) { c.fillText(x, m, y); y += lh; }
  { const say = [trip.o.distance ? kmText(trip.km) : '', trip.legs.length > 1 ? tallyModes(trip.o.modes) : ''].filter(Boolean).join(', '); let px = sub; for (font(c, px, 600); c.measureText(say).width > (wide ? W * .42 : W - 2 * m) && px > 24 * u; font(c, px, 600)) px *= .95; c.fillText(say, m, y - lh + sub * 1.45); }
}
const icons = {}, icon = m => icons[m] ??= new Path2D(MODES[m].icon);
const short = (c, s, w, px) => { font(c, px); while (c.measureText(s).width > w && px > 16) { px *= .95; font(c, px); } };
// Kilometres flown so far on the whole trip, counting every finished flight.
const flown = s => trip.legs.reduce((k, l, i) => k + (i < s.leg ? l.km : i === s.leg ? l.km * s.p : 0), 0);
function tally(c, W, H, t, s) {
  const u = Math.min(W, H) / 1080, k = ramp(t, trip.intro * .72, trip.intro) * (1 - ramp(t, trip.end + .1, trip.end + .6)); if (k <= 0) return null;
  const num = 66 * u, pad = 26 * u, all = Math.round(trip.km).toLocaleString('en-US'), now = Math.round(flown(s)).toLocaleString('en-US');
  font(c, num); const cell = Math.max(...[...'0123456789'].map(d => c.measureText(d).width)), comma = c.measureText(',').width, wide = x => [...x].reduce((a, q) => a + (q === ',' ? comma : cell), 0), nw = wide(all);
  font(c, 38 * u, 600); const kw = c.measureText('km').width; font(c, 29 * u, 500); const w = Math.max(nw + 12 * u + kw, c.measureText('Total distance').width) + 2 * pad, h = 128 * u, x = 48 * u, y = 48 * u - (1 - k) * 40 * u;
  c.globalAlpha = k; c.fillStyle = look.ink; c.beginPath(); c.roundRect(x, y, w, h, 16 * u); c.fill(); c.fillStyle = look.paper; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  c.fillText('Total distance', x + pad, y + 42 * u); font(c, 38 * u, 600); c.fillText('km', x + w - pad - kw, y + 102 * u);
  // every digit gets the same width, so the running number doesn't shake
  font(c, num); c.textAlign = 'center'; let q = x + w - pad - kw - 12 * u - wide(now); for (const d of now) { const cw = d === ',' ? comma : cell; c.fillText(d, q + cw / 2, y + 102 * u); q += cw; }
  return { x: x - 10 * u, y: y - 10 * u, w: w + 20 * u, h: h + 20 * u, k };
}
const closing = () => trip.o.showTitle ? trip.o.title || trip.o.route : ''; // the name shown at the end, if any
function strip(c, W, H, t, s) {
  const u = Math.min(W, H) / 1080, over = ramp(t, trip.end + .1, trip.end + .6), name = closing(), far = trip.o.distance;
  const k = ramp(t, trip.intro * .72, trip.intro) * mix(trip.o.names ? 1 : 0, name || far ? 1 : 0, over); if (k <= 0) return;
  const m = 48 * u, wide = Math.min(W - 2 * m, 1240 * u), h = 124 * u, gone = ramp(over, 0, .4), end = ramp(over, .6, 1), d = kmText(trip.km); // old text fades, the strip resizes, new text fades in
  // The closing strip holds the name, the distance or both, and is only as wide as it needs to be.
  font(c, 38 * u, 600); const lead = c.measureText('Total distance').width + 26 * u; font(c, 58 * u); const dw = c.measureText(d).width, last = name && far ? wide : Math.min(wide, 68 * u + (name ? c.measureText(name).width : lead + dw));
  const w = mix(trip.o.names ? wide : last, last, ramp(over, .3, .8)), x = (W - w) / 2, y = H - m - h + (1 - k) * 60 * u;
  c.globalAlpha = k; c.fillStyle = look.ink; c.beginPath(); c.roundRect(x, y, w, h, 16 * u); c.fill();
  c.fillStyle = look.paper; c.textBaseline = 'middle'; const cy = y + h / 2, pad = 34 * u, third = w * .25, fh = 46 * u, fg = 16 * u;
  if (gone < 1 && trip.o.names) {
    c.globalAlpha = k * (1 - gone); const i = s.turn > .5 ? s.leg + 1 : s.leg, p = s.turn > .5 ? 0 : s.p, a = trip.o.stops[i], b = trip.o.stops[i + 1], l = trip.legs[i], n = trip.legs.length;
    const fa = flag(c, a.iso, x + pad, cy - fh / 2, fh), fb = flag(c, b.iso, x + w - pad - fh * 4 / 3, cy - fh / 2, fh), la = fa ? fa + fg : 0, lb = fb ? fb + fg : 0;
    c.fillStyle = look.paper; c.textAlign = 'left'; short(c, a.name, third, 50 * u); c.fillText(a.name, x + pad + la, cy); const lw = Math.min(third, c.measureText(a.name).width);
    c.textAlign = 'right'; short(c, b.name, third, 50 * u); c.fillText(b.name, x + w - pad - lb, cy); const rw = Math.min(third, c.measureText(b.name).width);
    const x0 = x + pad + la + lw + 32 * u, x1 = x + w - pad - lb - rw - 32 * u, ly = n > 1 ? cy + 24 * u : cy, px = mix(x0, x1, p);
    c.lineWidth = 5 * u; c.lineCap = 'round'; c.strokeStyle = look.paper; c.globalAlpha *= .35; c.beginPath(); c.moveTo(x0, ly); c.lineTo(x1, ly); c.stroke(); c.globalAlpha = k * (1 - gone);
    c.strokeStyle = look.hot; c.beginPath(); c.moveTo(x0, ly); c.lineTo(px, ly); c.stroke(); c.fillStyle = look.ink; c.beginPath(); c.arc(px, ly, 27 * u, 0, 7); c.fill(); c.save(); c.translate(px, ly); if (l.mode === 'plane') c.rotate(Math.PI / 2); c.scale(1.9 * u, 1.9 * u); c.translate(-12, -12); c.fillStyle = look.hot; c.fill(icon(l.mode), 'evenodd'); c.restore();
    if (n > 1) {
      c.fillStyle = look.paper; c.textAlign = 'center'; const full = `${trip.o.modes.every(q => q === 'plane') ? 'Flight' : 'Leg'} ${i + 1} of ${n}` + (far ? `, ${kmText(l.km * p)}` : ''); let fs = 38 * u;
      for (font(c, fs, 600); c.measureText(full).width > x1 - x0 && fs > 26 * u; font(c, fs, 600)) fs *= .95; c.fillText(c.measureText(full).width > x1 - x0 ? `${i + 1} of ${n}` : full, (x0 + x1) / 2, cy - 14 * u);
    }
  }
  if (end > 0) {
    c.globalAlpha = k * end; c.fillStyle = look.paper;
    if (far) { c.textAlign = 'right'; font(c, 58 * u); c.fillText(d, x + w - pad, cy); }
    c.textAlign = 'left'; if (name) { short(c, name, w - 2 * pad + 1 - (far ? dw + 40 * u : 0), 58 * u); c.fillText(name, x + pad, cy); } else if (far) { font(c, 38 * u, 600); c.fillText('Total distance', x + pad, cy + 2 * u); }
  }
}
/** When a stop's photos are on screen, or undefined. */
F.photoAt = i => trip?.time.stays.find(s => s.stop === i);
/** Measure the labels again, after a font arrives. */
F.relabel = () => { placed = null; };
