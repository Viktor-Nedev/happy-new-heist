# Happy New Heist

![Happy New Heist](docs/cover.png)

**Every New Year's Eve, for exactly ten seconds, nobody is watching.**

A mobile-portrait browser game for [Slapjam #4](https://itch.io/jam/slapjam-ai-4), theme: *10 Seconds*.

You are a raccoon with one job a year. While the whole city counts down to midnight and stares at the sky, you have ten seconds to get in, grab the treasure and get out.

- **Your finger is time.** Drag to draw the raccoon's path. The world only moves while you draw, and the line is ten seconds long.
- **Drag the film strip to rewind.** Guards, doors and music all run backwards. Nobody ever says Game Over.
- **Then watch it for real.** The finished heist plays back in one ten-second take, the crowd counting down and the band growing with everything you stole.

Twelve heists, from a donut in 2015 to New Year's Eve itself in 2026. Then midnight stops coming, December goes on to the 32nd, the 33rd... and thirteen more jobs lead to the last one: putting it back.

- **A new heist every day**, the same map for everybody, until the end of 2027.
- **LIVE**: ten real seconds, one take, no rewinding.
- **Two thieves, one ten seconds**: draw the raccoon, rewind, draw Pip the ferret.
- **Twelve hats** to spend the loot on.
- **Save the replay** as a video clip, with its music.

![Two thieves in one bank, the replay, the morning paper and the hats](docs/screens.jpg)

## Controls

| | Touch / mouse | Keyboard |
|---|---|---|
| Draw the path | drag anywhere | |
| Rewind | hold REWIND or drag the film strip | hold ← |
| Let time pass | hold WAIT | hold Space |
| Change thief | DRAW PIP / DRAW RACCOON | Tab |
| Sound | button, top right | M |

## Run it

```
npm install
npm run dev       # http://localhost:5188
npm test          # simulation and ranking server tests
npm run solve     # proves all 25 missions can be won with every star
npm run daily     # makes and proves a heist for every day of the year (about 7 minutes)
npm run pack      # release/happy-new-heist.zip, ready for itch.io
```

## How it works

- `src/sim.js` is a pure, deterministic simulation in 600 steps. A plan is an array of world states, so rewinding is just looking at an earlier one.
- `tests/solve.mjs` runs A* over space and time with that same simulation.
- The theme is in 5/4 at 120 bpm: four bars are exactly ten seconds, and every second of the countdown falls on a beat (`src/audio/score.js`).
- Every instrument and sound effect is synthesised by `tools/synth.py`.
- `tools/art.py` cuts sprite sheets from a purple backdrop.
