// A file of its own, so that node runs it beside balance.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from './bots.mjs';

test('every powder can be ridden, none is simply better', () => {
  const s = ['black', 'quick', 'feather', 'heavy'].map((powder) => B.median(Array.from({ length: 5 }, (_, i) => B.play(B.rider, i + 1, { powder }).score)));
  assert.ok(Math.max(...s) < 3 * Math.min(...s), s.join());
});

test('duel rounds are short and neither side is favoured', () => {
  const rs = Array.from({ length: 60 }, (_, i) => B.playDuel(i + 1));
  const wins = [0, 1].map((w) => rs.filter((r) => r.winner === w).length);
  assert.ok(rs.every((r) => r.t < 75), `longest ${Math.max(...rs.map((r) => r.t))}`);
  assert.ok(B.median(rs.map((r) => r.t)) > 5);
  assert.ok(Math.abs(wins[0] - wins[1]) < 24, wins.join());
});
