/* Routes over the ground and the sea. The world is a grid of quarter-degree cells; A* finds the cheapest way across it,
   then the staircase is pulled straight and rounded. These are plausible lines for a map, not real roads, rails or shipping lanes. */
const W = 1440, H = 720, STEP = .25, rad = Math.PI / 180;
const cell = (lat, lon) => Math.min(H - 1, Math.max(0, Math.floor((90 - lat) / STEP))) * W + ((Math.floor((lon + 180) / STEP) % W) + W) % W;
const toVec = (lat, lon) => { const c = Math.cos(lat * rad); return [c * Math.sin(lon * rad), Math.sin(lat * rad), c * Math.cos(lon * rad)]; };
const toGeo = v => [Math.asin(Math.min(1, Math.max(-1, v[1]))) / rad, Math.atan2(v[0], v[2]) / rad];
const angle = (a, b) => Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
const unit = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const between = (a, b, x) => { const w = angle(a, b); if (w < 1e-7) return a; const s = Math.sin(w), p = Math.sin((1 - x) * w) / s, q = Math.sin(x * w) / s; return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q]; };
// Straits and canals that are narrower than a cell, as lon, lat.
const CHANNELS = [[[34.3, 27.3], [33.8, 27.8], [33.2, 28.5], [32.8, 29.1], [32.6, 29.6], [32.55, 29.95], [32.3, 30.6], [32.35, 31.5]], [[-80, 9.6], [-79.9, 9.3], [-79.5, 8.7]], [[25.8, 39.9], [26.4, 40.2], [27.3, 40.65], [28.8, 40.9], [29.05, 41.05], [29.3, 41.5]], [[-6.4, 35.9], [-5.6, 35.95], [-4.8, 36.05]], [[103, 1.2], [103.6, 1.12], [104.1, 1.25], [104.7, 1.3]], [[10.9, 57], [11, 56], [10.9, 55.4], [11, 54.6], [12.2, 54.5]], [[12.6, 56.2], [12.7, 55.6], [12.6, 55.1]], [[43, 13], [43.4, 12.5], [44, 12.2]], [[-3, 51.4], [-4.5, 51.3]], [[1.6, 51.3], [1.3, 50.9], [.6, 50.6]]];

/** @param polygons every land polygon as rings of [lon, lat] */
export function makePaths(polygons) {
  const land = new Uint8Array(W * H);
  for (const rings of polygons) {
    const rows = new Map();
    for (const r of rings) for (let i = 1; i < r.length; i++) {
      const [x0, y0] = r[i - 1], [x1, y1] = r[i]; if (y0 === y1) continue;
      const top = Math.max(y0, y1), low = Math.min(y0, y1);
      for (let y = Math.max(0, Math.ceil((90 - top) / STEP - .5)); y < H; y++) { const lat = 90 - (y + .5) * STEP; if (lat <= low) break; if (lat > top) continue; if (!rows.has(y)) rows.set(y, []); rows.get(y).push(x0 + (x1 - x0) * (lat - y0) / (y1 - y0)); }
    }
    for (const [y, xs] of rows) { xs.sort((a, b) => a - b); for (let i = 1; i < xs.length; i += 2) for (let x = Math.ceil((xs[i - 1] + 180) / STEP - .5); (x + .5) * STEP - 180 < xs[i]; x++) land[y * W + ((x % W) + W) % W] = 1; }
  }
  const cut = new Uint8Array(W * H);
  for (const line of CHANNELS) for (let i = 1; i < line.length; i++) { let was = null; for (let k = 0; k <= 60; k++) { const x = line[i - 1][0] + (line[i][0] - line[i - 1][0]) * k / 60, y = line[i - 1][1] + (line[i][1] - line[i - 1][1]) * k / 60; cut[cell(y, x)] = 1; if (was) cut[cell(was[1], x)] = 1; was = [x, y]; } } // corners too, so a diagonal channel stays open

  // The open ocean: everything reachable by water from the middle of the Pacific, so ships never start in a lake.
  const wet = i => !land[i] || cut[i], ocean = new Uint8Array(W * H), stack = [cell(0, -150)]; ocean[stack[0]] = 1;
  const around = (i, f) => { const y = i / W | 0, x = i % W; f(y * W + (x + 1) % W); f(y * W + (x + W - 1) % W); if (y) f(i - W); if (y < H - 1) f(i + W); };
  while (stack.length) around(stack.pop(), j => { if (!ocean[j] && wet(j)) { ocean[j] = 1; stack.push(j); } });
  // Steps from the coast, on each side of it, up to 4.
  const shore = new Uint8Array(W * H).fill(9); let edge = [];
  for (let i = 0; i < W * H; i++) around(i, j => { if (land[i] !== land[j]) shore[i] = 1; });
  for (let i = 0; i < W * H; i++) if (shore[i] === 1) edge.push(i);
  for (let d = 2; d <= 4; d++) { const next = []; for (const i of edge) around(i, j => { if (shore[j] === 9) { shore[j] = d; next.push(j); } }); edge = next; }

  const cost = { sea: new Float32Array(W * H), ground: new Float32Array(W * H) };
  for (let i = 0; i < W * H; i++) {
    const lat = 90 - ((i / W | 0) + .5) * STEP, lon = (i % W + .5) * STEP - 180;
    const ice = lat > 76 || lat < -64 ? 0 : lat > 67 && (lon < -28 || lon > 45) ? 9 : lat < -58 ? 3 : 1; // 0 is closed
    cost.sea[i] = ocean[i] ? ice * (cut[i] ? 1.2 : [0, 2.6, 1.6, 1.25, 1.1][shore[i]] || 1) : 0;
    cost.ground[i] = land[i] ? 1 : shore[i] < 4 ? 7 : 12;
  }
  const g = new Float32Array(W * H), from = new Int32Array(W * H), seen = new Uint32Array(W * H), done = new Uint32Array(W * H); let stamp = 0;
  const vec = i => toVec(90 - ((i / W | 0) + .5) * STEP, (i % W + .5) * STEP - 180);
  const rowCos = Float32Array.from({ length: H }, (_, y) => Math.cos((90 - (y + .5) * STEP) * rad));

  function astar(a, b, c) {
    stamp++; const heap = [], key = [], goal = vec(b);
    const push = (i, k) => { let n = heap.length; heap.push(i); key.push(k); while (n) { const p = n - 1 >> 1; if (key[p] <= k) break; heap[n] = heap[p]; key[n] = key[p]; n = p; } heap[n] = i; key[n] = k; };
    const pop = () => { const r = heap[0], i = heap.pop(), k = key.pop(), n = heap.length; if (n) { let p = 0; for (; ;) { let q = 2 * p + 1; if (q >= n) break; if (q + 1 < n && key[q + 1] < key[q]) q++; if (key[q] >= k) break; heap[p] = heap[q]; key[p] = key[q]; p = q; } heap[p] = i; key[p] = k; } return r; };
    g[a] = 0; from[a] = -1; seen[a] = stamp; push(a, 0);
    while (heap.length) {
      const i = pop(); if (i === b) { const out = []; for (let k = b; k !== -1; k = from[k]) out.push(vec(k)); return out.reverse(); }
      if (done[i] === stamp) continue; done[i] = stamp; const y = i / W | 0, x = i % W;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dy && !dx) continue; const yy = y + dy; if (yy < 0 || yy >= H) continue; const j = yy * W + (x + dx + W) % W; if (!c[j] || done[j] === stamp) continue;
        if (dx && dy && (!c[y * W + (x + dx + W) % W] || !c[yy * W + x])) continue; // no squeezing past a corner of land
        const k = g[i] + Math.hypot(dx * rowCos[y], dy) * STEP * rad * (c[i] + c[j]) / 2;
        if (seen[j] !== stamp || k < g[j]) { seen[j] = stamp; g[j] = k; from[j] = i; push(j, k + angle(vec(j), goal)); }
      }
    } return null;
  }
  const at = (c, v) => { const [lat, lon] = toGeo(v); return c[cell(lat, lon)]; };
  const price = (a, b, c) => { const w = angle(a, b), n = Math.max(2, Math.ceil(w / rad / .1)); let s = 0; for (let k = 0; k < n; k++) { const q = at(c, between(a, b, (k + .5) / n)); if (!q) return Infinity; s += q; } return s * w / n; };
  function straighten(p, c) {
    const pre = [0]; for (let i = 1; i < p.length; i++) { const x = price(p[i - 1], p[i], c); pre.push(pre[i - 1] + (x === Infinity ? angle(p[i - 1], p[i]) * 3 : x)); }
    const out = [p[0]]; for (let i = 0; i < p.length - 1;) { let best = i + 1, miss = 0; for (let k = i + 2; k < p.length && miss < 10; k += Math.max(1, k - i >> 3)) if (price(p[i], p[k], c) <= (pre[k] - pre[i]) * 1.004) { best = k; miss = 0; } else miss++; out.push(p[best]); i = best; } return out;
  }
  function resample(p, n) { const len = [0]; for (let i = 1; i < p.length; i++) len.push(len[i - 1] + angle(p[i - 1], p[i])); const T = len.at(-1), out = []; let j = 1; for (let i = 0; i < n; i++) { const d = T * i / (n - 1); while (j < p.length - 1 && len[j] < d) j++; const s = len[j] - len[j - 1]; out.push(s ? between(p[j - 1], p[j], (d - len[j - 1]) / s) : p[j]); } return { pts: out, len: T }; }
  function nearestSea(lat, lon) { let best = -1, low = 9; const p = toVec(lat, lon), y0 = (90 - lat) / STEP | 0; for (let y = Math.max(0, y0 - 60); y < Math.min(H, y0 + 60); y++) { const wide = Math.min(W / 2, Math.ceil(60 / Math.max(.05, rowCos[y]))), x0 = Math.floor((lon + 180) / STEP); for (let dx = -wide; dx <= wide; dx++) { const i = y * W + ((x0 + dx) % W + W) % W; if (cost.sea[i]) { const d = angle(vec(i), p); if (d < low) { low = d; best = i; } } } } return [best, low]; }

  const memo = new Map();
  /** A route from a to b ({lat, lon}). mode: 'ship', or 'car' / 'train' for over land. */
  return function find(mode, a, b) {
    const sea = mode === 'ship', id = [sea, a.lat, a.lon, b.lat, b.lon].join(); if (memo.has(id)) return memo.get(id);
    const A = toVec(a.lat, a.lon), B = toVec(b.lat, b.lon), c = sea ? cost.sea : cost.ground; let mid = null, inland = [0, 0];
    if (sea) { const [i, di] = nearestSea(a.lat, a.lon), [j, dj] = nearestSea(b.lat, b.lon); inland = [di * 6371, dj * 6371]; if (i >= 0 && j >= 0) mid = i === j ? [vec(i)] : astar(i, j, c); }
    else if (angle(A, B) > .6 * rad) mid = astar(cell(a.lat, a.lon), cell(b.lat, b.lon), c)?.slice(1, -1);
    const found = !!mid || angle(A, B) <= .6 * rad; let p = mid?.length ? (sea ? [A, ...straighten(mid, c), B] : straighten([A, ...mid, B], c)) : [A, B];
    const rough = resample(p, 2).len, n = Math.round(Math.min(480, Math.max(64, rough / rad * 5))); p = resample(p, n).pts;
    for (let k = 0; k < 26; k++) { const q = p.slice(); for (let i = 1; i < p.length - 1; i++) { const m = unit([0, 1, 2].map(z => p[i - 1][z] + 2 * p[i][z] + p[i + 1][z])); if (!sea || at(c, m) || !at(c, p[i])) q[i] = m; } p = q; }
    const { pts, len } = resample(p, n); let dry = pts.map(v => { const [lat, lon] = toGeo(v), i = cell(lat, lon); return land[i] && !cut[i] ? 1 : 0; });
    for (let k = 0; k < 6; k++) dry = dry.map((v, i) => (dry[Math.max(0, i - 1)] + 2 * v + dry[Math.min(n - 1, i + 1)]) / 4);
    const r = { pts, dry, len, km: len * 6371, inland, found }; memo.set(id, r); return r;
  };
}
