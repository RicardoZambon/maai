/**
 * The rules of the duel. Pure logic: no screen, no clock, no global state.
 * Time is counted in ticks (60 per second). Distance is in metres.
 */
export const TICKS = 60;

export type Side = 0 | 1;
export type Guard = 'high' | 'middle' | 'low' | 'two';
export const GUARDS: readonly Guard[] = ['high', 'middle', 'low', 'two'];

export interface GuardSpec {
  /** Ticks from the start of the cut to the impact. */
  windup: number;
  /** Ticks the fighter is open after a cut. */
  recover: number;
  /** Length of the blade line, without the lunge. */
  blade: number;
  /** How far the cut carries the body forward. */
  lunge: number;
  stepTicks: number;
  parryWindow: number;
  /** Composure lost by a person who parries this cut in the wrong guard. */
  weight: number;
  /** Composure change per second while calm. */
  calm: number;
}

export const SPEC: Record<Guard, GuardSpec> = {
  high: { windup: 29, recover: 32, blade: 2.05, lunge: 0.15, stepTicks: 11, parryWindow: 8, weight: 36, calm: 9 },
  middle: { windup: 27, recover: 28, blade: 1.56, lunge: 0.15, stepTicks: 10, parryWindow: 9, weight: 28, calm: 13 },
  low: { windup: 26, recover: 26, blade: 1.25, lunge: 0.6, stepTicks: 8, parryWindow: 9, weight: 30, calm: 10 },
  two: { windup: 25, recover: 28, blade: 1.56, lunge: 0.1, stepTicks: 10, parryWindow: 8, weight: 28, calm: -4 },
};

export const R = {
  step: 0.34,
  /** Composure at the start of an exchange. Waiting calmly brings more. */
  startComposure: 70,
  /** A step back takes longer than a step in. */
  backTicks: 3,
  arena: 3.8,
  startDistance: 3.4,
  minDistance: 0.85,
  guardTicks: 12,
  /** A feint moves into the new guard faster. */
  feintTicks: 5,
  /** A change of guard before this part of the wind-up turns the cut into a feint. */
  feintUntil: 0.55,
  lungeTicks: 8,
  /** Extra ticks a fighter is open when the cut meets only air. */
  missTicks: 14,
  parryStart: 2,
  parryTail: 24,
  roughRecover: 14,
  roughPush: 0.15,
  stagger: 30,
  guardBreak: 46,
  counterTicks: 40,
  counterWindup: 13,
  mutualTicks: 3,
  buffer: 9,
  shakenBelow: 25,
  shakenWindup: 1.5,
  shakenParry: 3,
  calmDelay: 18,
  cost: { cut: 24, parry: 21, guard: 3, two: 18, back: 7, staggered: 12, miss: 12, blocked: 8 },
  cleanReward: 10,
  /** A feint gets part of the price of the cut back. */
  feintRefund: 16,
  /** For this long after a feint, a parry by the other person counts as drawn out. */
  baitTicks: 34,
  /** The hands are busy after a feint. No parry for this long. */
  bareTicks: 22,
  readyTicks: 75,
  pointTicks: 130,
  limitTicks: 40 * TICKS,
  groundMargin: 0.2,
} as const;

export interface Input {
  /** 1 steps toward the opponent, -1 steps away. */
  move: -1 | 0 | 1;
  /** A new press of a step key. It is kept for a moment, so a very short press still gives one step. */
  tap?: -1 | 0 | 1 | undefined;
  guard?: Guard | undefined;
  cut?: boolean | undefined;
  parry?: boolean | undefined;
}
export const NO_INPUT: Input = { move: 0 };

export type Act = 'idle' | 'step' | 'guard' | 'cut' | 'recover' | 'parry' | 'rough' | 'stagger' | 'fallen';

export interface Fighter {
  x: number;
  guard: Guard;
  act: Act;
  t: number;
  dur: number;
  /** Direction of the current step. */
  dir: -1 | 0 | 1;
  /** Guard the fighter is changing to. */
  to: Guard;
  /** The current cut is a fast counter. */
  quick: boolean;
  composure: number;
  calm: number;
  /** Ticks left to start a fast counter. */
  opening: number;
  /** Ticks left in which a parry against the last feint is a mistake. */
  bait: number;
  /** Ticks left without a parry after a feint. */
  bare: number;
  /** Counts the cuts, so that observers can tell one from the next. */
  cuts: number;
  parryWindow: number;
  bufCut: number;
  bufParry: number;
  bufGuard: Guard | null;
  bufGuardT: number;
  bufMove: -1 | 0 | 1;
  bufMoveT: number;
}

/** What the loser was doing when the blade arrived. The game uses it to explain a loss. */
export type HitReason = 'waiting' | 'parryEarly' | 'parryLate' | 'cutting' | 'recovering' | 'guard' | 'stepping' | 'staggered';

export type DuelEvent =
  | { k: 'cut'; who: Side; guard: Guard; quick: boolean }
  | { k: 'feint'; who: Side }
  /** The feint of `who` drew a parry. */
  | { k: 'drawn'; who: Side }
  | { k: 'step'; who: Side; dir: -1 | 1 }
  | { k: 'guard'; who: Side; to: Guard }
  | { k: 'parry'; who: Side }
  | { k: 'whiff'; who: Side; guard: Guard; by: number }
  | { k: 'clean'; who: Side; guard: Guard }
  | { k: 'rough'; who: Side; guard: Guard }
  | { k: 'break'; who: Side }
  | { k: 'hit'; who: Side; guard: Guard; reason: HitReason; quick: boolean }
  | { k: 'mutual' }
  | { k: 'timeout'; who: Side | null }
  | { k: 'fight' }
  | { k: 'reset' }
  | { k: 'over'; who: Side };

export interface DuelConfig {
  pointsToWin: number;
  /** Scale of the wind-up for each side. 1.2 is slower and easier to read. */
  windup: [number, number];
  /** Practice: hits do not score and the clock does not run. */
  practice: boolean;
}

export interface Duel {
  cfg: DuelConfig;
  f: [Fighter, Fighter];
  phase: 'ready' | 'fight' | 'point' | 'over';
  t: number;
  tick: number;
  score: [number, number];
  exchanges: number;
  events: DuelEvent[];
}

const other = (s: Side): Side => (s === 0 ? 1 : 0);

function newFighter(x: number): Fighter {
  return {
    x, guard: 'middle', act: 'idle', t: 0, dur: 0, dir: 0, to: 'middle', quick: false,
    composure: R.startComposure, calm: 0, opening: 0, bait: 0, bare: 0, cuts: 0, parryWindow: 0,
    bufCut: 0, bufParry: 0, bufGuard: null, bufGuardT: 0, bufMove: 0, bufMoveT: 0,
  };
}

export function newDuel(cfg: Partial<DuelConfig> = {}): Duel {
  const half = R.startDistance / 2;
  return {
    cfg: { pointsToWin: 2, windup: [1, 1], practice: false, ...cfg },
    f: [newFighter(-half), newFighter(half)],
    phase: 'ready', t: 0, tick: 0, score: [0, 0], exchanges: 0, events: [],
  };
}

export const distance = (d: Duel): number => d.f[1].x - d.f[0].x;
export const reachOf = (g: Guard): number => SPEC[g].blade + SPEC[g].lunge;
export const isShaken = (f: Fighter): boolean => f.composure < R.shakenBelow;
/** Positive when side 0 holds more ground. */
export const ground = (d: Duel): number => (d.f[0].x + d.f[1].x) / 2;
export const canFeint = (f: Fighter): boolean => f.act === 'cut' && !f.quick && f.t < f.dur * R.feintUntil;

export function windupOf(d: Duel, s: Side): number {
  const f = d.f[s];
  if (f.opening > 0) return R.counterWindup;
  const slow = isShaken(f) ? R.shakenWindup : 1;
  return Math.round(SPEC[f.guard].windup * d.cfg.windup[s] * slow);
}

const spend = (f: Fighter, n: number): void => {
  f.composure = Math.max(0, f.composure - n);
  f.calm = 0;
};

function set(f: Fighter, act: Act, dur: number): void {
  f.act = act;
  f.t = 0;
  f.dur = dur;
}

/** Move without passing the edge or the other person. */
function shift(d: Duel, s: Side, dx: number): void {
  const f = d.f[s];
  const o = d.f[other(s)];
  const face = s === 0 ? 1 : -1;
  let x = f.x + dx * face;
  if (s === 0) x = Math.min(x, o.x - R.minDistance);
  else x = Math.max(x, o.x + R.minDistance);
  if (dx > 0 && (x - f.x) * face < 0) x = f.x;
  f.x = Math.max(-R.arena, Math.min(R.arena, x));
}

function readInput(f: Fighter, i: Input): void {
  if (i.cut) { f.bufCut = R.buffer; f.bufParry = 0; }
  if (i.parry) { f.bufParry = R.buffer; f.bufCut = 0; }
  if (i.guard) { f.bufGuard = i.guard; f.bufGuardT = R.buffer + 6; }
  if (i.tap) { f.bufMove = i.tap; f.bufMoveT = R.buffer + 6; }
}

function startGuard(d: Duel, s: Side, g: Guard, ticks: number = R.guardTicks): void {
  const f = d.f[s];
  spend(f, g === 'two' ? R.cost.two : R.cost.guard);
  f.to = g;
  set(f, 'guard', ticks);
  d.events.push({ k: 'guard', who: s, to: g });
}

function startAction(d: Duel, s: Side, i: Input): void {
  const f = d.f[s];
  const move = i.move !== 0 ? i.move : f.bufMove;
  if (f.bufParry > 0 && f.bare === 0) {
    f.bufParry = 0;
    f.parryWindow = SPEC[f.guard].parryWindow - (isShaken(f) ? R.shakenParry : 0);
    spend(f, R.cost.parry);
    set(f, 'parry', R.parryStart + f.parryWindow + R.parryTail);
    d.events.push({ k: 'parry', who: s });
  } else if (f.bufCut > 0) {
    f.bufCut = 0;
    // Only a guard pressed after the cut began is a feint.
    f.bufGuard = null;
    const dur = windupOf(d, s);
    f.quick = f.opening > 0;
    f.opening = 0;
    f.cuts++;
    spend(f, R.cost.cut);
    set(f, 'cut', dur);
    d.events.push({ k: 'cut', who: s, guard: f.guard, quick: f.quick });
  } else if (f.bufGuard !== null && f.bufGuard !== f.guard) {
    const g = f.bufGuard;
    f.bufGuard = null;
    // Two swords need a calm mind.
    if (g !== 'two' || f.composure >= R.shakenBelow) startGuard(d, s, g);
  } else if (move !== 0) {
    f.bufMove = 0;
    f.dir = move;
    if (move < 0) spend(f, R.cost.back);
    set(f, 'step', SPEC[f.guard].stepTicks + (move < 0 ? R.backTicks : 0));
    d.events.push({ k: 'step', who: s, dir: move });
  }
}

function advance(d: Duel, s: Side, i: Input): boolean {
  const f = d.f[s];
  readInput(f, i);
  let impact = false;
  if (f.act !== 'idle') {
    f.t++;
    if (f.act === 'step') {
      // Fast at the start, then settle.
      const p = f.t / f.dur;
      const q = (f.t - 1) / f.dur;
      shift(d, s, f.dir * R.step * (p * (2 - p) - q * (2 - q)));
    } else if (f.act === 'cut') {
      if (f.bufGuard !== null && f.bufGuard !== f.guard && canFeint(f)) {
        const g = f.bufGuard;
        f.bufGuard = null;
        f.bufCut = 0;
        if (g !== 'two' || f.composure >= R.shakenBelow) {
          d.events.push({ k: 'feint', who: s });
          f.composure = Math.min(100, f.composure + R.feintRefund);
          startGuard(d, s, g, R.feintTicks);
          f.bait = R.baitTicks;
          f.bare = R.bareTicks;
        }
      } else if (f.dur - f.t < R.lungeTicks) {
        shift(d, s, SPEC[f.guard].lunge / R.lungeTicks);
      }
      if (f.act === 'cut' && f.t >= f.dur) impact = true;
    }
    if (!impact && f.act !== 'fallen' && f.t >= f.dur) {
      if (f.act === 'guard') f.guard = f.to;
      set(f, 'idle', 0);
    }
  }
  // A parry can stop a step. The hands are faster than the feet.
  if (f.act === 'idle' || (f.act === 'step' && f.bufParry > 0 && f.bare === 0)) startAction(d, s, i);

  if (f.opening > 0) f.opening--;
  if (f.bait > 0) f.bait--;
  if (f.bare > 0) f.bare--;
  if (f.bufMoveT > 0 && --f.bufMoveT === 0) f.bufMove = 0;
  if (f.bufCut > 0) f.bufCut--;
  if (f.bufParry > 0) f.bufParry--;
  if (f.bufGuardT > 0 && --f.bufGuardT === 0) f.bufGuard = null;

  // Composure returns to a person who is calm.
  if (f.act === 'idle' || (f.act === 'step' && f.dir > 0)) f.calm++;
  const rate = SPEC[f.guard].calm / TICKS;
  if (rate < 0) {
    f.composure = Math.max(0, f.composure + rate);
    // The second sword drops when composure is gone.
    if (f.composure <= 0 && f.guard === 'two' && f.act === 'idle') startGuard(d, s, 'middle');
  } else if (f.calm > R.calmDelay) {
    f.composure = Math.min(100, f.composure + rate * (f.act === 'idle' ? 1 : 0.5));
  }
  return impact;
}

const parryActive = (f: Fighter): boolean =>
  f.act === 'parry' && f.t >= R.parryStart && f.t < R.parryStart + f.parryWindow;

/** A parry against a feint meets only air. The person who made the feint sees it and gets a fast cut. */
function drawOut(d: Duel): void {
  for (const s of [0, 1] as const) {
    const f = d.f[s];
    const v = d.f[other(s)];
    if (f.bait === 0 || v.act !== 'parry' || v.t > R.parryStart + v.parryWindow) continue;
    f.bait = 0;
    if (f.act !== 'cut') f.opening = R.counterTicks;
    f.composure = Math.min(100, f.composure + R.cleanReward);
    d.events.push({ k: 'drawn', who: s });
  }
}

const matches = (def: Guard, cut: Guard): boolean => def === 'two' || def === cut;

function reasonFor(f: Fighter): HitReason {
  switch (f.act) {
    case 'parry': return f.t < R.parryStart ? 'parryLate' : 'parryEarly';
    case 'cut': return 'cutting';
    case 'recover': case 'rough': return 'recovering';
    case 'guard': return 'guard';
    case 'step': return 'stepping';
    case 'stagger': return 'staggered';
    default: return 'waiting';
  }
}

function resolve(d: Duel, impact: [boolean, boolean]): void {
  const dist = distance(d);
  const hits: [boolean, boolean] = [false, false];
  for (const s of [0, 1] as const) {
    if (!impact[s]) continue;
    const a = d.f[s];
    const v = d.f[other(s)];
    const g = a.guard;
    const blade = SPEC[g].blade;
    if (dist > blade + 0.001) {
      d.events.push({ k: 'whiff', who: s, guard: g, by: dist - blade });
      spend(a, R.cost.miss);
      set(a, 'recover', SPEC[g].recover + R.missTicks);
    } else if (parryActive(v)) {
      if (matches(v.guard, g)) {
        d.events.push({ k: 'clean', who: other(s), guard: g });
        spend(a, R.cost.staggered);
        set(a, 'stagger', R.stagger);
        v.composure = Math.min(100, v.composure + R.cleanReward);
        v.opening = R.counterTicks;
        v.bufParry = 0;
        set(v, 'idle', 0);
      } else if (v.composure <= SPEC[g].weight) {
        d.events.push({ k: 'break', who: other(s) });
        spend(v, 100);
        set(v, 'stagger', R.guardBreak);
        set(a, 'recover', Math.round(SPEC[g].recover * 0.5));
      } else {
        d.events.push({ k: 'rough', who: other(s), guard: g });
        spend(v, SPEC[g].weight);
        shift(d, other(s), -R.roughPush);
        set(v, 'rough', R.roughRecover);
        spend(a, R.cost.blocked);
        set(a, 'recover', SPEC[g].recover);
      }
    } else {
      hits[s] = true;
    }
  }
  if (!hits[0] && !hits[1]) return;

  // A cut that is about to land still lands: both are cut.
  const one: Side = hits[0] ? 0 : 1;
  const v = d.f[other(one)];
  const near = v.act === 'cut' && v.dur - v.t <= R.mutualTicks && dist <= SPEC[v.guard].blade;
  d.exchanges++;
  if ((hits[0] && hits[1]) || near) {
    d.events.push({ k: 'mutual' });
    for (const f of d.f) set(f, d.cfg.practice ? 'stagger' : 'fallen', R.stagger);
  } else {
    d.events.push({ k: 'hit', who: one, guard: d.f[one].guard, reason: reasonFor(v), quick: d.f[one].quick });
    set(d.f[one], 'recover', SPEC[d.f[one].guard].recover);
    set(v, 'fallen', 0);
    d.score[one]++;
  }
  d.phase = 'point';
  d.t = 0;
}

function place(d: Duel): void {
  const half = R.startDistance / 2;
  d.f = [newFighter(-half), newFighter(half)];
}

/** Run one tick. `events` holds only what happened in this tick. */
export function step(d: Duel, a: Input, b: Input): void {
  d.events = [];
  d.tick++;
  d.t++;
  if (d.phase === 'ready') {
    // A step pressed just before the start is not lost.
    for (const [f, i] of [[d.f[0], a], [d.f[1], b]] as const) {
      if (i.tap) { f.bufMove = i.tap; f.bufMoveT = R.buffer + 6; } else if (f.bufMoveT > 0 && --f.bufMoveT === 0) f.bufMove = 0;
    }
    if (d.t >= R.readyTicks) {
      d.phase = 'fight';
      d.t = 0;
      d.events.push({ k: 'fight' });
    }
  } else if (d.phase === 'fight') {
    const i0 = advance(d, 0, a);
    const i1 = advance(d, 1, b);
    drawOut(d);
    if (i0 || i1) resolve(d, [i0, i1]);
    if (d.phase === 'fight' && !d.cfg.practice && d.t >= R.limitTicks) {
      const g = ground(d);
      const who: Side | null = g > R.groundMargin ? 0 : g < -R.groundMargin ? 1 : null;
      if (who !== null) d.score[who]++;
      d.exchanges++;
      d.events.push({ k: 'timeout', who });
      d.phase = 'point';
      d.t = 0;
    }
  } else if (d.phase === 'point') {
    for (const f of d.f) {
      if (f.act === 'fallen') f.t++;
      else if (f.act !== 'idle' && ++f.t >= f.dur) {
        if (f.act === 'guard') f.guard = f.to;
        set(f, 'idle', 0);
      }
    }
    if (d.t >= R.pointTicks) {
      const w = d.score[0] >= d.cfg.pointsToWin ? 0 : d.score[1] >= d.cfg.pointsToWin ? 1 : null;
      if (w !== null && !d.cfg.practice) {
        d.phase = 'over';
        d.events.push({ k: 'over', who: w });
      } else {
        place(d);
        d.phase = 'ready';
        d.t = 0;
        d.events.push({ k: 'reset' });
      }
    }
  }
}
