// For playtests: freezes the clock of the real page, then plays it stretch by stretch with real pointer and key events.
// In the console: await import('/freeze.js'); await H.ready(); H.go([[1.5, 1000, 400], [0.5, 1000, 400, 1]])
let cb = null, now = 0;
const real = window.requestAnimationFrame.bind(window);
window.requestAnimationFrame = (f) => { if (f.name !== 'frame') return real(f); cb = f; return 1; }; // only the game's own loop is held
const stage = document.getElementById('stage');
const send = (type, x, y, extra = {}) => (type === 'pointerdown' ? stage : window).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, movementX: 1, pointerType: 'mouse', pointerId: 1, ...extra }));
const H = window.H = {
  log: [], last: '', send,
  key(code, down = true) { window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true })); },
  ready: () => new Promise((ok) => { const w = () => (cb ? (now = performance.now() + 50, ok('frozen')) : real(w)); w(); }),
  frame(ms = 1000 / 60) { now += ms; const f = cb; cb = null; f(now); },
  run(secs) { for (let i = 0; i < Math.round(secs * 60); i++) { H.frame(); H.note(); } },
  // Plays on without drawing until f(game) is true, then draws one frame.
  until(f, max = 90) {
    const v = powderTrail.view, draw = v.render;
    H.log = [];
    v.render = (g, a, dt) => { v.time += dt; };
    try { for (let n = 0; n < max * 60 && !f(powderTrail.game) && !powderTrail.screen; n++) { H.frame(); H.note(); } } finally { v.render = draw; }
    H.frame();
    return H.state();
  },
  // moves: [[seconds, roofX, roofY, tap?], ...]
  go(moves) {
    H.log = [];
    for (const [s, x, y, tap] of moves) {
      const p = powderTrail.view.toScreen(x, y);
      send('pointermove', ...p);
      if (tap) { send('pointerdown', ...p); send('pointerup', ...p); }
      H.run(s);
    }
    return H.state();
  },
  note() {
    const c = document.getElementById('caption'), s = c.classList.contains('on') ? c.textContent : '';
    if (s && s !== H.last) H.log.push(powderTrail.game.t.toFixed(1) + ': ' + s);
    H.last = s;
  },
  state() {
    const g = powderTrail.game, p = g.players[0], r = Math.round;
    return JSON.stringify({ scr: powderTrail.screen, t: +g.t.toFixed(1), p: [r(p.x), r(p.y)], air: p.air, fl: p.flight, app: r(g.applause), lives: g.lives, score: g.score, pot: g.chain.pot, best: g.stats.bestFlight,
      bombs: g.bombs.map((b) => `${r(b.x)} ${r(b.y)}${b.fuse >= 0 ? '*' : ''}`).join(', '), holes: g.holes.map((h) => `${r(h.x)} ${r(h.y)}`).join(', '), lan: g.lanterns.filter((l) => l.on).map((l) => `${r(l.x)} ${r(l.y)}`).join(', '), log: H.log });
  },
};
