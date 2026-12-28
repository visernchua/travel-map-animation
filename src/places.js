/* City search, and reading a whole trip out of a sentence. */
export const MAX_LEGS = 30;
export const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.,]/g, '').replace(/\s+/g, ' ').trim();

/** Rows of cities.json: name, country, lat, lon, population in thousands, airport codes, other names, country code. */
export function indexCities(rows) {
  return rows.map(r => {
    const n = norm(r[0]), own = n.split(' '), other = norm(r[6] || '');
    return { name: r[0], country: r[1], lat: r[2], lon: r[3], pop: r[4], codes: r[5] ? r[5].split(' ') : [], iso: r[7],
      n, c: norm(r[1]), full: norm(r[0] + ' ' + r[1]), k: r[5].toLowerCase().split(' '), a: other ? [other, ...other.split(' ').filter(w => !own.includes(w))] : [] };
  });
}

export function search(cities, q, n = 7) {
  q = norm(q); if (!q) return [];
  const hit = [];
  for (const c of cities) {
    let s = 0;
    if (q.length === 3 && c.k.includes(q)) s = 6;
    else if (c.n === q || c.a[0] === q) s = 7;
    else if (c.n.startsWith(q) || c.a.includes(q)) s = 4;
    else if (c.a.some(x => x.startsWith(q))) s = 3;
    else if (c.full.startsWith(q)) s = 5;
    else if (q.length > 2 && (' ' + c.n).includes(' ' + q)) s = 2;
    else if (q.length > 3 && c.c.startsWith(q)) s = 1;
    if (s) hit.push([s * 1e6 + Math.min(c.pop, 5e5), c]);
  }
  return hit.sort((a, b) => b[0] - a[0]).slice(0, n).map(h => h[1]);
}

const WORDS = {
  plane: /^(flights?|fly|flies|flying|flew|planes?|airplane|aeroplane)$/i, train: /^(trains?|rail|railway)$/i,
  car: /^(drives?|driving|drove|cars?|bus|taxi)$/i, ship: /^(ships?|ferry|boat|cruise|sails?|sailing|sailed)$/i,
};
const FILLER = /^(take|takes|taking|catch|ride|go|goes|travel|by|a|an|the|then|and|from|on|to|\|)$/i, JOIN = /^(to|then|\|)$/i;
const modeOf = w => Object.keys(WORDS).find(k => WORDS[k].test(w));

/** "Kuala Lumpur take flight to Tokyo, then train to Osaka" → { stops, modes }, or null when it isn't a route. */
export function parseRoute(cities, text) {
  const words = text.replace(/→|->|>|;|,/g, ' | ').split(/\s+/).filter(Boolean), parts = [];
  let name = [], run = [], mode = null;
  const close = () => { // a run of joining words ends a city name only if it really joins something
    if (!run.length) return;
    if (run.some(w => JOIN.test(w) || modeOf(w))) { // in "Singapore by train then ship to Jakarta" the train goes to Singapore, the ship to Jakarta
      const cut = name.length ? run.findLastIndex(w => /^(then|\|)$/i.test(w)) : -1, how = a => a.map(modeOf).find(Boolean) || null, before = how(run.slice(0, Math.max(0, cut))), after = how(run.slice(cut + 1));
      if (name.length) { parts.push({ q: name.join(' '), mode: mode || before }); mode = null; } name = []; mode = after || mode;
    }
    else if (name.length || !/^from$/i.test(run[0])) name.push(...run);
    run = [];
  };
  for (const w of words) if (FILLER.test(w) || modeOf(w)) run.push(w); else { close(); name.push(w); }
  if (run.some(modeOf) && name.length) { parts.push({ q: name.join(' '), mode: mode || run.map(modeOf).find(Boolean) }); name = []; }
  if (name.length) parts.push({ q: name.join(' '), mode });

  const stops = [], modes = []; let last = 'plane';
  for (const [i, p] of parts.entries()) {
    const before = stops.at(-1); if (before && norm(p.q) === before.c) continue; // "Kuala Lumpur, Malaysia"
    const city = search(cities, p.q, 1)[0]; if (!city) return null;
    if (i === 0 && p.mode) last = p.mode;
    if (before) { if (before === city) continue; last = p.mode || last; modes.push(last); }
    stops.push(city);
  }
  return stops.length < 2 ? null : { stops: stops.slice(0, MAX_LEGS + 1), modes: modes.slice(0, MAX_LEGS) };
}
