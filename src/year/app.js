/* Year in travel: the fields. Trips are kept as { id, date, stops: [[name, country]], modes, back, backMode } in shell.st. */
import { $, boot, cityBox, el, flagOf, modeBox, pack, segs, setSeg, unpack } from '../shell.js';
import { parseRoute, search } from '../places.js';
import { MODES, tallyModes } from '../modes.js';
import { LOOKS, TINT, film } from './film.js';
import { LONGEST, MAX_STOPS, MAX_TRIPS, SHORT, comfy, dayText, iso, leadingDate, monthAt, same, validDate } from './year.js';

const EXAMPLE = [['01-17', ['Bangkok'], ['plane'], 'plane'], ['02-14', ['George Town'], ['car'], 'car'], ['03-21', ['Tokyo', 'Kyoto', 'Osaka'], ['plane', 'train', 'train'], 'plane'], ['05-09', ['Singapore'], ['car'], 'car'], ['06-19', ['London', 'Paris', 'Barcelona'], ['plane', 'train', 'train'], 'plane'], ['08-22', ['Denpasar', 'Mataram'], ['plane', 'ship'], 'plane'], ['10-03', ['Sydney'], ['plane'], 'plane'], ['11-28', ['Seoul'], ['plane'], 'plane']];
const CHECKS = ['showTitle', 'distance', 'countries', 'names', 'flags', 'clouds'], thisYear = new Date().getFullYear(), titleFor = y => `My ${y} in travel`;
let S, st, open = null, undo = null, n = 0; const newId = () => 't' + Date.now().toString(36) + (n++).toString(36);
const home = () => unpack(S, st.home), sort = () => st.trips.sort((a, b) => a.date.localeCompare(b.date)), copy = x => structuredClone(x);
const full = t => { const stops = [], modes = []; t.stops.forEach((p, i) => { const c = unpack(S, p); if (c) { stops.push(c); modes.push(MODES[t.modes[i]] ? t.modes[i] : 'plane'); } }); return { date: t.date, stops: stops.map(({ name, country, lat, lon, iso }) => ({ name, country, lat, lon, iso })), modes, back: t.back, backMode: MODES[t.backMode] ? t.backMode : 'plane' }; };

function commit(restart = false, look = null) {
  sort(); const { name, country, lat, lon, iso } = home(), trips = st.trips.map(full), set = length => film.set({ home: { name, country, lat, lon, iso }, trips, look: st.look, camera: st.camera, title: st.title.trim(), length, ...Object.fromEntries(CHECKS.map(k => [k, st[k]])) });
  set(st.length); const want = st.auto ? (film.trips.some(Boolean) ? comfy(film.legs()) : 8) : Math.min(LONGEST, Math.max(film.least, st.length)); if (want !== st.length) { st.length = want; set(want); }
  const s = film.sum, some = s.trips > 0; $('info').textContent = some ? `${Math.round(s.km).toLocaleString('en-US')} km in ${s.trips} ${s.trips > 1 ? 'trips' : 'trip'}: ${tallyModes(Object.entries(s.modes).flatMap(([m, k]) => Array(k).fill(m)))}.` : 'Add a trip to start your year.';
  $('view').setAttribute('aria-label', some ? `Preview: ${s.trips} trips of ${st.year} on a 3D globe, starting from ${name}` : `Preview: a globe with ${name} marked as home`);
  drawFields(); drawTrips(); S.refresh(restart && some); if (look != null) { const r = film.trips[st.trips.findIndex(t => t.id === look)]; if (r) S.seek(Math.min(r.t1, r.t0 + .9)); }
}

/* ---------- trips ---------- */
function drawTrips() {
  const at = document.activeElement?.id; $('trips').replaceChildren(...st.trips.map((t, i) => {
    const f = full(t), m = Math.floor(monthAt(t.date)), names = f.stops.filter((c, k) => f.stops.findIndex(q => same(q, c)) === k), li = el('li', { className: t.id === open ? 'open' : '' }), tint = st.look === 'seasons' ? TINT[m] : LOOKS[st.look].hot;
    li.style.setProperty('--c', tint); li.style.setProperty('--on', [4, 5].includes(m) && st.look === 'seasons' || ['toy', 'midnight', 'marigold'].includes(st.look) ? '#16222b' : '#fff');
    const sum = el('button', { type: 'button', className: 'sum', id: 'sum-' + t.id, 'aria-expanded': String(t.id === open) }, el('span', { className: 'when', textContent: dayText(t.date) }), el('span', { className: 'what' }, ...(names.length ? names.flatMap((c, k) => [k ? ', ' : '', el('span', { style: 'white-space:nowrap' }, flagOf(c.iso), c.name)]) : ['Where to?'])), el('span', { className: 'far', textContent: film.trips[i] ? Math.round(film.trips[i].km).toLocaleString('en-US') + ' km' : '' }));
    sum.onclick = () => { open = open === t.id ? null : t.id; drawTrips(); $('sum-' + t.id).focus(); const r = film.trips[i]; if (open && r) S.seek(r.t0 + .01); }; li.append(sum); if (t.id === open) li.append(editor(t, f)); return li;
  }));
  $('add').disabled = st.trips.length >= MAX_TRIPS; $('add').textContent = st.trips.length >= MAX_TRIPS ? `${MAX_TRIPS} trips is the limit` : 'Add a trip'; $('sample').hidden = !st.sample; if (at && document.activeElement?.id !== at) $(at)?.focus();
}
function editor(t, f) {
  const date = el('input', { type: 'date', id: 'date-' + t.id, value: t.date, min: `${st.year}-01-01`, max: `${st.year}-12-31`, required: true }), change = () => { touched(); commit(false, t.id); };
  date.onchange = () => { const [y, m, d] = date.value.split('-').map(Number); if (y === st.year && validDate(y, m, d)) { t.date = date.value; change(); } else date.value = t.date; };
  const places = el('ol', { className: 'places' }, ...f.stops.map((c, i) => { const x = el('button', { type: 'button', className: 'x', textContent: '×', 'aria-label': `Remove ${c.name}` }); x.onclick = () => { t.stops.splice(i, 1); t.modes.splice(i, 1); change(); $('place-' + t.id)?.focus(); }; return el('li', {}, modeBox(`mode-${t.id}-${i}`, `How to get to ${c.name}`, f.modes[i], m => { t.modes[i] = m; change(); }), flagOf(c.iso), el('span', { textContent: c.name }), x); }));
  const out = [el('label', { htmlFor: 'date-' + t.id, textContent: 'Date you left' }), date, places];
  if (t.stops.length < MAX_STOPS) out.push(cityBox(S, { id: 'place-' + t.id, label: 'Add a place to this trip', placeholder: t.stops.length ? 'Add another place' : 'City, or “Tokyo then train to Osaka”', keep: false, prefix: t.stops.length ? unpack(S, t.stops.at(-1)) : home(), onPick: c => { push(t, [c], [t.modes.at(-1) || 'plane']); change(); $('place-' + t.id)?.focus(); }, onRoute: r => { push(t, r.stops, r.modes); change(); $('place-' + t.id)?.focus(); } }));
  const last = f.stops.at(-1); if (last && !same(last, home())) { const box = el('input', { type: 'checkbox', id: 'back-' + t.id, checked: t.back }); box.onchange = () => { t.back = box.checked; change(); }; out.push(el('div', { className: 'home' }, el('label', {}, box, `Return to ${home().name}`), ...(t.back ? [modeBox('backmode-' + t.id, `How to return to ${home().name}`, f.backMode, m => { t.backMode = m; change(); })] : []))); }
  const done = el('button', { type: 'button', textContent: 'Done', id: 'done-' + t.id }), del = el('button', { type: 'button', textContent: 'Delete trip', id: 'del-' + t.id }); done.onclick = () => { open = null; drawTrips(); $('sum-' + t.id)?.focus(); }; del.onclick = () => { forget(`Trip on ${dayText(t.date)} deleted.`); st.trips = st.trips.filter(x => x !== t); open = null; commit(); $('undoGo').focus(); };
  return el('div', { className: 'edit' }, ...out, el('div', { className: 'row' }, done, del));
}
// Add places to a trip. Ending at home means coming back, by the same means as the last leg.
function push(t, stops, modes) { stops.forEach((c, i) => { const prev = unpack(S, t.stops.at(-1)); if (t.stops.length >= MAX_STOPS || prev && same(prev, c)) return; if (i === stops.length - 1 && same(c, home()) && t.stops.length) { t.back = true; t.backMode = modes[i]; return; } if (!t.stops.length && !i) t.backMode = modes[i]; t.stops.push(pack(c)); t.modes.push(modes[i]); }); }
const touched = () => { st.sample = false; $('undo').hidden = true; undo = null; };
function forget(words) { undo = copy({ trips: st.trips, sample: st.sample, title: st.title }); $('undoText').textContent = words; $('undo').hidden = false; }
$('undoGo').onclick = () => { if (!undo) return; Object.assign(st, undo); undo = null; $('undo').hidden = true; commit(); };
$('own').onclick = () => { forget('Example trips cleared.'); st.trips = []; st.sample = false; open = null; commit(); $('home').focus(); };
$('add').onclick = () => { touched(); const t = { id: newId(), date: st.trips.at(-1)?.date || iso(st.year, 1, 15), stops: [], modes: [], back: true, backMode: 'plane' }; st.trips.push(t); open = t.id; commit(); $('place-' + t.id)?.focus(); };
$('read').onclick = () => {
  const bad = []; let good = 0; for (const line of $('lines').value.split('\n').map(x => x.trim()).filter(Boolean)) {
    const d = leadingDate(line, st.year), text = d?.rest.replace(/^(to|in|:)\s+/i, ''), r = text && parseRoute(S.cities, `${home().name} | ${text}`), one = text && !(r?.stops.length > 1) && search(S.cities, text, 1)[0], stops = r?.stops.length > 1 ? r.stops.slice(1) : one ? [one] : null;
    if (!stops || st.trips.length >= MAX_TRIPS) { bad.push(line); continue; } if (!good) touched(); const t = { id: newId(), date: d.date, stops: [], modes: [], back: true, backMode: 'plane' }; push(t, stops, r?.stops.length > 1 ? r.modes : ['plane']); if (t.stops.length) { st.trips.push(t); good++; } else bad.push(line);
  }
  $('lines').value = bad.join('\n'); $('readInfo').textContent = bad.length ? `${good ? `${good} added. ` : ''}Could not read ${bad.length > 1 ? 'these lines' : 'this line'}. Start with a date, such as 17 Jan, then the city.` : ''; if (good) commit(true);
};

/* ---------- other fields ---------- */
function drawFields() {
  $('year').value = st.year; $('title').value = st.title; $('title').disabled = !st.showTitle; for (const k of CHECKS) $(k).checked = st[k]; for (const b of $('looks').children) b.setAttribute('aria-pressed', b.value === st.look); setSeg('camera', st.camera);
  $('lookInfo').textContent = st.look === 'seasons' ? 'Every month has its own colour, for its lines, its countries and the sky.' : '';
}
$('year').onchange = e => { const y = Math.round(+e.target.value); if (!(y >= 1950 && y <= 2100)) { e.target.value = st.year; return; } if (st.title === titleFor(st.year)) st.title = titleFor(y); st.year = y; for (const t of st.trips) { const [, m, d] = t.date.split('-').map(Number); t.date = iso(y, m, validDate(y, m, d) ? d : 28); } commit(); };
$('title').oninput = e => { st.title = e.target.value; commit(); if (!S.playing && film.sum.trips) S.seek(.6); }; for (const k of CHECKS) $(k).onchange = e => { st[k] = e.target.checked; commit(); };

await boot({
  key: 'year-in-travel', film, name: () => st.title.trim() || `${st.year} in travel`,
  defaults: { year: thisYear, home: ['Kuala Lumpur', 'Malaysia'], trips: [], sample: true, title: titleFor(thisYear), look: 'seasons', camera: 'follow', showTitle: true, distance: true, countries: true, names: true, flags: true, clouds: true },
  ready(shell) {
    S = shell; st = S.st; S.onChange = S.onStale = () => commit(); if (!LOOKS[st.look]) st.look = 'seasons'; if (!home()) st.home = ['Kuala Lumpur', 'Malaysia']; if (!['follow', 'globe'].includes(st.camera)) st.camera = 'follow';
    st.trips = st.trips.filter(t => t && /^\d{4}-\d\d-\d\d$/.test(t.date) && +t.date.slice(0, 4) === st.year && Array.isArray(t.stops) && Array.isArray(t.modes)).slice(0, MAX_TRIPS);
    if (st.sample) st.trips = EXAMPLE.map(([d, stops, modes, back]) => ({ id: newId(), date: `${st.year}-${d}`, stops: stops.map(x => S.byName(x, x === 'George Town' ? 'Malaysia' : undefined)).map((c, i) => c ? pack(c) : [stops[i], '']), modes, back: true, backMode: back }));
    $('homeBox').replaceChildren(cityBox(S, { id: 'home', label: 'Home city', value: home(), onPick: c => { st.home = pack(c); commit(); } }));
    $('looks').replaceChildren(...Object.entries(LOOKS).map(([k, L]) => { const b = el('button', { type: 'button', value: k }), line = (c, d) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="3.4" stroke-linecap="round"/>`; b.innerHTML = `<svg viewBox="0 0 80 52" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="80" height="52" fill="${k === 'seasons' ? '#f8d468' : L.bg}"/><circle cx="40" cy="44" r="34" fill="${L.sea}"/><path d="M14 30q8-14 20-15l5 9-9 7 3 11-9 10H10z" fill="${L.monthly ? TINT[7] : L.land[0]}"/><path d="M50 22l14-1 8 12-3 19H58l-9-13z" fill="${L.monthly ? TINT[2] : L.land[2]}"/>${L.monthly ? line(TINT[0], 'M27 34Q42 4 60 32') + line(TINT[9], 'M27 34Q44 20 60 32') : line(L.route, 'M27 34Q42 8 60 32')}</svg>`; b.append(L.name); b.onclick = () => { st.look = k; commit(); }; return b; }));
    segs('camera', [['follow', 'Follow each trip'], ['globe', 'Whole globe']], v => { st.camera = v; commit(); }); commit(true);
  },
});
