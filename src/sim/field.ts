import { BASE } from '../ai/personas.ts';
import type { Persona } from '../ai/brain.ts';

/** Same skill, one guard each. This isolates the value of a guard. */
export const GUARD_FIELD: Record<string, Persona> = {
  'high only': { ...BASE, guards: [1, 0, 0, 0], mirror: 0 },
  'middle only': { ...BASE, guards: [0, 1, 0, 0], mirror: 0 },
  'low only': { ...BASE, guards: [0, 0, 1, 0], mirror: 0 },
  'two swords': { ...BASE, guards: [0, 0, 0, 1], mirror: 0 },
  'mixed': { ...BASE, guards: [1, 1, 1, 0.5], mirror: 0.2 },
};

/** Same skill and same guards, one plan each. */
export const PLAN_FIELD: Record<string, Persona> = {
  'rush': { ...BASE, gap: -0.2, depth: 0.25, attack: 1.6, strike: 1.8, feint: 0.05, parry: 0.55, evade: 0.05, stopCut: 0.3, rest: 15 },
  'parry': { ...BASE, gap: 0, attack: 0.3, strike: 0.6, feint: 0.05, parry: 0.85, evade: 0.05, stopCut: 0, mirror: 0.6, restless: 1 },
  'distance': { ...BASE, gap: 0.22, depth: 0.06, attack: 0.35, strike: 0.7, feint: 0.05, parry: 0.1, evade: 0.75, stopCut: 0, punish: 0.8 },
  'feint': { ...BASE, gap: 0, depth: 0.25, attack: 0.9, strike: 1.2, feint: 0.75, parry: 0.55, evade: 0.35, punish: 0.9 },
  'balanced': { ...BASE },
};

/** A guess at a beginner: slow eyes, bad timing, few answers. */
export const NOVICE: Persona = {
  ...BASE, delay: 26, timing: 8, guards: [1, 2, 1, 0.2], mirror: 0.1, depth: 0.3, attack: 0.7, strike: 0.9, feint: 0.03, parry: 0.35, evade: 0.15, stopCut: 0.25, punish: 0.35, rest: 12,
};

/** Presses the cut all the time and never answers. Composure must punish this. */
export const PANIC: Persona = {
  ...BASE, gap: -0.6, attack: 60, strike: 60, feint: 0, parry: 0, evade: 0, stopCut: 1, rest: 0,
};
