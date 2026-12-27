# Balance

Made by `npm run sim -- --save`. Each pair plays 2000 duels to two points, with swapped sides.
The run has 90000 duels. The seed is fixed, so the numbers repeat.

"Best mix" is how often a perfect player would use each row. A row at 100% would mean that it dominates.

## Cut, parry, feint

Two people stand in reach. Each one has decided on one answer, and has human eyes and an uneven hand. An exchange without a point counts as half.

| points for | cut | parry | feint | best mix |
|---|---|---|---|---|
| **cut** | · | 14.8% | 100.0% | 36.9% |
| **parry** | 85.2% | · | 0.0% | 37.0% |
| **feint** | 0.0% | 100.0% | · | 26.1% |

## Guards

Same mind, same skill. Only the guard is different.

| wins against | high only | middle only | low only | two swords | mixed | average | best mix |
|---|---|---|---|---|---|---|---|
| **high only** | · | 53.3% | 45.9% | 51.6% | 52.0% | 50.7% | 0.0% |
| **middle only** | 46.7% | · | 55.5% | 44.0% | 50.5% | 49.2% | 23.7% |
| **low only** | 54.1% | 44.5% | · | 53.5% | 50.4% | 50.6% | 39.9% |
| **two swords** | 48.4% | 56.0% | 46.5% | · | 54.4% | 51.3% | 36.4% |
| **mixed** | 48.0% | 49.5% | 49.6% | 45.6% | · | 48.2% | 0.0% |

No row beats every other row.

## Plans

Same reaction time and timing. Only the plan is different.

| wins against | rush | parry | distance | feint | balanced | average | best mix |
|---|---|---|---|---|---|---|---|
| **rush** | · | 37.6% | 37.4% | 63.2% | 42.0% | 45.1% | 0.0% |
| **parry** | 62.4% | · | 53.8% | 28.5% | 50.5% | 48.8% | 0.6% |
| **distance** | 62.6% | 46.2% | · | 50.1% | 50.6% | 52.4% | 83.8% |
| **feint** | 36.8% | 71.5% | 49.9% | · | 60.2% | 54.6% | 15.7% |
| **balanced** | 58.0% | 49.5% | 49.4% | 39.8% | · | 49.2% | 0.0% |

No row beats every other row.

## Opponents

The five opponents of the ladder, with their ladder wind-up. The order should rise.

| wins against | woodcutter | heron | storm | mirror | ferryman | average | best mix |
|---|---|---|---|---|---|---|---|
| **woodcutter** | · | 21.2% | 23.5% | 15.3% | 9.8% | 17.5% | 0.0% |
| **heron** | 78.8% | · | 49.1% | 35.4% | 32.9% | 49.0% | 0.0% |
| **storm** | 76.5% | 50.9% | · | 47.6% | 41.0% | 54.0% | 0.0% |
| **mirror** | 84.7% | 64.7% | 52.4% | · | 40.2% | 60.5% | 0.0% |
| **ferryman** | 90.2% | 67.2% | 59.0% | 59.8% | · | 69.0% | 100.0% |

Beats every other row: ferryman.

## A beginner

A guess at a beginner: slow eyes, bad timing, few answers. It is a model, not a person.

| against | beginner wins |
|---|---|
| woodcutter | 51.1% |
| heron | 42.5% |
| storm | 25.6% |
| mirror | 19.1% |
| ferryman | 17.9% |

## Panic

A mind that cuts each time it is in reach and never answers. It judges the distance perfectly, so it is not a real button masher. It shows the value of being first.

| against | panic wins |
|---|---|
| rush | 77.7% |
| parry | 46.7% |
| distance | 43.3% |
| feint | 81.7% |
| balanced | 56.1% |
| woodcutter | 68.0% |
| heron | 65.8% |
| storm | 67.4% |
| mirror | 47.5% |
| ferryman | 49.9% |

## Button mashing

A hand that walks forward and presses the cut key all the time, in an uneven rhythm.

| against | 10 presses per second | one press each 0.75 s |
|---|---|---|
| woodcutter | 7.1% | 66.8% |
| heron | 0.1% | 26.2% |
| storm | 17.5% | 27.5% |
| mirror | 6.3% | 10.8% |
| ferryman | 0.0% | 6.6% |

## Shape of an exchange

| | guards | plans | opponents |
|---|---|---|---|
| Seconds of fight | 4.5 | 3.3 | 3.0 |
| Cuts started | 2.42 | 2.28 | 2.22 |
| Cuts that miss | 16.8% | 12.1% | 11.9% |
| Clean parries | 0.17 | 0.21 | 0.18 |
| Rough parries | 0.19 | 0.13 | 0.12 |
| Broken guards | 0.182 | 0.083 | 0.074 |
| Feints | 0.24 | 0.33 | 0.30 |
| Both cut | 5.3% | 5.4% | 5.1% |
| Incense burned out | 0.3% | 0.3% | 0.1% |
| Won by counter | 22.0% | 26.3% | 21.5% |
| Won from high | 25.5% | 25.9% | 29.2% |
| Won from middle | 35.9% | 47.1% | 33.9% |
| Won from low | 22.3% | 22.6% | 29.7% |
| Won from two | 16.4% | 4.4% | 7.2% |
| Loser was: waiting | 15.9% | 13.1% | 21.6% |
| Loser was: parryEarly | 16.9% | 16.2% | 10.8% |
| Loser was: parryLate | 6.9% | 5.5% | 3.7% |
| Loser was: cutting | 18.4% | 21.1% | 24.3% |
| Loser was: recovering | 10.6% | 9.9% | 6.3% |
| Loser was: guard | 1.4% | 2.0% | 1.2% |
| Loser was: stepping | 10.8% | 9.2% | 12.4% |
| Loser was: staggered | 19.1% | 23.1% | 19.6% |
