import { describe, expect, it } from 'vitest';
import {
  NO_INPUT, R, SPEC, distance, newDuel, step, windupOf,
  type Duel, type DuelEvent, type Guard, type Input,
} from '../src/engine/rules.ts';

const cut: Input = { move: 0, cut: true };
const parry: Input = { move: 0, parry: true };

/** A duel in the fight phase, with the given distance and guards. */
function setup(dist: number, g0: Guard = 'middle', g1: Guard = 'middle'): Duel {
  const d = newDuel();
  d.phase = 'fight';
  d.t = 0;
  d.f[0].x = -dist / 2;
  d.f[1].x = dist / 2;
  d.f[0].guard = g0;
  d.f[1].guard = g1;
  return d;
}
/** Run n ticks. Inputs are given by tick number. */
function run(d: Duel, n: number, a: Record<number, Input> = {}, b: Record<number, Input> = {}): DuelEvent[] {
  const out: DuelEvent[] = [];
  for (let i = 0; i < n; i++) {
    step(d, a[i] ?? NO_INPUT, b[i] ?? NO_INPUT);
    out.push(...d.events);
  }
  return out;
}
const kinds = (e: DuelEvent[]): string[] => e.map((x) => x.k);

describe('distance', () => {
  it('a cut inside its reach wins the exchange', () => {
    const d = setup(1.5);
    const e = run(d, 40, { 0: cut });
    expect(kinds(e)).toContain('hit');
    expect(d.score).toEqual([1, 0]);
    expect(d.phase).toBe('point');
  });
  it('a cut from too far misses and leaves the fighter open for longer', () => {
    const d = setup(2.6);
    const e = run(d, SPEC.middle.windup + 1, { 0: cut });
    expect(kinds(e)).toContain('whiff');
    expect(d.f[0].act).toBe('recover');
    expect(d.f[0].dur).toBe(SPEC.middle.recover + R.missTicks);
  });
  it('one step back in time makes a cut at the edge miss', () => {
    const edge = SPEC.high.blade + SPEC.high.lunge - 0.05;
    const hit = run(setup(edge, 'high'), 40, { 0: cut });
    const miss = run(setup(edge, 'high'), 40, { 0: cut }, { 14: { move: -1 } });
    expect(kinds(hit)).toContain('hit');
    expect(kinds(miss)).toContain('whiff');
  });
  it('fighters cannot pass each other or leave the ground', () => {
    const d = setup(2);
    const all = Object.fromEntries(Array.from({ length: 400 }, (_, i) => [i, { move: 1 } as Input]));
    run(d, 400, all, {});
    expect(distance(d)).toBeGreaterThanOrEqual(R.minDistance - 1e-9);
    const back = Object.fromEntries(Array.from({ length: 900 }, (_, i) => [i, { move: -1 } as Input]));
    run(d, 900, back, {});
    expect(d.f[0].x).toBeGreaterThanOrEqual(-R.arena);
  });
});

describe('parry', () => {
  const at = SPEC.middle.windup - 6;
  it('is clean in the matching guard and gives a counter that cannot be stopped', () => {
    const d = setup(1.5);
    const e = run(d, 80, { 0: cut }, { [at]: parry, [SPEC.middle.windup + 6]: cut });
    expect(kinds(e)).toContain('clean');
    expect(e.find((x) => x.k === 'hit')).toMatchObject({ who: 1, quick: true, reason: 'staggered' });
  });
  it('is rough in another guard: no counter, and composure is lost', () => {
    const d = setup(1.5, 'middle', 'low');
    const e = run(d, 40, { 0: cut }, { [at]: parry });
    expect(kinds(e)).toContain('rough');
    expect(d.f[1].opening).toBe(0);
    expect(d.f[1].composure).toBeLessThan(R.startComposure - SPEC.middle.weight);
  });
  it('is clean on every line with two swords', () => {
    for (const g of ['high', 'middle', 'low'] as const) {
      const d = setup(1.4, g, 'two');
      const e = run(d, 45, { 0: cut }, { [SPEC[g].windup - 5]: parry });
      expect(kinds(e)).toContain('clean');
    }
  });
  it('fails when it is too early or too late, and says why', () => {
    const early = run(setup(1.5), 45, { 0: cut }, { 2: parry });
    expect(early.find((x) => x.k === 'hit')).toMatchObject({ reason: 'parryEarly' });
    const late = run(setup(1.5), 45, { 0: cut }, { [SPEC.middle.windup - 1]: parry });
    expect(late.find((x) => x.k === 'hit')).toMatchObject({ reason: 'parryLate' });
  });
  it('breaks when composure is gone', () => {
    const d = setup(1.5, 'high', 'low');
    d.f[1].composure = 30;
    const e = run(d, 40, { 0: cut }, { [SPEC.high.windup - 6]: parry });
    expect(kinds(e)).toContain('break');
    expect(d.f[1].act).toBe('stagger');
  });
});

describe('feint', () => {
  it('a guard change early in the wind-up is a feint', () => {
    const d = setup(1.5);
    const e = run(d, 45, { 0: cut, 8: { move: 0, guard: 'high' } });
    expect(kinds(e)).toContain('feint');
    expect(kinds(e)).not.toContain('hit');
    expect(d.f[0].guard).toBe('high');
  });
  it('a guard change late in the wind-up does not stop the cut', () => {
    const e = run(setup(1.5), 45, { 0: cut, 20: { move: 0, guard: 'high' } });
    expect(kinds(e)).toContain('hit');
    expect(kinds(e)).not.toContain('feint');
  });
  it('beats a person who parries the first movement', () => {
    const d = setup(1.4);
    const e = run(d, 80, { 0: cut, 11: { move: 0, guard: 'high' }, 18: cut }, { 20: parry });
    expect(e.find((x) => x.k === 'hit')).toMatchObject({ who: 0, reason: 'parryEarly' });
  });
});

describe('composure', () => {
  it('returns when the fighter is calm, and falls when the fighter acts', () => {
    const d = setup(3);
    run(d, 120);
    const calm = d.f[0].composure;
    expect(calm).toBeGreaterThan(R.startComposure);
    run(d, 1, { 0: cut });
    expect(d.f[0].composure).toBeCloseTo(calm - R.cost.cut, 0);
  });
  it('makes a shaken fighter slower', () => {
    const d = setup(3);
    const normal = windupOf(d, 0);
    d.f[0].composure = 10;
    expect(windupOf(d, 0)).toBeGreaterThan(normal);
  });
  it('drains with two swords, and the second sword drops at zero', () => {
    const d = setup(3, 'two');
    d.f[0].composure = 5;
    run(d, 200);
    expect(d.f[0].guard).toBe('middle');
  });
});

describe('end of an exchange', () => {
  it('nobody scores when both cuts land together', () => {
    const d = setup(1.5);
    const e = run(d, 40, { 0: cut }, { 1: cut });
    expect(kinds(e)).toContain('mutual');
    expect(d.score).toEqual([0, 0]);
  });
  it('gives the point to the person who holds more ground when time ends', () => {
    const d = setup(3);
    d.f[0].x += 1;
    d.f[1].x += 1;
    d.t = R.limitTicks - 1;
    const e = run(d, 1);
    expect(e).toContainEqual({ k: 'timeout', who: 0 });
  });
  it('ends the duel at the target score', () => {
    const d = setup(1.5);
    d.score = [1, 0];
    const e = run(d, 40 + R.pointTicks, { 0: cut });
    expect(e).toContainEqual({ k: 'over', who: 0 });
    expect(d.phase).toBe('over');
  });
});
