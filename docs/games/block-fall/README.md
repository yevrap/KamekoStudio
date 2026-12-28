---
title: "Block Fall"
type: game
slug: block-fall
tier: invest
status: arcade
play_url: https://yevrap.github.io/KamekoStudio/games/block-fall/
code: games/block-fall/
tags: [game, puzzle, blocks]
---

# Block Fall

**Links:** [Studio Dashboard](../../README.md) · [Lineup](../README.md) · [Roadmap](../../roadmap.md) · [Playtest log](../../playtest-log.md) · [Ideas](ideas.md) · [Which one to keep](../../questionnaires/relaxing-puzzle-verdict.md)

Place block shapes anywhere on a board and fill rows to clear them. What was above falls, and can clear more.

**Where it stands:** in the arcade since 2026-12-28, for phones, laptops and a headset's own browser. It started as one of three Lab prototypes the same day, beside [Line Up](../line-up/README.md) and [Drop & Merge](../drop-merge/README.md); Yevster liked all three. Playable in immersive VR too. [Play it](https://yevrap.github.io/KamekoStudio/games/block-fall/). "Block Fall" is still a working title.

## What was asked for

Yevster, 2026-12-28, after playing the first two: "i like the games but want another one with geometric shapes like tetris". It is meant for the same moment as those: something to play while listening to an audiobook.

Then, after playing it the same day: "the block game is a good start, i do want it to be easier to place and see the preview the blocks. for me to be able to place the blocks anywhere, not just on top. for the game to offer prices that could fit so there are wrong and right choices in a sense. more animations and movment" ("prices" read as pieces). Iteration 2 does that.

## How it plays

- Three shapes wait below the board, or beside it on a wide screen. Drag one into any open space and it stays where you put it. While you hold it, it slides into the nearest open space, solid with a white edge, and any row it would fill lights up.
- Tap a shape to turn it. On a computer, drag with the mouse, or use 1, 2 and 3 to choose, the arrow keys to move, R to turn and space to place.
- A full row clears. Everything above it comes loose and falls, and can fill another row and start a chain. Shapes below the row stay put.
- When the board gets empty, three gray rows with gaps come up from below.
- If none of the three shapes fits any way round, the bottom three rows clear and play goes on.

## Decisions and why

- **What is borrowed and what is new.** Shapes that fill rows is a known genre (Tetris), and so is placing one of three (Block Blast). Here shapes can hang anywhere, and clearing a row brings down everything above it.
- **The game looks at the board, only to help.** Iteration 1 promised plain random shapes. Yevster asked for shapes that fit, so now, when neither of the two waiting shapes has a snug spot or fills a row, the new one is picked from those with the best spot. Otherwise it is any shape that fits. It never picks to make things harder. In a simulation, about 98 turns in 100 had at least one such choice, and usually about two of the three were.
- **Right and wrong choices without losing.** A good spot fills rows or fits snugly; a poor one leaves gaps. Careless random placing cleared well under half as many rows as a player who looked for good spots.
- **The rising rows** are Claude's addition. With shapes that fit so well the board stayed nearly empty, and there was little to fit into and almost no chains. With them, about one clear in eight sets off a chain. They only come when the board is nearly empty.
- **No timer and no sound,** like the other two. The board and your rows are saved on the device.
- **Plain look.** Flat shapes in five colors on a dark board, as asked for the other two.

## In the arcade

- **Season goals:** clear 40 rows, clear rows in a chain, or clear 60 rows. The home page shows all the rows you have cleared.
- **On a wide screen** the three shapes wait beside the board, so the board can be taller.
- **A press that drifts,** as a headset's pointer does, still turns a shape.
- **In VR** the board hangs within reach in a quiet dark place, on the same save. Pick a shape up from beside the board and let go over an open space. A quick press turns it. It works right at the board or by pointing from your lap, with controllers or bare hands. Open it from its cabinet in the town, or with Play in VR on its page in a headset's browser. Tested only in Meta's emulator so far.
- The three share their page, colors and effects (`shared/puzzle/`). The rules and the play itself know nothing about the page, so the tests play whole games and VR can run the same ones.

## Left out for now

Weekly levels, more to show for having played before, and a theme. They are in [ideas](ideas.md).
