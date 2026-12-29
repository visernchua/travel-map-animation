/* The globe: raised continents, legs, pins, vehicles, lights and camera. Everything here is a tool; what happens when is up to each film.
   Units: the sphere has radius 1. Directions are unit THREE.Vector3; ll(lat, lon) makes one. Colours are CSS hex strings. */
import * as THREE from 'three';
import * as topojson from 'topojson-client';
import { makePaths } from './paths.js';
import { buildVehicles, paints } from './vehicles.js';
export { THREE };

export const V = THREE.Vector3, rad = Math.PI / 180, TOP = 1.012; // TOP: height of the land
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, x) => a + (b - a) * x;
export const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** 0 before a, 1 after b, eased between. */
export const ramp = (x, a, b) => smooth((x - a) / (b - a));
export const ll = (lat, lon, r = 1) => { const a = lat * rad, b = lon * rad, c = Math.cos(a) * r; return new V(c * Math.sin(b), Math.sin(a) * r, c * Math.cos(b)); };
export const latLon = v => [Math.asin(clamp(v.y / v.length(), -1, 1)) / rad, Math.atan2(v.x, v.z) / rad];
export const slerp = (a, b, x) => { const w = a.angleTo(b); if (w < 1e-5) return a.clone(); const s = Math.sin(w); return a.clone().multiplyScalar(Math.sin((1 - x) * w) / s).addScaledVector(b, Math.sin(x * w) / s).normalize(); };
/** Mix two CSS colours, returns '#rrggbb'. */
export const blendColor = (a, b, x) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), clamp(x, 0, 1)).getHexString();

/* A look's colours. sea, grid, land (5 tints), side (cliff), border: the globe. bg, glow: behind it. ink, paper: lettering boxes and the text on them.
   route, dash: lines. hot: visited countries. plane: vehicle bodies. halo: rim of air. lights: city lights (night looks only). stage, stageInk: the page around the video. */
export const LOOKS = {
  marigold: { name: 'Marigold', stage: '#dc9410', stageInk: '#14262b', bg: '#f2a91f', glow: '#ffd469', sea: '#0f7079', grid: '#3f9198', land: ['#fbf4e2', '#f4e6c6', '#efdcb2', '#f8edd4', '#ead3a2'], side: '#c08e4a', border: '#b78f55', hot: '#f2866a', route: '#d3291b', dash: '#ffffff', ink: '#14262b', paper: '#fff6df', halo: '#ffe7a8', plane: '#ffffff' },
  toy: { name: 'Toy globe', stage: '#3f9fd0', stageInk: '#0d2b47', bg: '#6cc3ea', glow: '#c9edfb', sea: '#1f64ad', grid: '#4a86c4', land: ['#a7cf6d', '#93c25c', '#b9d880', '#86b553', '#c8dd8e'], side: '#5f8437', border: '#5f8b3a', hot: '#ffd045', route: '#ee4423', dash: '#ffffff', ink: '#0d2b47', paper: '#ffffff', halo: '#dff5ff', plane: '#ffffff' },
  blossom: { name: 'Blossom', stage: '#e58c9f', stageInk: '#3d1024', bg: '#f3a9b8', glow: '#fdd9df', sea: '#fdf0ec', grid: '#f0cfcb', land: ['#dd6b86', '#d65d7a', '#e47c94', '#cf5372', '#e98ca0'], side: '#93324d', border: '#a83e5b', hot: '#7d1f42', route: '#2137b4', dash: '#5a2338', ink: '#3d1024', paper: '#fff4f2', halo: '#ffffff', plane: '#ffffff' },
  plaster: { name: 'Plaster', stage: '#b9cfd4', stageInk: '#16222b', bg: '#cfe0e3', glow: '#f2f8f8', sea: '#bfd3d8', grid: '#a9c2c8', land: ['#fffaf0', '#faf4e8', '#f6efe1', '#fdf7ec', '#f3ecdd'], side: '#b5a98f', border: '#cbbfa8', hot: '#e0452b', route: '#e0452b', dash: '#ffffff', ink: '#16222b', paper: '#ffffff', halo: '#ffffff', plane: '#ffffff' },
  midnight: { name: 'Midnight', stage: '#03181d', stageInk: '#f6ecd2', bg: '#06272e', glow: '#13525a', sea: '#0b4851', grid: '#1f626a', land: ['#2f807b', '#2a7672', '#358a83', '#256c69', '#3b938b'], side: '#124a4f', border: '#64aea4', hot: '#f08a6c', route: '#ff6b4a', dash: '#f6ecd2', ink: '#f6ecd2', paper: '#06272e', halo: '#58c4b9', plane: '#fff8e8', lights: '#ffe9b0' },
};

/* ---------- state ---------- */
/** flags: the flag sheet (set by the shell). cam: the camera. canvas: the WebGL canvas. */
export const G = { ready: false, flags: null, cam: null, scene: null, canvas: null, look: LOOKS.marigold };
let gl, scene, cam, sun, hemi, sea, land, walls, borders, grid, haze, halo, clouds, lights, landGeo, parts = [], countries, paths = null;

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
function dot() { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 3, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(.45, '#fffc'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); }/** The material of a drawn line. p: how much is drawn, the rest is dashed (or hidden when dashes is false). Uniforms: r thickness, a colour, b dash colour, n dashes, o opacity. */
const tubeMat = kind => new THREE.ShaderMaterial({ transparent: true, side: kind === 'edge' ? THREE.BackSide : THREE.FrontSide, depthWrite: kind !== 'shade', uniforms: { r: { value: .003 }, drop: { value: 0 }, p: { value: 0 }, n: { value: 40 }, dashes: { value: 1 }, o: { value: 1 }, a: { value: new THREE.Color() }, b: { value: new THREE.Color() } },
  vertexShader: 'uniform float r,drop;attribute float wet;varying float u;varying vec3 m;void main(){u=uv.x;m=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position*(1.-drop*wet)+normal*r,1.);}',
  fragmentShader: kind === 'shade' ? 'uniform float p,o;varying float u;void main(){if(u>p)discard;gl_FragColor=vec4(0.,.03,.04,.3*o);}'
    : kind === 'edge' ? 'uniform float p,o;uniform vec3 a;varying float u;void main(){if(u>p)discard;gl_FragColor=vec4(a,o);\n#include <colorspace_fragment>\n}'
    : 'uniform float p,n,dashes,o;uniform vec3 a,b;varying float u;varying vec3 m;void main(){float k=.82+.18*m.y;if(u>p){if(dashes<.5||fract(u*n)>.5)discard;gl_FragColor=vec4(b*k,.9*o);}else gl_FragColor=vec4(a*k,o);\n#include <colorspace_fragment>\n}' });

/** Build the globe once. world: world.json, rows: cities.json. */
export function init(world, rows) {
  gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  gl.setPixelRatio(1); gl.setClearAlpha(0); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  G.gl = gl; scene = G.scene = new THREE.Scene(); cam = G.cam = new THREE.PerspectiveCamera(32, 1, .01, 20); G.canvas = gl.domElement;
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
  scene.add(sea, grid, halo, haze); buildLand(world);
  const lg = new THREE.BufferGeometry(); attr(lg, 'position', rows.slice(0, 2200).flatMap(c => { const v = ll(c[2], c[3], TOP + .002); return [v.x, v.y, v.z]; }));
  lights = new THREE.Points(lg, new THREE.PointsMaterial({ size: .0055, transparent: true, depthWrite: false, map: dot() })); scene.add(lights);
  Object.assign(G, { ready: true, sea, grid, haze, halo, land, walls, borders, sun, hemi }); paint(LOOKS.marigold);
}
/** Recolour the globe. Cheap enough for a change of look, too slow for every frame. */
export function paint(L) {
  G.look = L; const col = landGeo.attributes.color, tints = L.land.map(c => new THREE.Color(c));
  for (const p of parts) { const c = tints[p.tint]; for (let i = p.start; i < p.start + p.count; i++) col.setXYZ(i, c.r, c.g, c.b); }
  col.needsUpdate = true;
  walls.material.color.set(L.side); borders.material.color.set(L.border); sea.material.color.set(L.sea); grid.material.color.set(L.grid);
  haze.material.uniforms.c.value.set(L.halo); halo.material.uniforms.c.value.set(L.halo);
  paints.white.color.set(L.plane); paints.accent.color.set(L.route); paints.foam.opacity = L.lights ? .3 : .55; sea.material.specular.set(L.lights ? '#0c2a2e' : '#33383a'); lights.visible = !!L.lights; if (L.lights) lights.material.color.set(L.lights);
  hemi.intensity = L.lights ? 1.15 : 1.55; sun.intensity = L.lights ? 1.8 : 2.35;
}
/** An empty group in the scene. Pass the old one to throw it away first. */
export function newGroup(old) { if (old) { scene.remove(old); old.traverse(x => { x.geometry?.dispose(); if (x.material && !x.material.keep) x.material.dispose(); }); } const g = new THREE.Group(); scene.add(g); return g; }

/* ---------- countries ---------- */
const at = new Map();
/** The index of the country a city is in, or -1. Remembered, since looking it up is slow. */
export function countryOf(c) { const k = c.lat + ',' + c.lon; if (!at.has(k)) at.set(k, countryAt(c.lat, c.lon)); return at.get(k); }
export const countryCount = () => countries.length;
/** Country i's name and its outline: a list of polygons, each a list of rings of [lon, lat] (the first is the shore, the rest are holes). */
export const countryInfo = i => ({ name: countries[i].properties?.name, shape: polys(countries[i]) });
/** A raised copy of country i, to colour in. Returns { g, set(colour, amount 0-1, lift 0-1, d) }: call set each frame; d is the camera distance. */
export function makeLift(i, group) {
  const q = parts[i], geo = new THREE.BufferGeometry(); for (const n of ['position', 'normal']) attr(geo, n, landGeo.attributes[n].array.slice(q.start * 3, (q.start + q.count) * 3));
  const top = new THREE.Mesh(geo, new THREE.MeshLambertMaterial()), side = new THREE.Mesh(wallGeo(polys(countries[i]).flat()), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), g = new THREE.Group();
  g.add(top, side); for (const m of [top, side]) m.castShadow = m.receiveShadow = true; group.add(g); const c = new THREE.Color(), b = new THREE.Color();
  return { g, top, side, i, set(color, amount, lift = amount, d = 1) {
    g.visible = amount > 0 || lift > 0; g.scale.setScalar(1.0004 + .006 * lift * clamp(d / 1.15, .2, 1)); c.set(color);
    top.material.color.set(G.look.land[q.tint]).lerp(c, amount); side.material.color.set(G.look.side).lerp(b.copy(c).multiplyScalar(.55), amount);
  } };
}

/* ---------- legs ---------- */
class Line extends THREE.Curve { // a leg's line, drawn at height h(x) above the ground
  constructor(dir, h) { super(); Object.assign(this, { dir, h }); }
  getPoint(x) { return this.dir(x).multiplyScalar(this.h(x)); }
  getUtoTmapping(u) { return u; } // keep the drawn line in step with the vehicle
}
const vecs = p => p.map(q => new V(...q));
function tubeGeo(line, dry, seg, sides) {
  const g = new THREE.TubeGeometry(line, seg, 0, sides), wet = new Float32Array((seg + 1) * (sides + 1));
  for (let i = 0; i <= seg; i++) wet.fill(1 - dry(i / seg), i * (sides + 1), (i + 1) * (sides + 1)); attr(g, 'wet', wet, 1);
  return g;
}
const minTan = Math.tan(16 * rad);
/** Up on screen: north, as seen from above direction f. */
export const north = f => new V(0, 1, 0).addScaledVector(f, -f.y).normalize();
/** Camera distance that shows an angle a (radians) from the centre, filling k of the half frame. */
export const fit = (a, k = .7) => clamp(Math.sin(Math.min(a, 1.35)) / (k * minTan) - (1 - Math.cos(Math.min(a, 1.35))), .22, 3.5);
/** The angle from the centre of view to the edge of the frame's shorter side, at camera distance d. */
export const seenAngle = d => Math.asin(Math.min(.95, minTan * d));
export function findPath(mode, a, b) { paths ??= makePaths(countries.flatMap(polys)); return paths(mode, a, b); }

/** Turn [{ from, to, mode }] (cities) into legs on the globe, added to group. A route travelled twice, or both ways, bows aside each time so the lines stay apart.
    Each leg: a, b (directions), w (angle), km, mode, dir(x) → direction at x 0-1, soft(x): the same without its wiggles, for a camera, rise(x) → height, dry(x) → 1 on land, 0 at sea, mid, reach (angle from mid to its farthest point), near, some (25 points),
    line, edge, under: meshes, side (-1/1, for stereo sound), inland ([km, km] a ship must cover on land). Use drawLeg() and drive() each frame. */
export function makeLegs(list, group, { route = G.look.route, dash = G.look.dash, edge = null } = {}) {
  const P = list.map(l => [ll(l.from.lat, l.from.lon), ll(l.to.lat, l.to.lon)]), eq = (p, q) => p.angleTo(q) < 1e-4;
  return list.map((o, i) => {
    const a = P[i][0]; let b = P[i][1]; if (a.angleTo(b) > 3.12) b = b.clone().add(new V(.03, .02, .01)).normalize();
    const pair = j => eq(P[j][0], a) && eq(P[j][1], P[i][1]) ? 1 : eq(P[j][1], a) && eq(P[j][0], P[i][1]) ? -1 : 0, again = P.filter((_, j) => j < i && pair(j) === 1).length, shared = P.some((_, j) => j !== i && pair(j));
    const mode = o.mode || 'plane', fly = mode === 'plane', path = fly ? null : findPath(mode, o.from, o.to), w = path ? path.len : a.angleTo(b), h = fly ? clamp(w * .16, .01, .34) : 0;
    let dir, dry = () => 1;
    if (fly) { const side = b.clone().cross(a).normalize(), bow = shared ? Math.min(w * .075, .09) * (1 + again * .9) : 0; dir = x => slerp(a, b, x).addScaledVector(side, bow * Math.sin(Math.PI * x)).normalize(); }
    else {
      const q = vecs(path.pts), n = q.length - 1, lane = shared ? Math.min(w * .02, .006) * (1 + again * .9) : 0;
      const on = x => { const k = clamp(x, 0, 1) * n, j = Math.min(n - 1, k | 0); return q[j].clone().lerp(q[j + 1], k - j).normalize(); };
      dir = x => { const p = on(x); if (!lane) return p; const f = on(x + .01).sub(on(x - .01)); return p.addScaledVector(f.cross(p).normalize(), lane * Math.min(1, x * 9, (1 - x) * 9)).normalize(); };
      if (mode === 'ship') dry = x => { const k = clamp(x, 0, 1) * n, j = Math.min(n - 1, k | 0); return mix(path.dry[j], path.dry[j + 1], k - j); };
    }
    const seg = Math.ceil(clamp(w * 160, 60, 420)), rise = x => TOP + .003 + h * Math.sin(Math.PI * x), geo = tubeGeo(new Line(dir, rise), dry, seg, 10), mesh = (g, kind) => { const m = new THREE.Mesh(g, tubeMat(kind)); m.frustumCulled = false; group.add(m); return m; };
    const under = fly ? mesh(tubeGeo(new Line(dir, () => TOP + .0016), dry, seg, 6), 'shade') : null, rim = edge ? mesh(geo, 'edge') : null, line = mesh(geo, 'line'); if (rim) rim.material.uniforms.a.value.set(edge);
    line.material.uniforms.a.value.set(o.color || route); line.material.uniforms.b.value.set(dash); line.material.uniforms.n.value = Math.round(clamp(w * 34, 14, 70));
    const some = Array.from({ length: 25 }, (_, k) => dir(k / 24)), mid = fly ? slerp(a, b, .5) : some.reduce((s, q) => s.add(q), new V()).normalize(), reach = Math.max(...some.map(q => q.angleTo(mid))), span = fly ? w : Math.max(...some.map(q => q.angleTo(a)));
    const soft = fly ? x => slerp(a, b, x) : x => { const s = new V(); for (let k = -3; k <= 3; k++) s.add(dir(clamp(x + k * .025, 0, 1))); return s.normalize(); };
    return { ...o, mode, a, b, w, h, km: w * 6371, dir, soft, dry, rise, some, mid, reach, near: clamp(span * 1.2, fly ? .17 : .12, 1.65), line, under, edge: rim, side: Math.sign(b.dot(new V(0, 1, 0).cross(a))) || 1, inland: path?.inland };
  });
}
/** Show leg l drawn up to p (0-1). d: camera distance. dashes: show the rest dashed. thick: 1 is normal. opacity 0-1. visible false hides it. */
export function drawLeg(l, p, d, { dashes = false, thick = 1, opacity = 1, visible = true } = {}) {
  const r = .0027 * Math.pow(d, .8) * thick, drop = (TOP - levelAt(d)) / TOP;
  for (const [m, k] of [[l.line, 1], [l.edge, 1.75], [l.under, .9]]) if (m) { m.visible = visible && opacity > 0 && (p > 0 || dashes && m === l.line); const u = m.material.uniforms; u.p.value = p >= 1 ? 1.01 : p; u.r.value = r * k; u.drop.value = drop; u.dashes.value = dashes ? 1 : 0; u.o.value = opacity; }
}

/* ---------- pins ---------- */
/** A pin standing at a city. Each frame: pin.set(d, on) where on is 0-1 (a little over 1 while it pops). Returns { p, g, s: city, set, head(): its top }. */
export function makePin(city, group, { color = G.look.route, stem = G.look.plane, size = 1 } = {}) {
  const p = ll(city.lat, city.lon), g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color }), w = new THREE.MeshLambertMaterial({ color: stem });
  const parts = [new THREE.Mesh(new THREE.CylinderGeometry(.045, .03, 1, 10).translate(0, .5, 0), w), new THREE.Mesh(new THREE.SphereGeometry(.24, 24, 16).translate(0, 1.1, 0), m), new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .05, 24), m)];
  for (const x of parts) { x.castShadow = true; g.add(x); } g.quaternion.setFromUnitVectors(new V(0, 1, 0), p); g.position.copy(p).multiplyScalar(TOP); group.add(g); let tall = .035;
  return { p, g, s: city, color: m.color, set(d, on = 1) { tall = pinHeight(d) * size; g.visible = on > 0; g.scale.set(tall, tall * Math.max(.01, on), tall); }, head: (on = 1) => p.clone().multiplyScalar(TOP + tall * 1.35 * Math.min(1, on)) };
}
export const pinHeight = d => .035 * Math.pow(d, .85);
/** 0 → 1 with a small overshoot, for things that pop in at t0. */
export const pop = (t, t0, len = .55) => { const x = clamp((t - t0) / len, 0, 1); return x <= 0 ? 0 : 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2); };
/** 1 while a pin is on the near side of the globe, 0 behind the horizon. Call after aim(). */
export const facing = (p, d) => smooth((Math.acos(TOP / cam.position.length()) + Math.acos(TOP / (TOP + pinHeight(d) * 1.2)) - p.angleTo(cam.position)) / .05);

/* ---------- vehicles ---------- */
/** One of each vehicle, with its own accent and body colours, so two travellers can move at once. */
export function newFleet({ accent = G.look.route, body = G.look.plane } = {}) {
  const f = buildVehicles(), own = { accent: paints.accent.clone(), white: paints.white.clone() }; own.accent.color.set(accent); own.white.color.set(body);
  for (const v of Object.values(f)) for (const p of v.parts) { p.traverse(x => { if (x.material === paints.accent) x.material = own.accent; else if (x.material === paints.white) x.material = own.white; }); p.visible = false; scene.add(p); }
  return { ...f, paint: own, hide() { for (const v of Object.values(f)) for (const p of v.parts) p.visible = false; }, remove() { for (const v of Object.values(f)) for (const p of v.parts) scene.remove(p); } };
}
/** Put a fleet's vehicle on leg l at p (0-1), nose first. grow 0-1 scales it. t is the time, for a little sway. swing: [next leg, 0-1] turns the nose towards the next leg. Call fleet.hide() first each frame. */
export function drive(fleet, l, p, grow, d, t, swing) {
  const level = levelAt(d), v = fleet[l.mode], big = .112 * v.size * Math.pow(l.near, .4) * Math.pow(d, .6), step = v.gap ? v.gap * big / l.w : 0, place = x => { const k = l.dry(x); return l.dir(x).multiplyScalar(l.rise(x) - (TOP - level) * (1 - k)); };
  const head = (g, x) => { const e = .004; return g.dir(Math.min(1, x + e)).multiplyScalar(g.rise(Math.min(1, x + e))).sub(g.dir(Math.max(0, x - e)).multiplyScalar(g.rise(Math.max(0, x - e)))).normalize(); };
  v.parts.forEach((part, i) => {
    const x = p - i * step, size = big * grow * clamp(1 + x / (step || 1), 0, 1); if (size <= 0) return;
    const at = place(Math.max(0, x)), nose = head(l, clamp(x, 0, 1));
    if (swing) { const nx = head(swing[0], 0); if (nose.angleTo(nx) < 3.1) nose.copy(slerp(nose, nx, swing[1])); else if (swing[1] > .5) nose.copy(nx); }
    const up = at.clone().normalize(); up.addScaledVector(nose, -up.dot(nose)).normalize();
    part.visible = true; part.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(nose), up, nose)); part.scale.setScalar(size);
    if (l.mode === 'plane') part.rotateZ(Math.sin(t * 1.7) * .07 * Math.sin(Math.PI * p)); else if (l.mode === 'ship') { part.rotateZ(Math.sin(t * 2.1) * .05); part.rotateX(Math.sin(t * 1.6 + 1) * .03); }
    part.position.copy(at).addScaledVector(up, size * (l.mode === 'plane' ? .05 : 0) - .002);
  });
}

/* ---------- clouds ---------- */
/** Puffs scattered over the globe, kept off the given points. size about .007 (close trips) to .045 (world trips). big: how far from the route they gather; keep: how close they may come. */
export function puffs(path, size = .03, big = size * 20, keep = size * 2.6) {
  if (clouds) { scene.remove(clouds); clouds.geometry.dispose(); clouds.material.dispose(); }
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, spots = [];
  for (let k = 0; k < 900 && spots.length < 46; k++) {
    const local = k < 260 && path.length, c = local ? path[Math.floor(rnd() * path.length)] : null, p = new V(rnd() - .5, (rnd() - .5) * .9, rnd() - .5).normalize();
    if (local) p.multiplyScalar(big * (.25 + rnd() * .55)).add(c).normalize();
    if (path.every(q => q.angleTo(p) > keep) && spots.every(q => q.p.angleTo(p) > size * 3.4) && (local ? spots.length < 20 : true)) spots.push({ p, k: .7 + rnd() * .7, a: (rnd() - .5) * .7 });
  }
  const blobs = [[0, 0, 0, .55], [.6, -.06, .05, .4], [-.58, -.08, 0, .42], [.2, .02, .34, .36], [-.2, .2, -.12, .38], [1, -.14, 0, .24], [-.98, -.15, .06, .24]];
  clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshLambertMaterial({ color: G.look.lights ? '#8fc9c2' : '#ffffff', emissive: G.look.lights ? '#0a3a40' : '#4a4a48' }), spots.length * blobs.length);
  const up = new V(0, 1, 0), M = new THREE.Matrix4(), H = new THREE.Matrix4(), q = new THREE.Quaternion();
  spots.forEach((c, i) => {
    const east = up.clone().cross(c.p).normalize(); q.setFromRotationMatrix(M.makeBasis(east, c.p, east.clone().cross(c.p))).multiply(new THREE.Quaternion().setFromAxisAngle(up, c.a)); const z = size * c.k;
    H.compose(c.p.clone().multiplyScalar(TOP + size * 1.5), q, new V(z, z, z)); blobs.forEach((b, j) => { M.compose(new V(b[0], b[1], b[2]), new THREE.Quaternion(), new V(b[3], b[3] * .72, b[3])).premultiply(H); clouds.setMatrixAt(i * blobs.length + j, M); });
  });
  clouds.castShadow = true; clouds.frustumCulled = false; scene.add(clouds); return clouds;
}
/** Show or hide the clouds, and let them drift. */
export const driftClouds = (on, t) => { if (clouds) { clouds.visible = on; clouds.rotation.y = t * .004; } };

/* ---------- camera ----------
   A pose is { f: direction looked at, d: distance (about .3 for a city, 3.3 for the whole globe), tilt: 0 looks straight down, .8 leans, r: up on screen (default north), h: height looked at, ox, oy: shift of the picture as a part of the frame } */
export const blendPose = (a, b, x) => ({ f: slerp(a.f, b.f, x), d: Math.exp(mix(Math.log(a.d), Math.log(b.d), x)), tilt: mix(a.tilt || 0, b.tilt || 0, x), r: (a.r || north(a.f)).clone().lerp(b.r || north(b.f), x).normalize(), h: mix(a.h || 0, b.h || 0, x), ox: mix(a.ox || 0, b.ox || 0, x), oy: mix(a.oy || 0, b.oy || 0, x) });
/** Average a jumpy camera plan over ± span seconds, so cuts turn into glides. raw(t) returns { f, d }. Still a pure function of t. */
export function glide(raw, t, span = .6, n = 24) { // samples sit at fixed moments and only their weights change with t, so nothing steps
  const f = new V(), dt = 2 * span / n; let d = 0, W = 0; for (let k = Math.ceil((t - span) / dt); k * dt < t + span; k++) { const w = Math.cos((k * dt - t) / span * Math.PI / 2) ** 2; if (w < 1e-9) continue; const q = raw(k * dt); f.addScaledVector(q.f, w); d += Math.log(q.d) * w; W += w; }
  return { f: f.lengthSq() < 1e-6 ? raw(t).f.clone() : f.normalize(), d: Math.exp(d / W) };
}
/** Turn the view just enough to keep direction p inside `part` of the frame. */
export function keepInView(q, p, part = .6) { const a = q.f.angleTo(p); if (a < 1e-4) return q; const room = seenAngle(q.d) * part, s = room * .12, over = Math.max(0, s * Math.log1p(Math.exp(clamp((a - room) / s, -30, 30)))); return { ...q, f: slerp(q.f, p, clamp(over / a, 0, 1)) }; }
/** A pleasant lean for a camera distance: close shots lean more. */
export const lean = d => mix(.62, .16, ramp(d, .5, 3));
/** The sea stands higher in close shots, so coastlines keep toy-sized edges. */
export const levelAt = d => 1 + .012 * (1 - clamp(d / 1.15, .2, 1));
/** Point the camera, lights and shadows for a W × H frame. Returns where the middle of the view lands, { x, y } in pixels. */
export function aim(q, W, H) {
  if (gl.domElement.width !== W || gl.domElement.height !== H) gl.setSize(W, H, false);
  const r = q.r || north(q.f), tilt = q.tilt || 0, fwd = r.clone().addScaledVector(q.f, -r.dot(q.f)).normalize(), at = q.f.clone().multiplyScalar(1 + (q.h || 0)), a = W / H;
  cam.position.copy(at).addScaledVector(q.f, Math.cos(tilt) * q.d).addScaledVector(fwd, -Math.sin(tilt) * q.d);
  cam.up.copy(q.f).multiplyScalar(Math.sin(tilt)).addScaledVector(fwd, Math.cos(tilt)); cam.lookAt(at);
  cam.aspect = a; cam.fov = 2 * Math.atan(minTan / Math.min(a, 1)) / rad; cam.near = Math.max(.004, q.d * .04);
  const x = q.ox || 0, y = q.oy || 0; cam.setViewOffset(W, H, -x * W, -y * H, W, H); cam.updateMatrixWorld(true);
  const right = fwd.clone().cross(q.f); sun.target.position.copy(at); sun.position.copy(at).addScaledVector(q.f, 2.1).addScaledVector(fwd, 1.25).addScaledVector(right, -1.6);
  const s = clamp(q.d * .95, .16, 1.3), c = sun.shadow.camera; if (Math.abs(c.right - s) > 1e-6) { c.left = c.bottom = -s; c.right = c.top = s; c.near = .3; c.far = 5; c.updateProjectionMatrix(); }
  const level = levelAt(q.d); sea.scale.setScalar(level); grid.scale.setScalar(level); lights.material.size = .0062 * Math.pow(Math.min(q.d, 1.6), .75);
  return { x: W * (.5 + x), y: H * (.5 + y) };
}
/** Where a point in space lands on screen, [x, y] in pixels. Call after aim(). */
export function toScreen(p, W, H) { const v = p.clone().project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }
/** Draw the background and then the globe onto a 2D canvas. mid: from aim(). bg, glow: colours, or skip = true to draw your own background first. */
export function compose(ctx, mid, { bg = G.look.bg, glow = G.look.glow, skip = false } = {}) {
  const W = ctx.canvas.width, H = ctx.canvas.height; gl.render(scene, cam); ctx.globalAlpha = 1;
  if (!skip) { const g = ctx.createRadialGradient(mid.x, mid.y, Math.min(W, H) * .2, mid.x, mid.y, Math.max(W, H) * .62); g.addColorStop(0, glow); g.addColorStop(1, bg); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  ctx.drawImage(gl.domElement, 0, 0);
}
