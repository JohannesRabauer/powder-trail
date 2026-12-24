// Bots of different skill, used by the tests and by tools/balance.mjs.
import { Game, C, rng, shows } from '../public/js/rules.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const EDGE = 70;

// Would running this way for `secs` be survivable, and where do we end up?
function safeRun(g, i, a, secs) {
  const p = g.players[i];
  let x = p.x, y = p.y, h = p.a, wall = false;
  for (let t = 0; t < secs; t += 0.05) {
    h += Math.max(-C.TURN * 0.05, Math.min(C.TURN * 0.05, wrap(a - h)));
    x += Math.cos(h) * g.k.SPEED * 0.05; y += Math.sin(h) * g.k.SPEED * 0.05;
    if (x < C.EDGE || y < C.EDGE || x > C.W - C.EDGE || y > C.H - C.EDGE) wall = true;
    if (g.overHole(x, y, -14)) return { t, wall };
    for (const b of g.bombs) if (b.fuse >= 0 && Math.hypot(b.x - x, b.y - y) < g.k.CORE + 12) return { t: t + 0.3, wall };
    for (const b of g.shells) if (b.on && b.fuse >= 0 && Math.hypot(b.x - x, b.y - y) < C.SHELL_CORE + 12) return { t: t + 0.3, wall };
  }
  return { t: secs, wall };
}

function steerClear(g, i, want, secs = 0.8) {
  let best = want, bs = -1e9;
  for (let k = 0; k < 16; k++) {
    const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
    const r = safeRun(g, i, want + off, secs);
    const s = r.t * 10 - Math.abs(off) * 0.8 - (r.wall ? 2 : 0);
    if (s > bs) { bs = s; best = want + off; }
  }
  return best;
}

// Steers in the air so that the landing spot is floor, not a hole.
function airSteer(g, i, want) {
  const p = g.players[i];
  let best = want, bs = -1e9;
  for (let k = 0; k < 9; k++) {
    const a = want + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.7;
    const c = g.clone();
    let n = 0;
    while (c.players[i].alive && c.players[i].air && n++ < 150) c.step(g.mode === 'duel' ? [{ a }, { a }] : [{ a }]);
    const q = c.players[i];
    const s = (q.alive ? 100 : 0) + (c.chain.pot - g.chain.pot) * 0.02 - k * 0.5 - (c.overHole(q.x, q.y, -30) ? 10 : 0);
    if (s > bs) { bs = s; best = a; }
  }
  return best;
}

// Someone's first run: runs from corner to corner, looks ahead only a little, taps now and then.
export function beginner(seed) {
  const r = rng(seed ^ 77);
  let goal = null, tap = 2 + r() * 3, a = 0, think = 0;
  return (g) => {
    const p = g.players[0];
    think -= C.DT; tap -= C.DT;
    if (!goal || Math.hypot(goal.x - p.x, goal.y - p.y) < 80) goal = { x: 100 + r() * (C.W - 200), y: 100 + r() * (C.H - 200) };
    if (think <= 0) {
      think = 0.3;
      a = Math.atan2(goal.y - p.y, goal.x - p.x);
      if (r() < 0.85) a = steerClear(g, 0, a, 0.5);
    }
    const light = tap <= 0;
    if (light) tap = 1.5 + r() * 4;
    return [{ a, light }];
  };
}

// Has understood the hint: runs loops of a rough size, comes back to the trail and taps there.
// No look-ahead beyond a glance, slow reactions, and it only steers roughly along the trail in flight.
export function learner(seed) {
  const r = rng(seed ^ 4242);
  let think = 0, a = null, spin = 1, size = 1, wait = 0.8 + r();
  return (g) => {
    const p = g.players[0];
    let light = false;
    wait -= C.DT;
    if ((think -= C.DT) <= 0) {
      think = 0.22;
      const busy = g.burning();
      if (g.opening) { a = null; light = wait <= 0; if (light) wait = 3; } else if (p.air || busy) {
        // follow the next bomb that is about to go off
        const next = g.bombs.filter((b) => b.fuse >= 0).sort((m, n) => n.fuse - m.fuse)[0];
        a = next ? Math.atan2(next.y - p.y, next.x - p.x) : null;
        if (!p.air) a = steerClear(g, 0, a ?? p.a, 0.5);
      } else {
        a = steerClear(g, 0, roam(p, { spin, wide: size, eight: false, side: 1 }) + (r() - 0.5) * 0.3, 0.6);
        const b = g.target(0), d = b ? Math.hypot(b.x - p.x - Math.cos(p.a) * 41, b.y - p.y - Math.sin(p.a) * 41) : 0;
        const old = g.bombs.filter((o) => Math.hypot(o.x - p.x, o.y - p.y) < 170 && g.t - o.born > 4).length;
        if (wait <= 0 && b && d > g.k.CORE + 6 && d < g.k.RING - 10 && (old || g.bombs.length > 17)) { light = true; wait = 2; size = 0.6 + r() * 0.5; if (r() < 0.4) spin = -spin; }
      }
    }
    return [{ a, light }];
  };
}

// The dull plan from the brief: walk straight, light the tail, repeat. Dodges holes well.
export function straight() {
  let a = 0, think = 0, dir = 0, wait = 0;
  return (g) => {
    const p = g.players[0];
    let light = false;
    if ((think -= C.DT) <= 0) {
      think = 0.08;
      const nx = p.x + Math.cos(dir) * 190, ny = p.y + Math.sin(dir) * 190;
      if (!p.air && (nx < EDGE || nx > C.W - EDGE || ny < EDGE || ny > C.H - EDGE)) {
        const b = g.target(0);
        light = g.bombs.length >= 3 && !g.burning() && Math.hypot(b.x - p.x, b.y - p.y) > 40;
        if (light) wait = 0.5; // keep going straight until the blast has thrown us
      }
      wait -= 0.08;
      if (!p.air && wait <= 0 && !light && !g.burning() && (nx < EDGE || nx > C.W - EDGE || ny < EDGE || ny > C.H - EDGE)) {
        // pick the longest free straight
        let bl = -1;
        for (let k = 0; k < 24; k++) {
          const d = (k / 24) * Math.PI * 2;
          let x = p.x, y = p.y, l = 0;
          while (x > EDGE && y > EDGE && x < C.W - EDGE && y < C.H - EDGE && l < 1200 && !g.overHole(x, y, -20)) { x += Math.cos(d) * 25; y += Math.sin(d) * 25; l += 25; }
          if (l > bl) { bl = l; dir = d; }
        }
      }
      a = p.air ? airSteer(g, 0, dir) : steerClear(g, 0, dir);
    }
    return [{ a, light }];
  };
}

// Safe but busier: lays the longest snake it can, then lights it once.
export function snake() {
  let a = 0, think = 0, leg = 1, down = 1;
  return (g) => {
    const p = g.players[0];
    let light = false;
    if ((think -= C.DT) <= 0) {
      think = 0.08;
      if (p.x > C.W - 170) leg = -1; if (p.x < 170) leg = 1;
      if (p.y > C.H - 130) down = -1; if (p.y < 130) down = 1;
      const want = Math.atan2(down * 0.45, leg);
      a = p.air ? airSteer(g, 0, want) : steerClear(g, 0, want);
      light = g.bombs.length >= 18 && !g.burning();
    }
    return [{ a, light }];
  };
}

// Runs in tight circles to pile up bombs, then steps out and lights the knot.
export function knot() {
  let think = 0, a = 0;
  return (g) => {
    const p = g.players[0];
    let light = false;
    if ((think -= C.DT) <= 0) {
      think = 0.08;
      const want = g.bombs.length < 16 ? p.a + 0.22 : Math.atan2(C.H / 2 - p.y, C.W / 2 - p.x);
      a = p.air ? airSteer(g, 0, want) : steerClear(g, 0, want);
      light = g.bombs.length >= 18 && !g.burning();
    }
    return [{ a, light }];
  };
}

// Never lights anything, only stays alive.
export function pacifist() {
  let think = 0, a = 0;
  return (g) => {
    const p = g.players[0];
    if ((think -= C.DT) <= 0) {
      think = 0.08;
      const want = Math.atan2(C.H / 2 - p.y, C.W / 2 - p.x) + 1.4;
      a = p.air ? airSteer(g, 0, want) : steerClear(g, 0, want);
    }
    return [{ a, light: false }];
  };
}

// Knows the twist: lays loops and eights, comes back to its own trail, lights it there and rides.
// Thinks ahead by playing candidate moves on a copy of the game.
export function rider(seed = 1) {
  const r = rng(seed ^ 991);
  let think = 0, a = 0, plan = { spin: r() < 0.5 ? 1 : -1, wide: 1, eight: false, side: 1 }, lag = 0;
  return (g) => {
    const p = g.players[0];
    let light = false;
    if (p.alive && (think -= C.DT) <= 0) {
      think = 0.1;
      const burning = g.burning();
      if (plan.eight && Math.abs(p.x - C.W / 2) < 30 && (lag -= 0.1) <= 0) { plan.side = -plan.side; plan.spin = -plan.spin; lag = 2; }
      const ways = [plan, { ...plan, spin: -plan.spin }];
      if (p.air || burning) {
        // Riding: compare circling either way and fixed headings.
        let best = -1e9;
        for (const w of [...ways, 0, 0.9, -0.9, 1.8, -1.8, 3]) {
          const base = p.a;
          const pol = typeof w === 'number' ? () => base + w : (q) => roam(q, w);
          const v = value(g, pol, false);
          if (v > best) { best = v; a = pol(p); }
        }
      } else {
        a = steerClear(g, 0, roam(p, plan));
        if (g.bombs.length >= 8) {
          const v = value(g, (q) => roam(q, plan), true);
          const old = Math.max(...g.bombs.map((b) => g.t - b.born));
          const hope = old > C.BOMB_LIFE - 1 ? 150 : g.applause < 25 ? 400 : 5500 - Math.max(0, old - 8) * 1200;
          if (v > hope) {
            light = true;
            const eight = !plan.eight && r() < 0.7;
            plan = { spin: r() < 0.5 ? 1 : -1, wide: 0.75 + r() * 0.4, eight, side: p.x > C.W / 2 ? 1 : -1 };
          }
        }
      }
    }
    return [{ a, light }];
  };
}

// Heading for a loop around the middle of the roof, or around one half of it for an eight.
function roam(p, { spin, wide, eight, side }) {
  const cx = C.W / 2 + (eight ? side * 260 : 0), rx = eight ? 210 : 350 * wide, ry = eight ? 200 : 230 * wide;
  const dx = (p.x - cx) / rx, dy = (p.y - C.H / 2) / ry, r = Math.hypot(dx, dy) || 0.01;
  const pull = Math.max(-1.2, Math.min(1.2, (r - 1) * 2.2));
  return Math.atan2(dy * ry, dx * rx) + spin * (Math.PI / 2 + pull);
}

// Plays a policy forward until the chain is banked and says what it was worth.
function value(g, policy, light) {
  const c = g.clone();
  const p = c.players[0];
  let a = policy(p);
  c.step([{ a, light }]);
  for (let n = 1; n < 660 && p.alive && !c.over; n++) {
    if (n % 10 === 0) a = policy(p);
    c.step([{ a }]);
    if (!p.air && !c.chain.count && !c.burning()) break;
  }
  return (p.alive ? 0 : -4000) + (c.score - g.score) + (c.over ? -2000 : 0);
}

export function play(makeBot, seed, { maxT = 400, powder = 'black', twist = null } = {}) {
  const g = new Game({ seed, powder, twist, opening: true });
  const bot = makeBot(seed);
  const causes = {}, marks = [];
  while (!g.over && g.t < maxT) {
    if (g.offer) g.choose(seed % 2);
    g.step(bot(g));
    for (const e of g.takeEvents()) if (e.type === 'die') causes[e.cause] = (causes[e.cause] || 0) + 1; else if (e.type === 'act') marks.push(Math.round(g.t));
  }
  return { t: g.t, score: g.score, over: g.over?.reason ?? 'timeout', causes, ...g.stats, acts: marks };
}

// For two-player rounds: circles near the rival and lights when the rival stands in a ring.
export function duelist(i, seed) {
  const r = rng(seed * 31 + i);
  let think = 0, a = 0, spin = r() < 0.5 ? 1 : -1, tap = 1;
  return (g) => {
    const p = g.players[i], q = g.players[1 - i];
    let light = false;
    tap -= C.DT;
    if ((think -= C.DT) <= 0) {
      think = 0.12;
      // cut across the rival's path, but never share a core with them
      const gap = Math.hypot(q.x - p.x, q.y - p.y);
      const want = Math.atan2(q.y - p.y, q.x - p.x) + spin * (gap > 330 ? 0.5 : gap > 190 ? 1.5 : 2.4);
      a = p.air ? airSteer(g, i, want) : steerClear(g, i, want, 0.6);
      const b = g.target(i);
      const px = p.x + Math.cos(p.a) * 41, py = p.y + Math.sin(p.a) * 41;
      if (tap <= 0 && b && (p.air || Math.hypot(b.x - px, b.y - py) > C.CORE + 6) && (Math.hypot(b.x - q.x, b.y - q.y) < C.RING || r() < 0.04)) { light = true; tap = 1; if (r() < 0.4) spin = -spin; }
    }
    return { a, light };
  };
}

export function playDuel(seed) {
  const g = new Game({ mode: 'duel', seed });
  const bots = [duelist(0, seed), duelist(1, seed)];
  while (!g.over && g.t < 200) g.step([bots[0](g), bots[1](g)]);
  return { t: g.t, winner: g.over?.winner, cause: g.over?.reason };
}

// How a hand draws a shape: steers along it with lag and wobble, nothing else. Returns the seconds until the shape is there,
// or null when the oldest bombs went off before.
export function draws(figure, seed, wobble = 0.35) {
  const g = new Game({ seed }), r = rng(seed * 13 + 5), p = g.players[0], side = r() < 0.5 ? 1 : -1;
  g.lanterns = []; g.wish = figure;
  Object.assign(p, { x: C.W * 0.5, y: C.H * (figure === 'eight' ? 0.5 : 0.5 + side * 0.33), a: 0 });
  let think = 0, a = 0, turned = 0;
  while (g.t < C.BOMB_LONG + 1) {
    if ((think -= C.DT) <= 0) {
      think = 0.2;
      const size = 1 + (r() - 0.5) * 0.3;
      if (figure === 'eight') { const s = turned < 360 ? 1 : -1; a = p.a + s * 0.2 * C.SPEED / (150 * size); } else a = p.a - side * 0.2 * C.SPEED / (Math.max(110, 260 - turned * 0.32) * size);
      turned += Math.abs(wrap(a - p.a)) * 180 / Math.PI;
      a += (r() - 0.5) * wobble;
    }
    g.step([{ a }]);
    if (g.burning() || !p.alive) return null;
    if (shows(g.trail(0), figure)) return g.t;
  }
  return null;
}

export const median = (v) => v.slice().sort((a, b) => a - b)[v.length >> 1];
