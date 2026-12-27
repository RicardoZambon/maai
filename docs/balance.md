# Balance

Made by `npm run sim -- --save`. Each pair plays 2000 duels to two points, with swapped sides.
The run has 80000 duels. The seed is fixed, so the numbers repeat.

"Best mix" is how often a perfect player would use each row. A row at 100% would mean that it dominates.

## Guards

Same mind, same skill. Only the guard is different.

| wins against | high only | middle only | low only | two swords | mixed | average | best mix |
|---|---|---|---|---|---|---|---|
| **high only** | · | 53.0% | 43.6% | 58.8% | 48.4% | 51.0% | 0.0% |
| **middle only** | 47.0% | · | 52.4% | 43.6% | 51.6% | 48.7% | 33.4% |
| **low only** | 56.4% | 47.6% | · | 54.4% | 51.6% | 52.5% | 48.2% |
| **two swords** | 41.2% | 56.4% | 45.6% | · | 51.2% | 48.6% | 18.4% |
| **mixed** | 51.6% | 48.4% | 48.4% | 48.8% | · | 49.3% | 0.0% |

No row beats every other row.

## Plans

Same reaction time and timing. Only the plan is different.

| wins against | rush | parry | distance | feint | balanced | average | best mix |
|---|---|---|---|---|---|---|---|
| **rush** | · | 34.2% | 34.3% | 45.7% | 36.7% | 37.7% | 0.0% |
| **parry** | 65.8% | · | 50.4% | 48.8% | 53.6% | 54.6% | 76.9% |
| **distance** | 65.7% | 49.6% | · | 55.3% | 53.2% | 56.0% | 17.4% |
| **feint** | 54.3% | 51.2% | 44.7% | · | 51.6% | 50.5% | 5.7% |
| **balanced** | 63.3% | 46.4% | 46.8% | 48.4% | · | 51.2% | 0.0% |

No row beats every other row.

## Opponents

The five opponents of the ladder, with their ladder wind-up. The order should rise.

| wins against | woodcutter | heron | storm | mirror | ferryman | average | best mix |
|---|---|---|---|---|---|---|---|
| **woodcutter** | · | 25.6% | 25.3% | 17.0% | 10.3% | 19.5% | 0.0% |
| **heron** | 74.4% | · | 44.8% | 34.6% | 35.9% | 47.5% | 0.0% |
| **storm** | 74.7% | 55.3% | · | 37.3% | 31.6% | 49.7% | 0.0% |
| **mirror** | 83.0% | 65.3% | 62.7% | · | 42.4% | 63.4% | 0.0% |
| **ferryman** | 89.7% | 64.1% | 68.4% | 57.6% | · | 70.0% | 100.0% |

Beats every other row: ferryman.

## Panic

A mind that cuts each time it is in reach and never answers. It judges the distance perfectly, so it is not a real button masher. It shows the value of being first.

| against | panic wins |
|---|---|
| rush | 78.1% |
| parry | 48.6% |
| distance | 42.4% |
| feint | 65.1% |
| balanced | 52.8% |
| woodcutter | 97.2% |
| heron | 62.9% |
| storm | 82.2% |
| mirror | 47.3% |
| ferryman | 39.1% |

## Button mashing

A hand that walks forward and presses the cut key all the time.

| against | 10 presses per second | one press each 0.75 s |
|---|---|---|
| woodcutter | 20.3% | 65.0% |
| heron | 0.4% | 34.1% |
| storm | 2.6% | 25.1% |
| mirror | 0.1% | 10.0% |
| ferryman | 0.1% | 4.5% |

## Shape of an exchange

| | guards | plans | opponents |
|---|---|---|---|
| Seconds of fight | 4.6 | 3.3 | 2.9 |
| Cuts started | 2.36 | 2.17 | 2.17 |
| Cuts that miss | 18.3% | 13.4% | 12.7% |
| Clean parries | 0.18 | 0.25 | 0.21 |
| Rough parries | 0.23 | 0.16 | 0.14 |
| Broken guards | 0.202 | 0.090 | 0.087 |
| Feints | 0.08 | 0.11 | 0.10 |
| Both cut | 6.2% | 7.2% | 8.0% |
| Incense burned out | 0.2% | 0.3% | 0.1% |
| Won by counter | 18.8% | 26.8% | 23.4% |
| Won from high | 23.7% | 21.9% | 26.5% |
| Won from middle | 34.4% | 49.7% | 35.0% |
| Won from low | 25.0% | 23.6% | 30.3% |
| Won from two | 16.9% | 4.9% | 8.3% |
| Loser was: waiting | 16.3% | 12.7% | 15.0% |
| Loser was: parryEarly | 10.4% | 7.3% | 5.8% |
| Loser was: parryLate | 7.6% | 6.5% | 4.2% |
| Loser was: cutting | 19.2% | 22.2% | 29.4% |
| Loser was: recovering | 14.5% | 12.9% | 10.8% |
| Loser was: guard | 1.2% | 1.6% | 1.0% |
| Loser was: stepping | 10.4% | 9.1% | 9.9% |
| Loser was: staggered | 20.4% | 27.6% | 23.8% |
