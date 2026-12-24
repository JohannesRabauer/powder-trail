import { Game, C } from './rules.js';
import { t, num, setLanguage, getLanguage, pickLanguage } from './i18n.js';
import { View, drawPrint } from './draw.js';
import { sfx, unlock, setMuted } from './sound.js';

const $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem('powder-trail:' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('powder-trail:' + k, v); } catch { /* storage blocked: play on */ } },
};
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const view = new View($('stage'), motion.matches);
motion.addEventListener?.('change', (e) => { view.reduced = e.matches; });

let best = Number(store.get('best')) || 0;
let muted = store.get('muted') === '1';
let taught = store.get('taught') === '1';
let screen = 'home';            // home | duelIntro | pauseScreen | result | null while playing
let game, demo = true, acc = 0, last = 0;
let duel = { wins: [0, 0], round: 1, next: 0 };
let result = null;              // what the result card shows, so a language switch can redraw it
let touch = matchMedia('(pointer: coarse)').matches;

const seed = () => (Math.random() * 2 ** 32) >>> 0;
const figureName = (f) => t('figure' + f[0].toUpperCase() + f.slice(1));
const nameOf = (i) => t(i ? 'parasol' : 'hat');

/* ---------- Input ---------- */
const keys = new Set();
const MOVES = [
  { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] },
  { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] },
];
const FIRE = [['Space'], ['Enter', 'NumpadEnter']];
const GAMEKEYS = new Set([...Object.keys(MOVES[0]), ...Object.keys(MOVES[1]), 'Space', 'Enter', 'NumpadEnter']);
let fire = [false, false];
let mouse = null;               // last mouse position while the mouse steers
const fingers = new Map();      // pointerId -> {x, y, ax, ay, side}
let steering = null;            // pointerId of the finger that steers in single player

const playing = () => !demo && !screen && !game.over;

function keyHeading(maps) {
  let x = 0, y = 0;
  for (const m of maps) for (const k in m) if (keys.has(k)) { x += m[k][0]; y += m[k][1]; }
  return x || y ? view.heading(x, y) : null;
}

function headingTo(p, sx, sy) {
  const q = view.toRoof(sx, sy);
  // Close to the pointer you run straight on, instead of spinning on your own bombs.
  return Math.hypot(q.x - p.x, q.y - p.y) < 55 ? null : Math.atan2(q.y - p.y, q.x - p.x);
}

function readInputs() {
  const lit = fire; fire = [false, false];
  if (game.mode === 'solo') {
    const p = game.players[0];
    let a = keyHeading(MOVES);
    const f = fingers.get(steering);
    if (a == null && f) a = headingTo(p, f.x, f.y);
    else if (a == null && mouse) a = headingTo(p, mouse.x, mouse.y);
    return [{ a, light: lit[0] || lit[1] }];
  }
  return [0, 1].map((i) => {
    let a = keyHeading([MOVES[i]]);
    if (a == null) for (const f of fingers.values()) if (f.side === i && Math.hypot(f.x - f.ax, f.y - f.ay) > 9) a = view.heading(f.x - f.ax, f.y - f.ay);
    return { a, light: lit[i] };
  });
}

// Which player does this half of the screen belong to?
const sideOf = (x, y) => (view.tall ? (y > innerHeight / 2 ? 0 : 1) : x < innerWidth / 2 ? 0 : 1);

const stage = $('stage');
stage.addEventListener('pointerdown', (e) => {
  unlock();
  if (!playing()) return;
  e.preventDefault();
  if (e.pointerType === 'mouse') { if (game.mode === 'solo') { mouse = { x: e.clientX, y: e.clientY }; fire[0] = true; } return; }
  touch = true; mouse = null;
  try { stage.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  const x = e.clientX, y = e.clientY;
  fingers.set(e.pointerId, { x, y, ax: x, ay: y, side: sideOf(x, y) });
  if (game.mode === 'solo') { if (steering == null) steering = e.pointerId; else fire[0] = true; }
});
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { if (playing() && game.mode === 'solo') { if (mouse || Math.hypot(e.movementX, e.movementY) > 0) mouse = { x: e.clientX, y: e.clientY }; } return; }
  const f = fingers.get(e.pointerId);
  if (!f) return;
  f.x = e.clientX; f.y = e.clientY;
  // the anchor of a player's thumb trails behind, so turning back needs only a short move
  const d = Math.hypot(f.x - f.ax, f.y - f.ay), max = 38;
  if (d > max) { f.ax = f.x - ((f.x - f.ax) / d) * max; f.ay = f.y - ((f.y - f.ay) / d) * max; }
});
function lift(e, light) {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  fingers.delete(e.pointerId);
  if (game.mode === 'solo') {
    if (e.pointerId !== steering) return;
    steering = fingers.keys().next().value ?? null;
    if (light && playing()) fire[0] = true;
  } else if (light && playing()) fire[f.side] = true;
}
addEventListener('pointerup', (e) => lift(e, true));
addEventListener('pointercancel', (e) => lift(e, false));
stage.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (!screen) e.preventDefault(); }, { passive: false });

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  unlock();
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (e.repeat) return;
    if (!demo && !screen && !game.over) pause(); else if (screen === 'pauseScreen') resume(); else if (screen === 'duelIntro' || screen === 'result') home();
    return;
  }
  if (e.code === 'KeyM' && !e.repeat) { toggleSound(); return; }
  if (e.code === 'KeyR' && !e.repeat && screen === 'result') { restart(); return; }
  if (screen || !GAMEKEYS.has(e.code)) return;
  if (document.activeElement?.closest?.('.tools') && (e.code === 'Enter' || e.code === 'Space')) return;
  e.preventDefault();
  touch = false;
  if (!playing()) return;
  keys.add(e.code);
  if (!FIRE.flat().includes(e.code)) mouse = null;
  if (!e.repeat) FIRE.forEach((f, i) => { if (f.includes(e.code)) fire[i] = true; });
});
addEventListener('keyup', (e) => keys.delete(e.code));
function dropInput() { keys.clear(); fingers.clear(); steering = null; fire = [false, false]; }
addEventListener('blur', () => { dropInput(); if (playing()) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && playing()) pause(); });

/* ---------- Captions and the lessons of the first run ---------- */
let capUntil = 0, capKey = null, clock = 0;
function caption(text, secs, bad = false, key = null) {
  for (const id of ['caption', 'captionFar']) {
    const c = $(id);
    c.textContent = text; c.classList.toggle('bad', bad); c.classList.toggle('on', !!text);
  }
  capUntil = clock + secs; capKey = key;
}
let lesson = 0, lessonT = 0;
function teach(dt) {
  if (taught || game.mode !== 'solo' || demo || game.over) return;
  if (capUntil > clock && !capKey) return; // something more urgent is on display
  const g = game;
  lessonT += dt;
  const steps = [
    ['hintSteer' + (touch ? 'Touch' : 'Keys'), () => lessonT > 3],
    ['hintLight' + (touch ? 'Touch' : 'Keys'), () => g.chain.count > 0 || g.stats.bestChain > 0],
    ['hintRing', () => lessonT > 4.5],
    ['hintLoop', () => g.stats.bestFlight >= 3 || lessonT > 14],
    ['hintMore', () => lessonT > 6],
  ];
  if (lesson < steps.length && steps[lesson][1]()) { lesson++; lessonT = 0; }
  if (lesson >= steps.length) { taught = true; store.set('taught', '1'); caption('', 0); return; }
  if (capKey !== steps[lesson][0]) caption(t(steps[lesson][0]), 1e9, false, steps[lesson][0]);
}

/* ---------- Game flow ---------- */
let shownAt = 0;
function show(id) {
  shownAt = clock;
  screen = id;
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
  $('screens').classList.toggle('open', !!id);
  $('hud').hidden = demo;
  document.body.classList.toggle('facing', !demo && game.mode === 'duel' && touch && view.tall);
  if (id) { dropInput(); $('screens').scrollTop = 0; $(id).querySelector('.main')?.focus({ preventScroll: true, focusVisible: false }); } else document.activeElement?.blur();
}

function begin(mode) {
  unlock();
  demo = false; dropInput(); mouse = null; lesson = 0; lessonT = 0; acc = 0;
  game = new Game({ mode, seed: seed() });
  view.reset(); caption('', 0);
  $('soloHud').hidden = mode !== 'solo'; $('duelHud').hidden = mode !== 'duel';
  show(null); layout(); hud(true);
  if (mode === 'duel') caption(t('duelRound', { n: duel.round }), C.DUEL_READY);
}
const solo = () => begin('solo');
function newDuel() { duel = { wins: [0, 0], round: 1, next: 0 }; begin('duel'); }
const restart = () => (game.mode === 'duel' ? newDuel() : solo());
function pause() { show('pauseScreen'); }
function resume() { unlock(); show(null); acc = 0; }
function home() { startDemo(); show('home'); layout(); texts(); }

// Behind the menu somebody runs in circles until the trail carries them off.
function startDemo() { demo = true; game = new Game({ seed: seed() }); view.reset(); caption('', 0); }
function demoInput() {
  const p = game.players[0], dx = (p.x - C.W / 2) / 390, dy = (p.y - C.H / 2) / 250, r = Math.hypot(dx, dy) || 0.01;
  return [{ a: Math.atan2(dy * 250, dx * 390) + Math.PI / 2 + Math.max(-1.2, Math.min(1.2, (r - 1) * 2.2)) }];
}

function onEvent(e) {
  view.onEvent(e);
  if (e.type === 'over' && demo) return;
  if (demo) return;
  switch (e.type) {
    case 'drop': sfx.drop(e.i); break;
    case 'light': case 'selflight': sfx.light(); break;
    case 'blast': sfx.blast(e.n); break;
    case 'launch': sfx.launch(); break;
    case 'land': sfx.land(); break;
    case 'bounce': sfx.bounce(); break;
    case 'lantern': sfx.lantern(); break;
    case 'go': caption(t('duelGo'), 0.8); break;
    case 'die': {
      sfx.die();
      const why = { core: 'Core', walk: 'Walk', land: 'Land' }[e.cause];
      if (game.mode === 'duel') caption(t('whyDuel' + why, { name: nameOf(e.i) }), 2.5, true);
      else caption(t('why' + why) + (e.lost ? ' ' + t('lost', { n: e.lost }) + '.' : ''), 2.6, true);
      break;
    }
    case 'bank': {
      if (game.mode === 'duel') break;
      sfx.bank(e.count);
      if (e.count < 2) break;
      let text = `${figureName(e.figure)}: +${num(e.pay)}`;
      if (!e.own) text += ', ' + t('selfLit', { n: C.SELF_LIT });
      else if (e.figure !== 'spark' && e.factor > 1) text += ', ' + t('fresh', { n: C.FRESH });
      else if (e.factor < 1) text += ', ' + t('repeat', { n: C.REPEAT });
      caption(text, 2.2);
      break;
    }
    case 'over': finish(e); break;
  }
}

function finish(e) {
  if (game.mode === 'solo') {
    sfx.over();
    const isBest = game.score > best;
    if (isBest) { best = game.score; store.set('best', String(best)); }
    result = { mode: 'solo', reason: e.reason, score: game.score, isBest, stats: game.stats };
    after(e.reason === 'bored' ? 0.7 : 1.3, () => { fillResult(); show('result'); fillResult(); });
    return;
  }
  if (e.winner < 0) after(1.2, () => { caption(t('duelDraw'), 1.6); after(1.7, () => begin('duel')); });
  else {
    duel.wins[e.winner]++;
    hud(true); sfx.win();
    after(1.2, () => {
      if (duel.wins[e.winner] >= C.DUEL_WINS) { result = { mode: 'duel', winner: e.winner, wins: duel.wins }; fillResult(); show('result'); } else {
        caption(t('duelPoint', { name: nameOf(e.winner) }), 1.6);
        after(1.7, () => { duel.round++; begin('duel'); });
      }
    });
  }
}
let timers = [];
const after = (secs, fn) => timers.push({ at: clock + secs, fn, game });

/* ---------- HUD, texts, result ---------- */
let shown = {};
function hud(force) {
  if (demo) return;
  if (force) shown = {};
  const set = (k, v, fn) => { if (shown[k] !== v) { shown[k] = v; fn(v); } };
  if (game.mode === 'duel') {
    set('wins', duel.wins.join(), () => {
      duel.wins.forEach((w, i) => { $('pips' + i).innerHTML = [0, 1, 2].map((k) => `<i${k < w ? ' class="won"' : ''}></i>`).join(''); });
      $('duelHud').setAttribute('aria-label', `${nameOf(0)}, ${nameOf(1)}: ${t('duelScore', { a: duel.wins[0], b: duel.wins[1] })}`);
    });
    set('crumble', game.crumbling(), (v) => { if (v) caption(t('duelCrumble'), 2.5); });
    return;
  }
  set('score', game.score, (v) => { $('score').textContent = num(v); });
  set('pot', game.chain.pot, (v) => { $('pot').textContent = v ? '+' + num(v) : ''; $('pot').title = t('pot', { n: v }); });
  set('app', Math.ceil(game.applause), (v) => {
    const m = $('meter');
    m.firstElementChild.style.transform = `scaleX(${v / 100})`;
    m.classList.toggle('low', v < 25);
    m.setAttribute('aria-valuenow', v); m.setAttribute('aria-label', t('applause'));
  });
  set('lives', game.lives, (v) => { $('lives').innerHTML = [2, 1, 0].map((k) => `<i${k < v ? '' : ' class="gone"'}></i>`).join(''); $('lives').setAttribute('aria-label', t('lives', { n: v })); });
}

function fillResult() {
  const r = result, isSolo = r.mode === 'solo';
  $('result').classList.toggle('nofig', !isSolo);
  for (const id of ['printBox', 'stats', 'copyBtn', 'finalBest', 'overWhy']) $(id).hidden = !isSolo;
  $('againBtn').textContent = t(isSolo ? 'again' : 'duelAgain');
  if (!isSolo) {
    $('overTitle').textContent = t('duelWin', { name: nameOf(r.winner), a: r.wins[r.winner], b: r.wins[1 - r.winner] });
    $('final').textContent = '';
    return;
  }
  const s = r.stats;
  $('overTitle').textContent = t(r.reason === 'bored' ? 'overBored' : 'overLives');
  $('overWhy').textContent = t({ bored: 'overBoredWhy', core: 'whyCore', walk: 'whyWalk', land: 'whyLand' }[r.reason]);
  $('final').textContent = num(r.score);
  $('finalBest').textContent = r.isBest ? t('newBest') : t('best', { n: best });
  const text = s.bestFigure ? t('bestFirework', { figure: figureName(s.bestFigure), n: s.bestPot }) : t('noFirework');
  $('printText').textContent = text; $('print').setAttribute('aria-label', text);
  $('stats').innerHTML = [['statChain', num(s.bestChain)], ['statFlight', num(s.bestFlight)], ['statLanterns', num(s.lanterns)], ['statFigures', `${s.figures.length}/6`]]
    .map(([k, v]) => `<div><dt>${t(k)}</dt><dd>${v}</dd></div>`).join('');
  $('copyBtn').textContent = t('copy');
  drawPrint($('print'), s.bestTrail, s.bestFigure || 'spark');
}

const SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z"/>';
function texts() {
  const l = getLanguage();
  document.documentElement.lang = l;
  document.title = t('pageTitle');
  document.querySelector('meta[name=description]').content = t('description');
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-aria]')) el.setAttribute('aria-label', t(el.dataset.aria));
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === l));
  stage.setAttribute('aria-label', t('arena'));
  $('pauseBtn').setAttribute('aria-label', t('pause'));
  $('best').textContent = best ? t('best', { n: best }) : '';
  for (const id of ['hudSound', 'homeSound']) {
    $(id).innerHTML = SPEAKER + (muted ? '<path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>' : '<path d="M15.5 9a4.5 4.5 0 010 6M18.5 6.5a8 8 0 010 11"/></svg>');
    $(id).setAttribute('aria-label', t(muted ? 'soundOn' : 'soundOff'));
  }
  duelHelp();
  if (screen === 'result') fillResult();
}
function duelHelp() {
  $('howHat').textContent = t(touch ? (view.tall ? 'halfBottom' : 'halfLeft') : 'duelKeysHat');
  $('howParasol').textContent = t(touch ? (view.tall ? 'halfTop' : 'halfRight') : 'duelKeysParasol');
  $('touchNote').hidden = !touch && !navigator.maxTouchPoints;
}

function toggleSound() { muted = !muted; store.set('muted', muted ? '1' : '0'); setMuted(muted); unlock(); texts(); }

function logo() {
  // letters as powder trails on a 40 x 60 grid
  const L = {
    P: 'M0 60V0H18Q34 0 34 17T18 34H0', O: 'M18 0Q36 0 36 30T18 60T0 30T18 0', W: 'M0 0L12 60L24 18L36 60L48 0', D: 'M0 60V0H10Q36 0 36 30T10 60H0',
    E: 'M34 0H0V60H34M0 29H26', R: 'M0 60V0H18Q34 0 34 16T18 32H0M16 32L36 60', T: 'M0 0H40M20 0V60', A: 'M0 60L19 0L38 60M8 38H30', I: 'M0 0V60', L: 'M0 0V60H30',
  };
  const wide = { W: 48, I: 0, L: 30, T: 40, A: 38 };
  let svg = '', i = 0;
  ['POWDER', 'TRAIL'].forEach((word, row) => {
    let x = row ? 58 : 0;
    for (const ch of word) {
      svg += `<g transform="translate(${x} ${row * 84})"><path class="burn" pathLength="1" style="--i:${i++}" d="${L[ch]}"/><path class="powder" d="${L[ch]}"/></g>`;
      x += (wide[ch] ?? 36) + 19;
    }
  });
  $('logo').innerHTML = `<svg viewBox="-12 -12 344 172" aria-hidden="true">${svg}<circle class="shell" cx="312" cy="144" r="9"/></svg>`;
}

function layout() {
  const w = innerWidth, h = innerHeight, css = getComputedStyle(document.documentElement);
  const pad = document.createElement('div');
  pad.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0)';
  document.body.append(pad);
  const s = getComputedStyle(pad), [st, sr, sb, sl] = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(parseFloat);
  pad.remove();
  const side = h <= 500 && w > h;
  const area = side
    ? { x: sl + 108, y: st + 6, w: w - sl - sr - 108 - 56, h: h - st - sb - 12 }
    : { x: sl + 5, y: st + 58, w: w - sl - sr - 10, h: h - st - sb - 58 - 6 };
  view.layout(w, h, area);
  duelHelp();
  document.body.classList.toggle('facing', !demo && game.mode === 'duel' && touch && view.tall);
}

/* ---------- Loop ---------- */
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0);
  last = now;
  if (screen !== 'pauseScreen') {
    clock += dt;
    acc += dt;
    while (acc >= C.DT) {
      acc -= C.DT;
      if (game.over && demo) startDemo();
      game.step(demo ? demoInput() : window.powderTrail.autopilot?.(game) ?? readInputs());
      for (const e of game.takeEvents()) onEvent(e);
    }
    const due = timers.filter((x) => x.at <= clock);
    timers = timers.filter((x) => x.at > clock);
    for (const x of due) if (x.game === game) x.fn();
    if (capUntil <= clock && $('caption').classList.contains('on')) caption('', 0);
    teach(dt); hud();
  }
  view.render(game, acc / C.DT, screen === 'pauseScreen' ? 0 : dt);
}

for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => { setLanguage(b.dataset.lang); store.set('lang', b.dataset.lang); texts(); });
for (const b of document.querySelectorAll('.toMenu')) b.addEventListener('click', home);
$('soloBtn').addEventListener('click', (e) => { if (e.pointerType) touch = e.pointerType !== 'mouse'; solo(); });
$('duelBtn').addEventListener('click', (e) => { if (e.pointerType) touch = e.pointerType !== 'mouse'; unlock(); duelHelp(); show('duelIntro'); });
$('duelStart').addEventListener('click', newDuel);
$('pauseBtn').addEventListener('click', () => { if (playing()) pause(); });
$('resumeBtn').addEventListener('click', resume);
$('restartBtn').addEventListener('click', restart);
$('againBtn').addEventListener('click', () => { if (clock - shownAt > 0.5) restart(); }); // no restart by a last frantic tap
$('hudSound').addEventListener('click', () => { toggleSound(); $('hudSound').blur(); });
$('homeSound').addEventListener('click', toggleSound);
$('copyBtn').addEventListener('click', async () => {
  const s = result.stats;
  const text = (s.bestFigure ? t('shareText', { score: result.score, figure: figureName(s.bestFigure), chain: s.bestChain, flight: s.bestFlight }) : t('shareTextPlain', { score: result.score })) + ' ' + location.origin + location.pathname;
  try { await navigator.clipboard.writeText(text); $('copyBtn').textContent = t('copied'); } catch { $('copyBtn').textContent = t('copyFailed'); }
});
addEventListener('resize', layout);

setLanguage(pickLanguage(store.get('lang'), navigator.language));
setMuted(muted);
logo();
startDemo(); layout(); texts(); show('home');
requestAnimationFrame(frame);

// For browser checks and curious people. autopilot: (game) => inputs lets a bot play.
window.powderTrail = { autopilot: null, get game() { return game; }, view, get screen() { return screen; } };
