/* The page for Fill the world: ticking countries, ordering them, and what the video shows. */
import { $, boot, el, flagOf, picture } from '../shell.js';
import { CONTINENTS, OTHER, PLACES, WORLD, byIso, inContinent, matches, readList } from './countries.js';
import { film, goodLength } from './film.js';
let S, st;
const GRIP = 'M8 5h3v3H8zM13 5h3v3h-3zM8 10.5h3v3H8zM13 10.5h3v3h-3zM8 16h3v3H8zM13 16h3v3h-3z', CHECKS = [['title', 'Title'], ['counter', 'Counter'], ['tally', 'Collected flags'], ['names', 'Country names'], ['continents', 'Continents'], ['plane', 'Airplane'], ['clouds', 'Clouds']];
const DEFAULTS = { list: ['my', 'th', 'jp', 'au', 'nz', 'za', 'ke', 'eg', 'it', 'no', 'gl', 'ca', 'us', 'mx', 'br'], home: 'my', homeAdded: false, example: 2, title: 'My world so far', show: Object.fromEntries(CHECKS.map(([k]) => [k, true])), length: 30 };
const smallFlag = iso => { const f = flagOf(iso); return f.hidden ? el('span', { className: 'blankflag', 'aria-hidden': 'true' }) : f; }, many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`, counted = () => st.list.filter(i => byIso.get(i).counted).length;

/* ---------- film ---------- */
let wait = 0, look = null;
function commit({ restart = false, show = null } = {}) {
  clearTimeout(wait); film.set({ list: [...st.list], home: st.home, title: st.title.trim(), show: { ...st.show }, length: st.length, auto: st.auto }); st.length = film.duration; $('autoLen').checked = st.auto; S.refresh(restart); info();
  const s = show && film.inTime.find(x => x.iso === show); if (s) S.seek(Math.min(film.duration, s.t + Math.min(s.long, .9)));
}
/** After a change to the list: the page answers at once, the film a moment later, so ticking many in a row stays quick. */
const soon = show => { look = show ?? null; clearTimeout(wait); wait = setTimeout(() => commit({ show: look }), 220); };
function info() {
  const n = st.list.length, w = film.waved, f = film.flown; let s = '';
  if (!n) s = 'Nothing is filled in yet. Tick a country above and it lights up on the globe.';
  else if (n === 1) s = st.home ? 'Only home so far.' : 'One country so far.';
  else if (!w) s = `${st.show.plane ? 'The airplane flies to every country' : 'Every country gets its own moment'}, quicker as the list grows.`;
  else { const best = goodLength(n, film.angles()); s = (f ? `The first ${f + 1} are visited one by one. ` : '') + `The other ${w} light up as the globe turns.` + (!st.auto && n <= 27 ? ` At ${best} s there is time to visit them all.` : f ? '' : ' A longer video visits the first ones one by one.'); }
  $('info').textContent = s;
}

/* ---------- the list, with undo ---------- */
const past = []; let hideUndo = 0;
const keepState = () => ({ list: [...st.list], home: st.home, homeAdded: st.homeAdded, example: st.example });
function change(f, says, show) { const was = keepState(); f(); if (st.example) st.example = st.list.length ? 1 : 0; if (says) { past.push([was, says]); if (past.length > 40) past.shift(); offer(says); } else offer(''); draw(); soon(show); }
function offer(says) { clearTimeout(hideUndo); $('undo').hidden = !says; $('undoText').textContent = says; if (says) hideUndo = setTimeout(() => { $('undo').hidden = true; }, 20000); }
function undo() { const p = past.pop(); if (!p) return; Object.assign(st, p[0]); draw(); soon(); offer(''); $('findInfo').textContent = 'Undone.'; }
const add = iso => { if (st.list.includes(iso)) return; change(() => st.list.push(iso), '', iso); };
function remove(iso) { if (!st.list.includes(iso)) return; change(() => { st.list = st.list.filter(i => i !== iso); if (st.home === iso) { st.home = ''; st.homeAdded = false; } }, `Removed ${byIso.get(iso).name}.`); }
function setHome(iso) {
  change(() => { if (st.home && st.homeAdded) st.list = st.list.filter(i => i !== st.home); const had = st.list.includes(iso); st.home = iso; st.homeAdded = !!iso && !had; if (iso) st.list = [iso, ...st.list.filter(i => i !== iso)]; }, iso ? `Home is now ${byIso.get(iso).name}.` : 'No home country.');
}
function moveTo(iso, to) { const from = st.list.indexOf(iso), low = st.home ? 1 : 0; to = Math.min(st.list.length - 1, Math.max(low, to)); if (from < low || from === to || from < 0) return false; change(() => { st.list.splice(from, 1); st.list.splice(to, 0, iso); }, `Moved ${byIso.get(iso).name} to ${to + 1}.`); return true; }

/* ---------- drawing the page ---------- */
const boxes = new Map(), rows = new Map(), groups = new Map();
function buildPicker() {
  $('picker').replaceChildren(...[...CONTINENTS, OTHER].map(([id, name]) => {
    const out = el('output'), list = el('ul', {}, ...PLACES.filter(p => p.cont === id).map(p => { const b = el('input', { type: 'checkbox', id: 'c-' + p.iso }), li = el('li', {}, el('label', {}, b, smallFlag(p.iso), el('span', { textContent: p.name }))); b.onchange = () => b.checked ? add(p.iso) : remove(p.iso); boxes.set(p.iso, { b, li }); return li; }));
    const d = el('details', { id: 'g-' + id }, el('summary', {}, el('span', { textContent: name }), out), list); groups.set(id, { d, out, open: false }); return d;
  }), el('p', { className: 'hint none', id: 'noMatch', textContent: 'No country by that name. Try another spelling.', hidden: true }));
}
function buildHome() { $('home').replaceChildren(el('option', { value: '', textContent: 'None' }), ...[...CONTINENTS, OTHER].map(([id, name]) => el('optgroup', { label: name }, ...PLACES.filter(p => p.cont === id).map(p => el('option', { value: p.iso, textContent: p.name }))))); }
function rowOf(iso) {
  if (rows.has(iso)) return rows.get(iso); const p = byIso.get(iso), grip = el('button', { type: 'button', className: 'grip' }, picture(GRIP)), note = el('small'), at = el('input', { className: 'at', type: 'text', inputMode: 'numeric', id: 'at-' + iso, 'aria-label': `Place of ${p.name} in the order` }), x = el('button', { type: 'button', className: 'x', textContent: '×', 'aria-label': `Remove ${p.name}` });
  grip.setAttribute('aria-label', `Move ${p.name}: drag, or press the up and down arrow keys`); const li = el('li', {}, grip, smallFlag(iso), el('span', { className: 'who' }, p.name, note), at, x);
  x.onclick = () => { const i = st.list.indexOf(iso); remove(iso); const next = st.list[Math.min(i, st.list.length - 1)]; (next ? rows.get(next)?.li.querySelector('.x') : $('find'))?.focus({ preventScroll: true }); };
  at.onfocus = () => at.select(); at.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); at.blur(); } }; at.onblur = () => { const n = parseInt(at.value, 10); if (Number.isFinite(n) && n - 1 !== st.list.indexOf(iso) && moveTo(iso, n - 1)) li.scrollIntoView({ block: 'nearest' }); at.value = st.list.indexOf(iso) + 1; };
  grip.onkeydown = e => { const d = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!d) return; e.preventDefault(); if (moveTo(iso, st.list.indexOf(iso) + d)) { grip.focus(); li.scrollIntoView({ block: 'nearest' }); } }; grip.onpointerdown = e => drag(e, iso, li);
  const r = { li, at, grip, note }; rows.set(iso, r); return r;
}
/** Drag a row. The other rows step around it, so it never leaves the page under the finger. */
function drag(e, iso, li) {
  if (e.button || st.home === iso) return; e.preventDefault(); const list = $('order'); let y = e.clientY, on = true; li.classList.add('held'); list.classList.add('moving');
  const step = () => {
    if (!on) return; const b = list.getBoundingClientRect(), edge = 46; if (y < b.top + edge) list.scrollTop -= Math.min(16, (b.top + edge - y) * .3); else if (y > b.bottom - edge) list.scrollTop += Math.min(16, (y - b.bottom + edge) * .3);
    for (let k = 0; k < 400; k++) { const p = li.previousElementSibling, n = li.nextElementSibling; if (p && p.dataset.home !== '1') { const r = p.getBoundingClientRect(); if (y < r.top + r.height / 2) { li.after(p); continue; } } if (n) { const r = n.getBoundingClientRect(); if (y > r.top + r.height / 2) { li.before(n); continue; } } break; } requestAnimationFrame(step);
  };
  const move = q => { y = q.clientY; }, end = () => { if (!on) return; on = false; removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); li.classList.remove('held'); list.classList.remove('moving'); moveTo(iso, [...list.children].indexOf(li)); };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end); requestAnimationFrame(step);
}
function draw() {
  const on = new Set(st.list), c = counted(), others = st.list.length - c; for (const [iso, { b }] of boxes) b.checked = on.has(iso);
  for (const [id, g] of groups) { const n = st.list.filter(i => byIso.get(i).cont === id).length; g.out.textContent = id === 'XX' ? n ? `${n} added` : '' : `${n} of ${inContinent(id)}`; }
  const want = st.list.map((iso, i) => { const r = rowOf(iso), p = byIso.get(iso), home = st.home === iso; if (document.activeElement !== r.at) r.at.value = i + 1; r.at.disabled = r.grip.disabled = home; r.grip.style.visibility = home ? 'hidden' : ''; r.li.dataset.home = home ? '1' : ''; r.note.textContent = [home ? 'Home' : '', p.counted ? '' : 'Also visited'].filter(Boolean).join(', '); return r.li; });
  const list = $('order'), same = list.children.length === want.length && want.every((x, i) => list.children[i] === x); if (!same) { const top = list.scrollTop, held = document.activeElement; list.replaceChildren(...want); list.scrollTop = top; if (held && held !== document.activeElement && list.contains(held)) held.focus({ preventScroll: true }); }
  $('total').textContent = `${c} of ${WORLD}` + (others ? `, ${others} also visited` : ''); $('home').value = st.home; $('example').hidden = !st.example; $('example').firstElementChild.textContent = st.example === 2 ? 'This list is an example.' : 'This list began as an example.'; $('clear').hidden = !st.list.length;
}

/* ---------- search ---------- */
let best = null;
function seekName() {
  const q = $('find').value, m = matches(q), typing = !!q.trim(); $('findClear').hidden = !q; best = null; let top = 0; if (typing) for (const [iso, s] of m) { const k = s + (byIso.get(iso).counted ? .5 : 0); if (k > top) { top = k; best = iso; } }
  for (const [iso, { li }] of boxes) { li.hidden = typing && !m.has(iso); li.classList.toggle('best', iso === best); }
  for (const [id, g] of groups) { const any = !typing || PLACES.some(p => p.cont === id && m.has(p.iso)); g.d.hidden = !any; if (typing) { if (!g.was) { g.open = g.d.open; g.was = true; } g.d.open = any; } else if (g.was) { g.d.open = g.open; g.was = false; } }
  $('noMatch').hidden = !typing || m.size > 0; $('findInfo').textContent = !typing || !best ? '' : st.list.includes(best) ? `${byIso.get(best).name} is already on your list.` : `Press Enter to add ${byIso.get(best).name}.`; if (typing) $('picker').scrollTop = 0;
}

/* ---------- start ---------- */
function clean() { // whatever was saved, only real places come back, each once, home first
  st.list = [...new Set(st.list.filter(i => typeof i === 'string' && byIso.has(i)))]; if (st.home && !byIso.has(st.home)) st.home = ''; if (st.home) st.list = [st.home, ...st.list.filter(i => i !== st.home)]; if (!st.home) st.homeAdded = false;
  const s = st.show || {}; st.show = Object.fromEntries(CHECKS.map(([k]) => [k, typeof s[k] === 'boolean' ? s[k] : true])); st.title = st.title.slice(0, 60); st.length = Math.min(180, Math.max(film.least, Math.round(+st.length) || 30));
}
await boot({
  key: 'fill-the-world', film, defaults: DEFAULTS, name: () => S?.st.title.trim() || 'Fill the world',
  async ready(shell) {
    S = shell; st = S.st; clean(); await document.fonts.load('800 100px "Barlow Condensed"', '0123456789').catch(() => { }); S.onChange = S.onStale = () => commit();
    $('len').after(el('label', { className: 'sameline' }, el('input', { type: 'checkbox', id: 'autoLen' }), 'Choose a length that suits the list')); $('autoLen').onchange = e => { st.auto = e.target.checked; commit(); };
    buildPicker(); buildHome(); $('checks').replaceChildren(...CHECKS.map(([k, name]) => { const b = el('input', { type: 'checkbox', id: 'show-' + k, checked: st.show[k] }); b.onchange = () => { st.show[k] = b.checked; commit(); }; return el('label', {}, b, name); }));
    $('title').value = st.title; $('title').oninput = e => { st.title = e.target.value; clearTimeout(wait); wait = setTimeout(() => commit({ show: look }), 200); look = null; };
    $('home').onchange = e => setHome(e.target.value); $('undoGo').onclick = undo; $('fresh').onclick = $('clear').onclick = () => { change(() => { st.list = []; st.home = ''; st.homeAdded = false; }, 'Removed all countries.'); $('find').focus({ preventScroll: true }); };
    $('find').oninput = seekName; $('findClear').onclick = () => { $('find').value = ''; seekName(); $('find').focus(); };
    $('find').onkeydown = e => { if (e.isComposing || e.keyCode === 229) return; if (e.key === 'Enter') { e.preventDefault(); if (!best || st.list.includes(best)) return; const name = byIso.get(best).name; add(best); $('find').value = ''; seekName(); $('findInfo').textContent = `Added ${name}. ${counted()} of ${WORLD}.`; } else if (e.key === 'Escape' && $('find').value) { e.preventDefault(); $('find').value = ''; seekName(); } };
    $('pasteAdd').onclick = () => {
      const r = readList($('pasteText').value), fresh = r.found.filter(p => !st.list.includes(p.iso)), old = r.found.length - fresh.length + r.again; if (!r.found.length && !r.lost.length) { $('pasteInfo').textContent = 'Paste some names first.'; return; }
      if (fresh.length) change(() => st.list.push(...fresh.map(p => p.iso)), `Added ${many(fresh.length, 'place')}.`); $('pasteInfo').textContent = [`Added ${fresh.length}.`, old ? `${old} already there.` : '', r.lost.length ? `Not found: ${r.lost.slice(0, 8).join(', ')}${r.lost.length > 8 ? ` and ${r.lost.length - 8} more` : ''}.` : ''].filter(Boolean).join(' '); if (!r.lost.length) $('pasteText').value = '';
    };
    draw(); commit({ restart: true });
  },
});
