/** The smallest form of the game: two people in reach, and each one has decided on one answer. */
import { NO_INPUT, R, distance, newDuel, step, windupOf, type Duel, type Guard, type Input, type Side } from '../engine/rules.ts';
import { Rng } from '../engine/rng.ts';

export type Choice = 'cut' | 'parry' | 'feint';
export const CHOICES: readonly Choice[] = ['cut', 'parry', 'feint'];

/** Ticks before a person sees something. The hand then has a timing error of a few ticks. */
const EYE = 15;

function hand(c: Choice, me: Side, rng: Rng): (d: Duel) => Input {
  const start = Math.floor(rng.next() * 20);
  const err = rng.bell(3);
  let n = 0, seenCut = -1, drawnAt = -1, state = 0;
  const other: Guard = rng.chance(0.5) ? 'high' : 'low';
  return (d) => {
    const f = d.f[me], o = d.f[me === 0 ? 1 : 0];
    n++;
    for (const e of d.events) {
      if (e.k === 'cut' && e.who !== me && seenCut < 0) seenCut = n;
      if ((e.k === 'drawn' || e.k === 'clean') && e.who === me) drawnAt = n;
    }
    // Everybody uses a won opening, after a human delay.
    if (drawnAt >= 0 && n >= drawnAt + EYE && f.act === 'idle' && f.opening > 0) return { move: 0, cut: true };
    if (c === 'parry') {
      if (seenCut >= 0 && state === 0 && n >= seenCut + Math.max(EYE, windupOf(d, me === 0 ? 1 : 0) - 7 + err)) { state = 1; return { move: 0, parry: true }; }
      return NO_INPUT;
    }
    if (n < start || o.act === 'fallen') return NO_INPUT;
    if (state === 0 && f.act === 'idle') { state = 1; return { move: 0, cut: true }; }
    if (c === 'feint' && state === 1 && f.act === 'cut' && f.t >= 11) { state = 2; return { move: 0, guard: other }; }
    // No parry came. The real cut follows after a short look.
    if (state === 2 && drawnAt < 0 && f.act === 'idle' && f.bait < R.baitTicks - EYE) { state = 3; return { move: 0, cut: true }; }
    return NO_INPUT;
  };
}

/** Share of the points that go to `a`. An exchange without a point counts as half. */
export function meet(a: Choice, b: Choice, n: number, seed: number): number {
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const rng = new Rng(seed + i * 101);
    const swap = i % 2 === 1;
    const d = newDuel();
    d.phase = 'fight';
    const dist = rng.range(1.3, 1.55);
    d.f[0].x = -dist / 2;
    d.f[1].x = dist / 2;
    const A = hand(a, swap ? 1 : 0, rng), B = hand(b, swap ? 0 : 1, rng);
    for (let t = 0; t < 150 && d.phase === 'fight'; t++) {
      const x = A(d), y = B(d);
      if (swap) step(d, y, x); else step(d, x, y);
    }
    const mine = d.score[swap ? 1 : 0], theirs = d.score[swap ? 0 : 1];
    sum += mine > theirs ? 1 : mine < theirs ? 0 : 0.5;
  }
  return sum / n;
}
void distance;
