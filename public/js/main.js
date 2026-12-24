import { Game, C, TWISTS, shows, progress } from './rules.js';
import { GOALS, OPENS, clean, open, reached, powders, nextPowder, nearMiss, daily } from './goals.js';
import { t, num, setLanguage, getLanguage } from './i18n.js';
import { getLang, setLang, getMuted, setMuted as saveMuted, ICONS, GAMES, openMoreGames } from './series.js';
import { View, drawPrint, TWIST_ART } from './draw.js';
import { sfx, unlock, setMuted } from './sound.js';

const $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem('powder-trail:' + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('powder-trail:' + k, v); } catch { /* storage blocked: play on */ } },
};
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const view = new View($('stage'), motion.matches);
motion.addEventListener?.('change', (e) => { view.reduced = e.matches; });

let powder = 'black';
const bestKey = () => (powder === 'black' ? 'best' : 'best:' + powder);
let goals = [];                 // ids of the goals reached so far
try { goals = clean(JSON.parse(store.get('goals'))); } catch { /* nothing stored yet */ }
if (powders(goals).includes(store.get('powder'))) powder = store.get('powder');
let today = null;               // the daily run in play: {day, seed, twist}
const dailyBest = (day) => { try { const d = JSON.parse(store.get('daily')); return d?.day === day ? Number(d.best) || 0 : 0; } catch { return 0; } };
const loadBest = () => { best = today ? dailyBest(today.day) : Number(store.get(bestKey())) || 0; };
let best = 0;
let muted = getMuted(store.get('muted') === '1');
let taught = store.get('taught') === '1';
let screen = 'home';            // the id of the open card, null while playing
let game, demo = true, acc = 0, last = 0;
let duel = { wins: [0, 0], round: 1, next: 0 };
let result = null;              // what the result card shows, so a language switch can redraw it
let touch = matchMedia('(pointer: coarse)').matches;

const seed = () => (Math.random() * 2 ** 32) >>> 0;
const cap = (w) => w[0].toUpperCase() + w.slice(1);
const goalName = (id) => t('goal' + cap(id));
const powderName = (p) => t('powder' + cap(p));
const figureName = (f) => t('figure' + cap(f));
const twistName = (w) => t('twist' + cap(w));
const nameOf = (i) => t(i ? 'player2' : 'player1');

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
    if (!demo && !screen && !game.over) pause(); else if (screen === 'pauseScreen') resume(); else if (screen && screen !== 'home' && screen !== 'offerScreen') home();
    return;
  }
  if (e.code === 'KeyM' && !e.repeat) { toggleSound(); return; }
  if (e.code === 'KeyR' && !e.repeat && screen === 'result') { restart(); return; }
  if (screen === 'offerScreen' && !e.repeat) { // steering keys pick, too
    const i = ['Digit1', 'Digit2'].indexOf(e.code), list = [...$('picks').children];
    if (i >= 0) list[i].click();
    else if (/^(Arrow|Key[WASD])/.test(e.code)) { e.preventDefault(); list[/Up|Left|KeyW|KeyA/.test(e.code) ? 0 : 1].focus(); }
    return;
  }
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
    if (text) c.textContent = text; c.classList.toggle('bad', bad); c.classList.toggle('on', !!text);
  }
  capUntil = clock + secs; capKey = key;
}
let lesson = 0, lessonT = 0;
function teach(dt) {
  if (taught || game.mode !== 'solo' || demo || game.over) return;
  if (capUntil > clock && !capKey) return; // something more urgent is on display
  const g = game, p = g.players[0], how = touch ? 'Touch' : 'Keys';
  lessonT += dt;
  const steps = [
    ['hintTap' + how, () => !g.opening],
    ['hintSteer' + how, () => !p.air && lessonT > 4],
    ['hintLoop' + how, () => lessonT > 3 && g.chain.count > 0],
    ['hintCore', () => lessonT > 4],
    ['hintWish', () => lessonT > 5],
  ];
  if (lesson < steps.length && steps[lesson][1]()) { lesson++; lessonT = 0; }
  if (lesson >= steps.length) { taught = true; store.set('taught', '1'); caption('', 0); return; }
  const key = steps[lesson][0];
  if (lesson === 1 && p.air) { if (capKey) caption('', 0); return; } // let the first ride speak for itself
  if (capKey !== key) caption(t(key, { figure: figureName(g.wish) }), 1e9, false, key);
}

/* ---------- Game flow ---------- */
let shownAt = 0;
function show(id) {
  shownAt = clock;
  screen = id;
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
  $('screens').classList.toggle('open', !!id);
  $('screens').classList.toggle('over', !!id && !demo);
  $('hud').hidden = demo;
  document.body.classList.toggle('facing', !demo && game.mode === 'duel' && touch && view.tall);
  if (id) { dropInput(); $(id).scrollTop = 0; ($(id).querySelector('.main') ?? $(id)).focus({ preventScroll: true, focusVisible: false }); } else document.activeElement?.blur();
}

function begin(mode) {
  unlock();
  demo = false; dropInput(); mouse = null; lesson = 0; lessonT = 0; acc = 0;
  if (mode === 'duel') today = null;
  loadBest();
  game = new Game({ mode, seed: today?.seed ?? seed(), powder: mode === 'solo' && !today ? powder : 'black', opening: mode === 'solo', twist: today?.twist ?? null });
  freeze = 0; beatStep = -1; ready = false; nextLook = 0; wishPop = 0;
  wonNow = []; toastUntil = 0;
  view.reset(); caption('', 0);
  $('soloHud').hidden = mode !== 'solo'; $('duelHud').hidden = mode !== 'duel';
  show(null); layout(); hud(true);
  if (mode === 'duel') caption(t('duelRound', { n: duel.round }), C.DUEL_READY);
  else if (today && taught) caption(t('dailyIntro', { name: twistName(today.twist) }), 5);
}
const solo = () => begin('solo');
function playDaily() { today = daily(new Date(), TWISTS); solo(); }
function newDuel() { duel = { wins: [0, 0], round: 1, next: 0 }; begin('duel'); }
const restart = () => (game.mode === 'duel' ? newDuel() : today ? playDaily() : solo());
function pause() {
  $('programme').textContent = game.twist ? `${t('programme', { n: game.act, name: twistName(game.twist) })}. ${t('twist' + cap(game.twist) + 'About')}` : '';
  show('pauseScreen');
}
function resume() { unlock(); show(null); acc = 0; }
function home() { today = null; toastUntil = 0; loadBest(); if (!demo) startDemo(); show('home'); layout(); texts(); }

// Behind the menu somebody lays rings and rides them.
let demoWait = 1.5;
function startDemo() { demo = true; demoWait = 1.5; game = new Game({ seed: seed(), opening: true }); view.reset(); caption('', 0); }
function demoInput() {
  const g = game, p = g.players[0], dx = (p.x - C.W / 2) / 390, dy = (p.y - C.H / 2) / 250, r = Math.hypot(dx, dy) || 0.01;
  if (g.offer) g.choose(0);
  if (g.applause < 60) g.applause = 60;
  const lit = g.bombs.filter((b) => b.fuse >= 0).sort((m, n) => n.fuse - m.fuse)[0];
  if (p.air && lit) return [{ a: Math.atan2(lit.y - p.y, lit.x - p.x) }];
  const b = g.target(0), d = b ? Math.hypot(b.x - p.x - Math.cos(p.a) * 41, b.y - p.y - Math.sin(p.a) * 41) : 0;
  const light = (demoWait -= C.DT) <= 0 && (g.opening || g.bombs.length > 13) && !g.burning() && d > g.k.CORE + 8 && d < g.k.RING - 10;
  if (light) demoWait = 3;
  return [{ a: g.opening ? null : Math.atan2(dy * 250, dx * 390) + Math.PI / 2 + Math.max(-1.2, Math.min(1.2, (r - 1) * 2.2)), light }];
}

// The big moments stand still for a blink.
let freeze = 0, beatStep = -1;
const hold = (secs) => { freeze = Math.max(freeze, secs); };

// Does the trail behind you already have the shape the crowd wants?
let ready = false, nextLook = 0, wishPop = 0, part = 0;
function look() {
  if (game.mode !== 'solo' || demo || game.t < nextLook) return;
  nextLook = game.t + 0.12;
  const trail = game.over || !game.players[0].alive ? [] : game.trail(0);
  const now = !game.opening && !game.burning() && shows(trail, game.wish);
  if (!game.burning()) part = now ? 1 : game.opening ? 0 : Math.min(0.94, Math.round(progress(trail, game.wish) * 20) / 20);
  if (now && !ready) sfx.ready();
  ready = now;
  view.trail = trail; view.ready = now ? t('wishReady', { figure: figureName(game.wish) }) : '';
}

// Goals count the moment you reach them.
function checkGoals() {
  const won = reached(goals, { ...game.stats, score: game.score, daily: !!today });
  if (!won.length) return;
  const had = powders(goals).length;
  goals = clean([...goals, ...won]);
  store.set('goals', JSON.stringify(goals));
  wonNow.push(...won);
  sfx.goal();
  const now = powders(goals);
  $('toast').textContent = now.length > had ? t('powderIsNew', { powder: powderName(now.at(-1)) }) : t('toastGoal', { goal: goalName(won.at(-1)) });
  $('toast').classList.add('on'); toastUntil = clock + 2.6;
}
let wonNow = [], toastUntil = 0;

function onEvent(e) {
  view.onEvent(e);
  if (e.type === 'over' && demo) return;
  if (demo) return;
  switch (e.type) {
    case 'drop': sfx.drop(e.i); break;
    case 'light': case 'selflight': sfx.light(); break;
    case 'blast': if (e.big) { sfx.boom(); hold(0.09); } sfx.blast(e.n); break;
    case 'launch': sfx.launch(e.flight, e.big); hold(e.big ? 0.12 : e.flight > 1 ? 0.035 : 0.06); break;
    case 'eat': sfx.eat(); break;
    case 'dragon': sfx.dragon(); break;
    case 'burst': sfx.burst(); hold(0.12); caption(t('burst', { n: e.pay }), 1.6); break;
    case 'act': {
      sfx.act();
      // from act 4 on the programme card says what is new
      if (e.act < C.ACT_CHOICE) caption(`${t('act', { n: e.act })}: ${t('act' + e.act)}${e.life ? ' ' + t('actLife') : ''}`, 4.5);
      break;
    }
    case 'offer': after(1.1, () => { if (game.offer) { fillOffer(); show('offerScreen'); } }); break;
    case 'twist': caption(`${twistName(e.twist)}: ${t('twist' + cap(e.twist) + 'About')}${game.act === C.ACT_WORN ? ' ' + t('act7') : ''}`, 4.5); break;
    case 'wish': wishPop = clock + 0.5; break;
    case 'land': sfx.land(); break;
    case 'bounce': sfx.bounce(); break;
    case 'lantern': sfx.lantern(); break;
    case 'go': caption(t('duelGo'), 0.8); break;
    case 'die': {
      sfx.die(); hold(0.16);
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
      if (!e.own) text += ', ' + t('selfLit');
      else if (e.granted) text += ', ' + t('wishDone', { n: e.factor });
      else if (e.flight < C.RIDE) text += ', ' + t('noRide');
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
    const run = { ...game.stats, score: game.score, daily: !!today }, before = best;
    checkGoals();
    const near = nearMiss({ run, best: 0, rides: game.rides, ridesNeeded: C.RIDES, goals });
    if (isBest) { best = game.score; if (today) store.set('daily', JSON.stringify({ day: today.day, best })); else store.set(bestKey(), String(best)); }
    result = { mode: 'solo', reason: e.reason, score: game.score, isBest, before, today, stats: run, near, won: wonNow };
    after(e.reason === 'bored' ? 0.5 : 0.9, () => { fillResult(); show('result'); fillResult(); });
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
  set('wish', [game.wish, ready, wishPop > clock, part].join(), () => {
    const w = $('wish'), name = t('wish', { figure: figureName(game.wish) });
    for (const p of w.querySelectorAll('path')) p.setAttribute('d', GLYPH[game.wish]);
    const have = w.querySelector('.have');
    have.style.strokeDashoffset = 1 - part; have.classList.toggle('none', part < 0.05);
    w.lastElementChild.textContent = name; w.setAttribute('aria-label', name);
    w.classList.toggle('ready', ready); w.classList.toggle('pop', wishPop > clock);
  });
  set('acts', game.act + ',' + game.rides, () => {
    const a = $('acts');
    a.firstElementChild.textContent = t('act', { n: game.act });
    a.lastElementChild.innerHTML = [0, 1, 2].map((k) => `<i${k < game.rides ? ' class="on"' : ''}></i>`).join('');
    a.setAttribute('aria-label', `${t('act', { n: game.act })}. ${t('rides', { n: C.RIDES - game.rides })}`);
  });
  set('app', Math.ceil(game.applause), (v) => {
    const m = $('meter');
    m.firstElementChild.style.transform = `scaleX(${v / 100})`;
    m.classList.toggle('low', v < 25);
    m.setAttribute('aria-valuenow', v); m.setAttribute('aria-label', t('applause'));
  });
  set('lives', game.lives, (v) => { $('lives').innerHTML = [2, 1, 0].map((k) => `<i${k < v ? '' : ' class="gone"'}></i>`).join(''); $('lives').setAttribute('aria-label', t('lives', { n: v })); });
}

// Little pictures of the shapes, drawn as dotted trails.
const GLYPH = {
  arc: 'M5 32Q9 8 34 9', ring: 'M20 6A14 14 0 1 1 19.9 6', wave: 'M4 24Q10 4 16 20T28 20T37 12',
  spiral: 'M20 21Q24 17 25 22T17 28T10 19T22 8T35 22T24 36', eight: 'M20 20Q6 4 6 20T20 20Q34 4 34 20T20 20',
};
const POWDER_ART = {
  black: '<circle cx="24" cy="18" r="10"/>',
  quick: '<circle cx="10" cy="18" r="5"/><circle cx="24" cy="18" r="5"/><circle cx="38" cy="18" r="5"/>',
  feather: '<path d="M8 30Q14 6 42 6Q38 28 14 26" />',
  heavy: '<circle cx="24" cy="18" r="16"/>',
};

function powderMenu() {
  const have = powders(goals), row = $('powderRow');
  $('powders').hidden = !goals.length;
  row.innerHTML = Object.keys(OPENS).map((p) => {
    const on = have.includes(p), name = on ? powderName(p) : t('powderLocked', { powder: powderName(p), n: OPENS[p] });
    return `<button class="gs-btn" type="button" role="radio" data-p="${p}" aria-checked="${p === powder}" aria-disabled="${!on}" aria-label="${name}"><svg viewBox="0 0 48 36" aria-hidden="true" fill="${on ? '#2b1b33' : 'none'}" stroke="#2b1b33" stroke-width="2.5">${POWDER_ART[p]}</svg></button>`;
  }).join('');
  $('powderText').textContent = `${powderName(powder)}. ${t('about' + cap(powder))}`;
  for (const b of row.children) b.addEventListener('click', () => {
    const p = b.dataset.p;
    if (!powders(goals).includes(p)) { $('powderText').textContent = b.getAttribute('aria-label'); return; }
    powder = p; store.set('powder', p); loadBest();
    texts();
    row.querySelector(`[data-p=${p}]`).focus();
  });
}

const goalRow = (g, stats) => `<li>${goalName(g.id)}<span>${stats && g.need > 1 ? `${num(Math.min(g.value(stats), g.need))}/${num(g.need)}` : ''}</span></li>`;
function fillGoals() {
  $('goalCount').textContent = goals.length === GOALS.length ? t('goalsAllDone') : `${t('goalsCount', { n: goals.length, all: GOALS.length })}. ${powderHint()}`;
  $('allGoals').innerHTML = GOALS.map((g) => (goals.includes(g.id) ? `<li class="done">${goalName(g.id)}</li>` : goalRow(g))).join('');
}
function powderHint() {
  const np = nextPowder(goals), n = OPENS[np] - goals.length;
  return np ? t(n === 1 ? 'powderNextOne' : 'powderNext', { n, powder: powderName(np) }) : '';
}
function fillHelp() {
  $('helpList').innerHTML = [1, 2, 3, 4, 5, 6].map((n) => `<li>${t('help' + n)}</li>`).join('');
  $('helpKeys').textContent = t(touch ? 'keysTouch' : 'keysKeys');
}
function fillOffer() {
  if (!game.offer) return;
  $('offerTitle').textContent = t('offerTitle', { n: game.act });
  $('picks').innerHTML = game.offer.map((w) => `<button class="gs-btn" type="button"><svg viewBox="0 0 48 48" aria-hidden="true">${TWIST_ART[w]}</svg><span><b>${twistName(w)}</b>${t('twist' + cap(w) + 'About')}</span></button>`).join('');
  [...$('picks').children].forEach((b, i) => b.addEventListener('click', () => {
    if (clock - shownAt < 0.45) return; // not by a last frantic tap
    game.choose(i); show(null); acc = 0; freeze = 0.45;
  }));
}

function fillResult() {
  const r = result, isSolo = r.mode === 'solo';
  $('result').classList.toggle('duel', !isSolo);
  for (const id of ['show', 'near', 'copyBtn', 'finalBest', 'isNew']) $(id).hidden = !isSolo;
  $('againBtn').textContent = t(isSolo ? 'again' : 'duelAgain');
  if (!isSolo) {
    $('overWhat').textContent = t('duelWin', { name: nameOf(r.winner), a: r.wins[r.winner], b: r.wins[1 - r.winner] });
    $('final').textContent = `${r.wins[0]} : ${r.wins[1]}`;
    return;
  }
  const s = r.stats;
  $('overWhat').textContent = t({ bored: 'whatBored', core: 'whatCore', walk: 'whatWalk', land: 'whatLand' }[r.reason]);
  $('final').textContent = num(r.score);
  $('isNew').hidden = !r.isBest;
  $('finalBest').textContent = `${r.isBest || !r.before ? '' : (r.before === r.score ? t(r.today ? 'dailyBest' : 'bestIs', { n: r.before }) : t('toBest', { n: r.before, gap: r.before - r.score })) + '. '}${t('runWas', { act: s.act, flight: s.bestFlight })}`;
  const text = s.bestFigure ? t('bestFirework', { figure: figureName(s.bestFigure), n: s.bestPot }) : t('noFirework');
  $('printText').textContent = text; $('print').setAttribute('aria-label', text);
  const near = r.near;
  $('near').textContent = !near ? '' : near.kind === 'act' ? t(near.n === 1 ? 'nearActOne' : 'nearAct', near) : t('nearGoal', { goal: goalName(near.id), have: near.have, need: near.need });
  const won = r.won.slice(-2), next = open(goals).slice(0, 3 - won.length);
  $('goalList').innerHTML = won.map((id) => `<li class="done"><b>${goalName(id)}</b></li>`).join('') + next.map((g) => goalRow(g, s)).join('')
    + (won.length || next.length ? '' : `<li class="done">${t('goalsAllDone')}</li>`);
  const fresh = powders(goals).slice(1).findLast((p) => goals.length - r.won.length < OPENS[p]);
  $('powderNext').textContent = fresh ? t('powderIsNew', { powder: powderName(fresh) }) : powderHint();
  $('copyBtn').textContent = t('copy');
  drawPrint($('print'), s.bestTrail, s.bestFigure || 'spark');
}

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
  const d = dailyBest(daily(new Date(), TWISTS).day);
  $('best').textContent = [best && t('bestIs', { n: best }), d && `${t('daily')}: ${num(d)}`].filter(Boolean).join(' · ');
  for (const b of document.querySelectorAll('.snd')) { b.innerHTML = muted ? ICONS.soundOff : ICONS.soundOn; b.setAttribute('aria-label', t(muted ? 'soundOff' : 'soundOn')); }
  powderMenu(); fillGoals(); fillHelp(); fillOffer(); duelHelp(); hud(true);
  if (screen === 'pauseScreen') pause();
  if (screen === 'result') fillResult();
}
function duelHelp() {
  $('how0').textContent = t(touch ? (view.tall ? 'halfBottom' : 'halfLeft') : 'duelKeys0');
  $('how1').textContent = t(touch ? (view.tall ? 'halfTop' : 'halfRight') : 'duelKeys1');
  $('touchNote').hidden = !touch && !navigator.maxTouchPoints;
}

function toggleSound() { muted = !muted; saveMuted(muted); setMuted(muted); unlock(); texts(); }

function layout() {
  const w = innerWidth, h = innerHeight, css = getComputedStyle(document.documentElement);
  const pad = document.createElement('div');
  pad.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0)';
  document.body.append(pad);
  const s = getComputedStyle(pad), [st, sr, sb, sl] = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(parseFloat);
  pad.remove();
  const side = h <= 500 && w > h, tall = h > w, top = st + (tall && w <= 820 ? 112 : 62);
  // Below the roof there is room for the hint, unless that would make the roof much smaller.
  const [rw, rh] = tall ? [C.H, C.W] : [C.W, C.H], fit = (room) => Math.min((w - sl - sr - 10) / rw, (h - top - sb - room) / rh);
  const room = fit(70) > fit(8) * 0.92 ? 70 : 8;
  const area = side
    ? { x: sl + 120, y: st + 6, w: w - sl - sr - 120 - 70, h: h - st - sb - 12 }
    : { x: sl + 5, y: top, w: w - sl - sr - 10, h: h - top - sb - room };
  document.documentElement.style.setProperty('--roof', (side ? st + 10 : top + 8) + 'px');
  view.layout(w, h, area);
  duelHelp();
  document.body.classList.toggle('facing', !demo && game.mode === 'duel' && touch && view.tall);
}

// The hint sits at the bottom, but gives way when a runner comes there.
let hintUp = false;
function placeHint() {
  const c = $('caption');
  if (demo || !c.classList.contains('on') || document.body.classList.contains('facing')) return;
  const low = innerHeight - c.offsetHeight - 14, near = (y) => game.players.some((p) => p.alive && view.toScreen(p.x, p.y)[1] > low - y);
  if (!hintUp && near(24)) hintUp = true; else if (hintUp && !near(110)) hintUp = false;
  c.classList.toggle('up', hintUp);
}

/* ---------- Loop ---------- */
function frame(now) {
  requestAnimationFrame(frame);
  // also catches a window moved to a sharper screen, which sends no resize event
  if (view.w !== innerWidth || view.h !== innerHeight || view.dpr !== Math.min(2, devicePixelRatio || 1)) layout();
  const dt = Math.min(0.1, (now - last) / 1000 || 0);
  last = now;
  if (screen !== 'pauseScreen') {
    clock += dt;
    freeze -= dt;
    if (freeze <= 0) acc += dt;
    while (acc >= C.DT && freeze <= 0) {
      acc -= C.DT;
      if (game.over && demo) startDemo();
      if (game.offer && window.powderTrail.autopilot) game.choose(0);
      game.step(demo ? demoInput() : window.powderTrail.autopilot?.(game) ?? readInputs());
      for (const e of game.takeEvents()) onEvent(e);
      const step = Math.floor(game.t / (game.k.BEAT / 2));
      if (!demo && step !== beatStep) { beatStep = step; if (!game.over && game.ready <= 0) sfx.drum(step, game.players[0].flight, game.mode === 'duel' ? 2 : game.act); }
    }
    look();
    if (!demo && !game.over && game.mode === 'solo') checkGoals();
    if (toastUntil <= clock) $('toast').classList.remove('on');
    const due = timers.filter((x) => x.at <= clock);
    timers = timers.filter((x) => x.at > clock);
    for (const x of due) if (x.game === game) x.fn();
    if (capUntil <= clock && $('caption').classList.contains('on')) caption('', 0);
    teach(dt); hud(); placeHint();
  }
  view.render(game, Math.min(1, acc / C.DT), screen === 'pauseScreen' ? 0 : freeze > 0 ? dt * 0.25 : dt);
}

for (const b of document.querySelectorAll('[data-lang]')) b.addEventListener('click', () => { setLanguage(b.dataset.lang); setLang(b.dataset.lang); texts(); });
for (const b of document.querySelectorAll('.toMenu')) b.addEventListener('click', home);
$('soloBtn').addEventListener('click', (e) => { if (e.pointerType) touch = e.pointerType !== 'mouse'; today = null; solo(); });
$('dailyBtn').addEventListener('click', (e) => { if (e.pointerType) touch = e.pointerType !== 'mouse'; playDaily(); });
$('goalsBtn').addEventListener('click', () => show('goalsScreen'));
$('helpBtn').addEventListener('click', (e) => { if (e.pointerType) touch = e.pointerType !== 'mouse'; fillHelp(); show('helpScreen'); });
$('moreBtn').addEventListener('click', () => openMoreGames('powder-trail', getLanguage()));
$('duelBtn').addEventListener('click', (e) => { if (e.pointerType) touch = e.pointerType !== 'mouse'; unlock(); duelHelp(); show('duelIntro'); });
$('duelStart').addEventListener('click', newDuel);
$('pauseBtn').addEventListener('click', () => { if (playing()) pause(); });
$('resumeBtn').addEventListener('click', resume);
$('restartBtn').addEventListener('click', restart);
$('againBtn').addEventListener('click', () => { if (clock - shownAt > 0.35) restart(); }); // no restart by a last frantic tap
for (const b of document.querySelectorAll('.snd')) b.addEventListener('click', () => { toggleSound(); if (playing()) b.blur(); });
$('copyBtn').addEventListener('click', async () => {
  const s = result.stats;
  const day = () => new Intl.DateTimeFormat(getLanguage(), { day: 'numeric', month: 'long' }).format(new Date(result.today.day * 864e5 + 432e5));
  const text = (result.today ? t('shareDaily', { day: day(), score: result.score, act: s.act }) : s.bestFigure ? t('shareText', { score: result.score, figure: figureName(s.bestFigure), act: s.act, flight: s.bestFlight }) : t('shareTextPlain', { score: result.score })) + ' ' + location.origin + location.pathname;
  try { await navigator.clipboard.writeText(text); $('copyBtn').textContent = t('copied'); } catch { $('copyBtn').textContent = t('copyFailed'); }
});
addEventListener('resize', layout);

setLanguage(getLang(store.get('lang')));
loadBest();
$('mark').innerHTML = GAMES.find((g) => g.id === 'powder-trail').art;
$('pauseBtn').innerHTML = ICONS.pause;
document.querySelectorAll('.mark').forEach((m, i) => { m.innerHTML = ICONS[i % 2 ? 'player2' : 'player1']; });
setMuted(muted);
startDemo(); layout(); texts(); show('home');
requestAnimationFrame(frame);

// For browser checks and curious people. autopilot: (game) => inputs lets a bot play.
window.powderTrail = { autopilot: null, get game() { return game; }, view, get screen() { return screen; } };
