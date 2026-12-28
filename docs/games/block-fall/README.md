---
title: "Block Fall"
type: game
slug: block-fall
tier: lab
status: draft
play_url: https://yevrap.github.io/KamekoStudio/drafts/block-fall/
code: drafts/block-fall/
tags: [game, puzzle, blocks]
---

# Block Fall

**Links:** [Studio Dashboard](../../README.md) · [Lineup](../README.md) · [Roadmap](../../roadmap.md) · [Playtest log](../../playtest-log.md) · [Ideas](ideas.md) · [Which one to keep](../../questionnaires/relaxing-puzzle-verdict.md)

Drop block shapes onto a board and fill rows to clear them. What was above falls, and can clear more.

**Where it stands:** a rough Lab prototype from 2026-12-28 (p3-47), the third of three made to compare, beside [Drop & Merge](../rain-jar/README.md) and [Line Up](../bee-garden/README.md). Waiting on Yevster's verdict. [Play it](https://yevrap.github.io/KamekoStudio/drafts/block-fall/). "Block Fall" is a working title.

## What was asked for

Yevster, 2026-12-28, after playing the first two: "i like the games but want another one with geometric shapes like tetris". It is meant for the same moment as those: something to play while listening to an audiobook.

## How it plays

- Three shapes wait below the board. Drag one up and let go, and it drops straight down. A pale mark shows where it will land.
- Tap a shape to turn it. On a computer, drag with the mouse, or use 1, 2 and 3, the arrow keys and space.
- A full row clears. What is left of each shape above falls as one piece, which can fill another row and start a chain.
- When none of the three shapes fits any way round, the bottom three rows clear and play goes on.

## Decisions and why

- **What is borrowed and what is new.** Falling shapes that fill rows is a known genre (Tetris), and so is picking from three (Block Blast). Here nothing falls until you let go, shapes break up and tumble when a row clears, and a full board makes room instead of ending the game.
- **Fair shapes.** Each is an even pick of ten and never looks at the board. In a simulation, a casual player set off a chain in about one clear out of ten and needed the board to make room about once in 300 drops. Dropping blindly fills it every 7 or so.
- **No timer and no sound,** like the other two. It keeps its place if the phone reloads the page, until the tab is closed.
- **Plain look.** Flat shapes in five colors on a dark board, as asked for the other two.

## Left out for now

Weekly levels, anything kept between visits, VR and a theme wait for a verdict. They are in [ideas](ideas.md).
