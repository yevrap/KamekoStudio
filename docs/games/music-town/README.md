---
title: "Arcade Town"
type: game
slug: music-town
tier: lab
status: draft
play_url: https://yevrap.github.io/KamekoStudio/3d.html
code: 3d.html
tags: [game, 3d, vr, music]
---

# Arcade Town

**Links:** [Studio Dashboard](../../README.md) · [Lineup](../README.md) · [Roadmap](../../roadmap.md) · [Playtest log](../../playtest-log.md)

The arcade's 3D page: a small town to walk around, with a door to every game. It runs in a browser and in VR on a Quest 3, from the same link. The design docs call it "Music Town"; both names are placeholders.

## Where it is: a gray town with doors

The gray test town went live on 2026-12-27. The same day Yev asked for it and the old 3D mode, a neon room of portals, to be merged into "like an arcade town". It has three places (porch, square, courtyard), ten games and the Lab. It has no art or music of its own yet.

Yev may one day publish the town on its own, and expects the work to be slow. For now it grows inside the arcade.

It is there to answer two questions:

1. Does moving around feel good, on a phone and in a headset?
2. Is the web fast enough? The goals are a steady 72 frames a second on a Quest 3 and never below 30 on a phone. The browser shows its rate in the top left corner, and the start screen reports the rate of the last VR visit.

If the headset can't hold 72 after tuning, the fallback is an installed app, most likely made in Godot.

## How it plays

- **Opening a game:** each game has a colored sign over its door. Stand there and a Play button appears, with your best score; the E and Enter keys work too. Tapping a sign opens its game from anywhere. Durak and 1000 are at the two card tables in the courtyard.
- **Card games stay in the town:** Durak and 1000 open in a layer over it, and a song you started plays on. ← Town or the phone's back gesture closes the layer. The cards themselves are the arcade's own games, unchanged.
- **Coming back:** a game opened from the town has 🏘️ Town in its ☰ menu, which puts you back at the same door. Going to the arcade's home page ends that.
- **Browser:** drag anywhere to walk, or use the arrow keys or WASD. The camera follows from above at a fixed angle, and houses in the way turn see-through.
- **Finding it:** first on the arcade's home page, on every device, and behind the 3D button at the top. In a browser that can open VR, that section is called "Play in VR" and leads to a page with one large Enter VR button.
- **VR with controllers:** push a thumbstick forward to aim and let go to hop, with a short blink. Left or right turns 45°, and back steps back. The trigger aims a hop too.
- **VR with bare hands:** pinch to aim, let go to hop. A thumb swipe along the index finger turns.
- **Games in VR:** point at a sign and pull the trigger or pinch to hop to its door. A Play button then floats above the row; point at it or touch it. This leaves VR and opens the game on the headset's flat screen, because a web page can't carry VR over to the next one. River Run then has its own VR button. Durak is the exception: see the next line.
- **Durak in VR:** at the left card table, Play Durak sits you down across from one computer player. Your cards stand in front of you. Pinch or grab one, close by or by pointing, and let go of it over the table; a quick press plays it too. Cards you can't play are dimmed. Let go on top of an attack to beat that one, or beside it to transfer when transfers are on. Take, Pass and Stand up are buttons on the table. Standing up, or leaving VR, keeps the game for when you sit down again; reloading the page does not.
- **VR help:** a board explains this on arrival, worded for controllers or hands, and goes away after three hops. A row of buttons below your view has Turn, Help, Music and Leave VR; point at one, or touch it.
- You can only land on the lighter ground.
- **Music:** the town is silent until you start a song in the ☰ menu's player, or with the Music button in VR. It then plays as on any other page. While a card game covers the menu, a 🔊 button at the top pauses it.

## Decisions and why

- **One Durak.** The VR table (`shared/3d/durak-game.js`, `durak-table.js`) uses the arcade game's rules, computer player, card drawings, words, settings and win record, all from `games/durak/`. Only the table around them is new.
- **Table cards are larger than life and propped up a little.** Flat, real-size cards can't be read from a chair in a headset.
- **Gray on purpose.** Yev makes all the art. Only the game signs have color, taken from the home page, so that you can find them. Boxes stand in until a handmade piece replaces them; nothing here is generated or bought.
- **Same town, two modes.** `town.js` holds the plan and rules with no drawing in it, so both modes and the tests share it. Only the camera and controls differ.
- **One set of VR controls for the arcade.** `shared/vr/actions.js` follows Meta's input maps for controllers and hands. River Run agreed to the same set.
- **Three.js r185, next to the arcade's r128.** VR needs a current release. r185 is the newest one that ships minified files.
- **No music by itself.** Yev, 2026-12-27: "i'm not sure what to do with the music yet. i'm happy to have it be only in the player and not auto play in the 3d mode". Until then Lava Music started with the town and came from the porch, louder as you got closer; that code (`shared/3d/music.js`) is in the git history before v88. Don't bring it back without asking.
- **It replaced the portal room.** Its portals are the doors now. Its trophy shelf is not carried over; best scores show on the Play button. Its River Run portal opened Shadow Studio's copy; the town opens the arcade's own, which has VR.
- **Walking pace is 4.5 m a second in a browser**, up from 3, so the card tables are under 20 seconds from the start.
- **One shadow, drawn once.** Nothing that casts a shadow moves, which keeps headset frames cheap.

## Next

1. **First playable:** 12 pieces of Yev's art replace the boxes, and Durak opens over the town.
2. **More at the VR table:** card sounds, more than one opponent, and 1000.
3. **First release:** six places and five people. What part the music plays is open until Yev decides.
