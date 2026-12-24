// For layout checks: await import('/audit.js'); A() lists everything clipped, too small or outside the window.
window.A = () => {
  const bad = [], card = [...document.querySelectorAll('.screen')].find((s) => !s.hidden), W = innerWidth, H = innerHeight;
  if (card && card.scrollHeight > card.clientHeight + 1) bad.push(`card scrolls ${card.scrollHeight - card.clientHeight}px`);
  const roots = [card, document.getElementById('hud'), document.getElementById('caption')].filter((r) => r && !r.hidden && (r.id !== 'caption' || r.classList.contains('on')));
  for (const r of roots) for (const e of [r, ...r.querySelectorAll('*')]) {
    const b = e.getBoundingClientRect();
    if (!b.width || e.closest('svg') && e.tagName !== 'svg') continue;
    const name = e.id || e.className || e.tagName;
    if (b.left < -1 || b.right > W + 1 || r.id !== card?.id && (b.top < -1 || b.bottom > H + 1)) bad.push(`${name} outside`);
    if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline' && e.tagName !== 'svg') bad.push(`${name} clipped ${e.scrollWidth}>${e.clientWidth}`);
    if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14) bad.push(`${name} small text`);
  }
  const hud = document.getElementById('hud');
  if (!hud.hidden) { const c = [...hud.querySelectorAll('.scorebox,.applause,#wish,#acts,.tools,.side')].map((e) => [e.id || e.className, e.getBoundingClientRect()]).filter(([, b]) => b.width); for (let i = 0; i < c.length; i++) for (let j = 0; j < i; j++) { const [m, a] = c[i], [n, b] = c[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(`${m} over ${n}`); } }
  return bad;
};
// Walks through every card in both languages. The clock must be frozen (freeze.js).
window.AA = () => {
  const out = {}, $ = (id) => document.getElementById(id), note = (n) => { const b = A(); if (b.length) out[n] = b; };
  for (const l of ['de', 'en']) {
    const menu = () => document.querySelector('#pauseScreen .toMenu').click();
    document.querySelector(`[data-lang=${l}]`).click(); note(l + ' home');
    for (const [b, n] of [['goalsBtn', 'goals'], ['helpBtn', 'help'], ['duelBtn', 'duelIntro']]) { $(b).click(); note(`${l} ${n}`); menu(); }
    $('soloBtn').click(); H.run(0.6); note(l + ' hint'); const g = powderTrail.game;
    g.score = 1234560; g.act = 11; g.wish = 'eight'; H.run(0.1); note(l + ' hud');
    g.opening = false; g.bombs = []; g.act = 3; g.nextAct(); H.run(1.4); note(l + ' offer'); if (powderTrail.screen !== 'offerScreen') out[l + ' no offer'] = 1;
    H.run(0.6); $('picks').firstElementChild.click(); H.run(0.6); note(l + ' twist'); H.key('KeyP'); note(l + ' pause'); H.key('KeyP');
    g.stats.bestFigure = 'eight'; g.stats.bestPot = 20000; g.stats.bestTrail = Array.from({ length: 14 }, (_, i) => ({ x: 640 + Math.sin(i / 2) * 300, y: 400 + Math.sin(i) * 150, id: i })); g.lives = 1; g.die(g.players[0], 'land'); H.run(1.2); note(l + ' result');
    menu(); $('duelBtn').click(); $('duelStart').click(); H.run(2); note(l + ' duel'); menu();
  }
  return JSON.stringify(out);
};
