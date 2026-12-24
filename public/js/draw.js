// Draws the roof as a cut-paper picture: flat colours, ink outlines, light from the top left.
import { C, rng } from './rules.js';
import { PAPER, bloom, figureBloom, flash, runner, fan } from './paper.js';

export const INK = {
  night: '#14213b', town: '#1b2c4c', townLine: '#263c61', roof: '#35557c', tile: '#2b4668', tileHi: '#41648d', patch: '#476a90',
  key: '#2b1b33', paper: '#fff6e0', red: '#d9432f', ochre: '#f5c13d', pine: '#8fbf9d', rose: '#efb3a6', lamp: '#f0b545', lampDark: '#c9822b',
};
const TAU = Math.PI * 2;
const DISPLAY = 'Rockwell, "Rockwell Nova", "Roboto Slab", "Noto Serif", Cambria, Georgia, serif';

// Pictures for the programme cards, on a 48 x 48 tile.
const tile = (ground, body) => `<rect x="1.5" y="1.5" width="45" height="45" rx="9" fill="${ground}" stroke="#2b1b33" stroke-width="3"/><g stroke="#2b1b33" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${body}</g>`;
export const TWIST_ART = {
  wind: tile('#8cc4e0', '<path d="M7 18h21a5 5 0 1 0-5-5M7 26h29a5 5 0 1 1-5 5M7 34h14a4 4 0 1 1-4 4" fill="none" stroke-width="3.5"/>'),
  lanterns: tile('#35557c', '<path d="M4 9q20 8 40 0" fill="none" stroke="#fff6e0"/><ellipse cx="15" cy="23" rx="7" ry="9" fill="#d9432f"/><ellipse cx="34" cy="27" rx="8" ry="10" fill="#f5c13d"/><path d="M8.500 23h13M26.500 27h15" />'),
  hunt: tile('#9fcfae', '<circle cx="11" cy="35" r="5" fill="#fff6e0"/><circle cx="17" cy="30" r="6.500" fill="#2f8f8a"/><circle cx="27" cy="22" r="11" fill="#d9432f"/><path d="M37 20l6 1-6 5z" fill="#fff6e0"/><circle cx="25" cy="18" r="2.500" fill="#fff6e0"/><circle cx="32" cy="17" r="2.500" fill="#fff6e0"/>'),
  shells: tile('#f4a3b0', '<circle cx="16" cy="18" r="9" fill="#f5c13d"/><circle cx="33" cy="18" r="9" fill="#f5c13d"/><circle cx="24" cy="32" r="9" fill="#f5c13d"/><path d="M16 16v4M33 16v4M24 30v4" stroke="#d9432f" stroke-width="5"/>'),
  shafts: tile('#35557c', '<circle cx="16" cy="17" r="9" fill="#2b1b33" stroke="#fff6e0"/><circle cx="33" cy="31" r="10" fill="#2b1b33" stroke="#fff6e0"/>'),
  rush: tile('#f5c13d', '<path d="M6 37C16 40 14 26 23 27" fill="none" stroke-width="3.500"/><path d="M31 10l3 7 7-3-3 7 6 4-7 2 1 7-6-4-5 5v-7l-7-1 6-5-4-6 7 1z" fill="#ee6c33"/>'),
};

// The best chain of a run as a small print for the result card.
export function drawPrint(canvas, trail, figure) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth || 280, h = canvas.clientHeight || 150;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.fillStyle = INK.night; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = INK.town;
  const r = rng(trail.length + 3);
  for (let x = -10; x < w;) { const bw = 22 + r() * 34, bh = 10 + r() * 20; ctx.fillRect(x, h - bh, bw, bh); x += bw + 2; }
  if (!trail.length) return;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const p of trail) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const pad = 26, s = Math.min((w - pad * 2) / Math.max(200, x1 - x0), (h - pad * 2) / Math.max(200, y1 - y0));
  const at = (p) => [w / 2 + (p.x - (x0 + x1) / 2) * s, h / 2 + (p.y - (y0 + y1) / 2) * s];
  trail.forEach((p, i) => figureBloom(ctx, ...at(p), Math.max(15, Math.min(30, 140 * s)), 0.32, figure, { turn: i, calm: true }));
}

export class View {
  constructor(canvas, reduced) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.reduced = reduced;
    this.floor = document.createElement('canvas');
    this.reset();
  }

  reset() {
    this.fx = []; this.shows = []; this.labels = []; this.shake = 0; this.time = 0;
    this.trail = []; this.ready = ''; this.tail = []; this.hop = 0; this.cheer = 0; this.nextBack = 0; this.zoom = 1; this.anchor = null;
    if (this.s) this.paintFloor();
  }

  // area = free rectangle in CSS pixels that the HUD leaves to the roof
  layout(w, h, area) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = w; this.h = h; this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.tall = area.h > area.w;
    const [rw, rh] = this.tall ? [C.H, C.W] : [C.W, C.H];
    this.s = Math.min(area.w / rw, area.h / rh);
    this.ox = area.x + (area.w - rw * this.s) / 2;
    this.oy = area.y + (area.h - rh * this.s) / 2;
    this.base = { s: this.s, ox: this.ox, oy: this.oy, rw: rw * this.s, rh: rh * this.s };
    this.zoom = 1;
    this.up = this.tall ? [1, 0] : [0, -1]; // screen "up" in roof coordinates
    this.paintFloor();
    this.paintTown();
    this.seatCrowd();
  }

  // While you ride, the picture leans in towards you.
  camera(g, dt) {
    const p = g.players[0], b = this.base, riding = g.mode === 'solo' && p.alive && p.air && p.flight > 1 && !this.reduced;
    const goal = riding ? 1.06 + Math.min(0.2, p.flight * 0.022) : 1;
    this.zoom += (goal - this.zoom) * (1 - Math.exp(-dt * (riding ? 3.5 : 5)));
    if (Math.abs(this.zoom - 1) < 0.001) this.zoom = 1;
    Object.assign(this, { s: b.s, ox: b.ox, oy: b.oy });
    const at = this.toScreen(p.x, p.y);
    this.anchor = this.anchor && this.zoom > 1 ? this.anchor.map((v, i) => v + (at[i] - v) * (1 - Math.exp(-dt * 6))) : at;
    const [ax, ay] = this.anchor, k = this.zoom;
    this.s = b.s * k; this.ox = ax - (ax - b.ox) * k; this.oy = ay - (ay - b.oy) * k;
    if (k === 1) return;
    // never lose the runner over the edge of the picture
    const [x, y] = this.toScreen(p.x, p.y), high = y - this.rise(p) * this.s - 50 * this.s, m = 52 * this.s;
    this.oy += Math.max(0, b.oy + m - high) - Math.max(0, y - (b.oy + b.rh - m));
    this.ox += Math.max(0, b.ox + m - x) - Math.max(0, x - (b.ox + b.rw - m));
  }

  // The audience stands wherever there is room beside the roof.
  seatCrowd() {
    const b = this.base, r = rng(7), list = [], gap = 34;
    const row = (x, y, dx, dy, n) => { for (let i = 0; i < n; i++) list.push({ x: x + dx * i + (r() - 0.5) * 8, y: y + dy * i + (r() - 0.5) * 6, k: list.length + Math.floor(r() * 5), stay: r(), beat: r() * TAU }); };
    const below = this.h - (b.oy + b.rh), beside = b.ox, right = this.w - (b.ox + b.rw), side = this.w > this.h && this.h <= 500;
    for (let n = 0; n < 3 && below > 42 + n * 30; n++) row(18 + (n % 2) * 17, b.oy + b.rh + 26 + n * 30, gap, 0, Math.floor((this.w - 20) / gap));
    if (!side) for (const [room, at] of [[beside, (n) => b.ox - 24 - n * 32], [right, (n) => b.ox + b.rw + 24 + n * 32]]) for (let n = 0; n < 3 && room > 40 + n * 32; n++) row(at(n), b.oy + 24 + (n % 2) * 18, 0, 38, Math.floor((b.rh - 20) / 38));
    this.crowd = list.sort((m, n) => m.y - n.y);
    const c = (this.back ||= document.createElement('canvas'));
    c.width = this.canvas.width; c.height = this.canvas.height; this.nextBack = 0;
  }

  // It thins out with the applause, follows the runner with its eyes and jumps with every blast.
  // Redrawn about 14 times a second together with the town: paper puppets need no more.
  backdrop(g, now, dt) {
    this.hop = Math.max(0, this.hop - dt * 1.6);
    if (now < this.nextBack) return;
    this.nextBack = now + 0.07;
    const ctx = this.back.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(this.town, 0, 0);
    const bored = g.over?.reason === 'bored'; if (bored) this.hop = 0;
    const share = bored ? 0.12 : g.mode === 'solo' ? 0.25 + g.applause / 95 : 1, p = g.players[0], [px, py] = this.toScreen(p.x, p.y);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (const f of this.crowd) {
      if (f.stay > share) continue;
      const d = Math.hypot(px - f.x, py - f.y) || 1, hop = this.reduced ? 0 : Math.abs(Math.sin(now * 9 + f.beat)) * Math.min(1, this.hop);
      fan(ctx, f.x, f.y, 1, f.k, (px - f.x) / d, (py - f.y) / d, hop, this.hop > 0);
    }
  }

  // A screen direction in roof units, for flat shadows and upright figures.
  off(dx, dy) { return this.tall ? [-dy, dx] : [dx, dy]; }

  matrix(ctx, k = 1, ox = this.ox, oy = this.oy) {
    const s = this.s * k;
    if (this.tall) ctx.setTransform(0, -s, s, 0, ox * k, (oy + C.W * this.s) * k);
    else ctx.setTransform(s, 0, 0, s, ox * k, oy * k);
  }

  toScreen(x, y) { return this.tall ? [this.ox + y * this.s, this.oy + (C.W - x) * this.s] : [this.ox + x * this.s, this.oy + y * this.s]; }
  toRoof(sx, sy) { return this.tall ? { x: C.W - (sy - this.oy) / this.s, y: (sx - this.ox) / this.s } : { x: (sx - this.ox) / this.s, y: (sy - this.oy) / this.s }; }
  // Turns a direction on the screen into one on the roof.
  heading(dx, dy) { return this.tall ? Math.atan2(dx, -dy) : Math.atan2(dy, dx); }

  paintFloor() {
    const k = this.base.s * this.dpr, f = this.floor;
    f.width = Math.ceil(C.W * k); f.height = Math.ceil(C.H * k);
    const c = f.getContext('2d'), r = rng(9);
    c.scale(k, k);
    c.fillStyle = INK.roof; c.fillRect(0, 0, C.W, C.H);
    // rows of rounded roof tiles
    const tw = 64, th = 40;
    c.lineWidth = 2.5;
    for (let row = 0; row * th < C.H + th; row++) for (let col = -1; col * tw < C.W; col++) {
      const x = col * tw + (row % 2 ? tw / 2 : 0), y = row * th;
      if (r() < 0.13) { c.fillStyle = r() < 0.5 ? INK.tileHi : INK.tile; c.globalAlpha = 0.35; c.beginPath(); c.ellipse(x + tw / 2, y - th * 0.2, tw / 2, th * 0.95, 0, 0, Math.PI); c.fill(); c.globalAlpha = 1; }
      c.strokeStyle = INK.tile;
      c.beginPath(); c.ellipse(x + tw / 2, y - th * 0.2, tw / 2, th * 0.95, 0, 0, Math.PI); c.stroke();
    }
    // wood grain of the printing block
    c.strokeStyle = INK.paper; c.lineWidth = 1; c.globalAlpha = 0.045;
    for (let i = 0; i < 46; i++) { const y = r() * C.H, d = (r() - 0.5) * 40; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(C.W * 0.3, y + d, C.W * 0.7, y - d, C.W, y + d * 0.4); c.stroke(); }
    c.globalAlpha = 1;
  }

  // The part of the town you see beside the roof.
  paintTown() {
    const t = (this.town ||= document.createElement('canvas'));
    t.width = this.canvas.width; t.height = this.canvas.height;
    const c = t.getContext('2d'), r = rng(4);
    c.scale(this.dpr, this.dpr);
    c.fillStyle = INK.night; c.fillRect(0, 0, this.w, this.h);
    const g = 74;
    for (let y = -20; y < this.h; y += g) for (let x = -20 - r() * 30; x < this.w; x += g + 34) {
      const w = 62 + r() * 34, h = 46 + r() * 16;
      c.fillStyle = INK.town; c.fillRect(x, y, w, h);
      c.strokeStyle = INK.townLine; c.lineWidth = 1;
      c.beginPath(); c.moveTo(x, y + h / 2); c.lineTo(x + w, y + h / 2); 
      for (let i = 8; i < w; i += 9) { c.moveTo(x + i, y + 3); c.lineTo(x + i, y + h - 3); }
      c.stroke();
      if (r() < 0.3 && y + h > 66 && x + w > 112 && x < this.w - 170) { c.fillStyle = INK.lampDark; c.beginPath(); c.arc(x + w + 6, y + h + 6, 2.2, 0, TAU); c.fill(); }
    }
  }

  onEvent(e) {
    const t = this.time;
    if (e.type === 'blast') { this.fx.push({ k: 'blast', x: e.x, y: e.y, t, d: e.big ? 1.25 : 0.8, n: e.n, big: e.big }); this.hop = Math.min(1.4, this.hop + 0.35); if (e.pay > 10) this.label(e.x, e.y, `+${e.pay}`, INK.paper, 15); this.shake = Math.min(e.big ? 14 : 7, this.shake + (e.big ? 12 : 3)); }
    else if (e.type === 'land') this.fx.push({ k: 'puff', x: e.x, y: e.y, t, d: 0.35 });
    else if (e.type === 'swallow') this.fx.push({ k: 'puff', x: e.x, y: e.y, t, d: 0.3 });
    else if (e.type === 'eat') this.fx.push({ k: 'puff', x: e.x, y: e.y, t, d: 0.4 });
    else if (e.type === 'shell') this.fx.push({ k: 'puff', x: e.x, y: e.y, t, d: 0.6 });
    else if (e.type === 'burst') { this.fx.push({ k: 'burst', x: e.x, y: e.y, t, d: 1.1, path: e.path }); this.label(e.x, e.y, `+${e.pay}`, INK.ochre, 24); this.shake = 12; }
    else if (e.type === 'act') for (let i = 0; i < 9; i++) this.fx.push({ k: 'gala', x: 80 + ((i * 487) % (C.W - 160)), y: i % 2 ? 70 + (i * 23) % 90 : C.H - 70 - (i * 31) % 90, t: t + i * 0.13, d: 1.2, suit: i });
    else if (e.type === 'launch' && e.big) this.fx.push({ k: 'puff', x: e.x, y: e.y, t, d: 0.5 });
    else if (e.type === 'die') this.fx.push({ k: 'die', x: e.x, y: e.y, t, d: 1.1, cause: e.cause, i: e.i });
    else if (e.type === 'lantern') { this.fx.push({ k: 'lantern', x: e.x, y: e.y, t, d: 0.7 }); this.label(e.x, e.y, `+${e.pay}`, INK.ochre, 19); }
    else if (e.type === 'bank' && e.trail.length > 1) {
      let x = 0, y = 0;
      for (const p of e.trail) { x += p.x / e.trail.length; y += p.y / e.trail.length; }
      this.shows.push({ x, y, t, d: this.reduced ? 1.4 : 2.3, trail: e.trail, figure: e.figure, granted: e.granted });
      if (e.pay > 100) { this.cheer = t + 0.9; this.hop = 1.6; }
      if (this.shows.length > 3) this.shows.shift();
    }
  }

  label(x, y, text, ink, size) { this.labels.push({ x, y, text, ink, size, t: this.time }); if (this.labels.length > 14) this.labels.shift(); }

  render(g, alpha, dt) {
    this.time += dt;
    const { ctx, dpr } = this, now = this.time;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.backdrop(g, now, dt);
    ctx.drawImage(this.back, 0, 0);
    this.shake *= Math.exp(-dt * 11);
    const q = this.reduced ? 0 : this.shake;
    this.camera(g, dt);
    this.k = g.k;
    this.matrix(ctx, dpr, this.ox + Math.sin(now * 71) * q * 0.6, this.oy + Math.cos(now * 83) * q * 0.6);

    const b = this.base;
    ctx.save();
    if (this.zoom > 1) { ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.beginPath(); ctx.rect(b.ox - 5, b.oy - 5, b.rw + 10, b.rh + 10); ctx.restore(); ctx.clip(); }
    ctx.fillStyle = INK.key; ctx.fillRect(-9, -9, C.W + 18, C.H + 18);
    ctx.drawImage(this.floor, 0, 0, C.W, C.H);
    this.shows = this.shows.filter((s) => now - s.t < s.d);
    this.fx = this.fx.filter((f) => now - f.t < f.d);
    this.labels = this.labels.filter((l) => now - l.t < 0.9);

    for (const h of g.holes) this.hole(ctx, h, g.holeR(h));
    // Blooms open on the roof, below everything you have to see: bombs, rings and landing spot stay readable.
    for (const f of this.fx) if (f.k === 'blast') this.effect(ctx, f, now);
    for (const s of this.shows) this.show(ctx, s, now);
    // You stand on the roof again while the finale blooms: every flower frames its hole and never hides it.
    if (this.shows.length) for (const h of g.holes) this.hole(ctx, h, g.holeR(h)); else if (this.fx.length) for (const h of g.holes) this.rim(ctx, h, g.holeR(h));
    if (g.wind) this.breeze(ctx, g.wind, now);
    this.net(ctx, now);
    this.fuseLine(ctx, g, now);

    const targets = g.players.map((p, i) => (p.alive && !g.over ? g.target(i) : null));
    for (const b of g.bombs) this.zone(ctx, b, targets.includes(b), g, now);
    for (const p of g.players) if (p.alive && !g.over) this.aim(ctx, g, p, targets[p.i]);
    for (const s of g.shells) if (s.on) this.shell(ctx, s, now);
    for (const b of g.bombs) this.bomb(ctx, b, g, now);
    if (g.dragon) this.dragonBody(ctx, g.dragon, now);
    for (const l of g.lanterns) if (l.on) this.lantern(ctx, l, now);
    for (const f of this.fx) if (f.k !== 'blast') this.effect(ctx, f, now);
    ctx.restore();
    this.streak(ctx, g, dt);
    for (const p of g.players) if (p.alive) this.player(ctx, p, alpha, now, g);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const l of this.labels) {
      const k = (now - l.t) / 0.9, [x, y] = this.toScreen(l.x, l.y);
      this.text(l.text, x, y - 14 - (this.reduced ? 0 : k * 18), l.size, l.ink, 1 - k * k);
    }
    if (g.dragon?.eaten) { const [x, y] = this.toScreen(g.dragon.x, g.dragon.y); this.text(String(g.dragon.eaten), x, y - 40 * this.s, 16, INK.paper, 1); } // bombs in its belly
    for (const p of g.players) if (p.alive && p.air && p.flight > 1) {
      const [sx, sy] = this.toScreen(p.x, p.y), big = 22 + Math.min(16, p.flight * 1.6);
      const high = sy - 30 - 80 * this.size(p) * this.s - this.rise(p) * this.s, y = Math.max(b.oy + 26, high);
      const beside = y - high > 12 ? (sx > this.w / 2 ? -1 : 1) * (62 * this.s + 34) : 0; // no room above the head
      const x = Math.max(46, Math.min(this.w - 46, sx + beside));
      if (g.mode === 'solo') this.text(`+${g.chain.pot}`, x, y + big * 0.8, 15, INK.paper, 1);
      this.text(`×${p.flight}`, x, y, big, INK.ochre, 1);
    } else if (p.i === 0 && p.alive && this.ready) {
      const [x, y] = this.toScreen(p.x, p.y);
      this.text(this.ready, x, Math.max(b.oy + 20, y - 96 * this.s - 12), 17, INK.ochre, 1);
    }
  }

  // Labels stay clear of the HUD strip above the roof.
  text(str, x, y, size, ink, alpha) {
    const { ctx } = this;
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${size}px ${DISPLAY}`;
    ctx.lineWidth = 5; ctx.strokeStyle = INK.key; ctx.fillStyle = ink;
    const half = ctx.measureText(str).width / 2 + 6; x = Math.max(half, Math.min(this.w - half, x));
    ctx.strokeText(str, x, y); ctx.fillText(str, x, y);
    ctx.globalAlpha = 1;
  }

  // How far the runner is drawn above the roof. Long rides go higher.
  lift(p) { return 48 + Math.min(p.flight, 10) * 7; }

  // Closer to you is bigger.
  size(p) { return 1.1 + p.z * (0.3 + Math.min(p.flight, 10) * 0.022); }

  // The height in roof units, but never out of the top of the window.
  rise(p) { return Math.max(0, Math.min(p.z * this.lift(p), this.toScreen(p.x, p.y)[1] / this.s - 80 * this.size(p))); }

  // The powder line: this is what one tap sets off.
  fuseLine(ctx, g, now) {
    const t = this.trail;
    if (t.length < 2 || g.over || g.burning()) return;
    ctx.strokeStyle = this.ready || g.opening ? INK.ochre : INK.paper; ctx.lineWidth = this.ready || g.opening ? 8 : 4;
    ctx.globalAlpha = this.ready || g.opening ? 0.95 : 0.45; ctx.lineCap = 'round';
    ctx.setLineDash([1, 14]); ctx.lineDashOffset = this.reduced ? 0 : (g.opening ? -now * 60 : 0);
    ctx.beginPath();
    t.forEach((p, i) => { const q = t[i - 1]; ctx[q && Math.hypot(q.x - p.x, q.y - p.y) < g.k.RING ? 'lineTo' : 'moveTo'](p.x, p.y); });
    ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0; ctx.globalAlpha = 1;
  }

  // Sparks that hang in the air behind a flying runner.
  streak(ctx, g, dt) {
    const [ux, uy] = this.up;
    for (const p of g.players) if (p.alive && p.air && dt > 0) { const h = this.rise(p); this.tail.push({ x: p.x + ux * h, y: p.y + uy * h, i: p.i, f: p.flight, life: 1 }); }
    for (const q of this.tail) q.life -= dt * (q.f > 4 ? 1.5 : 2.4);
    this.tail = this.tail.filter((q) => q.life > 0);
    ctx.lineCap = 'round';
    for (let i = 1; i < this.tail.length; i++) {
      const a = this.tail[i - 1], b = this.tail[i];
      if (a.i !== b.i || Math.hypot(a.x - b.x, a.y - b.y) > 60) continue;
      ctx.globalAlpha = b.life * 0.85; ctx.strokeStyle = b.f > 7 ? (i % 6 < 3 ? INK.red : INK.ochre) : b.f > 2 ? INK.ochre : INK.paper;
      ctx.lineWidth = (5 + Math.min(b.f, 10) * 1.7) * b.life;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // A festival shell as big as a barrel. Its core and ring are always in sight.
  shell(ctx, s, now) {
    const lit = s.fuse >= 0;
    ctx.globalAlpha = lit ? 0.18 : 0.07; ctx.fillStyle = INK.ochre; ctx.beginPath(); ctx.arc(s.x, s.y, C.SHELL_RING, 0, TAU); ctx.fill();
    ctx.globalAlpha = lit ? 1 : 0.55; ctx.strokeStyle = INK.ochre; ctx.lineWidth = lit ? 6 : 3.5;
    ctx.setLineDash([26, 16]); ctx.beginPath(); ctx.arc(s.x, s.y, C.SHELL_RING, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.beginPath(); ctx.arc(s.x, s.y, C.SHELL_CORE, 0, TAU);
    ctx.globalAlpha = lit ? 0.85 : 0.4; ctx.fillStyle = INK.red; ctx.fill(); ctx.clip();
    ctx.globalAlpha = 0.6; ctx.strokeStyle = INK.key; ctx.lineWidth = 4; ctx.beginPath();
    for (let o = -150; o < 150; o += 18) { ctx.moveTo(s.x + o - 78, s.y + 78); ctx.lineTo(s.x + o + 78, s.y - 78); } ctx.stroke(); ctx.restore();
    ctx.globalAlpha = 1; ctx.strokeStyle = INK.red; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(s.x, s.y, C.SHELL_CORE, 0, TAU); ctx.stroke();
    const r = lit && !this.reduced ? 36 + Math.sin(now * 40) * 3 : 36;
    ctx.fillStyle = INK.ochre; ctx.strokeStyle = INK.key; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(s.x, s.y, r, r * 0.38, 0.5, 0, TAU); ctx.ellipse(s.x, s.y, r * 0.38, r, 0.5, 0, TAU); ctx.stroke();
    ctx.fillStyle = INK.red; ctx.beginPath(); ctx.arc(s.x, s.y, 11, 0, TAU); ctx.fill(); ctx.stroke();
    const [lx, ly] = this.off(-0.62, -0.62); ctx.fillStyle = INK.paper; ctx.beginPath(); ctx.arc(s.x + lx * r, s.y + ly * r, 6, 0, TAU); ctx.fill();
  }

  dragonBody(ctx, d, now) {
    ctx.lineWidth = 3; ctx.strokeStyle = INK.key;
    for (let i = d.path.length - 1; i > 0; i--) {
      const p = d.path[i], r = 9 + 15 * (1 - i / d.path.length), full = i % 3 === 0 && i / 3 <= d.eaten;
      ctx.fillStyle = full ? INK.ochre : i % 2 ? INK.pine : INK.paper;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.a);
    ctx.strokeStyle = INK.ochre; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); // whiskers
    const w = this.reduced ? 0 : Math.sin(now * 8) * 6;
    for (const k of [-1, 1]) { ctx.moveTo(26, k * 12); ctx.quadraticCurveTo(48, k * 22, 40, k * 40 + w); } ctx.stroke();
    ctx.fillStyle = INK.red; ctx.strokeStyle = INK.key; ctx.lineWidth = 4;
    for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-8, k * 18); ctx.lineTo(-34, k * 36); ctx.lineTo(-22, k * 12); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(0, 0, 34, 27, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK.paper; ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(12, -13); ctx.lineTo(12, 13); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const k of [-1, 1]) { ctx.fillStyle = INK.paper; ctx.beginPath(); ctx.arc(2, k * 14, 7, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = INK.key; ctx.beginPath(); ctx.arc(4, k * 14, 2.6, 0, TAU); ctx.fill(); }
    ctx.restore();
  }

  // Paper lamps along the net at the roof's edge.
  net(ctx) {
    ctx.strokeStyle = INK.key; ctx.lineWidth = 6; ctx.strokeRect(0, 0, C.W, C.H);
    ctx.strokeStyle = INK.paper; ctx.lineWidth = 2; ctx.strokeRect(7, 7, C.W - 14, C.H - 14);
    const dot = (x, y, i) => { ctx.fillStyle = i % 2 ? INK.red : INK.paper; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill(); ctx.strokeStyle = INK.key; ctx.lineWidth = 1.5; ctx.stroke(); };
    for (let i = 0; i <= 16; i++) { dot(i * C.W / 16, 7, i); dot(i * C.W / 16, C.H - 7, i); }
    for (let i = 1; i < 10; i++) { dot(7, i * C.H / 10, i); dot(C.W - 7, i * C.H / 10, i); }
  }

  // The edge of a hole on top of a bloom, so nobody walks into it unawares.
  rim(ctx, h, r) {
    if (r < 8) return;
    ctx.lineWidth = 6; ctx.strokeStyle = INK.key; ctx.beginPath(); ctx.arc(h.x, h.y, r, 0, TAU); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = INK.lamp; ctx.stroke();
  }

  // Strips of paper that drift with the wind.
  breeze(ctx, w, now) {
    const a = Math.atan2(w.y, w.x), co = Math.cos(a), si = Math.sin(a), t = this.reduced ? 0 : now * 190;
    ctx.strokeStyle = INK.paper; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.globalAlpha = 0.5; ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const d = (i * 397 + t * (1 + (i % 3) * 0.2)) % 1700 - 850, q = ((i * 211) % 1500) - 750, x = C.W / 2 + co * d - si * q, y = C.H / 2 + si * d + co * q, l = 34 + (i % 4) * 14;
      if (x < 40 || y < 40 || x > C.W - 40 || y > C.H - 40) continue;
      ctx.moveTo(x - co * l, y - si * l); ctx.quadraticCurveTo(x - si * 8, y + co * 8, x + co * l, y + si * l);
      ctx.moveTo(x + co * (l - 12) - si * 9, y + si * (l - 12) + co * 9); ctx.lineTo(x + co * l, y + si * l); ctx.lineTo(x + co * (l - 12) + si * 9, y + si * (l - 12) - co * 9);
    }
    ctx.stroke(); ctx.globalAlpha = 1;
  }

  // An open shaft: a framed well that never closes.
  shaft(ctx, h, r) {
    ctx.fillStyle = INK.key; ctx.beginPath(); ctx.arc(h.x, h.y, r + 9, 0, TAU); ctx.fill();
    ctx.fillStyle = INK.paper; ctx.beginPath(); ctx.arc(h.x, h.y, r + 5, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK.red; ctx.lineWidth = 10; ctx.setLineDash([24, 24]); ctx.beginPath(); ctx.arc(h.x, h.y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = INK.key; ctx.beginPath(); ctx.arc(h.x, h.y, r - 5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5a4468'; ctx.lineWidth = 3; for (const q of [0.72, 0.48]) { ctx.beginPath(); ctx.arc(h.x, h.y, r * q, 0, TAU); ctx.stroke(); }
  }

  hole(ctx, h, r) {
    if (r < 3) return;
    if (h.fixed) { this.shaft(ctx, h, r); return; }
    const rnd = rng(h.s * 7919), pts = [];
    for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU + rnd() * 0.25; pts.push([Math.cos(a), Math.sin(a), 0.9 + rnd() * 0.2]); }
    const path = (k) => { ctx.beginPath(); pts.forEach(([c, s, j], i) => ctx[i ? 'lineTo' : 'moveTo'](h.x + c * r * j * k, h.y + s * r * j * k)); ctx.closePath(); };
    path(1.06); ctx.fillStyle = INK.key; ctx.fill();
    path(0.86); ctx.fillStyle = INK.lampDark; ctx.fill();
    ctx.save(); path(0.86); ctx.clip();
    ctx.fillStyle = INK.lamp; ctx.beginPath(); ctx.arc(h.x, h.y + r * 0.12, r * 0.72, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK.key; ctx.lineWidth = 7; ctx.beginPath(); // bare beams
    for (const o of [-26, 26]) { ctx.moveTo(h.x + o - 9, h.y - 80); ctx.lineTo(h.x + o + 9, h.y + 80); }
    ctx.stroke(); ctx.restore();
  }

  // Core and ring of a bomb. Bold for the one a tap would light, and for burning ones.
  zone(ctx, b, target, g, now) {
    const lit = b.fuse >= 0, CORE = g.k.CORE, RING = g.k.RING, mid = (CORE + RING) / 2;
    ctx.lineWidth = 1.5; ctx.strokeStyle = INK.paper;
    if (!lit && !target) {
      ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.arc(b.x, b.y, CORE, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      return;
    }
    // ring: dashed, with arrow heads pointing outwards
    ctx.globalAlpha = lit ? 0.16 : 0.09; ctx.fillStyle = INK.paper;
    ctx.beginPath(); ctx.arc(b.x, b.y, RING, 0, TAU); ctx.fill();
    ctx.globalAlpha = lit ? 0.95 : 0.7; ctx.lineWidth = lit ? 4 : 3;
    ctx.setLineDash([15, 11]); ctx.beginPath(); ctx.arc(b.x, b.y, RING, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a), r = mid;
      ctx.moveTo(b.x + c * r - s * 9, b.y + s * r + c * 9); ctx.lineTo(b.x + c * (r + 11), b.y + s * (r + 11)); ctx.lineTo(b.x + c * r + s * 9, b.y + s * r - c * 9);
    }
    ctx.stroke();
    // core: solid red, hatched
    ctx.save();
    ctx.beginPath(); ctx.arc(b.x, b.y, CORE, 0, TAU);
    ctx.globalAlpha = lit ? 0.85 : 0.5; ctx.fillStyle = INK.red; ctx.fill();
    ctx.clip(); ctx.globalAlpha = 0.75; ctx.strokeStyle = INK.key; ctx.lineWidth = 4;
    ctx.beginPath(); for (let o = -2 * CORE; o < 2 * CORE; o += 18) { ctx.moveTo(b.x + o - CORE, b.y + CORE); ctx.lineTo(b.x + o + CORE, b.y - CORE); } ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1; ctx.strokeStyle = INK.red; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(b.x, b.y, CORE, 0, TAU); ctx.stroke();
  }

  bomb(ctx, b, g, now) {
    const age = g.t - b.born, left = (b.life ?? C.BOMB_LIFE) - age, lit = b.fuse >= 0, warn = !lit && left < C.BOMB_WARN;
    const r = 15 * Math.min(1, 0.5 + age * 5) * (warn && !this.reduced ? 1 + 0.18 * Math.sin(age * 22) : 1);
    ctx.fillStyle = INK.key; ctx.beginPath(); ctx.arc(b.x, b.y, r + 3, 0, TAU); ctx.fill();
    ctx.fillStyle = INK.paper; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = PAPER.berry;
    if (b.owner) { ctx.fillStyle = PAPER.blue; ctx.beginPath(); ctx.moveTo(b.x, b.y - r * 0.75); ctx.lineTo(b.x + r * 0.75, b.y); ctx.lineTo(b.x, b.y + r * 0.75); ctx.lineTo(b.x - r * 0.75, b.y); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(b.x, b.y, r * 0.45, 0, TAU); ctx.fill(); }
    if (!lit) { // the fuse winds down until the bomb goes off by itself
      ctx.strokeStyle = warn ? INK.red : INK.ochre; ctx.lineWidth = warn ? 6 : 3;
      ctx.beginPath(); ctx.arc(b.x, b.y, 24, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, left / (b.life ?? C.BOMB_LIFE))); ctx.stroke();
    } else {
      ctx.strokeStyle = INK.ochre; ctx.lineWidth = 4; ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + b.id, l = 22 + (i % 2) * 9; ctx.moveTo(b.x + Math.cos(a) * 16, b.y + Math.sin(a) * 16); ctx.lineTo(b.x + Math.cos(a) * l, b.y + Math.sin(a) * l); }
      ctx.stroke();
    }
  }

  // Where would this throw me? Where do I land?
  aim(ctx, g, p, b) {
    const k = g.k;
    let x = p.x, y = p.y, a, far, drift = k.FLY_TIME;
    if (p.air) {
      const wait = (p.vz + Math.sqrt(p.vz * p.vz + 2 * g.G * p.z)) / g.G;
      far = Math.hypot(p.vx, p.vy) * wait; a = Math.atan2(p.vy, p.vx); drift = wait;
    } else {
      if (!b || g.opening) return;
      x += Math.cos(p.a) * k.SPEED * k.FUSE; y += Math.sin(p.a) * k.SPEED * k.FUSE;
      const d = Math.hypot(x - b.x, y - b.y);
      if (d > k.RING) return;
      if (d < k.CORE && p.shield <= 0) { // a tap now would kill you: say so before it happens
        for (const [w, ink] of [[17, INK.key], [9, INK.paper]]) {
          ctx.strokeStyle = ink; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath();
          ctx.moveTo(x - 17, y - 17); ctx.lineTo(x + 17, y + 17); ctx.moveTo(x + 17, y - 17); ctx.lineTo(x - 17, y + 17); ctx.stroke();
        }
        return;
      }
      a = p.shield > 0 ? p.a : Math.atan2(y - b.y, x - b.x); far = k.FLY_SPEED * k.FLY_TIME;
    }
    const fold = (v, m) => (v < C.EDGE ? 2 * C.EDGE - v : v > m - C.EDGE ? 2 * (m - C.EDGE) - v : v);
    const ex = fold(x + Math.cos(a) * far + (g.wind?.x ?? 0) * drift, C.W), ey = fold(y + Math.sin(a) * far + (g.wind?.y ?? 0) * drift, C.H), bad = g.overHole(ex, ey);
    ctx.strokeStyle = bad ? INK.red : INK.paper; ctx.lineWidth = p.air ? 5 : 3.5; ctx.globalAlpha = p.air ? 0.95 : 0.6;
    if (!p.air) { ctx.setLineDash([4, 13]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]); }
    ctx.beginPath();
    if (bad) { ctx.moveTo(ex - 17, ey - 17); ctx.lineTo(ex + 17, ey + 17); ctx.moveTo(ex + 17, ey - 17); ctx.lineTo(ex - 17, ey + 17); ctx.lineWidth = 9; } else ctx.arc(ex, ey, 19, 0, TAU);
    ctx.stroke(); ctx.globalAlpha = 1;
  }

  lantern(ctx, l, now) {
    const [ux, uy] = this.up, bob = this.reduced ? 0 : Math.sin(now * 2 + l.x) * 4;
    ctx.fillStyle = INK.key; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(l.x, l.y, 20, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = INK.ochre; ctx.lineWidth = 2.5; ctx.setLineDash([3, 9]); ctx.beginPath(); ctx.arc(l.x, l.y, C.LANTERN_R, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.translate(l.x + ux * (22 + bob), l.y + uy * (22 + bob)); ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
    ctx.fillStyle = INK.red; ctx.strokeStyle = INK.key; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, 21, 26, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = INK.paper; ctx.lineWidth = 2; ctx.beginPath();
    for (const o of [-12, 0, 12]) { const w = 20 * Math.sqrt(1 - (o / 27) ** 2); ctx.moveTo(-w, o); ctx.quadraticCurveTo(0, o + 5, w, o); } ctx.stroke();
    ctx.fillStyle = INK.key; ctx.fillRect(-9, -30, 18, 6); ctx.fillRect(-9, 24, 18, 6);
    ctx.restore();
  }

  // Draws upright on the screen, whichever way the roof is turned.
  upright(ctx, x, y, k, tilt, draw) {
    const [ux, uy] = this.up;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2 + tilt); ctx.scale(k, k); draw(); ctx.restore();
  }

  player(ctx, p, alpha, now, g) {
    const x = p.px + (p.x - p.px) * alpha, y = p.py + (p.y - p.py) * alpha, z = p.z, [ux, uy] = this.up, h = this.rise(p);
    // on the roof: shadow, and an arrow for the way you run
    ctx.globalAlpha = 0.45; ctx.fillStyle = INK.key; ctx.beginPath(); ctx.arc(x, y, Math.max(12, 25 - z * 5), 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    if (!p.air) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.a); ctx.fillStyle = p.i ? PAPER.blue : PAPER.berry; ctx.strokeStyle = INK.paper; ctx.lineWidth = 4; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(56, 0); ctx.lineTo(38, -13); ctx.lineTo(43, 0); ctx.lineTo(38, 13); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
    }
    if (p.shield > 0 && !g.opening) { ctx.strokeStyle = INK.paper; ctx.lineWidth = 4; ctx.setLineDash([10, 9]); ctx.beginPath(); ctx.arc(x, y, 40, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    const co = Math.cos(p.a), si = Math.sin(p.a), look = [-uy * co + ux * si, -(ux * co + uy * si)]; // right and down on the screen
    const danger = !p.air && g.bombs.some((b) => b.fuse >= 0 && Math.hypot(b.x - p.x, b.y - p.y) < g.k.CORE + 26);
    const cheer = p.i === 0 && this.cheer > now ? 1 : 0, mood = danger ? 'fear' : cheer || (p.air && p.flight > 1) ? 'joy' : 'calm';
    const spin = p.air && !this.reduced ? look[0] * 0.28 + (p.flight > 4 ? Math.sin(now * 11) * 0.22 : 0) : look[0] * 0.09;
    this.upright(ctx, x + ux * h, y + uy * h, this.size(p), spin, () => runner(ctx, p.i, { step: g.t * 17, look, mood, fly: p.air, cheer: p.air ? 0 : cheer }));
  }

  effect(ctx, f, now) {
    const k = (now - f.t) / f.d;
    const calm = this.reduced, shade = this.off(4, 6);
    if (f.k === 'blast') {
      const R = f.big ? C.SHELL_RING * 1.12 : this.k.RING * 0.92;
      if (f.big) { // a wreath of small flowers around a big one
        bloom(ctx, f.x, f.y, R, k, { suit: 0, kind: 'curl', n: 16, shade, calm, scraps: 20 });
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; bloom(ctx, f.x + Math.cos(a) * R * 0.86, f.y + Math.sin(a) * R * 0.86, 58, k * 1.25 - 0.22, { suit: i % 2 ? 2 : 5, turn: i, shade, calm, scraps: 0, n: 9 }); }
      } else bloom(ctx, f.x, f.y, R, k, { suit: f.n - 1, turn: f.n * 0.7, shade, calm });
      if (k < 0.09 && !calm) flash(ctx, f.x, f.y, (f.big ? C.SHELL_CORE * 1.9 : this.k.CORE * 1.35), f.n);
    } else if (f.k === 'gala') {
      bloom(ctx, f.x, f.y, 120, k, { suit: f.suit * 3 + 1, turn: f.suit, shade, calm });
    } else if (f.k === 'burst') {
      f.path.forEach((p, i) => { if (i % 2 === 0) bloom(ctx, p.x, p.y, 62, k * 1.3 - i * 0.018, { suit: i / 2 + 2, turn: i, shade, calm, scraps: 4, n: 9 }); });
      bloom(ctx, f.x, f.y, 180, k, { suit: 4, kind: 'curl', n: 14, shade, calm, scraps: 22 });
    } else if (f.k === 'puff') {
      ctx.globalAlpha = 0.6 * (1 - k); ctx.strokeStyle = INK.paper; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(f.x, f.y, 18 + 26 * k, 0, TAU); ctx.stroke();
    } else if (f.k === 'lantern') {
      bloom(ctx, f.x, f.y, 88, k, { suit: 1, shade, calm, n: 10 });
    } else if (f.k === 'die') {
      // Burnt you are blown up and tumble, otherwise the hole swallows you.
      const [ux, uy] = this.up, burnt = f.cause === 'core', h = burnt && !calm ? Math.sin(Math.min(1, k * 1.3) * Math.PI) * 90 : 0;
      ctx.lineCap = 'round'; ctx.globalAlpha = Math.min(1, 3 - 3 * k);
      for (const [w, ink] of [[15, INK.key], [7, INK.red]]) { ctx.lineWidth = w; ctx.strokeStyle = ink; ctx.beginPath(); ctx.arc(f.x, f.y, 46 + 14 * k, 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = 1;
      const size = burnt ? 1.05 - Math.max(0, k - 0.75) * 4 : 1 - k;
      if (size > 0.04) this.upright(ctx, f.x + ux * h, f.y + uy * h, size, calm ? 0 : k * (burnt ? 7 : 9), () => runner(ctx, f.i ?? 0, { mood: 'dizzy', fly: true, look: [0.2, 0.4], soot: burnt }));
    }
    ctx.globalAlpha = 1;
  }

  // The trail you laid goes up as a firework in exactly that shape.
  show(ctx, s, now) {
    const k = (now - s.t) / s.d, n = s.trail.length, R = s.granted ? 132 : 106, shade = this.off(4, 6);
    const grow = 1 + (this.reduced ? 0 : 0.1 * k);
    // one after the other along the trail, all open after a second
    s.trail.forEach((p, i) => figureBloom(ctx, s.x + (p.x - s.x) * grow, s.y + (p.y - s.y) * grow, R, this.reduced ? 0.3 + 0.7 * k : k * 1.45 - (i / n) * 0.42, s.figure, { turn: i, shade, calm: this.reduced, scraps: 5 }));
  }
}
