/* Trek: the fields. Settings live in shell.st; the names and choices for each trek's stops in st.own[id] = [{ name, on }]. */
import { $, boot, cityBox, el, modeBox, pack, segs, setSeg, unpack } from '../shell.js';
import { MODES } from '../modes.js';
import { film } from './film.js';
import { loadGround } from './ground.js';
import { ROUTES } from './routes.js';
import { far, high } from './signs.js';
const CHECKS = { title: 'Title', names: 'Stop names', heights: 'Heights', profile: 'Height profile', distance: 'Distance walked', days: 'Days', flags: 'Flags', clouds: 'Clouds', summary: 'Closing figures' };
// for the picker: days, km, highest point, and the height profile (0-99) at even steps along the trail
const CARDS = {
  kinabalu: { days: 2, km: 17, line: [2, 0, 3, 7, 11, 13, 18, 21, 26, 31, 35, 38, 44, 48, 51, 56, 61, 65, 73, 79, 82, 88, 93, 96, 99, 97, 94, 90, 84, 80, 74, 66, 62, 56, 52, 48, 45, 39, 36, 31, 26, 21, 19, 14, 11, 7, 3, 1, 2] },
  ebc: { days: 11, km: 109, line: [10, 5, 0, 1, 5, 6, 10, 18, 31, 40, 33, 27, 42, 40, 48, 52, 57, 62, 66, 71, 76, 80, 84, 88, 89, 84, 97, 86, 81, 78, 68, 60, 58, 53, 49, 42, 43, 29, 34, 40, 32, 19, 10, 6, 6, 3, 1, 5, 10] },
  abc: { days: 10, km: 91, line: [1, 1, 5, 8, 14, 19, 37, 41, 46, 52, 60, 63, 64, 68, 58, 51, 50, 37, 30, 36, 40, 28, 35, 42, 44, 45, 49, 58, 68, 75, 84, 94, 97, 89, 78, 72, 62, 52, 46, 41, 45, 41, 30, 36, 24, 19, 15, 13, 15] },
  mardi: { days: 4, km: 42, line: [1, 2, 10, 11, 10, 10, 16, 16, 21, 25, 26, 28, 26, 31, 29, 29, 29, 32, 37, 42, 45, 52, 57, 59, 62, 66, 73, 78, 82, 87, 89, 94, 94, 89, 87, 82, 78, 73, 66, 62, 59, 57, 52, 45, 37, 28, 17, 6, 0] },
  manaslu: { days: 9, km: 122, line: [0, 1, 3, 3, 4, 9, 12, 11, 14, 14, 17, 18, 26, 21, 23, 28, 28, 33, 30, 32, 41, 42, 49, 50, 53, 57, 62, 62, 64, 66, 69, 74, 81, 88, 93, 98, 96, 81, 69, 63, 57, 50, 45, 40, 38, 35, 31, 27, 23] },
  circuit: { days: 8, km: 99, line: [0, 4, 8, 16, 21, 22, 21, 21, 24, 25, 28, 32, 37, 36, 39, 40, 40, 41, 42, 43, 44, 45, 45, 46, 51, 58, 59, 60, 63, 66, 72, 72, 84, 94, 98, 88, 76, 61, 53, 48, 42, 40, 37, 27, 26, 25, 24, 24, 24] },
  langtang: { days: 6, km: 67, line: [0, 1, 3, 6, 11, 15, 22, 28, 31, 36, 37, 42, 44, 47, 50, 53, 55, 58, 60, 62, 65, 68, 75, 88, 99, 88, 75, 68, 66, 62, 60, 58, 55, 53, 50, 48, 44, 42, 37, 36, 31, 28, 22, 15, 11, 6, 3, 1, 0] },
  tmb: { days: 11, km: 167, line: [1, 17, 34, 17, 3, 12, 15, 38, 70, 86, 47, 44, 55, 83, 82, 66, 92, 78, 48, 17, 51, 62, 64, 68, 51, 84, 83, 51, 41, 30, 18, 5, 26, 28, 23, 59, 44, 20, 51, 78, 70, 28, 70, 56, 62, 91, 76, 27, 1] },
  camino: { days: 33, km: 769, line: [0, 84, 57, 27, 18, 38, 21, 19, 27, 28, 15, 27, 26, 37, 44, 51, 63, 54, 50, 49, 47, 45, 45, 49, 52, 50, 49, 51, 46, 49, 54, 48, 52, 66, 99, 27, 24, 27, 40, 85, 51, 23, 24, 39, 22, 19, 16, 7, 7] },
  rinjani: { days: 3, km: 38, line: [18, 18, 18, 19, 22, 23, 24, 24, 23, 25, 27, 29, 34, 38, 45, 54, 63, 67, 74, 79, 87, 94, 97, 88, 81, 77, 68, 65, 61, 50, 50, 48, 45, 47, 55, 63, 63, 54, 48, 42, 38, 31, 25, 18, 14, 10, 5, 2, 0] },
  fuji: { days: 2, km: 16, line: [2, 2, 1, 0, 3, 7, 10, 14, 19, 23, 29, 35, 43, 52, 59, 64, 69, 74, 79, 83, 88, 95, 95, 96, 96, 96, 96, 96, 95, 88, 82, 78, 71, 65, 60, 54, 47, 39, 32, 27, 22, 16, 10, 7, 3, 0, 1, 2, 2] },
  yushan: { days: 2, km: 21, line: [0, 3, 8, 15, 17, 20, 23, 20, 26, 30, 32, 36, 36, 46, 47, 48, 49, 51, 56, 59, 65, 72, 81, 89, 99, 89, 81, 73, 65, 59, 55, 50, 47, 45, 43, 41, 32, 31, 27, 26, 22, 17, 19, 16, 15, 14, 8, 3, 0] },
};
let S, st, data = null, asked = 0;
const R = () => ROUTES[st.trek], own = () => st.own[st.trek] ??= data.stops.map(s => ({ name: s.name, on: s.kind !== 'm' }));
const gap = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };

function commit(restart = false, look = null) {
  if (!data) return; const from = unpack(S, st.from), close = from && gap(from, R().place) < 60, set = length => film.set({ route: R(), d: data, title: st.titles[st.trek] ?? R().title, sub: st.subs[st.trek] ?? R().where, from: st.there && from && !close ? { name: from.name, country: from.country, lat: from.lat, lon: from.lon, iso: from.iso } : null, mode: st.mode, camera: st.camera, dawn: !!R().dawn && st.dawn, miles: st.units === 'mi', stops: data.stops.map((s, i) => ({ name: own()[i].name.trim() || s.name, on: own()[i].on })), length, show: Object.fromEntries(Object.keys(CHECKS).map(k => [k, st[k]])) });
  set(st.auto ? 0 : st.length); if (st.auto) { st.length = film.natural; set(st.length); } else if (st.length < film.least) { st.length = film.least; set(st.length); }
  $('nearInfo').textContent = st.there && close ? `${from.name} is right by the trail, so the video starts on the mountain.` : ''; $('fromBox').hidden = !st.there; draw(); S.refresh(restart); if (look != null) S.seek(look);
}
async function choose(id, restart = true) {
  const me = ++asked; st.trek = id; cards(); if (S.playing) S.play(false); try { const d = await loadGround('trek/' + id, m => { if (me === asked) $('load').textContent = m; }); if (me !== asked) return; data = d; if (st.own[id]?.length !== d.stops.length) delete st.own[id]; $('load').textContent = ''; stops(); commit(restart); }
  catch (e) { if (me === asked) $('load').textContent = `Could not load this trek: ${e.message}. Pick it again to retry.`; console.error(e); }
}

/* ---------- fields ---------- */
function cards() { for (const b of $('treks').children) { const on = b.value === st.trek; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; } }
function draw() {
  const set = (id, v) => { if (document.activeElement !== $(id)) $(id).value = v; }; set('title', st.titles[st.trek] ?? R().title); set('sub', st.subs[st.trek] ?? R().where); $('title').disabled = $('sub').disabled = !st.title; $('there').checked = st.there; $('dawn').checked = st.dawn; $('dawnBox').hidden = !R().dawn;
  for (const k of Object.keys(CHECKS)) $('show-' + k).checked = st[k]; setSeg('units', st.units); setSeg('camera', st.camera); $('reset').hidden = !own().some((s, i) => s.name !== data.stops[i].name);
  const mi = st.units === 'mi', ex = R().ex; $('info').textContent = `${far(data.dist, mi)} on foot in ${data.stops.at(-1).day} days, up to ${high(Math.max(...data.alt), mi)}. Hills are drawn ${ex} times their real height${ex > 5 ? ', or this long route would look flat' : ''}.`; $('view').setAttribute('aria-label', `Preview: ${R().name} as a 3D model, with someone walking the trail`);
  [...$('stops').children].forEach((li, i) => { li.querySelector('small').textContent = `Day ${data.stops[i].day}`; li.querySelector('small').append(el('br'), high(data.alt[data.stops[i].i], mi)); });
}
function stops() {
  $('stops').replaceChildren(...data.stops.map((s, i) => { const o = own()[i], box = el('input', { type: 'checkbox', id: `on-${i}`, checked: o.on, 'aria-label': `Stop at ${s.name}`, disabled: s.kind === 'm' }), name = el('input', { type: 'text', id: `name-${i}`, value: o.name, maxLength: 30, 'aria-label': `Name of stop ${i + 1}` });
    box.onchange = () => { o.on = box.checked; commit(false, o.on ? film.reach(i) : null); }; name.oninput = () => { o.name = name.value; commit(false, film.reach(i)); }; const li = el('li', {}, box, name, el('small')); li.hidden = s.kind === 'm'; return li; }));
}
$('reset').onclick = () => { own().forEach((s, i) => { s.name = data.stops[i].name; }); stops(); commit(); };
$('title').oninput = e => { st.titles[st.trek] = e.target.value; commit(); if (!S.playing) S.seek(film.titleAt); }; $('sub').oninput = e => { st.subs[st.trek] = e.target.value; commit(); if (!S.playing) S.seek(film.titleAt); };
$('there').onchange = e => { st.there = e.target.checked; commit(false, 0); }; $('dawn').onchange = e => { st.dawn = e.target.checked; commit(); };

await boot({
  key: 'trek-film', film, name: () => (st?.titles[st.trek] ?? R().title).trim() || R().name,
  defaults: { trek: 'kinabalu', from: ['Kuala Lumpur', 'Malaysia'], mode: 'plane', there: true, dawn: true, units: 'km', camera: 'follow', titles: {}, subs: {}, own: {}, ...Object.fromEntries(Object.keys(CHECKS).map(k => [k, true])) },
  async ready(shell) {
    S = shell; st = S.st; S.onChange = S.onStale = () => commit(); if (!ROUTES[st.trek]) st.trek = 'kinabalu'; if (!MODES[st.mode]) st.mode = 'plane'; if (!['follow', 'whole'].includes(st.camera)) st.camera = 'follow'; if (!unpack(S, st.from)) st.from = ['Kuala Lumpur', 'Malaysia'];
    await Promise.all([500, 600, 700, 800].map(w => document.fonts.load(`${w} 40px "National Park"`, 'AZaz09éñ’'))).catch(() => { });
    $('treks').replaceChildren(...Object.keys(CARDS).map(id => { const r = ROUTES[id], c = CARDS[id], deep = r.ink > '#cccccc', b = el('button', { type: 'button', role: 'radio', value: id }, el('b', { textContent: r.name }), el('small', { textContent: `${c.days} days, ${c.km} km` })), top = c.line.map((v, i) => `L${(i / (c.line.length - 1) * 180).toFixed(1)} ${(56 - v * .46).toFixed(1)}`).join(''); b.style.setProperty('--a', r.sky[deep ? 0 : 1]); b.style.setProperty('--b', deep ? '#fff' : r.foot); b.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 180 58" preserveAspectRatio="none" aria-hidden="true"><path d="M0 58${top}L180 58z" fill="${r.tints[{ camino: 3, fuji: 4 }[id] ?? 1][1]}"/><path d="M${top.slice(1)}" fill="none" stroke="${r.trail === '#ffffff' && !deep ? r.foot : r.trail}" stroke-width="2.500" vector-effect="non-scaling-stroke"/></svg>`); b.onclick = () => choose(id); return b; }));
    $('treks').onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const k = [...$('treks').children], b = k[(k.findIndex(x => x.value === st.trek) + d + k.length) % k.length]; b.focus(); b.click(); };
    $('ride').replaceChildren(cityBox(S, { id: 'from', label: 'City you left from', value: unpack(S, st.from), onPick: c => { st.from = pack(c); commit(false, 0); } }), modeBox('mode', 'How you got there', st.mode, m => { st.mode = m; commit(false, 0); }));
    $('checks').replaceChildren(...Object.entries(CHECKS).map(([k, words]) => { const b = el('input', { type: 'checkbox', id: 'show-' + k }); b.onchange = () => { st[k] = b.checked; commit(); }; return el('label', {}, b, words); }));
    segs('units', [['km', 'km, m'], ['mi', 'mi, ft']], v => { st.units = v; commit(); }); segs('camera', [['follow', 'Follow'], ['whole', 'Whole']], v => { st.camera = v; commit(); }); await choose(st.trek);
  },
});
