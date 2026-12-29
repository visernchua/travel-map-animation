/* The strip under the globe and the closing card. The strip is two fields of colour with a gap between them: the gap is as wide as the distance, the number stands in it,
   and when the travellers meet the fields close and the names are left standing next to each other. The same names then grow into the card. */
import { clamp, mix, pop, ramp, smooth } from '../globe.js';
import { flag, flagAt, font, wrap } from '../draw.js';
import { inkOn } from './looks.js';
export const FACE = '"Archivo","Barlow Condensed","Arial Narrow",sans-serif', TEXT = '"Barlow Condensed","Arial Narrow",sans-serif';
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
/** '2027-06-19' → '19 June 2027'. Anything else → ''. */
export const dateText = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m && MONTHS[m[2] - 1] ? `${+m[3]} ${MONTHS[m[2] - 1]} ${+m[1]}` : ''; };
export const placeText = p => !p ? '' : p.name === p.country ? p.name : `${p.name}, ${p.country}`;
const wide = (c, s, px, w = 700, face = FACE) => { font(c, px, w, face); return c.measureText(s).width; };
const fitPx = (c, s, px, room, w = 700, face = FACE) => Math.min(px, px * room / Math.max(1, wide(c, s, px, w, face)));
/** Wrap into as few lines as fit, then even them out so no word is left alone. */
const even = (c, s, w) => { const n = wrap(c, s, w).length; let lo = w / n * .8, hi = w; if (n < 2) return [s]; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (wrap(c, s, m).length <= n) hi = m; else lo = m; } return wrap(c, s, hi); };
const RISE = .345; // half the height of a capital, to centre a line on its middle

export function layout(c, W, H, { o, colors, side, far, ready }) {
  const short = Math.min(W, H), u = short / 1080, kind = W / H > 1.2 ? 'wide' : W / H < .8 ? 'tall' : 'square', pick = (a, b, d) => kind === 'wide' ? a : kind === 'tall' ? b : d, flat = kind === 'wide', cx = W / 2, pad = 44 * u;
  const names = side.map(i => [o.a, o.b][i].name), title = o.title, km = o.km && ready, some = names.some(Boolean), both = names.every(Boolean), fields = [colors.list[side[0]], colors.list[side[1]]], inks = fields.map(f => inkOn(f, colors.ink, colors.paper)), onMix = inkOn(colors.mix, colors.ink, colors.paper);
  // the strip
  const row = flat ? some || km || title ? 232 * u : 0 : some ? pick(0, 184, 132) * u : km ? 56 * u : 0, num = flat ? 0 : km || title ? pick(0, 296, 208) * u : 0, big = pick(200, 286, 192) * u, namePx = Math.min(...names.map(n => n ? fitPx(c, n, pick(128, 112, 88) * u, W * (flat ? .25 : .4) - pad) : 999 * u)), nameW = names.map(n => n ? wide(c, n, namePx) : 0);
  const least = some ? Math.max(...nameW) + 2 * pad : 120 * u, open = Math.max(0, W - 2 * least), ampW = both ? wide(c, '&', namePx) : 0, space = namePx * .24;
  const bandAt = (t, p) => { const after = p.said, shut = p.t1; // the strip gives its room back once a part of it has done its work
    const n = km ? num * (1 - ramp(t, shut - .15, shut + .55)) : num * (1 - ramp(t, after, after + .7)), r = flat ? some ? row : km ? row * (1 - ramp(t, shut + .1, shut + .8)) : row * (1 - ramp(t, after, after + .7)) : some ? row : row * (1 - ramp(t, shut + .1, shut + .8)); return n + r; };
  // the title, on one line or two
  const tw = (flat ? open : W) - 2 * pad, th = flat ? row : num; let lines = title ? [title] : [], tpx = title ? fitPx(c, title, pick(124, 124, 92) * u, tw) : 0; if (title && tpx < pick(84, 96, 72) * u) { font(c, 60 * u, 700, FACE); lines = even(c, title, c.measureText(title).width * .72); if (lines.length > 2) lines = [lines[0], lines.slice(1).join(' ')]; tpx = Math.min(th * .4, ...lines.map(l => fitPx(c, l, 100 * u, tw))); }

  // the card
  const place = placeText(o.place), date = dateText(o.date), room = W - 2 * pick(96, 64, 64) * u, parts = [], extra = []; let y = pick(56, 72, 48) * u;
  const put = (s, px, x, who) => { parts.push({ s, px, x, y: y + px * .78, who }); };
  if (some) {
    const one = both ? `${names[0]} & ${names[1]}` : names.find(Boolean), max = pick(216, 224, 176) * u; let px = fitPx(c, one, max, room);
    if (both && px < pick(104, 150, 118) * u) { px = Math.min(pick(150, 190, 132) * u, fitPx(c, names[0], max, room), fitPx(c, '& ' + names[1], max, room)); put(names[0], px, cx, 0); y += px * .98; const w2 = wide(c, '& ' + names[1], px), wa = wide(c, '& ', px); font(c, px, 700, FACE); put('&', px, cx - w2 / 2 + c.measureText('&').width / 2, 2); put(names[1], px, cx + wa / 2, 1); y += px * 1.06; }
    else if (both) { const w = [wide(c, names[0], px), wide(c, '&', px), wide(c, names[1], px)], s = px * .24, all = w[0] + w[1] + w[2] + 2 * s; let x = cx - all / 2; [0, 1, 2].forEach(i => { put([names[0], '&', names[1]][i], px, x + w[i] / 2, [0, 2, 1][i]); x += w[i] + s; }); y += px * 1.06; }
    else { put(one, px, cx, names[0] ? 0 : 1); y += px * 1.06; }
  }
  const head = some ? '' : title || place, sub = pick(82, 86, 64) * u, line = (s, px, w, iso) => { extra.push({ s, px, w, y: y + px * .78, iso, x: cx }); y += px * 1.12; };
  if (head) line(head, fitPx(c, head, pick(190, 170, 140) * u, room), 700);
  const f = o.flags && o.place && flagAt(o.place.iso) >= 0 ? o.place.iso : null, tag = f ? sub * 1.28 : 0;
  if (place && head !== place) {
    const p = Math.min(sub, sub * room / (wide(c, place, sub, 600, TEXT) + tag)), wp = wide(c, place, p, 600, TEXT) + tag, wd = date ? wide(c, date, p, 500, TEXT) : 0, gapW = 72 * u;
    if (date && flat && wp + wd + gapW < room) { const x = cx - (wp + wd + gapW) / 2; extra.push({ s: place, px: p, w: 600, y: y + p * .78, x: x + wp / 2, iso: f }, { s: date, px: p, w: 500, y: y + p * .78, x: x + wp + gapW + wd / 2 }); y += p * 1.16; } else { line(place, p, 600, f); if (date) line(date, p, 500); }
  } else if (date) line(date, sub, 500);
  if (o.message) { const px = pick(54, 56, 44) * u; y += 14 * u; font(c, px, 500, TEXT); even(c, o.message.replace(/\s+/g, ' '), Math.min(room, 1240 * u)).slice(0, 5).forEach(s => line(s, Math.min(px, fitPx(c, s, px, room, 500, TEXT)), 500)); }
  const card = o.card && ready ? y + pick(44, 64, 40) * u : some ? row : 0, free = H - card, full = Math.min(W * .46, free * .45), dome = free < short * .82;
  const end = dome ? { r: Math.min(W * .47, clamp(free * .97, 420 * u, 640 * u)), south: 27 } : { r: full, cy: free * .5, south: 6 }; if (dome) end.cy = free * .1 + end.r; // a dome when the card is tall, else the whole globe
  return { W, H, u, cx, pad, flat, names, title, km, some, both, fields, inks, onMix, row, num, big, namePx, nameW, open, ampW, space, lines, tpx, th, parts, extra, card, end, bandAt, far, colors, miles: o.miles };
}

/** Rectangles from edge to edge of whole pixels, so fields meet without a hairline. */
const rect = (c, x0, y0, x1, y1, fill) => { const a = Math.round(x0), b = Math.round(y0); if (Math.round(x1) <= a || Math.round(y1) <= b) return; c.fillStyle = fill; c.fillRect(a, b, Math.round(x1) - a, Math.round(y1) - b); };
const text = (c, s, x, y, px, w, fill, face = FACE, align = 'center') => { font(c, px, w, face); c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = fill; c.fillText(s, x, y); };

function number(c, L, value, y, px) { // digits keep one width each and the right edge glides, so the number shrinks without shaking
  const v = Math.round(value), s = v.toLocaleString('en-US'); font(c, px, 700, FACE); const cell = Math.max(...[...'0123456789'].map(d => c.measureText(d).width)) * .95, comma = c.measureText(',').width, tail = L.miles ? 'miles' : 'km', small = px * .34; font(c, small, 600, FACE); const tw = Math.max(c.measureText(tail).width, c.measureText('apart').width), lead = small * .42;
  const x10 = Math.log10(Math.max(1, value)), glideW = cell * (1 + x10) + comma * smooth((x10 - 2.6) / .8) + comma * smooth((x10 - 5.6) / .8), all = glideW + lead + tw; let x = L.cx + all / 2 - tw - lead;
  text(c, tail, x + lead, y - small * 1.02, small, 600, L.colors.ink, FACE, 'left'); text(c, 'apart', x + lead, y, small, 600, L.colors.ink, FACE, 'left'); font(c, px, 700, FACE); c.textAlign = 'center';
  for (const d of [...s].reverse()) { const w = d === ',' ? comma : cell; c.fillText(d, x - w / 2, y); x -= w; } c.textAlign = 'left'; return all;
}

/** The strip at second t. km: the distance between them now. */
export function drawBand(c, t, L, p, km) {
  const { W, H, u, cx } = L, total = L.bandAt(t, p), after = p.said, shut = ramp(t, p.t1 - .4, p.t1); if (total < 1) return;
  const num = L.flat ? 0 : L.km ? L.num * (1 - ramp(t, p.t1 - .15, p.t1 + .55)) : L.num * (1 - ramp(t, after, after + .7)), row = total - num, top = H - row, share = L.far > 0 ? clamp(km / L.far, 0, 1) ** .7 : 0;
  const open = mix(L.flat ? Math.min(L.open, (L.km ? 470 : 150) * u) : Math.min(L.open, 40 * u), L.open, L.km || L.some ? share : 1), g = Math.max(0, open * (1 - shut)), said = L.title ? ramp(t, after, after + .7) : 1;
  const panel = L.flat ? [cx - g / 2, top, cx + g / 2, H] : [0, H - total, W, top];
  if (L.flat && (L.some || L.km)) { if (L.km || said < 1) { const lift = L.km ? 0 : row * said; rect(c, panel[0], panel[1] + lift, panel[2], H, L.colors.paper); } } else if (L.flat) rect(c, 0, top, W, H, L.colors.paper);
  if (!L.flat && num > 1) rect(c, ...panel, L.colors.paper);
  if (!L.flat && row > 1 && L.km) rect(c, 0, top, W, H, L.colors.paper);
  if (L.some || L.km) { rect(c, 0, top, cx - g / 2, H, L.fields[0]); rect(c, cx + g / 2, top, W, H, L.fields[1]); }
  // what stands in the gap: the title first, then the number rolls up in its place
  const h = L.flat ? L.row : L.num, mid = (L.flat ? top : H - total) + h / 2, alpha = c.globalAlpha; c.save(); c.beginPath(); c.rect(panel[0], panel[1], panel[2] - panel[0], panel[3] - panel[1]); c.clip();
  if (said < 1) { const y = mid - (L.km ? h * said : 0) + (L.km ? 0 : h * said); if (L.lines.length > 1) L.lines.forEach((s, i) => text(c, s, cx, y + (i ? .84 : -.16) * L.tpx, L.tpx, 700, L.colors.ink)); else text(c, L.lines[0], cx, y + L.tpx * RISE, L.tpx, 700, L.colors.ink); }
  if (L.km && said > 0 && shut < 1) { c.globalAlpha = 1 - shut; const px = L.big * (1 - .25 * shut); number(c, L, L.miles ? km * .621371 : km, mid + h * (1 - said) + px * .35, px); }
  c.restore(); c.globalAlpha = alpha;
  // the fields have met: the third colour runs out from the seam
  const flood = ramp(t, p.t1 - .02, p.t1 + .85), names = L.some && !(L.card > row && t > p.tc) ? standing(c, L, t, p, g, top, row) : [], write = k => { for (const q of names) text(c, q.s, q.x, q.y, q.px, 700, k ? L.onMix : q.who === 2 ? L.inks[0] : L.inks[q.who]); };
  if (flood < 1) write(false); if (flood > 0) { c.save(); c.beginPath(); c.rect(0, top, W, row + 1); c.clip(); c.beginPath(); c.arc(cx, top + row / 2, flood * W * .62, 0, 7); c.clip(); c.fillStyle = L.colors.mix; c.fillRect(0, top, W, row + 1); write(true); c.restore(); } // the lettering changes colour exactly where the field does
}
/** The names in the strip: each keeps to its edge of the gap, then both stand together with an ampersand between them. */
function standing(c, L, t, p, g, top, row) {
  const { cx, namePx: px } = L, shut = ramp(t, p.t1 - .4, p.t1), join = ramp(t, p.t1 + .25, p.t1 + .95), y = top + row / 2 + px * RISE, away = mix(g / 2 + L.pad, L.ampW / 2 + L.space, shut), shift = L.both ? (L.nameW[0] - L.nameW[1]) / 2 * join : 0, out = [];
  L.names.forEach((s, i) => { if (!s) return; const e = i ? 1 : -1, x = L.both ? cx + e * (away + L.nameW[i] / 2) + shift : mix(cx + e * (g / 2 + L.pad + L.nameW[i] / 2), cx, join); out.push({ s, who: i, x, y, px}); });
  if (L.both && t > p.t1 - .1) out.push({ s: '&', who: 2, x: cx + shift, y, px: px * Math.max(.01, pop(t, p.t1 - .1, .5))}); return out;
}
/** The card rises out of the strip; the names travel from one to the other. */
export function drawCard(c, t, L, p) {
  if (t <= p.tc || L.card <= 0) return; const { W, H, u, cx } = L, from = L.bandAt(t, p); if (L.card <= from + 1 && !L.extra.length) return; const e = ramp(t, p.tc, p.tc + 1.25), h = mix(from, L.card, e), top = H - h; if (L.card > from) rect(c, 0, top, W, H, L.colors.mix); else return;
  if (L.some) for (const q of standing(c, L, t, p, 0, H - L.row, L.row)) { const z = L.parts.find(x => x.who === q.who); if (z) text(c, q.s, mix(q.x, z.x, e), mix(q.y, H - L.card + z.y, e), mix(q.px, z.px, e), 700, L.onMix); }
  c.save(); c.beginPath(); c.rect(0, top, W, h); c.clip();
  L.extra.forEach((q, i) => { const k = ramp(t, p.tc + .75 + i * .16, p.tc + 1.35 + i * .16); if (k <= 0) return; c.globalAlpha = k; const y = H - L.card + q.y + (1 - k) * 26 * u; font(c, q.px, q.w, i === 0 && !L.some ? FACE : TEXT); const w = c.measureText(q.s).width, tag = q.iso ? q.px * 1.28 : 0; let x = q.x - (w + tag) / 2; if (tag) flag(c, q.iso, x, y - q.px * .7, q.px * .74); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = L.onMix; c.fillText(q.s, x + tag, y); });
  c.restore(); c.globalAlpha = 1; c.textAlign = 'left';
}
