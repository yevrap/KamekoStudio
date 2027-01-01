---
title: "Lamplighter"
type: game
slug: lamplighter
tier: invest
status: arcade
play_url: https://yevrap.github.io/KamekoStudio/games/lamplighter/
code: games/lamplighter/
tags: [game, pinball, physics, threejs]
---

# Lamplighter

**Links:** [Studio Dashboard](../../README.md) · [Lineup](../README.md) · [Roadmap](../../roadmap.md) · [Playtest log](../../playtest-log.md) · [Ideas](ideas.md)

> **Status: arcade game since 2027-01-01.** Yev on the prototype, the same day: "I really like it. The sound should be off by default. Let's keep going with this". In VR since the same day, tried only in a simulated headset.
> **Play it:** https://yevrap.github.io/KamekoStudio/games/lamplighter/

Yev, 2027-01-01: "I have a new game idea. Pin ball with the two buttons as triggers and cool effects and levels. Take some time to investigate how to make this game fun and fit into the arcade with all of its platforms I can be played on".

## What it is

Pinball in a small place at night. The ball is a lantern. A flipper sets it burning for about two seconds, and while it burns it lights what it touches: street lamps, houses, flowers. Light everything and morning comes. That is the level.

- **Two buttons.** Left flipper, right flipper. The first press drops the lantern from the moon, which drifts from side to side, so there is no plunger to learn.
- **One hand works everywhere.** Yev, 2027-01-01: "I'd also want it to have a one hand mode too. I'm thinking of one hand in vr, phone, and computer with a mouse or trackpad". With one hand, a press anywhere moves the flipper the lantern is coming to, so you keep the timing and holding, and lose only the choice of side. A phone has a switch for it on the start card. A mouse or trackpad always plays this way.
- **Three lanterns a level.** What you lit stays lit when you lose one. The first lantern lost within seven seconds comes back, and a spring on each side saves one.
- **Six places,** each with one thing of its own, all open from the start: the Lane is plain, the Bell lights the nearest dark thing when a burning lantern rings it, the Wells carry the lantern from one to the other, the Windmill has a turning sail, the Pond puts the lantern out, and the Fair has a tent with two more lanterns inside.
- **What you keep:** for each place, the most lanterns you had left. Three round marks show it, and you can check them by eye.
- **Sound is off until you turn it on,** with the button at the top or in the ☰ menu. Every new light is the next note up.

## What is new and what is borrowed

Borrowed: flippers, bumpers, the slanted table, several balls at once. New: the ball is the light you see by, it only counts while it burns, and only your own shot sets it burning.

## What the research said

| Finding | What the game does |
|---|---|
| People want to feel able right away, and to know what to do without reading. Losing a ball is "a very punishing feeling" ([Casual pinball, Game Developer](https://gamedeveloper.com/design/casual-pinball)) | One goal per level, seen in the picture. Lights stay lit, and early losses are forgiven |
| Show at least three quarters of the table, and don't swing the camera about ([The unique design challenge of pinball simulations](https://gamedeveloper.com/design/designer-s-notebook-the-unique-design-challenge-of-pinball-simulations)) | The whole table always shows, on every screen |
| The ball has to act like a real one; sounds should be mechanical, and special sounds rare (same article) | Fixed small steps of 1/480 second; knocks and thuds; only a new light plays a note |
| On a phone, PinOut's climb and smooth feel are praised, its checkpoints are "brutal" and its lack of vibration is missed ([PinOut review](https://www.gamezebo.com/the-best/pinout-review-play-this-silver-ball/)) | No clock. Short levels, each open from the start. Vibration where the phone allows it; Safari on the iPhone has no vibration for web pages ([MDN](https://developer.mozilla.org/docs/Web/API/Vibration_API)) |
| In VR, hands on the sides of a real-size table are what people love, and weak vibration is what they miss ([Pinball FX VR review](https://www.uploadvr.com/pinball-fx-vr-review/)) | The table is a little wider than a real one, each strike buzzes the hand that made it, and every bump is a lighter buzz in both |

## Measured, not played by a person

A simulated player ran each place 30 times at each skill level. It sees the ball late and misses some flips.

- **The first version was won by doing nothing**, in about 30 seconds, because the bumpers did the work. That is why only a burning lantern lights things. Doing nothing now lights nothing.
- A lantern lasts about 20 to 30 seconds and a place 30 to 60.
- The steady player wins 63 to 97% of the time, the clumsy one 30 to 67%, depending on the place. The Pond is the hardest.
- On the first three places, one hand won about as often as two.
- The simulated player never aims or holds the ball, so a person may find it easier than that.

Shots bend slightly towards something still dark, more so the longer nothing was lit, because hunting the last light is the dull part of pinball.

### Fairer flippers, the same day

Yev, after playing in the arcade: "I miss a lot of the balls and it falls through the middle a lot - which could be okay but it doesn't feel fun or fair". The first tests used a player that was too good to notice. One whose timing is off by about a seventh of a second, and who misses one ball in four, won only 7 to 50% of the time, and most of its losses went down the middle. What changed:

- **The gap between the flippers** is hardly wider than the lantern. It was half again as wide.
- **A late press still counts.** A lantern that has just slipped under a flipper is scooped back up. That is also how you save one in the middle, with either flipper.
- **An early press still counts** for about an eighth of a second after the flipper is up. Holding a flipper up strikes nothing.
- **Everything moves a little slower:** less slope, softer bumpers, a lower top speed.

A lantern coming down used to leave about 0.2 seconds in which a press worked. Now it is about 0.3. That same clumsy player loses a third as many lanterns and wins 64 to 100% of the time. The win rates listed above are from before this change. To tune it again: `SCOOP`, `LIVE`, `FLIP` and `GRAVITY` in `table.js`.

## Every platform

| Where | Two hands | One hand | State |
|---|---|---|---|
| Phone | Press the left or right half of the screen | Choose *One thumb*, then press anywhere | Built, tested in a simulated phone |
| Laptop | Arrow keys, or A and D, or Z and / | Click anywhere, or the space bar | Built |
| Game controller | The two triggers or the bumpers | The A button | Built, not tried with a real one |
| Quest browser window | Not possible: the browser passes on one controller at a time | Point at the page and press the trigger | Should work, not tried |
| Immersive VR | Left and right trigger, or a pinch of each hand, at a real-size table in front of you, with a buzz in the hand that hit | One controller or one hand alone plays both flippers, or choose *One hand* in the menu | Built, tested in a simulated headset |

Two triggers need immersive VR. On the town's big screen a flat game gets one pointer at a time, so the game borrows the headset, as River Run does ("Staying in VR" in [Arcade Town](../music-town/README.md)). From the game's own page, *Play in VR* does the same.

In VR the same table stands in a ring of dark trees, 65 cm wide and 1.2 m long. It slopes more than a real one, so you look ahead and not down at your feet. When everything is lit, morning comes up all around you. You never move and nothing shakes. The menu opens with B, Y or the Menu button over the table, and closing it goes on with the game. *Put it in front of me* in Settings moves the table to where you look, at the height of your eyes, so sitting and standing both work.

## How it is built

`table.js` is the rules and physics, `places.js` the six places, `scene.js` the picture in three.js, `main.js` the page and `vr.js` the headset. `table.js` knows nothing about the screen, and `scene.js` nothing about the page, so the page and VR use both. `tests/lamplighter.test.mjs` plays whole games with a simulated player. A new place is one entry in `places.js`.

It is always night here, in the light theme too, because the dark is the game.

## Next

1. **Yev's verdict on the fairer flippers:** is it still a game, or too easy now?
2. **Yev's verdict on a Quest 3:** is the table at a good height and distance, and do the flippers answer fast enough?
3. **More places.**

Three.js costs the phone more battery than a flat canvas. If a phone runs hot or drops frames, that is the first thing to look at.

Cut on purpose: scores, missions, shops, tilting the table, a scrolling table. See [Ideas](ideas.md).
