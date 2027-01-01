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

You start on the square, facing the arcade. Inside are twelve cabinets, eleven games and the Lab, and two card tables for Durak and 1000. The rest of the town, a porch and a garden with a pond, is only for walking.

Yev may one day publish the town on its own, and expects the work to be slow. For now it grows inside the arcade.

It is there to answer two questions:

1. Does moving around feel good, on a phone and in a headset?
2. Is the web fast enough? The goals are a steady 72 frames a second on a Quest 3 and never below 30 on a phone. The browser shows its rate in the bottom right corner, and the start screen reports the rate of the last VR visit.

If the headset can't hold 72 after tuning, the fallback is an installed app, most likely made in Godot.

## How it plays

- **Choosing a game:** walk up to a cabinet or a table. Its screen lights up, its sign grows and one orange Play button appears, with your best score. Press it, tap the cabinet again, or press E or Enter.
- **Walking:** drag anywhere, or tap a spot and you walk there, round whatever is in the way. Tap a game to walk up to it, or the arcade from outside to go in. Arrow keys, WASD and a game controller work too; E or the controller's lower button uses what you stand at (that button jumps where there is nothing to use), and G or its left button moves a game. Yev, 2026-12-29: "i want an action button when with a controller of keyboard. maybe e on the computer to interact and a on a controller". The buttons follow whichever you used last, and a thumb sees neither. Then: "when there is a shortcut key can that letter in the button be underlined", so with a keyboard the letter is underlined where the words have it (<u>B</u>ag, <u>G</u>rab and move), and F keeps a small label. E is the one "use this" key: always the same label in the same place, never an underline, because Yev first read it as a shortcut for the Wardrobe. A controller gets small labels. A short hint says so until you first move.
- **Running.** Yev, 2026-12-29: "can you add a run function so i can move around faster". Hold Shift on a computer. On a phone, pull your thumb well past the stick's ring, which turns orange; between the two you walk. A controller runs with its walking stick pressed in, or its right trigger held. Running is 1.7 times as fast, and goes further in a jump. In VR you press the walking stick in, and Speed in the settings is for bare hands too; low motion only hops.
- **Two shops on the square.** The Wardrobe, on the left with a coat over its roof, changes how you look; the Workshop, on the right with a paint roller, changes the town. Walk in through the door, press the button in front of it, tap it from afar, or pick it on the map. The mat inside is the way out. Yev, 2026-12-28: "i also want to be able to walk into the buildings to change the environment and player stuff. not just see the option and the door/color". The other houses have no door and a hedge in front: they are there to look at.
- **The Wardrobe is for looks, and only looks.** Yev, 2026-12-29: "i think i want an inventory and body stsyem like in diablo", and after it was built: "It seems like the inventory and wardrobe and town options can get too many and feel like too much and confusing. I want a nice balance in terms of options where it's easy to understand what is going on. Cosmetics and look of the char and effects that change how the game is played can be different." So since p3-62 there is one name for it, Wardrobe, instead of a bag and a Wardrobe, and it opens on seven choices instead of a grid of everything. Your character stands in the middle with six places around: head, neck, top, eyes, back and legs. Clothes opens on whole outfits. Press a place to see only what goes there, each with a picture of the real thing, its colors, and what the Prizes page has for it, which you can try on. Press a thing to put it on, and again to take it off, or drag it to you and back; on a phone, hold it a moment first. A thing keeps its color while something else is on, until you leave.
  - **Yours.** Clothes you put together yourself stand first among the outfits, so trying one never costs you anything (`shared/3d/own.js`).
  - **The golden wings are not clothes,** because they change how you move, but you put them on in the same house. They have their own switch under the outfits, and lie over whatever is on your back, which stays. While you choose something for your back they are hidden. The seventh golden pick puts them on you at once.
  - **Only in the house** (p3-63). Yev, 2026-12-29: "I want the wardrobe and cosmetics to only be changeable on the town in the house ... So you get dressed in one house and it doesn’t clutter when you’re walking around. Sort of like getting ready and going out ... Less is more". It opens at the mirror in the Wardrobe and nowhere else: no button in the town, no key, no row in ☰, no tab in the handheld menu, and the Prizes page sells clothes but doesn't put them on you. The Workshop's choices are only at its bench, for the same reason. Don't add a shortcut.
  - **One panel, not two.** Clothes are what you wear; Body, Hair and Face beside them are who you are. The Wardrobe's mirror opens the same panel, and Surprise me and Start over change only the side you are on. The Prizes page is where new things come from.
  - **For whoever adds a thing to wear:** a row in `PRIZES` (or an option in `look.js`) and a drawing in `people.js` are enough; the Wardrobe finds it, draws its picture and saves it. `shared/3d/bag.js` has `equip` and `takeOff`. An effect on play never goes in here.
- **The Lab is a room of its own.** Yev, 2026-12-29: "maybe labs can be it's own room in town?" It is the house with a flask over its roof, on the way to the garden, and the Lab's cabinet in the arcade takes you there too. Each prototype and each shelved game has a machine. The list is `shared/lab.js`, which the Lab page reads as well, so a new prototype is in both. The empty plates on the floor wait for the next ones. The cellar door leads down to the dungeon, below. The machines and the plates are Claude's ideas.
  - **It loads when you go in** (`shared/3d/lab-room.js`). Yev, the same day: "would it make sense for the rooms and buildings to load. so you go in and out and maybe that can help with performance?" Measured on 2026-12-29, in a simulated phone:

    | What | Cost | Loaded on entry instead |
    |---|---|---|
    | All files of the town | 1,560 KB before packing, half of it Three.js | |
    | The Wardrobe's and Workshop's rooms | 12 KB, 32 ms to build of about 2.9 s | saves about 1% |
    | What only VR and the games on its big screen need | 210 KB | saves about 13% of the files |
    | Drawing a room you are not in | nothing: it is hidden already | saves nothing |
    | The woods round the town | 2 of every 3 triangles drawn | not a room: drawn simpler now, 212,000 triangles down to 129,000 |

    So a new room should load on entry, because each one would add to the start. Moving the two shops isn't worth it. Loading the VR part only in a headset is the next thing that would help.
- **The cellar under the Lab** is a small dungeon. Yev, 2026-12-29: "would it be too much to have a sort of dungeon crawler part of the game? I'm worried about performance or not using an engine", and about one behind a door in the Lab: "yeah i like the dugeon in tha lab idea". Everything below is Claude's proposal, live since the same day (p3-54) and waiting for a verdict. It grows only if it runs well on Yev's phone and Quest and Yev wants to go back in.
  - **Six rooms, a few minutes.** Take the giant arcade joystick, or something else for your hand, from its stand and the first door opens. A room's doors shut while something is after you. One room is off to the side. The chest at the end has a little goo that sits on your head, waiting in the Wardrobe; after that your fastest time is kept.
  - **Two creatures.** Goo squashes down, then hops at you: step aside or hit it. The big one at the end falls apart into three. Fizz, a floating flask, keeps away, lights up and blows a bubble; hit the bubble and it flies back.
  - **Hitting:** the round button where Jump is, Space, or a controller's right button; hold it to go on. It turns you to what is nearest. Tapping a creature hits it, or walks you there. E stays the "use this" key, for the joystick, the stairs and the chest. In VR the joystick is in the hand that doesn't walk you: swing it. A slow touch does nothing. Creatures don't shove you in VR.
  - **What you take along changes how you play** (p3-61). Yev, 2026-12-29: "not always stronger better but different play styles", like Hades, and "maybe you can only equip some number of them like in hollow knight". So there are two places, one for your hand and one for your side, filled at the stands before the first door. The joystick is free; the rest cost 2 tickets for one run, paid when the first fight begins, and until then they can go back.

    | For | Item | Gives | Takes |
    |---|---|---|---|
    | Hand | Hammer | hits all round you, three times as hard | lands late and is slow to come up |
    | Hand | Yo-yo | hits from 3 meters away | one thing at a time, and it doesn't push |
    | Side | Goo friend | fights beside you, and they go after it too | three hearts, not five |
    | Side | Bubble jar | every third hit sends off a bubble | a red jar gives one heart, not two |

    - **Kept apart from the Wardrobe.** Yev, the same day: "Cosmetics and look of the char and effects that change how the game is played can be different". What you wear never changes a fight, and none of these are in the Wardrobe.
    - **Medals and best times count** with an item too. Yev: "Yeah they can."
    - The four items, the two places, the numbers and the price are Claude's proposals. Simulated players get through with every mix, and a clumsy one fails with every mix too, so none is simply the best. No person has played them yet.
    - **To add one:** a row in `BOOSTS` (`shared/prizes.js`), its rules in `KITS` or `SIDES` (`cellar-rules.js`), a stand in `CELLAR_SPOTS` and a drawing in `cellar.js`.
  - **The end says so** (p1-104). Yev, 2026-12-29: "There is no way to know the dungeon is over and when I go back to the beginning room, it shows a bunch of dialogue that doesn't make sense". Opening the chest shows a card: Dungeon cleared, your time, what you got and what is used up, then Play again or Go up to the Lab. What you found is put on in the Wardrobe, not here: "Less is more" (Yev, the same day). Walking back to the first room starts a new run. The stands only offer something before a run begins.
  - **On a phone** Hit has a wide edge that counts, and a press that comes too soon lands as soon as it can. The yo-yo bends after what you threw it at. Walls between you and the camera go down, so the camera no longer comes close when you turn the view.
  - **Five hearts,** at the top of the screen, or as lights along the joystick in VR. A red jar gives two back. At none you wake up in the Lab and the cellar fills up again; nothing you have is lost. Going up by yourself keeps what is quiet and fills your hearts. Any open menu stops the fight.
  - **Speed,** measured on 2026-12-29 in simulation, not on a real phone or headset:

    | What | The cellar, at most | The square |
    |---|---|---|
    | Triangles drawn, phone | 17,000 | 132,000 |
    | Things drawn, phone | 35 | 132 |
    | Triangles drawn, VR, both eyes | 29,000 | 277,000 |
    | Things drawn, VR, both eyes | 92 | 316 |

    Working out the fight takes 0.05 ms a frame on a computer slowed down four times. No engine needed for this size: only the rooms you can see into are drawn, and a room is five meshes at most. It loads when you first go down.
  - **For whoever adds to it:** rooms, doors and who waits where are in `shared/3d/cellar-plan.js`, the rules in `cellar-rules.js`, the drawing in `cellar.js`. `tests/town-cellar.test.mjs` has a simple player that must get through.
- **In the Wardrobe** six outfits stand along the walls: walk up to one and put it on. An outfit changes your clothes and accessories, never your body or hair. The mirror shows you as you walk about. Go up to it to choose everything yourself: your clothes, then body, height, head and skin; eleven hairstyles; eyes and cheeks. Every part has its own color, from six swatches or the device's color picker. You see each change at once, and dragging turns you round. "Surprise me" mixes everything. It is saved on the device. In VR you see yourself in the mirror, with the choices on a board beside it.
- **The Workshop** changes the place. A small model of the town stands on a table for each of the seven themes: walk up to one and the town outside becomes that. The big model on the bench always shows your own town, and there you choose in three groups (p3-62): Theme has the whole town, the time of day and what drifts through the air; Mix takes the houses, the outdoors, the arcade's front and its inside each from any theme; Decorations are the spots. The themes are Sunny, Blossom, Seaside, Autumn, Snow, Candy and Neon. Until p3-62 there were 22 separate choices of roofs, leaves, paving and so on; what a player had chosen there is kept, and is called Yours in Mix. The camera shows the part you are changing. "Surprise me" takes each part from a different theme. In VR the choices are on a board beside the bench.
- **Special weather** (p3-64). Yev, 2026-12-29: "special weather on a timer". Three glass globes along the Workshop's right wall bring snow that lies on everything, rain with a rainbow, or falling stars, for 2 tickets and ten minutes outside. How it works and why: [tickets and prizes](../../planning/prizes.md#weather-for-the-town).
- **Map:** a mini map at the top right keeps you in the middle, with north at the top. Tap it, press M, or walk up to the map board by the start and press Open the map, and the whole map opens. Tapping the board opens it from afar too. Pick a place on it and you are there. A switch on the map turns the mini map off; a small Map button stays in its place. In VR there is no mini map, but pointing at a place on the board takes you there.
- **Card games stay in the town:** Durak and 1000 open in a layer over it, and a song you started plays on. ← Town or the phone's back gesture closes the layer. The cards themselves are the arcade's own games, unchanged.
- **On a phone one thumb is enough** (p3-65). Yev, 2026-12-31: "In the town I someone expect to be able to play one handed but the jump button is there and I can only walk on the left side". Drag anywhere and you walk; a second finger looks around.
  - **The buttons are not in the way:** slide off Jump, Play or Grab and move, and you walk. A press on Jump jumps at once, and sliding steers it; with the wings, hold and slide to fly, and in the dungeon to hit and walk.
  - **A leap with one thumb:** let go of the stick and press Jump within half a second, and you jump the way you were going.
  - **The ring** is smaller towards a near edge, so you can run that way too, and comes along when your thumb goes far, so turning back is quick. The sums are in `shared/3d/thumb.js`.
  - **Two choices in ☰:** Play with one or two thumbs, and Jump on the left or right. Two thumbs is how it was before (p3-59, "do all 3"): one half walks, the half with Jump looks around, and a tap on either still goes there. One thumb is the start (Claude's choice, from Yev's words).
- **Looking round** is optional: a second finger, the right mouse button, a trackpad's scroll, Q and R, or a controller's right stick turn the view, and up always walks away from the camera. Reset view turns it back. In the arcade it turns less far, so the walls stay out of the way.
- **‹ Back**, beside ☰, closes the map or the shop's choices if they are open, then takes you out of a building to the square, then leaves the town. In VR, the row below your view has ← Outside while you are in a building, a page on the big screen has its own ‹ Back, and the Durak table has ← Town. Yev, 2026-12-28: "really other pages too need back buttons so people know how to get back. on web and vr as well".
- **Through a door you keep going the way you were**, also backwards. Yev, 2026-12-29: "when i back out of a building it brings me back. i can leave just fine going forwards". VR turned you to face away from the building, so the stick you still pulled back took you in again. On a screen the same could happen with the view turned; there a door waits until you stop pushing or are 2 meters away.
- **Coming back:** a game opened from the town has 🏘️ Town in its ☰ menu, which puts you back at the same cabinet. Going to the arcade's home page ends that.
- **The camera** follows from above, closer indoors. A house in the way goes away until you have passed, and so do the arcade's front and roof while you are in it.
- **A prize stall** stands on the square, with your tickets' worth of things to choose. Two spots beside the paths hold the decorations you picked, such as a giant duck or a sign with your name. How it works and why: [tickets and prizes](../../planning/prizes.md).
- **Little surprises.** Yev, 2026-12-28: "add some whimsey to the game. the water features and others things could have actions that could trigger some cool effects". The code is `shared/3d/wonders.js`.
  - **With a button when you walk up:** a coin in the fountain makes it dance in colors, and every third coin sets off fireworks. A fish leaps out of the garden's pond. The neighbor on the porch waves back.
  - **Without one, to be found:** tap a lamp for fireflies, a tree for falling leaves and a bird, or your own decoration by the arcade's door and it jumps. With a keyboard or a controller, which can't tap, they have a button as well. Now and then something near you glitters, as a hint.
  - **How:** tap or click it, from afar too. In VR point and pull the trigger or pinch, or put your hand to it: the water splashes where your hand is.
  - Low motion, in VR's settings or the device's own, keeps the effects small and slow. Nothing is lost by missing one. The ones you have found are listed quietly in Your stats (`shared/finds.js`). The fireworks, bird, neighbor and hint are Claude's ideas.
- **Jumping and climbing.** Yev, 2026-12-28: "it would also be interesting if the town was a sort of platformer. hidden things, places to customize. just a richer world that used more of the space", with Astro's Playroom as the feel. This is the first step (p3-48); the platforms are `PLATFORMS` in `town.js` and drawn in `climb.js`.
  - **Jump** with the button under your right thumb, Space, or a controller's right button. You can steer in the air. Tapping a platform does not climb it: walk and jump.
  - **The way up:** four giant arcade buttons beside the arcade, each a jump higher, then the roof, with a water tank, a skylight and a chimney. An awning bounces you back up. You can't get hurt or stuck: stepping off anything lands you on the ground.
  - **Golden wings, to fly.** Yev, 2026-12-29: "how about flying? is that possible? like a fly mode", then "or an item that can let you fly" and "i like wings". They are yours once you find all seven golden picks, or for 80 tickets at the prize stall. You put them on and take them off in the Wardrobe. Jump twice to take off, hold Jump to rise, let go to glide down.
    - You fly over everything and into nothing: what is in the way lifts you over it. You stay over the town, and where you can't stand you glide on to where you can. Taken off in the air, they still set you down. The rules are in `shared/3d/flight.js`, with a test that lets go everywhere.
    - **In VR** hold A or X to rise; with the jump on, you jump first and fly on from the top of it. Where the Play button shows, the same button presses it instead. You hang where you are until you go on, so nothing moves by itself. ↑ Up and ↓ Down below your view go 3 meters in a blink, for bare hands and low motion, and hopping to the ground lands you.
    - The two ways to get them, the price and the controls are Claude's ideas.
  - **Never stuck.** Yev, 2026-12-29: "i also want a way to get unstuck now that i can walk around and get in trouble". They had fallen in between the arcade's wall and the steps, so the steps now reach the wall. A test looks for places like it: from anywhere you can stand, up high too, walking alone gets you back to the square. And if you push for a moment without getting anywhere, a button offers to take you there. It is in the ☰ menu too, and in VR it is Go to, The square.
  - **Seven golden guitar picks** hang about the town, some only reachable from above. They stay found, on this device, and each pick says how many you have. Finding all of them, and reaching the roof, are listed in Your stats. Nothing you need is up there.
  - **In VR you can jump too** (p3-57). Yev, 2026-12-29: "how do i jump in vr? or fly", then "it should be an option and clear controlls". A or X jumps, as Meta's locomotion input map has it, and bare hands touch Jump below your view. Jump on or off is in the menu's Settings. It is on from the start, because nothing moves until you press (Claude's choice). Only hopping, which low motion uses, has no jump. The edges darken as they do when you walk, and an awning only bounces you if you jump on it.
  - **Or hop:** point at the next button, then trigger or quick pinch, and you are on it. A bare hand finds the nearest one. Walking stops at an edge, so you never fall unless you jump off. A pick is taken by hand or by standing near it.
  - The route, the picks and their number are Claude's ideas.
- **Moving the games.** Yev, 2026-12-28: "maybe the player can customize where the games are placed, or the items. so it doesn't feel as static but also not too confusing". At a cabinet, press "Grab and move", take it to another, press Swap, and the two change places. Cancel, or walking out of the arcade, puts it down where it was. "Put all back", also in the ☰ menu and VR's settings, undoes everything.
  - Games only swap, so every spot is always filled and nothing can be lost or in the way. The card tables stay where they are. VR's Go to list finds each game wherever it stands.
  - It is saved on the device and goes along in export and import. The rules are in `shared/3d/arrange.js`.
  - Swapping, instead of placing freely, is Claude's idea.
- **The back yard, and more spots to decorate** (p3-60). Yev, 2026-12-28: "hidden things, places to customize. just a richer world that used more of the space"; 2026-12-29, on doing it next: "what else can we knock out". The yard, its stones and where the spots are, are Claude's ideas.
  - **You walk there:** a lane runs behind the arcade from the garden. No jumping, because platforms are hard in VR for now. The map shows the ground but not the name until you have been there.
  - **Eight stones** each play a note when you step on them and stay lit. Light all eight, in any order, and there are fireworks. No timer and no wrong order. Both the yard and the stones are listed in Your stats.
  - **Seven spots to decorate:** the two by the arcade's door, one on the porch, one in the garden and three in the yard. Walk up and press "Decorate this spot", and you choose for that spot only; the Workshop has them all under Decorations. Flower pots, a bench and toadstools are free. What you got with tickets can stand on as many spots as you like.
  - Behind the arcade its walls and all that is in it go away, or you couldn't see yourself. The yard isn't drawn while you can't see it.
  - **To add a spot:** a line in `STANDS` in `town.js`. The choice, the saving, the prompt and VR follow from it.
- **Sounds:** only what you touch makes one, and a switch in the ☰ menu or VR's settings turns them off. No music.
- **Day and night** follow the arcade's light and dark mode, unless you choose day, sunset or night in the Workshop. The arcade is lit the same in both.
- **A way into the arcade (2026-12-31):** Yev: "I want it as a real entry point to the arcade. Maybe saving the player's preference and loading the game from it if that's what they prefer. If they just want to play the games that's good too".
  - **Asked once:** Home says "Where do you want to start?", with The town and The games. The answer is kept (`arcade_start`), the question goes away, and Open in, in the ☰ menu of every page but the games, changes it.
  - **In the town:** opening the arcade goes there at once. Home is still Home when you go to it from the town or a game, and a link such as `#saves` stays on Home. Home then has the town as its large picture and the last game under it; with The games it is the other way round.
  - **How:** a few lines at the top of `index.html`, once for each time the arcade is opened (`arcade_opened` in `sessionStorage`). The "New to try" label is gone.
- **Finding it:** on the arcade's home page, on every device, and behind the 3D Town button at the top. A phone or computer is in the town at once, with a small VR button beside ☰. It opens a card that says how to play in VR, with "Send this page to a Quest". Only a headset's own browser gets the large Enter VR button first.
- **The flat page in a headset's browser window:** point at the ground and pull the trigger or pinch to walk there, or hold the large stick at the bottom left. Quest's browser passes a thumbstick on as scrolling, so there scrolling walks you; ↶ and ↷ beside the stick turn the view. Yev, 2026-12-28: "when not in vr and doing the flat browser i have no way of moving. i can use the thumb controllers to look around but cannot move. let alone with just hands".
- **Moving in VR:** walking and hopping are both on from the start.
  - **Controllers:** the left stick walks and the right one turns; press the walking stick in to run. Point at the ground and pull the trigger to hop there, or push the turning stick forward, aim and let go. With a single controller, forward and back walk, left and right turn, and the trigger hops.
  - **Bare hands:** pinch and hold, and a stick is in your hand. Push it forward to walk, faster the further you push, and sideways to turn; let go to stop. A quick pinch hops instead, to the ring: point roughly at a game, a shop, the arcade's door or the ground, and it jumps to the nearest place and stays steady while your hand shakes. You land facing the thing. One hand is enough; with two sticks, one walks and the other turns. A waiting stick beside you shows the idea. A thumb swipe along the index finger turns too.
  - **What each button does:** look at a controller and a card beside it says, for that moment: Jump, or Use this at a game, or Hold to go up in the air. Look away and it is gone. Bare hands have the words on the buttons and on the waiting stick. Help in the menu says it too. The words are in `shared/3d/vr-labels.js`.
  - **Hard to mix up:** a pinch that has moved the stick 3 cm, or lasted half a second, never hops. A bare hand's ray goes past the row of buttons, which you touch instead: hands hang low, and the row used to catch pinches.
  - In the menu's Settings you can choose only hopping, or only pointing, which walks you to the ring round what is in the way.
- **The handheld menu in VR** has Go to, Settings, Stats and Help. In a game it opens on that game instead (p1-89): Game has what the game's own ☰ menu has, Restart first, and Settings has its settings; the town's own settings are then under Town. At the Durak table you can also change the opponent, transfers and the table's height there. B or Y opens and closes it, and so does the Menu button below your view, or on the card table. It opens by the hand that asked, within reach, then stays put, so one controller or one hand is enough; hold the grip, or pinch an empty part, to carry it.
  - **Go to** takes you at once to a place of the town or a game's cabinet, also from the card table or the Wardrobe.
  - **Settings:** music; low motion, which only hops, blinks when you turn and darkens the edges more; turning by 30°, 45° or 90° or smoothly; three speeds; how dark the edges get while you glide; whether forward is where you look or where you point; which stick walks; and sitting down, which lifts your eyes to a standing person's height. Start over brings back the defaults. Your choices are saved.
- **Games in VR:** inside the arcade, point at a game and pull the trigger or pinch to go to it. A Play button then floats above the row; point at it or touch it. You stay in VR, whichever game it is:
  - **River Run** takes over the headset with its own 3D view, and its menu has Back to town.
  - **Durak** is played at its table: see below.
  - **Line Up, Drop & Merge and Block Fall** have a board of their own within reach, in the same dark room. You pick things up by hand or with a controller, right at the board or by pointing (`shared/3d/puzzle-room.js`).
  - **Every other game, 1000 and the Lab** open on a big screen in a quiet dark room. It is the real game, with your saves. Point and pull the trigger, or pinch, to tap; hold and move to drag. The thumbstick scrolls a list, or acts as the arrow keys. Back to the town is under the screen and in the menu, and puts you back at the cabinet.
- **Durak in VR:** at the card table on the left as you come in, Play Durak sits you down across from one computer player. Your cards stand in front of you. Pinch or grab one, close by or by pointing, and let go of it over the table; a quick press plays it too. Cards you can't play are dimmed. Let go on top of an attack to beat that one, or beside it to transfer when transfers are on. Take, Pass and ← Town are buttons on the table. The table fits your height when you sit down, and again if you change chairs; Table up and Table down adjust it, and that is remembered. (Yev on a Quest 3, 2026-12-27: "the table seemed too high and i needed to sit up a bit".) Standing up, or leaving VR, keeps the game for when you sit down again; reloading the page does not.
- **From Durak's own page:** in a headset's browser its start screen has Play in VR, which leads straight to the table. Yev, 2026-12-27: "when i go the game not from the town i don't see an option to play in vr". It takes two presses, because a new page needs one of its own to start VR.
- **VR help:** the menu's Help tab is open on arrival, worded for controllers or hands, and goes away once you have got about a little, or with its X. The row below your view has only Turn, Menu and Turn, and ← Outside in a building.
- You can only land on the lighter ground.
- **Music:** the town is silent until you start a song in the ☰ menu's player, or with the Music button in VR. It then plays as on any other page. While a card game covers the menu, a 🔊 button at the top pauses it.

## Decisions and why

- **A look is a list of choices.** Yev, 2026-12-27: "i want to add some character customization options. shapes, colors, accessories, stuff like that". `shared/3d/look.js` holds the choices and `people.js` draws them, so a new hat is one line and one shape. Every combination has to work together; `npm test` draws them. All of that is free from the start. Since 2026-12-28 there are also [prizes](../../planning/prizes.md) you get with tickets from levels and medals; you can try them on first.
- **A theme is one full set of choices.** Yev, 2026-12-27: "i also want the town to be customizable. themes and individual options". Picking a theme sets everything, and any part can be changed after. `shared/3d/style.js` holds them; `world.js` and `hall.js` paint them onto the same models, so nothing moves and the paths stay the same.
- **One drawing for every map.** Yev, 2026-12-27: "i want a mini map option in the town. it can be toggleable on and off", and "maybe even a map option where you spawn. like a landmark you can click on". `shared/3d/map.js` draws it from the plan in `town.js`, in the colors chosen in the Workshop, so it can't go out of date. That it is on at first, and that a place on it takes you there, were Claude's choices.
- **Customizing happens in buildings.** Yev, 2026-12-27: "i think those options could be in its own building. like transmog in other games. maybe one for the town and one for the char". For an hour it was a Customize button on the screen. The panel is the same one.
- **Looking round must never get in the way of walking.** Yev noticed "i can't change perceptive or look around" but wants it "easy and intuitive to use on all of the screen sizes and devices". So one finger still only walks, and nothing needs the camera turned.
- **One Durak.** The VR table (`shared/3d/durak-game.js`, `durak-table.js`) uses the arcade game's rules, computer player, card drawings, words, settings and win record, all from `games/durak/`. Only the table around them is new.
- **Table cards are larger than life and propped up a little.** Flat, real-size cards can't be read from a chair in a headset.
- **AI-made art for now.** The town was gray on purpose, because Yev makes the art. On 2026-12-27 Yev chose to "make progress with ai for now too", as long as we "keep track of whats going on and what eventually needs to be replaced". The list is below; the look is the arcade's shared [art direction](../../planning/art-direction.md).
- **All games in one hall.** At first each game had its own house, and you had to know where. Now every screen faces the door, so you see them all as you come in.
- **Phones first, VR one press away.** Yev, 2026-12-27: "the vr aspect is too forward. i expect most people to play on their phones but i want the option to be easy to discover and use". Some phones and computers report that they can open VR, so the page looks for a headset's browser instead.
- **Everything that opens has an X.** Same day: "i want an X or something to close the dialoge". A tap beside it closes it too, and Esc. Yev, 2026-12-29: "i also want to be able to escape out of menus" and "on a phone clicking out of the boundary should dismiss it". In the Wardrobe and the Workshop a tap closes the choices and a drag still turns you round. Esc also puts back a cabinet you carry and closes a game over the town, except while you play one you could lose; it never walks you anywhere (Claude's choices).
- **One prompt for everything you can use.** Walk up to a game, a shop or the map board, and one orange button says what it does. Yev, 2026-12-27, about the board: "i was expecing an interact button for the map. it opens when i click it but it's not obvious how it works".
- **Far means go, near means play.** One tap never opens a game from across the room, by thumb, mouse or headset.
- **Same town, two modes.** `town.js` holds the plan and rules with no drawing in it, so both modes and the tests share it. Only the camera and controls differ.
- **Smooth walking first, low motion one press away.** Yev, 2026-12-27: "options for walking smooth vs jumps vs clicks", and "i like smooth walking with the controller but i want hand support and low motion options for people who don't like it". Meta's [guidance](https://developers.meta.com/horizon/design/locomotion-user-preferences/) is to start with the comfortable options; Yev chose otherwise, so dark edges are on from the start and speeds stay near real walking (1.4 to 2.8 m a second). Speed changes at once, because slow speeding up is what makes people unwell.
- **Bare hands walk and hop, with nothing to switch.** On a Quest 3 Yev found pinch and pull "very hard" (2026-12-27), and then point and pinch alone: "no i feel stuck and could use some real controls", and "i would like to be able to hop around while also having the smooth walk" (2026-12-28). Meta's input maps only teleport with bare hands; Yev's own hands outrank them.
- **Everything clear and readable.** Yev, 2026-12-27: "i want everything very clear and readable in this game. simple and intuitive is what i'm going for. but the wonder of the world with the stuff in the air is nice". Durak's table cards had shrunk to 36 pixels in the headset's browser window; now the table gets the spare room there, and cards on the VR table are up to a third larger. A test holds the sizes.
- **The menu opens at your hand but isn't glued to it.** Yev asked for "a hand held menu with shortcuts to places like fast travel and settings too". Meta's [hand guidance](https://developers.meta.com/horizon/design/hands-ui-best-practices/) advises against fixing menus to a hand and suggests they stay still once open; carrying it is there for whoever wants to. The left controller's menu button and the palm pinch are not used, because they [take you out of VR](https://developers.meta.com/horizon/documentation/web/webxr-hands/).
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
| ◐ The Wardrobe's room | Mirror, curtains, rails of clothes, six dressed figures | `buildRooms` in `shops.js` |
| ◐ The six outfits | Put together by Claude from the clothes above; Yev may want to choose their own | `OUTFITS` in `look.js` |
| ◐ The prize stall and the decorations | A striped stall, a snowman, a giant duck and seventeen more | `pieces.js` |
| ◐ The back yard | String lights, a fence and eight stones; their notes would be a good piece for Yev to record on guitar | `yard.js` |
| ◐ The Workshop's room and its little towns | Bench, paint pots, a model per theme | `buildRooms`, `miniTown` in `shops.js` |
| ◐ The Lab's room, machines and cellar door | Machines with an emoji on the screen, jars, a stone arch | `lab-room.js` |
| ◐ The cellar: rooms, goo, fizz, the joystick, the chest | Simple solids in violet stone; the creatures are a good piece for Yev to draw | `cellar.js`, and `drawGoo` in `people.js` |
| ◐ The emblems on the roofs | A coat, a paint roller and a flask | `makeEmblem` in `shops.js` |
| ◐ Houses | One shape, two chosen roof colors | `buildHouse` in `world.js` |
| ◐ Porch, fountain, garden pond, lamps, signposts | Simple solids | `buildPlaces` in `world.js` |
| ◐ The fish, the birds, the coin, and the drops, sparks and leaves | Small solids and dots of light | `wonders.js` |
| ◐ The giant buttons, the things on the roof and the golden picks | Simple solids; the pick is a good shape for Yev to draw | `climb.js` |
| ◐ The golden wings | Feathers from simple solids; a good piece for Yev to draw | `people.js` |
| ◐ The town's sounds | Made in code; a good piece for Yev to record | `sfx.js` |
| ◐ Trees: round, pine, palm, lollipop | Balls, cones and stems | `drawGreen` in `world.js` |
| ◐ Flowers, mushrooms, pumpkins, crystals, bushes, hills | Small solids | `drawGreen`, `buildHills` in `world.js` |
| ◐ Petals, leaves, snow, bubbles, fireflies | Drawn by the graphics chip | `air.js` |
| ◐ Special weather: three globes, the rainbow, falling stars | Small solids under glass; the rest drawn by the graphics chip | `shops.js`, `weather-sky.js` |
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
- **A game with its own VR mode** offers `window.kamekoVR = { enter(session, back) }` and is lent the headset (`lend.js`); the town stops drawing meanwhile. If that fails, the game opens on the screen instead. River Run and Lamplighter do this. It is the way in for the next game that gets a real 3D view.
- **Tested only in Meta's emulator.** Lending the headset between two pages' 3D libraries, sound inside a frame, and the frame rate on the screen are the things to check on a Quest 3.

**The menu in other games.** `shared/vr/handheld.js` works with either version of three.js: a game passes in its own tabs and buttons, and opens it with `action.menu`. How is at the top of that file.

## Next

1. **Yev's first pieces of art** replace whichever stand-ins bother them most.
2. **More at the VR table:** card sounds, more than one opponent, and 1000.
3. **A reason to walk the rest of the town.** What part the music plays is open until Yev decides.
