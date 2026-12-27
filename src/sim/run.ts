import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { LADDER } from '../ai/personas.ts';
import type { Persona } from '../ai/brain.ts';
import { TICKS } from '../engine/rules.ts';
import { addTally, emptyTally, masher, type Tally } from './arena.ts';
import type { Job, Done } from './worker.ts';
import { GUARD_FIELD, NOVICE, PANIC, PLAN_FIELD } from './field.ts';
import { CHOICES, meet } from './triangle.ts';

const N = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 2000);
const save = process.argv.includes('--save');
const lines: string[] = [];
const say = (s = ''): void => { lines.push(s); console.log(s); };
const pct = (v: number): string => `${(v * 100).toFixed(1)}%`;
const t0 = Date.now();
let seed = 20261227;

/** A few workers share the pairs. Each pair has its own seed, so the order does not change the result. */
const pool = Array.from({ length: Math.min(6, Math.max(1, availableParallelism() - 2)) }, () => {
  const w = new Worker(new URL('./worker.ts', import.meta.url));
  w.unref();
  return w;
});
async function play(jobs: Omit<Job, 'n' | 'seed'>[], tally: Tally): Promise<number[]> {
  const out = new Array<number>(jobs.length).fill(0);
  const work = jobs.map((j): Job => ({ ...j, n: N, seed: (seed += 1009) }));
  let next = 0;
  await Promise.all(pool.map(async (w) => {
    while (next < work.length) {
      const i = next++;
      const done = await new Promise<Done>((ok, bad) => {
        w.once('message', ok);
        w.once('error', bad);
        w.postMessage(work[i]);
      });
      w.removeAllListeners('error');
      out[i] = done.share;
      addTally(tally, done.tally);
    }
  }));
  return out;
}

/** Best mix of the row player in a symmetric game, by fictitious play. */
function equilibrium(m: number[][]): number[] {
  const n = m.length;
  const count = new Array<number>(n).fill(1);
  for (let i = 0; i < 200000; i++) {
    let best = 0;
    let bv = -Infinity;
    for (let r = 0; r < n; r++) {
      let v = 0;
      for (let c = 0; c < n; c++) v += m[r]![c]! * count[c]!;
      if (v > bv) { bv = v; best = r; }
    }
    count[best]!++;
  }
  const sum = count.reduce((a, b) => a + b, 0);
  return count.map((c) => c / sum);
}

async function matrix(field: Record<string, Persona>, tally: Tally, scale: number[] = []): Promise<void> {
  const names = Object.keys(field);
  const ps = Object.values(field);
  const m = names.map(() => names.map(() => 0.5));
  const pairs = ps.flatMap((_, i) => ps.slice(i + 1).map((_, k) => [i, i + 1 + k] as const));
  const shares = await play(pairs.map(([i, j]) => ({ a: ps[i]!, b: ps[j]!, wa: scale[i] ?? 1, wb: scale[j] ?? 1 })), tally);
  pairs.forEach(([i, j], k) => {
    m[i]![j] = shares[k]!;
    m[j]![i] = 1 - shares[k]!;
  });
  const mix = equilibrium(m);
  say(`| wins against | ${names.join(' | ')} | average | best mix |`);
  say(`|---|${names.map(() => '---').join('|')}|---|---|`);
  names.forEach((n, i) => {
    const row = m[i]!;
    const avg = (row.reduce((a, b) => a + b, 0) - 0.5) / (names.length - 1);
    say(`| **${n}** | ${row.map((v, j) => (i === j ? '·' : pct(v))).join(' | ')} | ${pct(avg)} | ${pct(mix[i]!)} |`);
  });
  const ruler = names.filter((_, i) => m[i]!.every((v, j) => i === j || v > 0.5));
  say();
  say(ruler.length ? `Beats every other row: ${ruler.join(', ')}.` : 'No row beats every other row.');
  say();
}

const guards = emptyTally();
const plans = emptyTally();
const ladder = emptyTally();
const panic = emptyTally();

say('## Cut, parry, feint');
say();
say('Two people stand in reach. Each one has decided on one answer, and has human eyes and an uneven hand. An exchange without a point counts as half.');
say();
{
  const m = CHOICES.map((a) => CHOICES.map((b) => (a === b ? 0.5 : meet(a, b, N * 2, 5))));
  const mix = equilibrium(m);
  say(`| points for | ${CHOICES.join(' | ')} | best mix |`);
  say('|---|---|---|---|---|');
  CHOICES.forEach((a, i) => say(`| **${a}** | ${m[i]!.map((v, j) => (i === j ? '·' : pct(v))).join(' | ')} | ${pct(mix[i]!)} |`));
  say();
}
say('## Guards');
say();
say('Same mind, same skill. Only the guard is different.');
say();
await matrix(GUARD_FIELD, guards);
say('## Plans');
say();
say('Same reaction time and timing. Only the plan is different.');
say();
await matrix(PLAN_FIELD, plans);
say('## Opponents');
say();
say('The five opponents of the ladder, with their ladder wind-up. The order should rise.');
say();
await matrix(Object.fromEntries(LADDER.map((o) => [o.id, o.persona])), ladder, LADDER.map((o) => o.windup));
say('## A beginner');
say();
say('A guess at a beginner: slow eyes, bad timing, few answers. It is a model, not a person.');
say();
say('| against | beginner wins |');
say('|---|---|');
const first = await play(LADDER.map((o) => ({ a: NOVICE, b: o.persona, wa: 1, wb: o.windup })), panic);
LADDER.forEach((o, i) => say(`| ${o.id} | ${pct(first[i]!)} |`));
say();
say('## Panic');
say();
say('A mind that cuts each time it is in reach and never answers. It judges the distance perfectly, so it is not a real button masher. It shows the value of being first.');
say();
say('| against | panic wins |');
say('|---|---|');
const rivals = [...Object.entries(PLAN_FIELD).map(([n, p]) => ({ n, p, w: 1 })), ...LADDER.map((o) => ({ n: o.id as string, p: o.persona, w: o.windup }))];
const shares = await play(rivals.map((o) => ({ a: PANIC, b: o.p, wa: 1, wb: o.w })), panic);
rivals.forEach(({ n }, i) => say(`| ${n} | ${pct(shares[i]!)} |`));
say();
say('## Button mashing');
say();
say('A hand that walks forward and presses the cut key all the time, in an uneven rhythm.');
say();
say('| against | 10 presses per second | one press each 0.75 s |');
say('|---|---|---|');
for (const o of LADDER) say(`| ${o.id} | ${pct(masher(o, 6, N, 7))} | ${pct(masher(o, 45, N, 7))} |`);
say();
say('## Shape of an exchange');
say();
say('| | guards | plans | opponents |');
say('|---|---|---|---|');
const row = (n: string, f: (t: Tally) => string): void => say(`| ${n} | ${[guards, plans, ladder].map(f).join(' | ')} |`);
row('Seconds of fight', (t) => (t.ticks / t.exchanges / TICKS).toFixed(1));
row('Cuts started', (t) => (t.cuts / t.exchanges).toFixed(2));
row('Cuts that miss', (t) => pct(t.whiffs / t.cuts));
row('Clean parries', (t) => (t.clean / t.exchanges).toFixed(2));
row('Rough parries', (t) => (t.rough / t.exchanges).toFixed(2));
row('Broken guards', (t) => (t.broken / t.exchanges).toFixed(3));
row('Feints', (t) => (t.feints / t.exchanges).toFixed(2));
row('Both cut', (t) => pct(t.mutual / t.exchanges));
row('Incense burned out', (t) => pct(t.timeouts / t.exchanges));
row('Won by counter', (t) => pct(t.quick / t.hits));
for (const g of ['high', 'middle', 'low', 'two'] as const) row(`Won from ${g}`, (t) => pct(t.byGuard[g] / t.hits));
for (const r of ['waiting', 'parryEarly', 'parryLate', 'cutting', 'recovering', 'guard', 'stepping', 'staggered'] as const) row(`Loser was: ${r}`, (t) => pct((t.reasons[r] ?? 0) / t.hits));
say();
const total = guards.games + plans.games + ladder.games + panic.games;
console.log(`${total} duels in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

if (save) {
  writeFileSync(new URL('../../docs/balance.md', import.meta.url),
    `# Balance\n\nMade by \`npm run sim -- --save\`. Each pair plays ${N} duels to two points, with swapped sides.\nThe run has ${total} duels. The seed is fixed, so the numbers repeat.\n\n` +
    `"Best mix" is how often a perfect player would use each row. A row at 100% would mean that it dominates.\n\n${lines.join('\n').trimEnd()}\n`);
}
