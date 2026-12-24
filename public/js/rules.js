// The complete rules of Powder Trail. No DOM, no clock, no Math.random:
// the same seed and the same inputs always give the same game.

export const C = {
  W: 1280, H: 800, EDGE: 26, DT: 1 / 120,
  SPEED: 205, TURN: 7.5,          // running never stops, you only steer
  BEAT: 0.5, DROP_BACK: 24,       // one bomb per beat, a step behind you
  CORE: 62, RING: 155,            // core kills and breaks the floor, ring throws and lights
  FUSE: 0.2, BOMB_LIFE: 12, BOMB_LONG: 16, BOMB_WARN: 2,
  FLY_SPEED: 430, FLY_TIME: 0.62, AIR_TURN: 2.6, Z_MAX: 1.7,
  HOLE_OPEN: 4.5, HOLE_CLOSE: 3, HOLE_LIP: 9,
  LIVES: 3, RESPAWN: 1.1, SHIELD: 1.2,
  LANTERNS: 2, LANTERN_R: 58, LANTERN_BACK: 2.5, LANTERN_PAY: 100,
  // The applause fades while you are on the ground. If it runs dry, the crowd leaves.
  APPLAUSE_START: 80, DRAIN: 2, DRAIN_ACT: 0.5, DRAIN_GROWTH: 0.01, APPLAUSE_GAIN: 1, GAIN_MAX: 40, LANTERN_APPLAUSE: 5, ACT_APPLAUSE: 25,
  RIDE: 2, RIDES: 3,              // two blasts without landing are a ride, three landed rides end an act
  FIGURE_MIN: 5, WISH: 2, WISH_APPLAUSE: 10, SELF_LIT: 0.2,
  SHELL_CORE: 78, SHELL_RING: 235, SHELL_SPEED: 1.3, SHELL_LIFT: 1.25, SHELL_BACK: 5, SHELL_LINKS: 3,
  DRAGON_SPEED: 118, DRAGON_BITE: 30, DRAGON_BACK: 9, DRAGON_PAY: 100, DRAGON_APPLAUSE: 8,
  ACT_SHELL: 2, ACT_DRAGON: 3, ACT_CHOICE: 4, ACT_WORN: 7,
  WIND: 115, WIND_PAY: 1.5, HUNT_SPEED: 1.45, HUNT_PAY: 2, HUNT_BACK: 3, SHAFTS: 3, SHAFT_R: 88, SHAFT_WISH: 3, RUSH_FUSE: 0.6, RUSH_DRAIN: 0.5,
  OPENING: 9, OPENING_WAIT: 7,
  DUEL_READY: 1.6, DUEL_CRUMBLE: 25, DUEL_TIE: 0.12, DUEL_WINS: 3,
};

export const FIGURES = ['spark', 'line', 'arc', 'wave', 'ring', 'spiral', 'eight'];

// Each powder is another way to ride, not a stronger one.
export const POWDERS = {
  black: {},
  quick: { BEAT: 0.36, FUSE: 0.15, CORE: 50, RING: 128, FLY_TIME: 0.5, FLY_SPEED: 440 },
  heavy: { BEAT: 0.72, FUSE: 0.27, CORE: 76, RING: 200, FLY_TIME: 0.8, FLY_SPEED: 470 },
  feather: { FLY_TIME: 0.84, FLY_SPEED: 365, AIR_TURN: 4.4, SPEED: 190 },
};

// What the crowd may ask for, act by act. The plain line is never wanted.
export const WISHES = [['arc', 'ring'], ['arc', 'ring', 'wave'], ['ring', 'wave', 'spiral'], ['ring', 'wave', 'spiral', 'eight']];

// From act 4 on the player picks one of two programmes for every act. The daily run starts with one.
// wind: carries you in the air, rides pay more. lanterns: five of them, but no shells. hunt: a fast dragon that pays double.
// shells: three big ones, but only one lantern. shafts: open shafts in the roof, wishes pay triple. rush: racing fuses, patient crowd.
export const TWISTS = ['wind', 'lanterns', 'hunt', 'shells', 'shafts', 'rush'];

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

function newPlayer(i, x, y, a, beat) {
  return {
    i, x, y, px: x, py: y, a, z: 0, vx: 0, vy: 0, vz: 0,
    air: false, alive: true, beat, shield: 0, respawn: 0, flight: 0, cause: null, diedAt: 0,
  };
}

const newChain = () => ({ count: 0, pot: 0, best: 0, own: false, gift: false, wish: null, trail: [] });

export function holeRadius(h, t) {
  if (h.fixed) return h.r;
  const age = t - h.t, r = h.r ?? C.CORE;
  const stay = h.stay ?? C.HOLE_OPEN;
  if (age < stay) return r;
  return Math.max(0, r * (1 - (age - stay) / C.HOLE_CLOSE));
}

export class Game {
  constructor({ mode = 'solo', seed = 1, powder = 'black', opening = false, twist = null } = {}) {
    const k = this.k = { ...C, ...POWDERS[powder] };
    this.powder = powder;
    this.G = 8 / (k.FLY_TIME * k.FLY_TIME); // gravity so that a hop peaks at height 1
    this.VZ = (this.G * k.FLY_TIME) / 2;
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
    this.act = 1;
    this.rides = 0;             // landed in this act
    this.wish = mode === 'solo' ? 'arc' : null;
    this.shells = [];           // big shells: only a chain can light them
    this.dragon = null;         // eats your trail
    this.dragonBack = 1.5;
    this.twist = null;          // the programme of this act
    this.later = twist;         // starts once the opening is over
    this.offer = null;          // two programmes to choose from; the game waits
    this.wind = null;
    this.guide = false;         // hands off the controls? Then the first ride steers itself
    this.opening = false;
    this.stats = { bestChain: 0, bestFlight: 0, bestPot: 0, bestFigure: null, bestTrail: [], lanterns: 0, figures: [], granted: [], twists: [], wishes: 0, shells: 0, relights: 0, dragons: 0, fullDragon: 0, act: 1, deaths: 0, clean: 1 };
    this.over = null;           // null | {reason, winner?}
    this.events = [];
    this.quiet = false;
    this.players = mode === 'duel'
      ? [newPlayer(0, C.W * 0.2, C.H * 0.5, 0, k.BEAT), newPlayer(1, C.W * 0.8, C.H * 0.5, Math.PI, k.BEAT)]
      : [newPlayer(0, C.W * 0.3, C.H * 0.5, 0, k.BEAT)];
    // Two beats that alternate; chance decides who starts off the beat.
    if (mode === 'duel') this.players[this.random() < 0.5 ? 0 : 1].beat = k.BEAT * 1.5;
    if (mode === 'duel') this.shells.push({ id: 0, x: C.W / 2, y: C.H / 2, on: true, back: 0, fuse: -1 });
    if (mode === 'solo') for (let i = 0; i < C.LANTERNS; i++) this.lanterns.push(this.placeLantern());
    if (opening) this.lay();
  }

  // Every run opens with a trail that is already laid: tap, and you ride.
  lay() {
    const p = this.players[0], step = this.k.RING * 0.65, bend = 0.22, n = C.OPENING;
    let x = 190, y = C.H * 0.74, a = 0;
    p.x = p.px = x + 45; p.y = p.py = y; p.a = 0;
    p.shield = C.SHIELD;
    this.opening = this.guide = true;
    for (let i = 0; i < n; i++) {
      this.bombs.push({ id: this.nextId++, owner: 0, born: 0, fuse: -1, x, y });
      if (i > 0) a -= bend;
      x += Math.cos(a) * step; y += Math.sin(a) * step;
    }
    Object.assign(this.lanterns[0], { x: clamp(x + Math.cos(a) * 40, 130, C.W - 130), y: clamp(y + Math.sin(a) * 40, 120, C.H - 120) });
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
    g.shells = this.shells.map((s) => ({ ...s }));
    g.dragon = this.dragon && { ...this.dragon, path: this.dragon.path.slice() };
    g.stats = { ...this.stats, figures: this.stats.figures.slice(), granted: this.stats.granted.slice(), twists: this.stats.twists.slice() };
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

  // Heading along the trail that lies ready, and in the end to the lantern behind it.
  along(p) {
    let near = null, nd = 90 ** 2;
    for (const b of this.bombs) { const d = (b.x - p.x) ** 2 + (b.y - p.y) ** 2; if (d < nd) { nd = d; near = b; } }
    const to = (near && this.bombs.find((b) => b.id === near.id + 1)) || this.lanterns[0];
    return Math.atan2(to.y - p.y, to.x - p.x);
  }

  // A free spot for a big shell, away from the runner, the lanterns and other shells.
  placeShell() {
    let best = null, bestD = -1;
    for (let k = 0; k < 10; k++) {
      const x = 230 + this.random() * (C.W - 460), y = 200 + this.random() * (C.H - 400);
      let d = 1e9;
      for (const o of [...this.players, ...this.lanterns, ...this.shells, ...this.holes.filter((h) => h.fixed)]) d = Math.min(d, Math.hypot(o.x - x, o.y - y));
      if (d > bestD) { bestD = d; best = { x, y }; }
    }
    return best;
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
    if (p.air && this.chain.count) this.stats.relights++;
    // Once the shape is there and lit, the wish counts, even if a blast swallows a bomb of it.
    if (this.wish && !this.opening && shows(this.trail(i), this.wish)) this.chain.wish = this.wish;
    b.fuse = this.k.FUSE;
    if (this.opening) this.chain.gift = true;
    this.opening = false;
    this.chain.own = true;
    this.calm = false;
    this.emit('light', { i, x: b.x, y: b.y });
    return true;
  }

  // The trail that would go up with the bomb a tap lights now, in the order it was laid.
  trail(i = 0) {
    const first = this.target(i);
    if (!first) return [];
    const found = [first], left = this.bombs.filter((b) => b !== first && b.fuse < 0), R2 = this.k.RING ** 2;
    for (let n = 0; n < found.length; n++) for (let j = left.length - 1; j >= 0; j--) {
      const b = left[j];
      if ((b.x - found[n].x) ** 2 + (b.y - found[n].y) ** 2 < R2) { found.push(b); left.splice(j, 1); }
    }
    return found.sort((a, b) => a.id - b.id);
  }

  overHole(x, y, lip = C.HOLE_LIP) {
    for (const h of this.holes) {
      const r = this.holeR(h) - lip;
      if (r > 0 && (h.x - x) ** 2 + (h.y - y) ** 2 < r * r) return true;
    }
    return false;
  }

  holeR(h) { return this.crumbling() && h.t > C.DUEL_CRUMBLE - C.HOLE_OPEN ? h.r ?? C.CORE : holeRadius(h, this.t); }

  crumbling() { return this.mode === 'duel' && this.t > C.DUEL_CRUMBLE; }

  // inputs[i] = {a: wanted heading in radians or null, light: boolean}
  step(inputs) {
    const dt = C.DT;
    for (const p of this.players) { p.px = p.x; p.py = p.y; p.pz = p.z; }
    if (this.over) return;
    if (this.offer) { if (!this.quiet) return; this.choose(0); }
    if (this.ready > 0) { this.ready -= dt; if (this.ready <= 0) this.emit('go', {}); return; }
    this.t += dt;

    for (const p of this.players) {
      const inp = { ...inputs[p.i] };
      if (!p.alive) {
        if (this.mode === 'solo' && this.lives > 0 && (p.respawn -= dt) <= 0) this.respawn(p);
        continue;
      }
      if (this.guide && inp.a == null) inp.a = this.along(p);
      if (inp.light) this.light(p.i);
      if (p.shield > 0 && !p.air && !this.opening) p.shield -= dt;
      if (this.opening && this.t > C.OPENING_WAIT) this.opening = false;
      if (p.air) this.fly(p, inp, dt); else this.run(p, inp, dt);
    }

    this.burn(dt);
    this.feast(dt);
    if (this.holes.length) this.holes = this.holes.filter((h) => this.holeR(h) > 0);
    if (this.mode === 'solo') this.solo(dt); else this.duel();
  }

  run(p, inp, dt) {
    if (inp.a != null) p.a = turnTo(p.a, inp.a, C.TURN * dt);
    p.x = clamp(p.x + Math.cos(p.a) * this.k.SPEED * dt, C.EDGE, C.W - C.EDGE);
    p.y = clamp(p.y + Math.sin(p.a) * this.k.SPEED * dt, C.EDGE, C.H - C.EDGE);
    if (this.overHole(p.x, p.y)) {
      if (p.shield > 0) { this.launch(p, p.a, 1); return; }
      this.die(p, 'walk');
      return;
    }
    if (!this.opening && (p.beat -= dt) <= 0) {
      p.beat += this.k.BEAT;
      const b = {
        id: this.nextId++, owner: p.i, born: this.t, fuse: -1,
        life: this.wish === 'spiral' || this.wish === 'eight' ? C.BOMB_LONG : C.BOMB_LIFE, // big shapes need time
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
    if (inp.a != null) a = turnTo(a, inp.a, this.k.AIR_TURN * dt);
    p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v;
    p.x += (p.vx + (this.wind?.x ?? 0)) * dt; p.y += (p.vy + (this.wind?.y ?? 0)) * dt;
    // The festoon net around the roof bounces you back.
    if (p.x < C.EDGE || p.x > C.W - C.EDGE) { p.x = clamp(p.x, C.EDGE, C.W - C.EDGE); p.vx = -p.vx; this.emit('bounce', { i: p.i, x: p.x, y: p.y }); }
    if (p.y < C.EDGE || p.y > C.H - C.EDGE) { p.y = clamp(p.y, C.EDGE, C.H - C.EDGE); p.vy = -p.vy; this.emit('bounce', { i: p.i, x: p.x, y: p.y }); }
    if (v > 1) p.a = Math.atan2(p.vy, p.vx);
    p.vz -= this.G * dt;
    p.z += p.vz * dt;
    if (p.z <= 0) {
      p.z = 0; p.air = false; p.vx = p.vy = p.vz = 0;
      if (this.overHole(p.x, p.y)) {
        if (p.shield > 0) { this.launch(p, p.a, 1); return; }
        this.die(p, 'land');
        return;
      }
      p.beat = this.k.BEAT;
      this.guide = false;
      this.emit('land', { i: p.i, x: p.x, y: p.y, flight: p.flight });
      p.flight = 0;
    }
  }

  launch(p, a, speed, lift = 1) {
    p.air = true;
    p.vx = Math.cos(a) * this.k.FLY_SPEED * speed;
    p.vy = Math.sin(a) * this.k.FLY_SPEED * speed;
    p.vz = this.VZ * lift * (1 - 0.55 * clamp(p.z / C.Z_MAX, 0, 1)); // no climbing to the moon
    p.a = a;
  }

  burn(dt) {
    let blew = null;
    for (const b of this.bombs) {
      if (b.fuse < 0) {
        if (this.t - b.born > (b.life ?? C.BOMB_LIFE)) { b.fuse = this.k.FUSE; this.calm = false; this.emit('selflight', { x: b.x, y: b.y }); }
      } else if ((b.fuse -= dt) <= 0) (blew ||= []).push(b);
    }
    for (const s of this.shells) if (s.on && s.fuse >= 0 && (s.fuse -= dt) <= 0) { s.on = false; s.back = C.SHELL_BACK; (blew ||= []).push({ id: this.nextId++, x: s.x, y: s.y, owner: -1, big: true }); }
    if (!blew) return;
    // Blasts of the same instant count together, so the order of the players never matters.
    for (const b of blew) b.gone = true;
    for (const p of this.players) if (p.alive) this.hit(p, blew);
    for (const b of blew) this.blast(b);
    this.bombs = this.bombs.filter((b) => !b.gone);
  }

  hit(p, blew) {
    const near = blew.map((b) => ({ b, d: Math.hypot(p.x - b.x, p.y - b.y) })).filter((h) => h.d < (h.b.big ? C.SHELL_RING : this.k.RING)).sort((m, n) => n.d - m.d);
    if (!near.length) return;
    if (!p.air && p.shield <= 0 && near.some((h) => h.d < (h.b.big ? C.SHELL_CORE : this.k.CORE))) { this.die(p, 'core'); return; }
    for (const { b, d } of near) {
      let a = d > 1 ? Math.atan2(p.y - b.y, p.x - b.x) : p.a;
      if (!p.air && p.shield > 0) a = p.a; // protected runners are always thrown forward
      else if (p.air) {
        // In the air you keep part of your swing, so a blast behind you carries you on.
        const v = Math.hypot(p.vx, p.vy) || 1, k = Math.min(1, d / this.k.CORE);
        a = Math.atan2(Math.sin(a) * k + (p.vy / v) * 0.9, Math.cos(a) * k + (p.vx / v) * 0.9);
      }
      p.flight++;
      if (b.big) { this.launch(p, a, C.SHELL_SPEED, C.SHELL_LIFT); this.stats.shells++; } else this.launch(p, a, 1);
      this.emit('launch', { i: p.i, x: p.x, y: p.y, flight: p.flight, big: !!b.big });
    }
  }

  blast(b) {
    const core = b.big ? C.SHELL_CORE : this.k.CORE, ring = b.big ? C.SHELL_RING : this.k.RING;
    for (const o of this.bombs) {
      if (o.gone) continue;
      const d = Math.hypot(o.x - b.x, o.y - b.y);
      if (d < core) { o.gone = true; this.emit('swallow', { x: o.x, y: o.y }); }   // burnt up, pays nothing
      else if (d < ring && o.fuse < 0) o.fuse = this.k.FUSE;
    }
    for (const s of this.shells) if (s.on && s.fuse < 0 && Math.hypot(s.x - b.x, s.y - b.y) < ring) s.fuse = this.k.FUSE;
    this.holes.push({ x: b.x, y: b.y, t: this.t, s: b.id, r: core, stay: this.chain.gift ? 0.8 : C.HOLE_OPEN + (this.act >= C.ACT_WORN ? 2 : 0) });
    if (this.mode === 'solo' && !this.players[0].alive) { this.emit('blast', { x: b.x, y: b.y, n: 1, pay: 0, owner: b.owner, big: b.big }); return; }

    const c = this.chain;
    c.count += b.big ? C.SHELL_LINKS : 1;
    // Only a ride pays well: a blast you watch from the ground or after a single hop is worth 10, however long the chain.
    const flight = this.players[0].flight;
    const pay = this.mode !== 'solo' ? 0 : flight >= C.RIDE ? Math.round((c.gift ? 2 : 10) * c.count * flight * (this.wind ? C.WIND_PAY : 1)) : 10; // the trail you were given pays little
    c.pot += pay;
    c.best = Math.max(c.best, this.players[0].flight);
    if (!b.big) c.trail.push({ x: b.x, y: b.y, id: b.id });
    this.emit('blast', { x: b.x, y: b.y, n: c.count, pay, owner: b.owner, big: b.big });
    const dr = this.dragon;
    if (dr && Math.hypot(dr.x - b.x, dr.y - b.y) < ring * 0.85) this.burst(dr);
  }

  burst(dr) {
    const hunt = this.twist === 'hunt', pay = C.DRAGON_PAY * (1 + dr.eaten) * Math.max(1, this.players[0].flight) * (hunt ? C.HUNT_PAY : 1);
    this.chain.pot += pay;
    this.applause = Math.min(100, this.applause + C.DRAGON_APPLAUSE);
    this.stats.dragons++;
    this.stats.fullDragon = Math.max(this.stats.fullDragon, dr.eaten);
    this.dragon = null; this.dragonBack = hunt ? C.HUNT_BACK : C.DRAGON_BACK;
    this.emit('burst', { x: dr.x, y: dr.y, pay, eaten: dr.eaten, path: dr.path });
  }

  // The paper dragon follows the smell of powder and bites holes into your trail.
  feast(dt) {
    if (this.mode !== 'solo' || (this.act < C.ACT_DRAGON && this.twist !== 'hunt') || this.over) return;
    const speed = C.DRAGON_SPEED * (this.twist === 'hunt' ? C.HUNT_SPEED : 1);
    let d = this.dragon;
    if (!d) {
      if ((this.dragonBack -= dt) > 0) return;
      const p = this.players[0], x = p.x > C.W / 2 ? 40 : C.W - 40, y = 140 + this.random() * (C.H - 280);
      d = this.dragon = { x, y, a: x < C.W / 2 ? 0 : Math.PI, eaten: 0, path: [] };
      this.emit('dragon', { x, y });
    }
    let goal = null, gd = Infinity;
    for (const b of this.bombs) if (b.fuse < 0) { const e = (b.x - d.x) ** 2 + (b.y - d.y) ** 2; if (e < gd) { gd = e; goal = b; } }
    if (gd < C.DRAGON_BITE ** 2) {
      this.bombs = this.bombs.filter((b) => b !== goal);
      d.eaten++;
      this.emit('eat', { x: goal.x, y: goal.y, eaten: d.eaten });
    }
    const to = goal ?? { x: C.W / 2 + Math.cos(this.t * 0.7) * 300, y: C.H / 2 + Math.sin(this.t * 0.7) * 180 };
    d.a = turnTo(d.a, Math.atan2(to.y - d.y, to.x - d.x), 3.2 * dt);
    d.x += Math.cos(d.a) * speed * dt; d.y += Math.sin(d.a) * speed * dt;
    const last = d.path[0];
    if (!last || Math.hypot(last.x - d.x, last.y - d.y) > 14) { d.path.unshift({ x: d.x, y: d.y }); d.path.length = Math.min(d.path.length, 10 + d.eaten * 2); }
  }

  die(p, cause) {
    p.alive = false; p.cause = cause; p.diedAt = this.t; p.respawn = C.RESPAWN; p.air = false; p.z = 0;
    const lost = this.chain.pot;
    this.emit('die', { i: p.i, x: p.x, y: p.y, cause, lost });
    if (this.mode !== 'solo') return;
    this.lives--;
    this.stats.deaths++;
    this.chain = newChain();
    this.bombs = [];
    this.opening = false;
    for (const s of this.shells) s.fuse = -1;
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
    Object.assign(p, newPlayer(p.i, best.x, best.y, a, this.k.BEAT));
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
        this.stats.lanterns++;
        this.chain.pot += C.LANTERN_PAY * p.flight;
        this.chain.best = Math.max(this.chain.best, p.flight);
        this.applause = Math.min(100, this.applause + C.LANTERN_APPLAUSE);
        this.emit('lantern', { x: l.x, y: l.y, pay: C.LANTERN_PAY * p.flight, flight: p.flight });
      }
    }
    if (this.later && !this.opening && p.alive && !p.air && !this.chain.count && !this.burning()) { this.setTwist(this.later); this.later = null; }
    const shells = this.twist === 'shells' ? 3 : this.twist === 'lanterns' ? 0 : this.act >= C.ACT_SHELL ? 1 : 0;
    while (this.shells.length < shells) this.shells.push({ id: this.nextId++, x: -999, y: -999, on: false, back: 0.4, fuse: -1 });
    this.restock(dt);
    if (this.chain.count && p.alive && !p.air && !this.burning()) this.bank();
    if (!this.calm && p.alive && !p.air) { // while you fly, the crowd holds its breath
      this.applause -= (C.DRAIN + C.DRAIN_ACT * (this.act - 1) + C.DRAIN_GROWTH * this.t) * (this.twist === 'rush' ? C.RUSH_DRAIN : 1) * dt;
      if (this.applause <= 0) { this.applause = 0; this.finish('bored'); }
    }
  }

  burning() { return this.bombs.some((b) => b.fuse >= 0) || this.shells.some((s) => s.on && s.fuse >= 0); }

  restock(dt) {
    for (const s of this.shells) if (!s.on && (s.back -= dt) <= 0) {
      Object.assign(s, this.mode === 'duel' ? {} : this.placeShell(), { on: true, fuse: -1 });
      this.emit('shell', { x: s.x, y: s.y });
    }
  }

  // The chain is over and you stand safely: the pot is yours.
  bank() {
    const c = this.chain;
    const trail = c.trail.slice().sort((a, b) => a.id - b.id);
    const figure = c.wish === this.wish && this.wish || shows(trail, this.wish) ? this.wish : classify(trail);
    let factor = 1, cheer = 0;
    const s = this.stats;
    const mine = !c.gift;       // the opening is a present and reaches no goals
    if (mine && figure !== 'spark' && !s.figures.includes(figure)) s.figures.push(figure);
    const granted = c.own && c.best >= C.RIDE && figure === this.wish;
    if (granted) { factor = this.twist === 'shafts' ? C.SHAFT_WISH : C.WISH; cheer = C.WISH_APPLAUSE; if (mine) { s.wishes++; if (!s.granted.includes(figure)) s.granted.push(figure); } }
    if (!c.own) factor = C.SELF_LIT; // nobody claps for a trail that went off by itself
    const pay = Math.round(c.pot * factor);
    this.score += pay;
    cheer = Math.min(C.GAIN_MAX, cheer + C.APPLAUSE_GAIN * Math.sqrt(pay / 10) / (1 + 0.3 * (this.act - 1)));
    this.applause = Math.min(100, this.applause + cheer);
    if (mine) s.bestChain = Math.max(s.bestChain, c.count);
    if (mine) s.bestFlight = Math.max(s.bestFlight, c.best);
    if (mine && pay > s.bestPot) { s.bestPot = pay; s.bestFigure = figure; s.bestTrail = trail; }
    this.emit('bank', { pay, factor, own: c.own, granted, figure, trail, count: c.count, flight: c.best, cheer });
    this.chain = newChain();
    if (c.own && c.best >= C.RIDE) { this.emit('ride', { rides: ++this.rides }); if (this.rides >= C.RIDES) this.nextAct(); }
    if (granted) this.newWish();
  }

  newWish() {
    const pool = WISHES[Math.min(this.act, WISHES.length) - 1].filter((f) => f !== this.wish);
    this.wish = pool[Math.floor(this.random() * pool.length)];
    this.emit('wish', { figure: this.wish });
  }

  nextAct() {
    this.act++;
    this.stats.act = this.act;
    if (!this.stats.deaths) this.stats.clean = this.act;
    this.rides = 0;
    this.applause = Math.min(100, this.applause + C.ACT_APPLAUSE);
    const life = this.lives < C.LIVES;
    if (life) this.lives++;
    this.emit('act', { act: this.act, life });
    if (this.act < C.ACT_CHOICE) return;
    // Two programmes you have seen least often in this run, never the one that just ended.
    const seen = (w) => this.stats.twists.filter((x) => x === w).length;
    const pool = TWISTS.filter((w) => w !== this.twist).map((w) => ({ w, n: seen(w) + this.random() * 0.9 })).sort((a, b) => a.n - b.n);
    this.offer = [pool[0].w, pool[1].w];
    this.emit('offer', { offer: this.offer });
  }

  choose(i) {
    if (!this.offer) return;
    const w = this.offer[i];
    this.offer = null;
    this.setTwist(w);
  }

  setTwist(w) {
    const p = this.players[0];
    this.twist = w;
    this.stats.twists.push(w);
    p.shield = C.SHIELD;
    this.k = { ...this.k, FUSE: (POWDERS[this.powder].FUSE ?? C.FUSE) * (w === 'rush' ? C.RUSH_FUSE : 1) };
    const blow = this.random() * TAU;
    this.wind = w === 'wind' ? { x: Math.cos(blow) * C.WIND, y: Math.sin(blow) * C.WIND } : null;
    this.holes = this.holes.filter((h) => !h.fixed);
    const lanterns = w === 'lanterns' ? 5 : w === 'shells' ? 1 : C.LANTERNS;
    this.lanterns.length = Math.min(this.lanterns.length, lanterns);
    while (this.lanterns.length < lanterns) this.lanterns.push(this.placeLantern());
    this.shells.length = Math.min(this.shells.length, w === 'shells' ? 3 : w === 'lanterns' ? 0 : 1);
    if (w === 'hunt') { this.dragon = null; this.dragonBack = 0.8; }
    if (w === 'shafts') {
      const away = [p, ...this.shells.filter((s) => s.on)];
      for (let n = 0; n < C.SHAFTS; n++) {
        let best = null, bd = -1;
        for (let k = 0; k < 24; k++) {
          const x = 210 + this.random() * (C.W - 420), y = 190 + this.random() * (C.H - 380);
          const d = Math.min(...away.map((o) => Math.hypot(o.x - x, o.y - y)));
          if (d > bd) { bd = d; best = { x, y }; }
        }
        const h = { ...best, t: this.t, s: 900 + n, r: C.SHAFT_R, fixed: true };
        away.push(h); this.holes.push(h);
      }
      this.bombs = this.bombs.filter((b) => !this.overHole(b.x, b.y));
    }
    this.emit('twist', { twist: w });
  }

  finish(reason) {
    this.over = { reason };
    this.emit('over', { reason });
  }

  duel() {
    this.restock(C.DT);
    if (!this.burning() && this.chain.count) {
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

const DEG = Math.PI / 180;
// How far each shape has to turn. Meant for a hand on a phone, not for a pair of compasses.
const TURNS = { arc: 70, ring: 250, spiral: 400, eight: 150, wave: 170 };

function turning(pts) {
  let left = 0, right = 0;
  for (let i = 2; i < pts.length; i++) {
    const a = Math.atan2(pts[i - 1].y - pts[i - 2].y, pts[i - 1].x - pts[i - 2].x);
    const b = Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x);
    const d = wrap(b - a) / DEG;
    if (d > 0) right += d; else left -= d;
  }
  return { net: Math.abs(right - left), all: right + left, less: Math.min(left, right) };
}

// Names the shape of a trail. The points are in the order they were laid.
export function classify(pts) {
  if (pts.length < C.FIGURE_MIN) return 'spark';
  const { net, all, less } = turning(pts);
  if (less > TURNS.eight && crosses(pts)) return 'eight';
  if (net > TURNS.spiral) return 'spiral';
  if (net > TURNS.ring) return 'ring';
  if (all > TURNS.wave && net < all * 0.62) return 'wave';
  if (net > TURNS.arc) return 'arc';
  return 'line';
}

// How much of the wanted shape the end of this trail already has, from 0 to 1.
export function progress(pts, figure) {
  let best = 0;
  for (let i = 0; i + 3 <= pts.length; i++) {
    const { net, all, less } = turning(pts.slice(i));
    const part = figure === 'eight' ? (Math.min(1, all / 2 / TURNS.eight) + Math.min(1, less / TURNS.eight)) / 2
      : figure === 'wave' ? Math.min(1, all / TURNS.wave) * (net < all * 0.62 ? 1 : 0.6) : net / TURNS[figure];
    best = Math.max(best, Math.min(part, (pts.length - i) / C.FIGURE_MIN));
  }
  return Math.min(1, best);
}

// Is the wanted shape somewhere in this trail? A ring stays a ring when a crooked tail hangs on it.
export function shows(pts, figure) {
  for (let i = 0; i + C.FIGURE_MIN <= pts.length; i++) for (let j = pts.length; j - i >= C.FIGURE_MIN; j--) if (classify(pts.slice(i, j)) === figure) return true;
  return false;
}

function crosses(p) {
  const side = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  for (let i = 1; i < p.length; i++) for (let j = i + 2; j < p.length; j++) {
    const a = p[i - 1], b = p[i], c = p[j - 1], d = p[j];
    if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
  }
  return false;
}
