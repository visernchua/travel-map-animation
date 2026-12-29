/* The page around a film: loading, preview, player, sound, export and saving. Every page but the first uses it, each with its own film and fields; the first page (main.js) has its own.

   const shell = await boot({ key, film, defaults, ready, name })
   film      { duration, least, render(t, ctx), timing, page?(t), credit? }
             render draws second t on a canvas of any size, and depends on nothing but t and the settings: the export draws every frame in turn, the player jumps about.
             timing = { T, legs: [{ t0, t1, mode, side }], pings: [{ t, step }] } drives the travel sounds. page(t) may tint the page: { bg, ink }.
             timing.walk = [{ t0, t1, high, night }] adds footsteps. credit: words that the makers of the map data ask to see in the video; they are shown at its end.
   defaults  the page's own settings; they join the shared ones in shell.st and are saved in this browser under `key`
   ready     called once the globe and cities are loaded; draw the fields, set up the film, then call shell.refresh()
   name      () => words for the file name
   Set shell.onChange to redo the film when a shared setting changes, and shell.onStale for changes made during an export. */
import { count, counting } from './count.js';
import { CARD, drawCredit, drawEndCard } from './endcard.js';
import { canExport, exportVideo } from './exporter.js';
import { G, init } from './globe.js';
import { connect, renderMix } from './mix.js';
import { MODES } from './modes.js';
import { TUNES, tune } from './music.js';
import { $, clockText, el, fill, flagOf, loadData, picture, still } from './page.js';
import { indexCities, norm, parseRoute, search } from './places.js';
import { RATE, renderTravel } from './sound.js';
import { addSteps } from './steps.js';
import { getFile, putFile } from './store.js';
export { $, el, fill, flagOf, picture, still };

/** Pick button groups: segs('camera', [['follow', 'Follow'], ...], value => ...). The container needs role="radiogroup" and class="seg". */
export function segs(id, list, onPick) {
  $(id).replaceChildren(...list.map(([v, n]) => { const b = el('button', { type: 'button', role: 'radio', value: v, textContent: n }); b.onclick = () => onPick(v); return b; }));
  $(id).onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const k = [...$(id).children], b = k[(k.findIndex(x => x.getAttribute('aria-checked') === 'true') + d + k.length) % k.length]; b.click(); b.focus(); };
}
export const setSeg = (id, value) => { for (const b of $(id).children) { const on = b.value === value; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; } };

const ASPECTS = [['16:9', 'Wide 16:9', 16 / 9], ['9:16', 'Tall 9:16', 9 / 16], ['1:1', 'Square', 1]];
const SHARED = { aspect: '16:9', length: 20, auto: true, travelVol: 60, music: 'sunrise', musicVol: 50, musicStart: 0, songName: '', endCard: true, res: '1080', fps: '30' };
const COMMON = `
<fieldset><legend>Shot</legend>
  <span class="lab" id="aspL">Frame</span><div class="seg" id="aspect" role="radiogroup" aria-labelledby="aspL"></div>
  <label for="len">Length <output id="lenOut" for="len"></output></label><input id="len" type="range" min="6" max="180" step="1" value="20">
</fieldset>
<fieldset><legend>Sound</legend>
  <label for="music">Music</label><select id="music"></select><input type="file" id="song" accept="audio/*" hidden aria-label="Choose a music file"><p class="hint" id="songInfo" role="status"></p>
  <div id="fromBox" hidden><label for="musicStart">Start the music at <output id="musicStartOut" for="musicStart">0:00</output></label><input id="musicStart" type="range" min="0" max="100" step="1" value="0"></div>
  <label for="musicVol">Music volume <output id="musicVolOut" for="musicVol"></output></label><input id="musicVol" type="range" min="0" max="100" step="5" value="50">
  <label for="travelVol">Travel sounds <output id="travelVolOut" for="travelVol"></output></label><input id="travelVol" type="range" min="0" max="100" step="5" value="60">
</fieldset>
<fieldset class="export"><legend>Export</legend>
  <div class="pair"><div><label for="res">Size</label><select id="res"><option value="720">720p</option><option value="1080">1080p</option><option value="2160">4K</option></select></div><div><label for="fps">Frame rate</label><select id="fps"><option>30</option><option>60</option></select></div></div>
  <label class="card"><input type="checkbox" id="endCard"> End card: “Made with VS Travel Animation”</label>
  <button type="button" id="export" class="go" disabled>Export MP4</button>
  <p class="hint" id="exportInfo" role="status"></p>
  <p class="hint">What you enter, your music and the video stay on this device.</p>
  ${counting ? '<p class="hint">This site counts visits and finished videos, but never who you are or what is in them.</p>' : ''}
  <p class="hint"><a href="/licenses.txt">Credits and licences</a></p>
</fieldset>`;
const STAGE = `
<div class="box"><canvas id="view" role="img" aria-label="Preview of the video"></canvas><p id="load" role="status">Loading the map</p></div>
<div class="player"><button id="play" type="button" aria-label="Play"><svg viewBox="0 0 24 24" aria-hidden="true"><path id="playIcon" d="M7 4l13 8-13 8z"/></svg></button><label class="sr" for="seek">Position in the video</label><input id="seek" type="range" min="0" max="1000" value="0" step="1"><output id="clock" for="seek">0.0 s</output></div>`;
const DONE = `<h2 id="doneT">Rendering your video</h2>
<div id="working"><progress id="prog" max="1" value="0" aria-label="Export progress"></progress><p id="progText" role="status">Preparing</p><button type="button" id="cancel">Cancel</button></div>
<div id="ready" hidden><video id="clip" controls playsinline></video><p id="clipInfo"></p><p id="saveInfo" role="status"></p><div class="row"><button type="button" id="save" class="go">Save video</button><button type="button" id="share" hidden>Share</button><button type="button" id="close">Close</button></div></div>`;

export async function boot({ key, film, defaults = {}, ready, name = () => key }) {
  document.querySelector('.stage').innerHTML = STAGE; $('common').innerHTML = COMMON; const dlg = el('dialog', { id: 'done', 'aria-labelledby': 'doneT' }); dlg.innerHTML = DONE; document.body.append(dlg);
  const DEF = { ...SHARED, ...defaults }, st = structuredClone(DEF), view = $('view'), vctx = view.getContext('2d'); let t = 0, playing = false, last = 0, job = null, clip = null, song = null, stale = false, started = false;
  const ratio = () => ASPECTS.find(a => a[0] === st.aspect)[2], root = document.documentElement.style;
  const shell = { film, st, cities: [], $, get time() { return t; }, get playing() { return playing; }, get exporting() { return !!job; }, refresh, save, seek, play, byName: (n, country) => shell.cities.find(c => c.name === n && (!country || c.country === country)), ratio };

  if (import.meta.env?.DEV) globalThis.lab = shell; // for trying things out in the console while developing

  // What is played and exported: the film, then the end card if it is wanted.
  const total = () => film.duration + (st.endCard ? CARD : 0), colours = () => film.page?.(film.duration) ?? (s => ({ bg: s.getPropertyValue('--stage').trim(), ink: s.getPropertyValue('--stageInk').trim() }))(getComputedStyle(document.documentElement));
  const frame = (x, c) => { film.render(Math.min(x, film.duration), c); if (x > film.duration) drawEndCard(c, x - film.duration, colours()); if (film.credit) drawCredit(c, film.credit, { x: x - film.duration, left: total() - x, card: st.endCard, ...colours() }); };

  /* ---------- sound ---------- */
  let actx = null, live = null, turn = 0, later = 0, soundKey = '', soundJob = null;
  // Travel sounds, plus film.timing.pings [{ t, step }]: soft bells, higher for a higher step, in a scale that suits all three tunes.
  async function travel() {
    const tm = film.timing; if (!tm || !st.travelVol) return null; const k = JSON.stringify(tm); if (k === soundKey) return soundJob; soundKey = k;
    return soundJob = (async () => {
      const b = tm.legs?.length ? await renderTravel(tm) : new AudioBuffer({ length: Math.ceil(tm.T * RATE), numberOfChannels: 2, sampleRate: RATE }), scale = [67, 69, 71, 74, 76];
      for (const p of tm.pings || []) { const m = scale[p.step % 5] + 12 * Math.min(2, Math.floor(p.step / 5)), hz = 440 * 2 ** ((m - 69) / 12), i0 = Math.round(p.t * RATE); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), n = Math.min(d.length - i0, RATE * 1.6); for (let i = 0; i < n; i++) { const x = i / RATE; d[i0 + i] += (p.vol || .3) * Math.min(1, i / 120) * (Math.sin(6.2832 * hz * x) * Math.exp(-3.2 * x) + .35 * Math.sin(6.2832 * 2 * hz * x) * Math.exp(-6 * x)); } } }
      addSteps(b, tm); return b;
    })().catch(e => { console.warn(e); soundKey = ''; return null; });
  }
  const parts = async () => ({ travel: await travel(), music: st.music === 'own' ? song : st.music === 'none' ? null : tune(st.music), start: st.music === 'own' ? st.musicStart : 0, T: total(), travelVol: st.travelVol / 100, musicVol: st.musicVol / 100 });
  const hush = () => { turn++; live?.stop(); live = null; }, again = () => { clearTimeout(later); later = setTimeout(hear, 220); };
  async function hear() { // browsers allow sound only after a click or key press; until then the preview is silent
    hush(); if (!playing || job || !(navigator.userActivation?.hasBeenActive ?? true)) return; const me = turn;
    try { actx ??= new AudioContext(); actx.resume(); const p = await parts(); if (me !== turn || !playing || job || !p.travel && !p.music) return; live = { ...connect(actx, { ...p, from: Math.min(t, total()) }), from: t, at: actx.currentTime }; } catch (e) { console.warn(e); }
  }
  for (const x of ['pointerup', 'keyup']) addEventListener(x, () => { if (playing && !live && !job) again(); });
  async function useSong(blob, name) { actx ??= new AudioContext(); song = await actx.decodeAudioData(await blob.arrayBuffer()); st.songName = name; $('songInfo').textContent = ''; }
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) play(false); });

  /* ---------- preview ---------- */
  function size() {
    if (job) return; const r = view.getBoundingClientRect(), a = ratio(); if (!r.width) return;
    const w = Math.round(Math.min(r.width * Math.min(devicePixelRatio, 2), a < 1 ? 1080 : 1920) / 2) * 2, h = Math.round(w / a / 2) * 2; if (view.width !== w || view.height !== h) { view.width = w; view.height = h; draw(); }
  }
  function draw() {
    if (!started || job) return; const T = total(); frame(t, vctx); if (film.page) { const p = film.page(Math.min(t, film.duration)); root.setProperty('--stage', p.bg); root.setProperty('--stageInk', p.ink); }
    const s = $('seek'); s.value = t / T * 1000; fill(s); $('clock').textContent = `${t.toFixed(1)} / ${T.toFixed(1)} s`; s.setAttribute('aria-valuetext', t.toFixed(1) + ' seconds');
  }
  function play(on) {
    playing = on; $('play').setAttribute('aria-label', on ? 'Pause' : 'Play'); $('playIcon').setAttribute('d', on ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l13 8-13 8z');
    if (on) { if (t >= total()) t = 0; last = 0; requestAnimationFrame(tick); hear(); } else hush(); draw();
  }
  function tick(now) {
    if (!playing || job) return; if (live && actx.state === 'running') t = Math.max(t, live.from + actx.currentTime - live.at); else if (last) t += Math.min(.4, (now - last) / 1000); last = now;
    if (t >= total()) { t = total(); play(false); return; } draw(); requestAnimationFrame(tick);
  }
  /** Jump to second x and pause there. */
  function seek(x) { if (playing) play(false); t = Math.min(Math.max(0, x), total()); draw(); }
  /** Call after the film changed. restart: play from the beginning (a new trip); otherwise stay at the same place. */
  function refresh(restart = false) {
    if (job) { stale = true; return; } const was = +$('len').value || film.duration; started = true; root.setProperty('--ar', ratio()); setSeg('aspect', st.aspect);
    $('len').min = film.least || 6; $('len').value = st.length; $('lenOut').textContent = st.length + ' s'; if (!restart && was !== st.length) t *= st.length / was;
    for (const k of ['musicVol', 'travelVol']) { $(k).value = st[k]; $(k + 'Out').textContent = st[k] ? st[k] + '%' : 'Off'; } $('musicVol').disabled = st.music === 'none'; $('music').lastChild.textContent = st.songName ? `Your music: ${st.songName}` : 'Choose your own file…'; $('music').value = st.music;
    const spare = st.music === 'own' && song ? Math.floor(song.duration - 1) : 0; $('fromBox').hidden = spare < 1; if (spare >= 1) { $('musicStart').max = spare; $('musicStart').value = st.musicStart; $('musicStartOut').textContent = clockText(st.musicStart); fill($('musicStart')); } $('res').value = st.res; $('fps').value = st.fps; $('endCard').checked = st.endCard;
    for (const k of ['len', 'musicVol', 'travelVol']) fill($(k)); $('export').disabled = !canExport; save(); size();
    if (restart) { t = still ? film.duration * .5 : 0; play(!still); } else { t = Math.min(t, total()); draw(); if (playing) again(); }
  }
  function save() { try { localStorage.setItem(key, JSON.stringify(st)); } catch { } }

  /* ---------- export ---------- */
  async function startExport() {
    if (job) return; play(false); const me = job = new AbortController(), a = ratio(), s = +st.res, fps = +st.fps, W = a >= 1 ? Math.round(s * a / 2) * 2 : s, H = a >= 1 ? s : Math.round(s / a / 2) * 2, seconds = total();
    $('doneT').textContent = 'Rendering your video'; $('working').hidden = false; $('ready').hidden = true; $('prog').value = 0; $('progText').textContent = 'Preparing the sound'; $('saveInfo').textContent = $('exportInfo').textContent = ''; dlg.showModal();
    try {
      await new Promise(f => setTimeout(f, 30)); const p = await parts(), sound = p.travel || p.music ? await renderMix(p) : null; await document.fonts.ready;
      const { blob, cover } = await exportVideo({ render: frame, width: W, height: H, fps, seconds, sound, title: name(), signal: me.signal, onProgress: (i, n, left) => { $('prog').value = i / n; $('progText').textContent = `Frame ${i} of ${n}${i > 15 ? `, about ${left > 90 ? Math.round(left / 60) + ' min' : Math.max(1, Math.round(left)) + ' s'} left` : ''}`; } });
      if (clip) { URL.revokeObjectURL(clip.url); URL.revokeObjectURL(clip.cover); }
      const file = `${norm(name()).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || key}-${st.aspect.replace(':', 'x')}.mp4`; clip = { blob, file: new File([blob], file, { type: 'video/mp4' }), cover: URL.createObjectURL(cover), url: URL.createObjectURL(blob), name: file };
      $('doneT').textContent = 'Your video is ready'; $('working').hidden = true; $('ready').hidden = false; $('share').hidden = !navigator.canShare?.({ files: [clip.file] }); $('clip').poster = clip.cover; $('clip').src = clip.url; if (!still) $('clip').play().catch(() => { });
      $('clipInfo').textContent = `${W} × ${H}, ${fps} frames a second, ${Math.round(seconds)} s, ${(blob.size / 1048576).toFixed(1)} MB MP4${sound ? ', with sound' : ', no sound'}`; shell.clip = clip; count('made');
    } catch (e) { dlg.close(); $('exportInfo').textContent = me.signal.aborted ? 'Export cancelled.' : `Export failed: ${e.message}`; if (!me.signal.aborted) console.error(e); }
    finally { job = null; size(); if (stale) { stale = false; shell.onStale?.(); } draw(); }
  }
  $('save').onclick = () => { if (!clip) return; const a = el('a', { href: clip.url, download: clip.name }); document.body.append(a); a.click(); a.remove(); $('saveInfo').textContent = `Saving ${clip.name}`; count('saved'); };
  $('share').onclick = async () => { try { await navigator.share({ files: [clip.file], title: clip.name }); count('shared'); } catch (e) { if (e.name !== 'AbortError') $('saveInfo').textContent = 'Sharing did not work here. Use Save video.'; } };
  $('export').onclick = startExport; $('cancel').onclick = () => job?.abort(); dlg.oncancel = e => { if (job) { e.preventDefault(); job.abort(); } }; $('close').onclick = () => dlg.close(); dlg.onclose = () => $('clip').pause();
  if (!canExport) $('exportInfo').textContent = 'This browser can preview but not encode video. Use a current version of Chrome, Edge, Safari or Firefox to export.';

  /* ---------- controls ---------- */
  document.querySelector('form.panel').onsubmit = e => e.preventDefault();
  segs('aspect', ASPECTS, v => { st.aspect = v; shell.onChange?.('aspect'); });
  $('music').replaceChildren(el('option', { value: 'none', textContent: 'No music' }), ...Object.entries(TUNES).map(([k, m]) => el('option', { value: k, textContent: m.name })), el('option', { value: 'own', textContent: 'Choose your own file…' }));
  $('music').onchange = e => { if (e.target.value === 'own' && !song) { e.target.value = st.music; $('song').click(); return; } st.music = e.target.value; refresh(); };
  $('music').onclick = e => { if (st.music === 'own' && e.detail === 2) $('song').click(); };
  $('song').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; $('songInfo').textContent = 'Reading your music'; try { await useSong(f, f.name.replace(/\.[^.]+$/, '')); await putFile('song-' + key, f).catch(() => { }); st.music = 'own'; st.musicStart = 0; refresh(); } catch { $('songInfo').textContent = 'This file could not be played. Try an MP3, M4A or WAV.'; } };
  $('musicStart').oninput = e => { st.musicStart = +e.target.value; refresh(); };
  for (const [k, knob] of [['musicVol', 'music'], ['travelVol', 'travel']]) $(k).oninput = e => { const was = st[k]; st[k] = +e.target.value; if (live) live[knob].value = st[k] / 100; $(k + 'Out').textContent = st[k] ? st[k] + '%' : 'Off'; fill(e.target); save(); if (playing && !was !== !st[k]) again(); };
  $('len').oninput = e => { const x = t / film.duration; st.length = +e.target.value; st.auto = false; shell.onChange?.('length'); t = x * film.duration; draw(); };
  for (const k of ['res', 'fps']) $(k).onchange = e => { st[k] = e.target.value; save(); };
  $('play').onclick = () => play(!playing); $('seek').oninput = e => seek(e.target.value / 1000 * total());
  $('endCard').onchange = e => { st.endCard = e.target.checked; refresh(); if (st.endCard && !playing) seek(total()); }; // show what was switched on
  addEventListener('keydown', e => { if (e.key === ' ' && e.target === document.body) { e.preventDefault(); play(!playing); } }); const watch = new ResizeObserver(size); watch.observe(view);

  /* ---------- start ---------- */
  try {
    let old = null; try { old = JSON.parse(localStorage.getItem(key)); } catch { }
    if (old && typeof old === 'object') for (const k in DEF) if (typeof old[k] === typeof DEF[k] && Array.isArray(old[k]) === Array.isArray(DEF[k])) st[k] = old[k];
    if (!ASPECTS.some(a => a[0] === st.aspect)) st.aspect = '16:9'; if (!TUNES[st.music] && st.music !== 'own') st.music = 'none';
    const [rows, world, flags] = await loadData(words => { $('load').textContent = words; }); G.flags = flags; shell.cities = indexCities(rows);
    if (st.music === 'own') try { const f = await getFile('song-' + key); if (!f) throw 0; await useSong(f, st.songName); } catch { st.music = 'none'; st.songName = ''; }
    await new Promise(r => setTimeout(r, 30)); await Promise.all([700, 600, 500].map(w => document.fonts.load(`${w} 40px "Barlow Condensed"`, 'AZaz09áőł'))).catch(() => { });
    init(world, rows); await ready(shell); $('load').textContent = '';
  } catch (e) { $('load').textContent = /WebGL/i.test(e.message) ? 'This browser could not start 3D graphics (WebGL). Turn on hardware acceleration and reload.' : `The map could not load: ${e.message}. Reload to try again.`; console.error(e); }
  return shell;
}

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
