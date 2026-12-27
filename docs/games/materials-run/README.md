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
Materials Run is a DOM/CSS grid-based game where the player controls a spinning pin that skates across a grid of about 400 cells: 15 × 25 on a phone, 25 × 15 on a wide screen, 20 × 20 in between. The grid is made of different materials (grass, water, ice, sand) that affect acceleration and friction. The player moves by clicking/tapping the grid to place "movement pins," and the character accelerates towards the average position of all active pins. The character automatically shoots bullets towards a blinking target tile when moving fast enough.

## Game Modes
- **Score Attack:** The goal is to hit the blinking target tile as many times as possible to score points while avoiding enemies and a randomly appearing 3x3 danger zone.
- **Survival:** The goal is to survive for 3 minutes without touching an enemy or staying in the danger zone for more than 500ms.

## Decisions & Why (2026-12-27: p1-42, p1-47, p1-72)
- **The board takes the shape of the screen.** A square one left almost half of a phone empty and was cut off sideways. The three shapes are whole material zones and about the same number of cells, so old top scores still compare.
- **One set of measurements.** Everything runs in board units, 24 to a cell, and the browser scales the picture. Speed used to depend on the screen's cell size.
- **Turning the phone or resizing keeps the run.** It used to start over.
- **The run has its own clock.** The ☰ menu and Top Scores stop it. Before, Survival's three minutes went on counting while the game was paused.
- **A crash shows for 0.7 seconds before the end screen.** The score is saved first, so leaving early loses nothing.
- **Help** is on the start screen.
- **Ice is slippery, water and sand slow you down.** With no pins down, ice used to stop the player fastest while water and sand sped them up. Yev chose to swap them (2026-12-27). To undo it, revert the commit that added `glide` to `PHYSICS_MODIFIERS`.

## Auto Play Visualizer
The game features a "Pathfinder Bot" auto-play mode (added July 2026). When enabled, a bot evaluates the grid and automatically drops movement pins to navigate towards the target tile (Score Attack) or maximize distance from enemies (Survival) while staying out of the danger zone.

## Known Simplifications
- Pathfinding is a simple greedy algorithm over a down-sampled grid (checking every 2nd tile). It does not use A* or look ahead multiple steps, but is sufficient to dodge enemies and the danger zone reasonably well.
- The physics engine is tied to DOM rendering (no separate WebGL/Canvas layer), so it relies on CSS transitions and standard DOM updates.

## Next Steps
- See [Improvements](ideas.md) for potential features or tweaks.
