---
title: "Publishing readiness"
type: reference
status: active
created: 2026-12-27
tags: [planning, arcade]
---

# Publishing readiness

**0 of the 62 pieces in the fourteen games are made by Yev** (2026-12-27). Yev, 2026-12-27: "a lot of the gauge I want to be about ai slop vs made by me. I think a lot of the assets are ai generated, and with music and sound effects. I want it to reflect the work I need to do to bring it up to be production and publishable."

So the score counts what Yev has made, not what works. Shapes and sounds made in code, emoji and AI-written text are stand-ins: they keep a game playable and never count.

| Game | Yev's | Pieces to make | Code still owed |
|---|---|---|---|
| River Run | **0 of 5** | Cover ◐ · boat ◐ · rock, log, floe, snapper and crate of shots ◐ · water, banks and sky ◐ · 2 sounds · visitors ◐ (part of the water, not counted apart) | – |
| Materials Run | **0 of 5** | Cover ◐ · 4 grounds ◐ · player ◐ · enemy, target and way out ◐ · 11 sounds | – |
| Keypad Quest | **0 of 5** | Cover ◐ · 4 towers ◐ · enemy ◐ · track and backdrop ◐ · 6 sounds | – |
| Maze Warden | **0 of 5** | Cover ◐ · 3 towers ◐ · enemies ◐ · board and core ◐ · 15 sounds | – |
| Pachinko Bazaar | **0 of 5** | Cover ◐ · board ◐ · orb ◐ · 9 bazaar items ◐ · 5 sounds | – |
| Durak | **0 of 6** | Cover ◐ · card back ◐ (p1-70) · jacks to kings ◐ · the other cards ◐ · table ◐ · 9 sounds | – |
| Tysiacha | **0 of 6** | Cover ◐ · card back ◐ (p1-70) · jacks to kings ◐ · the other cards ◐ · table ◐ · 3 sounds | – |
| Black Hole in One | **0 of 6** | Cover ◐ · comet and black hole ◐ · planets ◐ · map objects ◐ · sky ◐ · 8 sounds | Asteroids stand still (p1-82) |
| Astro Salon | **0 of 6** | Cover ◐ · 12 guests ◐ · sky wheel ◐ · the salon · the readings, in Yev's words · 6 sounds | – |
| Hidden Object | **0 of 4** | Cover ◐ · 34 objects ◐ (p2-60) · backdrop, six rooms ◐ · 5 sounds | – |
| Line Up | **0 of 2** | Cover ◐ · 5 shapes and the board ◐ | – |
| Drop & Merge | **0 of 2** | Cover ◐ · 7 pieces and the jar ◐ | – |
| Block Fall | **0 of 1** | Cover ◐ | – |
| Lamplighter | **0 of 4** | Cover ◐ · houses, lamps and flowers ◐ · the six grounds ◐ · 11 sounds | – |

**◐ means a better AI-made version is in for now.** It follows the [art direction](art-direction.md), it's still a piece for Yev to make, and it doesn't count. So far, all from 2026-12-27: the ten covers, on the home page and in the ☰ menu, the deck and tables of Durak and Tysiacha, Keypad Quest's towers, enemy and island, Pachinko Bazaar's stall, orb and goods, Maze Warden's towers, creatures, gate and core, Black Hole in One's comet, planets, sky and objects, and Astro Salon's guests and wheel.

**Already Yev's, shared by the whole arcade:** the app icon (`shared/icons/`) and Lava Music (`shared/music/`). Lava Music stays in the ☰ music player. Durak and Tysiacha can share the three card pieces. The arcade town has its own [art list](../games/music-town/README.md) and isn't counted here. Neither are the medals' pictures in `shared/medals.js` and `shared/season.js`, also AI-made stand-ins. Neither are the [prizes](prizes.md) (`people.js` and `pieces.js` in `shared/3d/`), AI-made stand-ins as well. Neither are its cover (`shared/covers/town.svg`) and the home page's clouds (`shared/art/`), which are AI-made too. The thirteen season pictures on the medals (`THEMES` in `shared/season.js`) are AI-made as well.

**Music isn't counted yet.** Yev, 2026-12-27, asked whether Lava Music could be River Run's song: "no, i'm not sure what to do with the music yet. i'm happy to have it be only in the player". So no song goes into a game, and none is on a list, until Yev decides. River Run still plays short AI-made tunes when its sound is on; they'd have to go, or be replaced, before it's published.

## When a game can be published

1. **It's Yev's.** Every piece on its row is made by Yev. A stand-in Yev is happy to keep, such as plain card numbers, comes off the list.
2. **It works.** The last column is empty:
   - *Explained:* a stranger can learn the goal and controls inside the game.
   - *Ending:* a run ends with a result, and the best one so far where the game has scores.
   - *Fits:* it uses a phone and a laptop window well, with nothing cut off or covered.
   - *Solid:* its rules have automated tests, and no reported bug is open.
   - *Heard:* it can play sounds, and they can be turned off.
3. **It's packaged.** A copy that runs without the arcade's menu, with its own name, a cover, the license notices, a note on how AI was used, and whatever the chosen store asks for.
4. **Yev said yes,** after playing the finished version.

VR isn't scored, because a flat game can be published without it. A headset release also has to pass the store's own technical checks on a real headset.

## Keeping it honest

- A piece counts when Yev made it and it is in the game on the live site. Mark it ✓ in its row, and update the game's count and the total, in the pull request that puts it in.
- A new AI-made version of a piece gets ◐ in its row. When Yev's version replaces it, ◐ becomes ✓.
- New code that adds a stand-in picture or sound adds a piece to that game's list.
- The how-to-play cards (`games/<slug>/how.js`) are put together from a game's other pieces, so they aren't pieces of their own. When Yev replaces a piece that a card copies, redraw the card too.
- The first list came from the code and the files in the repo on 2026-12-27. Only Yev knows for certain what they made, so their word changes it.
- Code owed was read from the code, the tests and screenshots at 390 × 844 and 1280 × 720.
