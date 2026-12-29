/* Door to door: the fields. Settings live in shell.st; each trip keeps its own cities, nights and ways in st.own[id]. */
import { $, boot, cityBox, el, modeBox, pack, picture, segs, setSeg, unpack } from '../shell.js';
import { MODES } from '../modes.js';
import { film } from './film.js';
import { loadGround } from '../trek/ground.js';
import { ROUTES } from '../trek/routes.js';
import { BOOT, TRIPS, WAYS } from './trips.js';
const CHECKS = { title: 'Title', days: 'Days and dates', distance: 'Distances', heights: 'Heights', names: 'Place names', flags: 'Flags', line: 'Journey line', clouds: 'Clouds', summary: 'Closing figures' }, MOST = 4;
const NIGHTS = { tmb: { gate: 1, base: 1, after: 1, last: 1 }, ebc: { gate: 1, base: 0, after: 1, last: 1 }, kinabalu: { gate: 1, base: 0, after: 0, last: 1 }, fuji: { gate: 1, base: 0, after: 0, last: 2 } };
let S, st, trek = null, land = null, asked = 0;
const C = () => TRIPS[st.trip], R = () => ROUTES[C().trek], city = c => ({ name: c.name, country: c.country, lat: c.lat, lon: c.lon, iso: c.iso }), read = p => { const c = unpack(S, p); return c ? city(c) : null; };
/** A trip's own choices. via and back: [[name, country], mode]: stops on the way out and on the way home. */
const own = () => st.own[st.trip] ??= { via: [], fly: 'plane', back: [], homeBy: 'plane', way: C().ways[0], wayBack: C().ways[1] || C().ways[0], nights: { ...NIGHTS[st.trip] } };

function commit(restart = false, look = null) {
  if (!trek || !land) return; const w = own(), home = read(st.home), via = w.via.map(([p, m]) => ({ city: read(p), mode: m })).filter(s => s.city), back = w.back.map(([p, m]) => ({ city: read(p), mode: m })).filter(s => s.city), gate = C().gate, out = [{ city: home }, ...via, { city: gate, mode: w.fly }], tidy = list => list.filter((s, i) => !i || s.city.lat !== list[i - 1].city.lat || s.city.lon !== list[i - 1].city.lon);
  const set = length => film.set({ trip: C(), route: R(), d: trek, r: land, title: st.titles[st.trip] ?? C().title, sub: st.subs[st.trip] ?? C().sub, start: /^\d{4}-\d\d-\d\d$/.test(st.start) ? st.start : '', out: tidy(out), back: tidy([{ city: gate }, ...back, { city: home, mode: w.homeBy }]).slice(1), way: w.way, wayBack: w.wayBack, nights: w.nights, home: st.return, dawn: true, miles: st.units === 'mi', length, show: Object.fromEntries(Object.keys(CHECKS).map(k => [k, st[k]])) });
  set(st.auto ? 0 : st.length); if (st.auto) { st.length = film.natural; set(st.length); } else if (st.length < film.least) { st.length = film.least; set(st.length); } draw(); S.refresh(restart); if (look) S.seek(film.stages()[look]);
}
async function choose(id, restart = true) {
  const me = ++asked; st.trip = id; for (const b of $('treks').children) { const on = b.value === id; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; } if (S.playing) S.play(false);
  try { const say = m => { if (me === asked) $('load').textContent = m; }, [a, b] = await Promise.all([loadGround('trek/' + C().trek, say), loadGround('door/' + id, say)]); if (me !== asked) return; trek = a; land = b; $('load').textContent = ''; const w = own(); if (!C().ways.includes(w.way)) w.way = C().ways[0]; if (!C().ways.includes(w.wayBack)) w.wayBack = C().ways[0]; list(); commit(restart); }
  catch (e) { if (me === asked) $('load').textContent = `Could not load this trip: ${e.message}. Pick it again to retry.`; console.error(e); }
}

/* ---------- the itinerary ---------- */
const stay = (id, words, key) => { const w = own(), out = el('output', { id: 'n-' + key, textContent: nightsText(w.nights[key]) }), less = el('button', { type: 'button', textContent: '−', 'aria-label': `Fewer nights ${words}`, id: `less-${key}` }), more = el('button', { type: 'button', textContent: '+', 'aria-label': `More nights ${words}`, id: `more-${key}` }), step = d => { w.nights[key] = Math.min(30, Math.max(0, w.nights[key] + d)); out.textContent = nightsText(w.nights[key]); commit(); }; less.onclick = () => step(-1); more.onclick = () => step(1); return el('div', { className: 'nights' }, less, out, more, words); };
const nightsText = n => n === 1 ? '1 night' : `${n} nights`;
const pick = (id, label, ways, value, set) => { const box = el('div', { className: 'seg', id, role: 'radiogroup', 'aria-label': label }); queueMicrotask(() => { segs(id, ways.map(w => [w, WAYS[w].name]), v => { set(v); setSeg(id, v); commit(false, id === 'way' ? 'ride' : 'back'); list(); }); setSeg(id, value); }); return box; };
function hops(key, last, endMode, look) { // cities between home and the airport, with how you got to each
  const w = own(), rows = w[key].map(([p, m], i) => { const c = read(p), x = el('button', { type: 'button', className: 'x', textContent: '×', 'aria-label': `Remove ${c?.name}` }); x.onclick = () => { w[key].splice(i, 1); list(); commit(false, look); }; return el('div', { className: 'line' }, el('span', { textContent: `Stop in ${c?.name}` }), modeBox(`${key}-m${i}`, `How to get to ${c?.name}`, m, v => { w[key][i][1] = v; commit(false, look); }), x); });
  rows.push(el('div', { className: 'line end' }, el('span', { textContent: `On to ${last}` }), modeBox(`${key}-end`, `How to get to ${last}`, w[endMode], v => { w[endMode] = v; commit(false, look); }))); if (w[key].length < MOST) rows.push(el('div', { className: 'add' }, cityBox(S, { id: `${key}-add`, label: 'Add a stop on the way', placeholder: 'Add a stop on the way', keep: false, onPick: c => { w[key].push([pack(c), 'plane']); list(); commit(false, look); $(`${key}-add`)?.focus(); } }))); return rows;
}
const row = (icon, title, id, ...rest) => el('li', {}, el('span', { className: 'face' }, picture(icon)), el('div', {}, el('h3', { textContent: title }), el('p', { id: 'when-' + id }), ...rest));
function list() {
  const w = own(), c = C(), at = document.activeElement?.id, back = el('input', { type: 'checkbox', id: 'return', checked: st.return }); back.onchange = () => { st.return = back.checked; list(); commit(false, st.return ? 'back' : 'end'); };
  $('plan').replaceChildren(row(MODES.plane.icon, `To ${c.gate.name}`, 'out', el('span', { className: 'lab', textContent: 'From' }), cityBox(S, { id: 'home', label: 'Home city', value: unpack(S, st.home), onPick: q => { st.home = pack(q); list(); commit(false, 'out'); } }), ...hops('via', c.gate.name, 'fly', 'out'), stay('gate', `in ${c.gate.name}`, 'gate')),
    row(WAYS[w.way].icon, `${c.gate.name} to ${c.base.name}`, 'ride', ...(c.ways.length > 1 ? [pick('way', 'How to get to the mountains', c.ways, w.way, v => { w.way = v; })] : []), stay('base', `in ${c.base.name}`, 'base')),
    row(BOOT, R().name, 'trek', stay('after', `in ${c.base.name} afterwards`, 'after')),
    ...(st.return ? [row(WAYS[w.wayBack].icon, `Back to ${c.gate.name}`, 'back', ...(c.ways.length > 1 ? [pick('wayBack', 'How to get back from the mountains', c.ways, w.wayBack, v => { w.wayBack = v; })] : []), stay('last', `in ${c.gate.name}`, 'last')), row(MODES.plane.icon, 'Home', 'home', ...hops('back', read(st.home)?.name || 'home', 'homeBy', 'home'))] : []));
  $('plan').append(el('li', {}, el('span'), el('label', { className: 'tick' }, back, el('span', { textContent: 'Show the way home' })))); $('plan').style.setProperty('--tint', R().sign); $('plan').style.setProperty('--on', R().signInk); if (at && document.activeElement?.id !== at) $(at)?.focus();
}
function draw() {
  const set = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v; }; set('title', st.titles[st.trip] ?? C().title); set('sub', st.subs[st.trip] ?? C().sub); set('start', st.start); $('title').disabled = $('sub').disabled = !st.title; for (const k of Object.keys(CHECKS)) $('show-' + k).checked = st[k]; setSeg('units', st.units);
  const D = film.day(), date = n => { if (!st.start) return ''; const d = new Date(st.start + 'T12:00:00'); d.setDate(d.getDate() + n - 1); return isNaN(d) ? '' : ', ' + d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }; for (const [id, a, b] of [['out', 1], ['ride', D.ride], ['trek', D.trek, D.top], ['back', D.back], ['home', D.home]]) if ($('when-' + id)) $('when-' + id).textContent = b > a ? `Days ${a} to ${b}${date(a)}` : `Day ${a}${date(a)}`;
  $('info').textContent = film.facts.slice(1).map(f => f.join(' ')).join(', ') + `. ${D.all} ${D.all > 1 ? 'days' : 'day'} in all.`; $('view').setAttribute('aria-label', `Preview: a trip from ${read(st.home)?.name} to ${C().gate.name}, ${C().base.name} and the ${R().name}`);
}
$('title').oninput = e => { st.titles[st.trip] = e.target.value; commit(); if (!S.playing) S.seek(film.titleAt); }; $('sub').oninput = e => { st.subs[st.trip] = e.target.value; commit(); if (!S.playing) S.seek(film.titleAt); }; $('start').onchange = e => { st.start = e.target.value; commit(); };

await boot({
  key: 'door-to-door', film, name: () => (st?.titles[st.trip] ?? C().title).trim() || C().name,
  defaults: { trip: 'tmb', home: ['Kuala Lumpur', 'Malaysia'], start: '2027-06-19', return: true, units: 'km', titles: {}, subs: {}, own: {}, ...Object.fromEntries(Object.keys(CHECKS).map(k => [k, true])) },
  async ready(shell) {
    S = shell; st = S.st; S.onChange = S.onStale = () => commit(); if (!TRIPS[st.trip]) st.trip = 'tmb'; if (!unpack(S, st.home)) st.home = ['Kuala Lumpur', 'Malaysia'];
    await Promise.all([500, 600, 700, 800].map(w => document.fonts.load(`${w} 40px "National Park"`, 'AZaz09éñ’'))).catch(() => { });
    $('treks').replaceChildren(...Object.entries(TRIPS).map(([id, t]) => { const r = ROUTES[t.trek], deep = r.ink > '#cccccc', b = el('button', { type: 'button', role: 'radio', value: id }, el('b', { textContent: t.name }), el('small', { textContent: `${t.ways.map(w => WAYS[w].name).slice(0, 2).join(' or ')}, then ${t.days} days on foot` })); b.style.setProperty('--a', r.sky[deep ? 0 : 1]); b.style.setProperty('--b', deep ? '#fff' : r.foot); b.onclick = () => choose(id); return b; }));
    $('treks').onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const k = [...$('treks').children], b = k[(k.findIndex(x => x.value === st.trip) + d + k.length) % k.length]; b.focus(); b.click(); };
    $('checks').replaceChildren(...Object.entries(CHECKS).map(([k, words]) => { const b = el('input', { type: 'checkbox', id: 'show-' + k }); b.onchange = () => { st[k] = b.checked; commit(); }; return el('label', {}, b, words); })); segs('units', [['km', 'km, m'], ['mi', 'mi, ft']], v => { st.units = v; commit(); }); await choose(st.trip);
  },
});
