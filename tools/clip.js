/* Records the short loop that a kind of video shows on the front page. In the browser's console, on that kind's page under `npm run dev`:
     const { clip } = await import('/tools/clip.js'); await clip(lab.film, 'trek', 10.5)
   It downloads trek.mp4 and trek.jpg: five seconds from second 10.5, for public/clips/. The end is blended into the start, so it repeats without a jump. */
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality } from 'mediabunny';
const save = (blob, name) => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
const canvas = (width, height) => { const e = Object.assign(document.createElement('canvas'), { width, height }); return [e, e.getContext('2d')]; };
export async function clip(film, name, start, seconds = 5, { width = 640, height = 360, fps = 24, bitrate = 620000, blend = .6 } = {}) {
  const [big, x] = canvas(width * 2, height * 2), [other, y] = canvas(width * 2, height * 2), [small, c] = canvas(width, height); c.imageSmoothingQuality = 'high'; film.render(start, x);
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() }), video = new CanvasSource(small, { codec: 'avc', quality: new Quality({ bitrate }), keyFrameInterval: 5 }); out.addVideoTrack(video, { frameRate: fps }); await out.start();
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    const t = i / fps, k = Math.max(0, (t - seconds + blend) / blend); film.render(start + t, x); c.globalAlpha = 1; c.drawImage(big, 0, 0, width, height); if (k > 0) { film.render(start - seconds + t, y); c.globalAlpha = k * k * (3 - 2 * k); c.drawImage(other, 0, 0, width, height); }
    if (!i) save(await new Promise(r => small.toBlob(r, 'image/jpeg', .8)), name + '.jpg'); await video.add(t, 1 / fps);
  }
  await out.finalize(); save(new Blob([out.target.buffer], { type: 'video/mp4' }), name + '.mp4');
}
