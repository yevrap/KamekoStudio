# Arcade ideas, triaged July 2026

Ideas from [the arcade inbox](../planning/ideas.md) that became roadmap rows, prototypes or decisions. Nothing here is waiting.

**Triaged 2026-07-18 (docs cleanup pass):** *"Durak, 1000, and Astrology game should have Russian. No other games for now."* Checked against the live code — **2 of 3 done, 1 real gap found:**
- [x] Tysiacha — full Russian translation shipped 2026-07-10 (`i18n.js`, toggle in ⚙️).
- [x] Astro Salon — full Russian translation shipped at promotion 2026-07-14 (`i18n.js`, EN/RU toggle mid-session).
- [x] **Durak Russian gap closed** → **p2-36**, shipped 2026-07-20. All three card-game siblings (Tysiacha, Astro Salon, Durak) now have full EN/RU. Plan archived: [Durak — Russian Localization Sprint](plans/durak-russian-localization-sprint-july-2026.md).


## Questions for Yev

- [x] **Move Blob Zapper to the Lab (July 15):** inbox "move blob zapper to lab" → repo **p1-41**, **shipped 2026-07-15 (`87e1a94`, v26)** alongside Astro Salon Sprint 2. Gallery card + quick-switcher removed, shelved card in the Lab; controls-rework p1-31 stays open (Lab-tier). See [Dev Log](dev-logs/arcade.md).
- [x] **New game directions (July 14):** your physics / TD-roguelike / Balatro-blend ideas are worked into nine concepts in [Kameko Studio — New Game Directions (July 2026)](../planning/new-game-directions.md) — **answered & picked up same day**: A1 flow glider is the next jam (p3-06), then C3 pachinko (p3-07), B1+ one-tower TD (p3-08), C1 durak score-attack (p3-09); questionnaire archived
- [x] **Auto-restart switch in Watch Mode (b-26):** ~~the drawer's Watch section shows an "Auto-restart match" switch in every game, but Keypad Quest and River Run don't actually implement auto-restart.~~ **Answered "remove it" (option B) → shipped 2026-07-13 (`082943a`, v18).** `hasAutoRestart:false` opt-out added to `registerWatchSection`; the switch is gone from both games, still present where it works. See [Dev Log](dev-logs/arcade.md).

## Triaged → new game directions (July 14, 2026)

- [x] Fun, fast physics game like River Run — cool-looking, fun, pausable → mechanics menu + concepts **A1–A3** in [Kameko Studio — New Game Directions (July 2026)](../planning/new-game-directions.md); pick in [Kameko Studio Questionnaire — New Game Directions](questionnaires/kameko-studio-new-game-directions.md)
- [x] Tower defense roguelike (Kingdom Rush, The Tower, Green TD, UnderDark, Castle Busters) → concepts **B1–B3**, same note
- [x] Liked: Rift Busters, Endless Wanderer, Hero Wars, mo.co → folded into Direction B as the "controllable hero" signal (B1+ / B2 options)
- [x] Balatro / Scritchy Scratchy mechanic blending → concepts **C1–C3**, same note (blend at the scoring layer, not genre mash — the Lab lesson)
- [x] Move "back to home" up so no scrolling needed → repo roadmap **p1-37** (small chrome fix, not gated on the questionnaire)

## Triaged → watch-mode bugfix pass (July 12, 2026, late night)

- [x] Keypad quest auto play doesn't work / take over doesn't work / can start watch but cannot stop → **fixed & live (b-28, `282b28f`, v17)**. Root causes: drawer wrote localStorage that the game never re-read, and the auto-typist's synthetic events triggered its own take-over abort. Details in [Dev Log](dev-logs/arcade.md).
- [x] River run watch mode has nothing in settings to stop, doesn't auto play → **fixed & live (b-28, `282b28f`, v17)**. The drawer sections were never registered (script load order) and ▶ Watch never set the live flag. Details in [Dev Log](dev-logs/arcade.md).
- [x] Tokens needed in lab games? → **fixed & live (b-28)**. The gates were already gone (Sprint 2) — only the "Play 1🪙" button labels survived and made the Lab look paywalled. Labels removed; a residue sweep is filed as **b-27**.
- [x] Ui end to end tests to test core use cases of games → **started + filed as p1-36**. `npm run e2e` now exists (10 browser tests around watch mode, clear-data, Lab free play); the per-game core-flow expansion is roadmap **p1-36**.

## Triaged → settings cleanup sprint (July 12, 2026, evening)

- [x] Do something with tokens — **decided July 12, 2026 (Q4=E of [Kameko Studio Questionnaire — Settings, Automation & Tokens](questionnaires/kameko-studio-settings-automation-and-tokens.md)): remove the token system entirely, arcade goes free** → **p1-33** (Sprint 2 of [Kameko Studio — Settings & Automation Cleanup Sprint (July 2026)](plans/kameko-studio-settings-and-automation-cleanup-sprint-july-2026.md)). p1-06 hint and p2-32 cosmetics rescoped to free versions.
- [x] Game settings separated from arcade-wide settings? — absorbed as Q6 of [Kameko Studio Questionnaire — Settings, Automation & Tokens](questionnaires/kameko-studio-settings-automation-and-tokens.md); audit + sprint plan in [Kameko Studio — Settings & Automation Cleanup Sprint (July 2026)](plans/kameko-studio-settings-and-automation-cleanup-sprint-july-2026.md)

## Triaged → repo roadmap (July 12, 2026)

- [x] move durak-like games into labs section → **p1-29** — confirmed by the taste questionnaire (all three durak-likes: "move to labs"; parked games live in the Lab per Q6). Waterfall's verdict was **delete** → **p1-30**; blob-zapper's control gripe → **p1-31**
- [x] in durak trump suit should not have card's value → **p1-24** (duplicate of the durak inbox item, merged there)
- [x] for durak and 1000 show the opponents cards and have variable speed in settings → **p2-27** (durak) + **p2-28** (tysiacha); your "yes this is great" note on hand-reveal in [Kameko Studio — Auto Play Visualizers](plans/kameko-studio-auto-play-visualizers.md) folded in
- [x] river run auto mode but cooler visualizer, skate around more not just go to the side → **p2-29**
- [x] Root gallery 404 at load → **b-17** (verified: root `index.html` has no favicon/manifest link, so the implicit `/favicon.ico` request 404s)
- [x] Token-cost consistency (Tysiacha match-end "New match" charges 1 🪙 but the setup-screen restart is free) → **answered same day (Q9=A, free everywhere)** → **p1-28**

*(moved here from the [Kameko Arcade](../games/README.md) hub note, July 9, 2026)*
