/* The page's own fields: whose life, the homes, and what to show. The film itself is in film.js. */
import { $, boot, cityBox, el, flagOf, pack, picture, segs, setSeg, unpack } from '../shell.js';
import * as K from '../globe.js';
import { MODES } from '../modes.js';
import { preparePhoto } from '../photos.js';
import { dropFile, getFile, putFile } from '../store.js';
import { film } from './film.js';
import { HAND, SHOW } from './lettering.js';
import { CARDS, card } from './postcards.js';

const NOW = new Date().getFullYear(), OLDEST = 1800, MOST = 24, PHOTOS = 4, HOW = { plane: 'By plane', ship: 'By ship', train: 'By train', car: 'By car' }, CHECKS = ['showTitle', 'showNames', 'showFlags', 'showSummary', 'sumHomes', 'sumCountries', 'sumYears', 'sumDistance'];
const home = (id, city, year, mode, line, ...photos) => ({ id, city, year: String(year), mode, line, photos: photos.map(p => 'card:' + p) });
// Maeve is invented.
const LIFE = { name: 'Maeve', title: 'Galway to Galway, the long way round', closing: 'Happy birthday, Maeve. Love from all of us.', living: true, end: '', places: [
  home('ex1', ['Galway', 'Ireland'], 1956, 'plane', 'Born above the bakery, a street from the boats', 'harbour'),
  home('ex2', ['Halifax', 'Canada'], 1963, 'ship', 'Eight days by sea, and then snow', 'pond'),
  home('ex3', ['Montréal', 'Canada'], 1974, 'train', 'Art school by day, waiting tables by night', 'street'),
  home('ex4', ['Lisbon', 'Portugal'], 1979, 'plane', 'Met Tomás on the number 28 tram', 'tram'),
  home('ex5', ['Innsbruck', 'Austria'], 1985, 'train', 'Two children, one dog and a lot of snow boots', 'mountain'),
  home('ex6', ['Galway', 'Ireland'], 2008, 'car', 'Home again, with the same view', 'window', 'harbour')] };
const defaults = { ...LIFE, sample: true, miles: false, kept: [], ...Object.fromEntries(CHECKS.map(k => [k, true])), music: 'drift', musicVol: 65, travelVol: 35 };

let S, st, openId = null, undo = null; const pics = new Map(), notes = new Map(), glyphs = new Set();
// Redrawing the list swaps its fields for new ones. When that follows from leaving a field, wait until the press that left it is over, then give the focus back to wherever it went.
let pressed = false; addEventListener('pointerdown', () => { pressed = true; }, true); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { pressed = false; }, true);
const later = f => { const go = () => { const id = document.activeElement?.id; f(); if (id && document.activeElement?.id !== id) $(id)?.focus({ preventScroll: true }); }, wait = () => setTimeout(pressed ? wait : go, pressed ? 40 : 20); wait(); };
const yearOf = s => /^\d{4}$/.test(s = String(s).trim()) && +s >= OLDEST && +s <= NOW + 1 ? +s : null, cityOf = p => unpack(S, p.city), nameOf = p => cityOf(p)?.name || 'this home';
/** Homes by year. One without a year stays behind the home it follows, and homes of the same year keep their order. */
function byYear(list) { const runs = []; for (const p of list) if (yearOf(p.year) !== null || !runs.length) runs.push([p]); else runs.at(-1).push(p); const y = r => yearOf(r[0].year) ?? -Infinity; return runs.map((r, i) => [r, i]).sort((a, b) => y(a[0]) - y(b[0]) || a[1] - b[1]).flatMap(x => x[0]); }

/* ---------- the film ---------- */
function commit(restart = false, show = null) {
  if (S.exporting) return S.refresh(); const list = byYear(st.places), sum = st.showSummary, end = st.living ? NOW : yearOf(st.end);
  film.set({ name: st.name.trim(), title: st.title.trim(), closing: st.closing.trim(), living: st.living, end, miles: st.miles, auto: st.auto, length: st.length, places: list.map(p => ({ city: cityOf(p), year: yearOf(p.year), line: p.line.trim(), mode: p.mode, photos: p.photos.map(id => pics.get(id)).filter(Boolean) })),
    show: { title: st.showTitle, names: st.showNames, flags: st.showFlags, homes: sum && st.sumHomes, countries: sum && st.sumCountries, years: sum && st.sumYears, distance: sum && st.sumDistance } });
  st.length = film.duration; say(list, end); S.refresh(restart); if (show !== null) { const i = list.findIndex(p => p.id === show); if (i >= 0) S.seek(film.at(i)); } letters();
}
function letters() { // fetch the letters of these two typefaces that are not here yet, then draw again
  const text = [st.name, st.title, st.closing, ...st.places.flatMap(p => [p.line, p.city[0]])].join(''), more = [...new Set(text)].filter(x => !glyphs.has(x)).join(''); if (!more) return; for (const x of more) glyphs.add(x);
  Promise.all([document.fonts.load(`40px ${SHOW.split(',')[0]}`, more), document.fonts.load(`500 40px ${HAND.split(',')[0]}`, more), document.fonts.load(`600 40px ${HAND.split(',')[0]}`, more)]).then(f => { if (f.flat().length && S) S.refresh(false); }).catch(() => { });
}
function say(list, end) {
  const n = list.length, known = list.map(p => yearOf(p.year)), last = Math.max(0, ...known.filter(Boolean)), span = film.plan.Y.to - film.plan.Y.from; $('ending').hidden = !n; $('livingText').textContent = n ? `Still living in ${nameOf(list.at(-1))}` : ''; $('living').checked = st.living; $('endBox').hidden = st.living;
  $('info').textContent = n ? `${n} ${n === 1 ? 'home' : 'homes'}${span > 0 ? ` over ${span} ${span === 1 ? 'year' : 'years'}` : ''}, ${film.duration} seconds of video.` : 'Add the birthplace to begin.';
  const w = []; if (n && known.every(y => y === null)) w.push('Add a year to at least one home and the video will count the years.'); if (n && !st.living) { if (!st.end.trim()) w.push('Add the last year, or tick “Still living”.'); else if (end === null) w.push(`Use a last year between ${OLDEST} and ${NOW + 1}.`); else if (end < last) w.push(`The last year is before ${last}, so the video ends in ${last}.`); } $('warn').textContent = w.join(' ');
  $('suggest').hidden = st.auto; for (const k of CHECKS) $(k).checked = st[k]; $('sums').hidden = !st.showSummary; $('unitBox').hidden = !st.sumDistance; setSeg('units', st.miles ? 'miles' : 'km'); list.forEach((p, i) => { const e = $('note-' + p.id); if (e) e.textContent = advice(list, i); });
}
/** What a person should know about one home. */
function advice(list, i) {
  const p = list[i], out = [], here = cityOf(p), from = i && cityOf(list[i - 1]); if (!p.year.trim()) out.push('No year yet, so the video does not show one here.'); else if (yearOf(p.year) === null) out.push(`Use a year between ${OLDEST} and ${NOW + 1}.`);
  if (from && from !== here) { const path = p.mode === 'plane' ? null : K.findPath(p.mode, from, here); if (p.mode === 'ship') { const far = [from, here].filter((_, k) => path.inland[k] > 120).map(c => c.name); if (far.length) out.push(`${far.join(' and ')} ${far.length > 1 ? 'are' : 'is'} far from the sea, so the ship goes part of the way over land.`); } else if (path && path.km > 60 && path.dry.filter(x => x < .5).length / path.dry.length > .3) out.push(`There is sea on this route, so the ${p.mode} crosses water.`); else if (path && path.km > 2500 && path.km > 1.8 * 6371 * K.ll(from.lat, from.lon).angleTo(K.ll(here.lat, here.lon))) out.push(`There is no short way over land, so the ${p.mode} goes a long way round.`); }
  if (notes.has(p.id)) out.push(notes.get(p.id)); return out.join(' ');
}

/* ---------- photos ---------- */
const used = () => new Set(st.places.flatMap(p => p.photos));
async function fetchPhotos() { // example cards are painted; the person's own photos come out of this browser's storage
  let lost = 0; for (const p of st.places) { const keep = []; for (const id of p.photos) { if (!pics.has(id)) try { if (id.startsWith('card:')) pics.set(id, { id, bmp: card(id.slice(5)) }); else { const blob = await getFile(id); if (!(blob instanceof Blob)) throw 0; pics.set(id, { id, bmp: await createImageBitmap(blob) }); } } catch { lost++; continue; } keep.push(id); } p.photos = keep; } return lost;
}
function tidy() { // empty the entries this page made and no longer uses; other files in the same storage are not ours
  const u = used(); for (const id of st.kept) if (!u.has(id) && id.startsWith('life-')) dropFile(id).catch(() => { }); st.kept = st.kept.filter(id => u.has(id));
}
async function addPhotos(id, files) {
  const p = st.places.find(q => q.id === id), list = [...files]; if (!p || !list.length) return; const bad = []; let over = 0, unsaved = false; undo = null; notes.delete(id); $('note-' + id).textContent = list.length > 1 ? `Adding ${list.length} photos` : 'Adding the photo';
  for (const f of list) {
    if (p.photos.length >= PHOTOS) { over++; continue; } let r; try { r = await preparePhoto(f); } catch { bad.push(f.name); continue; }
    const key = 'life-' + crypto.randomUUID(); pics.set(key, { id: key, bmp: r.bmp }); if (p.photos.length >= PHOTOS) { over++; continue; } p.photos.push(key); st.kept.push(key); try { await putFile(key, r.blob); } catch { unsaved = true; }
  }
  const say = []; if (bad.length) say.push(`${bad.join(', ')} could not be read. Try a JPEG or PNG.`); if (over) say.push(`Up to ${PHOTOS} photos fit at one home, so ${over} ${over > 1 ? 'were' : 'was'} left out.`); if (unsaved) say.push('This browser would not store the photo, so it will be gone after a reload.'); if (say.length) notes.set(id, say.join(' '));
  if (!st.places.includes(p)) return; draw(); commit(false, id); $('pic-' + id)?.focus({ preventScroll: true });
}
function thumb(id) { const c = el('canvas', { width: 128, height: 128, 'aria-hidden': 'true' }), b = pics.get(id)?.bmp; if (b) { const k = Math.max(128 / b.width, 128 / b.height); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, 64 - b.width * k / 2, 64 - b.height * k / 2, b.width * k, b.height * k); } return c; }

/* ---------- the list of homes ---------- */
const ROOF = 'M12 3.2l9.6 8.3-1.7 2-1.5-1.3V20H5.6v-7.8l-1.5 1.3-1.7-2zM10.2 14v6h3.6v-6z';
const again = (text, run, after) => { const b = el('button', { type: 'button', id: 'undo', textContent: 'Undo' }); b.onclick = () => { undo = null; run(); draw(); commit(); after?.(); }; return [el('span', { textContent: text, role: 'status' }), b]; };
function remove(p) {
  const i = st.places.indexOf(p), name = nameOf(p); st.places.splice(i, 1); if (openId === p.id) openId = null; if (!st.places.some(q => q.id.startsWith('ex'))) st.sample = false; undo = { at: i, text: `${name} removed`, run() { st.places.splice(Math.min(i, st.places.length), 0, p); st.places = byYear(st.places); st.sample ||= p.id.startsWith('ex'); } }; draw(); commit(); $('undo')?.focus({ preventScroll: true });
}
function draw() {
  const list = st.places, items = list.map((p, i) => {
    const c = cityOf(p), open = p.id === openId, y = yearOf(p.year), n = p.photos.length, id = k => k + '-' + p.id, turn = picture('M6 9l6 6 6-6'); turn.setAttribute('class', 'turn'); const roof = picture(ROOF); roof.setAttribute('class', 'roof');
    const head = el('button', { type: 'button', className: 'open', id: id('open'), 'aria-expanded': String(open), 'aria-controls': id('body') }, roof, el('span', { className: 'yr' + (y === null ? ' none' : ''), textContent: y ?? 'Year?' }), el('span', { className: 'who' }, flagOf(c.iso), el('b', { textContent: c.name })), el('small', { textContent: n ? `${n} ${n === 1 ? 'photo' : 'photos'}` : '' }), turn), x = el('button', { type: 'button', className: 'x', textContent: '×', 'aria-label': `Remove ${c.name}${y ? ', ' + y : ''}`, id: id('remove') });
    head.onclick = () => { openId = open ? null : p.id; draw(); $(id('open')).focus({ preventScroll: true }); if (openId) S.seek(film.at(byYear(st.places).indexOf(p))); }; x.onclick = () => remove(p); const li = el('li', { id: id('place') }, el('div', { className: 'head' }, head, x)); if (!open) return li;
    const year = el('input', { type: 'text', inputMode: 'numeric', maxLength: 4, className: 'year', id: id('year'), value: p.year, placeholder: i ? '' : 'Birth year' }), line = el('input', { type: 'text', id: id('line'), value: p.line, maxLength: 140, placeholder: i ? 'For example, Our first garden' : 'For example, Born in a snowstorm' });
    year.oninput = () => { const was = yearOf(p.year); p.year = year.value; if (yearOf(p.year) !== was) { const t = $(id('open')).children[1]; t.textContent = yearOf(p.year) ?? 'Year?'; t.classList.toggle('none', yearOf(p.year) === null); commit(false, p.id); } else { S.save(); say(byYear(st.places), st.living ? NOW : yearOf(st.end)); } };
    year.onchange = () => later(() => { const next = byYear(st.places), moved = next.some((q, k) => q !== st.places[k]), k = next.indexOf(p); if (k < 0) return; st.places = next; if (!moved) { draw(); return say(next, st.living ? NOW : yearOf(st.end)); }
      const was = notes.get(p.id); notes.set(p.id, k ? `Moved to its place after ${nameOf(next[k - 1])}.` : 'Moved to the start.'); draw(); commit(false, p.id); was ? notes.set(p.id, was) : notes.delete(p.id); $(id('place')).scrollIntoView({ block: 'nearest' }); });
    line.oninput = () => { p.line = line.value; commit(false, p.id); };
    const how = el('select', { id: id('mode') }, ...Object.keys(HOW).map(k => el('option', { value: k, textContent: HOW[k] }))); how.value = p.mode; how.onchange = () => { p.mode = how.value; commit(); };
    const file = el('input', { type: 'file', accept: 'image/*', multiple: true, id: id('pic'), 'aria-label': `Add photos of ${c.name}` }); file.onchange = () => { const f = [...file.files]; file.value = ''; addPhotos(p.id, f); };
    const thumbs = el('div', { className: 'thumbs' }, ...p.photos.map((q, k) => { const b = el('button', { type: 'button', 'aria-label': `Remove photo ${k + 1} of ${c.name}` }, thumb(q)); b.onclick = () => { p.photos.splice(k, 1); undo = { photo: p.id, text: 'Photo removed', run() { p.photos.splice(Math.min(k, p.photos.length), 0, q); p.photos.length = Math.min(p.photos.length, PHOTOS); } }; draw(); commit(false, p.id); $('undo')?.focus({ preventScroll: true }); }; return b; }), ...(n < PHOTOS ? [el('label', { className: 'addPic' + (n ? '' : ' wide') }, el('span', { textContent: n ? 'Add photo' : 'Add up to 4 photos' }), file)] : []));
    const prev = list[i - 1], free = prev && (y === null || yearOf(prev.year) === null || yearOf(prev.year) === y), swap = el('button', { type: 'button', className: 'swap', id: id('swap'), textContent: free ? `Move before ${nameOf(prev)}` : '' }); swap.onclick = () => { list.splice(i, 1); list.splice(i - 1, 0, p); if (byYear(list).some((q, k) => q !== list[k])) st.places = byYear(list); undo = null; draw(); commit(false, p.id); ($(id('swap')) || $(id('open'))).focus({ preventScroll: true }); };
    li.append(el('div', { className: 'body', id: id('body') }, el('label', { htmlFor: id('city'), textContent: i ? 'City' : 'Birthplace' }), cityBox(S, { id: id('city'), label: i ? 'City' : 'Birthplace', value: c, onPick: q => { p.city = pack(q); undo = null; commit(false, p.id); later(draw); } }),
      el('div', { className: i ? 'pair' : '' }, el('div', {}, el('label', { htmlFor: id('year'), textContent: i ? 'Year moved in' : 'Year of birth' }), year), ...(i ? [el('div', {}, el('label', { htmlFor: id('mode'), textContent: 'How they got here' }), how)] : [])),
      el('label', { htmlFor: id('line'), textContent: 'A short line' }), line, el('span', { className: 'lab', textContent: 'Photos' }), thumbs, ...(undo?.photo === p.id ? [el('div', { className: 'undo' }, ...again(undo.text, undo.run))] : []), ...(free ? [swap] : []), el('p', { className: 'hint', id: id('note'), role: 'status' }))); return li;
  });
  if (undo && undo.at != null) items.splice(undo.at, 0, el('li', { className: 'undo' }, ...again(undo.text, undo.run))); $('places').replaceChildren(...items);
  const full = list.length >= MOST, label = list.length ? 'Add a home' : 'Birthplace'; $('add').replaceChildren(...(full ? [el('p', { className: 'hint', textContent: `${MOST} homes is the most one video can hold.` })] : [el('label', { htmlFor: 'newCity', textContent: label }), cityBox(S, { id: 'newCity', label, keep: false, placeholder: 'City', onPick: add })]));
  $('sample').replaceChildren(...(undo?.all ? again(undo.text, undo.run) : st.sample ? [el('span', { textContent: 'Maeve’s life is an invented example.' }), Object.assign(el('button', { type: 'button', id: 'own', textContent: 'Start your own' }), { onclick: startOwn })] : !list.length ? [Object.assign(el('button', { type: 'button', id: 'example', textContent: 'Show the example' }), { onclick: example })] : []));
}
function add(c) {
  const last = st.places.at(-1), here = last && cityOf(last), far = here ? K.ll(c.lat, c.lon).angleTo(K.ll(here.lat, here.lon)) * 6371 : 0, p = { id: 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), city: pack(c), year: '', mode: far > 700 ? 'plane' : 'car', line: '', photos: [] };
  st.places.push(p); undo = null; openId = p.id; draw(); commit(false, p.id); $('year-' + p.id).focus();
}
const COPY = ['name', 'title', 'closing', 'living', 'end', 'places', 'sample'];
function startOwn() {
  const was = structuredClone(Object.fromEntries(COPY.map(k => [k, st[k]]))); Object.assign(st, { name: '', title: '', closing: '', living: true, end: '', places: [], sample: false, auto: true }); openId = null; undo = { all: true, text: 'Everything cleared.', run() { Object.assign(st, was); fields(); } }; fields(); draw(); commit(); $('newCity').focus();
}
async function example() { Object.assign(st, structuredClone(LIFE), { sample: true, auto: true }); undo = null; openId = null; await fetchPhotos(); fields(); draw(); commit(true); }
const fields = () => { for (const k of ['name', 'title', 'closing', 'end']) $(k).value = st[k]; };

/* ---------- start ---------- */
function check() { // never trust what comes back from storage
  const text = (s, n) => typeof s === 'string' ? s.slice(0, n) : '', seen = new Set(); st.name = text(st.name, 40); st.title = text(st.title, 90); st.closing = text(st.closing, 140); st.end = text(st.end, 4); st.kept = st.kept.filter(k => typeof k === 'string');
  st.places = st.places.filter(p => p && typeof p === 'object' && Array.isArray(p.city) && unpack(S, p.city)).slice(0, MOST).map((p, i) => { let id = /^[a-z0-9]{1,24}$/i.test(p.id) ? p.id : 'r' + i; while (seen.has(id)) id += 'x'; seen.add(id); return { id, city: [p.city[0], p.city[1]], year: text(String(p.year ?? ''), 4), mode: MODES[p.mode] ? p.mode : 'plane', line: text(p.line, 140), photos: (Array.isArray(p.photos) ? p.photos : []).filter(k => typeof k === 'string' && (k.startsWith('life-') || CARDS.includes(k.slice(5)) && k.startsWith('card:'))).slice(0, PHOTOS) }; });
}
await boot({
  key: 'life-map', film, defaults, name: () => [st.name, st.title].filter(Boolean).join(' ') || 'Life map',
  async ready(shell) {
    S = shell; st = shell.st; check(); const lost = await fetchPhotos(); tidy(); st.places = byYear(st.places); S.onChange = S.onStale = () => commit();
    for (const k of ['name', 'title', 'closing']) $(k).oninput = e => { st[k] = e.target.value; undo = undo?.all ? null : undo; commit(); if (k !== 'closing') S.seek(film.plan.open.t1 * .45); else S.seek(film.duration - .1); };
    $('end').oninput = e => { st.end = e.target.value; commit(); }; $('living').onchange = e => { st.living = e.target.checked; commit(); if (!st.living) $('end').focus(); };
    for (const k of CHECKS) $(k).onchange = e => { st[k] = e.target.checked; commit(); }; segs('units', [['km', 'Kilometres'], ['miles', 'Miles']], v => { st.miles = v === 'miles'; commit(); });
    $('len').after(Object.assign(el('button', { type: 'button', id: 'suggest', textContent: 'Use the suggested length', hidden: true }), { onclick() { st.auto = true; commit(); $('len').focus(); } }));
    const seed = 'AZaz09áéíóőłçşñ '; await Promise.all([document.fonts.load('40px Caprasimo', seed), document.fonts.load('500 40px "Shantell Sans"', seed), document.fonts.load('600 40px "Shantell Sans"', seed)]).catch(() => { });
    fields(); draw(); commit(true); if (lost) $('warn').textContent = `${lost} ${lost > 1 ? 'photos are' : 'photo is'} no longer stored in this browser.`;
  },
});
