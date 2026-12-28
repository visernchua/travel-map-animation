import './style.css';
import { canExport, exportVideo } from './exporter.js';
import { Film } from './film.js';
import { connect, renderMix } from './mix.js';
import { MODES, tallyModes } from './modes.js';
import { TUNES, tune } from './music.js';
import { MAX_PHOTOS, preparePhoto } from './photos.js';
import { MAX_LEGS, indexCities, norm, parseRoute, search } from './places.js';
import { renderTravel } from './sound.js';
import { getFile, keepOnly, putFile } from './store.js';
import { LONGEST, comfy, least } from './timeline.js';

const $ = id => document.getElementById(id), view = $('view'), vctx = view.getContext('2d');
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); e.append(...kids); return e; };
const picture = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('fill-rule', 'evenodd'); p.setAttribute('d', d); s.append(p); return s; };
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, night = matchMedia('(prefers-color-scheme: dark)'), KEY = 'travel-map-video';
const PHOTO = 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm0 2v9.6l4.6-5.2 3.4 3.8 3.6-4.6L20 15.4V7zm4.4.9a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2z';
const ASPECTS = [['16:9', 'Wide 16:9', 16 / 9], ['9:16', 'Tall 9:16', 9 / 16], ['1:1', 'Square', 1]], CAMS = [['follow', 'Follow along'], ['overview', 'Whole route']];
const PRESETS = [['KL to Tokyo', ['Kuala Lumpur', 'Tokyo']], ['Asia hop', ['Kuala Lumpur', 'Bangkok', 'Seoul', 'Tokyo']], ['Plane, train, car and ship', ['London', 'Paris', 'Barcelona', 'Rome', 'Athens'], ['train', 'car', 'ship', 'plane']], ['Round the world', ['Paris', 'Dubai', 'Singapore', 'Sydney', 'Los Angeles', 'Paris']]];
const DEF = { look: null, aspect: '16:9', camera: 'follow', length: 12, auto: true, title: '', showTitle: true, distance: true, names: true, flags: true, clouds: true, travelVol: 70, music: 'none', musicVol: 50, musicStart: 0, songName: '', res: '1080', fps: '30' };
const FLAGS_OF = ['showTitle', 'distance', 'names', 'flags', 'clouds'];

/** The trip: each stop is { city, mode: how you get there, photos: [{ id, bmp, url }] }. */
let cities = [], stops = [], st = { ...DEF }, t = 0, playing = false, last = 0, exporting = null, clip = null, song = null;
const stop = (city = null, mode = 'plane', photos = []) => ({ city, mode, photos }), byName = (n, country) => cities.find(c => c.name === n && (!country || c.country === country));
const ratio = () => ASPECTS.find(a => a[0] === st.aspect)[2], lookNow = () => st.look || (night.matches ? 'midnight' : 'marigold');

/* ---------- route editor ---------- */
function flagOf(iso, e = el('span', { className: 'flag', 'aria-hidden': 'true' })) { const i = Film.flagAt(iso); e.hidden = i < 0; if (i >= 0) { e.style.setProperty('--x', i % 16); e.style.setProperty('--y', Math.floor(i / 16)); } return e; }
function drawStops(focus) {
  $('stops').replaceChildren(...stops.map((s, i) => {
    const id = 'stop' + i, name = i === 0 ? 'From' : i === stops.length - 1 ? 'To' : 'Stop ' + i, c0 = s.city;
    const input = el('input', { type: 'text', id, value: c0?.name || '', placeholder: 'City or airport code', role: 'combobox', 'aria-label': name, 'aria-expanded': 'false', 'aria-autocomplete': 'list', 'aria-controls': id + 'l', spellcheck: false, autocomplete: 'off' });
    const flag = flagOf(c0?.iso), code = el('span', { className: 'code', textContent: c0?.codes[0] || '' }), list = el('ul', { className: 'list', id: id + 'l', role: 'listbox', hidden: true, 'aria-label': name + ' suggestions' }), li = el('li');
    if (i) {
      const pick = el('select', { 'aria-label': `How to get to ${c0?.name || 'this stop'}`, id: id + 'm' }, ...Object.entries(MODES).map(([k, m]) => el('option', { value: k, textContent: m.name }))); pick.value = s.mode;
      const box = el('label', { className: 'mode', title: MODES[s.mode].name }, picture(MODES[s.mode].icon), pick); pick.onchange = () => { s.mode = pick.value; box.title = MODES[s.mode].name; box.firstChild.replaceWith(picture(MODES[s.mode].icon)); commit(); }; li.append(box);
    } else li.append(el('span', { className: 'dot' }));
    li.append(el('div', { className: 'combo' }, flag, input, code, list));
    const pic = el('button', { type: 'button', className: 'pic' + (s.photos.length ? ' has' : ''), title: 'Add photos', 'aria-label': `Add photos of ${c0?.name || 'this stop'}` }, picture(PHOTO)); pic.onclick = () => { $('pick').stop = s; $('pick').click(); }; li.append(pic);
    if (stops.length > 2) { const x = el('button', { type: 'button', className: 'x', textContent: '×', 'aria-label': `Remove ${c0?.name || name}` }); x.onclick = () => { stops.splice(i, 1); drawStops(Math.max(0, i - 1)); commit(); }; li.append(x); }
    if (s.photos.length) li.append(el('div', { className: 'thumbs' }, ...s.photos.map((p, k) => { const b = el('button', { type: 'button', title: 'Remove this photo', 'aria-label': `Remove photo ${k + 1} of ${c0?.name || 'this stop'}` }, el('img', { src: p.url, alt: '' })); b.onclick = () => { s.photos.splice(k, 1); URL.revokeObjectURL(p.url); drawStops(); commit(false); }; return b; })));
    li.ondragover = e => { if ([...e.dataTransfer.items].some(x => x.kind === 'file')) { e.preventDefault(); li.classList.add('over'); } }; li.ondragleave = () => li.classList.remove('over');
    li.ondrop = e => { e.preventDefault(); li.classList.remove('over'); addPhotos(s, [...e.dataTransfer.files]); };

    let opts = [], at = 0;
    const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
    const mark = k => { at = k; [...list.children].forEach((o, j) => o.setAttribute('aria-selected', j === k)); const o = list.children[k]; if (o && opts.length) { input.setAttribute('aria-activedescendant', o.id); o.scrollIntoView({ block: 'nearest' }); } };
    const take = c => { const typed = input.value.trim().toUpperCase(); if (c.codes.includes(typed)) c = { ...c, codes: [typed, ...c.codes.filter(x => x !== typed)] }; s.city = c; close(); input.value = c.name; code.textContent = c.codes[0] || ''; flagOf(c.iso, flag); commit(); };
    const choose = k => { const o = opts[k]; if (!o) return; if (o.stops) { stops = o.stops.map((c, j) => stop(c, o.modes[j - 1])); drawStops(0); commit(); } else take(o); };
    const open = () => {
      const r = parseRoute(cities, input.value); opts = r ? [r] : search(cities, input.value);
      list.replaceChildren(...(opts.length ? opts.map((c, k) => {
        const o = el('li', { id: `${id}o${k}`, role: 'option' }, ...(r ? [el('span', { className: 'whole' }, ...r.stops.flatMap((q, j) => [...(j ? [picture(MODES[r.modes[j - 1]].icon)] : []), el('b', { textContent: q.name })])), el('span', { textContent: 'Set route' })]
          : [el('span', { className: 'who' }, flagOf(c.iso), el('span', {}, el('b', { textContent: c.name }), el('small', { textContent: c.country }))), el('span', { textContent: c.codes.slice(0, 3).join(' ') })]));
        o.onpointerdown = e => { e.preventDefault(); choose(k); }; return o;
      }) : [el('li', { className: 'none', textContent: 'No city found. Try another spelling or an airport code.' })]));
      list.hidden = !input.value.trim(); input.setAttribute('aria-expanded', String(!list.hidden)); mark(0);
    };
    input.oninput = () => { code.textContent = ''; flag.hidden = true; open(); }; input.onfocus = () => input.select();
    input.onkeydown = e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.hidden) open(); else if (opts.length) mark((at + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length); }
      else if (e.key === 'Enter') { e.preventDefault(); if (!list.hidden) choose(at); } else if (e.key === 'Escape' && !list.hidden) { e.preventDefault(); close(); }
    };
    input.onblur = () => { if (!list.hidden && opts.length && !opts[0].stops) take(opts[at]); else { close(); input.value = s.city?.name || ''; code.textContent = s.city?.codes[0] || ''; flagOf(s.city?.iso, flag); } };
    return li;
  }));
  const full = stops.length > MAX_LEGS; $('add').disabled = full; $('add').textContent = full ? `${MAX_LEGS + 1} stops is the limit` : 'Add a stop';
  if (focus != null) $('stop' + focus)?.focus();
}
const route = () => stops.filter(s => s.city).filter((s, i, a) => !i || s.city.name !== a[i - 1].city.name || s.city.lat !== a[i - 1].city.lat);
const autoTitle = r => r[0].city.name === r.at(-1).city.name ? 'Round trip from ' + r[0].city.name : `${r[0].city.name} to ${r.at(-1).city.name}`;

let pending = Promise.resolve(); // photos still being read; an export waits for them
const addPhotos = (s, files) => pending = pending.then(() => readPhotos(s, files)).catch(e => console.error(e));
async function readPhotos(s, files) {
  const room = MAX_PHOTOS - s.photos.length, bad = []; files = files.filter(f => f.type.startsWith('image/') || /\.hei[cf]$/i.test(f.name)); if (!files.length) return;
  $('routeWarn').textContent = files.length > room ? `Up to ${MAX_PHOTOS} photos fit at one stop.` : '';
  for (const f of files.slice(0, Math.max(0, room))) {
    try { const { blob, bmp } = await preparePhoto(f), id = 'photo-' + crypto.randomUUID(); await putFile(id, blob).catch(() => { }); s.photos.push({ id, bmp, url: URL.createObjectURL(blob) }); } catch { bad.push(f.name); }
  }
  if (bad.length) $('routeWarn').textContent = `Could not read ${bad.join(', ')}. ${bad.some(n => /\.hei[cf]$/i.test(n)) ? 'This browser cannot open HEIC photos: save them as JPEG first.' : 'Try a JPEG or PNG.'}`;
  drawStops(); commit(false);
  const seg = Film.photoAt(route().indexOf(s)); if (seg && !playing) { t = (seg.t0 + seg.t1) / 2; draw(); } // show them where they appear
}

/* ---------- apply settings ---------- */
let fonted = '', stale = false;
function commit(restart = true) {
  if (exporting) { stale = true; return; } // the trip must not change under a running export
  const r = route(), info = $('routeInfo');
  if (r.length < 2) { info.textContent = 'Pick two different cities to draw a trip.'; $('export').disabled = true; save(); return; }
  const cs = r.map(s => s.city), modes = r.slice(1).map(s => s.mode), photos = r.map(s => s.photos), counts = photos.map(p => p.length), n = modes.length, was = st.length, low = least(n, counts);
  st.length = st.auto ? comfy(n, counts) : Math.min(LONGEST, Math.max(low, st.length)); $('len').min = low; if (!restart && was !== st.length) t *= st.length / was;
  const look = lookNow(), L = Film.LOOKS[look], root = document.documentElement.style;
  Film.setTrip({ stops: cs.map(({ name, country, lat, lon, iso }) => ({ name, country, lat, lon, iso })), modes, photos, look, camera: st.camera, length: st.length, title: st.title.trim(), route: autoTitle(r), ...Object.fromEntries(FLAGS_OF.map(k => [k, st[k]])) });
  root.setProperty('--stage', L.stage); root.setProperty('--stageInk', L.stageInk); root.setProperty('--ar', ratio());
  info.textContent = `${Math.round(Film.km).toLocaleString('en-US')} km, ${tallyModes(modes)}. You can also type “Kuala Lumpur take flight to Tokyo then train to Osaka”.`;
  const far = Film.inland.filter((x, i, a) => a.findIndex(y => y.stop === x.stop) === i).map(x => `${cs[x.stop].name} is about ${Math.round(x.km / 10) * 10} km from the sea`); if (restart || far.length) $('routeWarn').textContent = far.length ? far.join('. ') + ', so the ship covers that part over land.' : '';
  view.setAttribute('aria-label', `Preview: ${cs.map((c, i) => (i ? MODES[modes[i - 1]].name.toLowerCase() + ' to ' : '') + c.name).join(', ')}, on a 3D globe`);
  const words = [...new Set([...cs.map(c => c.name + c.country), st.title].join(''))].sort().join(''); if (words !== fonted) { fonted = words; Promise.all([700, 600, 500].map(w => document.fonts.load(`${w} 40px "Barlow Condensed"`, words))).then(() => { if (Film.ready) { Film.relabel(); draw(); } }).catch(() => { }); } // letters such as ő come in their own font file
  $('export').disabled = !canExport; sync(); save();
  if (restart) { t = still ? st.length * .5 : 0; play(!still); } else { t = Math.min(t, st.length); draw(); if (playing) again(); }
}
const clockText = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, fill = r => r.style.setProperty('--v', (r.max > r.min ? (r.value - r.min) / (r.max - r.min) * 100 : 0) + '%');
function sync() {
  for (const b of $('looks').children) b.setAttribute('aria-pressed', b.value === lookNow());
  for (const k of ['aspect', 'camera']) for (const b of $(k).children) { const on = b.value === st[k]; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; }
  $('len').value = st.length; $('lenOut').textContent = st.length + ' s'; $('title').value = st.title; $('title').disabled = !st.showTitle; for (const k of FLAGS_OF) $(k).checked = st[k];
  for (const k of ['musicVol', 'travelVol']) { $(k).value = st[k]; $(k + 'Out').textContent = st[k] ? st[k] + '%' : 'Off'; } $('musicVol').disabled = st.music === 'none'; $('res').value = st.res; $('fps').value = st.fps;
  $('music').options[$('music').options.length - 1].textContent = st.songName ? `Your music: ${st.songName}` : 'Choose your own file…'; $('music').value = st.music;
  const spare = st.music === 'own' && song ? Math.floor(song.duration - 1) : 0; $('fromBox').hidden = spare < 1; if (spare >= 1) { $('musicStart').max = spare; $('musicStart').value = st.musicStart; $('musicStartOut').textContent = clockText(st.musicStart); fill($('musicStart')); }
  for (const k of ['len', 'musicVol', 'travelVol']) fill($(k)); size();
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...st, stops: stops.filter(s => s.city).map(s => ({ n: s.city.name, c: s.city.country, code: s.city.codes[0], mode: s.mode, photos: s.photos.map(p => p.id) })) })); } catch { } };

/* ---------- sound ---------- */
let actx = null, live = null, turn = 0, later = 0, travelKey = '', travelJob = null;
const travelSound = () => { if (!st.travelVol) return null; const k = JSON.stringify(Film.timing); if (k !== travelKey) { travelKey = k; travelJob = renderTravel(Film.timing).catch(e => { console.warn(e); travelKey = ''; return null; }); } return travelJob; };
const musicBuffer = () => st.music === 'own' ? song : st.music === 'none' ? null : tune(st.music);
const ingredients = async () => ({ travel: await travelSound(), music: musicBuffer(), start: st.music === 'own' ? st.musicStart : 0, T: st.length, travelVol: st.travelVol / 100, musicVol: st.musicVol / 100 });
const hush = () => { turn++; live?.stop(); live = null; }, again = () => { clearTimeout(later); later = setTimeout(hear, 220); };
async function hear() { // browsers allow sound only after a click or key press; until then the preview plays silently
  hush(); if (!playing || exporting || !(navigator.userActivation?.hasBeenActive ?? true)) return; const me = turn;
  try {
    actx ??= new AudioContext(); actx.resume(); const parts = await ingredients(); if (me !== turn || !playing || exporting || !parts.travel && !parts.music) return;
    live = { ...connect(actx, { ...parts, from: Math.min(t, st.length) }), from: t, at: actx.currentTime };
  } catch (e) { console.warn(e); }
}
for (const x of ['pointerup', 'keyup']) addEventListener(x, () => { if (playing && !live && !exporting) again(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) play(false); });
async function useSong(blob, name) { actx ??= new AudioContext(); song = await actx.decodeAudioData(await blob.arrayBuffer()); st.songName = name; $('songInfo').textContent = ''; }

/* ---------- preview ---------- */
function size() {
  if (exporting) return; const r = view.getBoundingClientRect(), a = ratio(); if (!r.width) return;
  const w = Math.round(Math.min(r.width * Math.min(devicePixelRatio, 2), a < 1 ? 1080 : 1920) / 2) * 2, h = Math.round(w / a / 2) * 2; if (view.width !== w || view.height !== h) { view.width = w; view.height = h; draw(); }
}
function draw() {
  if (!Film.ready || exporting || !Film.km) return; Film.render(t, vctx);
  const s = $('seek'); s.value = t / st.length * 1000; fill(s); $('clock').textContent = `${t.toFixed(1)} / ${st.length.toFixed(1)} s`; s.setAttribute('aria-valuetext', t.toFixed(1) + ' seconds');
}
function play(on) {
  playing = on; $('play').setAttribute('aria-label', on ? 'Pause' : 'Play'); $('playIcon').setAttribute('d', on ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l13 8-13 8z');
  if (on) { if (t >= st.length) t = 0; last = 0; requestAnimationFrame(tick); hear(); } else hush(); draw();
}
function tick(now) {
  if (!playing || exporting) return; if (live && actx.state === 'running') t = Math.max(t, live.from + actx.currentTime - live.at); else if (last) t += Math.min(.4, (now - last) / 1000); last = now;
  if (t >= st.length) { t = st.length; play(false); return; } draw(); requestAnimationFrame(tick);
}

/* ---------- export ---------- */
async function settled() { // wait for photos, with a word if it takes a moment
  const b = $('export'), words = b.textContent, slow = setTimeout(() => { b.textContent = 'Reading your photos'; }, 150); b.disabled = true; try { await pending; } finally { clearTimeout(slow); b.textContent = words; b.disabled = !canExport; }
}
async function startExport() {
  if (exporting) return; play(false); await settled(); if (exporting) return;
  const job = exporting = new AbortController(), a = ratio(), s = +st.res, fps = +st.fps, W = a >= 1 ? Math.round(s * a / 2) * 2 : s, H = a >= 1 ? s : Math.round(s / a / 2) * 2, seconds = st.length, r = route(), title = st.title.trim() || autoTitle(r);
  $('doneT').textContent = 'Rendering your video'; $('working').hidden = false; $('ready').hidden = true; $('prog').value = 0; $('progText').textContent = 'Preparing the sound'; $('saveInfo').textContent = $('exportInfo').textContent = ''; $('done').showModal();
  try {
    await new Promise(f => setTimeout(f, 30)); const parts = await ingredients(), sound = parts.travel || parts.music ? await renderMix(parts) : null; await document.fonts.ready;
    const { blob, cover } = await exportVideo({ render: Film.render, width: W, height: H, fps, seconds, sound, title, signal: job.signal, onProgress: (i, n, left) => { $('prog').value = i / n; $('progText').textContent = `Frame ${i} of ${n}${i > 15 ? `, about ${left > 90 ? Math.round(left / 60) + ' min' : Math.max(1, Math.round(left)) + ' s'} left` : ''}`; } });
    if (clip) { URL.revokeObjectURL(clip.url); URL.revokeObjectURL(clip.cover); }
    const name = `${norm(title).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'travel-map'}-${st.aspect.replace(':', 'x')}.mp4`; clip = { file: new File([blob], name, { type: 'video/mp4' }), cover: URL.createObjectURL(cover), url: URL.createObjectURL(blob), name };
    $('doneT').textContent = 'Your video is ready'; $('working').hidden = true; $('ready').hidden = false; $('share').hidden = !navigator.canShare?.({ files: [clip.file] }); $('clip').poster = clip.cover; $('clip').src = clip.url; if (!still) $('clip').play().catch(() => { });
    $('clipInfo').textContent = `${W} × ${H}, ${fps} frames a second, ${seconds} s, ${(blob.size / 1048576).toFixed(1)} MB MP4${sound ? ', with sound' : ', no sound'}`;
  } catch (e) { $('done').close(); $('exportInfo').textContent = job.signal.aborted ? 'Export cancelled.' : `Export failed: ${e.message}`; if (!job.signal.aborted) console.error(e); }
  finally { exporting = null; size(); if (stale) { stale = false; commit(false); } else draw(); }
}
$('export').onclick = startExport; $('cancel').onclick = () => exporting?.abort(); $('done').oncancel = e => { if (exporting) { e.preventDefault(); exporting.abort(); } };
$('save').onclick = () => { if (!clip) return; const a = el('a', { href: clip.url, download: clip.name }); document.body.append(a); a.click(); a.remove(); $('saveInfo').textContent = `Saving ${clip.name}`; };
$('share').onclick = async () => { try { await navigator.share({ files: [clip.file], title: clip.name }); } catch (e) { if (e.name !== 'AbortError') $('saveInfo').textContent = 'Sharing did not work here. Use Save video.'; } };
$('close').onclick = () => $('done').close(); $('done').onclose = () => $('clip').pause();

/* ---------- controls ---------- */
$('form').onsubmit = e => e.preventDefault();
$('looks').replaceChildren(...Object.entries(Film.LOOKS).map(([k, L]) => {
  const b = el('button', { type: 'button', value: k }); b.innerHTML = `<svg viewBox="0 0 80 52" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="80" height="52" fill="${L.bg}"/><circle cx="40" cy="44" r="34" fill="${L.sea}"/><path d="M14 30q8-14 20-15l5 9-9 7 3 11-9 10H10z" fill="${L.land[0]}"/><path d="M50 22l14-1 8 12-3 19H58l-9-13z" fill="${L.land[2]}"/><path d="M27 34Q42 8 60 32" fill="none" stroke="${L.route}" stroke-width="3" stroke-linecap="round"/></svg>`;
  b.append(L.name); b.onclick = () => { st.look = k; commit(false); }; return b;
}));
for (const [k, list] of [['aspect', ASPECTS], ['camera', CAMS]]) {
  $(k).replaceChildren(...list.map(([v, n]) => { const b = el('button', { type: 'button', role: 'radio', value: v, textContent: n }); b.onclick = () => { st[k] = v; commit(false); }; return b; }));
  $(k).onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const b = $(k).children[(list.findIndex(x => x[0] === st[k]) + d + list.length) % list.length]; b.click(); b.focus(); };
}
$('presets').replaceChildren(...PRESETS.map(([label, names, modes = []]) => { const b = el('button', { type: 'button', textContent: label }); b.onclick = () => { stops = names.map((n, i) => stop(byName(n), modes[i - 1] || 'plane')); st.title = ''; drawStops(); commit(); }; return b; }));
$('music').replaceChildren(el('option', { value: 'none', textContent: 'No music' }), ...Object.entries(TUNES).map(([k, m]) => el('option', { value: k, textContent: m.name })), el('option', { value: 'own', textContent: 'Choose your own file…' }));
$('add').onclick = () => { stops.push(stop(null, stops.at(-1).mode)); drawStops(stops.length - 1); };
$('flip').onclick = () => { const modes = stops.map(s => s.mode); stops.reverse().forEach((s, i) => { s.mode = i ? modes[stops.length - i] : 'plane'; }); drawStops(); commit(); };
$('pick').onchange = async e => { const f = [...e.target.files], s = e.target.stop; e.target.value = ''; if (s && f.length) await addPhotos(s, f); };
$('title').oninput = e => { st.title = e.target.value; if (route().length > 1) commit(false); };
$('len').oninput = e => { const x = t / st.length; st.length = +e.target.value; st.auto = false; t = x * st.length; commit(false); };
for (const k of FLAGS_OF) $(k).onchange = e => { st[k] = e.target.checked; commit(false); };
for (const k of ['res', 'fps']) $(k).onchange = e => { st[k] = e.target.value; save(); };
$('music').onchange = e => { if (e.target.value === 'own' && !song) { e.target.value = st.music; $('song').click(); return; } st.music = e.target.value; sync(); save(); if (playing) again(); };
$('music').onclick = e => { if (st.music === 'own' && e.detail === 2) $('song').click(); };
$('song').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; $('songInfo').textContent = 'Reading your music'; try { await useSong(f, f.name.replace(/\.[^.]+$/, '')); await putFile('song', f).catch(() => { }); st.music = 'own'; st.musicStart = 0; sync(); save(); if (playing) again(); } catch { $('songInfo').textContent = 'This file could not be played. Try an MP3, M4A or WAV.'; } };
for (const [k, knob] of [['musicVol', 'music'], ['travelVol', 'travel']]) $(k).oninput = e => { const was = st[k]; st[k] = +e.target.value; if (live) live[knob].value = st[k] / 100; sync(); save(); if (playing && !was !== !st[k]) again(); };
$('musicStart').oninput = e => { st.musicStart = +e.target.value; sync(); save(); if (playing) again(); };
$('play').onclick = () => play(!playing);
$('seek').oninput = e => { if (playing) play(false); t = e.target.value / 1000 * st.length; draw(); };
addEventListener('keydown', e => { if (e.key === ' ' && e.target === document.body) { e.preventDefault(); play(!playing); } });
if (!canExport) $('exportInfo').textContent = 'This browser can preview but not encode video. Use a current version of Chrome, Edge, Safari or Firefox to export.';

/* ---------- start ---------- */
new ResizeObserver(size).observe(view);
night.addEventListener('change', () => { if (Film.ready && !st.look && !exporting && route().length > 1) commit(false); });
/** Fetch one of the app's own files, trying again past the browser's cache if it fails. */
async function fetchFile(f, tries = 4) {
  for (let i = 0; ; i++) {
    const r = await fetch(f, i ? { cache: 'reload' } : {}).catch(() => null); if (r?.ok) return r;
    if (i === tries - 1) throw Error(`${f.slice(1)} did not load`); await new Promise(w => setTimeout(w, 400 * 2 ** i));
  }
}
async function start() {
  try {
    let old = {}; try { old = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
    for (const k in DEF) if (typeof old[k] === typeof DEF[k] || k === 'look' && Film.LOOKS[old[k]]) st[k] = old[k];
    if (!ASPECTS.some(a => a[0] === st.aspect)) st.aspect = DEF.aspect; if (!CAMS.some(a => a[0] === st.camera)) st.camera = DEF.camera; if (!TUNES[st.music] && st.music !== 'own') st.music = 'none'; st.length = Math.min(LONGEST, Math.max(6, st.length));
    let got = 0; const load = async f => { const r = await fetchFile(f); const rd = r.body.getReader(), bits = []; for (; ;) { const { done, value } = await rd.read(); if (done) break; bits.push(value); got += value.length; $('load').textContent = `Loading the globe, ${Math.round(got / 1024).toLocaleString('en-US')} KB`; } return JSON.parse(await new Blob(bits).text()); };
    const flags = fetchFile('/flags.webp').then(r => r.blob()).then(async b => { Film.flags = await createImageBitmap(b); document.documentElement.style.setProperty('--flags', `url(${URL.createObjectURL(b)})`); }).catch(e => console.warn('Flags did not load', e)); // the film still runs without them
    const [rows, world] = await Promise.all([load('/cities.json'), load('/world.json'), flags]); cities = indexCities(rows);
    $('load').textContent = 'Raising the continents'; await new Promise(r => setTimeout(r, 30)); Film.init(world, rows); $('load').textContent = '';
    for (const s of Array.isArray(old.stops) ? old.stops.slice(0, MAX_LEGS + 1) : []) {
      let c = byName(s.n, s.c); if (!c) continue; if (c.codes.includes(s.code)) c = { ...c, codes: [s.code, ...c.codes.filter(x => x !== s.code)] };
      const photos = []; for (const id of s.photos || []) try { const blob = await getFile(id); if (blob) photos.push({ id, bmp: await createImageBitmap(blob), url: URL.createObjectURL(blob) }); } catch { } stops.push(stop(c, MODES[s.mode] ? s.mode : 'plane', photos));
    }
    if (st.music === 'own') try { const f = await getFile('song'); if (!f) throw 0; await useSong(f, st.songName); } catch { st.music = 'none'; st.songName = ''; }
    if (stops.length < 2) stops = PRESETS[0][1].map(n => stop(byName(n))); keepOnly([...stops.flatMap(s => s.photos.map(p => p.id)), 'song']).catch(() => { });
    drawStops(); sync(); commit();
  } catch (e) { $('load').textContent = /WebGL/i.test(e.message) ? 'This browser could not start 3D graphics (WebGL). Turn on hardware acceleration and reload.' : `The globe could not load: ${e.message}. Reload to try again.`; console.error(e); }
}
start();
