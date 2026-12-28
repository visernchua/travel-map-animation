/* Every frame is drawn and encoded in turn, so a slow computer still gives a smooth video. */
import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, canEncodeAudio, getFirstEncodableVideoCodec } from 'mediabunny';
export const canExport = 'VideoEncoder' in globalThis && 'VideoFrame' in globalThis;
const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

async function aac() { // browsers without their own AAC encoder load one, so the sound plays everywhere
  const opts = { numberOfChannels: 2, sampleRate: 48000, quality: new Quality({ bitrate: 192000 }) };
  if (!await canEncodeAudio('aac', opts)) { const { registerAacEncoder } = await import('@mediabunny/aac-encoder'); registerAacEncoder(); } return { codec: 'aac', quality: opts.quality };
}
/** @returns {Promise<{blob: Blob, cover: Blob}>} */
export async function exportVideo({ render, width, height, fps, seconds, sound, title, signal, onProgress }) {
  const quality = new Quality({ bitrate: Math.round(Math.min(width * height * fps * .2, 6e7, 3.2e9 / seconds)) }), codec = await getFirstEncodableVideoCodec(['avc', 'vp9', 'av1'], { width, height, quality });
  if (!codec) throw Error(`This browser can't encode ${width} × ${height}. Try a smaller size.`);
  const can = Object.assign(document.createElement('canvas'), { width, height }), ctx = can.getContext('2d'), out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const video = new CanvasSource(can, { codec, quality, keyFrameInterval: 2 }), audio = sound ? new AudioBufferSource(await aac()) : null, n = Math.round(seconds * fps), t0 = performance.now();
  out.addVideoTrack(video, { frameRate: fps }); if (audio) out.addAudioTrack(audio); if (title) out.setMetadataTags({ title }); await out.start();
  let heard = 0; const speak = async upTo => { while (sound && heard < Math.min(sound.length, upTo)) { const len = Math.min(sound.sampleRate, sound.length - heard), b = new AudioBuffer({ length: len, numberOfChannels: 2, sampleRate: sound.sampleRate }); for (let c = 0; c < 2; c++) b.copyToChannel(sound.getChannelData(c).subarray(heard, heard + len), c); heard += len; await audio.add(b); } };
  try {
    for (let i = 0; i < n; i++) {
      signal?.throwIfAborted(); render(i / (n - 1) * seconds, ctx); await video.add(i / fps, 1 / fps); await speak((i + 1) / fps * 48000);
      if (i % 3 === 0) { onProgress?.(i + 1, n, (performance.now() - t0) / (i + 1) * (n - i - 1) / 1000); await breathe(); }
    }
    await speak(Infinity); await out.finalize();
  } catch (e) { if (out.state !== 'finalized') await out.cancel().catch(() => { }); throw e; }
  render(seconds * .5, ctx); const cover = await new Promise(r => can.toBlob(r, 'image/jpeg', .85));
  return { blob: new Blob([out.target.buffer], { type: 'video/mp4' }), cover, codec };
}
