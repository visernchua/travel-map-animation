/* Photos at a stop: made small enough to keep, then dealt onto the map like prints. Nothing is uploaded anywhere. */
export const MAX_PHOTOS = 6;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const pop = x => { x = clamp(x, 0, 1) - 1; return 1 + 2.1 * x ** 3 + 1.1 * x ** 2; };

/** Where the prints go for a frame shape, and how far the map moves aside, as parts of the frame. */
export const photoFrame = a => a > 1.2 ? { cx: .67, cy: .44, w: .5, h: .62, ox: -.21, oy: 0 } : a < .8 ? { cx: .5, cy: .37, w: .8, h: .42, ox: 0, oy: .22 } : { cx: .56, cy: .36, w: .6, h: .46, ox: 0, oy: .27 };

/** Turn a picked file into a JPEG of at most 1800 px and a bitmap to draw. */
export async function preparePhoto(file) {
  const full = await createImageBitmap(file), k = Math.min(1, 1800 / Math.max(full.width, full.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(full.width * k)); c.height = Math.max(1, Math.round(full.height * k));
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(full, 0, 0, c.width, c.height); full.close();
  const blob = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(Error('The picture could not be read')), 'image/jpeg', .9));
  return { blob, bmp: await createImageBitmap(c) };
}

const TILT = [-4, 3.5, -2, 5, -5, 1.5];
/** @param list photos with a bmp  @param seg the stay this happens in  @param pin where the city is on screen */
export function drawPhotos(c, list, seg, t, pin) {
  if (!list?.length) return; const W = c.canvas.width, H = c.canvas.height, u = Math.min(W, H) / 1080, f = photoFrame(W / H), n = list.length;
  const start = seg.t0 + .3, leave = seg.t1 - .5, step = (leave - start) / n, out = smooth((t - leave) / .5); if (out >= 1) return;
  list.forEach(({ bmp }, i) => {
    const t0 = start + i * step, x = (t - t0) / Math.min(.5, step * .8); if (x <= 0) return;
    const e = pop(x), k = Math.min(f.w * W / bmp.width, f.h * H / bmp.height) * .92, w = bmp.width * k, h = bmp.height * k, b = 16 * u;
    const cx = f.cx * W + (i % 2 ? 1 : -1) * Math.min(i, 3) * 9 * u, cy = f.cy * H + (i % 3 - 1) * 7 * u, away = (1 - Math.min(1, e)) * H * .5;
    c.save(); c.globalAlpha = clamp(x * 3, 0, 1) * (1 - out * out); c.translate(cx + (pin[0] - cx) * out, cy + away + (pin[1] - cy) * out); c.rotate((TILT[i % 6] + (1 - e) * 9) * Math.PI / 180); const z = (1 - .92 * out) * (.86 + .14 * e); c.scale(z, z);
    c.fillStyle = 'rgba(0,0,0,.1)'; for (const s of [6, 14, 24]) c.fillRect(-w / 2 - b + s * u * .35, -h / 2 - b + s * u, w + 2 * b, h + 2 * b);
    c.fillStyle = '#fff'; c.fillRect(-w / 2 - b, -h / 2 - b, w + 2 * b, h + 2 * b); c.imageSmoothingQuality = 'high'; c.drawImage(bmp, -w / 2, -h / 2, w, h); c.restore();
  });
}
