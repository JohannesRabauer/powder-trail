// All sounds are made on the spot with WebAudio.
let ctx = null, out = null, noise = null, muted = false;
const LOUD = 2.4;
const SCALE = [0, 2, 4, 7, 9]; // pentatonic, so any chain sounds like a tune

export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -9; comp.ratio.value = 10; comp.attack.value = 0.002; comp.knee.value = 8;
      out = ctx.createGain();
      out.gain.value = muted ? 0 : LOUD;
      out.connect(comp).connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { ctx = null; return; }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function setMuted(m) { muted = m; if (ctx) out.gain.setTargetAtTime(m ? 0 : LOUD, ctx.currentTime, 0.02); }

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
  launch(flight, big) { // the longer you ride, the higher it whistles
    const f = 420 * 2 ** (Math.min(flight, 14) / 9);
    hiss('bandpass', f, f * 3.4, big ? 0.6 : 0.3, big ? 1.5 : 0.95, 0, 1.4);
    if (flight > 1) tone('triangle', f, f * 1.5, 0.18, 0.16);
  },
  boom() { tone('sine', 88, 26, 0.75, 0.75); hiss('lowpass', 2200, 90, 0.7, 0.45); },
  // A festival drum keeps the beat of the bombs and gets busier while you fly.
  drum(step, flight, act) {
    const beat = step % 8, fly = flight > 1;
    if (beat === 0 || beat === 4) tone('sine', 105, 52, 0.2, 0.4);
    else if (beat === 3 && act > 1 || beat === 6) tone('sine', 150, 90, 0.1, 0.24);
    if (fly || (act > 2 && beat % 2)) hiss('highpass', 5200, 4200, 0.035, fly ? 0.08 : 0.045);
    if (fly && beat % 2 === 0) tone('triangle', note(3 + ((step / 2) * 2) % 7 + Math.min(5, flight >> 1)), note(3 + ((step / 2) * 2) % 7 + Math.min(5, flight >> 1)), 0.16, 0.08);
  },
  eat: () => tone('square', 190, 70, 0.12, 0.2),
  dragon() { tone('sawtooth', 90, 190, 0.5, 0.09); tone('sawtooth', 134, 280, 0.5, 0.07, 0.08); },
  burst() { hiss('bandpass', 900, 5200, 0.5, 0.3, 0, 1.2); [7, 9, 10, 12, 14].forEach((k, i) => tone('triangle', note(k), note(k), 0.3, 0.12, i * 0.05)); },
  ready: () => { tone('triangle', note(8), note(8), 0.12, 0.13); tone('triangle', note(10), note(10), 0.2, 0.13, 0.08); },
  act() { [0, 0, 0, 0].forEach((_, i) => tone('sine', 120 + i * 14, 55, 0.22, 0.32, i * 0.1)); [2, 4, 5, 7, 9].forEach((k, i) => tone('triangle', note(k + 3), note(k + 3), 0.45, 0.14, 0.4 + i * 0.09)); },
  goal() { [7, 9, 12].forEach((k, i) => tone('triangle', note(k), note(k), 0.4, 0.14, 0.15 + i * 0.1)); },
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
