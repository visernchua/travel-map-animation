/* What happens when. Turns places and years into seconds. No drawing here.
   place: { city, year (number or null), mode, photos: [] }. Places come in order; a missing year is worked out from its neighbours and never written on the video. */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** Years to count through: { from, to, at: [year of each place], known: any year at all }. */
export function yearsOf(places, end) {
  const n = places.length, at = places.map(p => Number.isFinite(p.year) ? p.year : null), known = at.some(y => y !== null); if (!known) return { from: 0, to: 0, at: at.map(() => 0), known };
  const first = at.find(y => y !== null); if (at[0] === null) at[0] = first; for (let i = 1; i < n; i++) if (at[i] !== null) at[i] = Math.max(at[i], ...at.slice(0, i).filter(y => y !== null)); // never backwards
  const last = Math.max(end ?? 0, ...at.filter(y => y !== null));
  for (let i = 1; i < n; i++) if (at[i] === null) { let j = i; while (j < n && at[j] === null) j++; const a = at[i - 1], b = j < n ? at[j] : last; for (let k = i; k < j; k++) at[k] = Math.round(a + (b - a) * (k - i + 1) / (j - i + 1)); }
  return { from: at[0], to: last, at, known };
}

/** Lay out the film. km[i] is the distance of move i (from place i to i + 1), 0 inside one city.
    Returns { T, least, open, stays, moves, close, year(t), turns }: turns: when a new year begins and how long its digits roll. */
export function planFilm({ places, km, end, titled, closing, auto, length }) {
  const n = places.length, Y = yearsOf(places, end);
  if (!n) { const T = clamp(auto ? 10 : length, 6, 180); return { T, least: 6, open: { t0: 0, t1: T }, stays: [], moves: [], close: { t0: T, t1: T }, Y, year: () => 0, turns: [] }; }
  const part = []; // [least, ideal] seconds of each piece, in order
  part.push(titled ? [2.4, 5.2] : [1.6, 3.2]);
  places.forEach((p, i) => {
    const long = Y.known ? Math.max(0, (i < n - 1 ? Y.at[i + 1] : Y.to) - Y.at[i]) : 4, pics = p.photos?.length || 0;
    part.push([pics ? 1.7 + pics * .5 : 1.7, clamp(Math.max(3.7 + 1.45 * Math.sqrt(long), pics ? 4.2 + pics * 1.7 : 0), 4.4, 13)]);
    if (i < n - 1) part.push(km[i] > .5 ? [1.4, clamp(3.1 + km[i] / 6371 * 1.6 + (places[i + 1].mode === 'ship' ? .8 : 0), 3.1, 6)] : [.9, 1.9]);
  });
  part.push(closing ? [3.2, 9] : [2.2, 6]);
  const low = part.reduce((s, p) => s + p[0], 0), ideal = part.reduce((s, p) => s + p[1], 0), least = Math.max(6, Math.ceil(low)), T = Math.min(180, auto ? Math.max(least, Math.round(Math.min(ideal, 120))) : Math.max(least, length)), k = (T - low) / (ideal - low);
  let t = 0; const cut = part.map(([a, b]) => { const s = { t0: t, t1: t += Math.max(.2, a + (b - a) * k) }; return s; }); cut.at(-1).t1 = T;
  const stays = [], moves = []; cut.slice(1, -1).forEach((s, i) => (i % 2 ? moves : stays).push(s));

  // Year and month as one number: a move takes some months of its year, and moves within one year share it out.
  const a = [0], b = [0]; for (let i = 1; i < n; i++) { const same = []; for (let j = 1; j < n; j++) if (Y.at[j] === Y.at[i]) same.push(j); const j = same.indexOf(i), m = same.length; a[i] = Y.at[i] + (j + .12) / m; b[i] = Y.at[i] + (j + .8) / m; }
  b[0] = Y.from; const knots = [[0, Y.from]]; stays.forEach((s, i) => { knots.push([s.t0, b[i]]); const next = i < n - 1 ? a[i + 1] : Math.max(Y.to, b[i]); knots.push([s.t1, Math.max(b[i], next)]); });
  const year = t => { if (t <= knots[0][0]) return knots[0][1]; for (let i = 1; i < knots.length; i++) if (t <= knots[i][0]) { const [x, p] = knots[i - 1], [z, q] = knots[i]; return z - x < 1e-6 ? q : p + (q - p) * (t - x) / (z - x); } return knots.at(-1)[1]; };
  const turns = []; for (let i = 1; i < knots.length; i++) { const [x, p] = knots[i - 1], [z, q] = knots[i]; for (let y = Math.floor(p + 1e-6) + 1; y <= q + 1e-6; y++) turns.push({ t: q - p < 1e-6 ? z : Math.min(z, x + (z - x) * (y - p) / (q - p)) }); }
  turns.forEach((q, i) => { q.len = clamp(((turns[i + 1]?.t ?? T) - q.t) * .42, .02, .26); });
  return { T, least, open: cut[0], stays, moves, close: cut.at(-1), Y, year, turns };
}
