import { newDuel, step, type Guard, type HitReason, type Side } from '../engine/rules.ts';
import { Rng } from '../engine/rng.ts';
import { Brain, type Persona } from '../ai/brain.ts';
import type { Opponent } from '../ai/personas.ts';

export interface Tally {
  games: number;
  winA: number;
  exchanges: number;
  ticks: number;
  hits: number;
  mutual: number;
  timeouts: number;
  clean: number;
  rough: number;
  broken: number;
  whiffs: number;
  feints: number;
  cuts: number;
  quick: number;
  byGuard: Record<Guard, number>;
  reasons: Partial<Record<HitReason, number>>;
}

export const emptyTally = (): Tally => ({
  games: 0, winA: 0, exchanges: 0, ticks: 0, hits: 0, mutual: 0, timeouts: 0, clean: 0, rough: 0, broken: 0,
  whiffs: 0, feints: 0, cuts: 0, quick: 0, byGuard: { high: 0, middle: 0, low: 0, two: 0 }, reasons: {},
});

export function addTally(into: Tally, t: Tally): void {
  for (const k of Object.keys(t) as (keyof Tally)[]) {
    if (k === 'byGuard') for (const g of Object.keys(t.byGuard) as Guard[]) into.byGuard[g] += t.byGuard[g];
    else if (k === 'reasons') for (const r of Object.keys(t.reasons) as HitReason[]) into.reasons[r] = (into.reasons[r] ?? 0) + t.reasons[r]!;
    else into[k] += t[k];
  }
}

/** One duel. Sides are swapped by the caller, so a side can never help one mind. */
export function playDuel(a: Persona, b: Persona, seed: number, points = 2, out: Tally = emptyTally(), windup: [number, number] = [1, 1]): Side {
  const d = newDuel({ pointsToWin: points, windup });
  const rng = new Rng(seed);
  const A = new Brain(a, 0, new Rng(rng.next() * 4294967296));
  const B = new Brain(b, 1, new Rng(rng.next() * 4294967296));
  A.reset();
  B.reset();
  for (let guard = 0; guard < 60 * 60 * 20; guard++) {
    step(d, A.think(d), B.think(d));
    for (const e of d.events) {
      if (e.k === 'reset') { A.reset(); B.reset(); }
      else if (e.k === 'cut') out.cuts++;
      else if (e.k === 'feint') out.feints++;
      else if (e.k === 'whiff') out.whiffs++;
      else if (e.k === 'clean') out.clean++;
      else if (e.k === 'rough') out.rough++;
      else if (e.k === 'break') out.broken++;
      else if (e.k === 'mutual') out.mutual++;
      else if (e.k === 'timeout') out.timeouts++;
      else if (e.k === 'hit') {
        out.hits++;
        if (e.quick) out.quick++;
        out.byGuard[e.guard]++;
        out.reasons[e.reason] = (out.reasons[e.reason] ?? 0) + 1;
      }
    }
    if (d.phase === 'fight') out.ticks++;
    if (d.phase === 'over') break;
  }
  out.games++;
  out.exchanges += d.exchanges;
  const w: Side = d.score[0] > d.score[1] ? 0 : 1;
  if (w === 0) out.winA++;
  return w;
}

/** Share of duels won by `a`, over n duels with swapped sides. */
export function versus(a: Persona, b: Persona, n: number, seed: number, points = 2, out = emptyTally(), wa = 1, wb = 1): number {
  let wins = 0;
  for (let i = 0; i < n; i++) {
    if (i % 2 === 0) wins += playDuel(a, b, seed + i * 7919, points, out, [wa, wb]) === 0 ? 1 : 0;
    else wins += playDuel(b, a, seed + i * 7919, points, out, [wb, wa]) === 1 ? 1 : 0;
  }
  return wins / n;
}

/**
 * Share of duels won by a hand that only walks forward and presses the cut key about every `every` ticks.
 * The rhythm is uneven, like a real hand. A perfect rhythm gives results that depend on one tick.
 */
export function masher(o: Opponent, every: number, n: number, seed: number): number {
  let wins = 0;
  for (let i = 0; i < n; i++) {
    const d = newDuel({ pointsToWin: o.points, windup: [1, o.windup] });
    const mind = new Brain(o.persona, 1, new Rng(seed + i * 77));
    mind.reset();
    const hand = new Rng(seed * 31 + i);
    let next = hand.next() * every;
    for (let t = 1; d.phase !== 'over'; t++) {
      const cut = t >= next;
      if (cut) next = t + every * hand.range(0.6, 1.4);
      step(d, { move: 1, cut }, mind.think(d));
      if (d.events.some((e) => e.k === 'reset')) mind.reset();
    }
    if (d.score[0] > d.score[1]) wins++;
  }
  return wins / n;
}
