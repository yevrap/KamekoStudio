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

Clear a house, room by room: tap everything on each room's list among 25 things drifting about, before one clock runs out. Endless rounds, the game as it was until 2026-12-29, is the second button.

## Clearing the house

Yev, 2026-12-27, about this game and others: "i feel like i need a better game loop. not just playing an endless scene." On 2026-12-29 Yev picked this next: "Stages and an ending is good", and in the same message, about Line Up: "i would also want a progress bar so i know what is going on and i'm not just waiting for the next level".

| Room | To find | What is different |
|---|---|---|
| Attic | 2 | They drift slowly |
| Bedroom | 3 | Faster |
| Kitchen | 3 | They bounce off each other |
| Cellar | 4 | They fade out and back in |
| Greenhouse | 4 | A draft carries everything one way, in at one side and out at the other |
| Garden | 5 | They bounce and they fade |

- **It ends** in the garden with everything found, or when the clock runs out. The last card shows what was found, or what was still on the list.
- **The bar at the top has a part for every room**, and each fills as its list is ticked off. The clock is a number beside it.
- **One clock for the whole house:** 45 seconds to start, and 20 more at every door. What you save in an easy room helps in a hard one.
- **A wrong tap costs 2 seconds.** A tap on nothing costs nothing.
- **At every door, take one of two things along:** 15 seconds, 2 hints, tidier rooms (6 fewer things) or a steady hand (wrong taps cost nothing). Picking is also what opens the door, so it is one tap.
- **Hints:** 2 to start. Each circles one thing for two seconds (this was p1-06).
- **Why play again:** clearing a house opens the next, 8% faster each time up to 1.6 times, with a little less time at the doors.

**Why it is this way** (Claude's choices, waiting on Yev's verdict)

- **The list can be found in any order**, so there is always something to look for while one thing hides.
- **Nothing is looked for twice in one house.**
- **It has the shape of [River Run's trip](../river-run/README.md#a-trip-to-the-sea):** a few minutes, stages that differ, a choice between them, an end, and a harder one after it.
- **The rules are in `house.js`**, with no page code, so they are unit-tested. The clock is a guess: how fast a person finds things can't be simulated.
- **Not done:** an album of everything ever found.

## Endless rounds

One object at a time and 20 seconds for each. Every round is faster than the last, and the game ends when the time runs out.

| From round | What changes |
|---|---|
| 1 | They drift slowly, a little faster every round |
| 5 | They all move at full speed and bounce off each other |
| 10 | They fade out and back in |
| 15 | They stay hidden longer |

The furthest round is kept and shown on the first and last cards. A wrong tap costs nothing here.

## Why it is this way

- **Big enough for a finger.** Until 2026-12-27 the objects were emoji, some 18 pixels wide on a phone, and only a tap near the middle counted. They are now at least 44 pixels, a tap goes to the nearest object, and a near miss counts.
- **The object lights up at the end of a round**, found or not, so running out of time shows where it was.
- **It moves by real time**, so a 120 Hz screen isn't twice as fast. The clock and the objects stop while the ☰ menu is open.
- **The picture at the top sits on a light plate**, because the dark lines around the objects vanish on the bar.

## The look

`games/hidden-object/art.js` draws the 34 objects and the six rooms, to the [art direction](../../planning/art-direction.md). They and the five sounds are AI-made, and stay listed in [readiness](../../planning/readiness.md) until Yev's own replace them (p2-60). To add or replace one, change its entry in `DRAWINGS`: it is drawn in a square from -32 to 32.

## A small surprise

A surprise nobody is told about (p1-98): poke the same wrong object three times and it turns a somersault. In a house, the pokes cost time like any wrong tap.
