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

**Links:** [Studio Dashboard](../../README.md) · [Lineup](../README.md) · [Roadmap](../../roadmap.md) · [Playtest log](../../playtest-log.md) · [Art direction](../../planning/art-direction.md)

The arcade's 3D page: a small town to walk around, with an arcade you walk into that has every game. It runs in a browser and in VR on a Quest 3, from the same link. The design docs call it "Music Town"; both names are placeholders.

## Where it is

It began on 2026-12-27 as a gray test town, and the old 3D mode, a neon room of portals, was merged into it the same day. Then Yev asked for the shape it has now: "for the town i was thinking of having a building with the whole arcade that you can walk in and see the various games. i want the walking around and selection to be smooth and intuitive on on all the platforms and screen sizes".

You start on the square, facing the arcade. Inside are nine cabinets, eight games and the Lab, and two card tables for Durak and 1000. The rest of the town, a porch and a garden with a pond, is only for walking.

Yev may one day publish the town on its own, and expects the work to be slow. For now it grows inside the arcade.

It is there to answer two questions:

1. Does moving around feel good, on a phone and in a headset?
2. Is the web fast enough? The goals are a steady 72 frames a second on a Quest 3 and never below 30 on a phone. The browser shows its rate in the bottom right corner, and the start screen reports the rate of the last VR visit.

If the headset can't hold 72 after tuning, the fallback is an installed app, most likely made in Godot.

## How it plays

- **Choosing a game:** walk up to a cabinet or a table. Its screen lights up, its sign grows and one orange Play button appears, with your best score. Press it, tap the cabinet again, or press E, Enter or Space.
- **Walking:** drag anywhere, or tap a spot and you walk there, round whatever is in the way. Tap a game to walk up to it, or the arcade from outside to go in. Arrow keys, WASD and a game controller work too; the controller's lower button plays. A short hint says so until you first move.
- **Two shops on the square.** The Wardrobe, on the left with a coat over its roof, changes how you look; the Workshop, on the right with a paint roller, changes the town. Walk up and press the button, tap one from afar to walk there, or pick it on the map. The other houses have no door and a hedge in front: they are there to look at.
- **In the Wardrobe** you stand before a mirror and choose: body, height, head and skin; eleven hairstyles; eyes, cheeks and glasses; five kinds of clothes; and something for your head, neck and back. Every part has its own color, from swatches or the device's color picker. You see each change at once, and dragging turns you round. "Surprise me" mixes everything. It is saved on the device. In VR it works the same: you stand before your character, with the choices on a board.
- **The Workshop** changes the place. Seven themes: Sunny, Blossom, Seaside, Autumn, Snow, Candy and Neon. Then every part by itself: time of day and what drifts through the air; roofs and walls; four kinds of trees, leaves, grass, what grows by the paths, paving and water; the arcade's front; and its walls and carpet inside. The camera shows the part you are changing. "Surprise me" takes each part from a different theme. In VR the choices are on a board that stays beside you, so you can walk about and see the town change.
- **Map:** a mini map at the top right keeps you in the middle, with north at the top. Tap it, press M, or walk up to the map board by the start and press Open the map, and the whole map opens. Tapping the board opens it from afar too. Pick a place on it and you are there. A switch on the map turns the mini map off; a small Map button stays in its place. In VR there is no mini map, but pointing at a place on the board takes you there.
- **Card games stay in the town:** Durak and 1000 open in a layer over it, and a song you started plays on. ← Town or the phone's back gesture closes the layer. The cards themselves are the arcade's own games, unchanged.
- **Looking round** is optional: a second finger, the right mouse button, a trackpad's scroll, Q and R, or a controller's right stick turn the view, and up always walks away from the camera. Reset view turns it back. In the arcade it turns less far, so the walls stay out of the way.
- **Coming back:** a game opened from the town has 🏘️ Town in its ☰ menu, which puts you back at the same cabinet. Going to the arcade's home page ends that.
- **The camera** follows from above, closer indoors. A house in the way goes away until you have passed, and so do the arcade's front and roof while you are in it.
- **Day and night** follow the arcade's light and dark mode, unless you choose day, sunset or night in the Workshop. The arcade is lit the same in both.
- **Finding it:** first on the arcade's home page, on every device, and behind the 3D button at the top. A phone or computer is in the town at once, with a small VR button beside ☰. It opens a card that says how to play in VR, with "Send this page to a Quest". Only a headset's own browser gets the large Enter VR button first.
- **Moving in VR** comes in three ways, switched under Moving in the row of buttons:
  - **Walking**, the default. The left stick walks and the right one turns; press the walking stick in to run. With a single controller, forward and back walk, and left and right turn. The trigger walks you to the spot you point at.
  - **Pointing:** a ring shows where you would go, and the trigger or a pinch walks you there, round what is in the way.
  - **Hopping:** push a stick forward, aim and let go, or hold the trigger and let go. You blink there.
- **Bare hands** have their own way, and one hand is enough: point roughly at a game, a shop, the arcade's door or the ground. A big ring jumps to the nearest place and stays steady while your hand shakes. Pinch once and you are there, facing it; pinch again to use it. Under Moving, Bare hands can be set to Pinch and pull instead: pinch to walk to the ring, or hold the pinch and move your hand: you walk that way, faster the further it goes, until you let go. A thumb swipe along the index finger turns, and there are Turn buttons.
- **Low motion** is one button on the help board and under Moving: it hops, blinks when you turn, and darkens the edges more. Also under Moving: turning by 30°, 45° or 90° or smoothly, three speeds, how dark the edges get while you glide, whether forward is where you look or where you point, which stick walks, and sitting down, which lifts your eyes to a standing person's height. Your choices are saved.
- **Games in VR:** inside the arcade, point at a game and pull the trigger or pinch to go to it. A Play button then floats above the row; point at it or touch it. You stay in VR, whichever game it is:
  - **River Run** takes over the headset with its own 3D view, and its menu has Back to town.
  - **Durak** is played at its table: see below.
  - **Every other game, 1000 and the Lab** open on a big screen in a quiet dark room. It is the real game, with your saves. Point and pull the trigger, or pinch, to tap; hold and move to drag. The thumbstick scrolls a list, or acts as the arrow keys. Back to the town is under the screen, and puts you back at the cabinet.
- **Help and settings give way:** opening Help or Moving in a shop covers its board, and their X brings it back. The shop's own X takes you out.
- **Durak in VR:** at the card table on the left as you come in, Play Durak sits you down across from one computer player. Your cards stand in front of you. Pinch or grab one, close by or by pointing, and let go of it over the table; a quick press plays it too. Cards you can't play are dimmed. Let go on top of an attack to beat that one, or beside it to transfer when transfers are on. Take, Pass and Stand up are buttons on the table. The table fits your height when you sit down, and again if you change chairs; Table up and Table down adjust it, and that is remembered. (Yev on a Quest 3, 2026-12-27: "the table seemed too high and i needed to sit up a bit".) Standing up, or leaving VR, keeps the game for when you sit down again; reloading the page does not.
- **From Durak's own page:** in a headset's browser its start screen has Play in VR, which leads straight to the table. Yev, 2026-12-27: "when i go the game not from the town i don't see an option to play in vr". It takes two presses, because a new page needs one of its own to start VR.
- **VR help:** a board explains this on arrival, worded for controllers or hands, and goes away once you have got about a little, or with the X in its corner. A row of buttons below your view has Turn, Help, Moving, Music and Leave VR; point at one, or touch it.
- You can only land on the lighter ground.
- **Music:** the town is silent until you start a song in the ☰ menu's player, or with the Music button in VR. It then plays as on any other page. While a card game covers the menu, a 🔊 button at the top pauses it.

## Decisions and why

- **A look is a list of choices.** Yev, 2026-12-27: "i want to add some character customization options. shapes, colors, accessories, stuff like that". `shared/3d/look.js` holds the choices and `people.js` draws them, so a new hat is one line and one shape. Every combination has to work together; `npm test` draws them. All of it is free from the start, nothing to unlock.
- **A theme is one full set of choices.** Yev, 2026-12-27: "i also want the town to be customizable. themes and individual options". Picking a theme sets everything, and any part can be changed after. `shared/3d/style.js` holds them; `world.js` and `hall.js` paint them onto the same models, so nothing moves and the paths stay the same.
- **One drawing for every map.** Yev, 2026-12-27: "i want a mini map option in the town. it can be toggleable on and off", and "maybe even a map option where you spawn. like a landmark you can click on". `shared/3d/map.js` draws it from the plan in `town.js`, in the colors chosen in the Workshop, so it can't go out of date. That it is on at first, and that a place on it takes you there, were Claude's choices.
- **Customizing happens in buildings.** Yev, 2026-12-27: "i think those options could be in its own building. like transmog in other games. maybe one for the town and one for the char". For an hour it was a Customize button on the screen. The panel is the same one.
- **Looking round must never get in the way of walking.** Yev noticed "i can't change perceptive or look around" but wants it "easy and intuitive to use on all of the screen sizes and devices". So one finger still only walks, and nothing needs the camera turned.
- **One Durak.** The VR table (`shared/3d/durak-game.js`, `durak-table.js`) uses the arcade game's rules, computer player, card drawings, words, settings and win record, all from `games/durak/`. Only the table around them is new.
- **Table cards are larger than life and propped up a little.** Flat, real-size cards can't be read from a chair in a headset.
- **AI-made art for now.** The town was gray on purpose, because Yev makes the art. On 2026-12-27 Yev chose to "make progress with ai for now too", as long as we "keep track of whats going on and what eventually needs to be replaced". The list is below; the look is the arcade's shared [art direction](../../planning/art-direction.md).
- **All games in one hall.** At first each game had its own house, and you had to know where. Now every screen faces the door, so you see them all as you come in.
- **Phones first, VR one press away.** Yev, 2026-12-27: "the vr aspect is too forward. i expect most people to play on their phones but i want the option to be easy to discover and use". Some phones and computers report that they can open VR, so the page looks for a headset's browser instead.
- **Everything that opens has an X.** Same day: "i want an X or something to close the dialoge". A tap beside the map or the VR card closes it too. In the Wardrobe and the Workshop it doesn't, because you drag there to turn round.
- **One prompt for everything you can use.** Walk up to a game, a shop or the map board, and one orange button says what it does. Yev, 2026-12-27, about the board: "i was expecing an interact button for the map. it opens when i click it but it's not obvious how it works".
- **Far means go, near means play.** One tap never opens a game from across the room, by thumb, mouse or headset.
- **Same town, two modes.** `town.js` holds the plan and rules with no drawing in it, so both modes and the tests share it. Only the camera and controls differ.
- **Smooth walking first, low motion one press away.** Yev, 2026-12-27: "options for walking smooth vs jumps vs clicks", and "i like smooth walking with the controller but i want hand support and low motion options for people who don't like it". Meta's [guidance](https://developers.meta.com/horizon/design/locomotion-user-preferences/) is to start with the comfortable options; Yev chose otherwise, so dark edges are on from the start and speeds stay near real walking (1.4 to 2.8 m a second). Speed changes at once, because slow speeding up is what makes people unwell.
- **Bare hands don't steer.** Pinch and pull was the first default, and on a Quest 3 Yev found "moving with my hands is very hard. there should be a different hand mode that is easier to navigate" (2026-12-27). Meta's input maps have no smooth walking for bare hands and suggest teleporting, so now one pinch takes you there. The old way is still a choice.
- **Everything clear and readable.** Yev, 2026-12-27: "i want everything very clear and readable in this game. simple and intuitive is what i'm going for. but the wonder of the world with the stuff in the air is nice". Durak's table cards had shrunk to 36 pixels in the headset's browser window; now the table gets the spare room there, and cards on the VR table are up to a third larger. A test holds the sizes.
- **One set of VR controls for the arcade.** `shared/vr/actions.js` follows Meta's input maps for controllers and hands. River Run agreed to the same set.
- **Three.js r185, next to the arcade's r128.** VR needs a current release. r185 is the newest one that ships minified files.
- **No music by itself.** Yev, 2026-12-27: "i'm not sure what to do with the music yet. i'm happy to have it be only in the player and not auto play in the 3d mode". Until then Lava Music started with the town and came from the porch, louder as you got closer; that code (`shared/3d/music.js`) is in the git history before v88. Don't bring it back without asking.
- **It replaced the portal room.** Its portals are the cabinets now. Its trophy shelf is not carried over; best scores show on the Play button. Its River Run portal opened Shadow Studio's copy; the town opens the arcade's own, which has VR.
- **Walking pace is 4.5 m a second in a browser**, so the arcade is about four seconds from the start.
- **One shadow, drawn once.** Nothing that casts a shadow moves, which keeps headset frames cheap.

## Art list: what Yev may replace

Everything you see is AI-made, drawn in code (◐). Nothing here is Yev's yet. Mark a piece ✓ when Yev's version is on the live site.

| Piece | Now | Where it lives |
|---|---|---|
| ◐ The arcade's front and sign | Cream picture house with awnings | `buildHall`, `marquee` in `hall.js` |
| ◐ The cabinet | Shaped after Yev's app icon, one shape for all games | `makeCabinet` in `hall.js` |
| ◐ Game signs | Cream boards with the game's name | `makeGameSign` in `hall.js` |
| ◐ Pictures on the screens | The game covers, counted in [readiness](../../planning/readiness.md) | `shared/covers/` |
| ◐ Carpet and walls inside | Violet with stars, peach runner | `carpet`, `buildHall` in `hall.js` |
| ◐ Card tables and stools | Teal felt, coral stools | `cardTables` in `hall.js` |
| ◐ You | One simple body in four shapes, with four kinds of eyes | `dress`, `drawFace` in `people.js` |
| ◐ Hairstyles | Ten, from balls and cones | `drawHair` in `people.js` |
| ◐ Clothes | Five tops, plain trousers and shoes | `drawTop` in `people.js` |
| ◐ Hats, glasses, scarves, and things for your back | Fifteen or so small shapes; the guitar could be modeled on Yev's own | `drawHat`, `drawNeck`, `drawBack` in `people.js` |
| ◐ Three neighbors | The same body in other colors | `NEIGHBORS` in `people.js` |
| ◐ The Wardrobe's room, and both shops' emblems | Mirror, curtains, rails of clothes; a coat and a paint roller | `buildRoom`, `makeEmblem` in `shops.js` |
| ◐ Houses | One shape, two chosen roof colors | `buildHouse` in `world.js` |
| ◐ Porch, fountain, garden pond, lamps, signposts | Simple solids | `buildPlaces` in `world.js` |
| ◐ Trees: round, pine, palm, lollipop | Balls, cones and stems | `drawGreen` in `world.js` |
| ◐ Flowers, mushrooms, pumpkins, crystals, bushes, hills | Small solids | `drawGreen`, `buildHills` in `world.js` |
| ◐ Petals, leaves, snow, bubbles, fireflies | Drawn by the graphics chip | `air.js` |
| ◐ The seven themes' colors | Picked by Claude; Yev may want to choose their own | `THEMES` in `style.js` |
| ◐ Paving and grass | Cobbles, tiles, planks or smooth, on flat ground | `buildGround` in `world.js` |
| ◐ Your hands and controllers in VR | Plain bones, and a small controller | `hands.js` |
| ◐ The map and its board | Drawn from the plan; a good piece for Yev to draw by hand | `drawMap`, `makeBoard` in `map.js` |
| ◐ Sky, clouds, stars | Painted in code | `buildSky` in `world.js` |

## Staying in VR

Yev, 2026-12-27: "changing scenes pull you out of vr", "a fully imersive vr game as well as having it nice in web", and "i would also like all the games to be working in vr as well in the vr browser". Everything stays in VR since p3-38. How, for whoever changes it:

- **A page can't hand VR to the next page**, so every game opens in a frame inside the town's page (`shared/3d/game-screen.js`).
- **The screen** (`page-picture.js`) copies the game's page into an SVG picture whenever it changes, and draws the game's large canvases live between what is behind and in front of them. It needs no change in a game. Taps and drags are made in `page-finger.js`; they look like a mouse to the game.
- **The browser gives a page no frames while VR is on**, so the town runs the game's frames and moves its CSS animations on. `shared/settings.js` hooks each game up before its scripts start.
- **What the screen can't do:** a video, typing a name, and the browser's own questions. A question is answered with no, and a name with its suggestion.
- **A game with its own VR mode** offers `window.kamekoVR = { enter(session, back) }` and is lent the headset (`lend.js`); the town stops drawing meanwhile. If that fails, the game opens on the screen instead. River Run does this. It is the way in for the next game that gets a real 3D view.
- **Tested only in Meta's emulator.** Lending the headset between two pages' 3D libraries, sound inside a frame, and the frame rate on the screen are the things to check on a Quest 3.

**Handheld menu.** Yev, 2026-12-27: "maybe a hand held menu with shortcuts to places like fast travel and settings too", with "options and settings but a nice default as well". Held in one hand and used with the other, and usable one-handed. `shared/3d/menu.js` draws such boards; check Meta's docs for the buttons and gestures the Quest keeps.

## Next

1. **Yev's first pieces of art** replace whichever stand-ins bother them most.
2. **More at the VR table:** card sounds, more than one opponent, and 1000.
3. **A reason to walk the rest of the town.** What part the music plays is open until Yev decides.
