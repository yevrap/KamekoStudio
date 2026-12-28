---
title: "Hidden Object"
type: game
slug: hidden-object
tier: invest
status: arcade
play_url: https://yevrap.github.io/KamekoStudio/games/hidden-object/
code: games/hidden-object/
tags: [game, puzzle]
---

# Hidden Object

Look at the picture at the top, then tap the same thing among 25 objects drifting around an attic. You have 20 seconds. Each round is faster than the last, and the game ends when the time runs out.

| From round | What changes |
|---|---|
| 1 | They drift slowly, a little faster every round |
| 5 | They all move at full speed and bounce off each other |
| 10 | They fade out and back in |
| 15 | They stay hidden longer |

The furthest round is kept and shown on the first and last cards. A wrong tap costs nothing.

## Why it is this way

- **Big enough for a finger.** Until 2026-12-27 the objects were emoji, some 18 pixels wide on a phone, and only a tap near the middle counted. They are now at least 44 pixels, a tap goes to the nearest object, and a near miss counts.
- **The object lights up at the end of a round**, found or not, so running out of time shows where it was.
- **It moves by real time**, so a 120 Hz screen isn't twice as fast. The clock and the objects stop while the ☰ menu is open.
- **The picture at the top sits on a light plate**, because the dark lines around the objects vanish on the bar.

## The look

`games/hidden-object/art.js` draws the 34 objects and the attic, to the [art direction](../../planning/art-direction.md). They and the five sounds are AI-made, and stay listed in [readiness](../../planning/readiness.md) until Yev's own replace them (p2-60). To add or replace one, change its entry in `DRAWINGS`: it is drawn in a square from -32 to 32.

## Next

Yev, 2026-12-27, about this game and others: "i feel like i need a better game loop. not just playing an endless scene." The proposal is six rooms with a short list each and one clock (p2-63). It waits for a verdict on [River Run's trips](../river-run/README.md), which came first.

## A small surprise

A surprise nobody is told about (p1-98): poke the same wrong object three times and it turns a somersault. It costs nothing but the time.
