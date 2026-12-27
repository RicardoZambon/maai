# Maai: design on one page

*Maai* is the Japanese word for the distance between two opponents.

## The promise

Two people stand on a strip of ground. One clean cut wins the exchange.
There is no health bar and no combo. You win because you stood in the right place,
moved at the right time, and understood what the other person wanted.

## The loop

1. **Distance.** Step in and out. A cut only lands inside its reach. A stroke of ink on the ground shows your reach.
2. **Guard.** Your guard decides how your cut works. It also shows the other person what you can do.
3. **Commitment.** Every cut has a visible wind-up and a recovery. A miss leaves you open.
4. **Answer.** Parry at the right moment, in the right guard, and you earn a fast counter-cut.

Four actions make a circle:

- A cut beats a person who waits, changes guard or missed a parry.
- A parry beats a cut.
- A feint beats a parry.
- A quick cut beats a feint.

Distance sits above all of them. A step back beats a cut made from too far away.

## The guards

| Guard | Strength | Price |
|---|---|---|
| High | Longest reach. A rough parry against it costs the most composure. | Slowest wind-up and recovery. |
| Middle | Composure returns fastest. | Short reach. No surprise. |
| Low | Fast feet. The cut carries the body forward. | The last part of the reach comes late, so a step back works well. |
| Two swords | Fastest cut. Parries every line cleanly. | Shortest reach and shortest parry window. Composure drains while you hold it. |

A parry is **clean** when your guard matches the line of the cut. Two swords match every line.
A parry in the wrong guard is **rough**: you live, but you lose composure and ground.

## Composure

Composure is one value from 0 to 100. Cuts, missed parries and feints spend it.
Standing calm restores it. Below 25 you are shaken: your cut is slower and your parry window is shorter.
A rough parry with no composure left breaks your guard. This is how the game punishes panic.

## The end of an exchange

- A clean cut gives one point. A duel is won with two or three points.
- If both cuts land together, nobody scores.
- If the incense burns out, the person who holds more ground takes the point. Running away is not a plan.

## The opponents

Each opponent is one clear idea, and each idea asks one question.

| Opponent | Idea | Question |
|---|---|---|
| The Woodcutter | Big cuts from the high guard | Can you wait and parry? |
| The Heron | Stands just out of reach and punishes misses | Can you control distance? |
| The Storm | Pressure and feints | Can you stay calm? |
| The Mirror | Copies your guard and parries | Can you deceive? |
| The Ferryman | Two swords, and learns your habits | Can you change? |

All of them play by the same rules as you. They see you with a human delay. They never read your input.

## Look and sound

Ink on dyed paper. Every duel has its own paper colour and landscape.
The last duel is gold ink on indigo paper. The winning cut is one brush stroke across the page.
Everything is drawn in code. Every sound is synthesised.

## Rules for the code

- The engine is plain TypeScript. It runs 60 fixed steps per second and uses a seeded generator.
- The engine knows nothing about the screen. The opponents use the same input as a player.
- The simulator uses the same engine and the same opponents as the game.

## What the simulator changed

The first numbers did not work. These changes came from the results:

- A miss leaves you open for longer than a blocked cut. Before this, distance had no value.
- Composure starts at 70, not 100. Before this, panic had no price.
- A feint gets part of the price of the cut back. Before this, nothing beat a parry.
- A rough parry gives you the next move. Before this, the attacker could cut again for free.

The results are in [balance.md](balance.md).
