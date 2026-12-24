// What to try next. Each goal asks for a slightly better way to play, and some of them open a new powder.
// value(run) says how far a run got; a run is the stats of a game plus its score.
export const GOALS = [
  { id: 'ride3', need: 3, value: (r) => r.bestFlight },
  { id: 'wish1', need: 1, value: (r) => r.wishes },
  { id: 'lantern2', need: 2, value: (r) => r.lanterns },
  { id: 'ride6', need: 6, value: (r) => r.bestFlight },
  { id: 'act2', need: 2, value: (r) => r.act },
  { id: 'shell1', need: 1, value: (r) => r.shells },
  { id: 'relight1', need: 1, value: (r) => r.relights },
  { id: 'wish3', need: 3, value: (r) => r.wishes },
  { id: 'dragon1', need: 1, value: (r) => r.dragons },
  { id: 'daily', need: 10000, value: (r) => (r.daily ? r.score : 0) },
  { id: 'ride10', need: 10, value: (r) => r.bestFlight },
  { id: 'pot5000', need: 5000, value: (r) => r.bestPot },
  { id: 'figures4', need: 4, value: (r) => r.figures.length },
  { id: 'spiral1', need: 1, value: (r) => Number(r.granted.includes('spiral')) },
  { id: 'dragonFull', need: 8, value: (r) => r.fullDragon },
  { id: 'clean3', need: 3, value: (r) => r.clean },
  { id: 'eight1', need: 1, value: (r) => Number(r.granted.includes('eight')) },
  { id: 'act5', need: 5, value: (r) => r.act },
  { id: 'twist3', need: 3, value: (r) => r.twists.length },
  { id: 'ride15', need: 15, value: (r) => r.bestFlight },
  { id: 'act8', need: 8, value: (r) => r.act },
  { id: 'pot20000', need: 20000, value: (r) => r.bestPot },
  { id: 'score250000', need: 250000, value: (r) => r.score },
];

// A powder opens after this many goals, whichever they are.
export const OPENS = { black: 0, quick: 3, feather: 6, heavy: 10 };

export const clean = (list) => (Array.isArray(list) ? GOALS.map((g) => g.id).filter((id) => list.includes(id)) : []);
export const open = (goals) => GOALS.filter((g) => !goals.includes(g.id)).slice(0, 3);
export const reached = (goals, run) => GOALS.filter((g) => !goals.includes(g.id) && g.value(run) >= g.need).map((g) => g.id);
export const powders = (goals) => Object.keys(OPENS).filter((p) => goals.length >= OPENS[p]);
export const nextPowder = (goals) => Object.keys(OPENS).find((p) => goals.length < OPENS[p]) ?? null;

// The one thing this run was closest to: the record, the next act or an open goal.
export function nearMiss({ run, best, rides, ridesNeeded, goals }) {
  const list = [];
  if (best > run.score && run.score > 0) list.push({ kind: 'best', part: run.score / best, n: best - run.score });
  if (rides > 0) list.push({ kind: 'act', part: 0.45 + 0.5 * (rides / ridesNeeded), n: ridesNeeded - rides, act: run.act + 1 });
  for (const g of open(goals)) {
    const v = Math.min(g.value(run), g.need);
    if (g.need > 1 && v > 0) list.push({ kind: 'goal', part: v / g.need - 0.05, id: g.id, have: v, need: g.need });
  }
  list.sort((a, b) => b.part - a.part);
  return list[0]?.part >= 0.5 ? list[0] : null;
}

// Everyone who plays on the same day gets the same roof and the same first programme.
export function daily(date, twists) {
  const n = Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
  return { day: n, seed: Math.imul(n, 2654435761) >>> 0, twist: twists[n % twists.length] };
}
