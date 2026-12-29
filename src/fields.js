/* Fields that several pages use: a city search, a travel mode, a group of buttons. */
import { MODES } from './modes.js';
import { el, flagOf, picture } from './page.js';
import { parseRoute, search } from './places.js';
const $ = id => document.getElementById(id);

/** Pick button groups: segs('camera', [['follow', 'Follow'], ...], value => ...). The container needs role="radiogroup" and class="seg". */
export function segs(id, list, onPick) {
  $(id).replaceChildren(...list.map(([v, n]) => { const b = el('button', { type: 'button', role: 'radio', value: v, textContent: n }); b.onclick = () => onPick(v); return b; }));
  $(id).onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const k = [...$(id).children], b = k[(k.findIndex(x => x.getAttribute('aria-checked') === 'true') + d + k.length) % k.length]; b.click(); b.focus(); };
}
export const setSeg = (id, value) => { for (const b of $(id).children) { const on = b.value === value; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; } };

/** A city search field. Returns the wrapper element; its input has the given id.
    value: city or null. onPick(city). onRoute({ stops, modes }): when given, a typed sentence such as "Tokyo then train to Osaka" can set several places. keep: false empties the field after a pick (for "add a place"). prefix: a city put before the sentence when reading it. */
export function cityBox(shell, { id, label, value = null, placeholder = 'City or airport code', onPick, onRoute = null, keep = true, prefix = null }) {
  let cur = value, opts = [], at = 0; const input = el('input', { type: 'text', id, value: cur?.name || '', placeholder, role: 'combobox', 'aria-label': label, 'aria-expanded': 'false', 'aria-autocomplete': 'list', 'aria-controls': id + 'l', spellcheck: false, autocomplete: 'off' });
  const f = flagOf(cur?.iso), code = el('span', { className: 'code', textContent: cur?.codes?.[0] || '' }), list = el('ul', { className: 'list', id: id + 'l', role: 'listbox', hidden: true, 'aria-label': label + ' suggestions' });
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }, show = () => { input.value = cur?.name || ''; code.textContent = cur?.codes?.[0] || ''; flagOf(cur?.iso, f); };
  const mark = k => { at = k; [...list.children].forEach((o, j) => o.setAttribute('aria-selected', j === k)); const o = list.children[k]; if (o && opts.length) { input.setAttribute('aria-activedescendant', o.id); o.scrollIntoView({ block: 'nearest' }); } };
  const choose = k => { const o = opts[k]; if (!o) return; close(); if (o.stops) { input.value = ''; onRoute(o); } else { cur = keep ? o : null; show(); onPick(o); } };
  const open = () => {
    let r = onRoute && parseRoute(shell.cities, (prefix ? prefix.name + ' | ' : '') + input.value); const found = search(shell.cities, input.value); if (r && prefix) r = r.stops.length > 2 || !found.length ? { stops: r.stops.slice(1), modes: r.modes } : null; opts = r ? [r] : found; // "train to Osaka" names one place and how to get there
    list.replaceChildren(...(opts.length ? opts.map((c, k) => {
      const o = el('li', { id: `${id}o${k}`, role: 'option' }, ...(r ? [el('span', { className: 'whole' }, ...r.stops.flatMap((q, j) => { const m = prefix ? r.modes[j] : r.modes[j - 1]; return [...(m ? [picture(MODES[m].icon)] : []), el('b', { textContent: q.name })]; })), el('span', { textContent: r.stops.length > 1 ? 'Add all' : 'Add' })]
        : [el('span', { className: 'who' }, flagOf(c.iso), el('span', {}, el('b', { textContent: c.name }), el('small', { textContent: c.country }))), el('span', { textContent: c.codes.slice(0, 3).join(' ') })])); o.onpointerdown = e => { e.preventDefault(); choose(k); }; return o;
    }) : [el('li', { className: 'none', textContent: 'No city found. Try another spelling or an airport code.' })])); list.hidden = !input.value.trim(); input.setAttribute('aria-expanded', String(!list.hidden)); mark(0);
  };
  input.oninput = () => { code.textContent = ''; f.hidden = true; open(); }; input.onfocus = () => input.select();
  input.onkeydown = e => {
    if (e.isComposing || e.keyCode === 229) return; // still choosing characters with an input method
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.hidden) open(); else if (opts.length) mark((at + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!list.hidden) choose(at); } else if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); close(); }
  };
  input.onblur = () => { if (keep && !list.hidden && opts.length && !opts[0].stops) choose(at); else { close(); if (keep) show(); } };
  return el('div', { className: 'combo' }, f, input, code, list);
}
/** A round button that shows a travel mode and opens a menu of all four. */
export function modeBox(id, label, value, onPick) {
  const pick = el('select', { id, 'aria-label': label }, ...Object.entries(MODES).map(([k, m]) => el('option', { value: k, textContent: m.name }))), b = el('label', { className: 'mode', title: MODES[value].name }, picture(MODES[value].icon), pick); pick.value = value;
  pick.onchange = () => { b.title = MODES[pick.value].name; b.firstChild.replaceWith(picture(MODES[pick.value].icon)); onPick(pick.value); }; return b;
}
/** What to save for a city, and how to get it back: pack(city) → [name, country]; unpack(shell, [name, country]) → city or undefined. */
export const pack = c => [c.name, c.country], unpack = (shell, p) => shell.byName(p?.[0], p?.[1]);
