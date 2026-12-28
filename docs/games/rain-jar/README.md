---
title: "Drop & Merge"
type: game
slug: rain-jar
tier: lab
status: draft
play_url: https://yevrap.github.io/KamekoStudio/drafts/rain-jar/
code: drafts/rain-jar/
tags: [game, puzzle, merge]
---

# Drop & Merge

**Links:** [Studio Dashboard](../../README.md) · [Lineup](../README.md) · [Roadmap](../../roadmap.md) · [Playtest log](../../playtest-log.md) · [Ideas](ideas.md) · [Which one to keep](../../questionnaires/relaxing-puzzle-verdict.md)

Drop circles into a glass jar. Two of the same join into the next size up, through seven sizes.

**Where it stands:** a rough Lab prototype from 2026-12-28 (p3-47), one of three made to compare, beside [Line Up](../bee-garden/README.md) and [Block Fall](../block-fall/README.md). Waiting on Yevster's verdict. [Play it](https://yevrap.github.io/KamekoStudio/drafts/rain-jar/).

## What was asked for

Yevster, 2026-12-28: "i'm looking for a game i can play while listening to an audiobook or youtube video. like candy crush. nice fun animations, enguaging gameplay, a reason to keep playing but simple and repetative enough that it doesn't take up much mental space". They like cascades and weekly levels, and dislike a game that "gets me going but doesn't let me win".

## The look

Yevster on the first version, 2026-12-28: "the bee garden icons are too complex and hard to look at. i want it to be simple and not overwhelming to look at. I don't love the garden theme in both games but they play okay". So the pictures and the garden are gone from both. The name is a plain working title until a theme is picked; the folder keeps its first name so links still work.

The pieces are flat circles, told apart by size, color and one mark, on a plain dark background, with few sparkles.

## How it plays

- Drag to aim and let go to drop, or just tap. On a computer, click, or use the arrow keys and space.
- **The biggest one helps its neighbors.** Everything it touches grows one size, which often makes new pairs, and then it leaves the jar for the counter at the top.
- **A full jar is not a loss:** everything floats out and a new jar starts.

## Decisions and why

- **What is borrowed and what is new.** Dropping and merging round things in a jar is a known genre (Suika Game). The neighbors growing is ours: finishing the biggest piece helps everything around it instead of only scoring.
- **Fair pieces.** Each piece is an even pick of the three smallest and never looks at the jar. In a simulation, dropping at random filled a jar after about 120 drops and 4 of the biggest pieces; aiming at a match lasted about twice as long and made more.
- **No sound, on purpose.** Sound from a page can interrupt an audiobook on some phones, and this game is meant to sit beside one.
- **It draws nothing while nothing moves,** to go easy on the battery.
- **Leaving is safe.** The page keeps its place if the phone reloads it, until the tab is closed. There is no permanent save yet.

- **Theme undecided.** A night sky, where each cleared level lights a star and a week of levels completes a constellation, is Claude's suggestion, not an answer.

## Left out for now

Weekly levels, anything kept between visits, VR and finished art wait until one of the two is picked. They are in [ideas](ideas.md).
