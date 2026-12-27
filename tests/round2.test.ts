import { describe, expect, it } from 'vitest';
import { LADDER } from '../src/ai/personas.ts';
import { dailyOf, dailyResult, dayKey } from '../src/daily.ts';
import { NO_INPUT, R, SPEC, distance, newDuel, step, type Duel, type DuelEvent, type Guard, type Input } from '../src/engine/rules.ts';
import { Hand } from '../src/input.ts';
import { Recorder, explain, spans } from '../src/replay.ts';
import { versus } from '../src/sim/arena.ts';
import { PANIC } from '../src/sim/field.ts';
import { CHOICES, meet } from '../src/sim/triangle.ts';

const cut: Input = { move: 0, cut: true };
const parry: Input = { move: 0, parry: true };
function setup(dist: number, g0: Guard = 'middle', g1: Guard = 'middle'): Duel {
  const d = newDuel();
  d.phase = 'fight';
  d.f[0].x = -dist / 2; d.f[1].x = dist / 2; d.f[0].guard = g0; d.f[1].guard = g1;
  return d;
}
function run(d: Duel, n: number, a: Record<number, Input> = {}, b: Record<number, Input> = {}, rec?: Recorder): DuelEvent[] {
  const out: DuelEvent[] = [];
  for (let i = 0; i < n; i++) { step(d, a[i] ?? NO_INPUT, b[i] ?? NO_INPUT); out.push(...d.events); rec?.add(d); }
  return out;
}
const kinds = (e: DuelEvent[]): string[] => e.map((x) => x.k);

describe('short presses', () => {
  it('a press and release between two ticks still gives one full step', () => {
    const h = new Hand(), d = setup(3);
    h.down('ArrowRight', 'fwd'); h.up('ArrowRight');
    step(d, h.read('middle'), NO_INPUT);
    for (let i = 0; i < 20; i++) step(d, h.read('middle'), NO_INPUT);
    expect(distance(d)).toBeCloseTo(3 - R.step, 5);
  });
  it('a tap during another act waits for its turn', () => {
    const d = setup(3);
    run(d, 40, { 0: { move: 0, tap: 1 }, 6: { move: 0, tap: 1 } });
    expect(distance(d)).toBeCloseTo(3 - 2 * R.step, 5);
  });
  it('a tap just before the start is kept, an old one is not', () => {
    for (const [at, moved] of [[R.readyTicks - 4, 1], [10, 0]] as const) {
      const d = newDuel();
      run(d, R.readyTicks + 30, { [at]: { move: 0, tap: 1 } });
      expect(distance(d)).toBeCloseTo(R.startDistance - moved * R.step, 5);
    }
  });
  it('a key that is held through a reset still works', () => {
    const h = new Hand();
    h.down('KeyD', 'fwd'); h.reset(true);
    expect(h.read('middle').move).toBe(1);
    h.reset();
    expect(h.read('middle').move).toBe(0);
  });
});

describe('the feint', () => {
  it('draws a parry and gives a fast cut that lands', () => {
    const e = run(setup(1.4), 70, { 0: cut, 10: { move: 0, guard: 'high' }, 36: cut }, { 20: parry });
    expect(kinds(e)).toContain('drawn');
    expect(e.find((x) => x.k === 'hit')).toMatchObject({ who: 0, quick: true, reason: 'parryEarly' });
  });
  it('a parry that is in time for the real cut is not a mistake', () => {
    for (let t = 29; t <= 37; t++) {
      const e = kinds(run(setup(1.4), 60, { 0: cut, 8: { move: 0, guard: 'low' }, 9: cut }, { [t]: parry }));
      if (e.includes('clean') || e.includes('rough')) expect(e).not.toContain('drawn');
    }
  });
  it('cannot create composure', () => {
    const d = setup(3);
    d.f[0].composure = 0;
    run(d, 12, { 0: cut, 2: { move: 0, guard: 'low' } });
    expect(d.f[0].composure).toBeLessThanOrEqual(1);
  });
  it('leaves the hands busy: no parry at once', () => {
    const d = setup(1.4);
    expect(kinds(run(d, 24, { 0: cut, 8: { move: 0, guard: 'high' }, 14: parry }))).not.toContain('parry');
  });
});

describe('fixes from the review', () => {
  it('two swords drop at zero composure, also from busy hands', () => {
    const d = setup(3, 'two');
    d.f[0].composure = 5;
    const busy = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [i, { move: 1 } as Input]));
    run(d, 200, busy);
    expect(d.f[0].guard).toBe('middle');
  });
  it('two people who walk into each other share the ground fairly', () => {
    const all = Object.fromEntries(Array.from({ length: 400 }, (_, i) => [i, { move: 1 } as Input]));
    const a = setup(2, 'low', 'high'), b = setup(2, 'high', 'low');
    run(a, 400, all, all); run(b, 400, all, all);
    expect(a.f[0].x + b.f[1].x).toBeCloseTo(0, 6);
    expect(distance(a)).toBeGreaterThanOrEqual(R.minDistance - 1e-9);
  });
  it('a cut that is about to land counts its lunge', () => {
    expect(kinds(run(setup(1.7), 40, { 0: cut }, { 3: cut }))).toContain('mutual');
    const e = kinds(run(setup(1.68, 'middle', 'low'), 40, { 0: cut }, { 3: cut }));
    expect(e.includes('mutual') || e.includes('hit')).toBe(true);
  });
  it('practice does not score', () => {
    const d = setup(1.4);
    d.cfg.practice = true;
    run(d, 40, { 0: cut });
    expect(d.phase).toBe('point');
    expect(d.score).toEqual([0, 0]);
  });
});

describe('the triangle', () => {
  it('cut beats feint, feint beats parry, parry beats cut', () => {
    expect(meet('cut', 'feint', 600, 1)).toBeGreaterThan(0.65);
    expect(meet('feint', 'parry', 600, 1)).toBeGreaterThan(0.65);
    expect(meet('parry', 'cut', 600, 1)).toBeGreaterThan(0.65);
    for (const c of CHOICES) expect(Math.abs(meet(c, c, 600, 1) - 0.5)).toBeLessThan(0.06);
  });
  it('a perfect first cut is not enough against the Woodcutter and the Storm', () => {
    for (const i of [0, 2]) expect(versus(PANIC, LADDER[i]!.persona, 400, 51, 2, undefined, 1, LADDER[i]!.windup)).toBeLessThan(0.8);
  });
});

describe('the replay', () => {
  it('explains a parry that came too early', () => {
    const rec = new Recorder(), d = setup(1.4);
    run(d, 60, { 0: cut }, { 1: parry }, rec);
    const v = explain(rec.frames)!;
    expect(v).toMatchObject({ winner: 0, reason: 'parryEarly', match: true, guards: ['middle', 'middle'], drawn: false });
    // The parry is over at 1 + 2 + 9 ticks. The cut lands at 27.
    expect(v.off).toBe(SPEC.middle.windup - (1 + R.parryStart + SPEC.middle.parryWindow) + 1);
    expect(v.dist).toBeLessThanOrEqual(v.blade);
    expect(rec.frames.length).toBeGreaterThan(v.hit);
    expect(spans(rec.frames, v.from, v.hit - 1).map((s) => `${s.side}${s.kind}`)).toEqual(['0cut', '1parry', '1open']);
  });
  it('explains a parry that came too late, and a feint', () => {
    const rec = new Recorder();
    run(setup(1.4), 40, { 0: cut }, { 26: parry }, rec);
    expect(explain(rec.frames)).toMatchObject({ reason: 'parryLate', off: 1 });
    const two = new Recorder();
    run(setup(1.4), 70, { 0: cut, 10: { move: 0, guard: 'high' }, 36: cut }, { 20: parry }, two);
    const v = explain(two.frames)!;
    expect(v).toMatchObject({ drawn: true, quick: true });
    expect(spans(two.frames, v.from, v.hit)[0]).toMatchObject({ side: 0, kind: 'false' });
  });
  it('has nothing to explain when both were cut', () => {
    const rec = new Recorder();
    run(setup(1.4), 60, { 0: cut }, { 0: cut }, rec);
    expect(explain(rec.frames)).toBeNull();
  });
});

describe('the daily duel', () => {
  it('is the same for the same date, and changes', () => {
    expect(dailyOf('2026-12-27')).toEqual(dailyOf('2026-12-27'));
    const month = Array.from({ length: 60 }, (_, i) => dailyOf(dayKey(new Date(2027, 0, 1 + i))));
    expect(new Set(month.map((d) => d.foe)).size).toBe(5);
    expect(new Set(month.map((d) => d.twist)).size).toBe(5);
  });
  it('counts only the first duel, and a row of days', () => {
    const a = dailyResult(null, '2026-12-31', 2, 0);
    expect(dailyResult(a, '2026-12-31', 0, 2)).toBe(a);
    const b = dailyResult(a, '2027-01-01', 2, 1);
    expect(b.streak).toBe(2);
    expect(dailyResult(b, '2027-01-03', 2, 1).streak).toBe(1);
    expect(dailyResult(b, '2027-01-02', 1, 2).streak).toBe(0);
  });
});
