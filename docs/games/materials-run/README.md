---
title: "Materials Run"
type: game
slug: materials-run
tier: invest
status: arcade
play_url: https://yevrap.github.io/KamekoStudio/games/materials-run/
code: games/materials-run/
tags: [game, action]
---

# Materials Run

**Links:** [Studio Dashboard](../../README.md) · [Lineup](../README.md) · [Roadmap](../../roadmap.md) · [Playtest log](../../playtest-log.md) · [Ideas](ideas.md) · [Open questionnaire](../../questionnaires/materials-run-modernization.md)

**Status:** Live (Production)
**Repo Path:** `games/materials-run/`
**Live URL:** https://yevrap.github.io/KamekoStudio/games/materials-run/

## What it is
Materials Run is a DOM/CSS grid-based game where the player controls a small coral cube that skates across a grid of about 400 cells: 15 × 25 on a phone, 25 × 15 on a wide screen, 20 × 20 in between. The grid is made of different materials (grass, water, ice, sand) that affect acceleration and friction. The player moves by clicking/tapping the grid to place "movement pins," and the character accelerates towards the average position of all active pins. The character automatically shoots bullets towards a blinking target tile when moving fast enough.

## Game Modes
- **The Trail:** six boards with an end. Hit every target on a board, then reach the way out. See below.
- **Score Attack:** The goal is to hit the blinking target tile as many times as possible to score points while avoiding enemies and a randomly appearing 3x3 danger zone.
- **Survival:** The goal is to survive for 3 minutes without touching an enemy or staying in the danger zone for more than 500ms.

## The Trail (2026-12-29: p2-64)
Yev wanted a better loop than an endless scene, and said "Stages and an ending is good". Everything below is Claude's choice, waiting for Yev's verdict.
- **Six boards, 25 targets:** Meadow, Beach, Frozen Lake, Desert, Thaw, Far Shore. Each is mixed from its own grounds, so the last one is the only one with all four. Red zones start on the fourth board.
- **A bar at the top has a part for each board.** It fills with every target, and its last bit is the way out. The words above it say what to do next, so it's always clear how far along you are.
- **The way out opens on the far side of the board**, so there is always one last crossing.
- **Three spare cubes.** A crash uses one and you carry on from the same spot, safe for two seconds. Each board done gives one back, up to three. With two spares and none back, a simple bot got across 2 times in 20; now it's 7 to 13. The bot is no person: the real difficulty needs a playtest.
- **Between boards, pick one of two:** a spare cube, stronger pins, long shots, triple shot or sleepy drifters.
- **Crossing it opens the next Trail**, with drifters 15% faster each time, up to 1.75 times. That number is all it saves (`materialsRun_trail`).
- **Score Attack and Survival are unchanged**, and the Trail doesn't touch their bests or the Sure Foot medal.
- The rules are in `games/materials-run/trail.js`.

## Decisions & Why (2026-12-27: p1-42, p1-47, p1-72)
- **The board takes the shape of the screen.** A square one left almost half of a phone empty and was cut off sideways. The three shapes are whole material zones and about the same number of cells, so old top scores still compare.
- **One set of measurements.** Everything runs in board units, 24 to a cell, and the browser scales the picture. Speed used to depend on the screen's cell size.
- **Turning the phone or resizing keeps the run.** It used to start over.
- **The run has its own clock.** The ☰ menu and Top Scores stop it. Before, Survival's three minutes went on counting while the game was paused.
- **A crash shows for 0.7 seconds before the end screen.** The score is saved first, so leaving early loses nothing.
- **Help** is on the start screen.
- **Ice is slippery, water and sand slow you down.** With no pins down, ice used to stop the player fastest while water and sand sped them up. Yev chose to swap them (2026-12-27). To undo it, revert the commit that added `glide` to `PHYSICS_MODIFIERS`.

## Leaving a run (2026-12-31: p1-109)
- **The X stops the run and asks.** Yev: "clicking on the x ends the game in an unexpected way". Keep playing, Esc or a tap beside the card carries on from the same spot; Leave the run goes to the start screen. A question fits better than a pause button, because leaving is what an X means.
- **No button shows that can't be pressed.** The top bar is gone before a run, and its buttons are gone while a card is up.
- **On the start screen, Back goes to the arcade**, as in every other game.
- **A run you leave isn't counted** toward your best. It never was; now the card says so.

## The look (2026-12-27: p1-79, p1-45)
- **All of it is AI-made for now**, drawn in `games/materials-run/art.js`, and waits for Yev's own pieces: four grounds, the player, the drifter, the target, the pin.
- **The grounds are one painted canvas** under the cells, with marks in every zone and a line where two grounds meet, so they read without relying on color. It is painted again when the theme changes.
- **The player is the cube from the cover**, not the three spinning arcs. What must not be touched is violet with a scowl; the target is the only bullseye; danger zones are red stripes.
- **Drawings are a little bigger than what can be hit.** The sizes in `constants.js` didn't change.
- **A dotted line runs from the player to the middle of the pins.** That is where they pull, and nothing showed it before.
- **The two modes are the two big buttons on the start card**, each with its best. How to play moved to its own card, in pictures since 2026-12-31 (not in them: a pin pulls for 5 seconds, several pins pull to their middle), and one end card replaces two.

## Auto Play Visualizer
The game features a "Pathfinder Bot" auto-play mode (added July 2026). When enabled, a bot evaluates the grid and automatically drops movement pins to navigate towards the target tile (Score Attack) or maximize distance from enemies (Survival) while staying out of the danger zone.

## Known Simplifications
- Pathfinding is a simple greedy algorithm over a down-sampled grid (checking every 2nd tile). It does not use A* or look ahead multiple steps, but is sufficient to dodge enemies and the danger zone reasonably well.
- The physics engine is tied to DOM rendering (the canvas is only the painted ground), so it relies on CSS transitions and standard DOM updates.

## Next Steps
- See [Improvements](ideas.md) for potential features or tweaks.
