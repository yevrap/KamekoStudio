<!-- AUTO-GENERATED from games/CLAUDE.md by scripts/generate-context-docs.js — DO NOT EDIT DIRECTLY. Edit games/CLAUDE.md (and context-src/gemini-overrides.md for Gemini-specific sections) instead. -->

# games/ — Kameko Studio Games

Each game lives in its own subdirectory. Modern games are split across multiple files (see "File Convention" below). Older games use a single self-contained `index.html` and are candidates for future splitting.

## File Convention

New games and major refactors use **Native ES Modules** (`type="module"`) with logic split by concern:

| File | Purpose |
|------|---------|
| `index.html` | DOM structure, loads `<script type="module" src="main.js">` |
| `style.css` | All styles |
| `constants.js` | Static data: card/suit/face constants, RNG helpers, entity definitions |
| `state.js` | Shared mutable game state (`export const state = { run: null }`), state query helpers |
| `ui.js` | All render functions and DOM manipulation |
| `gameplay.js` | Game logic: combat phases, floor progression, rewards, shop, enemy generation |
| `main.js` | Event wiring, start/restart, settings integration, URL parsing |

Classic `<script>` tags (no `type="module"`) remain correct for `shared/settings.js` and `shared/utils.js` — they inject globals and don't need to import game code.

**`ui.js` is optional:** When rendering code is tightly coupled to game logic (e.g. DOM elements are built with inline event handlers that call gameplay functions directly), merge them into `gameplay.js` rather than creating an artificial split. `games/durak-tactics/` uses this pattern. `games/durak-dungeon/` uses a separate `ui.js` and is the reference implementation when the split is clean.

**Local testing note:** `type="module"` scripts require HTTP, not `file://`. Use `npx serve .` from the project root or VS Code Live Server. Opening via `file://` will silently fail to load ES modules — the start screen may appear styled but the game won't initialize.

Single-file older games (`game.js`) are acceptable until they grow unwieldy. `games/durak-dungeon/` is the reference implementation of the module split pattern.

## ES Module Refactor Status

| Directory | Lines (approx) | Status | Notes |
|-----------|---------------|--------|-------|
| `durak-dungeon/` | — | ✅ Done | Reference implementation: constants/state/ui/gameplay/main.js |
| `keypad-quest/` | — | ✅ Done | constants/state/fx/deck-manager/rendering/gameplay/input/main.js |
| `durak-tactics/` | — | ✅ Done | constants/state/gameplay/main.js (no ui.js; rendering merged into gameplay.js) |
| `durak-alchemist/` | — | ✅ Done | constants/state/gridLogic/combatLogic/ui/main.js (no separate gameplay.js; game logic split across gridLogic.js and combatLogic.js) |
| `tysiacha/` | — | ✅ Done | constants/state/gameplay/ai/ui/main.js + i18n.js (full en/ru string table — all display text routes through `t()`; log entries are typed and formatted at render, so language switches re-render history), log.js (typed event stream), sfx.js (synthesized WebAudio: snap/chime/gavel, headless-safe no-ops). Cards come from `shared/deck.js`. AI difficulty via exported `estimateHand(hand, difficulty)` + play-style branches in `aiMove`. |
| `durak/` | — | ✅ Done | constants/state/gameplay/ai/cards/layout/ui/main.js. AI extracted to its own module supporting Easy, Normal, and Hard difficulty levels. `cards.js` maps suits and ranks to the shared deck (`shared/deck.js`), which the town's card table also draws from. `ui.js` uses a DOM pool and FLIP animations for hardware-accelerated movement. Includes a tiny `package.json` (`"type": "module"`) so Node can run unit tests against the modules. iOS PWA standalone mode: `html` background tracks the `body.dark-mode` class via `:has()`, PWA meta tags request a translucent status bar, and `env(safe-area-inset-*)` padding on `#app` keeps content clear of the notch/home indicator. UI: teal felt table surface containing the docked deck+trump, opponent seat tiles, field, and empty-state trump watermark; hand cards are gently fanned (±3°). Card transforms compose via CSS variables (`--flip-dx/dy`, `--fan-angle`, `--fan-lift`, `--card-scale`) so FLIP animation, fan, and press-scale don't clobber each other. Header bar shows the title and a gold-edged "Trump ♥" chip; the current instruction (`#status-display`) sits in `#human-zone` right above the hand, never truncated, and in pile-on it names who is taking (p1-55 — it was an ellipsized line in the header plus a separate on-table pile-on banner). Discard pile (`#discard-zone` + `#discard-count`) sits top-right of the felt, the deck + trump top-left, each with a small DECK / DISCARD label; the discard renders face-down (card-backs at z-index:2 cover face cards at z-index:1); FLIP animates the top discarded card flying from field to pile — `flip-animating` raises z-index to 100 so it's visible in transit, then drops below the card-back at rest. **Field layout (p1-55):** `#field` is a CSS grid of non-overlapping attack/defense pairs (defense dropped 45% of a card height so the attack's rank shows); `fitField()` in `ui.js` measures the live field and asks `layout.js`'s pure `fieldLayout()` for the largest card width (`--fc-w`, capped at the breakpoint's `--fc-max`) and pairs per row (`--field-cols`, balanced rows) that fit — re-run on every render and on resize. Portrait keeps a top band clear of the piles, landscape keeps side bands. A phone on its side (`orientation: landscape` and `max-height: 520px`) gets a compact layout with Take/Pass/Done beside the hand; screens ≥1024px wide get a 1040px column and bigger cards. `#table-center` uses `overflow: clip` (not `hidden`) so border-radius still clips. Deck and discard counts are orange badge chips (matching seat-count style) positioned at top-right of their respective zones. |
| `hidden-object/` | — | ✅ Done | constants/state/gameplay/house/art/sfx/main.js (no ui.js; canvas rendering tightly coupled to physics/collision state, merged into gameplay.js like durak-tactics) |
| `materials-run/` | — | ✅ Done | constants/state/trail/gameplay/art/sfx/main.js (no ui.js; rendering tightly coupled to physics/state updates, merged into gameplay.js like durak-tactics) |
| `blob-zapper/` | — | ✅ Done | constants/state/gameplay/main.js (no ui.js; canvas rendering tightly coupled to physics/particle state, merged into gameplay.js like durak-tactics) |
| `river-run/` | — | Inline | Three.js; complex event + audio setup; different architecture. Not split yet; `trip.js`, `ammo.js`, `art.js`, `vr.js` and `vr-input.js` are modules beside the inline script |
| `astro-salon/` | — | ✅ Done | constants/i18n/content/state/gameplay/ui/main.js, plus lessons, readings and sky (p2-67). Promoted from `drafts/astro-salon` 2026-07-14 (round-3 playtest **keep**). `content.js` holds pure text-generation (chip labels, rule/hint text) shared by `ui.js` and its tests — kept separate so `gameplay.js` → `ui.js` stays one-directional (no import cycle, same shape as tysiacha's `log.js`). |
| `pachinko-bazaar/` | — | ✅ Done | constants/state/gameplay/art/main.js (`art.js` draws the stall, pegs, orb and shop pictures; the frame loop and screens are in main.js). Promoted from `drafts/pachinko-bazaar` 2026-07-14. |
| `black-hole-in-one/` | — | ✅ Done | constants/state/physics/gameplay/art/sfx/ui/main.js (`art.js` draws every picture, for the canvas and the menus). Promoted from `drafts/black-hole-in-one` 2026-07-15 (playtest **keep**). `physics.js` and `gameplay.js` are DOM-free — presentation goes through an injected `hooks` object (no-op defaults), so the whole game flow runs headless under `node --test`. `ui.js` owns canvas rendering AND the camera (golf fits comet and hole in view; `updateCamera`, `golfZoom`). |
| `maze-warden/` | — | ✅ Done | constants/state/gameplay/art/sfx/main.js (no ui.js; canvas rendering reads directly from live state every frame, merged into gameplay.js like durak-tactics/materials-run/blob-zapper). Promoted from `drafts/maze-warden` 2026-07-21 (iteration 7 playtest **keep**). `dom` object (in `state.js`) is populated by `main.js` after DOMContentLoaded rather than grabbed at module load, so `gameplay.js` stays importable with no DOM present — `tests/maze-warden.test.mjs` covers BFS pathfinding/`wouldSeal()`, wave scaling (incl. the iteration-6 `LATE_WAVE_START` breakpoint), the iteration-7 tower-cost inflation multiplier, and the Bomber/essence/gold formulas. |
| `line-up/`, `drop-merge/`, `block-fall/` | — | ✅ Done | rules/gameplay/draw/main.js each, on the shared page in `shared/puzzle/`. `rules.js` is arithmetic; `gameplay.js` is the game as played (`createGame(fx)`, in board units, no DOM), so tests, the page and VR run the same one; `draw.js` paints it on a canvas. `help.js` draws How to play (`shared/how.js`). The interface is at the top of `shared/puzzle/page.js`. Promoted from `drafts/` 2026-12-28. |
| `lamplighter/` | — | ✅ Done | places/table/scene/saves/sfx/how/main/vr.js. `table.js` is the rules and physics with no DOM or three.js; `scene.js` is the three.js picture (`createPicture(table, { unit, island })`), which knows nothing of the page. `vr.js` is the table in a headset, loaded only where VR works; it uses the shared menu (`shared/vr/handheld.js`) and the town's hands. Promoted from `drafts/` 2027-01-01. |

**When refactoring a game:** start with `durak-dungeon/` as the reference. Use `durak-tactics/` as the example for games where rendering and game logic are too tightly coupled to split into a separate `ui.js` — put both in `gameplay.js`.

**Key gotcha for Canvas games:** `resizeCanvas()` may run before CSS layout is complete on fast local servers. After calling `resizeCanvas()`, check `if (state.W === 0) requestAnimationFrame(() => resizeCanvas());` to retry on the next paint. See `games/keypad-quest/main.js` init function for the pattern.

## Games

| Directory | Title | Renderer | Notes |
|-----------|-------|----------|-------|
| `games/materials-run/` | Materials Run | DOM/CSS grid | Tap to place movement pins; physics with material types. The Trail (`trail.js`: six boards with targets, a way out and an end), Score and Survival modes. |
| `games/hidden-object/` | Hidden Object | Canvas | Clear a house of six rooms, with a list to find in each (`state.mode` `'house'`; rules in `house.js`, live run in `state.house`), or Endless rounds of one object in 20 seconds (`'endless'`). `art.js` draws all 34 objects and the rooms. `state.phase` is `'menu'`, `'playing'`, `'reveal'` (the object lights up) or `'card'`. Design: `docs/games/hidden-object/README.md` |
| `games/keypad-quest/` | Keypad Quest | Canvas 2D | T9 tower defense: answer flashcard questions to place towers. Circular enemy path, multiple named decks, deck import/export. Saves `keypadQuestHighWave`. |
| `games/river-run/` | River Runner 3D | Three.js | **Forked 2026-09-22 — two builds.** The home page and the 3D town open this arcade build; the Shadow Studio fork is at `studio/games/river-run/`, reached from the studio's own page. It keeps its own `studio_riverRun_*` saves and never touches the keys below. Since 2026-12-27 new work happens in this build (`docs/planning/arcade-upgrade.md`); the fork is frozen while the studio is tabled. 3D obstacle-dodging river runner. Watch Mode (▶ Watch on start screen; auto-avoid + auto-shoot while watching) + invert-drag setting. Note: the inline script runs before `shared/settings.js`, so `KamekoSettings` registration is deferred to `DOMContentLoaded`. **VR** ("Play in VR", shown only where a headset is available): `vr.js` draws and steps the same run through `window.riverRunGame`, and `vr-input.js` holds its testable arithmetic; controls and reasons in `docs/games/river-run/README.md`. The camera looks along +z, so **+x is screen-left**. The page steps the game by real time through `frameStep()`; a crash runs `crash()`, which ends the run at once and shows the score after the wreck. The canvas fills the window (`fitView()`); steering spans `steerWidth()`, not the window. The page's banks, trees and sky (`createShore()`, `applySurroundings()`) hide in VR, which has its own. **Trips:** `mode` is `'trip'` (three stretches, two forks, the sea) or `'endless'`; `trip.js` holds the rules (`window.riverTrip`), the page draws them (`updateTrip()`, `addGate()`, `LOOKS`). Steer through `steerTo()`, never `boat.position.x`, or ice won't slide. Saves `riverRunHighScore` (Endless only, not from Watch Mode), `riverRun_river`, `riverRun_routes`. |
| `games/blob-zapper/` | Blob Zapper (internally: Lava Plasma Flow) | Canvas 2D | **Lab** (shelved from the gallery 2026-07-15, Yev's call; controls rework p1-31 still open). Push blobs with electricity. Saves `blobZapperHighScore`. |
| `games/durak-alchemist/` | Durak Alchemist | DOM/CSS grid | **Lab** (shelved from the gallery 2026-07-12, p1-29). Grid-based puzzle game using Durak card mechanics. Place cards on a grid to trigger chain reactions. Saves `alchemistHighScore`. |
| `games/durak/` | Durak | DOM | Classic Russian card game for 2–6 players. Modes: vs Computer (1 human + 2–5 AI) or Hot-seat (2–6 humans sharing a device, with a pass-device cover at 3+ players). Classic multi-player rules: throw-ins only from the two seats adjacent to the defender, 6-card attack cap, pile-on during the defender's take, ordered end-of-bout draws (attacker → contributors → defender), elimination when hand and deck are both empty. The player holding the lowest dealt trump attacks first (seat 0 if nobody holds one; p1-57). Last player holding cards is the Durak. |
| `games/durak-dungeon/` | Durak Dungeon | DOM | **Lab** (shelved from the gallery 2026-07-12, p1-29). Roguelike dungeon crawler using Durak card mechanics. Defend against enemy attacks using Durak rules, then counter-attack to deal damage. 20-floor run with relics (15 types), shops, enhanced cards (burning/armored/vampiric/lucky), boss mutations. Seeded runs for async multiplayer via URL. |
| `games/durak-tactics/` | Durak Tactics | DOM | **Lab** (shelved from the gallery 2026-07-12, p1-29). Turn-based grid tactics using Durak card mechanics. Place cards as units on a 5×4 grid to battle enemy units. Campaign map with battles, shops, events, and bosses. Draft cards and spend gold between encounters. |
| `games/tysiacha/` | Tysiacha | DOM | Classic trick-taking card game — bid, declare marriages, race to 1000. Built-in interactive coach, full English/Russian toggle (i18n.js string table), AI difficulty levels, renamable players, synthesized sound effects (sfx.js). Saves `tysiachaHighScore`. |
| `games/astro-salon/` | Astro Salon | DOM/SVG | Astrology teaching game, two session types chosen at start. **Salon:** five of the twelve zodiac signs visit in disguise, guessed on an SVG zodiac wheel (read-then-confirm: tap previews the sign big in the hub, tap again or the Choose button commits). Guests, marks and icons are SVG strings in `art.js`; `dress()` swaps ♈–♓ and emoji in the texts for them, because phones draw those symbols as emoji. Sounds in `sfx.js`. Then answer one follow-up each (element, modality, ruling planet, opposite sign, or element compatibility). **Chart Reading** (Sprint 2, 2026-07-15): four returning guests — place each one's rising sign from the simplified sunrise rule (sun sign rises at sunrise, +1 sign per 2 h), then answer three whole-sign house questions; the 12 houses are dealt exactly once per session. Full EN/RU. **Since 2026-12-31 (p2-67)**, from the start screen: ten **lessons** (words and questions in `lessons.js`, flow in `school.js`; a missed question comes back until it's right); the **horoscope**, **My chart** and **Two signs** (`you.js`, words in `readings.js`). `sky.js` works out the real Sun, Moon, planets, retrogrades and rising sign on the device, checked against astronomy-engine to 0.2°; `cities.js` gives a birthplace its position and time zone; `sky-art.js` draws the Moon and the small wheels. The end-screen fortune quotes the day's line. The forms are `<select>`s because the big screen in VR can press those. Promoted from `drafts/astro-salon` 2026-07-14. Saves `astroSalon_bestStars`, `astroSalon_bestStarsChart`. |
| `games/pachinko-bazaar/` | Pachinko Bazaar | Canvas 2D | Peglin-style pachinko roguelike: drop orbs through the pegs, beat escalating quotas, buy items (Ghost Orb, Peg Upgrader) at the bazaar between rounds. Web-audio synthesis, screen shake/slow-mo juice. Promoted from `drafts/pachinko-bazaar` 2026-07-14. Saves `bestScore_pachinkoBazaar`. |
| `games/black-hole-in-one/` | Black Hole in One | Canvas 2D | Flick golf across pocket planetary systems: drag-release flings a comet, planet gravity bends every shot, planets double as landable fairways (soft-catch landings make deliberate hops stick), the cup is a black hole with a capture spiral; repulsor pulsars from hole 6. Three modes — ♾ Endless, 🌌 Explore, 🔨 Map Maker (built-in level editor with URL sharing); 9-Hole Round mode was removed 2026-07-16. Endless and Explore both run on fuel/hazard survival mechanics (mines, gravity traps, moving asteroids); running out of fuel strands you in place (restart button pulses) rather than auto-towing home. World is a responsive 200×200 space with camera follow, not a fixed letterboxed course. Explore adds a stardust economy (Town Shop upgrades: Fuel Tank/Siphon/Sensor) and a 🎒 Inventory testbed of togglable mechanics, incl. a 🚀 Thruster that replaces flicking with direct WASD/stick-driven flight and a 🧲 Orbit Magnet (ON by default, ORB-1 2026-07-18) that swings the comet into orbit on any close approach — no velocity conditions like golf's strict `orbitCapture()` — with a flick-at-the-planet landing to follow (ORB-2, Orbits & Star Map arc). Rare seeded black holes (OW-3, 2026-07-17) are a second Town entrance alongside the tee rock — flying close warps you to Town with a 🌀 Return Portal (in the Town Shop panel) back to the exact black hole + spot you came from. A `📖 Glossary` tab in the shared ☰ Menu (MM-18, 2026-07-19) doubles as a play guide — objects, mechanics, and inventory modifiers each show "✅ Seen"/"❔ Not yet" as the player actually encounters them in real play (never from Map Maker placement or the decorative boot-background hole). Promoted from `drafts/black-hole-in-one` 2026-07-15. Saves `blackHoleInOne_stardust`, `blackHoleInOne_inventory`, `blackHoleInOne_upgrades`, `blackHoleInOne_myMaps`, `blackHoleInOne_exploreHome`, `blackHoleInOne_glossarySeen`. |
| `games/maze-warden/` | Maze Warden | Canvas 2D | Maze-building tower defense — your towers ARE the walls. Pick one in the tray (`renderTray()`), tap an empty cell on an 8×14 grid to build it (`boardDown/Move/Up`: hold shows range and the new path, release builds); pictures are in `art.js`; enemies always take the shortest currently-open path to the core, so every placement reshapes their route, and a path must always stay open (`wouldSeal()` guarantee, both for spawn and any active enemy). Waves escalate forever (count/HP/speed all scale with wave number, with an iteration-6 breakpoint at wave 37 past which growth accelerates instead of flattening). 💣 Bomber enemies (from wave 6) carry a burning fuse and detonate on nearby towers if not killed in time. ⬡ Upgrades is a permanent meta-progression tree (essence, called stars on screen, paid after every wave by `payStars()`, `localStorage`-persisted) — Deep Pockets, Fortified Core, Cheap Walls, Overcharge, Reinforced Walls, and a Volt Coil unlock. Iteration 7's gold sink: each tower placed a run makes the next tower's construction cost ~5% pricier (initial placement only). A top-level tower takes one of two powers (`powers` in `TOWER_DEFS`, `givePower()`); read a tower's numbers through `towerStats(t)`, never `levels[t.level]`. Promoted from `drafts/maze-warden` 2026-07-21. Nothing on the board animates by itself: `draw()` stamps cached sprites (`stamp()`), effects are capped (`MAX_PARTICLES`, `MAX_BLASTS`), and `rescaleBoard()` moves everything in flight when the board changes size. Sounds in `sfx.js`. Saves `mazeWarden_bestWave`, `mazeWarden_meta`, `mazeWarden_speed`, `mazeWarden_muted`. |
| `games/line-up/` | Line Up | Canvas 2D | Match three on 7×8; matches pop the squares under them (a framed one takes two), spare shapes fly to the nearest square (`g.sparks`), and `g.beams` show what a four or five reaches. A square in the save counts up to `FULL`, and then it is gone. `g.phase` is `idle`, `swap`, `back`, `clear`, `fall` or `done`. Design: `docs/games/line-up/README.md` |
| `games/drop-merge/` | Drop & Merge | Canvas 2D | Circles in a jar, 360×500 units, with its own small physics (`stepJar()`, a sixtieth of a second at a time). The jar is in `jar.js`: a shape per level (`jarFor()`), its floor (`lowest()`), what stands in it (`partsOf()`), and the parts that move after a drop lands (`moveJar()`); it morphs under the pile. A piece's `level` is 0 to 6, or `'wild'`, `'heavy'` or `'pop'` for the rare ones (`RARE`), so check with `isRare()` before counting with it. `landing()` and `touched()` tell the aim what a drop will do; `'heavy'` and `'pop'` keep that list (`marks`) and pop nothing else. A full jar empties and play goes on. Design: `docs/games/drop-merge/README.md` |
| `games/block-fall/` | Block Fall | Canvas 2D | Shapes placed anywhere on 8×10. `offer()` looks at the board only to help. `g.wide` puts the three shapes beside the board. `join()` makes touching pieces of one color one (`joined`), and `fullLines()` finds full rows and columns, and `goesWith()` says which blocks go with them. `faces.js` lists the faces for the page and VR. Design: `docs/games/block-fall/README.md` |
| `games/lamplighter/` | Lamplighter | Three.js r185 | Pinball in the dark. `createTable(place, tell)` steps at 1/480 s and reports events (`light`, `strike`, `lost`, `won`) to `tell()`, which feeds picture, sound and buzz. Only a burning lantern (`b.flame > 0`) lights things, and only a flipper you just pressed sets it burning: without that, a player who does nothing wins. A late press scoops up a lantern just under the flipper (`SCOOP`), an early one strikes for a moment longer (`LIVE`). One hand: `table.nearest()` picks the flipper. Sound starts off (`createSynth(key, { quiet: true })`). Design: `docs/games/lamplighter/README.md` |

## Conventions Shared Across Games

- **Pointer events** (`pointerdown`/`pointermove`/`pointerup`) rather than mouse or touch events
- **`touch-action: none`** on interactive elements to prevent scroll hijacking
- **`position: fixed`** for full-screen overlays (start, game over, win screens)
- **Light/dark theme** via `body.dark-mode` class + CSS custom properties, persisted in localStorage
- **Back, Esc and a tap outside** come from `shared/settings.js`: list every card and screen that opens in `registerGame`'s `back` (`shared/CLAUDE.md`, *Back*)
- **All scores** stored in localStorage; no server communication



## Settings Panel Integration (required in every game)

Include `settings.js` (and `utils.js` if the game uses shared utilities) before `</body>`. For ES module games use `type="module"`:
```html
<script src="../../shared/utils.js"></script>
<script type="module" src="main.js"></script>
<script src="../../shared/settings.js" data-gallery-depth="2"></script>
```

Listen to `settingsOpened` / `settingsClosed` to pause and resume the game:
```js
window.addEventListener('settingsOpened', () => { /* pause */ });
window.addEventListener('settingsClosed', () => { /* resume */ });
```

**Per-game settings sections:** register once at game boot with `window.KamekoSettings.registerSection(id, { title, when, render })` — `title` may be a function (re-evaluated per open), the optional `when()` predicate hides the section contextually, and `render(container)` is re-run from scratch on EVERY drawer open so controls always show live state. Never remove sections on `settingsClosed`; the drawer owns the lifecycle. Keep only instant-apply, persisted controls in the drawer — match-scoped choices (names, rules, target score) go on the game's own setup/new-match screen. Build rows with `window.KamekoSettings.ui` (`group`, `toggle`, `segmented`) so drawers match; on/off settings are switches, never flip-label buttons. See `games/keypad-quest/main.js` (a `when()`-gated stats section) and `games/durak/main.js` (the reference drawer) / `games/tysiacha/main.js` for full examples. Full API docs: `shared/CLAUDE.md` → "Drawer API".

## localStorage Keys

A new key gets a row here and an entry in `SAVES` (`shared/saves.js`), under the rule for combining two devices: highest, lowest, everything from both, or the imported setting. Only `localStorage` is exported, not `sessionStorage`.

| Key | Owner | Type | Notes |
|-----|-------|------|-------|
| `theme` | settings.js | `'dark'`\|`'light'` | Default `'dark'` |
| `arcadeTown_look` | 3D town | JSON | How your character looks (`shared/3d/look.js`) |
| `arcadeTown_style` | 3D town | JSON | How your town looks (`shared/3d/style.js`) |
| `arcadeTown_own` | 3D town | JSON `{clothes, parts}` | The clothes and town parts you chose yourself, kept while you try outfits and themes (`shared/3d/own.js`) |
| `arcadeTown_games` | 3D town | JSON `{[slug]: cabinet spot}` | Where you put the games in the arcade (`shared/3d/arrange.js`) |
| `arcadeTown_moving` | 3D town | JSON | How you move in VR: walking and hopping, or one of them, and comfort (`shared/3d/moving.js`) |
| `arcadeTown_tableHeight` | 3D town | number | Meters you moved the VR card table up or down |
| `arcadeTown_picks` | 3D town | JSON `{[pick]: time}` | The golden guitar picks you have found (`PICKS` in `shared/3d/town.js`) |
| `arcadeTown_cellar` | 3D town | JSON `{won, best}` | When you first opened the chest at the end of the cellar, and your fastest time in seconds |
| `arcadeTown_weather` | 3D town | JSON `{on, left: {[weather]: seconds}}` | The special weather that is on, and the seconds outside left of each (`shared/3d/weather.js`) |
| `arcadeTown_muted` | 3D town | `'true'`\|`'false'` | Sound effects off (on until the player turns them off) |
| `arcadeTown_thumb` | 3D town | `on` / `off` | On a touch screen: `on` plays with two thumbs, one walking and one looking around; anything else, one thumb walks from anywhere |
| `arcadeTown_jumpSide` | 3D town | `left` / `right` | The side Jump is on; with two thumbs, that side looks around too |
| `arcadeTown_minimap` | 3D town | `on` / `off` | Whether the mini map shows; on until switched off |
| `music_song` | music.js | string | File name of the chosen song |
| `music_on` | music.js | `'true'`\|`'false'` | Whether music plays; the next page resumes it |
| `music_position` | music.js | number string | Seconds into the song |
| `music_volume` | music.js | number string (0-1) | Music only; default 0.8 |
| `arcade_closedUpdate` | settings.js | number | The version whose update notice was closed, so it stays closed on every page |
| `arcade_seenVersion` | settings.js | number | The version last seen on Home or the Lab's list; a newer one says what's new |
| `devMode` | settings.js | `'true'`\|`'false'` | Enables developer tools in settings panel |
| `season_saves` | season.js | JSON `{[season]: {counts, cleared}}` | Season progress and medals; past seasons stay |
| `medal_saves` | medals.js | JSON `{totals: {[game]: {[stat]: [sum, best]}}, got: {[medal]: {bronze: time, …}}, seen: {[medal]: grade}}` | The medals that stay. Several medals also read a game's own best score or wins |
| `prize_saves` | prizes.js | JSON `{paid: {[prize]: price}, gift, spent, runs, picks}` | The prizes you have, tickets used up, the boosts of a run that began, and those picked for the next one. Tickets are worked out from season_saves and medal_saves |
| `arcade_start` | index.html, settings.js | `'town'`\|`'games'` | Where the arcade opens; absent until the player says |
| `arcade_sky` | prizes.js | string | The sky on the arcade's pages; absent for the usual one |
| `arcade_portrait` | 3d/portrait.js | JSON `{look, picture}` | Your character's picture for Home and Your stats. Redrawn on each device, never exported |
| `small_finds` | finds.js | JSON `{[surprise]: time}` | The small surprises you have come across, with when each was first seen |
| `play_stats` | stats.js | JSON `{[device]: {since, games: {[game]: seconds}, days: {[day]: seconds}}}` | Time played, a part for each device; days go back two weeks |
| `play_device` | stats.js | string | Which part is this device's. Random, made here, never exported |
| `play_reminder` | stats.js | `0`\|`30`\|`60`\|`120` | Minutes a day until the reminder; off until chosen |
| `play_reminded` | stats.js | string | The day the reminder last showed |
| `player_name` | stats.html | string | The name on Your stats and the shared picture |
| `medal_muted` | medals.html | `'1'` when muted | Sound on the medals page |
| `lastPlayed_hiddenObject` | hidden-object | timestamp (ms) | Set on session start |
| `hiddenObject_house` | hidden-object | integer string | The hardest house opened; clearing it opens the next |
| `hiddenObject_best` | hidden-object | integer string | The furthest Endless round reached |
| `hiddenObject_muted` | hidden-object | `'true'`\|`'false'` | Sound effects off |
| `lastPlayed_materialsRun` | materials-run | timestamp (ms) | Set on session start |
| `lastPlayed_keypadQuest` | keypad-quest | timestamp (ms) | Set on session start |
| `lastPlayed_riverRun` | river-run | timestamp (ms) | Set on session start |
| `lastPlayed_blobZapper` | blob-zapper | timestamp (ms) | Set on session start |
| `blobZapperHighScore` | blob-zapper | integer string | Highest combo-scoring run |
| `lastPlayed_durak` | durak | timestamp (ms) | Set on session start |
| `durak_mode` | durak | `'ai'`\|`'hotseat'` | Game mode: vs Computer or Hot-seat (shared device) |
| `durak_playerCount` | durak | integer string (2–6) | Table size for the next new game |
| `durak_difficulty` | durak | `'easy'`\|`'normal'`\|`'hard'` | AI decision logic variance |
| `durak_lang` | durak | `'en'`\|`'ru'` | UI language, default `'en'` |
| `durak_name_ai_[seat]` | durak | string | User-customized name for VS Computer mode seats |
| `durak_name_hotseat_[seat]` | durak | string | User-customized name for Hot-seat mode seats |
| `durak_coach` | durak | `'true'`\|`'false'` | Coach hints on/off (☰ → Play aids) |
| `durak_muted` | durak | `'true'`\|`'false'` | Sound effects off/on (default on) |
| `durak_showPlayable` | durak | `'true'`\|`'false'` | Dim cards you can't play on your turn (☰ → Play aids); unset = on |
| `durak_sort` | durak | `'none'`\|`'suit'`\|`'strength'` | Hand display sort (drawer toggle); display-order only |
| `durak_perevodnoy` | durak | `'true'`\|`'false'` | Perevodnoy variant rule (toggle on the start screen) |
| `durak_first_transfer` | durak | `'true'`\|`'false'` | Allow first-turn transfer (only meaningful with perevodnoy on) |
| `durak_wins` | durak | integer string | Seat 0 (device-owner human) match win count, across both modes |
| `durak_losses` | durak | integer string | Seat 0 (device-owner human) match loss count, across both modes |
| `durak_draws` | durak | integer string | Seat 0 (device-owner human) match draw count, across both modes |
| `lastPlayed_durakDungeon` | durak-dungeon | timestamp (ms) | Set on run start |
| `durakDungeon_bestFloor` | durak-dungeon | integer string | Highest floor reached |
| `durakDungeon_victories` | durak-dungeon | integer string | Number of complete runs (floor 20) |
| `durakDungeon_lastSeed` | durak-dungeon | string | Seed of last run played |
| `lastPlayed_durakTactics` | durak-tactics | timestamp (ms) | Set on session start |
| `durakTactics_victories` | durak-tactics | integer string | Number of campaign victories |
| `lastPlayed_durakAlchemist` | durak-alchemist | timestamp (ms) | Set on session start |
| `alchemistHighScore` | durak-alchemist | integer string | Highest score achieved |
| `lastPlayed_tysiacha` | tysiacha | timestamp (ms) | Set on session start |
| `tysiachaHighScore` | tysiacha | integer string | Highest score achieved |
| `tysiacha_lang` | tysiacha | `'en'`\|`'ru'` | UI language; applies live, default `'en'` |
| `tysiacha_difficulty` | tysiacha | `'easy'`\|`'normal'`\|`'hard'` | AI bidding/play strength |
| `tysiacha_name_[seat]` | tysiacha | string | Custom name for seat 0–2; unset = localized default |
| `tysiacha_muted` | tysiacha | `'true'`\|`'false'` | Sound effects off/on (default on) |
| `tysiacha_settings` | tysiacha | JSON string | Match settings blob: targetScore, classic-rule flags, tapToPlay — loaded at boot, saved from the New Match setup and the 1-tap toggle |
| `materialsRun_trail` | materials-run | integer string | The hardest Trail opened; crossing it opens the next |
| `materialsRun_muted` | materials-run | `'true'`\|`'false'` | Sound effects off (on until the player turns them off) |
| `gridGameTopScoreScore` | materials-run | integer string | Score mode high score |
| `gridGameTopScoreSurvival` | materials-run | integer string | Survival mode high score |
| `riverRunHighScore` | river-run | integer string | Endless mode's high score |
| `riverRun_river` | river-run | integer string | The hardest river opened; reaching the sea opens the next |
| `riverRun_routes` | river-run | JSON string | Routes sailed, such as `["ice-marsh"]` |
| `keypadQuestHighWave` | keypad-quest | integer string | Highest wave reached |
| `keypadQuestBestTime_N` | keypad-quest | integer string | Best clear time in ms for wave N |
| `keypadQuestCheckpoint` | keypad-quest | JSON string | Wave/tower state at last 5-wave checkpoint |
| `keypadQuest_decks` | keypad-quest | JSON string | Array of user custom decks `[{id,name,pairs}]` |
| `keypadQuest_activeDeckIds` | keypad-quest | JSON string | Array of selected deck IDs (built-in + custom) |
| `keypadQuest_inputMode` | keypad-quest | `'scroll'`\|`'predict'`\|`'keyboard'` | Last used T9 input mode |
| `keypadQuest_muted` | keypad-quest | `'true'`\|`'false'` | Sound effects off (on until the player turns them off) |
| `riverRun_autoPlay` | river-run | `'true'`\|`'false'` | The boat steers itself (mirrored in the inline script's `autoPlay` var). Other games' `*_autoPlay`, `*_autoPlaySpeed`, `*_revealHands` and `*_autoRestart` keys are left over from before v131: nothing reads them, and Clear all game data removes them |
| `riverRun_autoFire` | river-run | `'true'`\|`'false'` | The boat shoots by itself; off by default |
| `riverRun_fireSide` | river-run | `'left'`\|`'right'` | Which end of the bar has Fire |
| `riverRun_aimCross` | river-run | `'true'`\|`'false'` | The aim cross in VR; on by default |
| `riverRun_sawAim` | river-run | `'true'` | The cross has been explained once |
| `riverRun_invertDrag` | river-run | `'true'`\|`'false'` | Reverses touch drag and arrow keys. Replaced `riverRun_invertControls` on 2026-12-27, when the default direction was corrected; the old key is ignored |
| `muted` | river-run | `'true'`\|`'false'` | Audio mute state (unnamespaced — legacy) |
| `lastPlayed_astroSalon` | astro-salon | timestamp (ms) | Set on session start |
| `astroSalon_lang` | astro-salon | `'en'`\|`'ru'` | UI language; applies live, default `'en'` |
| `astroSalon_muted` | astro-salon | `'true'`\|`'false'` | Sound effects off (on until the player turns them off) |
| `pachinkoBazaar_muted` | pachinko-bazaar | `'true'`\|`'false'` | Sound effects off (on until the player turns them off) |
| `astroSalon_mySign` | astro-salon | integer string (0-11) | Sign picked for the daily horoscope |
| `astroSalon_lessons` | astro-salon | JSON array of lesson ids | Lessons finished (`lessons.js`); don't rename an id |
| `astroSalon_birth` | astro-salon | JSON `{date, time, city}` | The player's own birthday, for My chart. Stays on this device: never exported, never sent |
| `astroSalon_bestStars` | astro-salon | integer string | Best salon-session star total |
| `astroSalon_bestStarsChart` | astro-salon | integer string | Best chart-reading star total |
| `lastPlayed_pachinkoBazaar` | pachinko-bazaar | timestamp (ms) | Set on session start |
| `bestScore_pachinkoBazaar` | pachinko-bazaar | integer string | Highest run score |
| `lastPlayed_blackHoleInOne` | black-hole-in-one | timestamp (ms) | Set on session start |
| `blackHoleInOne_bestRound` | black-hole-in-one | integer string | Best 9-hole round total vs par — 0 and negatives are valid and better; don't gate on `> 0` |
| `blackHoleInOne_mode` | black-hole-in-one | `'endless'` | Last chosen mode (9-Hole Round was removed 2026-07-16) |
| `blackHoleInOne_muted` | black-hole-in-one | `'true'`\|`'false'` | Sound effects off/on (default on) |
| `blackHoleInOne_stardust` | black-hole-in-one | integer string | Explore stardust balance |
| `blackHoleInOne_upgrades` | black-hole-in-one | JSON | Town Shop upgrades |
| `blackHoleInOne_inventory` | black-hole-in-one | JSON `{ [itemKey]: { owned, enabled } }` | Item toggles (INV-1), Explore only |
| `blackHoleInOne_myMaps` | black-hole-in-one | JSON | Maps saved in Map Maker |
| `blackHoleInOne_exploreHome` | black-hole-in-one | JSON `{blackHoleId,bhX,bhY,x,y}`\|`null` | Explore only (OW-3): Return Portal bookmark — which seeded black hole warped you to Town and the exact spot you came from |
| `blackHoleInOne_glossarySeen` | black-hole-in-one | JSON `{[key]: boolean}` | MM-18: per-object/mechanic/modifier "seen" flags backing the ☰ Menu's 📖 Glossary tab |
| `lastPlayed_mazeWarden` | maze-warden | timestamp (ms) | Set on session start |
| `mazeWarden_bestWave` | maze-warden | integer string | Highest wave reached across runs |
| `mazeWarden_meta` | maze-warden | JSON `{essence, deepPockets, fortifiedCore, cheapWalls, overcharge, reinforcedWalls, thirdTower}` | Meta-progression tree state, persists across runs |
| `mazeWarden_speed` | maze-warden | integer string (0-3) | Simulation speed toggle index (0.5x/1x/2x/3x) |
| `mazeWarden_muted` | maze-warden | `'true'`\|`'false'` | Sound effects off (on until the player turns them off) |
| `lineUp_save`, `dropMerge_save`, `blockFall_save` | Line Up, Drop & Merge, Block Fall | JSON | The board in play; the game starts from the higher of its count and the key below |
| `lineUp_weeks`, `dropMerge_weeks`, `blockFall_weeks` | same three | JSON | `{ week: levels finished }`, weeks counted from 2026-12-28; never reset |
| `lineUp_level` | Line Up | integer | The level you are on, from 1 |
| `dropMerge_made` | Drop & Merge | integer | Biggest pieces ever made |
| `blockFall_rows` | Block Fall | integer | Rows and columns ever cleared |
| `lastPlayed_lineUp`, `lastPlayed_dropMerge`, `lastPlayed_blockFall` | same three | timestamp | Set at the first tap |
| `lamplighter_best` | Lamplighter | JSON `{[place]: 1-3}` | The most lanterns left in each place |
| `lamplighter_hands` | Lamplighter | `'two'`\|`'one'` | Hands on a touch screen, and in VR |
| `lamplighter_muted` | Lamplighter | `'true'`\|`'false'` | Sound effects off; off too while the key is missing |
| `lastPlayed_lamplighter` | Lamplighter | timestamp | Set when a game starts |

## Mobile-First Patterns

All games must work on phone, tablet, and desktop. Key patterns used across the codebase:

- **Pointer events** (`pointerdown`, `pointermove`, `pointerup`) not mouse/touch events — handles both input types uniformly
- **`touch-action: none`** on game canvases/grids to prevent scroll hijacking
- **CSS custom properties** with `@media` breakpoints for responsive sizing
- **`position: fixed`** for full-screen overlays (game over, start screen) so they stay anchored on mobile scroll
- **44px minimum tap targets** for buttons
- **Dark mode** via `body.dark-mode` class + CSS custom properties; `settings.js` owns the toggle and the localStorage key
- **No zooming by itself** — every page's viewport tag says `user-scalable=no`, or an iPhone zooms in on a text box and stays there. It also does that when a page is wider than the screen, so nothing may push a page sideways, a text box that opens included. `shared/settings.css` turns off the double-tap zoom. `tests/page-zoom.test.mjs` and the e2e test "no page is wider than a phone" check it
- **`data-hold`** on what a finger holds, drags or taps fast (a canvas, Jump, a stick): an iPhone shows its text magnifier there otherwise, whatever `user-select` says. `shared/settings.js` cancels the touch, so no `click` or `:active` follows: act on `pointerdown`, and style `[data-hold="down"]`. Never on a text box, or on anything that scrolls
- **iOS Safari viewport fix** — use `height: 100dvh` (dynamic viewport) with `height: 100vh` as fallback; add `viewport-fit=cover` to the meta viewport tag to enable `env(safe-area-inset-bottom)`; subtract the safe area from heights that need to stay above the home indicator
- **Installed on Android** — Chrome can report `100dvh` taller than the space an installed app gets, so whatever sits at the bottom is cut off (seen on Yev's Pixel, p0-20). In `display-mode: standalone`, and not on iOS, size the page with `height: 100%` from `html` down. Closing and reopening the app sets it off. `games/durak/style.css` has the pattern, confirmed on the Pixel; every game that sizes itself with `100dvh` has it, and an e2e test checks them. A new game needs it too (p1-86)
- **iOS PWA bfcache** — when users navigate back on iOS (browser or home-screen app), `DOMContentLoaded` does not re-fire; listen to `pageshow` with `event.persisted === true` to refresh dynamic content
- **iOS PWA standalone safe areas** — in home-screen-app mode, iOS paints the notch and home-indicator strips with the **`html` element's** background, not `body`'s. A `body { background: ... }` with `height: 100dvh` leaves those strips white. Pattern: give `html` a themed background that tracks the active theme (e.g. `html { background: #070b08 } html:has(body:not(.dark-mode)) { background: #8ba994 }`); add `<meta name="apple-mobile-web-app-capable" content="yes">`, `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`, and a `<meta name="theme-color">` that a `MutationObserver` on `document.body.class` keeps in sync with the in-app light/dark toggle (shared `settings.js` doesn't fire a theme-change event). Pad the top-level layout with `env(safe-area-inset-top)` / `env(safe-area-inset-bottom)` so content clears the translucent status bar, and include the insets in any fixed-position per-game UI (e.g. `top: calc(env(safe-area-inset-top) + 6px)` on the gear override). `games/durak/` is the reference implementation.
- **Canvas size zero bug** — `canvas.clientWidth/Height` can be 0 before CSS layout completes. This happens on mobile AND on fast local dev servers (JS modules load near-instantly, before the browser finishes layout; GitHub Pages network latency hides the issue). Pattern: guard with `if (rect.width <= 0 || rect.height <= 0) return;`, then in `init()` retry once via `requestAnimationFrame` if `state.W === 0` after the first call — e.g. `resizeCanvas(); if (state.W === 0) requestAnimationFrame(() => resizeCanvas());`
- **Horizontally-scrollable rows** (card hands, carousels) need four things working together so trackpad/touch edge-swipes don't trigger browser back/forward: (1) `overflow-x: auto` with `overscroll-behavior-x: contain` to stop scroll-chaining to the browser; (2) `touch-action: pan-x` on the row so iOS/Android treat horizontal pans as local scroll instead of navigation; (3) `justify-content: safe center` so centered content doesn't cut off the leftmost item when it overflows; (4) a pointer drag-to-scroll handler (with `setPointerCapture`, `cursor: grab/grabbing`, and a wheel→scrollLeft translator so mouse users on laptop can scroll too). When drag-to-scroll is present, move item-selection from `pointerdown` to `pointerup` with a small distance threshold (~8px) so a tap plays the card but a drag scrolls the hand. See `games/durak/` (`ui.js` `wireHandScroll`, `main.js` `tapStart`) for the reference implementation.

## Three.js Obstacle Arrays

In Three.js games, obstacle arrays store objects of shape `{ mesh, boundingBox }`. Always access position as `obs.mesh.position`, **never** `obs.position` — that is undefined and will throw at runtime.

## Adding a New Game

1. Create `games/<game-name>/` with `index.html`, `style.css`, and ES module files (`main.js` + supporting modules)
2. Add a card to root `index.html` with `href="games/<game-name>/"` (**trailing slash, not** `index.html`) and `id` matching `lastPlayed_<id>` key
3. Add a cabinet in the 3D town: a place in `CABINETS` in `shared/3d/town.js` and a row in `shared/3d/games.js`. `npm test` fails while an arcade game has none. It then also plays in VR, on the town's big screen: load `settings.js` before any classic script that asks for frames
4. Include `shared/utils.js` (if needed) and `shared/settings.js` with `data-gallery-depth="2"`
5. Add `localStorage.setItem('lastPlayed_<id>', Date.now())` at session start
6. Add `settingsOpened` / `settingsClosed` pause/resume listeners
7. Add the `lastPlayed_<id>` entry to *localStorage Keys* above, and a row to *Games* here and in root `CLAUDE.md`; then run `node scripts/generate-context-docs.js`

**Why trailing slash?** `npx serve` redirects `foo/index.html` → `foo/index` → `foo` (no trailing slash). At a URL without a trailing slash the browser treats the last segment as a filename, so relative assets (`style.css`, `main.js`) resolve from the parent directory and 404. Using `href="games/foo/"` serves directly as 200. GitHub Pages handles directory URLs the same way.
