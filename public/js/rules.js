// The complete rules of Powder Trail. No DOM, no clock, no Math.random:
// the same seed and the same inputs always give the same game.

export const C = {
  W: 1280, H: 800, EDGE: 26, DT: 1 / 120,
  SPEED: 205, TURN: 7.5,          // running never stops, you only steer
  BEAT: 0.5, DROP_BACK: 24,       // one bomb per beat, a step behind you
  CORE: 62, RING: 155,            // core kills and breaks the floor, ring throws and lights
  FUSE: 0.2, BOMB_LIFE: 12, BOMB_WARN: 2,
  FLY_SPEED: 430, FLY_TIME: 0.62, AIR_TURN: 2.6, Z_MAX: 1.7,
  HOLE_OPEN: 4.5, HOLE_CLOSE: 3, HOLE_LIP: 9,
  LIVES: 3, RESPAWN: 1.1, SHIELD: 1.2,
  LANTERNS: 2, LANTERN_R: 58, LANTERN_BACK: 2.5, LANTERN_PAY: 100,
  APPLAUSE_START: 80, DRAIN: 2, DRAIN_GROWTH: 0.03, APPLAUSE_GAIN: 1.0, LANTERN_APPLAUSE: 5,
  FIGURE_MIN: 5, FRESH: 1.5, REPEAT: 0.5, SELF_LIT: 0.2,
  DUEL_READY: 1.6, DUEL_CRUMBLE: 25, DUEL_TIE: 0.12, DUEL_WINS: 3,
};

export const FIGURES = ['spark', 'line', 'arc', 'wave', 'ring', 'spiral', 'eight'];

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = Math.PI * 2;
const wrap = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const turnTo = (a, goal, max) => { const d = wrap(goal - a); return Math.abs(d) <= max ? goal : a + Math.sign(d) * max; };
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

const G = 8 / (C.FLY_TIME * C.FLY_TIME); // gravity so that a hop peaks at height 1
const VZ = (G * C.FLY_TIME) / 2;

function newPlayer(i, x, y, a) {
  return {
    i, x, y, px: x, py: y, a, z: 0, vx: 0, vy: 0, vz: 0,
    air: false, alive: true, beat: C.BEAT, shield: 0, respawn: 0, flight: 0, cause: null, diedAt: 0,
  };
}

const newChain = () => ({ count: 0, pot: 0, best: 0, lanterns: 0, own: false, trail: [] });

export function holeRadius(h, t) {
  const age = t - h.t;
  if (age < C.HOLE_OPEN) return C.CORE;
  return Math.max(0, C.CORE * (1 - (age - C.HOLE_OPEN) / C.HOLE_CLOSE));
}

export class Game {
  constructor({ mode = 'solo', seed = 1 } = {}) {
    this.mode = mode;
    this.random = rng(seed);
    this.t = 0;
    this.ready = mode === 'duel' ? C.DUEL_READY : 0;
    this.calm = true;           // the applause only starts to fade once the first fuse burns
    this.bombs = [];
    this.holes = [];
    this.lanterns = [];
    this.nextId = 1;
    this.lives = C.LIVES;
    this.score = 0;
    this.applause = C.APPLAUSE_START;
    this.chain = newChain();
    this.recent = [];           // last two figures
    this.stats = { bestChain: 0, bestFlight: 0, bestPot: 0, bestFigure: null, bestTrail: [], lanterns: 0, figures: [] };
    this.over = null;           // null | {reason, winner?}
    this.events = [];
    this.quiet = false;
    this.players = mode === 'duel'
      ? [newPlayer(0, C.W * 0.2, C.H * 0.5, 0), newPlayer(1, C.W * 0.8, C.H * 0.5, Math.PI)]
      : [newPlayer(0, C.W * 0.3, C.H * 0.5, 0)];
    // Two beats that alternate; chance decides who starts off the beat.
    if (mode === 'duel') this.players[this.random() < 0.5 ? 0 : 1].beat = C.BEAT * 1.5;
    if (mode === 'solo') for (let i = 0; i < C.LANTERNS; i++) this.lanterns.push(this.placeLantern());
  }

  // Cheap copy for bots that think ahead.
  clone() {
    const g = Object.create(Game.prototype);
    Object.assign(g, this);
    g.players = this.players.map((p) => ({ ...p }));
    g.bombs = this.bombs.map((b) => ({ ...b }));
    g.holes = this.holes.slice();
    g.lanterns = this.lanterns.map((l) => ({ ...l }));
    g.chain = { ...this.chain, trail: this.chain.trail.slice() };
    g.recent = this.recent.slice();
    g.stats = { ...this.stats, figures: this.stats.figures.slice() };
    g.random = rng(12345);
    g.events = [];
    g.quiet = true;
    return g;
  }

  emit(type, data) { if (!this.quiet) this.events.push({ type, ...data }); }

  takeEvents() { const e = this.events; this.events = []; return e; }

  placeLantern() {
    let best = null, bestD = -1;
    for (let k = 0; k < 6; k++) {
      const x = 130 + this.random() * (C.W - 260), y = 120 + this.random() * (C.H - 240);
      let d = 1e9;
      for (const p of this.players) d = Math.min(d, Math.hypot(p.x - x, p.y - y));
      for (const l of this.lanterns) if (l.on) d = Math.min(d, Math.hypot(l.x - x, l.y - y));
      d = Math.min(d, 320);
      if (d > bestD) { bestD = d; best = { x, y }; }
    }
    return { ...best, on: true, back: 0 };
  }

  // The bomb a tap would light right now.
  target(i) {
    const p = this.players[i];
    let best = null, bd = Infinity;
    for (const b of this.bombs) {
      if (b.owner !== i || b.fuse >= 0) continue;
      const d = (b.x - p.x) ** 2 + (b.y - p.y) ** 2;
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  light(i) {
    const p = this.players[i];
    if (this.over || this.ready > 0 || !p.alive) return false;
    const b = this.target(i);
    if (!b) { this.emit('dud', { i }); return false; }
    b.fuse = C.FUSE;
    this.chain.own = true;
    this.calm = false;
    this.emit('light', { i, x: b.x, y: b.y });
    return true;
  }

  overHole(x, y, lip = C.HOLE_LIP) {
    for (const h of this.holes) {
      const r = this.holeR(h) - lip;
      if (r > 0 && (h.x - x) ** 2 + (h.y - y) ** 2 < r * r) return true;
    }
    return false;
  }

  holeR(h) { return this.crumbling() && h.t > C.DUEL_CRUMBLE - C.HOLE_OPEN ? C.CORE : holeRadius(h, this.t); }

  crumbling() { return this.mode === 'duel' && this.t > C.DUEL_CRUMBLE; }

  // inputs[i] = {a: wanted heading in radians or null, light: boolean}
  step(inputs) {
    const dt = C.DT;
    for (const p of this.players) { p.px = p.x; p.py = p.y; p.pz = p.z; }
    if (this.over) return;
    if (this.ready > 0) { this.ready -= dt; if (this.ready <= 0) this.emit('go', {}); return; }
    this.t += dt;

    for (const p of this.players) {
      const inp = inputs[p.i] || {};
      if (!p.alive) {
        if (this.mode === 'solo' && this.lives > 0 && (p.respawn -= dt) <= 0) this.respawn(p);
        continue;
      }
      if (inp.light) this.light(p.i);
      if (p.shield > 0 && !p.air) p.shield -= dt;
      if (p.air) this.fly(p, inp, dt); else this.run(p, inp, dt);
    }

    this.burn(dt);
    if (this.holes.length) this.holes = this.holes.filter((h) => this.holeR(h) > 0);
    if (this.mode === 'solo') this.solo(dt); else this.duel();
  }

  run(p, inp, dt) {
    if (inp.a != null) p.a = turnTo(p.a, inp.a, C.TURN * dt);
    p.x = clamp(p.x + Math.cos(p.a) * C.SPEED * dt, C.EDGE, C.W - C.EDGE);
    p.y = clamp(p.y + Math.sin(p.a) * C.SPEED * dt, C.EDGE, C.H - C.EDGE);
    if (this.overHole(p.x, p.y)) {
      if (p.shield > 0) { this.launch(p, p.a, 1); return; }
      this.die(p, 'walk');
      return;
    }
    if ((p.beat -= dt) <= 0) {
      p.beat += C.BEAT;
      const b = {
        id: this.nextId++, owner: p.i, born: this.t, fuse: -1,
        x: clamp(p.x - Math.cos(p.a) * C.DROP_BACK, C.EDGE, C.W - C.EDGE),
        y: clamp(p.y - Math.sin(p.a) * C.DROP_BACK, C.EDGE, C.H - C.EDGE),
      };
      this.bombs.push(b);
      this.emit('drop', { i: p.i, x: b.x, y: b.y });
    }
  }

  fly(p, inp, dt) {
    let a = Math.atan2(p.vy, p.vx);
    const v = Math.hypot(p.vx, p.vy);
    if (inp.a != null) a = turnTo(a, inp.a, C.AIR_TURN * dt);
    p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v;
    p.x += p.vx * dt; p.y += p.vy * dt;
    // The festoon net around the roof bounces you back.
    if (p.x < C.EDGE || p.x > C.W - C.EDGE) { p.x = clamp(p.x, C.EDGE, C.W - C.EDGE); p.vx = -p.vx; this.emit('bounce', { i: p.i, x: p.x, y: p.y }); }
    if (p.y < C.EDGE || p.y > C.H - C.EDGE) { p.y = clamp(p.y, C.EDGE, C.H - C.EDGE); p.vy = -p.vy; this.emit('bounce', { i: p.i, x: p.x, y: p.y }); }
    if (v > 1) p.a = Math.atan2(p.vy, p.vx);
    p.vz -= G * dt;
    p.z += p.vz * dt;
    if (p.z <= 0) {
      p.z = 0; p.air = false; p.vx = p.vy = p.vz = 0;
      if (this.overHole(p.x, p.y)) {
        if (p.shield > 0) { this.launch(p, p.a, 1); return; }
        this.die(p, 'land');
        return;
      }
      p.beat = C.BEAT;
      this.emit('land', { i: p.i, x: p.x, y: p.y, flight: p.flight });
      p.flight = 0;
    }
  }

  launch(p, a, speed) {
    p.air = true;
    p.vx = Math.cos(a) * C.FLY_SPEED * speed;
    p.vy = Math.sin(a) * C.FLY_SPEED * speed;
    p.vz = VZ * (1 - 0.55 * clamp(p.z / C.Z_MAX, 0, 1)); // no climbing to the moon
    p.a = a;
  }

  burn(dt) {
    let blew = null;
    for (const b of this.bombs) {
      if (b.fuse < 0) {
        if (this.t - b.born > C.BOMB_LIFE) { b.fuse = C.FUSE; this.calm = false; this.emit('selflight', { x: b.x, y: b.y }); }
      } else if ((b.fuse -= dt) <= 0) (blew ||= []).push(b);
    }
    if (!blew) return;
    // Blasts of the same instant count together, so the order of the players never matters.
    for (const b of blew) b.gone = true;
    for (const p of this.players) if (p.alive) this.hit(p, blew);
    for (const b of blew) this.blast(b);
    this.bombs = this.bombs.filter((b) => !b.gone);
  }

  hit(p, blew) {
    const near = blew.map((b) => ({ b, d: Math.hypot(p.x - b.x, p.y - b.y) })).filter((h) => h.d < C.RING).sort((m, n) => n.d - m.d);
    if (!near.length) return;
    if (!p.air && p.shield <= 0 && near[near.length - 1].d < C.CORE) { this.die(p, 'core'); return; }
    for (const { b, d } of near) {
      let a = d > 1 ? Math.atan2(p.y - b.y, p.x - b.x) : p.a;
      if (p.air) {
        // In the air you keep part of your swing, so a blast behind you carries you on.
        const v = Math.hypot(p.vx, p.vy) || 1, k = Math.min(1, d / C.CORE);
        a = Math.atan2(Math.sin(a) * k + (p.vy / v) * 0.9, Math.cos(a) * k + (p.vx / v) * 0.9);
      }
      p.flight++;
      this.launch(p, a, 1);
      this.emit('launch', { i: p.i, x: p.x, y: p.y, flight: p.flight });
    }
  }

  blast(b) {
    for (const o of this.bombs) {
      if (o.gone) continue;
      const d = Math.hypot(o.x - b.x, o.y - b.y);
      if (d < C.CORE) { o.gone = true; this.emit('swallow', { x: o.x, y: o.y }); }   // burnt up, pays nothing
      else if (d < C.RING && o.fuse < 0) o.fuse = C.FUSE;
    }
    this.holes.push({ x: b.x, y: b.y, t: this.t, s: b.id });
    if (this.mode === 'solo' && !this.players[0].alive) { this.emit('blast', { x: b.x, y: b.y, n: 1, pay: 0, owner: b.owner }); return; }

    const c = this.chain;
    c.count++;
    const mult = Math.max(1, this.players[0].flight);
    const pay = this.mode === 'solo' ? 10 * c.count * mult : 0;
    c.pot += pay;
    c.best = Math.max(c.best, this.players[0].flight);
    c.trail.push({ x: b.x, y: b.y, id: b.id });
    this.emit('blast', { x: b.x, y: b.y, n: c.count, pay, owner: b.owner });
  }

  die(p, cause) {
    p.alive = false; p.cause = cause; p.diedAt = this.t; p.respawn = C.RESPAWN; p.air = false; p.z = 0;
    const lost = this.chain.pot;
    this.emit('die', { i: p.i, x: p.x, y: p.y, cause, lost });
    if (this.mode !== 'solo') return;
    this.lives--;
    this.chain = newChain();
    this.bombs = [];
    if (this.lives <= 0) this.finish(cause);
  }

  respawn(p) {
    let best = null, bd = -1;
    for (let gx = 0.2; gx < 0.85; gx += 0.1) for (let gy = 0.2; gy < 0.85; gy += 0.1) {
      const x = gx * C.W, y = gy * C.H;
      let d = 300 - 0.2 * Math.hypot(x - C.W / 2, y - C.H / 2);
      for (const h of this.holes) d = Math.min(d, Math.hypot(h.x - x, h.y - y));
      if (d > bd) { bd = d; best = { x, y }; }
    }
    // face the longest stretch of open roof
    let a = 0, far = -1;
    for (let k = 0; k < 12; k++) {
      const h = (k / 12) * TAU;
      let l = 0, x = best.x, y = best.y;
      while (l < 1000 && x > 60 && y > 60 && x < C.W - 60 && y < C.H - 60 && !this.overHole(x, y, -30)) { l += 20; x += Math.cos(h) * 20; y += Math.sin(h) * 20; }
      if (l > far) { far = l; a = h; }
    }
    Object.assign(p, newPlayer(p.i, best.x, best.y, a));
    p.shield = C.SHIELD;
    this.emit('spawn', { i: p.i, x: p.x, y: p.y });
  }

  solo(dt) {
    const p = this.players[0];
    if (this.over) return;
    for (const l of this.lanterns) {
      if (!l.on) { if ((l.back -= dt) <= 0) Object.assign(l, this.placeLantern()); continue; }
      if (p.alive && p.air && (l.x - p.x) ** 2 + (l.y - p.y) ** 2 < C.LANTERN_R ** 2) {
        l.on = false; l.back = C.LANTERN_BACK;
        p.flight++;
        this.chain.lanterns++; this.stats.lanterns++;
        this.chain.pot += C.LANTERN_PAY * p.flight;
        this.chain.best = Math.max(this.chain.best, p.flight);
        this.applause = Math.min(100, this.applause + C.LANTERN_APPLAUSE);
        this.emit('lantern', { x: l.x, y: l.y, pay: C.LANTERN_PAY * p.flight, flight: p.flight });
      }
    }
    if (this.chain.count && p.alive && !p.air && !this.bombs.some((b) => b.fuse >= 0)) this.bank();
    if (!this.calm && p.alive) {
      this.applause -= (C.DRAIN + C.DRAIN_GROWTH * this.t) * dt;
      if (this.applause <= 0) { this.applause = 0; this.finish('bored'); }
    }
  }

  // The chain is over and you stand safely: the pot is yours.
  bank() {
    const c = this.chain;
    const trail = c.trail.slice().sort((a, b) => a.id - b.id);
    const figure = classify(trail);
    let factor = 1;
    if (figure !== 'spark') {
      factor = this.recent[0] === figure ? C.REPEAT : this.recent.includes(figure) ? 1 : C.FRESH;
      this.recent = [figure, ...this.recent].slice(0, 2);
      if (!this.stats.figures.includes(figure)) this.stats.figures.push(figure);
    }
    if (!c.own) factor *= C.SELF_LIT; // nobody claps for a trail that went off by itself
    const pay = Math.round(c.pot * factor);
    this.score += pay;
    const cheer = C.APPLAUSE_GAIN * Math.sqrt(pay / 10);
    this.applause = Math.min(100, this.applause + cheer);
    const s = this.stats;
    s.bestChain = Math.max(s.bestChain, c.count);
    s.bestFlight = Math.max(s.bestFlight, c.best);
    if (pay > s.bestPot) { s.bestPot = pay; s.bestFigure = figure; s.bestTrail = trail; }
    this.emit('bank', { pay, factor, own: c.own, figure, trail, count: c.count, flight: c.best, cheer });
    this.chain = newChain();
  }

  finish(reason) {
    this.over = { reason };
    this.emit('over', { reason });
  }

  duel() {
    if (!this.bombs.some((b) => b.fuse >= 0) && this.chain.count) {
      const trail = this.chain.trail.slice().sort((a, b) => a.id - b.id);
      this.emit('bank', { pay: 0, factor: 1, figure: classify(trail), trail, count: this.chain.count, flight: 0, cheer: 0 });
      this.chain = newChain();
    }
    const dead = this.players.filter((p) => !p.alive);
    if (!dead.length) return;
    if (dead.length === 2 || this.t - dead[0].diedAt > C.DUEL_TIE) {
      const winner = dead.length === 2 ? -1 : 1 - dead[0].i;
      this.over = { reason: dead[0].cause, winner };
      this.emit('over', this.over);
    }
  }
}

// Names the shape of a trail. The points are in the order they were laid.
export function classify(pts) {
  if (pts.length < C.FIGURE_MIN) return 'spark';
  let left = 0, right = 0;
  for (let i = 2; i < pts.length; i++) {
    const a = Math.atan2(pts[i - 1].y - pts[i - 2].y, pts[i - 1].x - pts[i - 2].x);
    const b = Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x);
    const d = wrap(b - a);
    if (d > 0) right += d; else left -= d;
  }
  const net = Math.abs(right - left), all = right + left, deg = Math.PI / 180;
  if (Math.min(left, right) > 190 * deg && crosses(pts)) return 'eight';
  if (net > 500 * deg) return 'spiral';
  if (net > 250 * deg) return 'ring';
  if (all > 170 * deg && net < all * 0.62) return 'wave';
  if (net > 70 * deg) return 'arc';
  return 'line';
}

function crosses(p) {
  const side = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  for (let i = 1; i < p.length; i++) for (let j = i + 2; j < p.length; j++) {
    const a = p[i - 1], b = p[i], c = p[j - 1], d = p[j];
    if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
  }
  return false;
}
