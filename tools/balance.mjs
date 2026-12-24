// Plays many games per bot and prints a table: node tools/balance.mjs [games] [powder] [bot,bot]
import * as B from '../tests/bots.mjs';
const n = Number(process.argv[2]) || 20, powder = process.argv[3] || 'black', names = (process.argv[4] || 'pacifist,beginner,learner,straight,knot,snake,rider').split(',');
for (const name of names) {
  const t0 = performance.now();
  const runs = Array.from({ length: n }, (_, i) => B.play(B[name], i + 1, { powder }));
  const m = (k) => B.median(runs.map((r) => r[k]));
  const causes = {}, ends = {};
  for (const r of runs) { ends[r.over] = (ends[r.over] || 0) + 1; for (const k in r.causes) causes[k] = (causes[k] || 0) + r.causes[k]; }
  console.log(name.padEnd(9), `time ${m('t').toFixed(0)}s (max ${Math.max(...runs.map((r) => r.t)).toFixed(0)})`.padEnd(22), `score ${m('score')} (max ${Math.max(...runs.map((r) => r.score))})`.padEnd(30), `chain ${m('bestChain')} flight ${m('bestFlight')} act ${m('act')} wish ${m('wishes')} dragon ${m('dragons')} shell ${m('shells')}`, JSON.stringify(causes), JSON.stringify(ends), 'acts at', runs[0].acts.join(), `${((performance.now() - t0) / 1000).toFixed(1)}s`);
}
