---
title: "Line Up"
type: game
slug: line-up
tier: invest
status: arcade
play_url: https://yevrap.github.io/KamekoStudio/games/line-up/
code: games/line-up/
tags: [game, puzzle, match-3]
---

# Line Up

**Links:** [Studio Dashboard](../../README.md) · [Lineup](../README.md) · [Roadmap](../../roadmap.md) · [Playtest log](../../playtest-log.md) · [Ideas](ideas.md) · [Which one to keep](../../questionnaires/relaxing-puzzle-verdict.md)

Swap two neighbors to line up three. The squares under a match pop, and a level is finished when every square is gone. Seven level shapes, then they repeat.

**Where it stands:** in the arcade since 2026-12-28, for phones, laptops and a headset's own browser. It started as one of three Lab prototypes the same day, beside [Drop & Merge](../drop-merge/README.md) and [Block Fall](../block-fall/README.md); Yevster liked all three. Playable in immersive VR too. [Play it](https://yevrap.github.io/KamekoStudio/games/line-up/). "Line Up" is still a working title.

## What was asked for

Yevster, 2026-12-28: "i'm looking for a game i can play while listening to an audiobook or youtube video. like candy crush. nice fun animations, enguaging gameplay, a reason to keep playing but simple and repetative enough that it doesn't take up much mental space". They like cascades and weekly levels, and dislike a game that "gets me going but doesn't let me win".

## The look

Yevster on the first version, 2026-12-28: "the bee garden icons are too complex and hard to look at. i want it to be simple and not overwhelming to look at. I don't love the garden theme in both games but they play okay". So the pictures and the garden are gone from both. The names are plain working titles.

The pieces are five flat shapes, each with its own color and outline, on a plain dark background, with few sparkles.

After playing all three, the same day: "line up pieces look somewhat fuzzy and hard to look at. i want it easier on the eyes but in general i like the three games. lets add them to the main arcade". The glow and the see-through fill are gone: the shapes are solid, sharp-edged and a little softer in color.

## How it plays

- Swipe a tile, or tap it and then its neighbor. A swap that matches nothing slides back.
- Four in a line clears the whole line. Five clears every tile of that kind.
- **Squares.** A plain one takes one pop. One with a frame takes two: first the frame goes, then the square. A week's first level has only plain ones, its last only framed ones.
- **Spare shapes fly.** A shape cleared where there is no square flies to the nearest one and pops that. So every shape cleared takes exactly one off the count.
- After five seconds the best swap wiggles. If no swap is left, fresh tiles fall in and the squares stay as they were.
- **A bar over the board** fills as the squares pop, and beside it is how many pops are left. Yevster, 2026-12-29: "for line up i would also want a progress bar so i know what is going on and i'm not just waiting for the next level".

## Decisions and why

- **A finished level ends in a bloom** (2026-12-31). Yevster: "This in between level screen in line up feels somewhat empty". The shapes left on the board used to shrink away. Now they fly together into three rings around a gold star, turn ever slower and come to rest. Every level has its own (`bloomFor()`), and the bar with its 0 fades out. One picture and no numbers, because less is more.
- **Every extra pop shows why** (2026-12-30). Yevster: "it seems to pop squares I didn't pop. Is that like a bonus or something? It seems somewhat random but does add a fun combo effect but I'd like it to make sense". It was partly random: a third of all pops were sparks to any square, drawn as small white dots. Now the spare shape itself flies, with a tail, to the nearest square, which has a ring in its color. A four draws a line along the row or column it clears, a five draws one to every shape it takes, and a chain counts itself from the second match. The line under the board says each reason three times ever, then no more.
- **Squares pop, they don't light up** (2026-12-29). Each square used to take three lights, shown as slightly brighter blues, and only a square with all three came off the count. Yevster: "it shows the count going down by one when 3 are cleared or 4. what is that abour?", "the goal is to pop the squares under the shapes?" and "make it more intuitive on what is going on and what the goal is". On their iPhone the blues could hardly be told apart. So the game now works the way they first read it: match, and the squares go. Framed squares keep later levels from ending too soon. The pop and the frames are Claude's proposal.
- **What is borrowed and what is new.** Swapping to match three is a known genre (Candy Crush), and so is clearing what lies under the tiles. The sparks are ours: no match is ever wasted, so there is no hunt for the last square.
- **Always winnable, never a trick.** No move limit, no timer, and new tiles are an even pick of five that never looks at the board. In a simulation, a week's first level took about 3 good swaps and its seventh about 15.
- **No sound, on purpose.** Sound from a page can interrupt an audiobook on some phones, and this game is meant to sit beside one.
- **It draws nothing while nothing moves,** to go easy on the battery.
- **Leaving is safe.** The board, and what you have made so far, are saved on the device.
- **A night sky.** Offered "a night sky look for the puzzle games, where each level you finish lights a star", Yevster said on 2026-12-29: "do all 3". The pieces keep their plain, sharp look, and no star sits behind the board or the words. In light mode it is a pale dawn.

## In the arcade

- **Season goals:** finish 5 levels, make a chain of 4, or make 120 matches. The home page shows the level you are on.
- **On a computer:** the arrow keys move a frame, space picks a shape up, and an arrow then swaps it. In a headset's browser, point and press; a press may drift about half a tile before it counts as a swipe.
- **The hint rests.** A swap wiggles for eight seconds, then the board is still for a while.
- **In VR** the board hangs within reach in a quiet dark place, on the same save. Pick a shape up and move it onto its neighbor. It works right at the board or by pointing from your lap, with controllers or bare hands. Open it from its cabinet in the town, or with Play in VR on its page in a headset's browser. Tested only in Meta's emulator so far.
- The three share their page, colors and effects (`shared/puzzle/`). The rules and the play itself know nothing about the page, so the tests play whole games and VR can run the same ones.

## Weekly levels

Yevster, 2026-12-28: "i like the cascade aspect, having a weekly reset working on the levels", and "have some reason to have played before in a way a player would notice and appreciate".

- **What they are:** seven new shapes each Monday, worked out from the week's number so every device has the same ones. After the seventh, more keep coming. The level number at the top never goes back.
- **Stars:** every finished level is one star. Seven make a constellation at the top, and after the seventh a new one begins. A finished level's star rises from the board to its place there, and stays in the sky behind the game for good. Tap them for "Your stars", all of them with one line of words. In VR they hang on a board at your left. Yevster, 2026-12-31, on the "+11" and "7 of 7" it had before: "I don't really understand what it means", and "The copy also seems cluttered and not useful". So no number stands for stars you can't see.
- **Part of the seasons, not a second system.** Weeks are the four weeks of a [season](../../planning/seasons.md) and carry its name. A finished level reports to the season like anything else, and there are no extra medals.
- **Nothing runs out.** A missed week is only an empty place. A level begun on Sunday still counts for that week.
- **Easy to change the look.** Only counts are saved. A star's place is worked out from its week and number (`shared/puzzle/sky.js`).

The sizes come from a simulation, not from play. All of this but the weekly reset is Claude's proposal.

## Left out for now

More [ideas](ideas.md).

## A small surprise

Nobody is told about it (p1-99): tap one shape three times and all its twins wave back, the nearest first. It is listed on Your stats once found.
