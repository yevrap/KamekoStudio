<!-- AUTO-GENERATED from shared/CLAUDE.md by scripts/generate-context-docs.js — DO NOT EDIT DIRECTLY. Edit shared/CLAUDE.md (and context-src/gemini-overrides.md for Gemini-specific sections) instead. -->

# shared/ — Code Every Page Loads

- **`settings.js` / `settings.css`** — the ☰ drawer, theme and update check, on every page. A change here reaches every game: run `npm run smoke` and `npm run e2e`.
- **`utils.js`** — pure utility functions, unit-tested in `tests/keypad-quest.test.js`.
- **`synth.js`** — sound effects made in code: `createSynth('<game>_muted')` gives `play`, `isMuted` and `setMuted`. Durak, Tysiacha, Keypad Quest and Materials Run use it; use it for any game that gets sound. It wakes the browser's audio on the first tap and drops sounds held up while asleep.
- **`deck.js`** — the playing cards as SVG text: `faceSvg(suit, rank, label)`, `backSvg('rose' | 'teal')`. Durak, Tysiacha and the town share it; no page code. The corner rank and suit are sized to the strip a fanned hand shows; set `--card-face` where a card isn't cream (gold trumps). An AI-made stand-in for Yevster's deck.
- **`hand-fit.js`** — sizes a hand on a phone held upright so every card stays in view, in two rows once there are many; Durak and Tysiacha use it. The matching CSS is the "phone held upright" block in each game's `style.css`.
- **`hand-tap.js`** — taps on a hand of cards that survive a drifting pointer; Durak and Tysiacha use it. Hover may light a card or tile but never move it: things that shift under a headset pointer flicker and get missed.
- **`install.js`** — the 📲 Install & back up panel, loaded only when opened.
- **`season.js`** — the arcade's four-week seasons: calendar, goals, medals, the "level cleared" note (`docs/planning/seasons.md`). `settings.js` loads it on every page. Games call `globalThis.KamekoSeason?.report(gameId, { stat: amount })` where something is won; keep that line, and skip it in Watch Mode.
- **`vendor/`**, **`fonts/`** — three.js, Tone.js and the web fonts, kept here so pages work offline. `three-r185/` is the ES-module build for the town (`3d/`), which needs a current release for VR; every other page uses r128.
- **`covers/`**, **`art/`** — one cover per game (`<slug>.svg`, 400 × 300) for the home page, the drawer and the town, and the home page's clouds. AI-made stand-ins; a picture by Yevster replaces the file. Style: `docs/planning/art-direction.md`.
- **`icons/`** — the home-screen icon. To change it, replace `source.png` (square, 1024×1024), then run `node scripts/make-icons.mjs && node scripts/bump-version.js`. Yevster drew it; don't change the artwork.
- **`vr/handheld.js`** — the handheld menu every VR game can use, with its own tabs and buttons; how is at the top of the file. `vr/menu.js` draws its board. Keep B and Y free for it.
- **`vr/actions.js`** — the arcade's one set of VR controls, for controllers and hands. Trigger or pinch presses, grip or fist holds, thumbstick moves and turns, thumb swipes turn. A VR page follows this set even if it reads the inputs itself.
- **`3d/`** — Arcade Town, the page behind `3d.html`, in a browser or in VR. `town.js` is the plan and rules (no drawing, unit-tested), `games.js` the list of games; a new arcade game needs a spot in `CABINETS` in the first and a row in the second. `paint.js` has the colors and the drawing helpers, `hall.js` the arcade, `world.js` everything outside, `shops.js` the two rooms you walk into (they stand far away from the town, and a door takes you there), and `game-screen.js` plays any game inside VR on a big screen and lends the headset to one that offers `window.kamekoVR`. Design: `docs/games/music-town/README.md`.

## `settings.js`

Every page includes this script before `</body>`:
```html
<script src="[relative-path]/shared/settings.js" data-gallery-depth="N"></script>
```
- `data-gallery-depth="0"` for root pages (`index.html`, `3d.html`)
- `data-gallery-depth="2"` for games (`games/<name>/index.html`)

**What it provides:**
- The ☰ button (`#settings-hamburger-btn`), top left on every page; opens a panel from the left (`#settings-overlay` > `#settings-panel`). Closes with ✕ (which lands where ☰ was), a tap outside, a swipe left or Escape
- Contents, top to bottom: the game's name and ✕ → Home (`#settings-home-link`, left out on the home page) and, in a game opened from the 3D town, Town (`#settings-town-link`; shown while `sessionStorage` has `arcadeTown_spot`, which visiting the home page clears) → the game's own sections (see the Drawer API below) → Games (covers, current one ringed) → Music → Arcade: Look (day or night), Install and back up, About (`#settings-about-btn`: check for updates, Developer mode, Clear all game data)
- Colors follow day and night through `--ks-*` variables on `#settings-overlay`. Icons are drawn (`ICONS` in `settings.js`): ☰, × and emoji sit wherever a page's font puts them, which is how ☰ ended up low in its button in River Run. A reset keeps the page's own `button` and `a` styles out of the panel
- Dispatches `window` events: `settingsOpened` / `settingsClosed` — games listen to these to pause/resume ONLY (never to inject or remove sections; the drawer owns section lifecycle)
- Dark mode: `localStorage` key `theme` = `'dark'` | `'light'`, applied as `body.dark-mode` class

**Developer Mode:**
Under About in the menu. When enabled it gives the ☰ button a mint edge and shows a "Clear All Game Data" button (removes every known game/settings `localStorage` key — the list plus dynamic-suffix prefixes lives in `clearAllGameData`; keep it in sync when adding keys).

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
**Row builders (`window.KamekoSettings.ui`)** — use these instead of hand-styled controls so every drawer reads the same: `ui.group([rows])` (a card of rows; falsy entries skipped), `ui.toggle({ label, hint?, checked, onChange(on), id? })` (the whole row is the tap target) `ui.segmented({ label, hint?, options: [{value, label}], value, onChange(value) })`, `ui.action({ label, hint?, icon?, id?, onClick })` (a row that opens something, with an arrow; icons `rules`, `list`, `restart`, `watch`) and `ui.value({ label, value })` (a row that only shows something). Anything on/off is a `toggle` — never a button whose label flips ("Turn on…"), which can't show the current state. `games/durak/main.js` is the reference.
**Watch Mode sections (`registerWatchSection(gamePrefix, opts)`):** renders the shared speed/reveal/auto-restart controls plus a ▶ Watch / Take Over–Stop toggle that flips `<gamePrefix>_autoPlay` in localStorage. Each control is opt-out via `opts`: `hasSpeed:false` (river-run), `hasRevealHands` is opt-*in* (defaults off; durak/tysiacha pass `true`), `hasAutoRestart:false` (keypad-quest, river-run — no discrete game-over to loop, so the switch would be dead; b-26). Games that re-read `<gamePrefix>_autoPlay` every frame (materials-run, blob-zapper, durak) need nothing else; games that mirror it in live state (keypad-quest `state.autoPlay`, river-run's `autoPlay` var) MUST pass `onStart`/`onStop` callbacks to sync it — localStorage writes alone are invisible to them (this exact gap shipped as a bug on 2026-07-12). A game whose auto-typist fires synthetic DOM events must gate its manual-takeover abort on `event.isTrusted` so autoplay can't cancel itself. The section leads with the ▶ Watch / Take Over button; the options fold under "Watch options" until the game is being watched (p1-54).

Conventions: quick actions first (`ui.action` rows: rules, game log, new match), then on/off play aids you flip mid-game as `ui.toggle` rows (coach hints, Durak's show-playable), then a "Settings" section with **instant-apply, persisted** controls only, and a destructive in-match action (end round) last as `.settings-danger-btn quiet`. Match-scoped choices (names, rules, target score) belong on the game's own setup/new-match screen, not in the drawer — see `games/durak/` (start overlay) and `games/tysiacha/` (`#setup` overlay) for the reference pattern. `games/keypad-quest/main.js` shows a `when()`-gated stats section.

**Where ☰ sits:** 8px from the top and left, plus the safe area, 44×44. Give a top bar 60px so it lands in the middle, with the first 62px left free; another height sets `--menu-top` (and `--menu-left`, `--menu-size`) on `:root` in the game's CSS. Never restyle the button itself. Controls in the opposite corner go 8px in too, so the two line up. `npm run e2e` checks every gallery page for anything under the button, and that its icon is centered.

## Music player: `music.js`

`settings.js` loads it on every page outside `studio/`, except games opened in a layer over the 3D town, which keeps its own player. In such a layer the drawer's links leave the whole page (`<base target="_top">`). It fills the drawer's Music section: a song list with play/pause, position and volume, separate from every game's own sound effects and mute.

- **Add a song:** put a 160 kbps MP3 in `shared/music/` and add a line to `SONGS` in `music.js`. `npm test` checks that the list and the folder match.
- Each page is a new document, so the song, position and on/off state are saved and the next page resumes them, on the first tap where the browser blocks autoplay. Music pauses while the page is hidden, except in the town's VR (`KamekoMusic.setVR`), where the headset's session decides.
- A game with its own background tune stays quiet while `window.KamekoMusic?.isPlaying()` (River Run does).
- An iPhone ignores `audio.volume`: it takes the value, then puts the old one back a moment later, so reading it back proves nothing. The song goes through a Web Audio gain instead, on every device. The audio context needs a tap before it runs, so the song waits for one rather than playing on in silence.

## Installed App and Offline

- **`sw.js`** (repo root) saves every file listed in `offline-files.js` on the device and serves pages from there. Files are kept by content hash: an update downloads only what changed, and a deploy that is only half out is refused, so a version runs whole or not at all. MP3s are saved the first time they play. The manifest and icons come from the live site first, because a phone keeps whatever name and icon it sees when the arcade is added. `studio/` and `docs/` are not saved.
- **`offline-files.js`** is generated by `scripts/build-offline-files.js`, which `bump-version.js` runs. On a merge conflict, take either copy and bump again.
- **Updates:** a new version installs in the background. Home reloads into it when it has just opened or been brought back to the front; anywhere else the update banner appears in the drawer, and Update reloads. `version.json?t=…` always asks the live site; plain `version.json` is the running version.
- **Only on https.** On localhost nothing is saved, so edits show at once. Tests turn it on with `window.KAMEKO_OFFLINE = true` before the page loads.
- **Install panel:** `KamekoSettings.openInstall()`, or a link to `#install` on any page. It has the steps for each device, whether the arcade is saved, and backup and restore. An iPhone home-screen app keeps its own saves, and removing it deletes them, so the panel says to back up first. The iPhone steps follow Apple's guide (support.apple.com/guide/iphone/iphea86e5236/ios); Safari's buttons move between iOS versions, so check it before rewording them.
