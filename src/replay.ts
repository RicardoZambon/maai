/** Records the last exchange, and finds out why it was won. No screen here. */
import { R, SPEC, type Duel, type DuelEvent, type Fighter, type Guard, type HitReason, type Side } from './engine/rules.ts';

export interface Frame { f: [Fighter, Fighter]; events: DuelEvent[] }

export interface Verdict {
  winner: Side;
  reason: HitReason;
  /** Distance at the impact, and the length of the blade that landed. */
  dist: number;
  blade: number;
  guards: [Guard, Guard];
  /** The guard of the loser could stop this cut cleanly. */
  match: boolean;
  /** Size of the timing mistake in ticks. The meaning depends on the reason. */
  off: number;
  quick: boolean;
  /** The winner made a feint, and the loser parried it. */
  drawn: boolean;
  /** Frame of the impact, and the frame where the replay should start. */
  hit: number;
  from: number;
}

const MAX = 60 * 42;
const AFTER = 26;

export class Recorder {
  frames: Frame[] = [];
  private tail = 0;

  /** Call after each tick. */
  add(d: Duel): void {
    if (d.events.some((e) => e.k === 'fight')) { this.frames = []; this.tail = 0; }
    if (d.phase !== 'fight' && this.tail >= AFTER) return;
    if (d.phase === 'ready' || d.phase === 'over') return;
    if (d.phase === 'point') this.tail++;
    this.frames.push({ f: [{ ...d.f[0] }, { ...d.f[1] }], events: d.events });
    if (this.frames.length > MAX) this.frames.shift();
  }
  clear(): void { this.frames = []; this.tail = 0; }
}

/** Explains a recorded exchange. Null when nobody was cut, or when both were. */
export function explain(frames: readonly Frame[]): Verdict | null {
  const hit = frames.findLastIndex((x) => x.events.some((e) => e.k === 'hit'));
  if (hit < 1) return null;
  const e = frames[hit]!.events.find((x) => x.k === 'hit')!;
  if (e.k !== 'hit') return null;
  const w = e.who, l: Side = w === 0 ? 1 : 0;
  // The loser as they were one tick before the blade arrived.
  const before = frames[hit - 1]!;
  const v = before.f[l], t = v.t + 1;
  const end = R.parryStart + v.parryWindow;
  const start = frames.findLastIndex((x, i) => i <= hit && x.events.some((y) => y.k === 'cut' && y.who === w));
  const off = e.reason === 'parryEarly' ? t - end + 1
    : e.reason === 'parryLate' ? R.parryStart - t
    : e.reason === 'waiting' ? hit - start
    : Math.max(0, v.dur - t);
  const lastFeint = frames.findLastIndex((x) => x.events.some((y) => y.k === 'drawn' && y.who === w));
  const g = v.act === 'guard' ? v.to : v.guard;
  // Go back to the first action that belongs to the end: the feint, or the cut that was parried.
  let from = start;
  for (let i = start; i >= 0 && i > start - 75; i--) if (frames[i]!.events.some((y) => y.k === 'cut')) from = i;
  return {
    winner: w, reason: e.reason, dist: frames[hit]!.f[1].x - frames[hit]!.f[0].x, blade: SPEC[e.guard].blade, guards: w === 0 ? [e.guard, g] : [g, e.guard],
    match: v.guard === 'two' || v.guard === e.guard, off: Math.max(1, off), quick: e.quick, drawn: lastFeint >= 0 && hit - lastFeint < 60, hit, from: Math.max(0, from - 24),
  };
}

export type Span = { side: Side; kind: 'cut' | 'false' | 'parry' | 'open' | 'step'; a: number; b: number };

/** What each person did over time, as strokes for the time line. */
export function spans(frames: readonly Frame[], from: number, to: number): Span[] {
  const out: Span[] = [];
  for (const side of [0, 1] as const) {
    let cur: Span | null = null;
    for (let i = from; i <= to && i < frames.length; i++) {
      const f = frames[i]!.f[side];
      const live = f.act === 'parry' && f.t < R.parryStart + f.parryWindow;
      const kind: Span['kind'] | null = f.act === 'cut' ? 'cut' : live ? 'parry' : f.act === 'step' ? 'step'
        : f.act === 'parry' || f.act === 'recover' || f.act === 'stagger' || f.act === 'rough' ? 'open' : null;
      const fresh = frames[i]!.events.some((e) => (e.k === 'cut' || e.k === 'parry') && e.who === side);
      if (frames[i]!.events.some((e) => e.k === 'feint' && e.who === side) && cur?.kind === 'cut') cur.kind = 'false';
      if (cur && cur.kind === kind && !fresh) cur.b = i;
      else { cur = kind ? { side, kind, a: i, b: i } : null; if (cur) out.push(cur); }
    }
  }
  return out;
}
