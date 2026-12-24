// All sounds are made on the spot with WebAudio.
let ctx = null, out = null, noise = null, muted = false;
const SCALE = [0, 2, 4, 7, 9]; // pentatonic, so any chain sounds like a tune

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      out = ctx.createGain();
      out.gain.value = muted ? 0 : 0.5;
      out.connect(comp).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { ctx = null; return; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function setMuted(m) { muted = m; if (ctx) out.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.02); }

function tone(type, f0, f1, dur, vol, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + dur + 0.02);
}

function hiss(type, f0, f1, dur, vol, delay = 0, q = 1) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

const note = (n) => 220 * 2 ** ((SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12);

export const sfx = {
  drop: (i) => tone('sine', i ? 620 : 820, i ? 400 : 520, 0.05, 0.16),
  light: () => hiss('highpass', 3000, 6500, 0.16, 0.16),
  blast(n) {
    tone('sine', 130, 38, 0.32, 0.55);
    hiss('lowpass', 1600, 180, 0.28, 0.32);
    tone('triangle', note(Math.min(n - 1, 17)), note(Math.min(n - 1, 17)), 0.4, 0.22);
  },
  launch: () => hiss('bandpass', 500, 1700, 0.25, 0.14, 0, 2),
  land: () => tone('sine', 170, 80, 0.08, 0.25),
  bounce: () => tone('triangle', 300, 460, 0.12, 0.14),
  lantern() { tone('sine', 1175, 1175, 0.7, 0.2); tone('sine', 1760, 1760, 0.5, 0.12, 0.07); },
  die() { tone('triangle', 520, 70, 0.6, 0.35); hiss('lowpass', 900, 120, 0.3, 0.2, 0.45); },
  bank(size) {
    const n = Math.min(26, 4 + size);
    for (let i = 0; i < n; i++) hiss('bandpass', 1300 + Math.random() * 1500, 1200, 0.05, 0.07, 0.1 + Math.random() * 0.9, 1.5);
    [0, 2, 4].forEach((k, i) => tone('triangle', note(5 + k), note(5 + k), 0.35, 0.13, i * 0.07));
  },
  over() { [4, 2, 1, 0].forEach((k, i) => tone('triangle', note(k), note(k), 0.5, 0.2, i * 0.17)); },
  win() { [0, 2, 4, 5, 7].forEach((k, i) => tone('triangle', note(k + 2), note(k + 2), 0.4, 0.2, i * 0.1)); },
};
