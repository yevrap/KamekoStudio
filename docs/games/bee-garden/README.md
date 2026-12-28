---
title: "Bee Garden"
type: game
slug: bee-garden
tier: lab
status: draft
play_url: https://yevrap.github.io/KamekoStudio/drafts/bee-garden/
code: drafts/bee-garden/
tags: [game, puzzle, match-3]
---

# Bee Garden

**Links:** [Studio Dashboard](../../README.md) · [Lineup](../README.md) · [Roadmap](../../roadmap.md) · [Playtest log](../../playtest-log.md) · [Ideas](ideas.md) · [Which one to keep](../../questionnaires/relaxing-puzzle-verdict.md)

Swap two neighbours to line up three. The soil under a match grows, and a garden is finished when every bed is in bloom. Seven garden shapes, then they repeat.

**Where it stands:** a rough Lab prototype from 2026-12-28 (p3-47), one of two made to compare; the other is [Rain Jar](../rain-jar/README.md). Waiting on Yevster's verdict. [Play it](https://yevrap.github.io/KamekoStudio/drafts/bee-garden/).

## What was asked for

Yevster, 2026-12-28: "i'm looking for a game i can play while listening to an audiobook or youtube video. like candy crush. nice fun animations, enguaging gameplay, a reason to keep playing but simple and repetative enough that it doesn't take up much mental space". They like cascades and weekly levels, and dislike a game that "gets me going but doesn't let me win".

## How it plays

- Swipe a tile, or tap it and then its neighbour. A swap that matches nothing slides back.
- Four in a line clears the whole line. Five clears every tile of that kind.
- **Bees.** A match over grass or a finished bed sends a bee to a bed that still needs growing.
- After five seconds the best swap wiggles. If no swap is left, fresh tiles fall in and the beds stay as they were.

## Decisions and why

- **What is borrowed and what is new.** Swapping to match three is a known genre (Candy Crush), and so is clearing what lies under the tiles. The bees are ours: no match is ever wasted, so there is no hunt for the last square.
- **Always winnable, never a trick.** No move limit, no timer, and new tiles are an even pick of five that never looks at the board. In a simulation, any legal swaps finished a garden in 2 to 32 moves, with a middle of 10 to 24 depending on its shape, and about four swaps in ten set off a chain.
- **No sound, on purpose.** Sound from a page can interrupt an audiobook on some phones, and this game is meant to sit beside one.
- **It draws nothing while nothing moves,** to go easy on the battery.
- **Leaving is safe.** The page keeps its place if the phone reloads it, until the tab is closed. There is no permanent save yet.

## Left out for now

Weekly levels, anything kept between visits, VR and finished art wait until one of the two is picked. They are in [ideas](ideas.md).
