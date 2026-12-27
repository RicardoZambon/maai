/** Eight short lessons. Each one is a small rule for the partner and a goal for the player. */
import { R, SPEC, distance, newDuel, reachOf, type Duel, type Guard, type Input } from './engine/rules.ts';

export interface Lesson {
  setup(d: Duel): void;
  partner(d: Duel, mem: Mem): Input;
  /** Returns the steps done in this tick, or -1 for a mistake that needs the second hint. */
  check(d: Duel, mem: Mem): number;
  goal: number;
  cue?: boolean;
}
export interface Mem { t: number; wait: number; flag: boolean; k: number; last: Guard }
export const newMem = (): Mem => ({ t: 0, wait: 0, flag: false, k: 0, last: 'middle' });

const still: Input = { move: 0 };
const has = (d: Duel, k: string, who?: number): boolean => d.events.some((e) => e.k === k && (who === undefined || ('who' in e && e.who === who)));
const at = (d: Duel, dist: number): void => { d.f[0].x = -dist / 2; d.f[1].x = dist / 2; };
const ORDER: Guard[] = ['high', 'low', 'middle'];

/** Keep a distance from the player. */
function keep(d: Duel, want: number): Input {
  const x = distance(d);
  if (d.f[1].act !== 'idle') return still;
  if (x > want + R.step * 0.9) return { move: 1 };
  if (x < want - R.step * 0.9 && d.f[1].x < R.arena - 0.4) return { move: -1 };
  return still;
}

export const LESSONS: Lesson[] = [
  {
    goal: 1, setup: (d) => at(d, 4.2), partner: () => still,
    check: (d, m) => (distance(d) <= reachOf(d.f[0].guard) && ++m.wait > 12 ? 1 : 0),
  },
  {
    goal: 1, setup: (d) => at(d, 2.6), partner: () => still,
    check: (d) => (has(d, 'hit', 0) ? 1 : has(d, 'whiff', 0) ? -1 : 0),
  },
  {
    goal: 1, setup: (d) => { at(d, 2.6); d.f[1].guard = 'high'; d.cfg.windup[1] = 1.5; },
    partner: (d, m) => {
      const f = d.f[1];
      if (f.act !== 'idle' || d.f[0].act === 'cut') return still;
      const edge = reachOf('high') - 0.1, x = distance(d);
      if (x <= edge && x > edge - R.step * 1.2) return ++m.wait > 45 ? ((m.wait = 0), { move: 0, cut: true }) : still;
      return x > edge ? { move: 1 } : { move: f.x < R.arena - 0.3 ? -1 : 0, cut: f.x >= R.arena - 0.3 && ++m.wait > 45 };
    },
    check: (d, m) => {
      if (has(d, 'whiff', 1)) { m.flag = true; m.t = 0; }
      if (m.flag && ++m.t > 80) m.flag = false;
      if (has(d, 'hit', 0)) return m.flag ? 1 : -1;
      return has(d, 'hit', 1) || has(d, 'whiff', 0) ? -1 : 0;
    },
  },
  {
    goal: 3, setup: (d) => { at(d, 2.7); d.f[1].guard = 'high'; },
    partner: (d, m) => {
      if (m.flag && d.f[1].act === 'idle') { m.flag = false; m.k++; return { move: 0, guard: ORDER[m.k % 3]! }; }
      return keep(d, 2.7);
    },
    check: (d, m) => {
      if (!m.flag && d.f[0].act !== 'guard' && d.f[1].act !== 'guard' && d.f[0].guard === d.f[1].guard && ORDER[m.k % 3] === d.f[1].guard) {
        if (++m.wait > 16) { m.wait = 0; m.flag = true; return 1; }
      } else m.wait = 0;
      return 0;
    },
  },
  {
    goal: 2, cue: true, setup: (d) => { at(d, 1.6); d.f[1].guard = 'middle'; d.cfg.windup[1] = 2; },
    partner: (d, m) => {
      const f = d.f[1];
      if (f.act !== 'idle' || d.f[0].act !== 'idle' || d.f[0].opening > 0) return still;
      if (distance(d) > SPEC.middle.blade - 0.05) return { move: 1 };
      return ++m.wait > 50 ? ((m.wait = 0), { move: 0, cut: true }) : still;
    },
    check: (d) => {
      const h = d.events.find((e) => e.k === 'hit');
      if (h?.k === 'hit' && h.who === 0 && h.quick) return 1;
      return h || has(d, 'rough', 0) ? -1 : 0;
    },
  },
  {
    goal: 1, setup: (d) => at(d, 1.6),
    partner: (d, m) => {
      const p = d.f[0], f = d.f[1];
      if (p.act === 'cut') {
        // The partner answers the first movement, like a nervous person.
        if (!m.flag && p.t >= 15) { m.flag = true; return { move: 0, parry: true }; }
        // After a feint the parry is already on its way.
        return still;
      }
      if (m.flag && f.act === 'idle') m.flag = false;
      if (has(d, 'feint', 0)) { m.flag = true; return { move: 0, parry: true }; }
      if (f.act === 'idle' && p.act === 'idle' && f.guard !== p.guard) return { move: 0, guard: p.guard === 'two' ? 'middle' : p.guard };
      return keep(d, 1.6);
    },
    check: (d, m) => {
      if (has(d, 'feint', 0)) m.t = 90;
      if (m.t > 0) m.t--;
      if (has(d, 'hit', 0)) return m.t > 0 ? 1 : -1;
      return has(d, 'clean', 1) || has(d, 'rough', 1) ? -1 : 0;
    },
  },
  {
    goal: 1, setup: (d) => { at(d, 3.2); d.f[0].composure = 4; }, partner: () => still,
    check: (d) => (d.f[0].composure >= 50 ? 1 : 0),
  },
  {
    goal: 2, cue: true, setup: (d) => { at(d, 1.6); d.cfg.windup[1] = 2; d.f[0].composure = 100; d.f[1].guard = 'high'; },
    partner: (d, m) => {
      const f = d.f[1];
      if (m.flag && f.act === 'idle') { m.flag = false; m.k++; return { move: 0, guard: ORDER[m.k % 3]! }; }
      if (f.act !== 'idle' || d.f[0].act !== 'idle' || d.f[0].guard !== 'two') return still;
      if (distance(d) > SPEC[f.guard].blade - 0.02) return { move: 1 };
      return ++m.wait > 45 ? ((m.wait = 0), (m.flag = true), { move: 0, cut: true }) : still;
    },
    check: (d) => {
      const c = d.events.find((e) => e.k === 'clean');
      if (c && d.f[0].guard === 'two') { d.f[0].composure = Math.max(d.f[0].composure, 60); return 1; }
      return has(d, 'hit', 1) || has(d, 'rough', 0) ? -1 : 0;
    },
  },
];

export function startLesson(i: number): Duel {
  const d = newDuel({ practice: true, windup: [1, 1] });
  d.phase = 'fight';
  LESSONS[i]!.setup(d);
  return d;
}
