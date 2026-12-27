import {
  GUARDS, R, canFeint, distance, isShaken, reachOf, windupOf,
  type Duel, type Guard, type Input, type Side, type Act,
} from '../engine/rules.ts';
import { Rng } from '../engine/rng.ts';

/** A personality is a set of numbers. All opponents share the same mind. */
export interface Persona {
  /** Ticks before the mind sees what the eyes see. A person needs about 14 to 18. */
  delay: number;
  /** Error of the parry timing, in ticks. */
  timing: number;
  /** Relative wish for each guard: high, middle, low, two. */
  guards: [number, number, number, number];
  /** Chance per second to change guard. */
  restless: number;
  /** Chance to take the same guard as the opponent when changing. */
  mirror: number;
  /** Extra distance kept outside the opponent's reach. Negative stands inside. */
  gap: number;
  /** How far inside its reach the mind goes before it cuts. Deep cuts are hard to step away from. */
  depth: number;
  /** Chance per second to start an attack from outside. */
  attack: number;
  /** Chance per second to cut when already in range. */
  strike: number;
  /** Chance that an attack is a feint. */
  feint: number;
  /** Answer to a cut: parry, step back, cut into it. The rest is no answer. */
  parry: number;
  evade: number;
  stopCut: number;
  /** Chance to cut a person who is open. */
  punish: number;
  /** Chance to cut first at a person who walks into reach. */
  meet: number;
  /** Added to `meet` after each point lost to a first cut. The same trick works one time. */
  burnt: number;
  /** Composure under which the mind rests. */
  rest: number;
  /** 0 to 1. How much the mind adapts to the habits of the opponent. */
  learn: number;
}

interface Seen {
  x: number;
  guard: Guard;
  act: Act;
  left: number;
  cuts: number;
  dir: number;
}

type Plan =
  | { k: 'none' }
  | { k: 'parry'; at: number }
  | { k: 'evade'; until: number }
  | { k: 'attack'; feint: boolean; until: number; depth?: number }
  | { k: 'feintOff'; at: number; by: number; to: Guard };

export class Brain {
  private seen: Seen[] = [];
  private plan: Plan = { k: 'none' };
  private answered = -1;
  private want: Guard = 'middle';
  private punishRoll = -1;
  private tick = 0;
  private wasRough = false;
  /** Habits of the opponent: how often a feint drew a parry, how often a cut met one. */
  private drewParry = 1;
  private threats = 2;
  /** How often the cuts of the opponent were false. */
  private falseCuts = 0;
  private cutsMet = 3;
  private lastSeen: Act = 'idle';
  private metRoll = -1;
  private wary = 0;
  /** Cuts of both people in this exchange. */
  private quiet = true;
  private cutSeen: Record<Guard, number> = { high: 1, middle: 1, low: 1, two: 1 };
  readonly p: Persona;
  private readonly me: Side;
  private readonly rng: Rng;

  constructor(p: Persona, me: Side, rng: Rng) {
    this.p = p;
    this.me = me;
    this.rng = rng;
  }

  /** Call when the fighters return to their places. Habits stay. */
  reset(): void {
    this.seen = [];
    this.plan = { k: 'none' };
    this.answered = -1;
    this.punishRoll = -1;
    this.metRoll = -1;
    this.quiet = true;
    this.lastSeen = 'idle';
    this.want = this.pickGuard('middle');
  }

  private perSecond(p: number): boolean {
    return this.rng.chance(p / 60);
  }

  private pickGuard(opp: Guard): Guard {
    const p = this.p;
    if (opp !== 'two' && this.rng.chance(p.mirror)) return opp;
    let total = 0;
    const w = GUARDS.map((g, i) => {
      // A learning mind takes the guard that answers the cuts it saw most.
      const known = this.cutSeen[g] / (this.cutSeen.high + this.cutSeen.middle + this.cutSeen.low + this.cutSeen.two);
      const v = p.guards[i]! * (1 + p.learn * 3 * known);
      total += v;
      return v;
    });
    let r = this.rng.next() * total;
    for (let i = 0; i < 4; i++) {
      r -= w[i]!;
      if (r < 0) return GUARDS[i]!;
    }
    return 'middle';
  }

  think(d: Duel): Input {
    const me = d.f[this.me];
    const op = d.f[this.me === 0 ? 1 : 0];
    const p = this.p;
    const rng = this.rng;
    this.tick++;
    this.seen.push({ x: op.x, guard: op.guard, act: op.act, left: op.dur - op.t, cuts: op.cuts, dir: op.dir });
    if (this.seen.length > p.delay) this.seen.shift();
    const o = this.seen[0]!;
    if (d.phase !== 'fight') {
      if (d.phase === 'point' && me.act === 'fallen' && op.act !== 'fallen' && op.cuts === 1 && this.quiet) {
        this.quiet = false;
        this.wary += p.burnt;
      }
      return { move: 0 };
    }

    // The mind knows its own delay, so it can place the impact in time.
    const left = o.left - (this.seen.length - 1);
    const dist = Math.abs(o.x - me.x);
    const real = distance(d);
    const plan = this.plan;
    const busy = me.act !== 'idle' && me.act !== 'step';

    if (this.lastSeen === 'cut' && o.act === 'guard') this.falseCuts++;
    this.lastSeen = o.act;

    // 1. Finish a feint.
    if (plan.k === 'feintOff') {
      // A cut asked for during a step starts when the step ends.
      if (me.act === 'step' && this.tick < plan.by) return { move: 0 };
      if (me.act !== 'cut') this.plan = { k: 'none' };
      else if (me.t >= plan.at && canFeint(me)) {
        // The real cut follows the false one.
        this.plan = { k: 'attack', feint: false, until: this.tick + 45 };
        this.want = plan.to;
        this.threats++;
        return { move: 0, guard: plan.to };
      }
      return { move: 0 };
    }

    // 2. Use an opening at once.
    if (me.opening > 0 && !busy) {
      this.plan = { k: 'none' };
      if (dist <= reachOf(me.guard) + 0.05) return { move: 0, cut: true };
      return { move: 1 };
    }

    // After a rough parry the other person is still open for a moment.
    const afterRough = this.wasRough && me.act !== 'rough';
    this.wasRough = me.act === 'rough';
    if (afterRough && rng.chance(p.punish)) this.plan = { k: 'attack', feint: false, until: this.tick + 12 };

    // 3. Answer a cut, one time for each cut.
    if (o.act === 'cut' && o.cuts !== this.answered && !busy) {
      this.answered = o.cuts;
      this.cutSeen[o.guard]++;
      this.cutsMet++;
      const danger = reachOf(o.guard) + 0.12;
      if (dist < danger) {
        const mustRead = isShaken(me) ? 0.8 : 1;
        const r = rng.next() / mustRead;
        const match = me.guard === 'two' || me.guard === o.guard;
        const room = (this.me === 0 ? me.x + R.arena : R.arena - me.x) > 0.5;
        const edge = danger - dist;
        // One step back is not enough against a deep cut. Then the hands must answer.
        const far = room && edge < 0.42;
        const evade = far ? p.evade * 1.2 : 0;
        // A mind that saw many false cuts parries less and cuts into them.
        const doubt = p.learn * Math.max(0, this.falseCuts / this.cutsMet - 0.15);
        const parry = (p.parry + (far ? 0 : p.evade * 0.6)) * (match ? 1.1 : 0.9) * (1 - Math.min(0.7, doubt));
        if (r < parry) this.plan = { k: 'parry', at: this.tick + left - 7 + rng.bell(p.timing) };
        else if (r < parry + evade) this.plan = { k: 'evade', until: this.tick + Math.max(4, left) };
        else if (r < parry + evade + p.stopCut + doubt) { this.plan = { k: 'none' }; return { move: 0, cut: true }; }
      } else {
        // The cut is too far away. Do not walk into it: wait and use the miss.
        this.plan = { k: 'evade', until: this.tick + Math.max(4, left) };
      }
    }
    if (this.plan.k === 'parry') {
      if (o.act !== 'cut') this.plan = { k: 'none' };
      else if (this.tick >= this.plan.at) {
        this.plan = { k: 'none' };
        return { move: 0, parry: true };
      } else return { move: 0 };
    }
    if (this.plan.k === 'evade') {
      if (this.tick >= this.plan.until || (o.act !== 'cut' && o.cuts === this.answered)) {
        // The mind made the cut miss, so it does not wait to see the miss.
        const go = o.act === 'cut' && rng.chance(p.punish);
        this.plan = go ? { k: 'attack', feint: false, until: this.tick + 14 } : { k: 'none' };
      } else if (dist < reachOf(o.guard) + 0.14) return { move: -1 };
      else return { move: 0 };
    }

    // 4. Punish a person who is open.
    const open = o.act === 'recover' || o.act === 'stagger' || (o.act === 'parry' && o.left < R.parryTail + 2);
    // The next cut may start when this recovery ends. Go in only when there is time, or stay outside.
    const steps = Math.max(0, Math.ceil((dist - reachOf(me.guard)) / R.step));
    const late = o.act === 'recover' && steps * 10 + windupOf(d, this.me) > left + 20 && dist > reachOf(o.guard) + 0.05;
    if (late && dist < reachOf(o.guard) + 0.5) {
      this.plan = { k: 'none' };
      if (!busy) return { move: 0 };
    }
    if (open && !busy) {
      if (this.punishRoll < 0) {
        this.punishRoll = rng.next();
        if (o.act === 'parry') this.drewParry++;
      }
      if (this.punishRoll < p.punish) {
        if (dist <= reachOf(me.guard) - 0.02) {
          if (left > windupOf(d, this.me) - 9) return { move: 0, cut: true };
        } else if (left > 14) return { move: 1 };
      }
    } else if (!open) this.punishRoll = -1;

    if (busy) return { move: 0 };

    // A person who walks in without care meets a cut.
    const coming = o.act === 'step' && o.dir > 0;
    if (!coming && dist > reachOf(me.guard) + 0.5) this.metRoll = -1;
    if (coming && p.meet + this.wary > 0 && me.composure >= 30 && real <= reachOf(me.guard) + 0.3) {
      if (this.metRoll < 0) this.metRoll = rng.next();
      if (this.metRoll < p.meet + this.wary) { this.metRoll = 1; return { move: 0, cut: true }; }
    }

    // 5. Choose a guard.
    if (this.perSecond(p.restless)) this.want = this.pickGuard(o.guard);
    if (me.guard === 'two' && me.composure < p.rest) this.want = 'middle';
    if (this.want === 'two' && me.guard !== 'two' && me.composure < p.rest + 30) this.want = 'middle';
    if (this.want !== me.guard && o.act !== 'cut') return { move: 0, guard: this.want };

    // 6. Attack or keep the distance.
    const reach = reachOf(me.guard);
    const tired = me.composure < p.rest;
    if (this.plan.k === 'attack') {
      // An open opponent is worth a cut, even for a tired mind.
      const stop = this.plan.depth === undefined ? me.composure < 5 : tired;
      if (this.tick > this.plan.until || stop) this.plan = { k: 'none' };
      else if (real <= Math.max(reach - (this.plan.depth ?? 0.06), R.minDistance + 0.1)) return this.cutNow(this.plan.feint, me.guard, d);
      else return { move: 1 };
    }
    const inRange = dist <= reach - 0.04;
    if (!tired) {
      const drawn = this.drewParry / this.threats;
      const feint = p.feint + p.learn * 0.5 * (drawn - 0.35);
      if (inRange && this.perSecond(p.strike)) return this.cutNow(rng.chance(feint), me.guard, d);
      if (!inRange && this.perSecond(p.attack)) {
        this.plan = { k: 'attack', feint: rng.chance(feint), until: this.tick + 60, depth: 0.04 + rng.next() * 2 * p.depth };
        return { move: 1 };
      }
    }
    const keep = reachOf(o.guard) + p.gap + (tired ? 0.35 : 0);
    const cornered = (this.me === 0 ? me.x + R.arena : R.arena - me.x) < 0.7;
    if (dist < keep - 0.2) return { move: !cornered && rng.chance(0.1) ? -1 : 0 };
    if (dist > keep + 0.2) return { move: rng.chance(0.3) ? 1 : 0 };
    return { move: 0 };
  }

  private cutNow(feint: boolean, g: Guard, d: Duel): Input {
    this.plan = { k: 'none' };
    if (feint) {
      const dur = windupOf(d, this.me);
      let to = this.pickGuard(g);
      if (to === g || to === 'two') to = g === 'middle' ? 'high' : 'middle';
      this.plan = { k: 'feintOff', at: Math.floor(dur * (R.feintUntil - 0.12)), by: this.tick + R.buffer, to };
    }
    return { move: 0, cut: true };
  }
}

