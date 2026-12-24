// Cut-paper figures: the blooms of an explosion, the runners and the audience.
const TAU = Math.PI * 2;
export const PAPER = {
  ink: '#2b1b33', cream: '#fff6e0', berry: '#c8324f', orange: '#ee6c33', gold: '#f5c13d', rose: '#f4a3b0', mint: '#9fcfae', teal: '#2f8f8a', sky: '#8cc4e0', plum: '#8a4f9e', blue: '#1f6f96',
};
const P = PAPER;
// Outer, middle and inner petals. A chain walks through these, so a trail goes up as a ribbon of colours.
const SUITS = [
  [P.berry, P.rose, P.cream], [P.orange, P.gold, P.cream], [P.gold, P.cream, P.orange], [P.mint, P.cream, P.teal],
  [P.teal, P.mint, P.gold], [P.sky, P.cream, P.berry], [P.plum, P.rose, P.gold], [P.rose, P.cream, P.plum],
];
const KINDS = ['petal', 'strip', 'curl', 'drop'];
// The finale: every shape has a flower of its own.
const FIGURE = {
  spark: ['strip', SUITS[2]], line: ['strip', SUITS[1]], arc: ['petal', SUITS[7]], wave: ['curl', SUITS[3]],
  ring: ['drop', SUITS[1]], spiral: ['curl', SUITS[0]], eight: ['petal', SUITS[6]],
};
const out = (k) => 1 - (1 - k) ** 3;
const over = (k) => { const u = k - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; }; // a little too far, then back
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// One wreath of n petals between two radii, as a single path.
function wreath(c, x, y, n, r0, r1, w, turn, kind) {
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + turn, co = Math.cos(a), si = Math.sin(a), len = r1 - r0;
    const at = (d, side) => [x + co * d - si * side, y + si * d + co * side];
    if (kind === 'strip') {
      c.moveTo(...at(r0, -w * 0.25)); c.lineTo(...at(r1 * 0.96, -w * 0.62)); c.lineTo(...at(r1 - len * 0.12, 0)); c.lineTo(...at(r1, w * 0.62)); c.lineTo(...at(r0, w * 0.25)); c.closePath();
    } else if (kind === 'curl') {
      const tip = at(r1, w * 1.5);
      c.moveTo(...at(r0, 0)); c.quadraticCurveTo(...at(r0 + len * 0.55, -w * 1.5), ...tip); c.quadraticCurveTo(...at(r0 + len * 0.62, w * 0.75), ...at(r0, 0)); c.closePath();
    } else if (kind === 'drop') {
      const r = w * 0.85, m = at(r1 - r, 0);
      c.moveTo(...at(r0, 0)); c.lineTo(...at(r1 - r * 1.6, -r * 0.6)); c.arc(m[0], m[1], r, a - 2.2, a + 2.2); c.closePath();
    } else {
      c.moveTo(...at(r0, 0)); c.bezierCurveTo(...at(r0 + len * 0.35, -w * 1.15), ...at(r1 - len * 0.08, -w * 1.05), ...at(r1, 0)); c.bezierCurveTo(...at(r1 - len * 0.08, w * 1.05), ...at(r0 + len * 0.35, w * 1.15), ...at(r0, 0)); c.closePath();
    }
  }
}

// A paper flower that bursts open, stands for a blink and then thins out from the middle, so the hole below shows early.
// life runs from 0 to 1. Nothing fades: the paper itself gets thinner.
export function bloom(c, x, y, R, life, { suit = 0, kind, inks, turn = 0, n = 12, shade = [4, 6], calm = false, scraps = 12 } = {}) {
  if (life <= 0 || life >= 1) return;
  inks ??= SUITS[suit % SUITS.length]; kind ??= KINDS[(suit * 5 + (suit >> 2)) % KINDS.length];
  const open = calm ? 1 : 0.25 + 0.75 * over(clamp01(life / 0.26)), gone = clamp01((life - 0.34) / 0.66) ** 1.2;
  const thin = Math.sqrt(1 - gone), line = Math.max(0.8, Math.min(3.5, R * 0.045) * thin);
  c.lineJoin = 'round'; c.lineCap = 'round'; c.lineWidth = line; c.strokeStyle = P.ink;
  if (R > 60 && thin > 0.45) { wreath(c, x + shade[0] * 1.4, y + shade[1] * 1.4, n, R * gone * 0.86, R * open, R * 0.19 * thin, turn, kind); c.globalAlpha = 0.3; c.fillStyle = P.ink; c.fill(); c.globalAlpha = 1; }
  for (let l = 0; l < 3; l++) {
    const late = clamp01(gone * 1.25 + l * 0.12 * gone), r1 = R * [1, 0.72, 0.44][l] * open * (1 + gone * (calm ? 0 : 0.12)), r0 = r1 * (0.1 + 0.88 * late);
    if (late >= 1) continue;
    wreath(c, x, y, n, r0, r1, r1 * (l ? 0.21 : 0.19) * (12 / n) * thin, turn + (l % 2 ? Math.PI / n : 0) + l * 0.1 * gone, l === 1 && kind !== 'petal' ? 'petal' : kind);
    c.fillStyle = inks[l]; c.fill(); c.stroke();
  }
  if (gone < 0.35) { // the bright heart
    const r = R * 0.17 * (1 - gone / 0.35);
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = inks[0]; c.fill(); c.stroke();
    c.beginPath(); c.arc(x, y, r * 0.45, 0, TAU); c.fillStyle = P.cream; c.fill();
  }
  if (!calm && life > 0.1) for (let i = 0; i < scraps; i++) { // paper scraps
    const a = i * 2.4 + turn, d = R * (0.55 + (0.42 + (i % 4) * 0.1) * out(clamp01((life - 0.1) / 0.8))), s = (R > 100 ? 8 : 5) * (1 - life) ** 0.6 * (1 + (i % 3) * 0.25);
    c.save(); c.translate(x + Math.cos(a) * d, y + Math.sin(a) * d); c.rotate(a * 3 + life * 9); c.fillStyle = inks[i % 3];
    c.beginPath(); if (i % 3) { c.moveTo(-s, -s * 0.6); c.lineTo(s, -s * 0.4); c.lineTo(0, s); c.closePath(); } else c.rect(-s, -s * 0.55, s * 2, s * 1.1);
    c.fill(); c.lineWidth = 2; c.stroke(); c.restore();
  }
}
export const figureBloom = (c, x, y, R, life, figure, opt = {}) => bloom(c, x, y, R, life, { kind: FIGURE[figure][0], inks: FIGURE[figure][1], n: figure === 'ring' ? 14 : 12, ...opt });

// The flash of the first moment: a jagged star.
export function flash(c, x, y, r, turn) {
  c.beginPath();
  for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + turn, d = i % 2 ? r * 0.62 : r * (0.92 + (i * 7 % 5) * 0.05); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); }
  c.closePath(); c.fillStyle = P.cream; c.fill(); c.strokeStyle = P.ink; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke();
}

const COATS = [[P.berry, '#8f1f38'], [P.blue, '#134c69']];
const SKIN = '#f6cf9f', HAIR = '#3a2340';

// A runner, upright on the screen, feet at 0/0. pose: {step, look: [x, y], mood, fly, cheer, lean}
export function runner(c, i, { step = 0, look = [1, 0], mood = 'calm', fly = false, cheer = 0, soot = false, wind = 0 }) {
  const [lx, ly] = look, away = ly < -0.55, [coat, dark] = soot ? ['#5b4a5e', '#43344a'] : COATS[i], skin = soot ? '#a98a7c' : SKIN;
  const swing = fly ? 0 : Math.sin(step), bounce = fly ? 0 : Math.abs(Math.cos(step)) * 3;
  const line = (pts, w, ink) => { c.beginPath(); pts.forEach((p, k) => c[k ? 'lineTo' : 'moveTo'](...p)); c.lineWidth = w; c.strokeStyle = ink; c.stroke(); };
  const legs = fly ? [[[-6, -14], [-15, -4], [-19, 3]], [[6, -14], [13, -6], [20, -2]]] : [[[-7, -14], [-7 + swing * 7 * lx, -7], [-7 + swing * 12 * lx, -1 - Math.max(0, swing) * 7]], [[7, -14], [7 - swing * 7 * lx, -7], [7 - swing * 12 * lx, -1 - Math.max(0, -swing) * 7]]];
  const up = cheer > 0 ? 1 : 0, wave = Math.sin(step * 0.9) * 4 * up;
  const arms = up ? [[[-13, -32], [-24, -46], [-22, -62 + wave]], [[13, -32], [24, -46], [22, -62 - wave]]]
    : fly ? [[[-13, -32], [-25, -38], [-35, -47]], [[13, -32], [25, -38], [35, -47]]] : [[[-13, -31], [-20, -24], [-17 - swing * 8 * lx, -17]], [[13, -31], [20, -24], [17 - swing * 8 * lx, -17]]];
  const body = () => { c.beginPath(); c.moveTo(-12, -37); c.lineTo(12, -37); c.lineTo(18, -11); c.quadraticCurveTo(0, -6, -18, -11); c.closePath(); };
  const head = () => { c.beginPath(); c.arc(0, -52, 20, 0, TAU); };
  const bun = () => { c.beginPath(); c.arc(-lx * 5, -75, 9, 0, TAU); };
  const back = -Math.sign(lx || 1), flap = Math.sin(step * 1.3) * 3;
  const tails = () => { c.beginPath(); c.moveTo(back * 17, -57); c.quadraticCurveTo(back * 28, -63 + flap, back * 37, -56 - flap + wind); c.lineTo(back * 34, -49 - flap + wind); c.quadraticCurveTo(back * 27, -54 + flap, back * 17, -51); c.closePath(); };
  c.save(); c.translate(0, -bounce); c.lineJoin = c.lineCap = 'round';
  // a cream paper edge all around lifts the figure off every ground
  c.strokeStyle = P.cream; c.fillStyle = P.cream;
  for (const l of [...legs, ...arms]) line(l, 21, P.cream);
  for (const f of [body, head, tails, ...(i ? [bun] : [])]) { f(); c.lineWidth = 15; c.stroke(); }
  for (const l of legs) { line(l, 13, P.ink); line(l, 6.5, dark); }
  if (!away) { tails(); c.fillStyle = P.cream; c.fill(); c.lineWidth = 3; c.strokeStyle = P.ink; c.stroke(); }
  body(); c.fillStyle = coat; c.fill(); c.lineWidth = 3.5; c.strokeStyle = P.ink; c.stroke();
  c.save(); body(); c.clip(); c.fillStyle = P.cream; c.fillRect(-20, -21, 40, 6); if (!away) { c.beginPath(); c.moveTo(-6 + lx * 3, -38); c.lineTo(6 + lx * 3, -38); c.lineTo(lx * 4, -24); c.fill(); } c.restore();
  body(); c.stroke();
  for (const a of arms) { line(a, 13, P.ink); line(a, 6.5, coat); c.beginPath(); c.arc(...a[2], 5, 0, TAU); c.fillStyle = skin; c.fill(); c.lineWidth = 3; c.strokeStyle = P.ink; c.stroke(); }
  if (i) { bun(); c.fillStyle = HAIR; c.fill(); c.lineWidth = 3.5; c.stroke(); }
  head(); c.fillStyle = away ? HAIR : skin; c.fill();
  c.save(); head(); c.clip();
  if (!away) { c.fillStyle = HAIR; c.beginPath(); c.ellipse(-lx * 7, -66 + ly * 3, 27, 13, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(-lx * 22, -52, 8, 18, 0, 0, TAU); c.fill(); }
  c.fillStyle = P.cream; c.fillRect(-22, -60, 44, 7); c.strokeStyle = P.ink; c.lineWidth = 2; c.strokeRect(-24, -60, 48, 7);
  c.restore();
  if (!away) {
    if (!i) { c.beginPath(); c.arc(lx * 8, -56.5, 3.4, 0, TAU); c.fillStyle = P.berry; c.fill(); }
    else { c.beginPath(); c.moveTo(lx * 8, -61); c.lineTo(lx * 8 + 4.5, -56.5); c.lineTo(lx * 8, -52); c.lineTo(lx * 8 - 4.5, -56.5); c.fillStyle = P.blue; c.fill(); }
    const ex = lx * 8, ey = -47 + ly * 2, dizzy = mood === 'dizzy';
    c.strokeStyle = c.fillStyle = P.ink; c.lineWidth = 2.6;
    for (const k of [-1, 1]) {
      const X = ex + k * 6.5;
      c.beginPath();
      if (dizzy) { c.moveTo(X - 3, ey - 3); c.lineTo(X + 3, ey + 3); c.moveTo(X + 3, ey - 3); c.lineTo(X - 3, ey + 3); c.stroke(); } else if (mood === 'joy') { c.arc(X, ey + 1, 3.4, Math.PI, 0); c.stroke(); } else { c.arc(X, ey, mood === 'fear' ? 3.9 : 2.7, 0, TAU); c.fill(); if (mood === 'fear') { c.fillStyle = P.cream; c.beginPath(); c.arc(X + 1, ey - 1, 1.4, 0, TAU); c.fill(); c.fillStyle = P.ink; } }
    }
    c.beginPath();
    if (mood === 'joy') { c.moveTo(ex - 5, ey + 6); c.quadraticCurveTo(ex, ey + 16, ex + 5, ey + 6); c.closePath(); c.fillStyle = P.berry; c.fill(); c.lineWidth = 2; c.stroke(); } else if (mood === 'fear' || dizzy) { c.ellipse(ex, ey + 9, 3, 3.6, 0, 0, TAU); c.fill(); } else { c.moveTo(ex - 3.5, ey + 7); c.quadraticCurveTo(ex, ey + 10, ex + 3.5, ey + 7); c.stroke(); }
  }
  head(); c.lineWidth = 3.5; c.strokeStyle = P.ink; c.stroke();
  if (away) { tails(); c.fillStyle = P.cream; c.fill(); c.lineWidth = 3; c.stroke(); }
  c.restore();
}

const FANS = [['#744c66', '#bd9180'], ['#35666f', '#a07560'], ['#8c6338', '#bd9180'], ['#584b7c', '#7c5749'], ['#4e7359', '#b3876d']];
// Someone in the audience. dx, dy: where the runner is. hop 0..1
export function fan(c, x, y, s, k, dx, dy, hop, happy) {
  const [coat, skin] = FANS[k % FANS.length];
  c.save(); c.translate(x, y - hop * 9 * s); c.scale(s, s); c.lineWidth = 2.6; c.strokeStyle = P.ink; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-15, 22); c.quadraticCurveTo(-15, 7, 0, 7); c.quadraticCurveTo(15, 7, 15, 22); c.closePath(); c.fillStyle = coat; c.fill(); c.stroke();
  if (hop > 0.05) for (const m of [-1, 1]) { c.beginPath(); c.moveTo(m * 12, 12); c.lineTo(m * 17, -3); c.lineWidth = 7; c.stroke(); c.lineWidth = 3; c.strokeStyle = coat; c.stroke(); c.strokeStyle = P.ink; c.lineWidth = 2.6; }
  c.beginPath(); c.arc(0, 0, 10.5, 0, TAU); c.fillStyle = skin; c.fill(); c.stroke();
  c.beginPath(); c.arc(0, -1.5, 10.5, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fillStyle = k % 3 ? HAIR : '#6f5a6a'; c.fill();
  c.fillStyle = P.ink; for (const m of [-1, 1]) { c.beginPath(); c.arc(m * 3.8 + dx * 2.4, 2 + dy * 2, 1.7, 0, TAU); c.fill(); }
  if (happy) { c.beginPath(); c.arc(dx * 2, 5, 2.6, 0, Math.PI); c.fill(); }
  c.restore();
}
