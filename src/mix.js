/* One sound graph for both the live preview and the exported file, so they sound the same. */
import { RATE } from './sound.js';
/** Start travel sound and music at second `from` of a film of T seconds. Returns the two volume knobs and stop(). */
export function connect(ac, { travel, music, start = 0, T, from = 0, travelVol, musicVol }) {
  const limit = new DynamicsCompressorNode(ac, { threshold: -5, knee: 4, ratio: 14, attack: .003, release: .18 }), now = ac.currentTime, nodes = [], knob = v => new GainNode(ac, { gain: v });
  limit.connect(ac.destination); const kt = knob(travelVol), km = knob(musicVol); kt.connect(limit); km.connect(limit);
  if (travel && from < travel.duration) { const s = new AudioBufferSourceNode(ac, { buffer: travel }); s.connect(kt); s.start(now, from); nodes.push(s); }
  if (music) { // looped when it is shorter than the film; fades in quickly and out over the closing shot
    const s = new AudioBufferSourceNode(ac, { buffer: music, loop: true, loopStart: 0, loopEnd: music.duration }), f = new GainNode(ac), rise = .5, fall = Math.min(2.2, T * .2), at = t => Math.max(0, Math.min(1, t / rise, (T - t) / fall));
    s.connect(f).connect(km); f.gain.setValueAtTime(at(from), now); for (const t of [rise, T - fall, T]) if (t > from) f.gain.linearRampToValueAtTime(at(t), now + t - from);
    s.start(now, (start + from) % music.duration); s.stop(now + T - from + .05); nodes.push(s);
  }
  return { travel: kt.gain, music: km.gain, stop() { for (const n of nodes) { try { n.stop(); } catch { } n.disconnect(); } limit.disconnect(); } };
}
export async function renderMix(o) { const ac = new OfflineAudioContext(2, Math.round(o.T * RATE), RATE); connect(ac, o); return ac.startRendering(); }
