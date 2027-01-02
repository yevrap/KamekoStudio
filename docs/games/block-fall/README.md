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

Place block shapes anywhere on a board and fill rows, or columns up to the top, to clear them. What was above falls, and can clear more.

**Where it stands:** in the arcade since 2026-12-28, for phones, laptops and a headset's own browser. It started as one of three Lab prototypes the same day, beside [Line Up](../line-up/README.md) and [Drop & Merge](../drop-merge/README.md); Yevster liked all three. Playable in immersive VR too. [Play it](https://yevrap.github.io/KamekoStudio/games/block-fall/). "Block Fall" is still a working title.

## What was asked for

Yevster, 2026-12-28, after playing the first two: "i like the games but want another one with geometric shapes like tetris". It is meant for the same moment as those: something to play while listening to an audiobook.

Then, after playing it the same day: "the block game is a good start, i do want it to be easier to place and see the preview the blocks. for me to be able to place the blocks anywhere, not just on top. for the game to offer prices that could fit so there are wrong and right choices in a sense. more animations and movment" ("prices" read as pieces). Iteration 2 does that.

## How it plays

- Three shapes wait below the board, or beside it on a wide screen. Drag one into any open space and it stays where you put it. While you hold it, it slides into the nearest open space, solid with a white edge, and everything that would go lights up.
- Every shape stands on a small turntable. Tap it to turn it. On a computer, drag with the mouse, or use 1, 2 and 3 to choose, the arrow keys to move, R to turn and space to place.
- A full row clears, and so does a column filled from the bottom to the top. Then everything loose falls, above the row and below it, and can fill another row and start a chain. Until something clears, a shape hangs where you put it.
- Two of the same color that touch join into one. When a row takes any part of a joined one, all of it goes.
- When the board gets empty, three gray rows with gaps come up from below.
- If none of the three shapes fits any way round, the bottom three rows clear and play goes on.

## Decisions and why

- **Columns pop too, and a quicker pace** (2027-01-02). Yevster: "I think would be interesting to have them pop when reaching the top as well. Have a think and try to do that while making it fun to play in that way. I want it a little faster passed".
  - **The reading.** A column filled all the way from the bottom to the top pops, from the bottom up and out at the top, and counts like a row. Not built: popping whatever touches the top. Shapes can be placed anywhere, so that would reward putting one up there and nothing else.
  - **Two ways to plan.** A row is eight blocks and a column ten, so a column is the slower one to build. A row and a column together say "Both ways!" and count as two at once.
  - **Gray rows come a little sooner,** at under 30 blocks instead of 24. They push your stacks up, sometimes right to the top. In simulation, about a third of what clears is a column, and half or more for a player who stacks on purpose. Lines clear about as often as before for a player who mostly fills rows, and much more often for one who stacks.
  - **Pace.** Putting down, joining, clearing and falling are all quicker. The wait after a drop went from about 1.1 seconds to 0.9 in simulation. There is still no timer.
  - **Names.** The count says "Cleared", as it holds both. The saved number is the old one, so nothing is lost.
- **Everything loose falls when a row clears** (2026-12-31). Yevster, of three pieces hanging over nothing: "On the left middle, why didn't the blocks fall down?". They were below the row that had cleared, and only what was above it used to fall. Now all of it does. In simulation rows clear as fast as before, and careless placing sets off a chain in about 21 clears of 100 instead of 12. Shapes still hang until a row clears, because Yevster asked "to be able to place the blocks anywhere, not just on top".
- **Colors that join, faces, and turntables** (2026-12-31). Yevster: "I think there shapes should be different colors. It would also be interesting if there was more to the game. I know in the game three's they have faces that move when two come together. Not sure what we can do", and "I also don't like how the square doesn't have a rotate option, it feels off. But having three rotate options seems nice from a click perspective but also looks repetitive".
  - **Ten shapes, ten colors.** The mirrored pairs are far apart. Old saves keep their colors.
  - **Same colors join** (Claude's design). It gives a second thing to look for beside filling rows, and bigger clears, with nothing new to press. New shapes come a little more often in colors that are on the board. In simulation a player who ignores color sees a join about every fifth drop, one who looks for them about every third, and rows clear about as often as before.
  - **Faces** (Claude's design, after the hint). Two eyes, no more, so the board stays calm. They have a white and a pupil, or you can't tell where they look. They watch the shape in your hand and blink; the three that wait look at the dot on their turntable and follow it round (Yevster: "I think the eyes when in the bottom menu can look at the dot that shows the orientation"); two that are about to join smile, their faces slide into one, and the joined one keeps smiling. The gray ones sleep. They rest with the game, so an idle page draws nothing.
  - **Turntables.** All three look and work the same, the square too: a dot on the rim goes round with every tap. The three arrows are gone. Until you turned one, a single arrow goes from one to the next.
- **A turn sign under every shape** (2026-12-29). Yevster: "it's also not obvious that the blocks can be rotated". Every shape but the square had a round arrow beside it, until the turntables above. Until you have turned one, the line under the board says how.
- **The goal is a picture and a number** beside the bar (2026-12-29): one full row or two together, and how many are left. Yevster on "Clear two rows at once, 4 times · 3 of 4": "the bottom text is wordy and i don't get what it's trying to tell me". The line below has a few words at most. VR has only the words, right over the board.
- **What is borrowed and what is new.** Shapes that fill rows is a known genre (Tetris), and so is placing one of three (Block Blast). Here shapes can hang anywhere, and clearing a row brings down everything loose.
- **The game looks at the board, only to help.** Iteration 1 promised plain random shapes. Yevster asked for shapes that fit, so now, when neither of the two waiting shapes has a snug spot or fills a row, the new one is picked from those with the best spot. Otherwise it is any shape that fits. It never picks to make things harder. In a simulation, about 98 turns in 100 had at least one such choice, and usually about two of the three were.
- **Right and wrong choices without losing.** A good spot fills rows or fits snugly; a poor one leaves gaps. Careless random placing cleared well under half as many rows as a player who looked for good spots.
- **The rising rows** are Claude's addition. With shapes that fit so well the board stayed nearly empty, and there was little to fit into and almost no chains. With them, about one clear in eight sets off a chain. They only come when the board is nearly empty.
- **No timer and no sound,** like the other two. The board and your rows are saved on the device.
- **Plain look.** Flat shapes in ten colors on a dark board, as asked for the other two.

## In the arcade

- **Season goals:** clear 40 rows or columns, finish 7 weekly levels, or clear 60. The home page shows all you have cleared.
- **On a wide screen** the three shapes wait beside the board, so the board can be taller.
- **A press that drifts,** as a headset's pointer does, still turns a shape.
- **In VR** the board hangs within reach in a quiet dark place, on the same save. Pick a shape up from beside the board and let go over an open space. A quick press turns it. It works right at the board or by pointing from your lap, with controllers or bare hands. Open it from its cabinet in the town, or with Play in VR on its page in a headset's browser. Tested only in Meta's emulator so far.
- The three share their page, colors and effects (`shared/puzzle/`). The rules and the play itself know nothing about the page, so the tests play whole games and VR can run the same ones.

## Weekly levels

A bar over the board shows how far along the level is, as in Line Up. Yevster asked for it on 2026-12-29.

Yevster, 2026-12-28: "i like the cascade aspect, having a weekly reset working on the levels", and "have some reason to have played before in a way a player would notice and appreciate".

- **What they are:** seven things to do each Monday: clear so many rows or columns, or two at once. The board is never interrupted: a level finishes while you play, and the next one starts.
- **A night sky.** Offered "a night sky look for the puzzle games, where each level you finish lights a star", Yevster said on 2026-12-29: "do all 3". The pieces keep their plain, sharp look, and no star sits behind the board or the words. In light mode it is a pale dawn.
- **Stars:** every finished level is one star. Seven make a constellation at the top, and after the seventh a new one begins. A finished level's star rises from the board to its place there, and stays in the sky behind the game for good. Tap them for "Your stars", all of them with one line of words. In VR they hang on a board at your left. Yevster, 2026-12-31, on the "+11" and "7 of 7" it had before: "I don't really understand what it means", and "The copy also seems cluttered and not useful". So no number stands for stars you can't see.
- **Part of the seasons, not a second system.** Weeks are the four weeks of a [season](../../planning/seasons.md) and carry its name. A finished level reports to the season like anything else, and there are no extra medals.
- **Nothing runs out.** A missed week is only an empty place. A level begun on Sunday still counts for that week.
- **Easy to change the look.** Only counts are saved. A star's place is worked out from its week and number (`shared/puzzle/sky.js`).

The sizes come from a simulation, not from play. All of this but the weekly reset is Claude's proposal.

## Left out for now

More [ideas](ideas.md).
