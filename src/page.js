/* Small helpers shared by every page. */
import { flagAt } from './flags.js';
export const $ = id => document.getElementById(id);
/** el('button', { type: 'button', textContent: 'Hi', 'aria-label': 'Hi' }, child, ...) */
export const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids); return e; };
/** A 24 × 24 icon from a path, e.g. picture(MODES.plane.icon). */
export const picture = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('fill-rule', 'evenodd'); p.setAttribute('d', d); s.append(p); return s; };
/** A small flag for the page (not the video). */
export function flagOf(iso, e = el('span', { className: 'flag', 'aria-hidden': 'true' })) { const i = flagAt(iso); e.hidden = i < 0; if (i >= 0) { e.style.setProperty('--x', i % 16); e.style.setProperty('--y', Math.floor(i / 16)); } return e; }
/** Colour a range slider up to its thumb. */
export const fill = r => r.style.setProperty('--v', (+r.max > +r.min ? (r.value - r.min) / (r.max - r.min) * 100 : 0) + '%');
export const clockText = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Fetch one of the app's own files, trying again past the browser's cache if it fails. */
export async function fetchFile(f, tries = 4) {
  for (let i = 0; ; i++) {
    const r = await fetch(f, i ? { cache: 'reload' } : {}).catch(() => null); if (r?.ok) return r;
    if (i === tries - 1) throw Error(`${f.slice(1)} did not load`); await new Promise(w => setTimeout(w, 400 * 2 ** i));
  }
}
/** Load the map, the cities and the flags. say(words) reports progress. Returns [rows, world, flags or null]. */
export async function loadData(say) {
  let got = 0; const json = async f => { const rd = (await fetchFile(f)).body.getReader(), bits = []; for (; ;) { const { done, value } = await rd.read(); if (done) break; bits.push(value); got += value.length; say(`Loading the map, ${Math.round(got / 1024).toLocaleString('en-US')} KB`); } return JSON.parse(await new Blob(bits).text()); };
  const flags = fetchFile('/flags.webp').then(r => r.blob()).then(async b => { document.documentElement.style.setProperty('--flags', `url(${URL.createObjectURL(b)})`); return createImageBitmap(b); }).catch(e => { console.warn('Flags did not load', e); return null; }); // the film still runs without them
  return Promise.all([json('/cities.json'), json('/world.json'), flags]);
}
// On a phone the menu is wider than the screen: bring this page's name into view.
const here = document.querySelector('nav [aria-current]'), menu = here?.parentElement; if (menu) { const a = here.getBoundingClientRect(), b = menu.getBoundingClientRect(); menu.scrollLeft += a.left + a.width / 2 - b.left - b.width / 2; }
