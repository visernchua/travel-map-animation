import { $, boot, cityBox, el, modeBox, pack, picture, segs, setSeg, unpack } from '../shell.js';
import { MODES } from '../modes.js';
import * as K from '../globe.js';
import { film } from './film.js';
import { apart, overprint, PAIRS, validHex } from './looks.js';

const MAX = 3, SHOWS = [['showTitle', 'Title'], ['km', 'Distance between them'], ['cities', 'City names on the map'], ['flags', 'Flags'], ['clouds', 'Clouds'], ['card', 'Closing card']];
const EXAMPLE = {
  a: { name: 'Nora', color: PAIRS.candy.a, from: ['New York', 'United States'], stops: [{ c: ['Paris', 'France'], mode: 'plane' }], mode: 'train' },
  b: { name: 'Arif', color: PAIRS.candy.b, from: ['Kuala Lumpur', 'Malaysia'], stops: [{ c: ['Athens', 'Greece'], mode: 'plane' }], mode: 'ship' },
  place: ['Venice', 'Italy'], onward: { on: false, c: null, mode: 'train' }, title: 'Meet me in Venice', date: '2027-06-19', message: 'We are getting married. Come and celebrate with us.', example: true,
};
const DEFAULTS = { ...structuredClone(EXAMPLE), pair: 'candy', showTitle: true, km: true, miles: false, cities: true, flags: true, clouds: true, card: true };
let S, geoKey = '', undoTo = null, wait = 0, fade = 0;
const same = (a, b) => a && b && a.name === b.name && a.country === b.country, called = (k, start = true) => S.st[k].name.trim() || `${start ? 'The' : 'the'} ${k === 'a' ? 'first' : 'second'} traveller`;
const num = x => Math.round(S.st.miles ? x * .621371 : x).toLocaleString('en-US') + (S.st.miles ? ' miles' : ' km');

/* ---------- settings ---------- */
/** Anything read back from storage may be old or broken: keep what makes sense, replace the rest. */
function clean(st) {
  const text = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', mode = (m, d) => MODES[m] ? m : d, city = p => Array.isArray(p) && unpack(S, p) ? [String(p[0]), String(p[1])] : null;
  for (const k of ['a', 'b']) { const q = st[k] && typeof st[k] === 'object' ? st[k] : {}; st[k] = { name: text(q.name, 24), color: validHex(q.color) ? q.color : EXAMPLE[k].color, from: city(q.from), stops: (Array.isArray(q.stops) ? q.stops : []).map(s => ({ c: city(s?.c), mode: mode(s?.mode, 'plane') })).filter(s => s.c).slice(0, MAX), mode: mode(q.mode, 'plane') }; }
  st.place = city(st.place) || []; const w = st.onward && typeof st.onward === 'object' ? st.onward : {}; st.onward = { on: !!w.on, c: city(w.c), mode: mode(w.mode, 'train') };
  st.title = text(st.title, 60); st.message = text(st.message, 160); st.date = /^\d{4}-\d\d-\d\d$/.test(st.date) ? st.date : ''; if (!PAIRS[st.pair]) st.pair = 'candy';
}
function options() {
  const st = S.st, who = k => ({ name: st[k].name.trim(), color: st[k].color, from: unpack(S, st[k].from) || null, stops: st[k].stops.map(s => ({ city: unpack(S, s.c), mode: s.mode })), mode: st[k].mode });
  return { a: who('a'), b: who('b'), place: unpack(S, st.place) || null, onward: st.onward.on && st.onward.c ? { city: unpack(S, st.onward.c), mode: st.onward.mode } : null, pair: st.pair, title: st.showTitle ? st.title.trim() : '', date: st.date, message: st.message.trim(), km: st.km, miles: st.miles, cities: st.cities, flags: st.flags, clouds: st.clouds, card: st.card };
}
/** Bring the film up to date. restart: play it from the beginning. */
function commit(restart = false) {
  if (S.exporting) return S.refresh(false); const st = S.st, o = options(), key = JSON.stringify([o.a.color, o.a.from, o.a.stops, o.a.mode, o.b.color, o.b.from, o.b.stops, o.b.mode, o.place, o.onward, o.pair]);
  if (key !== geoKey) { geoKey = key; film.set(o); } else { film.words(o); film.plan(film.duration); }
  st.length = st.auto || !film.ready ? film.natural : Math.min(180, Math.max(film.least, st.length)); film.plan(st.length); S.refresh(restart); notes(o);
  const words = [o.a.name, o.b.name, o.title, '0123456789,&'].join(''); Promise.all([700, 600].map(w => document.fonts.load(`${w} 60px "Archivo"`, words))).then(f => { if (f.flat().some(x => !seen.has(x))) { f.flat().forEach(x => seen.add(x)); film.words(o); if (!S.playing) S.refresh(false); } }).catch(() => { });
}
const seen = new Set();
/** A change made by the person: the example is now theirs. */
function edit(restart = false) { S.st.example = false; hideUndo(); intro(); commit(restart); }

/* ---------- notes ---------- */
const list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0];
function routeNote(k, o) {
  const q = o[k], row = [[q.from], ...q.stops.map(s => [s.city, s.mode]), [o.place, q.mode]].filter(r => r[0]); if (!q.from) return `Choose where ${called(k, false)} starts.`;
  if (row.length === 2 && o.place && same(q.from, o.place)) return `${called(k)} is already in ${o.place.name}, so they wait there.`;
  for (let i = 1; i < row.length; i++) {
    const a = row[i - 1][0], b = row[i][0], m = row[i][1]; if (same(a, b)) return `${a.name} comes twice in a row, so that part is skipped.`; if (m === 'plane') continue; const path = K.findPath(m, a, b);
    if (m === 'ship') { const [x, y] = path.inland; if (Math.max(x, y) > 60) return `${(x > y ? a : b).name} is about ${num(Math.max(x, y))} from the sea, so the ship crosses land there.`; continue; }
    let run = 0, most = 0; const step = path.km / (path.dry.length - 1); for (const d of path.dry) { run = d < .5 ? run + step : 0; most = Math.max(most, run); } if (most > 130) return `The ${m === 'car' ? 'drive' : 'train ride'} from ${a.name} to ${b.name} crosses about ${num(most)} of open sea. A flight or a ship may suit it better.`;
  } return '';
}
function notes(o) {
  const st = S.st; for (const k of ['a', 'b']) { const s = routeNote(k, o); $(k + 'Note').textContent = s; $(k + 'Note').classList.toggle('warn', !!o[k].from); }
  const still = film.ready && !film.trips.some(q => q.legs.length), one = film.ready && same(o.a.from, o.b.from); $('meetNote').textContent = !o.place ? 'Choose where they meet.' : still ? `Both are already in ${o.place.name}, so there is no trip to show. Change a starting place.` : st.onward.on && !o.onward ? 'Choose where they travel next, or untick the box.' : o.onward && same(o.onward.city, o.place) ? 'The onward trip ends where it starts, so it is skipped.' : '';
  const km = film.trips.map(q => q.legs.reduce((s, l) => s + l.km, 0)), first = film.ready ? film.trips.map(q => q.t0) : [0, 0];
  $('info').textContent = !film.ready || still ? '' : `${called('a')} travels ${num(km[0])} and ${called('b', false)} ${num(km[1])}. ${Math.abs(first[0] - first[1]) < .15 ? 'They set off together' : `${called(first[0] < first[1] ? 'a' : 'b')} has the longer trip and sets off first`}.${one ? ` Both start in ${o.a.from.name}, so the distance begins at 0.` : ''}`;
  $('colorNote').textContent = apart(st.a.color, st.b.color) < .12 ? 'These two colours look alike. Pick different ones so people can tell the travellers apart.' : '';
  if (!film.ready) { $('export').disabled = true; $('exportInfo').textContent = `Choose ${list([!o.a.from && 'the first starting place', !o.b.from && 'the second starting place', !o.place && 'a meeting place'].filter(Boolean))} to export.`; } else if (/^Choose/.test($('exportInfo').textContent)) $('exportInfo').textContent = '';
  $('autoLen').hidden = st.auto || st.length === film.natural || !film.ready; $('autoLen').textContent = `Use the suggested length, ${film.natural} s`;
  for (const p of document.querySelectorAll('.goal')) p.textContent = o.place ? o.place.name : 'The meeting place'; for (const b of $('pairs').children) b.setAttribute('aria-pressed', PAIRS[b.value].a === st.a.color && PAIRS[b.value].b === st.b.color && b.value === st.pair);
}

/* ---------- undo ---------- */
const snap = () => structuredClone(Object.fromEntries([...Object.keys(EXAMPLE), 'pair', 'auto', 'length'].map(k => [k, S.st[k]])));
function offerUndo(was, words) { undoTo = was; $('undoText').textContent = words; $('undoBar').hidden = false; clearTimeout(fade); fade = setTimeout(function rest() { if ($('undoBar').matches(':focus-within, :hover')) fade = setTimeout(rest, 4000); else hideUndo(); }, 20000); }
function hideUndo() { clearTimeout(fade); undoTo = null; $('undoBar').hidden = true; }

/* ---------- fields ---------- */
const UP = 'M12 5l7 7-1.6 1.6-4.3-4.3V19h-2.2V9.3l-4.3 4.3L5 12z';
function traveller(k) {
  const q = S.st[k], root = $(k), name = el('input', { type: 'text', id: k + 'Name', value: q.name, maxLength: 24, placeholder: 'Name' }), color = el('input', { type: 'color', id: k + 'Color', value: q.color }), rows = el('ol', { className: 'route' }), n = k === 'a' ? 'First traveller' : 'Second traveller';
  name.oninput = () => { q.name = name.value; edit(); }; color.oninput = () => { q.color = color.value; root.style.setProperty('--who', q.color); clearTimeout(wait); wait = setTimeout(() => edit(), 160); }; root.style.setProperty('--who', q.color);
  rows.append(el('li', {}, el('span', { className: 'dot', 'aria-hidden': 'true' }), cityBox(S, { id: k + 'From', label: `${n} starts in`, value: unpack(S, q.from), placeholder: 'Starts in', onPick: c => { q.from = pack(c); edit(true); } })));
  q.stops.forEach((s, i) => {
    const city = unpack(S, s.c), up = el('button', { type: 'button', id: `${k}Up${i}`, 'aria-label': `Move ${city.name} up`, title: 'Move up' }, picture(UP)), x = el('button', { type: 'button', id: `${k}Del${i}`, 'aria-label': `Remove ${city.name}`, title: 'Remove', textContent: '×' });
    up.onclick = () => { [q.stops[i - 1], q.stops[i]] = [q.stops[i], q.stops[i - 1]]; traveller(k); edit(true); ($(`${k}Up${i - 1}`) || $(`${k}Del${i - 1}`)).focus(); };
    x.onclick = () => { const was = snap(); q.stops.splice(i, 1); traveller(k); edit(true); offerUndo(was, `Removed ${city.name}.`); $('undo').focus({ preventScroll: true }); };
    rows.append(el('li', { className: 'stop' }, modeBox(`${k}Mode${i}`, `How they travel to ${city.name}`, s.mode, m => { s.mode = m; edit(true); }), cityBox(S, { id: `${k}Stop${i}`, label: `${n}, stop ${i + 1}`, value: city, onPick: c => { s.c = pack(c); traveller(k); edit(true); $(`${k}Stop${i}`).focus(); } }), el('span', { className: 'tools' }, ...(i ? [up] : []), x)));
  });
  rows.append(el('li', {}, modeBox(k + 'ModeEnd', 'How they travel to the meeting place', q.mode, m => { q.mode = m; edit(true); }), el('span', { className: 'goal' })));
  const more = q.stops.length < MAX ? el('div', { className: 'addStop' }, cityBox(S, { id: k + 'Add', label: `Add a stop for the ${n.toLowerCase()}`, placeholder: q.stops.length ? 'Add another stop' : 'Add a stop on the way', keep: false, onPick: c => { q.stops.push({ c: pack(c), mode: q.stops.at(-1)?.mode || 'plane' }); traveller(k); edit(true); ($(k + 'Add') || $(`${k}Del${MAX - 1}`)).focus(); } })) : el('p', { className: 'hint', textContent: 'Three stops is the most.' });
  root.replaceChildren(el('div', { className: 'nameRow' }, el('div', {}, el('label', { htmlFor: k + 'Name', textContent: 'Name' }), name), el('div', {}, el('label', { htmlFor: k + 'Color', textContent: 'Colour' }), color)), el('span', { className: 'lab', textContent: 'Route' }), rows, more, el('p', { className: 'hint', id: k + 'Note', role: 'status' }));
  const goal = rows.querySelector('.goal'), p = unpack(S, S.st.place); goal.textContent = p ? p.name : 'The meeting place';
}
function meeting() {
  const st = S.st; $('meet').replaceChildren(cityBox(S, { id: 'place', label: 'Where they meet', value: unpack(S, st.place), onPick: c => { st.place = pack(c); edit(true); } }));
  $('onwardOn').checked = st.onward.on; $('onward').hidden = !st.onward.on; $('onward').replaceChildren(modeBox('onwardMode', 'How they travel on', st.onward.mode, m => { st.onward.mode = m; edit(true); }), cityBox(S, { id: 'onwardCity', label: 'Where they travel next', placeholder: 'Travel on to', value: unpack(S, st.onward.c), onPick: c => { st.onward.c = pack(c); edit(true); } }));
}
function intro() {
  const st = S.st, clear = el('button', { type: 'button', id: 'clear', textContent: st.example ? 'Start your own' : 'Clear all' }), back = el('button', { type: 'button', id: 'example', textContent: 'Show the example' }); const box = $('intro'); if (box.dataset.kind === String(st.example)) return; box.dataset.kind = st.example;
  clear.onclick = () => { const was = snap(), blank = k => ({ name: '', color: st[k].color, from: null, stops: [], mode: 'plane' }); Object.assign(st, { a: blank('a'), b: blank('b'), place: [], onward: { on: false, c: null, mode: 'train' }, title: '', date: '', message: '', auto: true, example: false }); fields(); intro(); commit(true); offerUndo(was, 'Everything is cleared.'); $('aName').focus(); };
  back.onclick = () => { const was = snap(); Object.assign(st, structuredClone(EXAMPLE), { pair: 'candy', auto: true }); fields(); intro(); commit(true); offerUndo(was, 'The example is back.'); $('clear').focus(); };
  box.replaceChildren(...(st.example ? [el('p', { textContent: 'This is an example.' }), clear] : [clear, back]));
}
function fields() { traveller('a'); traveller('b'); meeting(); const st = S.st; for (const k of ['title', 'date', 'message']) $(k).value = st[k]; for (const [k] of SHOWS) $(k + 'Box').checked = st[k]; setSeg('unit', st.miles ? 'mi' : 'km'); }
/** A small picture of a pair: two discs and the colour they make. */
function swatch(p) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 88 56'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('preserveAspectRatio', 'xMidYMid slice'); for (const [t, a] of [['rect', { x: -60, y: 0, width: 220, height: 56, fill: p.paper }], ['circle', { cx: 34, cy: 28, r: 20, fill: p.a }], ['circle', { cx: 54, cy: 28, r: 20, fill: p.b }], ['path', { d: 'M44 10.7A20 20 0 0 1 44 45.3A20 20 0 0 1 44 10.7z', fill: p.mix }]]) { const e = document.createElementNS(s.namespaceURI, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); s.append(e); } return s; }

await boot({
  key: 'two-paths-meet', film, defaults: DEFAULTS, name: () => { const o = options(), n = [o.a.name, o.b.name].filter(Boolean).join(' and '); return [n, o.place?.name].filter(Boolean).join(' in ') || 'Two paths meet'; },
  async ready(shell) {
    S = shell; const st = S.st; clean(st); S.onChange = S.onStale = () => commit(false);
    $('pairs').replaceChildren(...Object.entries(PAIRS).map(([k, p]) => { const b = el('button', { type: 'button', value: k, id: 'pair-' + k }, swatch(p), p.name); b.onclick = () => { st.pair = k; st.a.color = p.a; st.b.color = p.b; traveller('a'); traveller('b'); hideUndo(); commit(false); }; return b; }));
    $('shows').replaceChildren(...SHOWS.map(([k, n]) => { const i = el('input', { type: 'checkbox', id: k + 'Box' }); i.onchange = () => { st[k] = i.checked; commit(false); }; return el('label', {}, i, n); }));
    segs('unit', [['km', 'Kilometres'], ['mi', 'Miles']], v => { st.miles = v === 'mi'; setSeg('unit', v); commit(false); });
    for (const k of ['title', 'date', 'message']) $(k).oninput = e => { st[k] = e.target.value; edit(); };
    $('onwardOn').onchange = e => { st.onward.on = e.target.checked; $('onward').hidden = !st.onward.on; edit(!!st.onward.c); if (st.onward.on && !st.onward.c) $('onwardCity').focus(); };
    $('undo').onclick = () => { if (!undoTo) return; Object.assign(st, undoTo); hideUndo(); fields(); intro(); commit(true); $('clear').focus({ preventScroll: true }); };
    const auto = el('button', { type: 'button', id: 'autoLen', hidden: true }); auto.onclick = () => { st.auto = true; commit(false); $('len').focus(); }; $('len').after(auto);
    await Promise.all([700, 600].map(w => document.fonts.load(`${w} 60px "Archivo"`, 'AZaz09,&éł'))).then(f => f.flat().forEach(x => seen.add(x))).catch(() => { });
    fields(); intro(); commit(true);
  },
});
