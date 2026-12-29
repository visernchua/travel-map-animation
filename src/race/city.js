/* The ground under a race: a city with its streets, lakes and buildings, a hill, or (for a route recorded anywhere else) a plain sheet shaped by the heights in the recording. */
import * as K from '../globe.js';
import * as B from '../trek/ground.js';
const { THREE, V, clamp } = K, UNIT = 30000;
export const LOOK = { paper: '#f4ead0', green: '#bcd58e', wood: '#8fbb74', water: '#2b87a0', street: '#fffdf6', road: '#ffffff', main: '#ffe9ae', motorway: '#ffc65c', edge: '#cbb98f', roof: [1, .985, .94], wall: [.86, .8, .69] };
const base = { every: 1e6, side: '#6d5a3c', trail: '#1546b8', casing: '#ffffff', paper: '#ffffff', ink: '#17181c' };

/** The shapes of a city: [{ kind, extra, pts: [[x, y] 0-1] }]. kind: 1 green, 2 wood, 3 water, 4 island, 5 river, 10-13 roads from wide to narrow, 20 building (extra: its height in m). */
async function shapes(d) {
  if (d.shapes) return d.shapes; const raw = new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(d.map), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), n = d.count, q = i => (raw[i] | raw[i + n] << 8) << 16 >> 16, out = []; delete d.map;
  for (let i = 0; i < n;) { const kind = q(i), m = q(i + 1), extra = q(i + 2); let x = q(i + 3), y = q(i + 4); const pts = [[x / UNIT, y / UNIT]]; i += 5; for (let k = 1; k < m; k++, i += 2) { x += q(i); y += q(i + 1); pts.push([x / UNIT, y / UNIT]); } out.push({ kind, extra, pts }); } return d.shapes = out;
}
function paint(d, list) { // the map that lies on the ground
  const [w, h] = d.km, W = 3072, H = Math.round(W * h / w), c = document.createElement('canvas'), x = c.getContext('2d'), m = W / w / 1000; c.width = W; c.height = H; x.fillStyle = LOOK.paper; x.fillRect(0, 0, W, H); x.lineCap = x.lineJoin = 'round';
  const line = (s, shut) => { x.beginPath(); for (const p of s.pts) x.lineTo(p[0] * W, p[1] * H); if (shut) x.closePath(); }, area = (kind, color) => { x.fillStyle = color; for (const s of list) if (s.kind === kind) { line(s, true); x.fill(); } }, road = (kind, color, wide) => { x.strokeStyle = color; x.lineWidth = wide * m; for (const s of list) if (s.kind === kind) { line(s); x.stroke(); } };
  area(2, LOOK.wood); area(1, LOOK.green); area(3, LOOK.water); area(4, LOOK.green); x.strokeStyle = LOOK.water; for (const s of list) if (s.kind === 5) { x.lineWidth = (s.extra === 3 ? 34 : 15) * m; line(s); x.stroke(); }
  road(13, LOOK.edge, 17); road(12, LOOK.edge, 27); road(11, LOOK.edge, 38); road(10, LOOK.edge, 46); road(13, LOOK.street, 11); road(12, LOOK.road, 19); road(11, LOOK.main, 28); road(10, LOOK.motorway, 34); return c;
}
function raise(g, d, list, ex) { // the buildings, as plain card models
  const p = [], n = [], put = (x, y, z, h, a, b, c) => { p.push(x, y, z, h); n.push(a, b, c); }; for (const s of list) {
    if (s.kind !== 20) continue; const q = s.pts.map(([x, y]) => [(x - .5) * g.w, (y - .5) * g.l]); let area = 0, cx = 0, cz = 0; q.forEach(([x, z], i) => { const [a, b] = q[(i + 1) % q.length]; area += x * b - a * z; cx += x / q.length; cz += z / q.length; }); if (Math.abs(cx) > g.w * .497 || Math.abs(cz) > g.l * .497) continue; if (area < 0) q.reverse(); const y = g.hAt(cx, cz), h = s.extra;
    q.forEach(([x, z], i) => { const [a, b] = q[(i + 1) % q.length], l = Math.hypot(a - x, b - z) || 1, nx = (b - z) / l, nz = -(a - x) / l; put(x, y, z, 0, nx, 0, nz); put(a, y, b, h, nx, 0, nz); put(a, y, b, 0, nx, 0, nz); put(x, y, z, 0, nx, 0, nz); put(x, y, z, h, nx, 0, nz); put(a, y, b, h, nx, 0, nz); });
    const v = q.map(([x, z]) => new THREE.Vector2(x, z)); for (const t of THREE.ShapeUtils.triangulateShape(v, [])) for (const i of t) put(q[i][0], y, q[i][1], h, 0, 1, 0);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p.filter((_, i) => i % 4 < 3), 3)); geo.setAttribute('up', new THREE.Float32BufferAttribute(p.filter((_, i) => i % 4 === 3), 1)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); const U = g.U, mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { rise: U.rise, ky: U.ky, low: U.low, sun: U.sun, amb: U.amb, beam: U.beam, kh: { value: g.S / 1000 * ex }, roof: { value: new V(...LOOK.roof) }, wall: { value: new V(...LOOK.wall) } },
    vertexShader: 'uniform float rise,ky,low,kh;attribute float up;varying vec3 n;varying float h;void main(){n=normal;h=up;gl_Position=projectionMatrix*viewMatrix*vec4(position.x,((position.y-low)*ky+up*kh)*rise,position.z,1.);}',
    fragmentShader: 'precision highp float;uniform vec3 sun,amb,beam,roof,wall;varying vec3 n;varying float h;void main(){float top=step(.5,n.y);vec3 c=mix(wall*mix(.8,1.06,clamp(h/160.,0.,1.)),roof,top);gl_FragColor=vec4(c*(amb+beam*(.25+.75*max(dot(normalize(n),normalize(sun)),0.))),1.);}' })); mesh.frustumCulled = false; g.group.add(mesh);
}

const AREAS = {}, made = new Map();
/** Read the ready-made areas once: ids of files in public/data/race/. */
export async function loadAreas(ids) { await Promise.all(ids.map(async id => { if (AREAS[id]) return; const d = await B.loadGround('race/' + id); if (d.map) await shapes(d); AREAS[id] = d; })); }
const HILL = { every: 25, side: '#4b3a22', trail: '#ffd23c', casing: '#2b1d0c', ex: 1.35, tints: [[0, '#dfe0a0'], [120, '#a9c873'], [260, '#6fa858'], [420, '#3f8a4e'], [620, '#2c6f49'], [900, '#5e8a63'], [1500, '#8b9180'], [3000, '#d8d5cc']] };
const ALPS = { ...HILL, every: 100, ex: 1.1, side: '#3f4a44', snow: 2650, tints: [[500, '#6ea955'], [1000, '#8dbb5e'], [1600, '#b7c56c'], [2100, '#c6b684'], [2600, '#a39d98'], [3200, '#9aa0ad'], [4200, '#cfd6e2']] };
/** The area a route fits into, or null. */
/** Is this area drawn from OpenStreetMap? */
export const mapped = id => !!AREAS[id]?.shapes;
export const areaOf = r => Object.keys(AREAS).find(id => { const b = AREAS[id].box, n = r.lat.length; let out = 0; for (let i = 0; i < n; i++) if (r.lat[i] < b[0] || r.lat[i] > b[1] || r.lon[i] < b[2] || r.lon[i] > b[3]) out++; return out <= n * .02; }) || null;
function plain(r, kind) { // no map for this place: a sheet as large as the route, shaped by its own heights
  let [a, b, c, e] = [Math.min(...r.lat), Math.max(...r.lat), Math.min(...r.lon), Math.max(...r.lon)]; const kx = Math.cos((a + b) / 2 * K.rad) * 111.32, side = Math.max((b - a) * 110.95, (e - c) * kx, .6) * 1.28, my = Math.max(((b - a) * 110.95) * 1.3, side * .72) / 110.95 / 2, mx = Math.max((e - c) * kx * 1.3, side * .72) / kx / 2, la = (a + b) / 2, lo = (c + e) / 2, box = [la - my, la + my, lo - mx, lo + mx], n = 110, heights = new Float32Array(n * n), step = Math.max(1, Math.floor(r.lat.length / 170)), P = []; for (let i = 0; i < r.lat.length; i += step) P.push([(r.lon[i] - lo) * kx, (r.lat[i] - la) * 110.95, r.ele ? r.ele[i] : 0]);
  const soft = (side * .035) ** 2; for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) { const x = (i / (n - 1) - .5) * 2 * mx * kx, y = (.5 - j / (n - 1)) * 2 * my * 110.95; let s = 0, w = 0; for (const p of P) { const q = 1 / ((x - p[0]) ** 2 + (y - p[1]) ** 2 + soft) ** 1.4; s += p[2] * q; w += q; } heights[o] = Math.max(1, s / w); }
  let low = Infinity, high = -Infinity; for (const v of heights) { low = Math.min(low, v); high = Math.max(high, v); } if (high - low < 30) high = low + 30; const d = { box, n: [n, n], km: [2 * mx * kx, 2 * my * 110.95], low, high, step: 1, water: [], heights }; if (kind === 'trail') return { d, look: HILL };
  const s = document.createElement('canvas'), x = s.getContext('2d'); s.width = 1024; s.height = Math.round(1024 * d.km[1] / d.km[0]); x.fillStyle = LOOK.paper; x.fillRect(0, 0, s.width, s.height); x.strokeStyle = '#e0d2ab'; x.lineWidth = 3; const px = s.width / d.km[0], every = d.km[0] > 25 ? 5 : 1; for (let k = 0; k * every * px < s.width; k++) { x.beginPath(); x.moveTo(k * every * px, 0); x.lineTo(k * every * px, s.height); x.stroke(); } for (let k = 0; k * every * px < s.height; k++) { x.beginPath(); x.moveTo(0, k * every * px); x.lineTo(s.width, k * every * px); x.stroke(); } return { d, look: { ...base, skin: s, tints: [[0, LOOK.paper], [1, LOOK.paper]], ex: 2 } };
}
/** The block for a race with a route: { g, track, km, high, low }. Built once for each area or recording. r.route: { id, lat, lon, ele, km, area }. */
export function stage(r) {
  const R = r.route, key = R.area || R.id; let q = made.get(key); if (!q) { if (R.area) { const d = AREAS[R.area]; if (d.shapes) { const g = B.build({ ...base, skin: paint(d, d.shapes), tints: [[0, LOOK.paper], [1, LOOK.paper]], ex: .8 }, d); raise(g, d, d.shapes, 1.6); q = { g }; } else q = { g: B.build(d.high > 1800 ? ALPS : HILL, d) }; } else { const s = plain(R, r.kind); q = { g: B.build(s.look, s.d) }; } q.tracks = new Map(); made.set(key, q); }
  if (!q.tracks.has(R.id)) { const g = q.g, path = [], along = []; let m = 0; R.lat.forEach((la, i) => { const [x, z] = g.fromLatLon(la, R.lon[i]); if (i) m += Math.max(.01, 111200 * Math.hypot(la - R.lat[i - 1], (R.lon[i] - R.lon[i - 1]) * Math.cos(la * K.rad))); path.push([x, g.hAt(clamp(x, -g.w / 2, g.w / 2), clamp(z, -g.l / 2, g.l / 2)), z]); along.push(m); }); const t = B.addTrack(g, path, along); q.tracks.set(R.id, { t, d: { alt: R.ele || path.map(p => p[1]), along }, far: m }); }
  const w = q.tracks.get(R.id); return { g: q.g, track: w.t, bars: w };
}
/** Forget the blocks of recordings that are no longer used. keep: a list of route ids. */
export function tidy(keep) { for (const [key, q] of made) if (!AREAS[key] && !keep.includes(key)) { B.drop(q.g); made.delete(key); } }

/* ---------- the runner ---------- */
const flat = c => new THREE.MeshLambertMaterial({ color: c });
export const runner = (() => {
  const g = new THREE.Group(), skin = flat('#c08457'), top = flat('#ffd23c'), short = flat('#1a2a4a'), shoe = flat('#f2442c'), hair = flat('#221713'), card = flat('#ffffff'), P = {}; g.userData.extra = true; g.visible = false; const add = (geo, mat, x, y, z, to = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m; }, hinge = (x, y, z, to = g) => { const h = new THREE.Group(); h.position.set(x, y, z); to.add(h); return h; };
  const body = P.body = hinge(0, .5, 0); body.rotation.x = .14; add(new THREE.CapsuleGeometry(.115, .2, 6, 14), top, 0, .17, 0, body); add(new THREE.CapsuleGeometry(.112, .05, 6, 14), short, 0, .015, 0, body); add(new THREE.BoxGeometry(.15, .11, .01), card, 0, .17, .115, body); add(new THREE.BoxGeometry(.15, .11, .01), card, 0, .17, -.115, body); add(new THREE.SphereGeometry(.092, 20, 14), skin, 0, .43, .015, body); add(new THREE.SphereGeometry(.097, 20, 12, 0, 7, 0, 1.5), hair, 0, .442, .004, body);
  for (const [k, x] of [['L', -.07], ['R', .07]]) { const h = P['thigh' + k] = hinge(x, .5, 0); add(new THREE.CapsuleGeometry(.056, .15, 4, 10), skin, 0, -.11, 0, h); add(new THREE.CylinderGeometry(.066, .072, .11, 12), short, 0, -.045, 0, h); const s = P['shin' + k] = hinge(0, -.235, 0, h); add(new THREE.CapsuleGeometry(.042, .16, 4, 10), skin, 0, -.1, 0, s); add(new THREE.BoxGeometry(.075, .055, .17), shoe, 0, -.215, .03, s); }
  for (const [k, x] of [['L', -.15], ['R', .15]]) { const h = P['arm' + k] = hinge(x, .28, 0, body); add(new THREE.CapsuleGeometry(.036, .11, 4, 8), skin, 0, -.075, 0, h); const s = hinge(0, -.15, 0, h); s.rotation.x = -1.7; add(new THREE.CapsuleGeometry(.032, .1, 4, 8), skin, 0, -.07, 0, s); } B.front.add(g); return Object.assign(g, { P });
})();
/** Set the running pose. phase: radians, go: 0 standing to 1 running. */
export function stride(phase, go) { const P = runner.P, s = Math.sin(phase), c = Math.cos(phase); P.thighL.rotation.x = -s * .85 * go; P.thighR.rotation.x = s * .85 * go; P.shinL.rotation.x = (.25 + .95 * Math.max(0, c)) * go; P.shinR.rotation.x = (.25 + .95 * Math.max(0, -c)) * go; P.armL.rotation.x = s * .8 * go; P.armR.rotation.x = -s * .8 * go; P.body.rotation.x = .14 * go; return Math.abs(c) * .045 * go; }
