/* Homecoming: the fields. Settings live in shell.st: people = [{ id, name, adults, kids, shoe, color, from: [name, country], stops: [{ c, mode }], mode }] in the order they arrive; words[occasion] = only what the person changed. */
import { $, boot, cityBox, el, flagOf, modeBox, pack, picture, segs, setSeg, unpack } from '../shell.js';
import { MODES } from '../modes.js';
import { setFace } from '../draw.js';
import * as K from '../globe.js';
import { film } from './film.js';
import { COLORS, LOOKS } from './looks.js';
import { SHOES, pair } from './shoes.js';
const SHOWS = { title: 'Title', count: 'How many are home', distance: 'Distance to go', names: 'Names on the map', flags: 'Flags', facts: 'Closing figures', clouds: 'Clouds', cat: 'The cat' }, KINDS = Object.keys(SHOES).filter(k => k !== 'small'), MOST = 8, STOPS = 2;
const EXAMPLE = { home: ['Ipoh', 'Malaysia'], residents: { name: 'Mum and Dad', count: 2 }, together: false, people: [
  { name: 'Jia Wei and Sarah', adults: 2, kids: 1, shoe: 'loafers', color: COLORS[0], from: ['London', 'United Kingdom'], stops: [{ c: ['Kuala Lumpur', 'Malaysia'], mode: 'plane' }], mode: 'car' },
  { name: 'Mei Yee', adults: 1, kids: 0, shoe: 'heels', color: COLORS[2], from: ['Melbourne', 'Australia'], stops: [{ c: ['Kuala Lumpur', 'Malaysia'], mode: 'plane' }], mode: 'train' },
  { name: 'Xin Yi', adults: 1, kids: 0, shoe: 'trainers', color: COLORS[1], from: ['Singapore', 'Singapore'], stops: [], mode: 'plane' },
  { name: 'Uncle Boon’s family', adults: 2, kids: 2, shoe: 'slippers', color: COLORS[3], from: ['Johor Bahru', 'Malaysia'], stops: [], mode: 'car' },
  { name: 'Kah Hoe', adults: 1, kids: 0, shoe: 'clogs', color: COLORS[4], from: ['Kuala Lumpur', 'Malaysia'], stops: [], mode: 'train' }] };
let S, st, open = null, undoTo = null, fade = 0, n = 0; const newId = () => 'p' + Date.now().toString(36) + (n++).toString(36), city = p => { const c = unpack(S, p); return c ? { name: c.name, country: c.country, lat: c.lat, lon: c.lon, iso: c.iso } : null; };
const say = () => ({ ...LOOKS[st.occasion].words, ...st.words[st.occasion] }), called = p => p.name.trim() || 'Someone', heads = p => p.adults + p.kids;
const dateText = d => { if (!/^\d{4}-\d\d-\d\d$/.test(d)) return ''; const x = new Date(d + 'T12:00:00'); return isNaN(x) ? '' : x.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
const ready = p => !!(p.from && unpack(S, p.from));

function options(length) { const w = say(); return { occasion: st.occasion, home: city(st.home), residents: { name: st.residents.name.trim(), count: st.residents.count }, together: st.together, title: w.title.trim(), date: dateText(w.date), closing: w.closing.trim(), line: w.line.trim(), miles: st.units === 'mi', length, show: Object.fromEntries(Object.keys(SHOWS).map(k => [k, st[k]])),
  people: st.people.filter(ready).map(p => ({ name: p.name.trim(), adults: p.adults, kids: p.kids, shoe: p.shoe, color: p.color, from: city(p.from), stops: p.stops.map(s => ({ city: city(s.c), mode: s.mode })).filter(s => s.city), mode: p.mode })) }; }
/** Bring the film up to date. restart: play from the beginning. look: a second to jump to, or a function giving one. */
function commit(restart = false, look = null) {
  film.set(options(st.auto ? 0 : st.length)); if (st.auto) { st.length = film.natural; film.set(options(st.length)); } else if (st.length < film.least) { st.length = film.least; film.set(options(st.length)); }
  const w = say(); for (const k of ['title', 'closing', 'line']) if (document.activeElement !== $(k)) $(k).value = w[k]; if (document.activeElement !== $('date')) $('date').value = w.date; $('title').disabled = $('date').disabled = !st.title; notes(); S.refresh(restart); const t = typeof look === 'function' ? look() : look; if (t != null && !restart) S.seek(t);
}
const at = p => st.people.filter(ready).indexOf(p), touched = () => { st.example = false; hideUndo(); intro(); };
const edit = (p, how = 'leave') => { touched(); commit(false, () => film[how](at(p))); };

/* ---------- notes ---------- */
function warn(p) {
  if (!ready(p)) return `Choose where ${called(p)} starts.`; const row = [[city(p.from)], ...p.stops.map(s => [city(s.c), s.mode]), [city(st.home), p.mode]].filter(r => r[0]);
  for (let i = 1; i < row.length; i++) { const a = row[i - 1][0], b = row[i][0], m = row[i][1]; if (a.name === b.name && a.country === b.country) return row.length === 2 ? `${called(p)} already lives in ${b.name}, so there is no trip to draw.` : `${a.name} comes twice in a row, so that part is skipped.`; if (m === 'plane') continue; const path = K.findPath(m, a, b); if (m === 'ship') { const [x, y] = path.inland; if (Math.max(x, y) > 60) return `${(x > y ? a : b).name} is far from the sea, so the ship crosses land there.`; continue; } let run = 0, most = 0; const step = path.km / (path.dry.length - 1); for (const d of path.dry) { run = d < .5 ? run + step : 0; most = Math.max(most, run); } if (most > 130) return `The ${m === 'car' ? 'drive' : 'train ride'} from ${a.name} to ${b.name} crosses open sea. A flight or a ship may suit it better.`; } return '';
}
function notes() {
  const on = film.trips.length, missing = st.people.filter(p => !ready(p)); $('info').textContent = !on ? 'Add the people who are coming home.' : `${film.facts}. ${missing.length ? `${missing.map(called).join(' and ')} still ${missing.length > 1 ? 'need' : 'needs'} a starting city.` : ''}`; $('add').disabled = st.people.length >= MOST; $('add').textContent = st.people.length >= MOST ? `${MOST} groups is the most` : 'Add someone';
  $('view').setAttribute('aria-label', `Preview: ${film.head} people arriving in ${city(st.home)?.name || 'one home'}, with their shoes outside the door`); for (const p of st.people) { const e = $('note-' + p.id); if (e) e.textContent = warn(p); }
}

/* ---------- small pieces ---------- */
function shoeArt(kind, color, px = 40) { const c = el('canvas', { width: px * 2, height: px * 2, 'aria-hidden': 'true' }); c.style.width = c.style.height = px + 'px'; const x = c.getContext('2d'); pair(x, kind, color === '#ffffff' ? '#e9e2d6' : color, px, px, px * 1.62, { lean: [-.1, .1], sun: [0, 0] }); return c; }
function stepper(id, words, value, low, high, set) { const out = el('output', { id, textContent: value }), b = (d, sign, name) => { const e = el('button', { type: 'button', textContent: sign, id: id + name, 'aria-label': `${d > 0 ? 'More' : 'Fewer'} ${words}` }); e.onclick = () => { const v = Math.min(high, Math.max(low, +out.textContent + d)); if (v === +out.textContent) return; out.textContent = v; set(v); }; return e; }; return el('div', { className: 'step' }, el('span', { textContent: words[0].toUpperCase() + words.slice(1) }), b(-1, '−', 'Less'), out, b(1, '+', 'More')); }
const UP = 'M12 5l7 7-1.6 1.6-4.3-4.3V19h-2.2V9.300l-4.300 4.300L5 12z', DOWN = 'M12 19l-7-7 1.600-1.600 4.300 4.300V5h2.200v9.700l4.300-4.300L19 12z';

/* ---------- people ---------- */
function list() {
  const was = document.activeElement?.id; $('people').replaceChildren(...st.people.map((p, i) => {
    const c = city(p.from), li = el('li', { className: p.id === open ? 'open' : '' }), sum = el('button', { type: 'button', className: 'sum', id: 'sum-' + p.id, 'aria-expanded': String(p.id === open) }, shoeArt(p.shoe, p.color), el('span', { className: 'who' }, el('b', { textContent: called(p) }), el('small', {}, flagOf(c?.iso), c ? `${c.name}${p.stops.length ? ', via ' + p.stops.map(s => s.c[0]).join(' and ') : ''}` : 'From where?')), el('span', { className: 'n', textContent: heads(p) === 1 ? '1 person' : `${heads(p)} people` }));
    sum.onclick = () => { open = open === p.id ? null : p.id; list(); $('sum-' + p.id).focus(); if (open && ready(p)) S.seek(film.leave(at(p))); }; li.append(sum); if (p.id === open) li.append(editor(p, i)); return li;
  })); if (was && document.activeElement?.id !== was) $(was)?.focus({ preventScroll: true }); $('sort').hidden = st.people.length < 2; notes();
}
function editor(p, i) {
  const name = el('input', { type: 'text', id: 'name-' + p.id, value: p.name, maxLength: 28, placeholder: 'For example, Aunty Lin' }), color = el('input', { type: 'color', id: 'color-' + p.id, value: p.color }); let wait = 0; name.oninput = () => { p.name = name.value; $('sum-' + p.id).querySelector('b').textContent = called(p); edit(p); }; color.oninput = () => { p.color = color.value; clearTimeout(wait); wait = setTimeout(() => { list(); edit(p, 'arrive'); }, 160); };
  const shoes = el('div', { className: 'shoes', role: 'radiogroup', 'aria-label': `Shoes for ${called(p)}` }, ...KINDS.map(k => { const b = el('button', { type: 'button', role: 'radio', id: `shoe-${p.id}-${k}`, 'aria-checked': String(k === p.shoe), title: SHOES[k].name, 'aria-label': SHOES[k].name, tabIndex: k === p.shoe ? 0 : -1 }, shoeArt(k, p.color, 38)); b.onclick = () => { p.shoe = k; list(); edit(p, 'arrive'); }; return b; })); shoes.onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const k = KINDS[(KINDS.indexOf(p.shoe) + d + KINDS.length) % KINDS.length]; $(`shoe-${p.id}-${k}`).click(); $(`shoe-${p.id}-${k}`).focus(); };
  const rows = el('ol', { className: 'route' }, el('li', {}, el('span', { className: 'dot', 'aria-hidden': 'true' }), cityBox(S, { id: 'from-' + p.id, label: `${called(p)} starts in`, value: unpack(S, p.from), placeholder: 'Starts in', onPick: c => { p.from = pack(c); list(); edit(p); } })));
  p.stops.forEach((s, j) => { const x = el('button', { type: 'button', className: 'x', textContent: '×', id: `x-${p.id}-${j}`, 'aria-label': `Remove the stop in ${s.c[0]}` }); x.onclick = () => { p.stops.splice(j, 1); list(); edit(p); }; rows.append(el('li', { className: 'stop' }, modeBox(`m-${p.id}-${j}`, `How they travel to ${s.c[0]}`, s.mode, m => { s.mode = m; edit(p); }), el('span', { className: 'via' }, flagOf(unpack(S, s.c)?.iso), s.c[0]), x)); });
  if (p.stops.length < STOPS) rows.append(el('li', {}, el('span', { className: 'plus', 'aria-hidden': 'true' }), cityBox(S, { id: 'add-' + p.id, label: 'Add a stop on the way', placeholder: 'Add a stop on the way', keep: false, onPick: c => { p.stops.push({ c: pack(c), mode: p.stops.at(-1)?.mode || 'plane' }); list(); edit(p); } })));
  rows.append(el('li', {}, modeBox('end-' + p.id, 'How they travel home', p.mode, m => { p.mode = m; edit(p); }), el('span', { className: 'goal', textContent: city(st.home)?.name || 'Home' })));
  const move = (d, icon, words) => { const b = el('button', { type: 'button', id: `${d < 0 ? 'up' : 'down'}-${p.id}`, disabled: !st.people[i + d], 'aria-label': `${called(p)} arrives ${words.toLowerCase()}` }, picture(icon), words); b.onclick = () => { st.people.splice(i, 1); st.people.splice(i + d, 0, p); list(); edit(p, 'arrive'); }; return b; }, del = el('button', { type: 'button', id: 'del-' + p.id, textContent: 'Remove' }); del.onclick = () => { const was = snap(); st.people.splice(i, 1); open = null; list(); touched(); commit(); offerUndo(was, `Removed ${called(p)}.`); };
  return el('div', { className: 'edit' }, el('div', { className: 'nameRow' }, el('div', {}, el('label', { htmlFor: name.id, textContent: 'Name' }), name), el('div', {}, el('label', { htmlFor: color.id, textContent: 'Colour' }), color)), el('div', { className: 'steps' }, stepper('ad-' + p.id, 'adults', p.adults, 1, 4, v => { p.adults = v; list(); edit(p, 'arrive'); }), stepper('ki-' + p.id, 'children', p.kids, 0, 4, v => { p.kids = v; list(); edit(p, 'arrive'); })), el('span', { className: 'lab', textContent: 'Shoes' }), shoes, el('span', { className: 'lab', textContent: 'Way home' }), rows, el('p', { className: 'hint warn', id: 'note-' + p.id, role: 'status', textContent: warn(p) }), el('div', { className: 'row' }, move(-1, UP, 'Earlier'), move(1, DOWN, 'Later'), del));
}
$('add').onclick = () => { touched(); const p = { id: newId(), name: '', adults: 1, kids: 0, shoe: KINDS[st.people.length % KINDS.length], color: COLORS.find(c => !st.people.some(q => q.color === c)) || COLORS[0], from: null, stops: [], mode: 'plane' }; st.people.push(p); open = p.id; list(); commit(); $('name-' + p.id).focus(); };
$('sort').onclick = () => { const km = p => film.trips[at(p)]?.km ?? -1; const far = new Map(st.people.map(p => [p, km(p)])); touched(); st.people.sort((a, b) => far.get(b) - far.get(a)); list(); commit(); };

/* ---------- the example, and undo ---------- */
const snap = () => structuredClone({ home: st.home, residents: st.residents, people: st.people, together: st.together, words: st.words, example: st.example });
function offerUndo(was, words) { undoTo = was; $('undoText').textContent = words; $('undoBar').hidden = false; clearTimeout(fade); fade = setTimeout(hideUndo, 20000); } function hideUndo() { clearTimeout(fade); undoTo = null; $('undoBar').hidden = true; }
$('undo').onclick = () => { if (!undoTo) return; Object.assign(st, undoTo); hideUndo(); fill(); commit(true); };
function intro() { $('mine').textContent = st.example ? 'Start with my family' : 'Clear all'; $('sample').textContent = st.example ? 'This family is an example.' : ''; $('back').hidden = st.example; }
$('mine').onclick = () => { const was = snap(); Object.assign(st, { home: st.home, residents: { name: '', count: 2 }, people: [], together: false, example: false, auto: true }); open = null; fill(); commit(true); offerUndo(was, 'Everyone is cleared.'); $('home').focus(); };
$('back').onclick = () => { const was = snap(); Object.assign(st, structuredClone(EXAMPLE), { example: true, auto: true }); st.people.forEach(p => { p.id = newId(); }); open = null; fill(); commit(true); offerUndo(was, 'The example is back.'); };

/* ---------- the other fields ---------- */
function fill() {
  $('homeBox').replaceChildren(cityBox(S, { id: 'home', label: 'Where home is', value: unpack(S, st.home), placeholder: 'City or town', onPick: c => { st.home = pack(c); touched(); list(); commit(true); } })); $('resName').value = st.residents.name; $('resBox').replaceChildren(stepper('resCount', 'people', st.residents.count, 0, 6, v => { st.residents.count = v; touched(); commit(); }));
  setSeg('arrive', st.together ? 'all' : 'one'); setSeg('units', st.units); for (const k of Object.keys(SHOWS)) $('show-' + k).checked = st[k]; for (const b of $('occasions').children) { const on = b.value === st.occasion; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; } intro(); list();
}
$('resName').oninput = e => { st.residents.name = e.target.value; touched(); commit(); };
for (const k of ['title', 'closing', 'line', 'date']) $(k).oninput = e => { (st.words[st.occasion] ??= {})[k] = e.target.value; commit(false, k === 'title' || k === 'date' ? film.titleAt : () => film.endAt()); };
/** Two tiles, a doormat and the door's colour: what an occasion looks like. */
function swatch(L) { const [a, b, c, d] = L.tiles, s = el('span', { className: 'art' }); s.innerHTML = `<svg viewBox="0 0 90 54" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><rect width="90" height="54" fill="${a}"/>${[0, 30, 60, 90].map(x => [9, 39, 69].map(y => `<circle cx="${x}" cy="${y}" r="13" fill="${b}"/><circle cx="${x}" cy="${y}" r="10" fill="${c}"/><circle cx="${x}" cy="${y}" r="4" fill="${a}"/>`).join('')).join('')}${[15, 45, 75].map(x => [24, 54].map(y => `<path d="M${x} ${y - 8}l5 8-5 8-5-8z" fill="${d}"/>`).join('')).join('')}<rect width="90" height="8" fill="${L.door}"/><rect x="22" y="20" width="46" height="22" rx="3" fill="${L.mat}"/><rect x="25.500" y="23.500" width="39" height="15" rx="1.500" fill="none" stroke="${L.matInk}" stroke-width="2"/></svg>`; return s; }

await boot({
  key: 'homecoming', film, name: () => (st ? say().title.trim() : '') || 'Homecoming',
  defaults: { occasion: 'cny', ...structuredClone(EXAMPLE), words: {}, units: 'km', example: true, ...Object.fromEntries(Object.keys(SHOWS).map(k => [k, true])) },
  async ready(shell) {
    S = shell; st = S.st; S.onChange = S.onStale = () => commit(); setFace('"Baloo 2","Barlow Condensed","Arial Narrow",sans-serif'); if (!LOOKS[st.occasion]) st.occasion = 'cny'; if (!unpack(S, st.home)) st.home = EXAMPLE.home; if (!st.words || typeof st.words !== 'object') st.words = {}; for (const k in st.words) for (const w in st.words[k]) if (typeof st.words[k][w] !== 'string') delete st.words[k][w];
    st.residents = { name: String(st.residents?.name ?? '').slice(0, 28), count: Math.min(6, Math.max(0, st.residents?.count | 0)) }; st.people = st.people.filter(p => p && typeof p === 'object').slice(0, MOST).map((p, i) => ({ id: newId(), name: String(p.name ?? '').slice(0, 28), adults: Math.min(4, Math.max(1, p.adults | 0)), kids: Math.min(4, Math.max(0, p.kids | 0)), shoe: KINDS.includes(p.shoe) ? p.shoe : KINDS[0], color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : COLORS[i], from: unpack(S, p.from) ? p.from : null, stops: (Array.isArray(p.stops) ? p.stops : []).filter(s => unpack(S, s?.c)).slice(0, STOPS).map(s => ({ c: s.c, mode: MODES[s.mode] ? s.mode : 'plane' })), mode: MODES[p.mode] ? p.mode : 'plane' }));
    await Promise.all([document.fonts.load('400 60px "Shrikhand"', 'AZaz09’é'), ...[600, 700, 800].map(w => document.fonts.load(`${w} 40px "Baloo 2"`, 'AZaz09’é'))]).catch(() => { });
    $('occasions').replaceChildren(...Object.entries(LOOKS).map(([k, L]) => { const b = el('button', { type: 'button', role: 'radio', value: k }, swatch(L), L.name); b.onclick = () => { st.occasion = k; fill(); commit(false, film.titleAt); }; return b; })); $('occasions').onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const k = [...$('occasions').children], b = k[(k.findIndex(x => x.value === st.occasion) + d + k.length) % k.length]; b.click(); b.focus(); };
    $('checks').replaceChildren(...Object.entries(SHOWS).map(([k, words]) => { const b = el('input', { type: 'checkbox', id: 'show-' + k }); b.onchange = () => { st[k] = b.checked; commit(false, k === 'title' ? film.titleAt : k === 'facts' || k === 'cat' ? () => film.endAt() : null); }; return el('label', {}, b, words); }));
    segs('arrive', [['one', 'One by one'], ['all', 'All together']], v => { st.together = v === 'all'; setSeg('arrive', v); touched(); commit(true); }); segs('units', [['km', 'Kilometres'], ['mi', 'Miles']], v => { st.units = v; setSeg('units', v); commit(); }); fill(); commit(true);
  },
});
