---
title: "Publishing readiness"
type: reference
status: active
created: 2026-12-27
tags: [planning, arcade]
---

# Publishing readiness

**The arcade: 35 of 80 checks** (2026-12-27). Yev, 2026-12-27: "i want to have some gauge to know how ready the whole arcade and individual games are for being published."

A game is ready at 8 of 8. Every check is yes or no, so a half-done one counts as no. The last three need Yev's art, a decision to publish, and Yev's word, so 5 is as far as code alone goes.

| Game | Ready | Explained | Sound | Ending | Fits | Solid | Yev's art | Package | Yev's OK | Next |
|---|---|---|---|---|---|---|---|---|---|---|
| Durak | **4 of 8** | ✓ | – | ✓ | ✓ | ✓ | – | – | – | Sound (p1-75), your card back (p1-70) |
| Tysiacha | **5 of 8** | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | Your card back (p1-70) |
| Pachinko Bazaar | **5 of 8** | ✓ | ✓ | ✓ | ✓ | ✓ | – | – | – | Orb choices (p2-59) |
| Astro Salon | **4 of 8** | ✓ | – | ✓ | ✓ | ✓ | – | – | – | Sounds (p2-61) |
| Black Hole in One | **4 of 8** | ✓ | ✓ | ✓ | ✓ | – | – | – | – | The reported mid-flight freeze (p1-77) |
| Maze Warden | **4 of 8** | ✓ | ✓ | – | ✓ | ✓ | – | – | – | A calmer board (p1-74), best wave shown (p1-76) |
| Keypad Quest | **3 of 8** | – | – | ✓ | ✓ | ✓ | – | – | – | Help (p1-52), sound (p2-48) |
| River Run | **3 of 8** | – | ✓ | ✓ | – | ✓ | – | – | – | Full-size river with the controls explained (p1-73) |
| Hidden Object | **2 of 8** | ✓ | – | – | ✓ | – | – | – | – | Best round shown (p1-76), tests (p1-36) |
| Materials Run | **1 of 8** | – | – | ✓ | – | – | – | – | – | Hits, sound and phone layout (p1-42, p1-72, p1-47), tests (p1-36) |

## What each check means

1. **Explained:** someone who has never seen it can learn the goal and the controls inside the game.
2. **Sound:** the main actions make a sound, and it can be turned off.
3. **Ending:** a run ends with a result, and the player can see the best one so far where the game has scores.
4. **Fits:** it uses a phone and a laptop window well, with nothing cut off or covered.
5. **Solid:** its rules have automated tests, and no reported bug is open.
6. **Yev's art:** the pieces a player looks at most are Yev's own.
7. **Package:** a copy that runs without the arcade's menu, with its own name, a cover, the license notices, a note that AI helped with the code, and whatever the chosen store asks for.
8. **Yev's OK:** Yev has played the finished version and says it can go out.

VR isn't scored, because a flat game can be published without it. A headset release also has to pass the store's own technical checks on a real headset.

## Keeping it honest

- The ship that earns a check updates its mark, the game's count and the arcade's total in the same pull request. A new bug takes **Solid** away.
- The first reading came from the code, the tests and screenshots at 390 × 844 and 1280 × 720. Nobody has judged the sounds by ear for it.
