import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from './bots.mjs';

const N = 15;
const runs = (bot) => Array.from({ length: N }, (_, i) => B.play(bot, i + 100));
const med = (rs, k) => B.median(rs.map((r) => r[k]));
const all = Object.fromEntries(['pacifist', 'beginner', 'straight', 'knot', 'snake', 'rider'].map((k) => [k, runs(B[k])]));

test('no bot survives forever', () => {
  for (const [name, rs] of Object.entries(all)) for (const r of rs) assert.ok(r.over !== 'timeout' && r.t < 240, `${name} ${r.t}`);
});
test('a beginner lasts about 30 to 90 seconds', () => {
  const t = med(all.beginner, 't');
  assert.ok(t >= 30 && t <= 90, `${t}`);
});
test('walking straight and lighting the tail scores badly', () => {
  assert.ok(med(all.straight, 'score') * 6 < med(all.rider, 'score'));
  assert.ok(Math.max(...all.straight.map((r) => r.score)) < Math.min(...all.rider.map((r) => r.score)));
});
test('riding beats every dull safe plan', () => {
  for (const k of ['pacifist', 'knot', 'snake', 'beginner']) assert.ok(med(all[k], 'score') * 2 < med(all.rider, 'score'), k);
});

test('duel rounds are short and neither side is favoured', () => {
  const rs = Array.from({ length: 60 }, (_, i) => B.playDuel(i + 1));
  const wins = [0, 1].map((w) => rs.filter((r) => r.winner === w).length);
  assert.ok(rs.every((r) => r.t < 75), `longest ${Math.max(...rs.map((r) => r.t))}`);
  assert.ok(B.median(rs.map((r) => r.t)) > 5);
  assert.ok(Math.abs(wins[0] - wins[1]) < 24, wins.join());
});
