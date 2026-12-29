/* The front page: every kind of video as a playing clip, and My trips drawn on a map. */
import { counting } from '../count.js';
import { GROUPS, KINDS } from '../kinds.js';
import { countries, lengthOf, route, status } from '../library.js';
import { load, open } from '../mine.js';
import { $, el, fetchFile, still } from '../page.js';
import { flatMap } from '../flatmap.js';
import { indexCities } from '../places.js';

let L = load(), paused = still, group = ''; const wall = $('wall'), tiles = new Map(), seen = new Set(), many = (n, one, more = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;
$('counted').hidden = !counting;
KINDS.forEach((k, i) => {
  const v = el('video', { muted: true, loop: true, playsInline: true, preload: 'none', poster: `/clips/${k.id}.jpg`, tabIndex: -1, 'aria-hidden': 'true' }); v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.dataset.src = `/clips/${k.id}.mp4`; const yours = el('span', { className: 'ready', hidden: true }), a = el('a', { className: `kind ${k.id}`, href: `/${k.id}/#mine` }, v, el('span', { className: 'words' }, el('strong', { textContent: k.name }), el('span', { textContent: k.text })), yours);
  a.style.setProperty('--ground', k.ground); a.style.setProperty('--ink', k.ink); a.dataset.group = k.group; tiles.set(k.id, { k, a, v, yours }); if (!i) $('yours').before(a); else wall.append(a);
});
/* Clips play only while they are in view, and not at all for people who ask for less motion. */
const play = v => { if (paused || document.hidden || !seen.has(v) || v.closest('.dim')) return v.pause(); if (!v.src) v.src = v.dataset.src; v.play().catch(() => { }); }, playAll = () => tiles.forEach(t => play(t.v));
const eye = new IntersectionObserver(list => { for (const e of list) { e.isIntersecting ? seen.add(e.target) : seen.delete(e.target); play(e.target); } }, { threshold: .35 }); tiles.forEach(t => eye.observe(t.v)); document.addEventListener('visibilitychange', playAll);
$('pause').textContent = paused ? 'Play the clips' : 'Pause the clips'; $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? 'Play the clips' : 'Pause the clips'; playAll(); };
$('groups').replaceChildren(...GROUPS.map(([id, name]) => { const b = el('button', { type: 'button', textContent: name, 'aria-pressed': 'false', value: id }); b.onclick = () => { group = group === id ? '' : id; for (const x of $('groups').children) x.setAttribute('aria-pressed', String(x.value === group)); tiles.forEach(t => t.a.classList.toggle('dim', !!group && t.k.group !== group)); playAll(); if (group) [...tiles.values()].find(t => t.k.group === group).a.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); }; return b; }));

function draw(world) {
  for (const { k, yours } of tiles.values()) { const s = L ? status(k.id, L) : ''; yours.hidden = !s; yours.textContent = s; }
  const n = L?.trips.length || 0, far = L ? L.trips.reduce((s, t) => s + lengthOf(L, t), 0) : 0; $('yoursText').textContent = n ? `${many(n, 'trip')}, ${many(countries(L).length, 'country', 'countries')} and ${(Math.round(far / 100) * 100).toLocaleString('en-US')} km. Enter them once, and every video can use them.` : 'Enter your trips once, and every video can use them.';
  $('yoursNote').hidden = !L?.example; $('yoursNote').textContent = 'These belong to an example traveller, until you enter your own.'; $('yoursGo').textContent = L?.example || !n ? 'Enter my trips' : 'Open My trips'; $('map').setAttribute('aria-label', n ? `Map of ${many(n, 'trip')} from ${L.home?.city.n || 'home'}` : 'Map of the world');
  flatMap($('map'), world).show((L?.trips || []).map(t => ({ id: t.id, stops: route(L, t) })), { home: L?.home?.city });
}
const json = f => fetchFile(f).then(r => r.json()); try { if (!L) { const cities = indexCities(await json('/cities.json')); L = open((n, c) => cities.find(q => q.name === n && (!c || q.country === c))); } draw(await json('/world.json')); } catch (e) { $('yoursText').textContent = 'The map did not load. Reload to try again.'; console.error(e); }
