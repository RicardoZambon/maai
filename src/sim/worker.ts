import { parentPort } from 'node:worker_threads';
import type { Persona } from '../ai/brain.ts';
import { emptyTally, versus, type Tally } from './arena.ts';

export interface Job { a: Persona; b: Persona; wa: number; wb: number; n: number; seed: number }
export interface Done { share: number; tally: Tally }

parentPort!.on('message', (j: Job) => {
  const tally = emptyTally();
  const share = versus(j.a, j.b, j.n, j.seed, 2, tally, j.wa, j.wb);
  parentPort!.postMessage({ share, tally } satisfies Done);
});
