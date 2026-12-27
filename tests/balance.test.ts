import { describe, expect, it } from 'vitest';
import { LADDER } from '../src/ai/personas.ts';
import { Brain } from '../src/ai/brain.ts';
import { Rng } from '../src/engine/rng.ts';
import { newDuel, step } from '../src/engine/rules.ts';
import { masher, playDuel, versus } from '../src/sim/arena.ts';
import { GUARD_FIELD, PANIC, PLAN_FIELD } from '../src/sim/field.ts';

describe('determinism', () => {
  it('the same seed gives the same duel, tick by tick', () => {
    const trace = (seed: number): string => {
      const d = newDuel();
      const a = new Brain(LADDER[2]!.persona, 0, new Rng(seed));
      const b = new Brain(LADDER[4]!.persona, 1, new Rng(seed + 1));
      let s = '';
      for (let i = 0; i < 3000 && d.phase !== 'over'; i++) {
        step(d, a.think(d), b.think(d));
        s += `${d.f[0].x.toFixed(6)},${d.f[1].x.toFixed(6)},${d.f[0].act};`;
      }
      return s + d.score.join('-');
    };
    expect(trace(7)).toBe(trace(7));
    expect(trace(7)).not.toBe(trace(8));
  });
  it('every duel ends', () => {
    for (let i = 0; i < 50; i++) expect([0, 1]).toContain(playDuel(LADDER[1]!.persona, LADDER[3]!.persona, i));
  });
});

/** Smaller and looser than `npm run sim`. It only catches a change that breaks the balance. */
describe('balance', () => {
  const n = 400;
  it('no single guard is far from even', () => {
    const { mixed, ...pure } = GUARD_FIELD;
    for (const p of Object.values(pure)) {
      const v = versus(p, mixed!, n, 11);
      expect(v).toBeGreaterThan(0.38);
      expect(v).toBeLessThan(0.62);
    }
  });
  it('no plan beats every other plan clearly', () => {
    const ps = Object.values(PLAN_FIELD);
    for (const a of ps) expect(Math.min(...ps.filter((b) => b !== a).map((b) => versus(a, b, n, 23)))).toBeLessThan(0.56);
  }, 30_000);
  it('panic does not beat a person who keeps the distance', () => {
    expect(versus(PANIC, PLAN_FIELD.distance!, n, 31)).toBeLessThan(0.5);
  });
  it('button mashing loses against every opponent', () => {
    for (const o of LADDER) expect(masher(o, 6, 200, 3)).toBeLessThan(0.35);
  });
  it('the last opponent is stronger than the first', () => {
    expect(versus(LADDER[4]!.persona, LADDER[0]!.persona, n, 41, 2, undefined, 1, LADDER[0]!.windup)).toBeGreaterThan(0.75);
  });
});
