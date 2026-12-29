/* The line at the top of each video page that fills it in from My trips. A page opened with #mine (or #mine=<choice>) is filled before it reads its own saved video.
   A video with the person's own changes is never replaced without a way back. */
import { FILLED, KEY, UNDO, bringIn, example, fieldsOf, fill, picks, read, status, untouched } from './library.js';
import { el } from './page.js';
import { dropFile } from './store.js';
const kind = document.documentElement.dataset.kind, get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } }, json = k => { try { return JSON.parse(get(k)); } catch { return null; } };
export const load = () => read(get(KEY)), keep = l => put(KEY, JSON.stringify(l));
/** My trips as it is; the first time, made from what this person had entered on the video pages, or else the example. find(name, country): looks up a city. */
export function open(find) { let l = load(); if (!l) { try { l = bringIn({ year: json('year-in-travel'), life: json('life-map'), homecoming: json('homecoming') }, find); } catch (e) { console.warn('Earlier trips could not be brought in', e); } keep(l ??= example(find)); } return l; }
/** Put a replaced video aside, or null to forget it. Photos that only the one before it still used are cleared away. */
function aside(next) {
  const was = get(UNDO); put(UNDO, next && JSON.stringify(next)); if (!was) return; const using = [get('travel-map-video'), get('life-map')].join(); for (const [, id] of was.matchAll(/"((?:photo|life)-[\w-]+)"/g)) if (!using.includes(`"${id}"`)) dropFile(id).catch(() => { });
}
let page = '', now = null, kept = false, undone = false;
/** Call before the page reads what it saved under `key`. */
export function prepare(key) {
  page = key; const m = /^#(mine|replace|back)(?:=(.*))?$/.exec(location.hash); if (!m) return; history.replaceState(null, '', location.pathname); const l = load(), old = json(key), marks = json(FILLED) || {};
  if (m[1] === 'back') { const u = json(UNDO); if (u?.kind === kind) { put(key, JSON.stringify(u.old)); aside(null); undone = true; } return; }
  const got = l && fill(kind, l, m[2] && decodeURIComponent(m[2])); if (!got) return; const safe = untouched(kind, old, marks[kind]?.fields); if (m[1] === 'mine' && !safe) { kept = true; return; }
  put(key, JSON.stringify({ ...old, ...got.state })); if (!safe) aside({ kind, old }); now = { pick: got.pick, swapped: !safe };
}
/** Call once the page has settled, with its settings: remembers what "just filled in" looks like. */
export function filled(st) { if (!now) return; const marks = json(FILLED) || {}; marks[kind] = { pick: now.pick, fields: fieldsOf(kind, st) }; put(FILLED, JSON.stringify(marks)); }
const go = hash => { location.hash = hash; location.reload(); };
/** Draw the line. settings(): the page's settings as they are now. */
export function bar(settings) {
  const l = load() || null, list = l ? picks(kind, l) : picks(kind, { trips: [], people: [], home: null }); if (list === null) return; const mark = (json(FILLED) || {})[kind], from = !!mark && fieldsOf(kind, settings()) === mark.fields, ready = !!l && !!status(kind, l), edit = el('a', { href: '/my-trips/', textContent: ready ? 'Edit them' : 'Open My trips' });
  const words = el('span', { className: 'say', textContent: !ready ? 'Enter your trips once in My trips, and use them here.' : undone ? 'Your own version is back.' : from ? ['trek', 'door'].includes(kind) ? 'Sets off from your home in My trips' : 'Filled in from My trips' : kept ? 'This video has your own changes, so My trips left it alone.' : 'You can fill this in from My trips' }), box = el('div', { className: 'mine', role: 'group', 'aria-label': 'My trips' }, words, edit);
  if (ready && list.length) { const pick = el('select', { id: 'minePick', 'aria-label': 'Fill in from My trips' }, ...(from ? [] : [el('option', { value: '', textContent: 'Choose from My trips' })]), ...list.map(o => el('option', { value: o.value, textContent: o.label }))); if (from) pick.value = mark.pick; pick.onchange = () => { if (pick.value) go('replace=' + encodeURIComponent(pick.value)); }; box.append(pick); } else if (ready && !from) { const b = el('button', { type: 'button', id: 'mineFill', textContent: 'Fill it in' }); b.onclick = () => go('replace'); box.append(b); }
  if (now?.swapped) { const b = el('button', { type: 'button', id: 'mineBack', textContent: 'Put my own version back' }); b.onclick = () => go('back'); box.append(el('span', { className: 'swap', role: 'status' }, 'Your changes were replaced.', b)); }
  if (l?.example && ready) box.append(el('small', { textContent: 'My trips still holds the example traveller.' })); document.querySelector('.panel .lead').after(box);
}
