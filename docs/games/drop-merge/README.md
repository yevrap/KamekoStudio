---
title: "Drop & Merge"
type: game
slug: drop-merge
tier: invest
status: arcade
play_url: https://yevrap.github.io/KamekoStudio/games/drop-merge/
code: games/drop-merge/
tags: [game, puzzle, merge]
---

# Drop & Merge

**Links:** [Studio Dashboard](../../README.md) · [Lineup](../README.md) · [Roadmap](../../roadmap.md) · [Playtest log](../../playtest-log.md) · [Ideas](ideas.md) · [Which one to keep](../../questionnaires/relaxing-puzzle-verdict.md)

Drop circles into a glass jar. Two of the same join into the next size up, through seven sizes.

**Where it stands:** in the arcade since 2026-12-28, for phones, laptops and a headset's own browser. It started as one of three Lab prototypes the same day, beside [Line Up](../line-up/README.md) and [Block Fall](../block-fall/README.md); Yevster liked all three. Playable in immersive VR too. [Play it](https://yevrap.github.io/KamekoStudio/games/drop-merge/). "Drop & Merge" is still a working title.

## What was asked for

Yevster, 2026-12-28: "i'm looking for a game i can play while listening to an audiobook or youtube video. like candy crush. nice fun animations, enguaging gameplay, a reason to keep playing but simple and repetative enough that it doesn't take up much mental space". They like cascades and weekly levels, and dislike a game that "gets me going but doesn't let me win".

## The look

Yevster on the first version, 2026-12-28: "the bee garden icons are too complex and hard to look at. i want it to be simple and not overwhelming to look at. I don't love the garden theme in both games but they play okay". So the pictures and the garden are gone from both. The names are plain working titles.

The pieces are flat circles, told apart by size, color and one mark, on a plain dark background, with few sparkles.

## How it plays

- Drag to aim and let go to drop, or just tap. On a computer, click, or use the arrow keys and space.
- **The aim shows what will happen.** Dots in your circle's color run down to a faint copy of it where it will first touch, and a ring marks what it would join.
- **Every level has its jar:** ten in all, and a week shows every other one before any comes back. Straight, round at the bottom, a sloping floor, a hill, a peg, a peg with two bumps, a narrow waist, a ramp, a floor that rocks, and a wheel that turns. The jar changes shape under the pile, which rolls along (`games/drop-merge/jar.js`).
- **Three rare circles,** about one drop in twelve: one with every color joins with whatever it touches first, one with arrows sinks to the bottom and pops small ones on its way, and a spiky one pops the small ones around it. "Small" is the three sizes you are given. The aim rings exactly the ones that would pop.
- **The biggest one helps its neighbors.** Everything it touches grows one size, which often makes new pairs, and then it leaves the jar.
- **A full jar is not a loss:** everything floats out and a new jar starts.

## Decisions and why

- **After a drop, nothing jumps** (2026-12-31). Yevster: "it feels glitchy when you drop a ball and the preview for the next one comes up". The next circle popped up on top of the falling one, and the outline snapped from the falling circle to the pile and back. Now the next one slides over from the queue, the aim fades back in once the dropped one is out of the way, and the outline ignores a circle until it has touched something and glides when the pile moves.
- **You can see what a special one can't do** (2027-01-01). Yevster, after a star left a big orange circle alone: "Is that expected? Sometimes I don't understand what the special ones do". It is: a star or an arrow pops only the three smallest sizes, so nothing you built up is lost. But only the help said so, in a picture. Now the others fade while you hold one and until it is gone, and the line under the jar always says what the one in hand does, by color. It used to stop after three times.
- **Only ringed ones pop, and the rules are pictures** (2026-12-31). Yevster: "The stars that pop the balls seem a bit off. Sometimes it pops a ball I wasn't expecting. The about page is also very wordy. I'd rather it be more visual". The rings were worked out anew when the star landed, and the pile had often moved by then: in simulation about a third of stars popped one without a ring. Now the ones ringed when you let go are the ones that go, for the star and the arrow. They keep their rings while it falls, and a beam runs to each. An arrow stops where the aim says, also on a ramp or a bump. How to play is four pictures drawn with the game's own code (`help.js`), in the style all games share (`shared/how.js`).
- **More jars, two that move, and no counter** (2026-12-31). Yevster, asked if the "◯ 16" at the top was useful: "No that's not useful. I'd also want more shapes or things going on with the container to make the game more interesting". The counter is gone from the screen; the number is still saved, for medals. Which jars and what moves are Claude's choices. The rocking floor and the wheel move once after each circle lands and never in between, so the aim is right, nothing hurries you, and an idle game stands still. Every gap is wider than the big circles: in simulation, pegs with narrow gaps beside them held a big one above an empty jar.
- **Everything rolls downhill** (2026-12-31). Yevster, of a circle resting halfway down the sloping jar: "Why is the left ball not falling? I thought this was somewhat a gravity game". A brake for slow circles, from when every floor was flat, held it there. The brake is gone, and piles still come to rest.
- **The aim line moves** (2026-12-30). Yevster: "there is a line that previews where the ball will drop. But it being static feels somewhat boring. What can we do to make this game more fun and interesting". It stops four seconds after you last did something, so an open game still draws nothing.
- **Different jars and circles with effects** (2026-12-30). From three ideas Yevster picked: "Yeah I like the different jars idea. Maybe balls that not only drop but have some effects". Which jars, which effects and how often are Claude's choices. In simulation the first heavy circle, which shook the pile, made jars fill about four times as fast by burying small ones, so it digs instead; and a peg in the middle jammed the jar, so it hangs near the top. Rare circles never pop a big one, so nothing you built up is lost.
- **Circles already in the jar count for a new level** (2026-12-29). Yevster, with two orange circles in the jar and a goal at 1 of 2: "i made two here but some before but it doesn't update". A level always leaves at least one to make, and then says "one more", so none finishes by itself.
- **The biggest circle counts the moment it is made** (2026-12-29), not when it leaves the jar, so its medal comes at once.
- **The goal is a picture and a number** beside the bar (2026-12-29): the circle to make and how many are left. It came with the same change in [Block Fall](../block-fall/README.md), where the words were too many. VR has only the words, right over the board.
- **What is borrowed and what is new.** Dropping and merging round things in a jar is a known genre (Suika Game). The neighbors growing is ours: finishing the biggest piece helps everything around it instead of only scoring.
- **Fair pieces.** Each piece is an even pick of the three smallest and never looks at the jar. In a simulation, dropping at random filled a jar after about 120 drops and 4 of the biggest pieces; aiming at a match lasted about twice as long and made more.
- **No sound, on purpose.** Sound from a page can interrupt an audiobook on some phones, and this game is meant to sit beside one.
- **It draws nothing while nothing moves,** to go easy on the battery.
- **Leaving is safe.** The board, and what you have made so far, are saved on the device.
- **A night sky.** Offered "a night sky look for the puzzle games, where each level you finish lights a star", Yevster said on 2026-12-29: "do all 3". The pieces keep their plain, sharp look, and no star sits behind the board or the words. In light mode it is a pale dawn.

## In the arcade

- **Season goals:** join 150 pairs, make a chain of 5, or make the biggest piece twice. The home page shows how many of the biggest you have made.
- **A full jar only empties the jar.** Biggest pieces made still count for medals, also after Restart.
- **In VR** the board hangs within reach in a quiet dark place, on the same save. Your hand aims the piece over the rim; letting go of the trigger or pinch drops it. It works right at the board or by pointing from your lap, with controllers or bare hands. Open it from its cabinet in the town, or with Play in VR on its page in a headset's browser. Tested only in Meta's emulator so far.
- The three share their page, colors and effects (`shared/puzzle/`). The rules and the play itself know nothing about the page, so the tests play whole games and VR can run the same ones.

## Weekly levels

A bar over the board shows how far along the level is, as in Line Up. While there is nothing to count yet, it shows how big your biggest circle on the way is. Yevster asked for it on 2026-12-29.

Yevster, 2026-12-28: "i like the cascade aspect, having a weekly reset working on the levels", and "have some reason to have played before in a way a player would notice and appreciate".

- **What they are:** seven things to make each Monday, from four green circles up to the biggest one. The jar is never interrupted: a level finishes while you play, and the next one starts.
- **Stars:** every finished level is one star. Seven make a constellation at the top, and after the seventh a new one begins. A finished level's star rises from the board to its place there, and stays in the sky behind the game for good. Tap them for "Your stars", all of them with one line of words. In VR they hang on a board at your left. Yevster, 2026-12-31, on the "+11" and "7 of 7" it had before: "I don't really understand what it means", and "The copy also seems cluttered and not useful". So no number stands for stars you can't see.
- **Part of the seasons, not a second system.** Weeks are the four weeks of a [season](../../planning/seasons.md) and carry its name. A finished level reports to the season like anything else, and there are no extra medals.
- **Nothing runs out.** A missed week is only an empty place. A level begun on Sunday still counts for that week.
- **Easy to change the look.** Only counts are saved. A star's place is worked out from its week and number (`shared/puzzle/sky.js`).

The sizes come from a simulation, not from play. All of this but the weekly reset is Claude's proposal.

## Left out for now

More [ideas](ideas.md).

## A small surprise

Nobody is told about it (p1-99): a chain of four makes the whole jar hop. Yev named this game's bounce as the kind of thing they like. The hop is only drawn, so the pile never moves for real. It is listed on Your stats once found.
