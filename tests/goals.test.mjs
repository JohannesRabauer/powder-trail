import test from 'node:test';
import assert from 'node:assert/strict';
import { GOALS, OPENS, clean, open, reached, powders, nextPowder, nearMiss, daily } from '../public/js/goals.js';
import { POWDERS, TWISTS, Game } from '../public/js/rules.js';
import { STRINGS } from '../public/js/i18n.js';

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const fresh = () => ({ ...new Game({ seed: 1 }).stats, score: 0 });

test('every goal and powder is named in both languages and every goal starts unreached', () => {
  assert.equal(new Set(GOALS.map((g) => g.id)).size, GOALS.length);
  for (const l of Object.values(STRINGS)) {
    for (const g of GOALS) assert.ok(l['goal' + cap(g.id)], g.id);
    for (const p in POWDERS) assert.ok(l['powder' + cap(p)] && l['about' + cap(p)], p);
  }
  assert.deepEqual(reached([], fresh()), []);
  assert.deepEqual(Object.keys(OPENS).sort(), Object.keys(POWDERS).sort());
});
test('damaged or foreign storage does no harm', () => {
  assert.deepEqual(clean(null), []);
  assert.deepEqual(clean({ a: 1 }), []);
  assert.deepEqual(clean(['ride3', 'nonsense', 'ride3', 7]), ['ride3']);
});
test('goals open powders', () => {
  assert.deepEqual(powders([]), ['black']);
  const three = GOALS.slice(0, 3).map((g) => g.id);
  assert.deepEqual(powders(three), ['black', 'quick']);
  assert.equal(nextPowder(three), 'feather');
  assert.equal(open(three)[0], GOALS[3]);
  assert.equal(nextPowder(GOALS.map((g) => g.id)), null);
});
test('the end card names what was closest', () => {
  const run = { ...fresh(), score: 950 };
  assert.deepEqual(nearMiss({ run, best: 1000, rides: 1, ridesNeeded: 3, goals: [] }), { kind: 'best', part: 0.95, n: 50 });
  assert.equal(nearMiss({ run, best: 9000, rides: 2, ridesNeeded: 3, goals: [] }).kind, 'act');
  assert.equal(nearMiss({ run: { ...run, bestFlight: 2 }, best: 0, rides: 0, ridesNeeded: 3, goals: [] }).id, 'ride3');
  assert.equal(nearMiss({ run: fresh(), best: 0, rides: 0, ridesNeeded: 3, goals: [] }), null);
});

test('the daily run is the same all day and different tomorrow', () => {
  const a = daily(new Date(2026, 11, 24, 0, 5), TWISTS), b = daily(new Date(2026, 11, 24, 23, 55), TWISTS), c = daily(new Date(2026, 11, 25), TWISTS);
  assert.deepEqual(a, b);
  assert.equal(c.day, a.day + 1);
  assert.ok(c.seed !== a.seed && c.twist !== a.twist);
});
