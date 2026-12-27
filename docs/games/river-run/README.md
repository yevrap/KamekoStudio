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

Steer a boat up a river, dodge rocks and logs, and shoot the ones in the way. The river speeds up every 25 points. Watch Mode plays it for you.

There are two builds. This page is about the arcade one, which takes bug fixes and VR work. Everything else goes to the [Shadow Studio fork](../../studio/steering/backlog.md), which the 3D page's portal opens. Ideas: [idea inbox](ideas.md).

## In VR

**Play in VR** appears on the start screen when the browser has a headset. The river becomes a model about 3 m wide in front of you, and you stay still while the boat and water move.

| Action | Controllers | Hands |
|---|---|---|
| Press a button | Point, pull the trigger | Touch it, or point and pinch |
| Shoot what you point at | Trigger | Pinch |
| Steer | Thumbstick, or hold the grip and move your hand | Keep pinching and move your hand, or swipe your thumb along your index finger |
| Pause | Point at Pause, pull the trigger | Touch Pause, or point and pinch |

Either hand does everything. One hand steers at a time, so the other can shoot. The yellow ring shows what you'd hit; with nothing in line, the shot goes for the obstacle ahead of the boat.

**Why it is this way**

- **The actions are Meta's.** Its guides give the trigger as the pinch, the grip as a held pinch, and direct touch as a fingertip ([adapting from controllers](https://developers.meta.com/vr/design/hands-adapting-from-controllers/)). Music Town uses the same set.
- **Face buttons do nothing.** Meta gives them no hand equivalent, so using them would make the two ways of playing differ.
- **The palm pinch and the Meta button are the headset's.** A left palm pinch leaves VR ([WebXR hands](https://developers.meta.com/horizon/documentation/web/webxr-hands/)). Opening the headset's menu pauses the run.
- **You don't ride the boat.** Being slid sideways by something you don't feel is what makes people queasy. A river you look down on avoids it, and keeps the boat in view.
- **Shots lead the target.** Pointing far to the side would miss a moving rock otherwise.
- **Leaving VR ends the run** and saves the score, so nobody lands back on the page mid-river.

**Not done:** the thumb swipe follows Meta's emulator and has not been tried on a real headset. Hand size, reach, text size and how fast the boat follows a hand are also set from the emulator and want a real play.

## Which way is left

The camera looks along +z, so +x is on the **left** of the screen. Until 2026-12-27 every control had this backwards, and Invert Drag was the way around it. The default is now right, and the switch starts off again under a new key.
