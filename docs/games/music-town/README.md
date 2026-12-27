---
title: "Music Town"
type: game
slug: music-town
tier: lab
status: draft
play_url: https://yevrap.github.io/KamekoStudio/drafts/music-town/
code: drafts/music-town/
tags: [game, 3d, vr, music]
---

# Music Town

**Links:** [Studio Dashboard](../../README.md) · [Lineup](../README.md) · [Roadmap](../../roadmap.md) · [Playtest log](../../playtest-log.md)

A small 3D town to walk around, where every place plays one of Yev's own recordings. Durak and 1000 will be playable at tables in it. It runs in a browser and in VR on a Quest 3, from the same link. "Music Town" is a placeholder name.

## Where it is: step 1, the gray town

A plain gray test build, live in the Lab since 2026-12-27. It has three places (porch, square, courtyard) and one song, Lava Music, which plays from a chair on the porch. It has no cards, art, saves or second song yet.

It is there to answer two questions:

1. Does moving around to the music feel good, on a phone and in a headset?
2. Is the web fast enough? The goals are a steady 72 frames a second on a Quest 3 and never below 30 on a phone. The browser shows its rate in the top left corner, and the start screen reports the rate of the last VR visit.

If the headset can't hold 72 after tuning, the fallback is an installed app, most likely made in Godot.

## How it plays

- **Browser:** drag anywhere to walk, or use the arrow keys or WASD. The camera follows from above at a fixed angle, and houses in the way turn see-through.
- **Finding it:** first on the arcade's home page, on every device. In a browser that can open VR, that section is called "Play in VR" and leads to a page with one large Enter VR button.
- **VR with controllers:** push a thumbstick forward to aim and let go to hop, with a short blink. Left or right turns 45°, and back steps back. The trigger aims a hop too.
- **VR with bare hands:** pinch to aim, let go to hop. A thumb swipe along the index finger turns.
- **VR help:** a board explains this on arrival, worded for controllers or hands, and goes away after three hops. A row of buttons below your view has Turn, Help, Music and Leave VR; point at one, or touch it.
- You can only land on the lighter ground.
- **Sound:** the song is at full volume on the porch, faint in the square and silent in the courtyard. It is heard from where it is played, and opens into its full stereo mix up close. It holds its place while you are out of earshot, and rests 15 seconds before it repeats.

## Decisions and why

- **Gray on purpose.** Yev makes all the art. Boxes stand in until a handmade piece replaces them; nothing here is generated or bought.
- **Same town, two modes.** `town.js` holds the plan and rules with no drawing in it, so both modes and the tests share it. Only the camera and controls differ.
- **One set of VR controls for the arcade.** `shared/vr/actions.js` follows Meta's input maps for controllers and hands. River Run agreed to the same set.
- **Three.js r185, next to the arcade's r128.** VR needs a current release. r185 is the newest one that ships minified files.
- **No ☰ menu yet.** The arcade's music player would play the same song over the town's. The town has its own sound button instead.
- **One shadow, drawn once.** Nothing that casts a shadow moves, which keeps headset frames cheap.

## Next

1. **First playable:** 12 pieces of Yev's art replace the boxes, and Durak opens over the town.
2. **VR table:** Durak at a real table in the headset.
3. **First release:** six places, six pieces of music, five people, and a tape deck of songs you have kept.
