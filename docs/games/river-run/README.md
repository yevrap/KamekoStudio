---
title: "River Run"
type: game
slug: river-run
tier: invest
status: arcade
play_url: https://yevrap.github.io/KamekoStudio/games/river-run/
code: games/river-run/
tags: [game, action, vr]
---

# River Run

Take a boat down a river to the sea. Dodge what floats, or shoot it, and pick a side where the river forks. Endless mode is the old river that never stops and speeds up every 25 points. Watch Mode steers either one by itself: Just watch on the start card, or Watch the river beside the songs on the ☰ menu's Music tab.

There are two builds. This page is about the arcade one, where all new work goes since 2026-12-27 ([arcade upgrade](../../planning/arcade-upgrade.md)). The [Shadow Studio fork](../../studio/steering/backlog.md) is frozen: it has no trips and no VR. Ideas: [idea inbox](ideas.md).

## A trip to the sea

Yev, 2026-12-27: "i feel like i need a better game loop. not just playing an endless scene." Yev picked River Run to go first.

**One run** is three stretches of river, about two minutes. It always starts in the Woods. After each of the first two stretches an island splits the river, and signs say what is down each side: the next stretch, and a shield, a spread shot or more shots to carry. Going past the island on that side takes both.

| Stretch | What is different |
|---|---|
| Woods | Rocks and logs |
| Canyon (first fork) | Logs drift from bank to bank |
| Ice (first fork) | The boat slides after the helm and overshoots; wide floes |
| Rapids (second fork) | The fastest; rows of rocks with one gap |
| Marsh (second fork) | Snappers turn toward the boat until they are close |

**It ends** when the boat is hit without a shield, or reaches the sea.

**Why play again:** reaching the sea opens the next river, 8% faster each time up to 1.6 times. There are four routes down, and the end card counts the ones sailed. Which stretch and which reward are on which side changes every trip.

**Why it is this way**

- **The choice is made by steering**, so it needs no new control and works the same on every input.
- **No obstacles arrive while a fork is on its way**, so there is time to read it. The island pushes the boat aside and never sinks it.
- **A shield lasts until it is hit; the spread shot lasts one stretch.** Yev asked for both on 2026-07-22, along with stretches that play differently.
- **Endless keeps the best score.** A trip's score isn't comparable, because the rapids hand out far more points. Trips count rivers and routes instead.
- **Watch Mode opens no rivers and counts no routes.**
- **The rules are in `trip.js`**, with no page code, so they are unit-tested. How often a simulated pilot reaches the sea is under [Limited shots](#limited-shots).

**Not done:** this is the short version, to try. The idea was five stretches, about five minutes. Art and sounds are AI-made stand-ins. Nobody has judged the difficulty by hand yet.

## Limited shots

Yev, 2026-12-29: "in river run i think it would be interesting to have limited amo and have to avoid sometimes. maybe amo can be picked up, upgraded". It works the same on a trip, in Endless and in Watch Mode.

- **The boat starts with 5 shots.** The marks on the Fire button show them, and the next one fills up as it comes back. In VR the marks sit beside the score.
- **One comes back every 7 seconds**, so an empty boat is never stuck.
- **Crates ride down the river** every 7 to 12 seconds, and riding over one gives 3 shots. More than half float right beside something that sinks the boat. There is always room to take one unhurt.
- **More to carry:** a fork can offer room for 4 more shots, already loaded. Endless has no forks, so every fourth crate there is gold and makes room for 2 more. The most is 13.
- **Out of shots,** Fire turns gray, clicks and shakes, and the game says once to dodge or ride over a crate. The aim cross in VR goes until there is a shot.

**Why it is this way** (Claude's choices, waiting on Yev's verdict)

- **A spread costs one shot**, or it would be a punishment.
- **Crates have a teal ring and no plum line**, because the plum line means danger. Shots pass through them, so a wild shot never wastes one.
- **Auto-fire and Watch Mode spend with care:** one shot for each thing in the way, once it is close. Watch Mode also steers for crates on clear water.
- **The numbers come from simulated runs.** With 6 shots, one back every 4 seconds, a pilot that shoots everything was almost never out. Now it is out about a sixth of the time and reaches the sea on River 1 in 27 of 40 trips, against 33 of 40 before. Endless is harder: the old pilot scored past 1,000 nearly every time, and could go on without end. The season's goals (the sea, 60 in Endless) stay well within reach.
- **The rules are in `ammo.js`**, with no page code. The crate is an AI-made stand-in.

**Not done:** a stronger shot that goes through what it hits. Nobody has judged the numbers by hand yet.

## Bubbles and visitors

Yev, 2026-12-28: "i think it would be interesting to track the number of river bubbles riden over. they don't do much now but could be an achievement or something that's tracked and rewarded subtly. like easter eggs."

- **Riding over the ripples** brings small bubbles up beside the boat. Every hundredth plays a soft note, each a little higher, and the sixth brings a visitor instead.
- **Visitors:** leaping fish, big bubbles, a family of ducks in the wake, and a tail that waves. New kinds join after 2,500, 6,000 and 12,000 bubbles in all, so earlier runs matter.
- **Rewarded quietly.** The end card gives the run's bubbles, Your stats the total and who you have met. The game never explains any of it.

**Why it is this way** (Claude's choices, waiting on Yev's verdict)

- **No medal and no tickets.** Bubbles mostly measure how long you play, and [tickets](../../planning/prizes.md) never come from time.
- **Visitors keep beside and behind the boat,** have no plum line and can't be hit. They wait until a fork is past. Watch Mode shows them but counts nothing.
- **The rules are in `bubbles.js`.** The shapes are AI-made stand-ins.

## In VR

**Play in VR** appears on the start screen when the browser can open VR: a full-width button in a headset's browser, one quiet line under the other buttons on phones and computers (Yev, 2026-12-27: "i expect most people to play on their phones"). The river becomes a model about 3 m wide in front of you, and you stay still while the boat and water move.

| Action | Controllers | Hands |
|---|---|---|
| Move the boat | Thumbstick, or hold the grip and move your hand | Point where it should go; it follows the hand that pressed Start |
| Shoot | Trigger, or A / X | Pinch, with either hand |
| Press a button | Point, pull the trigger | Touch it, or point and pinch |

One controller or one hand does everything, left or right. With two, the second can aim and shoot while the first steers. A red cross marks what you'd hit, with dots from the boat to it, and the first one is explained in words. With nothing in line, the shot goes for the obstacle ahead of the boat. It was a yellow ring until 2026-12-27, when Yev said: "i don't understand the objects being circled or selectable".

## On the page

| Action | Mouse, or a headset pointer | Keyboard | Touch | Gamepad |
|---|---|---|---|---|
| Move the boat | It follows the pointer | ← → or A D | Drag, or Left and Right | Left stick or d-pad |
| Shoot | Press | Space | Fire, a second finger, or a quick tap | A or right trigger |

**Why it is this way**

- **Moving and shooting never share an action.** Yevster, 2026-12-27: "needing to move the block as well as shoot, there are two actions", and "both two hand and one hand experiences should be good". The first VR version steered with a held pinch and shot with a quick one, so one hand could not do both. Now pointing moves and a pinch only shoots.
- **The hand that presses Start steers.** It needs no setting for left or right. If that hand is out of sight for a moment, the other one takes the boat.
- **Dragging only steers** (2026-12-27). It used to shoot by itself, because one thumb can't drag and tap; Yev noticed ("i also see that it auto fires when i drag"). One-thumb play is now a choice, Auto-fire. Fire sits at the right end of the bar, so one thumb drags while the other shoots.
- **Good defaults, and the choices in one place** (Yev, 2026-12-27: "i was expecting to have options and settings but a nice default as well"). Settings opens from the start card or ☰: Sound, Auto-fire, Fire button left or right, Reverse steering, Aim cross in VR. The VR menu has a Settings page of its own, with sound, auto-fire and the aim cross.
- **The actions are Meta's** where Meta has one: the trigger is a pinch, and direct touch is a fingertip ([adapting from controllers](https://developers.meta.com/vr/design/hands-adapting-from-controllers/)). Music Town uses the same set.
- **From the 3D town it starts in VR.** The town lends its headset through `window.kamekoVR`, and Leave VR in the menu becomes Back to town (p3-38).
- **The palm pinch and the Meta button are the headset's.** A left palm pinch leaves VR ([WebXR hands](https://developers.meta.com/horizon/documentation/web/webxr-hands/)). Opening the headset's menu pauses the run.
- **You don't ride the boat.** Being slid sideways by something you don't feel is what makes people queasy. A river you look down on avoids it, and keeps the boat in view.
- **Shots lead the target.** Pointing far to the side would miss a moving rock otherwise.
- **Leaving VR ends the run** and saves the score, so nobody lands back on the page mid-river.

**Not done:** reach, text size and how closely the boat follows a hand were set in Meta's emulator and want a real play.

## Crashes, scores and speed

- **A crash takes half a second.** The boat tips over with a red flash, a shake and a sound, then the score appears. It also keeps a last frantic tap from landing on Restart. In VR the boat sinks but the view never shakes, and a device set to reduced motion gets no shake or flash.
- **Watch Mode stays here, and only here** (p1-89). Yev, 2026-12-28: "some are okay as visualizers for the music like river run". Every other game lost its.
- **Watch Mode doesn't set the best score**, even if you take over partway. The best score is Endless's.
- **The river moves by real time.** The page used to count frames, so a 120 Hz screen ran it twice as fast. A slow screen takes several small steps per frame, so a shot can't jump over a rock.

## The river on the page

- **It fills the window** (p1-73). It used to sit in a bordered box 500 px wide, with nothing beyond the water.
- **Steering didn't change.** A finger or the mouse covers the same distance as before, up to 500 px from bank to bank (`steerWidth()`), so a wide screen needs no sweep.
- **A tall phone looks further up and down** instead of showing less of the river from side to side (`fitView()`).
- **Trees slide past the banks**, so the speed shows. VR keeps its own still banks, because moving scenery all around can make people queasy.
- **The start card** says how to steer and shoot, for a finger or for a mouse and keys. The game starts silent, so the card has a sound switch too.

## The look

Everything is drawn in code by `games/river-run/art.js`, to the [art direction](../../planning/art-direction.md): an orange boat with someone in a straw hat, rocks, logs, ice floes and snappers, and five kinds of bank with their own far hills and sky. It is all AI-made and stays listed in [readiness](../../planning/readiness.md) until Yev's own pieces replace it (p2-58).

- **A drawing never decides a hit.** Every shape carries a fixed box the size of the plain shape it replaced (`userData.hit`, read by `hitBox()`), so the hat, the flag or a bigger model later changes nothing in the game. An e2e test holds the boxes to the old shapes.
- **Only things that matter have a plum line around them:** the boat and what can sink it. Banks and hills have none.
- **The headset has the same boat and obstacles**, with a plain sky in the color of the stretch.

## Which way is left

The camera looks along +z, so +x is on the **left** of the screen. Until 2026-12-27 every control had this backwards, and Invert Drag was the way around it. The default is now right, and the switch starts off again under a new key.
