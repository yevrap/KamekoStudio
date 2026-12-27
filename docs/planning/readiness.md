---
title: "Publishing readiness"
type: reference
status: active
created: 2026-12-27
tags: [planning, arcade]
---

# Publishing readiness

**0 of the 63 pieces in the ten games are made by Yev** (2026-12-27). Yev, 2026-12-27: "a lot of the gauge I want to be about ai slop vs made by me. I think a lot of the assets are ai generated, and with music and sound effects. I want it to reflect the work I need to do to bring it up to be production and publishable."

So the score counts what Yev has made, not what works. Shapes and sounds made in code, emoji and AI-written text are stand-ins: they keep a game playable and never count.

| Game | Yev's | Pieces to make | Code still owed |
|---|---|---|---|
| River Run | **0 of 6** | Cover · boat · rock and log · water, banks and sky · 2 sounds · song (replaces the AI tune) | Controls explained and a full-size river (p1-73) |
| Materials Run | **0 of 6** | Cover · 4 grounds · player · enemy and target · 9 sounds · song | – |
| Keypad Quest | **0 of 6** | Cover · 4 towers · enemy · track and backdrop · 6 sounds · song | – |
| Maze Warden | **0 of 6** | Cover · 3 towers · enemies · board and core · 14 sounds · song | Best wave shown (p1-76), a calmer board (p1-74) |
| Pachinko Bazaar | **0 of 6** | Cover · board · orb · 9 bazaar items · 5 sounds · song | – |
| Durak | **0 of 7** | Cover · card back (p1-70) · jacks to kings · the other cards · table · 9 sounds · song | – |
| Tysiacha | **0 of 7** | Cover · card back (p1-70) · jacks to kings · the other cards · table · 3 sounds · song | – |
| Black Hole in One | **0 of 7** | Cover · comet and black hole · planets · map objects · sky · 8 sounds · song | The reported mid-flight freeze (p1-77) |
| Astro Salon | **0 of 7** | Cover · 12 guests · sky wheel · the salon · the readings, in Yev's words · first sounds · song | A way to play sounds (p2-61) |
| Hidden Object | **0 of 5** | Cover · 34 objects (p2-60) · backdrop · first sounds · song | Sounds, best round shown (p1-76), tests (p1-36) |

**Already Yev's, shared by the whole arcade:** the app icon (`shared/icons/`) and Lava Music (`shared/music/`). Lava Music counts for a game once Yev picks it as that game's song. Durak and Tysiacha can share the three card pieces. The arcade town has its own [art list](../games/music-town/README.md) and isn't counted here.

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
- New code that adds a stand-in picture or sound adds a piece to that game's list.
- The first list came from the code and the files in the repo on 2026-12-27. Only Yev knows for certain what they made, so their word changes it.
- Code owed was read from the code, the tests and screenshots at 390 × 844 and 1280 × 720.
