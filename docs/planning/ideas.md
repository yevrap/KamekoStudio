> **Idea Inbox** (arcade-wide, not game-specific)
> These are raw ideas. The active roadmap is in the repo at `docs/roadmap.md`.

## Boosts for more games (2026-12-29)

Yev: "the boosts can be per game. like special items that are powerful in the games. or change the game play in an interesting way", and "special weather on a timer". The dungeon's four came first (p3-61). Timed weather in the town came next (p3-64). After that, if the dungeon's are fun: items for one other game. Rules: [tickets and prizes](prizes.md).

## Inbox

- [ ] **Multiplayer.** Yev, 2026-12-28: "i have some desire to add multiplayer but don't know how that can work without paying for a backend. maybe having a computer run a server and coordinate what is going on. this is for another time but seems like a cool addition".

- [ ] **Music visualizers.** Yev, 2026-12-28: "i like the idea of visualizers for the music but that's not the current state of things". Watching a game play itself isn't one, except River Run for now. Something made to be looked at that moves with the song: the river, the town's sky, or a page of its own. Not asked for yet.

- [x] **Small surprises in more games** (p1-98, p1-99): River Run, Durak, Hidden Object, Drop & Merge, Line Up, Black Hole in One, Maze Warden and Tysiacha have one. The rules for a new one: never explained, never in the way, no tickets, one line in `shared/finds.js`. Still without: Keypad Quest, Materials Run, Astro Salon, Pachinko Bazaar, Block Fall.

## Backlog

- [ ] **P2 · MENU-1 — Replace the quick game-switcher with three top-bar two-click icons + a footer version number.** Triaged 2026-07-24 from the raw inbox note: *"in the menu side bar, i don't want the quick switcher. i want the back to gallery, light/dark mode, and app refresh to be in the top next to the word menu as icons but two click. one click to enable and bring up a dialogue like help text and then the second to perform the action. show the version number at the bottom."*
  - **Partly shipped 2026-12-27 (p1-37):** back-to-gallery is now a labelled 🏠 Home button next to the word Menu in the drawer header, in one tap rather than two so that home stays two taps from a game. Still open: removing the quick switcher, moving light/dark and refresh up there, and the version footer. The plan below puts the icons in each game's top bar; the raw note says "next to the word menu", which is the drawer header, and phone top bars have no room for three more icons. Line numbers and the `chromeRow` pair below predate this.
  - **Root-caused against the shared `shared/settings.js` (used by all 10 arcade games — one change ships everywhere):** `injectUI()` (~line 532) creates a single floating ☰ hamburger button (`#settings-hamburger-btn`) that opens the settings drawer; the drawer's own header just displays the word "Menu" as a heading once open — there's no icon row next to it today. Inside the open drawer, the **Arcade Cluster** (~line 591) currently shows: a 10-icon **quick game switcher** (`#settings-game-switcher`, one tap per game, jumps directly to it) and a `chromeRow` with a dark-mode toggle button + a "🏠 Gallery" link, side by side. Version display (`#settings-version-display`) exists but only inside the collapsed "⚙️ App" `<details>` section, not a visible footer.
  - **What ships:** remove the 10-icon quick switcher (`GAMES` array + `#settings-game-switcher` block) entirely from the Arcade Cluster. Replace the `chromeRow`'s gallery-link/dark-mode pair with **three icons in the top bar itself, next to the ☰ Menu button** (not inside the drawer): 🏠 back-to-gallery, ☀️/🌙 light/dark toggle, 🔄 app refresh — each **two-click**: first tap shows a small inline label/tooltip naming the action (reuse the same "select → confirm" pattern already shipped for Black Hole in One's star-map fast travel, MAP-2: first tap highlights + shows a prompt, second tap on the same icon (or a tap elsewhere) confirms/cancels); second tap on the same icon performs the action. Add a small, low-contrast version-number footer (reuse `loadedVersion`/`updateSettingsVersionDisplay()`'s existing data, just render it in a fixed footer instead of only inside the collapsed App details).
  - **Explicitly out of scope:** the collapsed "⚙️ App" section (dev tools, clear-data, check-for-updates) is unaffected — this only touches the always-visible chrome.
  - *Done when:* every game's top bar shows ☰ Menu plus the three new two-click icons (no quick-switcher row anywhere); tapping an icon once shows a confirm/help label without performing the action; tapping it again (or the confirmed control) performs it; a tap elsewhere cancels back to idle, matching MAP-2's precedent; a version number is visibly readable without opening the drawer; `node --test tests/` still green (settings.js is shared, so a regression here breaks every game).
  - **Ready-to-paste prompt for a fresh dev-ship session:**
    ```
    Ship MENU-1 from the Kameko Arcade Improvements.md (arcade-wide idea inbox): replace the quick game-switcher with three top-bar two-click icons + a footer version number, in shared/settings.js.

    1. Remove the 10-icon quick game switcher entirely — the GAMES array and #settings-game-switcher block in the Arcade Cluster (injectUI(), ~line 591 onward).
    2. Add three icons next to the existing ☰ hamburger button in the top bar (not inside the settings drawer): 🏠 back-to-gallery, light/dark toggle, 🔄 app refresh.
    3. Make each icon two-click: first tap shows an inline confirm/help label (what this icon does); second tap on the same icon performs the action; a tap elsewhere cancels back to idle. Reuse the same select-then-confirm interaction Black Hole in One's star-map fast travel (MAP-2) already shipped, rather than inventing a new pattern.
    4. Add a small, low-contrast version-number footer, always visible (not just inside the collapsed "⚙️ App" details) — reuse the existing loadedVersion/updateSettingsVersionDisplay() data.
    5. Leave the collapsed "⚙️ App" section (dev tools, clear-data, check-for-updates) untouched.

    This is shared/settings.js — every one of the 10 games uses it, so verify across at least two games (one Invest-tier, e.g. durak, and one recently-shipped, e.g. maze-warden) plus both light and dark theme. Run the full test suite, verify via the preview-pane dev server, commit, push, verify the Pages deploy, then close the loop in the docs: check off this item in Improvements.md with what actually shipped, add a Dev Log entry.
    ```

- [ ] "Investigate kozel or other Russian games" — still open, untriaged. A candidate for a future jam pitch alongside p3-09 (durak score-attack), not yet worked up into a concept.

Ideas already triaged are in [the archive](../archive/ideas-triaged-july-2026.md).
