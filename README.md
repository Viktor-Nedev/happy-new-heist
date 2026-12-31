# Happy New Heist

![Happy New Heist](docs/cover.png)

**Every New Year's Eve, for exactly ten seconds, nobody is watching.**

A mobile-portrait browser game for [Slapjam #4](https://itch.io/jam/slapjam-ai-4), theme: *10 Seconds*.

You are a raccoon with one job a year. While the whole city counts down to midnight and stares at the sky, you have ten seconds to get in, grab the treasure and get out.

- **Your finger is time.** Drag to draw the raccoon's path. The world only moves while you draw, and the line is ten seconds long.
- **Drag the film strip to rewind.** Guards, doors and music all run backwards. Nobody ever says Game Over.
- **Then watch it for real.** The finished heist plays back in one ten-second take, the crowd counting down and the band growing with everything you stole.

Twelve heists, from a donut in 2015 to New Year's Eve itself in 2026. Then midnight stops coming, December goes on to the 32nd, the 33rd... and thirteen more jobs lead to putting it back. But only in one city: in Lapland, Rio and London it is still 23:59:50, and there are thirteen more things to steal.

- **24 MIDNIGHTS**: chase midnight west around the globe, one city per hour, with three lives, ten seconds of film to rewind and a new card after every city.
- **Build a heist** with your finger, or remix any mission you have beaten. Win it once yourself, then send it as a link: your friend races your ghost.
- **A new heist every day**, the same map for everybody, until the end of 2027.
- **LIVE**: ten real seconds, one take, no rewinding.
- **Two thieves, one ten seconds**: draw the raccoon, rewind, draw Pip the ferret.
- **A hideout** where everything you stole stands on a shelf, 32 feats, ten ranks and your own WANTED poster.
- **Twelve hats** to spend the loot on.
- **A little comic** before the first job and between the chapters.
- **Save the replay** as a video clip, with its music.

![Two thieves in one bank, the tour of 24 midnights, the samba in Rio, the building site and the morning paper](docs/screens.jpg)

## Controls

| | Touch / mouse | Keyboard |
|---|---|---|
| Draw the path | drag anywhere | |
| Rewind | hold REWIND or drag the film strip | hold ← |
| Let time pass | hold WAIT | hold Space |
| Change thief | DRAW PIP / DRAW RACCOON | Tab |
| Smoke bomb (on tour) | SMOKE | S |
| Sound | button, top right | M |

## Run it

```
npm install
npm run dev       # http://localhost:5188
npm test          # simulation, tour, heist code and ranking server tests
npm run solve     # proves all 38 missions can be won with every star
npm run daily     # makes and proves a heist for every day of the year (about 7 minutes)
npm run tour      # makes and proves the 240 maps of the world tour (about 8 minutes)
npm run pack      # release/happy-new-heist.zip, ready for itch.io
```

## How it works

- `src/sim.js` is a pure, deterministic simulation in 600 steps. A plan is an array of world states, so rewinding is just looking at an earlier one.
- `tests/solve.mjs` runs A* over space and time with that same simulation.
- `src/share.js` packs a whole heist, its author's time and his ghost into about 250 letters, and lets nothing broken back in.
- The theme is in 5/4 at 120 bpm: four bars are exactly ten seconds, and every second of the countdown falls on a beat (`src/audio/score.js`).
- Every instrument and sound effect is synthesised by `tools/synth.py`.
- `tools/art.py` cuts sprite sheets from a purple backdrop.
