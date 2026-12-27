# Maai

A small browser game about a Japanese sword duel. Distance, timing and reading decide it. One clean cut wins an exchange.

*Maai* is the Japanese word for the distance between two opponents.

![A duel in the snow](docs/duel.png)

## Play

Open `dist/index.html` in a browser. It is one file and needs no network.

Start with **Learn by playing**. It takes about two minutes. Then five opponents wait for you.

| Action | Keys | Touch |
|---|---|---|
| Step away, step in | ← → or A D | Arrow buttons |
| Raise or lower the guard | ↑ ↓ or W S | Arrow buttons |
| Cut | J, Z or Space | Cut |
| Parry | K or X | Parry |
| Two swords | L or C | Two swords |
| Choose a guard directly | 1 high, 2 middle, 3 low, 4 two swords | |
| Pause | Esc | Pause |
| See the last exchange again | R, after a point | See it again |

Four ideas are enough to begin:

- The coloured stroke on the ground is your reach. The dark stroke is the reach of your opponent.
- A parry in the same guard is clean and gives you a fast counter.
- Change guard early in a cut and it becomes a feint. A parry against a feint gives you a fast cut.
- Stand still to get your composure back.

## More ways to play

- **Replay.** After a point, see the last exchange in slow motion. It shows distance, guard and timing.
- **Daily duel.** One opponent and one rule for each date. The first try counts.
- **Two players.** Two people share one keyboard. The first with three points wins.

![The replay of an exchange](docs/replay.png)

| Action | Left player | Right player |
|---|---|---|
| Step | A D | ← → |
| Guard | W S | ↑ ↓ |
| Cut | F | K |
| Parry | G | L |
| Two swords | T | O |

The options have a calm tempo, reduced motion, sound, and the language (English or Brazilian Portuguese).

## Develop

You need Node 24.

```
npm install
npm run dev      # play with live reload
npm test         # rules and balance tests
npm run build    # type check, then write dist/index.html
npm run sim      # opponents fight each other, takes a few seconds
npm run sim -- --save   # also write docs/balance.md
```

## How it is made

- `src/engine`: the rules. Plain TypeScript, 60 fixed steps per second, seeded random numbers.
- `src/ai`: one mind for all opponents. A personality is a set of numbers. The mind sees with a human delay.
- `src/sim`: the simulator.
- `src/render`: ink, figures, scenes and the stage, all drawn on a canvas.
- `src/replay.ts`: records an exchange and finds out why it was won.
- `src/daily.ts`: the duel of the day.
- `src/audio.ts`: all sounds, made with Web Audio.
- `src/tutorial.ts`: the eight lessons.
- `dev`: a pose sheet and a script that plays with real key events. They are not part of the build.

Open the built page with `#test` at the end of the address to let a script read the duel. The key events stay real.

The design is in [docs/design.md](docs/design.md). The balance results are in [docs/balance.md](docs/balance.md).

The game is fiction. It does not represent a real school, dojo or person.
