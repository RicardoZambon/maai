import type { Persona } from './brain.ts';

export type OpponentId = 'woodcutter' | 'heron' | 'storm' | 'mirror' | 'ferryman';

export interface Opponent {
  id: OpponentId;
  persona: Persona;
  /** Wind-up scale in the ladder. Early opponents are easier to read. */
  windup: number;
  points: number;
}

const base: Persona = {
  delay: 16, timing: 3, guards: [1, 1, 1, 0.3], restless: 0.4, mirror: 0.3, gap: 0.12, depth: 0.2,
  attack: 0.55, strike: 0.7, feint: 0.15, parry: 0.62, evade: 0.3, stopCut: 0.03, punish: 0.8, meet: 0, burnt: 0, rest: 30, learn: 0,
};
/** An average fighter. The guard and strategy tests change one thing at a time from here. */
export const BASE = base;

export const LADDER: Opponent[] = [
  {
    id: 'woodcutter', windup: 1.35, points: 2,
    persona: { ...base, delay: 24, timing: 5, guards: [1, 0, 0, 0], restless: 0.1, mirror: 0, gap: -0.05, attack: 0.45, strike: 0.5, feint: 0, parry: 0.2, evade: 0.1, stopCut: 0.05, punish: 0.5, burnt: 0.9, rest: 20 },
  },
  {
    id: 'heron', windup: 1.12, points: 2,
    persona: { ...base, delay: 17, timing: 4, guards: [0, 0.3, 1, 0], restless: 0.3, mirror: 0, gap: 0.2, depth: 0.08, attack: 0.4, strike: 0.9, feint: 0.05, parry: 0.15, evade: 0.55, stopCut: 0, punish: 0.7, rest: 35 },
  },
  {
    id: 'storm', windup: 1.05, points: 2,
    persona: { ...base, delay: 16, timing: 3, guards: [0.6, 1.4, 0.7, 0], restless: 0.6, mirror: 0, gap: -0.15, depth: 0.25, attack: 1.4, strike: 2, feint: 0.45, parry: 0.68, evade: 0.05, stopCut: 0.15, punish: 0.85, meet: 0.1, burnt: 0.3, rest: 14 },
  },
  {
    id: 'mirror', windup: 1, points: 2,
    persona: { ...base, delay: 15, timing: 2.6, guards: [1, 1, 1, 0], restless: 1.6, mirror: 0.9, gap: 0.02, attack: 0.55, strike: 0.9, feint: 0.12, parry: 0.72, evade: 0.12, stopCut: 0, punish: 0.9, rest: 30 },
  },
  {
    id: 'ferryman', windup: 1, points: 3,
    persona: { ...base, delay: 13, timing: 2, guards: [0.6, 0.8, 0.7, 1.6], restless: 0.6, mirror: 0.15, gap: 0.05, attack: 0.9, strike: 1.4, feint: 0.3, parry: 0.68, evade: 0.24, stopCut: 0.05, punish: 0.95, rest: 30, learn: 1 },
  },
];

export const opponent = (id: OpponentId): Opponent => LADDER.find((o) => o.id === id)!;
