/** One duel for each day. The same date gives the same opponent, the same rule and the same mind for everybody. */
import { LADDER, type OpponentId } from './ai/personas.ts';
import { Rng } from './engine/rng.ts';

export type Twist = 'none' | 'one' | 'slow' | 'fast' | 'long';
export interface Daily { key: string; seed: number; foe: OpponentId; twist: Twist; points: number; windup: [number, number] }

const RULES: Record<Twist, { points: number; scale: number }> = {
  none: { points: 2, scale: 1 }, one: { points: 1, scale: 1 }, slow: { points: 2, scale: 1.25 }, fast: { points: 2, scale: 0.88 }, long: { points: 4, scale: 1 },
};
const TWISTS = Object.keys(RULES) as Twist[];

/** Local date as YYYY-MM-DD. */
export const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function dailyOf(key: string): Daily {
  const seed = Number(key.replaceAll('-', ''));
  const rng = new Rng(seed * 7919);
  for (let i = 0; i < 4; i++) rng.next();
  const foe = LADDER[Math.floor(rng.next() * LADDER.length)]!;
  const twist = TWISTS[Math.floor(rng.next() * TWISTS.length)]!;
  const { points, scale } = RULES[twist];
  return { key, seed, foe: foe.id, twist, points, windup: [scale, foe.windup * scale] };
}

export interface DailySave { day: string; won: boolean; you: number; foe: number; streak: number }

/** Only the first duel of a day counts. */
export function dailyResult(old: DailySave | null, day: string, you: number, foe: number): DailySave {
  if (old?.day === day) return old;
  const won = you > foe;
  const yesterday = new Date(`${day}T12:00:00`);
  yesterday.setDate(yesterday.getDate() - 1);
  const linked = old?.won === true && old.day === dayKey(yesterday);
  return { day, won, you, foe, streak: won ? (linked ? old.streak : 0) + 1 : 0 };
}
