<!-- AUTO-GENERATED from CLAUDE.md by scripts/generate-context-docs.js — DO NOT EDIT DIRECTLY. Edit CLAUDE.md (and context-src/gemini-overrides.md for Gemini-specific sections) instead. -->

# Kameko Studio — Gemini Context

## Where Things Live

This repository is the whole studio — code, planning, decisions and the agent workflows — built in public. Nothing depends on files outside it, and everything committed is public and permanent (see *Public repo* under Working agreements).

| What | Where |
|---|---|
| The map of all of it | `docs/README.md` — the Studio Dashboard (games by tier, open questionnaires, steering); the Obsidian home note |
| What's next | `docs/roadmap.md` — open items by tier; shipped history in `docs/archive/roadmap-history.md` |
| Decisions waiting on Yevster | `docs/questionnaires/` — one file per open decision; consumed ones move to `docs/archive/questionnaires/` |
| Playtest verdicts | `docs/playtest-log.md` — newest first; the strongest steering input |
| Per-game design | `docs/games/<slug>/` — `README.md` (what it is, decisions and why), `ideas.md` (idea inbox), `plans/` (build plans) |
| Studio-wide direction | `docs/brief.md` (taste brief), `docs/mission.md`, `docs/planning/` |
| Shadow Studio | `studio/` (the realm), `docs/studio/` (its handbook), `docs/studio/steering/` — `next.md` (the step due), `restart.md` (the restart brief: **tabled since 2026-09-25**), `direction.md` (the epic and its budget), `backlog.md` (ordered work), board, handoff, inbox, open questions |
| Agent workflows | `.claude/skills/` — see *Skills* under AI Workflow |

## What This Project Is

Kameko Studio is a one-person web game studio. All games are mobile-first progressive web apps built with vanilla HTML, CSS, and JavaScript — no frameworks, no backend, no build step. Everything is static files deployed on GitHub Pages at https://yevrap.github.io/KamekoStudio/.

The studio is a solo creative project with serious engineering habits: version control, clean code, documented decisions. Pace is roughly one hour per day. The games are made for Yevster's own play; nothing is aimed at children.

See `docs/mission.md` for the full studio philosophy.

## Stack Constraints

- **Vanilla JS only** — no React, Vue, or other frameworks unless complexity demands it
- **No backend, no database** — all data lives in the browser (localStorage, IndexedDB)
- **No build step** — source files are served directly; no bundlers or transpilers
- **Three.js (CDN)** is acceptable for 3D games; currently loaded from cdnjs r128
- **No Tailwind** — `index.html` was redesigned with plain CSS custom properties; Tailwind is no longer used anywhere
- **GitHub Pages hosting** — everything must work as static files

## Project Structure

```
index.html          — Main arcade dashboard (dark arcade theme, custom CSS)
3d.html             — 3D interactive landing page (Three.js), links to all games; the River Run portal opens the studio fork (studio/games/river-run/)
shared/
  settings.js       — Global settings panel + token system (included in every page)
  music.js          — Music player in the ☰ drawer (loaded by settings.js on every page outside studio/); songs in shared/music/
  utils.js          — Pure utility functions (tested; loaded by keypad-quest)
tests/
  keypad-quest.test.js      — Unit tests for shared/utils.js (node --test tests/)
  durak.test.mjs            — Unit tests for games/durak/ pure rules (constants, state, gameplay, AI pacing, field layout)
  durak-alchemist.test.mjs  — Unit tests for games/durak-alchemist/ pure rules (gridLogic, combatLogic, constants)
  tysiacha.test.mjs         — Unit tests for games/tysiacha/ pure rules (constants, state, gameplay)
  README.md                 — How to run tests
GEMINI.md           — This file
README.md           — GitHub Pages URL
.claude/skills/     — Agent workflows: ship, fix, triage, refine, improve, new-game, studio-*
.claude/workflows/  — Saved multi-agent workflows: studio-sprint ("run the studio")
.github/workflows/  — CI: npm test + smoke on every pull request and push to main
.agents/skills      — Symlink to .claude/skills (Antigravity discovers skills here)
docs/               — Planning, decisions and design docs (see docs/CLAUDE.md and "Where Things Live")
studio/             — Shadow Studio's experimental realm (handbook: docs/studio/)
drafts/             — WIP files not yet in production (see drafts/CLAUDE.md)
  arcadeHome.html   — Alternate arcade home, not yet linked
games/              — One subdirectory per game (see games/CLAUDE.md)
  blob-zapper/      — index.html + style.css + ES modules (constants/state/gameplay/main.js)
  durak-alchemist/  — index.html + style.css + ES modules (constants/state/gridLogic/combatLogic/ui/main.js)
  durak/            — index.html + style.css + ES modules (constants/state/gameplay/ai/cards/layout/ui/main.js)
  durak-dungeon/    — index.html + style.css + ES modules (constants/state/ui/gameplay/main.js)
  durak-tactics/    — index.html + style.css + ES modules (constants/state/gameplay/main.js)
  hidden-object/    — index.html + style.css + ES modules (constants/state/gameplay/main.js)
  keypad-quest/     — index.html + style.css + ES modules (constants/state/fx/deck-manager/rendering/gameplay/input/main.js)
  materials-run/    — index.html + style.css + ES modules (constants/state/gameplay/main.js)
  tysiacha/         — index.html + style.css + ES modules (constants/state/gameplay/ai/ui/main.js)
  river-run/
  astro-salon/      — index.html + style.css + ES modules (constants/i18n/content/state/gameplay/ui/main.js)
  pachinko-bazaar/  — index.html + style.css + ES modules (constants/state/gameplay/main.js)
  black-hole-in-one/ — index.html + style.css + ES modules (constants/state/physics/gameplay/sfx/ui/main.js)
  maze-warden/      — index.html + style.css + ES modules (constants/state/gameplay/main.js)
```

**Per-game file convention:** Modern games use **Native ES Modules** (`type="module"`) split by concern — `constants.js`, `state.js`, `ui.js` (or equivalent), `gameplay.js`, `main.js`. See `games/CLAUDE.md` for the full file table and rationale. `games/durak-dungeon/` is the reference implementation. Older single-file `game.js` games are acceptable until they grow unwieldy; they are candidates for the module split when they exceed ~800 lines. Classic `<script>` tags (no `type="module"`) remain correct for `shared/settings.js` and `shared/utils.js`.

**Local testing note:** `type="module"` requires HTTP, not `file://`. Use `npx serve .` from the project root or VS Code Live Server.

## Games

| Directory | Title | Renderer | Notes |
|-----------|-------|----------|-------|
| `games/materials-run/` | Grid Step Game — Pin Movement | DOM/CSS grid | Tap to place movement pins; physics with material types. Score and survival modes. |
| `games/hidden-object/` | Hidden Object Game | DOM | Emoji-finding challenge. Mobile-vertical layout. |
| `games/keypad-quest/` | Keypad Quest | Canvas 2D | T9 tower defense: answer flashcard questions to place towers. Circular enemy path, multiple named decks, deck import/export. Saves `keypadQuestHighWave`. |
| `games/river-run/` | River Runner 3D | Three.js | **Forked 2026-09-22 — two builds.** The 🎮 gallery (`index.html`) opens this arcade build; the 3D page's River Run portal opens the Shadow Studio fork at `studio/games/river-run/`, which keeps its own `studio_riverRun_*` saves and never touches the keys below. Feature work now happens in the fork (studio backlog, `docs/studio/steering/backlog.md`); this build gets bug fixes only, and a better fork returns here only through `studio-promote`. 3D obstacle-dodging river runner. Watch Mode (▶ Watch on start screen; auto-avoid + auto-shoot while watching) + invert-drag setting. Note: the inline script runs before `shared/settings.js`, so `KamekoSettings` registration is deferred to `DOMContentLoaded`. Saves `riverRunHighScore`. |
| `games/blob-zapper/` | Blob Zapper (internally: Lava Plasma Flow) | Canvas 2D | **Lab** (shelved from the gallery 2026-07-15, Yev's call; controls rework p1-31 still open). Push blobs with electricity. Saves `blobZapperHighScore`. |
| `games/durak-alchemist/` | Durak Alchemist | DOM/CSS grid | **Lab** (shelved from the gallery 2026-07-12, p1-29). Grid-based puzzle game using Durak card mechanics. Place cards on a grid to trigger chain reactions. Saves `alchemistHighScore`. |
| `games/durak/` | Durak | DOM | Classic Russian card game for 2–6 players. Modes: vs Computer (1 human + 2–5 AI) or Hot-seat (2–6 humans sharing a device, with a pass-device cover at 3+ players). Classic multi-player rules: throw-ins only from the two seats adjacent to the defender, 6-card attack cap, pile-on during the defender's take, ordered end-of-bout draws (attacker → contributors → defender), elimination when hand and deck are both empty. The player holding the lowest dealt trump attacks first (seat 0 if nobody holds one; p1-57). Last player holding cards is the Durak. |
| `games/durak-dungeon/` | Durak Dungeon | DOM | **Lab** (shelved from the gallery 2026-07-12, p1-29). Roguelike dungeon crawler using Durak card mechanics. Defend against enemy attacks using Durak rules, then counter-attack to deal damage. 20-floor run with relics (15 types), shops, enhanced cards (burning/armored/vampiric/lucky), boss mutations. Seeded runs for async multiplayer via URL. |
| `games/durak-tactics/` | Durak Tactics | DOM | **Lab** (shelved from the gallery 2026-07-12, p1-29). Turn-based grid tactics using Durak card mechanics. Place cards as units on a 5×4 grid to battle enemy units. Campaign map with battles, shops, events, and bosses. Draft cards and spend gold between encounters. |
| `games/tysiacha/` | Tysiacha | DOM | Classic trick-taking card game — bid, declare marriages, race to 1000. Built-in interactive coach, full English/Russian toggle (i18n.js string table), AI difficulty levels, renamable players, synthesized sound effects (sfx.js). Saves `tysiachaHighScore`. |
| `games/astro-salon/` | Astro Salon | DOM/SVG | Astrology teaching game, two session types chosen at start. **Salon:** five of the twelve zodiac signs visit in disguise, guessed on an SVG zodiac wheel (read-then-confirm: tap previews the sign big in the hub, tap again commits), then answer one follow-up each (element, modality, ruling planet, opposite sign, or element compatibility). **Chart Reading** (Sprint 2, 2026-07-15): four returning guests — place each one's rising sign from the simplified sunrise rule (sun sign rises at sunrise, +1 sign per 2 h), then answer three whole-sign house questions; the 12 houses are dealt exactly once per session. Full EN/RU. ✨ Daily horoscope (date+sign+`YEAR_THEME.version` seeded, deterministic; the year theme names the year's arc and the end-screen fortune quotes the day's theme). Promoted from `drafts/astro-salon` 2026-07-14. Saves `astroSalon_bestStars`, `astroSalon_bestStarsChart`. |
| `games/pachinko-bazaar/` | Pachinko Bazaar | Canvas 2D | Peglin-style pachinko roguelike: drop orbs through the pegs, beat escalating quotas, buy items (Ghost Orb, Peg Upgrader) at the bazaar between rounds. Web-audio synthesis, screen shake/slow-mo juice. Promoted from `drafts/pachinko-bazaar` 2026-07-14. Saves `bestScore_pachinkoBazaar`. |
| `games/black-hole-in-one/` | Black Hole in One | Canvas 2D | Flick golf across pocket planetary systems: drag-release flings a comet, planet gravity bends every shot, planets double as landable fairways (soft-catch landings make deliberate hops stick), the cup is a black hole with a capture spiral; repulsor pulsars from hole 6. Three modes — ♾ Endless, 🌌 Explore, 🔨 Map Maker (built-in level editor with URL sharing); 9-Hole Round mode was removed 2026-07-16. Endless and Explore both run on fuel/hazard survival mechanics (mines, gravity traps, moving asteroids); running out of fuel strands you in place (restart button pulses) rather than auto-towing home. World is a responsive 200×200 space with camera follow, not a fixed letterboxed course. Explore adds a stardust economy (Town Shop upgrades: Fuel Tank/Siphon/Sensor) and a 🎒 Inventory testbed of togglable mechanics, incl. a 🚀 Thruster that replaces flicking with direct WASD/stick-driven flight and a 🧲 Orbit Magnet (ON by default, ORB-1 2026-07-18) that swings the comet into orbit on any close approach — no velocity conditions like golf's strict `orbitCapture()` — with a flick-at-the-planet landing to follow (ORB-2, Orbits & Star Map arc). Rare seeded black holes (OW-3, 2026-07-17) are a second Town entrance alongside the tee rock — flying close warps you to Town with a 🌀 Return Portal (in the Town Shop panel) back to the exact black hole + spot you came from. A `📖 Glossary` tab in the shared ☰ Menu (MM-18, 2026-07-19) doubles as a play guide — objects, mechanics, and inventory modifiers each show "✅ Seen"/"❔ Not yet" as the player actually encounters them in real play (never from Map Maker placement or the decorative boot-background hole). Promoted from `drafts/black-hole-in-one` 2026-07-15. Saves `blackHoleInOne_stardust`, `blackHoleInOne_inventory`, `blackHoleInOne_upgrades`, `blackHoleInOne_myMaps`, `blackHoleInOne_exploreHome`, `blackHoleInOne_glossarySeen`. |
| `games/maze-warden/` | Maze Warden | Canvas 2D | Maze-building tower defense — your towers ARE the walls. Tap an empty cell on an 8×14 grid to build one; enemies always take the shortest currently-open path to the core, so every placement reshapes their route, and a path must always stay open (`wouldSeal()` guarantee, both for spawn and any active enemy). Waves escalate forever (count/HP/speed all scale with wave number, with an iteration-6 breakpoint at wave 37 past which growth accelerates instead of flattening). 💣 Bomber enemies (from wave 6) carry a burning fuse and detonate on nearby towers if not killed in time. ⬡ Upgrades is a permanent meta-progression tree (Essence banked on death, `localStorage`-persisted) — Deep Pockets, Fortified Core, Cheap Walls, Overcharge, Reinforced Walls, and a Volt Coil unlock. Iteration 7's gold sink: each tower placed a run makes the next tower's construction cost ~5% pricier (initial placement only). Promoted from `drafts/maze-warden` 2026-07-21. Saves `mazeWarden_bestWave`, `mazeWarden_meta`, `mazeWarden_speed`. |

## Shared Infrastructure: `shared/settings.js`

Every page includes this script before `</body>`:
```html
<script src="[relative-path]/shared/settings.js" data-gallery-depth="N"></script>
```
- `data-gallery-depth="0"` for root pages (`index.html`, `3d.html`)
- `data-gallery-depth="2"` for games (`games/<name>/index.html`)

**What it provides:**
- Hamburger button (`#settings-hamburger-btn`, ☰) injected fixed top-LEFT on every page; opens a slide-in drawer (`#settings-overlay` > `#settings-panel`)
- Drawer contents, top to bottom: header with 🏠 Home (`#settings-home-link`, always visible, left out on the arcade home itself) → game-specific sections (see the Drawer API below) → quick game switcher (emoji row, current game highlighted) → theme toggle → collapsed `⚙️ App` `<details>` (Developer Mode, Clear All Game Data, App Version, Check for Updates)
- Dispatches `window` events: `settingsOpened` / `settingsClosed` — games listen to these to pause/resume ONLY (never to inject or remove sections; the drawer owns section lifecycle)
- Dark mode: `localStorage` key `theme` = `'dark'` | `'light'`, applied as `body.dark-mode` class

**Music player (`shared/music.js`):** the drawer's Music section: a song list with play/pause, position and volume, separate from every game's own sound effects and mute. To add a song, put a 160 kbps MP3 in `shared/music/` and add a line to `SONGS`. Each page is a new document, so the song, position and on/off state are saved and the next page resumes them, on the first tap where the browser blocks autoplay. It pauses while the page is hidden. A game with its own background tune should stay quiet while `window.KamekoMusic?.isPlaying()` (River Run does). iOS ignores volume set by a page, so the slider is left out there.

**Developer Mode:**
Inside the drawer's `⚙️ App` disclosure. When enabled it adds a blue glow to the hamburger button and shows a "Clear All Game Data" button (removes every known game/settings `localStorage` key — the list plus dynamic-suffix prefixes lives in `clearAllGameData`; keep it in sync when adding keys).

**Drawer API — per-game sections (`window.KamekoSettings`):** register once at boot; sections are re-rendered from scratch on EVERY drawer open, so control values always reflect live game state. Do NOT remove sections on `settingsClosed`.
```js
window.KamekoSettings.registerSection('my-game-settings', {
  title: () => t('set.title'),          // string, or function re-evaluated per open
  when:  () => state.phase !== 'menu',  // optional — section is hidden when false
  render: function (container) {        // rebuild controls; read live state here
    container.innerHTML = '…';
    // bind events on the fresh elements
  }
});
// window.KamekoSettings.openDrawer() / .closeDrawer() are also available.
```
**Row builders (`window.KamekoSettings.ui`)** — use these instead of hand-styled controls so every drawer reads the same: `ui.group([rows])` (a card of rows; falsy entries skipped), `ui.toggle({ label, hint?, checked, onChange(on), id? })` (the whole row is the tap target) and `ui.segmented({ label, hint?, options: [{value, label}], value, onChange(value) })`. Anything on/off is a `toggle` — never a button whose label flips ("Turn on…"), which can't show the current state. `games/durak/main.js` is the reference.
**Watch Mode sections (`registerWatchSection(gamePrefix, opts)`):** renders the shared speed/reveal/auto-restart controls plus a ▶ Watch / Take Over–Stop toggle that flips `<gamePrefix>_autoPlay` in localStorage. Each control is opt-out via `opts`: `hasSpeed:false` (river-run), `hasRevealHands` is opt-*in* (defaults off; durak/tysiacha pass `true`), `hasAutoRestart:false` (keypad-quest, river-run — no discrete game-over to loop, so the switch would be dead; b-26). Games that re-read `<gamePrefix>_autoPlay` every frame (materials-run, blob-zapper, durak) need nothing else; games that mirror it in live state (keypad-quest `state.autoPlay`, river-run's `autoPlay` var) MUST pass `onStart`/`onStop` callbacks to sync it — localStorage writes alone are invisible to them (this exact gap shipped as a bug on 2026-07-12). A game whose auto-typist fires synthetic DOM events must gate its manual-takeover abort on `event.isTrusted` so autoplay can't cancel itself. The section leads with the ▶ Watch / Take Over button; the options fold under "Watch options" until the game is being watched (p1-54).

Conventions: quick actions first (`.settings-btn` buttons — rules, game log, "new match…"; two short ones can share a `.settings-row-pair` with `.settings-btn compact`), then on/off play aids you flip mid-game as `ui.toggle` rows (coach hints, Durak's show-playable), then a "Game Settings" section with **instant-apply, persisted** controls only, and a destructive in-match action (end round) last as `.settings-danger-btn quiet`. Match-scoped choices (names, rules, target score) belong on the game's own setup/new-match screen, not in the drawer — see `games/durak/` (start overlay) and `games/tysiacha/` (`#setup` overlay) for the reference pattern. `games/keypad-quest/main.js` shows a `when()`-gated stats section.

**Hamburger positioning:** injected as `position:fixed; top:15px; left:15px` (44×44). Games with a top header bar may override `#settings-hamburger-btn` in their CSS to align it within the header (add left padding to the header so content doesn't slide under it), including `env(safe-area-inset-top)` on iOS-styled games. Nothing readable or tappable may sit under the button at 390px: a page that keeps the default position leaves the first 70px of its top bar free. `npm run e2e` checks every gallery page.



## localStorage Keys Reference

| Key | Owner | Type | Notes |
|-----|-------|------|-------|
| `theme` | settings.js | `'dark'`\|`'light'` | Default `'dark'` |

| `music_song` | music.js | string | File name of the chosen song |
| `music_on` | music.js | `'true'`\|`'false'` | Whether music plays; the next page resumes it |
| `music_position` | music.js | number string | Seconds into the song |
| `music_volume` | music.js | number string (0-1) | Music only; default 0.8 |
| `devMode` | settings.js | `'true'`\|`'false'` | Enables developer tools in settings panel |
| `lastPlayed_hiddenObject` | hidden-object | timestamp (ms) | Set on session start |
| `lastPlayed_materialsRun` | materials-run | timestamp (ms) | Set on session start |
| `lastPlayed_keypadQuest` | keypad-quest | timestamp (ms) | Set on session start |
| `lastPlayed_riverRun` | river-run | timestamp (ms) | Set on session start |
| `lastPlayed_blobZapper` | blob-zapper | timestamp (ms) | Set on session start |
| `blobZapperHighScore` | blob-zapper | integer string | Highest combo-scoring run |
| `lastPlayed_durak` | durak | timestamp (ms) | Set on session start |
| `durak_mode` | durak | `'ai'`\|`'hotseat'` | Game mode: vs Computer or Hot-seat (shared device) |
| `durak_playerCount` | durak | integer string (2–6) | Table size for the next new game |
| `durak_difficulty` | durak | `'easy'`\|`'normal'`\|`'hard'` | AI decision logic variance |
| `durak_name_ai_[seat]` | durak | string | User-customized name for VS Computer mode seats |
| `durak_name_hotseat_[seat]` | durak | string | User-customized name for Hot-seat mode seats |
| `durak_coach` | durak | `'true'`\|`'false'` | Coach hints on/off (☰ → Play Aids switch) |
| `durak_showPlayable` | durak | `'true'`\|`'false'` | Dim cards you can't play on your turn (☰ → Play Aids switch); unset = on |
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
| `tysiacha_autoPlay` | tysiacha | `'true'`\|`'false'` | Watch Mode on/off |
| `tysiacha_autoPlaySpeed` | tysiacha | `'slow'`\|`'normal'`\|`'fast'` | Watch Mode speed (replaced `tysiacha_fastForward`) |
| `tysiacha_revealHands` | tysiacha | `'true'`\|`'false'` | Reveal all hands while watching |
| `tysiacha_autoRestart` | tysiacha | `'true'`\|`'false'` | Auto-start next match |
| `durak_autoPlay` | durak | `'true'`\|`'false'` | Watch Mode on/off |
| `durak_autoPlaySpeed` | durak | `'slow'`\|`'normal'`\|`'fast'` | Watch Mode speed |
| `durak_revealHands` | durak | `'true'`\|`'false'` | Reveal all hands while watching |
| `durak_autoRestart` | durak | `'true'`\|`'false'` | Auto-start next match |
| `materialsRun_autoPlay` | materials-run | `'true'`\|`'false'` | Watch Mode on/off |
| `materialsRun_autoRestart` | materials-run | `'true'`\|`'false'` | Auto-restart after game over |
| `blobZapper_autoPlay` | blob-zapper | `'true'`\|`'false'` | Watch Mode on/off |
| `blobZapper_autoRestart` | blob-zapper | `'true'`\|`'false'` | Auto-restart after game over |
| `gridGameTopScoreScore` | materials-run | integer string | Score mode high score |
| `gridGameTopScoreSurvival` | materials-run | integer string | Survival mode high score |
| `riverRunHighScore` | river-run | integer string | Points high score |
| `keypadQuestHighWave` | keypad-quest | integer string | Highest wave reached |
| `keypadQuestBestTime_N` | keypad-quest | integer string | Best clear time in ms for wave N |
| `keypadQuestCheckpoint` | keypad-quest | JSON string | Wave/tower state at last 5-wave checkpoint |
| `keypadQuest_decks` | keypad-quest | JSON string | Array of user custom decks `[{id,name,pairs}]` |
| `keypadQuest_activeDeckIds` | keypad-quest | JSON string | Array of selected deck IDs (built-in + custom) |
| `keypadQuest_inputMode` | keypad-quest | `'scroll'`\|`'predict'`\|`'keyboard'` | Last used T9 input mode |
| `keypadQuest_autoPlay` | keypad-quest | `'true'`\|`'false'` | Watch Mode on/off (mirrored in `state.autoPlay` — the drawer's watch section syncs it via `onStart`/`onStop`) |
| `keypadQuest_autoPlaySpeed` | keypad-quest | `'slow'`\|`'normal'`\|`'fast'` | Watch Mode typing speed |
| `riverRun_autoPlay` | river-run | `'true'`\|`'false'` | Watch Mode on/off (mirrored in the inline script's `autoPlay` var) |
| `riverRun_invertControls` | river-run | `'true'`\|`'false'` | Per-game option |
| `muted` | river-run | `'true'`\|`'false'` | Audio mute state (unnamespaced — legacy) |
| `lastPlayed_astroSalon` | astro-salon | timestamp (ms) | Set on session start |
| `astroSalon_lang` | astro-salon | `'en'`\|`'ru'` | UI language; applies live, default `'en'` |
| `astroSalon_mySign` | astro-salon | integer string (0-11) | Sign picked for the daily horoscope |
| `astroSalon_bestStars` | astro-salon | integer string | Best salon-session star total |
| `astroSalon_bestStarsChart` | astro-salon | integer string | Best chart-reading star total |
| `lastPlayed_pachinkoBazaar` | pachinko-bazaar | timestamp (ms) | Set on session start |
| `bestScore_pachinkoBazaar` | pachinko-bazaar | integer string | Highest run score |
| `lastPlayed_blackHoleInOne` | black-hole-in-one | timestamp (ms) | Set on session start |
| `blackHoleInOne_bestRound` | black-hole-in-one | integer string | Best 9-hole round total vs par — 0 and negatives are valid and better; don't gate on `> 0` |
| `blackHoleInOne_mode` | black-hole-in-one | `'endless'`\|`'round'` | Last chosen mode, preselected on next visit |
| `blackHoleInOne_muted` | black-hole-in-one | `'true'`\|`'false'` | Sound effects off/on (default on) |
| `blackHoleInOne_exploreHome` | black-hole-in-one | JSON `{blackHoleId,bhX,bhY,x,y}`\|`null` | Explore only (OW-3): Return Portal bookmark — which seeded black hole warped you to Town and the exact spot you came from |
| `blackHoleInOne_glossarySeen` | black-hole-in-one | JSON `{[key]: boolean}` | MM-18: per-object/mechanic/modifier "seen" flags backing the ☰ Menu's 📖 Glossary tab |
| `lastPlayed_mazeWarden` | maze-warden | timestamp (ms) | Set on session start |
| `mazeWarden_bestWave` | maze-warden | integer string | Highest wave reached across runs |
| `mazeWarden_meta` | maze-warden | JSON `{essence, deepPockets, fortifiedCore, cheapWalls, overcharge, reinforcedWalls, thirdTower}` | Meta-progression tree state, persists across runs |
| `mazeWarden_speed` | maze-warden | integer string (0-3) | Simulation speed toggle index (0.5x/1x/2x/3x) |

## Mobile-First Patterns

All games must work on phone, tablet, and desktop. Key patterns used across the codebase:

- **Pointer events** (`pointerdown`, `pointermove`, `pointerup`) not mouse/touch events — handles both input types uniformly
- **`touch-action: none`** on game canvases/grids to prevent scroll hijacking
- **CSS custom properties** with `@media` breakpoints for responsive sizing
- **`position: fixed`** for full-screen overlays (game over, start screen) so they stay anchored on mobile scroll
- **44px minimum tap targets** for buttons
- **Dark mode** via `body.dark-mode` class + CSS custom properties; `settings.js` owns the toggle and the localStorage key
- **iOS Safari viewport fix** — use `height: 100dvh` (dynamic viewport) with `height: 100vh` as fallback; add `viewport-fit=cover` to the meta viewport tag to enable `env(safe-area-inset-bottom)`; subtract the safe area from heights that need to stay above the home indicator
- **iOS PWA bfcache** — when users navigate back on iOS (browser or home-screen app), `DOMContentLoaded` does not re-fire; listen to `pageshow` with `event.persisted === true` to refresh dynamic content
- **iOS PWA standalone safe areas** — in home-screen-app mode, iOS paints the notch and home-indicator strips with the **`html` element's** background, not `body`'s. A `body { background: ... }` with `height: 100dvh` leaves those strips white. Pattern: give `html` a themed background that tracks the active theme (e.g. `html { background: #070b08 } html:has(body:not(.dark-mode)) { background: #8ba994 }`); add `<meta name="apple-mobile-web-app-capable" content="yes">`, `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`, and a `<meta name="theme-color">` that a `MutationObserver` on `document.body.class` keeps in sync with the in-app light/dark toggle (shared `settings.js` doesn't fire a theme-change event). Pad the top-level layout with `env(safe-area-inset-top)` / `env(safe-area-inset-bottom)` so content clears the translucent status bar, and include the insets in any fixed-position per-game UI (e.g. `top: calc(env(safe-area-inset-top) + 6px)` on the gear override). `games/durak/` is the reference implementation.
- **Canvas size zero bug** — `canvas.clientWidth/Height` can be 0 before CSS layout completes. This happens on mobile AND on fast local dev servers (JS modules load near-instantly, before the browser finishes layout; GitHub Pages network latency hides the issue). Pattern: guard with `if (rect.width <= 0 || rect.height <= 0) return;`, then in `init()` retry once via `requestAnimationFrame` if `state.W === 0` after the first call — e.g. `resizeCanvas(); if (state.W === 0) requestAnimationFrame(() => resizeCanvas());`
- **Horizontally-scrollable rows** (card hands, carousels) need four things working together so trackpad/touch edge-swipes don't trigger browser back/forward: (1) `overflow-x: auto` with `overscroll-behavior-x: contain` to stop scroll-chaining to the browser; (2) `touch-action: pan-x` on the row so iOS/Android treat horizontal pans as local scroll instead of navigation; (3) `justify-content: safe center` so centered content doesn't cut off the leftmost item when it overflows; (4) a pointer drag-to-scroll handler (with `setPointerCapture`, `cursor: grab/grabbing`, and a wheel→scrollLeft translator so mouse users on laptop can scroll too). When drag-to-scroll is present, move item-selection from `pointerdown` to `pointerup` with a small distance threshold (~8px) so a tap plays the card but a drag scrolls the hand. See `games/durak/` (`ui.js` `wireHandScroll`, `main.js` `tapStart`) for the reference implementation.

## Keypad Quest — Architecture Notes

Keypad Quest (`games/keypad-quest/`) is the most complex game in the studio. Key patterns to know:

- **Three input modes:** Tap to Spell (T9 scroll-select), T9 Smart (guided per-char typing), Keyboard. Mode persisted in `keypadQuest_inputMode`. The mode selector (`.mode-btn` buttons) lives in the settings panel — injected by `injectInputModeSection()` on `settingsOpened`, removed on `settingsClosed`. Click handling uses document-level delegation; `setInputMode()` updates active state via `querySelectorAll('.mode-btn')`.
- **T9 Smart:** Each key press is validated against the next expected character (`t9pos` integer). Special characters are auto-inserted; leading non-alphanumeric chars are auto-skipped on prompt show. User must press OK to submit when complete.
- **Tap to Spell:** Mirrors T9 Smart — `autoFillScrollSpecials()` appends consecutive specials after each confirmed char. User must press OK to submit when complete.
- **Mode switching preserves input progress:** `setInputMode()` converts typed progress across modes — `t9buf.length` (scroll) / `t9pos` (predict) / alphanumeric char count in `ki.value` (keyboard). Pending scroll char (`t9pend`) is always cleared. `t9timer` (scroll auto-confirm) is cancelled on mode switch.
- **Keyboard mode:** Uses a near-invisible fixed `<input>` (1×1px, opacity 0.01) at viewport center so focusing it never causes scroll/layout shift on mobile. `ki.value` stores **alphanumeric chars only** — the `input` handler strips anything else. Display shows the same answer template as other modes (specials always visible, alphanum positions filled from `ki.value`). On submit, `buildKeyboardAnswer(typed)` reconstructs the full answer by inserting typed chars into the alphanum slots of the template, so users never need to type `(`, `)`, spaces, hyphens, etc. Submit handlers clear `ki.value` **before** calling `submitAnswer(buildKeyboardAnswer(...))`. `showNextPrompt()` also clears `ki.value`.
- **Skip button:** Skips current question, resets streak (no other penalty). Calls `showNextPrompt()`.
- **Circular enemy path:** Enemies travel an ellipse (`pathCX/CY/RX/RY`) by `e.angle` in radians/sec. Slots are in two rings around the ellipse. `pathRX/RY` are derived from available canvas room to prevent top-slot clipping.
- **Built-in decks:** `BUILTIN_DECKS` array, ids `b-capitals`, `b-math`, `b-elements`. Not in localStorage.
- **User decks:** `keypadQuest_decks` — `[{id, name, pairs:[{k,v}]}]`. IDs prefixed `u-`.
- **Active deck selection:** `keypadQuest_activeDeckIds` — array of IDs from built-in + user decks.
- **Deck share/import:** Plain text format (`# Name\nkey: value`). Share links use `?import=<base64-json>` — parsed on `init()`, URL cleaned with `history.replaceState`.
- **Wave flow:** Continuous — `endWave()` calls `startWave(wave+1)` immediately. No summary screen. `startWave` only calls `showNextPrompt()` if `currentPair === null` (i.e. game start / checkpoint resume) — wave transitions never disturb the active question.
- **Settings panel:** On `settingsOpened` during a run, injects input mode selector + "Current Run" stats section above `#dev-mode-section`. Both removed on `settingsClosed`.

## Testing

Pure utility functions in `shared/utils.js`, and pure game-logic modules in `games/durak/` and `games/durak-alchemist/`, are covered by Node.js tests.

**Run:** `node --test tests/` (or `npm test`) — requires Node.js 18+
**Page-load smoke test:** `npm run smoke` (after a one-time `npm install`) — serves the repo locally and loads every page (gallery, 3d, Lab, all game dirs) in headless system Chrome via `puppeteer-core`, failing on any uncaught error at load. Run it before shipping anything that touches boot paths, `shared/settings.js`, or game `index.html` structure — the unit suite runs gameplay headless and cannot catch a page that crashes on load. Override the browser binary with `CHROME_PATH` if needed.
**Browser e2e tests:** `npm run e2e` (`scripts/e2e.mjs`, same puppeteer-core setup as smoke) — drives real clicks in headless Chrome and asserts game behavior: Watch Mode start/stop/take-over (keypad-quest, river-run), Clear All Game Data, and Lab games starting free. Run it whenever touching Watch Mode, the settings drawer, or game start flows. Probing trick for module games: `page.evaluate(() => import('/games/<name>/state.js'))` returns the live state singleton (ES modules are cached by URL); for inline-script games, top-level `let` bindings are directly visible from `evaluate`.
**Coverage:**
- `shared/utils.js` (`keypad-quest.test.js`): `parsePlainText`, `deckToPlainText`, `typeForStreak`, `shuffle`, `lerpHex`
- `games/durak/` (`durak.test.mjs`): constants, state, gameplay rules, AI logic (`_test_aiTurn`)
- `games/durak-alchemist/` (`durak-alchemist.test.mjs`): `gridLogic.js`, `combatLogic.js`, `constants.js`
- `games/tysiacha/` (`tysiacha.test.mjs`): `constants.js`, `state.js`, `gameplay.js`
- Docs links (`docs-links.test.mjs`): every relative link in `docs/` resolves; game design docs and open questionnaires carry the frontmatter schema in `docs/CLAUDE.md`; the Studio Dashboard lists each of them with its current status.
- Repo hygiene (`repo-hygiene.test.mjs`): every tracked markdown file outside `node_modules/` is scanned with the studio's `scanHygiene` patterns — secrets, emails, phone numbers, street addresses, absolute personal paths, cloud-drive paths, note-vault wikilinks. A finding fails `npm test`; a line that must quote a pattern carries the `studio-check:allow` pragma.

Browser-side logic (game loops, DOM state, T9 input state machine) is not unit-tested — verify by running the game in a browser.

## Development Notes

- Each game is self-contained in its own directory — editing one never affects others
- When adding a new game: create `games/<name>/` with `index.html`, `style.css`, and ES module files (`main.js` + supporting modules per `games/GEMINI.md`); add a card to `index.html` and a portal link to `3d.html`; use `href="games/<name>/"` (trailing slash — see below); include `shared/utils.js` (if needed) + `settings.js`; add the `lastPlayed` write; add `settingsOpened`/`settingsClosed` pause/resume listeners
- **Game link trailing slash** — links to games in `index.html` and `3d.html` must use `href="games/<name>/"` with a trailing slash, **not** `href="games/<name>/index.html"`. `npx serve` redirects `foo/index.html` → `foo/index` → `foo` (strips extension then `index`), landing without a trailing slash. At that URL the browser treats `<name>` as a filename, so relative assets (`style.css`, `main.js`) resolve from the wrong directory and 404. Trailing slash avoids the redirect entirely.
- Inline `//` comments inside single-line JS functions comment out everything after them including closing braces — avoid this pattern; it causes silent syntax errors
- Game state in materials-run uses a `gameState` string: `'menu'`, `'playing'`, `'gameover'`, `'won'`
- All scores stored in localStorage; no server-side persistence anywhere
- `obstacles` arrays in Three.js games store `{ mesh, boundingBox }` objects — access position as `obs.mesh.position`, not `obs.position`

## AI Workflow

Kameko Studio is built by AI agents (Claude Code, Antigravity/Gemini) with Yevster as engineering director: he sets direction, answers questionnaires, gives playtest verdicts and reviews results. Agents plan, implement, test, ship and keep the docs current. The workflow is hands-off by design — agents carry work end to end rather than waiting in chat.

### Roadmap

The source of truth for priorities is `docs/roadmap.md`. It has four tiers (P0–P3) plus a Backlog. Items have IDs (e.g. `p1-01`), effort estimates (S/M/L), and a status field (`open`, `🚧 in progress`, `✅`). Shipped rows move to `docs/archive/roadmap-history.md` when the tables get long.

**The roadmap is agent-authored and can be stale.** It is not derived from the code — it's a snapshot someone (human or agent) wrote down, and it drifts whenever work ships without a matching roadmap edit (e.g. a feature lands as a side effect of an unrelated redesign commit). Do not treat an item's `open` status as proof the work doesn't exist yet. This has already happened once: `p1-01` (Durak card animations) sat marked `open` for months after it fully shipped in commit `b663dfa`, because the roadmap was generated fresh without cross-checking existing code and docs. Before planning or implementing *any* roadmap item, verify it against the current codebase first — see "Verification discipline" below.

### Verification discipline

Agents do not have a human's time pressure and can afford to double-check before acting — an extra grep or file read is nearly free, while implementing something that already exists (or duplicating/conflicting with it) burns a full plan → implement → test cycle and erodes trust in the roadmap itself. Default to more verification, not less speed:
- Before implementing a roadmap item, grep the relevant files for the behavior it describes and read that game's row in `games/CLAUDE.md` — it documents shipped subsystems in real detail and often already answers whether the item is done.
- Before *adding* a new item to the roadmap (via the `improve` or `refine` skill, or otherwise), do the same check in the other direction: confirm the gap is real in the code, not just plausible from a title or a skim.
- If an item turns out to be already done, don't implement anything — mark it `✅` with a note explaining what already covers it and point to the commit if you can find it, then stop and report rather than proceeding on autopilot.

### Working agreements

- **Autonomy.** A well-specified item — clear scope and a verifiable outcome, or an unambiguous small fix — ships end to end without pausing for plan approval. Stop and report only when two reasonable implementations would differ in product behavior (write a questionnaire instead of guessing), an action is destructive or hard to reverse (history rewrite, force push, dropping players' saved data), something touches accounts, money or paid services, or tests can only go green by changing what they assert.
- **Done means shipped.** Tests green → version bumped → committed → pushed → the Pages deploy succeeded → the live URL serves the change → the docs are updated. Pushed is not shipped.
- **Docs are part of done.** Every ship marks its roadmap row `✅` with the date. A ship that adds or changes a product surface (a game, mode, mechanic, ruleset) also updates `docs/games/<slug>/README.md` (what it is, decisions and why, cut scope), puts cut or discovered ideas in that game's `ideas.md`, and turns each open judgment call into a questionnaire in `docs/questionnaires/`. A fresh agent reading only `docs/` should know what exists, why it's shaped that way, and what's waiting on a decision.
- **Direction arrives in chat; record it in the repo.** When Yevster gives a verdict, answers a question or drops an idea, write it into the right file — verdicts to `docs/playtest-log.md`, answers into the questionnaire, ideas into `docs/games/<slug>/ideas.md` or `docs/planning/ideas.md` — and commit it with the work it drives. Nothing that matters lives only in chat or in one tool's private memory.
- **Questionnaires over chat back-and-forth.** When a product decision needs Yevster, write the options into `docs/questionnaires/<topic>.md` as checkboxes with a recommendation, and keep working on whatever doesn't depend on the answer.
- **Jams.** A new game needs an original hook: games named in a brief are references for genre and feel, never blueprints. Split a concept's core mechanic from its secondary layers (meta-progression, a second mode) into separate playable iterations, each with its own verdict, and ask before bundling them.
- **Bugs.** Reproduce before fixing. A "not reproducible" verdict must come from walking the exact screen or flow the report names, not the nearest analog.
- **Planning ends with prompts.** A planning session that produces roadmap items ends with one ready-to-paste prompt per item, in ship order, each naming the item ID, the doc that holds its spec, and the skill to run.
- **Multi-agent.** Claude and Gemini agents work the same flow: plain markdown, state in repo files, skills in one place. Products never get per-model personas or model-vs-model branding.
- **Public repo.** Everything committed is public and permanent. Never commit personal or household details (family, health, money, employment), private file paths or note-vault syntax, secrets, or anyone's contact details. `npm test` runs a hygiene scan over the repo's markdown, but it can't recognize names — that part is on the author. Studio documents follow the stricter `docs/studio/public-repo-hygiene.md`.

### Skills (`.claude/skills/`)

| Skill | Say | What it does |
|---|---|---|
| `ship` | "ship p1-22", "ship the next thing" | A roadmap item end to end: verify it's real → plan → implement → test → commit → push → verify the deploy → update docs |
| `fix` | "the drawer shows the wrong label", "log this bug" | Bug lane: capture a 🐞 row, or reproduce → root-cause → regression test → ship |
| `triage` | "what should I work on" | Read-only briefing: open rows, decisions waiting, verdicts to act on; recommends and hands over prompts |
| `refine` | "act on the maze warden answers", "plan a sprint for tysiacha" | Ideas, answers and verdicts → agent-shippable roadmap rows and questionnaires; ends with a prompt list |
| `improve` | "quality scan" | Read-only codebase scan → ranked issue list |
| `new-game` | "jam a new game" | Three original pitches → a single-file Lab prototype → deployed, documented, with a verdict questionnaire |
| `studio-iteration` · `studio-standup` · `studio-promote` | "studio next" · "table the studio" · "studio status" · "promote X" | Shadow Studio's scrum team, one step per session (plan, build one ticket, review, close, retro); `docs/studio/steering/next.md` says which step is due and a SessionStart hook loads it — see `docs/studio/`. **Tabled since 2026-09-25:** `next.md` says `restart`, and `docs/studio/steering/restart.md` holds what the sprints taught, the director's feedback and the AI capability baseline |
| `studio-sprint` (skill + workflow) | "run the studio" (optionally "… with focus: X") · "restart the studio" | Runs the studio's current sprint to its retro; on a tabled studio it runs the restart instead (two scouts on what's new in AI tools and practice, then the restart step) and stops before the next plan. Runs the sprint with QA, the Independent Reviewer and the Playtester at review (ADR-0011). In Claude Code the skill starts the saved workflow (`.claude/workflows/`), one fresh agent per step, watched in `/workflows` — saying this is the explicit opt-in. In Antigravity the skill conducts the steps itself, with subagents where it can |
| `studio-request` | "studio request: X", "studio feedback: X", "studio verdict: Keep X" | Files a `studio` GitHub issue: a request (with a `priority:` label) becomes a backlog row at the next plan and is closed when it ships; `feedback` on how a run went goes to the next retro (direction rule 8); a `verdict` overrides the Playtester's |

### Antigravity / Gemini notes

Antigravity discovers the same skills through the `.agents/skills` symlink (→ `.claude/skills`). When a skill isn't auto-discovered, read its `SKILL.md` and follow it — "ship p1-22" means follow `.claude/skills/ship/SKILL.md`. The working agreements and the definition of done are the same for every agent. "Run the studio" loads the `studio-sprint` skill: follow its *Anywhere else* section and conduct the sprint yourself (the Claude Code workflow it mentions isn't available here).

### Sync discipline: CLAUDE.md → GEMINI.md

`GEMINI.md` (and the `docs/`, `drafts/`, `games/` `GEMINI.md` files) are **generated** from their `CLAUDE.md` counterparts — never hand-edit a `GEMINI.md` file directly, it will be overwritten. After editing any `CLAUDE.md` file, run `node scripts/generate-context-docs.js` to regenerate; run `node scripts/generate-context-docs.js --check` to verify all `GEMINI.md` files are in sync (non-zero exit if stale). Sections that must read differently for Gemini/Antigravity are wrapped inline in `CLAUDE.md` with a pair of GEMINI-OVERRIDE HTML comment markers (see `scripts/generate-context-docs.js` for the exact syntax); the actual replacement text for each key lives in `context-src/gemini-overrides.md`.
