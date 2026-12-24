import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from './bots.mjs';

const N = 15;
const runs = (bot) => Array.from({ length: N }, (_, i) => B.play(bot, i + 100));
const med = (rs, k) => B.median(rs.map((r) => r[k]));
const all = Object.fromEntries(['pacifist', 'beginner', 'learner', 'straight', 'knot', 'snake', 'rider'].map((k) => [k, runs(B[k])]));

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

test('someone who understood the ride leaves the straight walker and the beginner far behind', () => {
  assert.ok(med(all.learner, 'score') > 4 * med(all.straight, 'score'), `${med(all.learner, 'score')} ${med(all.straight, 'score')}`);
  assert.ok(med(all.learner, 'score') > 3 * med(all.beginner, 'score'));
});
test('a good run meets something new every 20 to 50 seconds', () => {
  const first = all.rider.map((r) => r.acts[0]);
  assert.ok(first.every((t) => t > 12 && t < 70), first.join());
  assert.ok(med(all.rider, 'act') >= 4);
});
