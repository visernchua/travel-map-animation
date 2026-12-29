import { $, boot, cityBox, el, modeBox, pack, picture, segs, setSeg, unpack } from '../shell.js';
import { MODES, tallyModes } from '../modes.js';
import { LOOKS, inkFonts } from './looks.js';
import { far, film } from './film.js';
const MOST = 12, NS = 'http://www.w3.org/2000/svg';
const EXAMPLE = [['Zanzibar', 'Tanzania', 'plane'], ['Aden', 'Yemen', 'ship'], ['Cairo', 'Egypt', 'plane'], ['Istanbul', 'Turkey', 'ship'], ['Tbilisi', 'Georgia', 'train'], ['Samarkand', 'Uzbekistan', 'car']].map(([a, b, m]) => ({ c: [a, b], m }));
let S, back = null, open = -1, letters = '', idle = 0;

/* ---------- film ---------- */
const real = () => { const l = []; for (const p of S.st.trip) { const c = unpack(S, p.c); if (c && l.at(-1)?.c !== c) l.push({ c, m: p.m }); } return l; }; // the same place twice in a row counts once
function commit(restart = false) {
  const st = S.st, l = real(); if (l.length < 2) { say(l); if (S.film.timing) S.save(); return; }
  film.set({ stops: l.map(p => p.c), modes: l.slice(1).map(p => p.m), title: st.title, look: st.look, unit: st.unit, showTitle: st.showTitle, showDistance: st.showDistance, showNames: st.showNames, drawings: st.drawings, wear: st.wear });
  st.length = st.auto ? film.natural : Math.min(180, Math.max(film.least, st.length)); film.time(st.length); $('fitLen').checked = st.auto; S.refresh(restart); say(l); warm(); type(l);
}
/** Letters outside western Europe come in a separate font file: fetch them when a name first needs one, then lay the map out again. */
async function type(l) { const need = [...new Set(S.st.title + l.map(p => p.c.name).join(''))].filter(x => x.charCodeAt(0) > 255 && !letters.includes(x)).join(''); if (!need) return; letters += need; await inkFonts(need); film.forget(); S.refresh(false); warm(); }
function warm() { clearTimeout(idle); const go = () => { if (S.exporting || document.hidden) { idle = setTimeout(go, 600); return; } const v = $('view'); if (film.ahead(v.width, v.height, S.time, S.playing ? 5 : 12)) idle = setTimeout(go, S.playing ? 24 : 8); }; idle = setTimeout(go, 120); }
function say(l) {
  const st = S.st, w = []; $('example').hidden = !st.trip.length; $('exampleText').textContent = st.example ? 'This is an example trip.' : `${st.trip.length} of ${MOST} places`; $('fresh').textContent = st.example ? 'Start your own' : 'Clear all'; $('info').textContent = l.length < 2 ? (l.length ? 'Add one more place to draw the route. Until then the preview keeps the last trip.' : 'Add two or more places. Until then the preview keeps the last trip.') : `${far(film.km, st.unit)}: ${tallyModes(l.slice(1).map(p => p.m))}`;
  const raw = st.trip.map(p => unpack(S, p.c)); raw.forEach((c, i) => { if (i && c === raw[i - 1]) w.push(`${c.name} is listed twice in a row, so the map shows it once.`); });
  if (l.length > 1) for (const g of film.legs) { const [a, b] = g.inland; if (g.mode === 'ship') for (const [c, d] of [[g.from, a], [g.to, b]]) { if (d > 250) w.push(`${c.name} is about ${far(d, st.unit)} from the sea, so the ship’s line crosses land there.`); } else if (g.mode !== 'plane' && g.wet > .16) w.push(`The line from ${g.from.name} to ${g.to.name} runs over water. If you went by ship or by air, change it above.`); }
  $('warn').replaceChildren(...[...new Set(w)].slice(0, 4).map(textContent => el('li', { textContent })));
}

/* ---------- the list of places ---------- */
const keep = text => { back = { trip: structuredClone(S.st.trip), title: S.st.title, example: S.st.example, text }; $('undoText').textContent = text; $('undoLine').hidden = !text; }, noUndo = () => { back = null; $('undoLine').hidden = true; };
const changed = (restart = true) => { S.st.example = false; list(); commit(restart); };
function move(i, to) { const t = S.st.trip; if (to < 0 || to >= t.length || to === i) return; noUndo(); t.splice(to, 0, ...t.splice(i, 1)); if (open >= 0) open = to; changed(); (open >= 0 ? $('up' + to).disabled ? $('down' + to) : $('up' + to) : $('grip' + to)).focus(); }
function list() {
  const t = S.st.trip, dots = 'M9 5a1.7 1.7 0 1 1-3.4 0A1.7 1.7 0 0 1 9 5zm9.4 0A1.7 1.7 0 1 1 15 5a1.7 1.7 0 0 1 3.4 0zM9 12a1.7 1.7 0 1 1-3.4 0A1.7 1.7 0 0 1 9 12zm9.4 0a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 0 1 3.4 0zM9 19a1.7 1.7 0 1 1-3.4 0A1.7 1.7 0 0 1 9 19zm9.4 0a1.7 1.7 0 1 1-3.4 0 1.7 1.7 0 0 1 3.4 0z';
  $('stops').replaceChildren(...t.map((p, i) => {
    const c = unpack(S, p.c), name = c.name, box = cityBox(S, { id: 'stop' + i, label: i ? `Place ${i + 1}` : 'Start', value: c, onPick: q => { noUndo(); p.c = pack(q); changed(); } }), li = el('li', {}, i ? modeBox('mode' + i, `How you get to ${name}`, p.m, m => { p.m = m; S.st.example = false; commit(true); }) : el('span', { className: 'dot', 'aria-hidden': 'true' }), box);
    const grip = el('button', { type: 'button', id: 'grip' + i, className: 'grip', title: 'Drag to reorder, or press for buttons', 'aria-label': `Move ${name}`, 'aria-expanded': String(open === i) }, picture(dots)); drag(grip, li, i); grip.onclick = () => { open = open === i ? -1 : i; list(); $('grip' + i).focus(); }; grip.onkeydown = e => { const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (d) { e.preventDefault(); open = -1; move(i, i + d); } };
    li.append(grip, el('button', { type: 'button', id: 'del' + i, className: 'x', textContent: '×', 'aria-label': `Remove ${name}`, onclick: () => { keep(`${name} removed.`); t.splice(i, 1); open = -1; changed(); $('undo').focus(); } }));
    if (open === i) li.append(el('div', { className: 'moves' }, el('button', { type: 'button', id: 'up' + i, textContent: 'Move up', disabled: i === 0, onclick: () => move(i, i - 1) }), el('button', { type: 'button', id: 'down' + i, textContent: 'Move down', disabled: i === t.length - 1, onclick: () => move(i, i + 1) }))); return li;
  }));
  const last = t.length ? unpack(S, t.at(-1).c) : null, room = MOST - t.length;
  $('add').replaceChildren(room > 0 ? cityBox(S, { id: 'addCity', label: t.length ? 'Add a place, or several in one sentence' : 'First place, or the whole trip in one sentence', placeholder: t.length ? 'Add a place' : 'Oslo, then train to Bergen', keep: false, prefix: last, onPick: c => { noUndo(); t.push({ c: pack(c), m: 'plane' }); changed(t.length > 1); $('addCity')?.focus(); }, onRoute: r => { noUndo(); const m = last ? r.modes : ['plane', ...r.modes], cut = r.stops.length > room; r.stops.slice(0, room).forEach((c, i) => t.push({ c: pack(c), m: m[i] || 'plane' })); changed(); if (cut) $('info').textContent += `. Only the first ${MOST} places fit on one map.`; $('addCity')?.focus(); } }) : el('p', { className: 'hint', textContent: `One map holds ${MOST} places. Remove one to add another.` }));
}
function drag(grip, li, i) { // works with a mouse, a pen or a finger
  let y0 = 0, on = false, to = i; grip.onpointerdown = e => { if (e.button) return; y0 = e.clientY; on = false; to = i; grip.setPointerCapture(e.pointerId); };
  grip.onpointermove = e => { if (!grip.hasPointerCapture(e.pointerId)) return; if (!on && Math.abs(e.clientY - y0) < 6) return; on = true; li.classList.add('drag'); const all = [...$('stops').children]; to = all.findIndex(x => { const r = x.getBoundingClientRect(); return e.clientY < r.bottom; }); if (to < 0) to = all.length - 1; all.forEach((x, k) => x.classList.toggle('over', k === to && k !== i)); };
  grip.onpointerup = () => { if (on) { grip.addEventListener('click', e => e.stopImmediatePropagation(), { capture: true, once: true }); li.classList.remove('drag'); open = -1; if (to !== i) move(i, to); else list(); } }; grip.onpointercancel = () => { if (on) list(); };
}

/* ---------- map settings ---------- */
function swatch(L) { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 100 52'); s.setAttribute('preserveAspectRatio', 'xMidYMid slice'); s.setAttribute('aria-hidden', 'true'); const add = (d, a) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); for (const [k, v] of Object.entries(a)) p.setAttribute(k, v); s.append(p); }; add('M0 0h100v52H0z', { fill: L.sea }); add('M0 0h46c-3 7 4 10 1 16s-9 5-8 12 8 7 6 13-6 5-6 11H0z', { fill: L.paper, stroke: L.ink, 'stroke-width': 1.6 }); add('M100 30c-8-3-13 1-19 6s-9 9-7 16h26z', { fill: L.paper, stroke: L.ink, 'stroke-width': 1.6 }); add('M10 40l7-12 7 12M19 33l5-8 8 15', { fill: 'none', stroke: L.ink, 'stroke-width': 1.4 }); add('M16 14C42 4 66 14 88 42', { fill: 'none', stroke: L.route, 'stroke-width': 3.4, 'stroke-linecap': 'round' }); return s; }
const CHECKS = [['showTitle', 'Title'], ['showDistance', 'Distance and scale'], ['showNames', 'City names'], ['drawings', 'Mountains, trees, ships and sea creatures'], ['wear', 'Wear of old film']];
function marks() { for (const b of $('looks').children) b.setAttribute('aria-pressed', String(b.value === S.st.look)); setSeg('unit', S.st.unit); }

await boot({
  key: 'explorer-map', film, name: () => S?.st.title.trim() || 'Old explorer map',
  defaults: { trip: EXAMPLE, example: true, title: 'Zanzibar to Samarkand', look: 'verdigris', unit: 'km', showTitle: true, showDistance: true, showNames: true, drawings: true, wear: true, music: 'road' },
  async ready(shell) {
    S = shell; const st = S.st; st.trip = st.trip.filter(p => p && unpack(S, p.c)).map(p => ({ c: p.c, m: MODES[p.m] ? p.m : 'plane' })).slice(0, MOST); if (!LOOKS[st.look]) st.look = 'verdigris'; if (st.unit !== 'miles') st.unit = 'km'; st.title = String(st.title).slice(0, 48); if (real().length < 2) Object.assign(st, { trip: structuredClone(EXAMPLE), example: true, title: 'Zanzibar to Samarkand' });
    $('load').textContent = 'Drawing the map'; await inkFonts(st.title + real().map(p => p.c.name).join('')); await new Promise(r => setTimeout(r, 20));
    S.onChange = S.onStale = () => commit(false); $('title').value = st.title; $('title').oninput = e => { st.title = e.target.value; commit(false); };
    $('looks').replaceChildren(...Object.entries(LOOKS).map(([k, L]) => el('button', { type: 'button', value: k, onclick: () => { st.look = k; marks(); commit(false); } }, swatch(L), el('span', { textContent: L.name }))));
    $('checks').replaceChildren(...CHECKS.map(([k, n]) => el('label', { htmlFor: k }, el('input', { type: 'checkbox', id: k, checked: st[k], onchange: e => { st[k] = e.target.checked; commit(false); } }), n)));
    segs('unit', [['km', 'Kilometres'], ['miles', 'Miles']], v => { st.unit = v; marks(); commit(false); }); marks();
    $('len').after(el('div', { className: 'checks' }, el('label', { htmlFor: 'fitLen' }, el('input', { type: 'checkbox', id: 'fitLen', checked: st.auto, onchange: e => { st.auto = e.target.checked; commit(false); } }), 'Set the length to suit the trip')));
    $('fresh').onclick = () => { keep(st.example ? 'Example cleared.' : 'Trip cleared.'); st.trip = []; st.title = $('title').value = ''; open = -1; changed(false); $('addCity').focus(); };
    $('undo').onclick = () => { if (!back) return; Object.assign(st, { trip: back.trip, title: back.title, example: back.example }); $('title').value = st.title; noUndo(); open = -1; list(); commit(true); $('stop0')?.focus(); };
    list(); commit(true);
  },
});
