---
title: "Seasons"
type: reference
status: active
created: 2026-12-27
tags: [planning, arcade]
---

# Seasons

Yev, 2026-12-27: "ive been playig block blast + on apple arcade and i like this idea of having a timed season that has achivment rewards for clearing levels before the reset. it would be cool to integrate some sort of timed and seasonal elements to the arcade".

**What it is:** a season lasts four weeks and has a level in every arcade game, thirteen since 2026-12-28. Clearing 3 earns a bronze medal, 6 silver, 10 gold, so nobody has to play every game. When the season ends the levels reset and the medal stays, on the [medals page](medals.md). The home page has a tile with the time left, and `season.html` lists the levels. Clearing one shows a short note in the game.

**Season 1, First Snow,** runs from 2026-12-28 to 2027-01-24, and was playable from the day it shipped.

## Decisions and why

All of these are Claude's proposals; Yev asked for the idea, not the details.

- **One season for the whole arcade, not one per game.** It gives a reason to visit the games you'd forget, and there is one thing to keep up with.
- **Four weeks.** Yev has about an hour a day at most. Thirteen seasons make a year, each with its own name and picture.
- **Levels in any order.** A game you don't feel like never blocks the rest, and bronze needs only three.
- **Three goals per game, taking turns,** so a season's set returns after twelve weeks.
- **Starts and ends by the device's own calendar.** There is no server. Changing the clock cheats only yourself.
- **Nothing is lost by missing one.** No streaks, no "last chance" messages. A medal stays in the save even if a goal changes later.
- **River Run steering itself earns nothing.** Playing Durak at the VR table counts.
- **The calm puzzles have weekly levels inside the season** (2026-12-28). Line Up, Drop & Merge and Block Fall get seven new levels each Monday (`shared/puzzle/weeks.js`). They use the season's calendar and name, and finishing them counts toward its levels.

## Changing it

Everything is in `shared/season.js`: `GOALS`, `THEMES`, `MEDALS` and `SEASON_DAYS`. A game reports with one line, `globalThis.KamekoSeason?.report('durak', { win: 1 })`; `tests/season.test.mjs` fails if a goal uses something its game never reports. The numbers were chosen from the code, not from play, so expect to tune them.

The thirteen pictures are AI-made stand-ins, listed in [readiness](readiness.md).

## Ideas, not asked for

- Medals that unlock an outfit or a town decoration. `KamekoSeason.medals()` already tells any page what was earned.
- The town dressed for the season.
