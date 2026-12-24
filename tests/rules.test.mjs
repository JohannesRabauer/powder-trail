import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, C, POWDERS, TWISTS, WISHES, classify, progress, shows, holeRadius } from '../public/js/rules.js';
import { draws } from './bots.mjs';

const run = (g, secs, input = [{}]) => { for (let i = 0; i < Math.round(secs / C.DT); i++) g.step(input); };
const bomb = (g, x, y, extra = {}) => { const b = { id: g.nextId++, owner: 0, born: g.t, fuse: -1, x, y, ...extra }; g.bombs.push(b); return b; };
const quietGame = () => { const g = new Game({ seed: 1 }); g.lanterns = []; return g; };
const place = (g, x, y, a = 0) => Object.assign(g.players[0], { x, y, a, beat: 9 });

test('a bomb drops on every beat, evenly spaced along the way', () => {
  const g = quietGame();
  place(g, 100, 400); g.players[0].beat = C.BEAT;
  run(g, 2.01);
  assert.equal(g.bombs.length, 4);
  for (let i = 1; i < 4; i++) assert.ok(Math.abs(g.bombs[i].x - g.bombs[i - 1].x - C.SPEED * C.BEAT) < 1);
});

test('one tap lights the nearest bomb and the chain runs along the trail', () => {
  const g = quietGame();
  place(g, 900, 400);
  for (let i = 0; i < 6; i++) bomb(g, 200 + i * 100, 400);
  const near = g.target(0);
  assert.equal(near.x, 700);
  g.step([{ light: true }]);
  assert.equal(g.bombs.filter((b) => b.fuse >= 0).length, 1);
  run(g, C.FUSE * 6 + 0.1);
  assert.equal(g.bombs.length, 0);
  assert.equal(g.stats.bestChain, 6);
  assert.equal(g.stats.bestPot, 6 * 10); // nobody rode it
});

test('the core kills', () => {
  const g = quietGame();
  place(g, 600, 400);
  bomb(g, 600 + C.SPEED * C.FUSE, 400, { fuse: C.FUSE });
  run(g, 0.3);
  assert.equal(g.lives, C.LIVES - 1);
  assert.equal(g.players[0].cause, 'core');
});

test('the ring throws you away from the blast', () => {
  const g = quietGame();
  place(g, 600, 400);
  bomb(g, 550, 400, { fuse: C.FUSE });
  run(g, 0.3);
  const p = g.players[0];
  assert.ok(p.alive && p.air && p.vx > 0);
});

test('a hole kills on foot and closes again after a while', () => {
  const g = quietGame();
  g.holes.push({ x: 700, y: 400, t: 0, s: 1 });
  place(g, 600, 400);
  run(g, 0.6);
  assert.equal(g.players[0].cause, 'walk');
  assert.equal(holeRadius({ t: 0 }, C.HOLE_OPEN + C.HOLE_CLOSE), 0);
  run(g, C.HOLE_OPEN + C.HOLE_CLOSE);
  assert.equal(g.holes.length, 0);
});

test('a throw carries you across a hole, landing in one kills', () => {
  const across = quietGame();
  across.holes.push({ x: 720, y: 400, t: 0, s: 1 });
  place(across, 600, 400);
  bomb(across, 540, 400, { fuse: 0.05 });
  run(across, 0.05 + C.FLY_TIME + 0.1);
  assert.ok(across.players[0].alive && across.players[0].x > 720 + C.CORE);

  const into = quietGame();
  into.holes.push({ x: 610 + C.FLY_SPEED * C.FLY_TIME, y: 400, t: 0, s: 1 });
  place(into, 600, 400);
  bomb(into, 540, 400, { fuse: 0.05 });
  run(into, 0.05 + C.FLY_TIME + 0.1);
  assert.equal(into.players[0].cause, 'land');
});

test('blast after blast without landing raises the flight multiplier', () => {
  const g = quietGame();
  place(g, 260, 400);
  for (let i = 0; i < 8; i++) bomb(g, 220 + i * 110, 400);
  g.step([{ light: true }]);
  run(g, 1.2);
  assert.ok(g.players[0].air);
  assert.equal(g.players[0].flight, 5);
  assert.equal(g.chain.pot, 10 + 20 * 2 + 30 * 3 + 40 * 4 + 50 * 5);
});

test('the pot is lost when you fall', () => {
  const g = quietGame();
  place(g, 600, 400);
  g.chain.pot = 500; g.chain.count = 3;
  g.holes.push({ x: 620, y: 400, t: 0, s: 1 });
  g.step([{}]);
  assert.equal(g.score, 0);
  assert.equal(g.chain.pot, 0);
});

test('bombs inside a core burn up without paying', () => {
  const g = quietGame();
  place(g, 1200, 100);
  bomb(g, 300, 400, { fuse: 0.05 }); bomb(g, 330, 400);
  run(g, 1);
  assert.equal(g.stats.bestChain, 1);
});

test('a trail lights itself in the end but then pays little', () => {
  const g = quietGame();
  place(g, 1200, 100);
  bomb(g, 300, 400, { born: -C.BOMB_LIFE });
  g.chain.pot = 0;
  run(g, 1);
  assert.equal(g.score, Math.round(10 * C.SELF_LIT));
});

const ring = Array.from({ length: 14 }, (_, i) => ({ x: 640 + Math.cos(i / 13 * 6.2) * 250, y: 400 + Math.sin(i / 13 * 6.2) * 250, id: i }));
const ride = (g, trail, extra = {}) => { g.chain = { count: trail.length, pot: 1000, best: 5, own: true, gift: false, trail, ...extra }; const s = g.score; g.bank(); return g.score - s; };

test('the shape the crowd wants pays double, any other pays plain', () => {
  const g = quietGame();
  g.wish = 'ring';
  assert.equal(ride(g, ring), 1000 * C.WISH);
  assert.notEqual(g.wish, 'ring');
  g.wish = 'wave';
  assert.equal(ride(g, ring), 1000);
  g.wish = 'ring';
  assert.equal(ride(g, ring, { best: 1 }), 1000, 'a ring you did not ride grants no wish');
});

test('a ring with a crooked tail is still a ring', () => {
  const tail = [[1100, 100], [1000, 180], [1080, 260], [960, 330]].map(([x, y], i) => ({ x, y, id: i - 9 }));
  assert.ok(shows([...tail, ...ring], 'ring'));
  assert.ok(!shows(Array.from({ length: 9 }, (_, i) => ({ x: i * 100, y: 0, id: i })), 'ring'));
  for (const pool of WISHES) assert.ok(!pool.includes('line') && pool.length > 1);
});

test('three landed rides bring the next act and a life back', () => {
  const g = quietGame();
  g.lives = 1;
  for (let i = 0; i < C.RIDES; i++) { assert.equal(g.act, 1); ride(g, ring); }
  assert.equal(g.act, 2); assert.equal(g.rides, 0); assert.equal(g.lives, 2);
  ride(g, ring, { best: 1 });
  assert.equal(g.rides, 0, 'a single hop is no ride');
});

test('one tap at any moment of the opening gives a ride that lands, with every powder', () => {
  for (const powder of Object.keys(POWDERS)) for (const wait of [0.05, 0.5, 1, 1.5, 2, 2.5]) for (const seed of [1, 2]) {
    const g = new Game({ seed, powder, opening: true });
    run(g, wait); g.step([{ light: true }]);
    let bank = null;
    for (let i = 0; i < 900 && !bank; i++) { g.step([{}]); bank = g.takeEvents().find((e) => e.type === 'bank'); }
    assert.ok(bank && bank.flight >= C.RIDE && g.lives === C.LIVES, `${powder} ${wait}: ${bank?.flight}`);
    assert.equal(g.stats.bestFlight, 0, 'the present reaches no goals');
  }
});

test('a big shell waits for a chain and then throws far', () => {
  const g = quietGame();
  place(g, 600, 400);
  g.shells.push({ id: 99, x: 480, y: 400, on: true, back: 0, fuse: -1 });
  assert.equal(g.light(0), false, 'a tap alone does not light it');
  bomb(g, 400, 400, { fuse: 0.01 });
  run(g, C.FUSE + 0.05);
  const p = g.players[0];
  assert.ok(p.air && Math.hypot(p.vx, p.vy) > C.FLY_SPEED * 1.2);
  assert.equal(g.stats.shells, 1);
  assert.equal(g.chain.count, 1 + C.SHELL_LINKS);
  run(g, C.SHELL_BACK + 0.1);
  assert.ok(g.shells[0].on);
});

test('the dragon eats a gap into the trail and bursts in a blast', () => {
  const g = quietGame();
  g.act = C.ACT_DRAGON;
  place(g, 1200, 100);
  for (let i = 0; i < 5; i++) bomb(g, 300 + i * 100, 500);
  g.dragon = { x: 500, y: 470, a: 1.5, eaten: 0, path: [] };
  run(g, 0.2);
  assert.equal(g.dragon.eaten, 1);
  assert.equal(g.bombs.length, 4);
  bomb(g, g.dragon.x + 60, g.dragon.y, { fuse: 0.01 });
  run(g, 0.05);
  assert.equal(g.dragon, null);
  assert.equal(g.stats.dragons, 1);
});

test('the applause waits while you fly', () => {
  const g = quietGame();
  g.calm = false;
  place(g, 600, 400); g.launch(g.players[0], 0, 1);
  const a = g.applause;
  run(g, 0.3);
  assert.equal(g.applause, a);
  run(g, 1);
  assert.ok(g.applause < a);
});

test('trail shapes are told apart', () => {
  const pts = (n, f) => Array.from({ length: n }, (_, i) => { const [x, y] = f(i / (n - 1)); return { x, y, id: i }; });
  const T = Math.PI * 2;
  assert.equal(classify(pts(3, (k) => [k * 300, 0])), 'spark');
  assert.equal(classify(pts(9, (k) => [k * 900, 0])), 'line');
  assert.equal(classify(pts(10, (k) => [Math.cos(k * T * 0.45) * 300, Math.sin(k * T * 0.45) * 300])), 'arc');
  assert.equal(classify(pts(16, (k) => [Math.cos(k * T) * 250, Math.sin(k * T) * 250])), 'ring');
  assert.equal(classify(pts(24, (k) => [Math.cos(k * T * 1.9) * (330 - 200 * k), Math.sin(k * T * 1.9) * (330 - 200 * k)])), 'spiral');
  assert.equal(classify(pts(20, (k) => [k * 1000, Math.sin(k * T * 2) * 170])), 'wave');
  assert.equal(classify(pts(24, (k) => [Math.sin(k * T) * 400, Math.sin(k * T * 2) * 200])), 'eight');
});

test('same seed and inputs give the same game', () => {
  const go = () => { const g = new Game({ seed: 42 }); for (let i = 0; i < 4000; i++) g.step([{ a: Math.sin(i / 90) * 3, light: i % 300 === 0 }]); return JSON.stringify([g.score, g.lives, g.applause, g.players, g.lanterns]); };
  assert.equal(go(), go());
});

test('duel: trails of both players join into one chain', () => {
  const g = new Game({ mode: 'duel', seed: 1 });
  g.ready = 0;
  bomb(g, 600, 700, { owner: 0, fuse: 0.05 }); bomb(g, 700, 700, { owner: 1 }); bomb(g, 800, 700, { owner: 0 });
  run(g, 0.6, [{}, {}]);
  assert.equal(g.holes.length, 3);
});

test('duel: a tap lights only your own bombs, the fall decides, both down is a draw', () => {
  const g = new Game({ mode: 'duel', seed: 1 });
  g.ready = 0;
  bomb(g, 260, 700, { owner: 1 }); const mine = bomb(g, 900, 700, { owner: 0 });
  assert.equal(g.target(0), mine);
  g.die(g.players[1], 'land');
  run(g, C.DUEL_TIE + 0.1, [{}, {}]);
  assert.equal(g.over.winner, 0);

  const d = new Game({ mode: 'duel', seed: 1 });
  d.ready = 0;
  d.die(d.players[0], 'core'); d.die(d.players[1], 'core');
  d.step([{}, {}]);
  assert.equal(d.over.winner, -1);
});

test('duel: holes stop closing after a while, so a round always ends', () => {
  const g = new Game({ mode: 'duel', seed: 1 });
  g.ready = 0; g.t = C.DUEL_CRUMBLE + 0.1;
  const h = { x: 640, y: 700, t: g.t, s: 1 };
  g.holes.push(h);
  g.t += 60;
  assert.equal(g.holeR(h), C.CORE);
});

test('duel: blasts of the same instant do not depend on who comes first', () => {
  const g = new Game({ mode: 'duel', seed: 1 });
  g.ready = 0;
  // each player stands in the core of their own bomb and in the ring of the other
  Object.assign(g.players[0], { x: 600, y: 400, beat: 9 }); Object.assign(g.players[1], { x: 700, y: 400, beat: 9 });
  bomb(g, 590, 400, { owner: 0, fuse: C.DT / 2 }); bomb(g, 710, 400, { owner: 1, fuse: C.DT / 2 });
  g.step([{}, {}]);
  assert.deepEqual(g.players.map((p) => p.cause), ['core', 'core']);
  assert.equal(g.over.winner, -1);
});

test('a hand that lags and wobbles can draw the big shapes and has time left to light it', () => {
  for (const f of ['ring', 'spiral', 'eight']) {
    const times = Array.from({ length: 40 }, (_, i) => draws(f, i + 1, 0.6)).filter(Boolean);
    assert.ok(times.length >= 36, `${f} ${times.length}`);
    assert.ok(times.sort((a, b) => a - b)[times.length >> 1] < (f === 'ring' ? C.BOMB_LIFE : C.BOMB_LONG) - 4, f);
  }
});

test('the picture of the wish fills up as the shape grows', () => {
  let last = 0;
  for (let n = 3; n <= ring.length; n++) { const v = progress(ring.slice(0, n), 'ring'); assert.ok(v >= last && v <= 1); last = v; }
  assert.equal(last, 1);
});

test('a wish that was ready when lit is granted, even if a bomb of it burns up', () => {
  const g = quietGame();
  g.wish = 'ring';
  assert.equal(ride(g, ring.slice(0, 7), { wish: 'ring' }), 1000 * C.WISH);
});

test('from act 4 on the game waits for a choice between two programmes', () => {
  const g = quietGame();
  g.act = 3;
  g.nextAct();
  assert.equal(g.offer.length, 2);
  assert.notEqual(g.offer[0], g.offer[1]);
  const t = g.t; run(g, 0.5); assert.equal(g.t, t);
  const w = g.offer[1];
  g.choose(1);
  assert.equal(g.twist, w);
  run(g, 0.1); assert.ok(g.t > t);
  g.nextAct();
  assert.ok(!g.offer.includes(w), 'never the one that just ended');
});

test('every programme changes the roof and cleans up after itself', () => {
  for (const w of TWISTS) {
    const g = new Game({ seed: 3 });
    g.act = 5; place(g, 640, 400);
    g.setTwist(w); g.step([{}]);
    assert.equal(g.lanterns.length, { lanterns: 5, shells: 1 }[w] ?? 2, w);
    assert.equal(g.shells.length, { lanterns: 0, shells: 3 }[w] ?? 1, w);
    assert.equal(g.holes.filter((h) => h.fixed).length, w === 'shafts' ? C.SHAFTS : 0);
    for (const h of g.holes) assert.ok(Math.hypot(h.x - 640, h.y - 400) > C.SHAFT_R + 60, 'never under your feet');
    assert.equal(!!g.wind, w === 'wind');
    assert.equal(g.k.FUSE < C.FUSE, w === 'rush');
    g.setTwist(w === 'hunt' ? 'wind' : 'hunt'); g.step([{}]);
    assert.ok(!g.holes.some((h) => h.fixed) && g.k.FUSE === C.FUSE && g.lanterns.length === 2);
  }
});

test('the wind carries you, but only in the air', () => {
  const g = quietGame();
  place(g, 600, 400); g.wind = { x: 0, y: 100 };
  run(g, 0.2); assert.ok(Math.abs(g.players[0].y - 400) < 1);
  g.launch(g.players[0], 0, 1); run(g, 0.3);
  assert.ok(Math.abs(g.players[0].y - 430) < 2);
});

test('the first programme of a daily run starts once the opening is over', () => {
  const g = new Game({ seed: 5, opening: true, twist: 'wind' });
  g.step([{}]); assert.equal(g.twist, null);
  g.step([{ light: true }]); run(g, 6);
  assert.equal(g.twist, 'wind');
});
