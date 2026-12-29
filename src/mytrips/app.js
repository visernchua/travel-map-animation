/* My trips: the fields. Everything is kept by ../library.js; this page only edits it. */
import { counting } from '../count.js';
import { cityBox, modeBox } from '../fields.js';
import { KINDS } from '../kinds.js';
import { blank, byDate, countries, homeOn, lengthOf, newId, places, route, same, slim, status, titleOf } from '../library.js';
import { keep, open as openTrips } from '../mine.js';
import { MODES } from '../modes.js';
import { $, el, fetchFile, flagOf, loadData } from '../page.js';
import { flatMap } from '../flatmap.js';
import { indexCities, parseRoute, search } from '../places.js';
import { SHORT, dayText, leadingDate, validDate } from '../year/year.js';

let L = null, map = null, open = null, before = null, fade = 0, heard = []; const S = { cities: [], byName: (n, c) => S.cities.find(q => q.name === n && (!c || q.country === c)) }, full = c => c ? S.byName(c.n, c.c) : null, num = v => Math.round(v).toLocaleString('en-US'), many = (n, one, more = one + 's') => `${num(n)} ${n === 1 ? one : more}`;
const VERB = { plane: 'fly', train: 'train', car: 'drive', ship: 'sail' };

/* ---------- keeping, and undo ---------- */
/** Save and redraw what depends on it. */
function commit() { keep(L); totals(); draw(); make(); const came = L.from.length > 0; $('sample').hidden = !L.example && !came && L.trips.length > 0; $('sampleText').textContent = came ? `Brought in from ${L.from.join(' and ').replace(/ and (?=.* and )/g, ', ')}. Check that it looks right.` : L.example === 2 ? 'This traveller is an example.' : L.example ? 'This began as an example.' : 'Start with where you live now.'; $('own').hidden = !L.example && !came; $('own').textContent = came ? 'It looks right' : 'Start with mine'; }
const touched = () => { if (L.example) L.example = 1; };
function offer(words) { const was = structuredClone(L); $('undoText').textContent = words; $('undoBar').hidden = false; clearTimeout(fade); fade = setTimeout(() => { $('undoBar').hidden = true; }, 20000); before = was; }
$('undo').onclick = () => { if (!before) return; L = before; before = null; $('undoBar').hidden = true; open = null; all(); };
$('own').onclick = () => { if (L.from.length) { L.from = []; return commit(); } offer('The example is cleared.'); L = blank(); open = null; all(); $('me').focus(); };

/* ---------- the map ---------- */
const draw = () => map?.show(L.trips.map(t => ({ id: t.id, stops: route(L, t) })), { home: L.home?.city, picked: open, fit: open ? 'picked' : 'world', names: !!open });
function totals() { const far = L.trips.reduce((s, t) => s + lengthOf(L, t), 0); $('totals').replaceChildren(...[[num(L.trips.length), L.trips.length === 1 ? 'trip' : 'trips'], [num(countries(L).length), countries(L).length === 1 ? 'country' : 'countries'], [num(far), 'km']].map(([a, b]) => el('span', {}, el('b', { textContent: a }), b))); $('map').setAttribute('aria-label', `Map of ${many(L.trips.length, 'trip')}${L.home ? ` from ${L.home.city.n}` : ''}`); }
/** The videos that can be made now. With a trip open, the ones about that trip come first. */
function make() {
  const t = L.trips.find(x => x.id === open), rows = KINDS.filter(k => k.group !== 'race').map(k => { const about = t && ['trip', 'explorer'].includes(k.id) ? [t.id, titleOf(t)] : t && k.id === 'year' ? [t.date.slice(0, 4), `Your ${t.date.slice(0, 4)}`] : null, s = about ? about[1] : status(k.id, L); return { k, s, pick: about?.[0], first: !!about }; }); if (t) rows.sort((a, b) => b.first - a.first);
  $('make').replaceChildren(...rows.map(({ k, s, pick }) => el('li', {}, el('a', { href: `/${k.id}/#mine${pick ? '=' + encodeURIComponent(pick) : ''}`, className: s ? '' : 'wait' }, el('img', { src: `/clips/${k.id}.jpg`, alt: '', loading: 'lazy' }), el('b', { textContent: k.name }), el('span', { textContent: s || { life: 'Add an earlier home', homecoming: 'Add your people', meet: 'Add someone', world: 'Add a trip', year: 'Add a trip', trip: 'Add a trip', explorer: 'Add a trip' }[k.id] || 'Add where you live' })))));
}

/* ---------- reading trips from a line ---------- */
/** "21 Mar 2026 fly to Tokyo then train to Osaka" → { trip, words } or { why }. */
function hear(line) {
  if (!L.home) return { why: 'First choose where you live now.' }; const y = line.slice(0, 24).match(/\b(19[3-9]\d|20\d\d)\b/), year = y ? +y[1] : new Date().getFullYear(), d = leadingDate(line, year); if (!d) return { why: 'Start with a date, such as 17 Jan 2026.' };
  const one = /\bone[- ]way\b/i.test(d.rest), text = d.rest.replace(/\bone[- ]way\b/ig, '').replace(/^\d{4}\b[\s,:.-]*/, '').replace(/^(to|in|:)\s+/i, '').trim(); if (!text) return { why: 'Now add where you went.' }; const home = homeOn(L, d.date), r = parseRoute(S.cities, `${home.n} | ${text}`), found = r?.stops.length > 1 ? r.stops.slice(1) : search(S.cities, text, 1), modes = r?.stops.length > 1 ? r.modes : ['plane']; if (!found.length) return { why: `“${text}” is not a city this app knows.` };
  const t = { id: newId(), name: '', date: d.date, stops: [], modes: [], back: !one, backMode: modes[0] || 'plane' }; push(t, found, modes); if (!t.stops.length) return { why: `${home.n} is your home, so there is no trip to draw.` }; return { trip: t, words: `${dayText(t.date)} ${year}: ${t.stops.map((c, i) => `${VERB[t.modes[i]]} to ${c.n}`).join(', ')}${t.back ? ', and home' : ', one way'}` };
}
/** Add places to a trip. Ending at home means coming back, the same way as the last leg. */
function push(t, stops, modes) { const home = homeOn(L, t.date); stops.forEach((c, i) => { const s = c.name ? slim(c) : c; if (t.stops.length >= 12 || same(t.stops.at(-1), s) || !t.stops.length && same(s, home)) return; if (i === stops.length - 1 && same(s, home)) { t.back = true; t.backMode = modes[i] || 'plane'; return; } t.stops.push(s); t.modes.push(modes[i] || 'plane'); }); }
$('quick').oninput = () => { const lines = $('quick').value.split('\n').map(s => s.trim()).filter(Boolean); heard = lines.map(hear); $('heard').replaceChildren(...heard.map(h => el('li', { className: h.why ? 'no' : '', textContent: h.why || h.words }))); const n = heard.filter(h => h.trip).length; $('add').hidden = !n; $('add').textContent = `Add ${many(n, 'trip')}`; $('quick').rows = Math.min(8, Math.max(2, lines.length + 1)); };
$('quick').onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('add').click(); } };
$('add').onclick = () => { const lines = $('quick').value.split('\n').map(s => s.trim()).filter(Boolean), good = heard.filter(h => h.trip).map(h => h.trip); if (!good.length) return; touched(); L.trips.push(...good); $('quick').value = lines.filter((_, i) => heard[i].why).join('\n'); $('quick').oninput(); open = good[0].id; trips(); commit(); $('sum-' + open)?.scrollIntoView({ block: 'nearest' }); $('quick').focus({ preventScroll: true }); };

/* ---------- the list of trips ---------- */
function trips() {
  const was = document.activeElement?.id, out = []; let year = ''; for (const t of byDate(L)) {
    const y = t.date.slice(0, 4); if (y !== year) { year = y; out.push(el('h3', {}, y, el('small', { textContent: many(L.trips.filter(q => q.date.startsWith(y)).length, 'trip') }))); }
    const isos = [...new Set(t.stops.map(c => c.i))], sum = el('button', { type: 'button', className: 'sum', id: 'sum-' + t.id, 'aria-expanded': String(open === t.id) }, el('span', { className: 'when', textContent: dayText(t.date) }), el('span', { className: 'what' }, el('b', { textContent: titleOf(t) }), el('small', {}, ...isos.slice(0, 4).map(i => flagOf(i)), t.name ? places(t) : [...new Set(t.stops.map(c => c.c))].join(', '))), el('span', { className: 'far', textContent: `${num(lengthOf(L, t))} km` })), box = el('div', { className: 'trip' + (open === t.id ? ' open' : '') }, sum); sum.onclick = () => { open = open === t.id ? null : t.id; trips(); draw(); make(); $('sum-' + t.id)?.focus({ preventScroll: true }); }; if (open === t.id) box.append(editor(t)); out.push(box);
  } $('trips').replaceChildren(...out); if (was && document.activeElement?.id !== was) $(was)?.focus({ preventScroll: true });
}
function editor(t) {
  const change = focus => { touched(); trips(); commit(); if (focus) $(focus)?.focus({ preventScroll: true }); }, name = el('input', { type: 'text', id: 'name-' + t.id, value: t.name, maxLength: 48, placeholder: places(t) }), date = el('input', { type: 'date', id: 'date-' + t.id, value: t.date }), home = homeOn(L, t.date);
  name.oninput = () => { t.name = name.value; touched(); keep(L); $('sum-' + t.id).querySelector('b').textContent = titleOf(t); make(); }; date.onchange = () => { const [y, m, d] = date.value.split('-').map(Number); if (y >= 1930 && y <= 2100 && validDate(y, m, d)) { t.date = date.value; change('date-' + t.id); } else date.value = t.date; };
  const rows = t.stops.map((c, i) => { const x = el('button', { type: 'button', className: 'x', id: `x-${t.id}-${i}`, textContent: '×', 'aria-label': `Remove ${c.n}` }); x.onclick = () => { if (t.stops.length === 1) return drop(t); t.stops.splice(i, 1); t.modes.splice(i, 1); change('place-' + t.id); }; return el('li', {}, modeBox(`mode-${t.id}-${i}`, `How you got to ${c.n}`, t.modes[i], m => { t.modes[i] = m; change(`mode-${t.id}-${i}`); }), flagOf(c.i), el('span', { textContent: c.n }), x); });
  const more = cityBox(S, { id: 'place-' + t.id, label: 'Add a place to this trip', placeholder: 'Add another place', keep: false, prefix: full(t.stops.at(-1)), onPick: c => { push(t, [c], [t.modes.at(-1)]); change('place-' + t.id); }, onRoute: r => { push(t, r.stops, r.modes); change('place-' + t.id); } }), back = el('input', { type: 'checkbox', id: 'back-' + t.id, checked: t.back }); back.onchange = () => { t.back = back.checked; change('back-' + t.id); }; const del = el('button', { type: 'button', textContent: 'Delete', id: 'del-' + t.id }), done = el('button', { type: 'button', textContent: 'Done' }); del.onclick = () => drop(t); done.onclick = () => { open = null; trips(); draw(); make(); $('sum-' + t.id)?.focus(); };
  return el('div', { className: 'edit' }, el('div', { className: 'two even' }, el('div', {}, el('label', { htmlFor: name.id, textContent: 'Name, if it has one' }), name), el('div', {}, el('label', { htmlFor: date.id, textContent: 'Date you left' }), date)), el('ol', { className: 'places' }, ...rows), more, home ? el('div', { className: 'homeward' }, el('label', {}, back, `Back to ${home.n}`), ...(t.back ? [modeBox('backmode-' + t.id, `How you got back to ${home.n}`, t.backMode, m => { t.backMode = m; change('backmode-' + t.id); })] : [])) : '', el('div', { className: 'row' }, done, del));
}
function drop(t) { offer(`${titleOf(t)} deleted.`); L.trips = L.trips.filter(x => x !== t); open = null; touched(); trips(); commit(); }

/* ---------- you, homes and people ---------- */
const years = v => /^\d{4}$/.test(v) && +v >= 1900 && +v <= new Date().getFullYear() + 1;
function you() {
  $('me').value = L.name; $('since').value = L.home?.year || ''; $('since').disabled = !L.home; $('homeBox').replaceChildren(cityBox(S, { id: 'home', label: 'Where you live now', value: full(L.home?.city), onPick: c => { touched(); L.home = { id: L.home?.id || newId(), year: L.home?.year || '', line: L.home?.line || '', city: slim(c) }; you(); trips(); commit(); $('quick').oninput(); } }));
  $('familyBox').replaceChildren(cityBox(S, { id: 'family', label: 'Where the family gathers', placeholder: L.home ? L.home.city.n : 'City or town', value: full(L.family), onPick: c => { touched(); L.family = slim(c); commit(); } }));
}
$('me').oninput = e => { L.name = e.target.value; touched(); commit(); }; $('since').oninput = e => { if (!L.home) return; const v = e.target.value.trim(); if (v === '' || years(v)) { L.home.year = v; touched(); trips(); commit(); } };
function earlier() {
  $('before').replaceChildren(...L.before.map((h, i) => { const y = el('input', { type: 'text', id: 'hy-' + h.id, value: h.year, inputMode: 'numeric', maxLength: 4, placeholder: 'Year', 'aria-label': `Year you moved to ${h.city.n}` }), w = el('input', { type: 'text', id: 'hw-' + h.id, value: h.line, maxLength: 140, placeholder: 'A memory, if you like', 'aria-label': `A few words about ${h.city.n}` }), x = el('button', { type: 'button', className: 'x', textContent: '×', 'aria-label': `Remove ${h.city.n}` }); y.oninput = () => { const v = y.value.trim(); if (v === '' || years(v)) { h.year = v; touched(); trips(); commit(); } }; w.oninput = () => { h.line = w.value; touched(); keep(L); }; x.onclick = () => { offer(`${h.city.n} removed.`); L.before.splice(i, 1); touched(); earlier(); trips(); commit(); }; return el('li', { className: 'home' }, y, el('span', { className: 'city' }, flagOf(h.city.i), h.city.n), x, w); }));
  $('beforeAdd').replaceChildren(cityBox(S, { id: 'beforeCity', label: 'Add an earlier home', placeholder: 'Add an earlier home', keep: false, onPick: c => { touched(); const h = { id: newId(), city: slim(c), year: '', line: '' }; L.before.push(h); earlier(); commit(); $('hy-' + h.id).focus(); } }));
}
function people() {
  const pick = (id, label, one, more, value, low, high, set) => { const s = el('select', { id, 'aria-label': label }, ...Array.from({ length: high - low + 1 }, (_, i) => el('option', { value: i + low, textContent: i + low ? many(i + low, one, more) : `No ${more}` }))); s.value = value; s.onchange = () => { set(+s.value); touched(); commit(); }; return s; };
  $('people').replaceChildren(...L.people.map((p, i) => { const n = el('input', { type: 'text', id: 'pn-' + p.id, value: p.name, maxLength: 28, placeholder: 'Name', 'aria-label': 'Name' }), x = el('button', { type: 'button', className: 'x', textContent: '×', 'aria-label': `Remove ${p.name || 'this person'}` }); n.oninput = () => { p.name = n.value; touched(); commit(); }; x.onclick = () => { offer(`${p.name || 'That person'} removed.`); L.people.splice(i, 1); touched(); people(); commit(); }; return el('li', { className: 'person' }, n, cityBox(S, { id: 'pc-' + p.id, label: `Where ${p.name || 'this person'} lives`, placeholder: 'Lives in', value: full(p.city), onPick: c => { p.city = slim(c); touched(); commit(); } }), x, pick('pa-' + p.id, 'Adults', 'adult', 'adults', p.adults, 1, 4, v => { p.adults = v; }), pick('pk-' + p.id, 'Children', 'child', 'children', p.kids, 0, 4, v => { p.kids = v; })); }));
}
$('personAdd').onclick = () => { touched(); const p = { id: newId(), name: '', city: null, adults: 1, kids: 0 }; L.people.push(p); people(); commit(); $('pn-' + p.id).focus(); };
function all() { you(); trips(); earlier(); people(); $('quick').oninput(); commit(); }

$('counted').hidden = !counting; $('form').onsubmit = e => e.preventDefault();
try { const [rows, world] = await loadData(w => { $('load').textContent = w; }); S.cities = indexCities(rows); L = openTrips(S.byName); map = flatMap($('map'), world); $('load').textContent = ''; all(); if (location.hash === '#own' && L.example) $('own').click(); } catch (e) { $('load').textContent = `The map could not load: ${e.message}. Reload to try again.`; console.error(e); }
if (import.meta.env?.DEV) globalThis.lib = () => L;
