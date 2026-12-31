<!-- AUTO-GENERATED from shared/CLAUDE.md by scripts/generate-context-docs.js — DO NOT EDIT DIRECTLY. Edit shared/CLAUDE.md (and context-src/gemini-overrides.md for Gemini-specific sections) instead. -->

# shared/ — Code Every Page Loads

- **`settings.js` / `settings.css`** — the ☰ drawer, theme and update check, on every page. A change here reaches every game: run `npm run smoke` and `npm run e2e`.
- **`utils.js`** — pure utility functions, unit-tested in `tests/keypad-quest.test.js`.
- **`synth.js`** — sound effects made in code: `createSynth('<game>_muted')` gives `play`, `isMuted` and `setMuted`. Durak, Tysiacha, Keypad Quest and Materials Run use it; use it for any game that gets sound. It wakes the browser's audio on the first tap and drops sounds held up while asleep.
- **`deck.js`** — the playing cards as SVG text: `faceSvg(suit, rank, label)`, `backSvg('rose' | 'teal')`. Durak, Tysiacha and the town share it; no page code. The corner rank and suit are sized to the strip a fanned hand shows; set `--card-face` where a card isn't cream (gold trumps). An AI-made stand-in for Yevster's deck.
- **`hand-fit.js`** — sizes a hand on a phone held upright so every card stays in view, in two rows once there are many; Durak and Tysiacha use it. The matching CSS is the "phone held upright" block in each game's `style.css`.
- **`hand-tap.js`** — taps on a hand of cards that survive a drifting pointer; Durak and Tysiacha use it. Hover may light a card or tile but never move it: things that shift under a headset pointer flicker and get missed.
- **`install.js`** — the Install the arcade panel, loaded only when opened.
- **`saves.js`**, **`saves-panel.js`** — the list of every saved key, and the Export and import panel. See *Export and Import* below.
- **`season.js`** — the arcade's four-week seasons: calendar, goals, medals, the "level cleared" note (`docs/planning/seasons.md`). Games call `globalThis.KamekoSeason?.report(gameId, { stat: amount })` where something is won; keep that line.
- **`medals.js`** — the medals you keep, one per game and two for the arcade, and `collection()`, which lists them with the seasons' coins for `medals.html`, the home page and the town's stand (`docs/planning/medals.md`). `settings.js` loads it on every page, and it loads `season.js`. A new arcade game needs an entry here and in `season.js`.
- **`finds.js`** — the small surprises a player has come across: `KamekoFinds.found(id)` keeps one quietly, `FINDS` lists them all, and `stats.html` shows the ones seen. `stats.js` loads it.
- **`stats.js`** — time played, each game's numbers and the reminder, for `stats.html`, the ☰ menu and the handheld menu in VR (`docs/planning/stats.md`). `settings.js` loads it on every page, and it loads `medals.js`. Time counts by itself on a game's page while it is in front and in use; a game that draws in VR calls `window.KamekoStats?.beat()` every frame. A new arcade game needs an entry in `ROWS`, and reports how a run ended through `KamekoSeason.report` (`{ run: 1 }`, `{ lost: 1 }`). `stats-card.js` draws the picture to share.
- **`prizes.js`** — tickets and the list of prizes, for `prizes.html`, the Wardrobe and the Workshop. Read `docs/planning/prizes.md` first: it has the rules that keep it fair. `BOOSTS` are items for one run of a game, with `beginRun()` and `endRun()`. The balance is worked out from the season and medal saves, never stored. `settings.js` puts the chosen sky on every page (`html[data-sky]`).
- **`arcade-page.css`** — the colors, sky and header that `season.html`, `medals.html`, `prizes.html` and `stats.html` share.
- **`vendor/`**, **`fonts/`** — three.js, Tone.js, a QR code maker (qrcode-generator 2.0.4, MIT) and the web fonts, kept here so pages work offline. `three-r185/` is the ES-module build for the town (`3d/`), which needs a current release for VR; every other page uses r128.
- **`how.js`, `how.css`, `how-art.js`** — how to play in pictures: `how([[scene, words], ...])` makes the cards, with the same hand, arrow, tick and cross in every game. Each game keeps its scenes in its own `how.js`, drawn from its own art. The rules for a card are in `docs/planning/art-direction.md`.
- **`puzzle/`** — what Line Up, Drop & Merge and Block Fall share: the page around a game (`page.js`, whose first lines list what a game must offer, and `page.css`), colors for light and dark (`palette.js`) and bursts and words (`effects.js`). `bar.js` is the progress bar. `weeks.js` holds the weekly levels: a level comes from its week and number alone, and only counts are saved. `sky.js` draws them as stars and constellations. `saving.js` keeps the board, for the page and for VR. In VR, `3d/puzzle-room.js` holds the board in front of you and each game's `vr.js` draws it with `3d/solids.js`.
- **`covers/`**, **`art/`** — one cover per game (`<slug>.svg`, 400 × 300) for the home page, the drawer and the town, and the home page's clouds. AI-made stand-ins; a picture by Yevster replaces the file. Style: `docs/planning/art-direction.md`.
- **`icons/`** — the home-screen icon. To change it, replace `source.png` (square, 1024×1024), then run `node scripts/make-icons.mjs && node scripts/bump-version.js`. Yevster drew it; don't change the artwork.
- **`vr/handheld.js`** — the handheld menu every VR game can use, with its own tabs and buttons; how is at the top of the file. `vr/menu.js` draws its board. `vr/game-tab.js` puts a game's own actions and settings on it. Keep B and Y free for it.
- **`vr/actions.js`** — the arcade's one set of VR controls, for controllers and hands. Trigger or pinch presses, grip or fist holds, thumbstick moves and turns, thumb swipes turn. A VR page follows this set even if it reads the inputs itself.
- **`lab.js`** — everything in the Lab, for its page and its room in the town. A new prototype gets an entry here.
- **`3d/`** — Arcade Town, the page behind `3d.html`, in a browser or in VR. `town.js` is the plan and rules (no drawing, unit-tested), `games.js` the list of games, `arrange.js` where the player has moved them; a new arcade game needs a spot in `CABINETS` in the first and a row in the second. `paint.js` has the colors and the drawing helpers, `hall.js` the arcade, `world.js` everything outside, `climb.js` the platforms and golden picks, `wonders.js` what reacts when you touch it, `bag.js` the places on your body and what you have for them (`bag-panel.js` shows it, only at the mirror in the Wardrobe), `own.js` the clothes and town parts the player chose themselves, kept while they try others, `shops.js` the two rooms you walk into (they stand far away from the town, and a door takes you there), `lab-room.js` the Lab, a third room that loads when you go in, `cellar-plan.js`, `cellar-rules.js` and `cellar.js` the small dungeon under it (plan, fighting, drawing), `flight.js` the rules of the golden wings, and `game-screen.js` plays any game inside VR on a big screen and lends the headset to one that offers `window.kamekoVR`. Design: `docs/games/music-town/README.md`.

## `settings.js`

Every page includes this script before `</body>`:
```html
<script src="[relative-path]/shared/settings.js" data-gallery-depth="N"></script>
```
- `data-gallery-depth="0"` for root pages (`index.html`, `3d.html`)
- `data-gallery-depth="2"` for games (`games/<name>/index.html`)

**What it provides:**
- The ☰ button (`#settings-hamburger-btn`), top left on every page; opens a panel from the left (`#settings-overlay` > `#settings-panel`). Closes with ✕ (which lands where ☰ was), a tap outside, a swipe left or Escape
- Contents: the game's name and ✕, then three tabs, then Home (`#settings-home-link`, left out on the home page) and, in a game opened from the 3D town, Town (`#settings-town-link`; shown while `sessionStorage` has `arcadeTown_spot`, which visiting the home page clears) at the bottom. It opens on Game while a game is being played (`registerGame`'s `playing`), and on Settings before that. A tab with nothing in it is left out. Pages outside a game have no tabs: the page's own rows, Arcade, Music and the games are on one page (`.ks-one-page`), and the home page leaves out the games. Nothing in it scrolls sideways:
  - **Game** (`#settings-tab-game`): Keep playing, the game's own actions (`registerGame`), sections with `tab: 'game'`, then Your stats (`#settings-stats`, which unfolds), then the covers of the other games
  - **Settings** (`#settings-tab-settings`): the game's settings, then Arcade: Look (day or night), Open in (Town or Games, outside a game: where the arcade opens, `arcade_start`), Your stats (outside a game), Install the arcade, Export and import (`#settings-saves-btn`), About (`#settings-about-btn`: check for updates, Developer mode, Clear all game data)
  - **Music** (`#settings-tab-music`): the songs, and River Run's Watch the river
- Colors follow day and night through `--ks-*` variables on `#settings-overlay`. Icons are drawn (`ICONS` in `settings.js`): ☰, × and emoji sit wherever a page's font puts them, which is how ☰ ended up low in its button in River Run. A reset keeps the page's own `button` and `a` styles out of the panel
- Dispatches `window` events: `settingsOpened` / `settingsClosed` — games listen to these to pause/resume ONLY (never to inject or remove sections; the drawer owns section lifecycle)
- Dark mode: `localStorage` key `theme` = `'dark'` | `'light'`, applied as `body.dark-mode` class

**Developer Mode:**
Under About in the menu. When enabled it gives the ☰ button a mint edge and shows a "Clear All Game Data" button (removes every known game/settings `localStorage` key — the list plus dynamic-suffix prefixes lives in `clearAllGameData`; keep it in sync when adding keys).

**Drawer API (`window.KamekoSettings`):** register once at boot; everything is rebuilt from scratch on EVERY drawer open, so it always shows the live game. Do NOT remove sections on `settingsClosed`.

`registerGame` gives every game the same first tab, in the same order and words, so nobody has to learn a new menu for each game:
```js
window.KamekoSettings.registerGame({
  playing: () => state.phase === 'playing',   // is there a game to keep or lose? Restart shows only then
  restart: startMatch,                       // at once, with the same choices; never a detour through a setup screen
  setup: showSetup,                          // back to the start screen; setupLabel says what is there, setupKeeps: true when nothing is lost
  help: openRules,
  more: () => [{ id: 'log', icon: 'list', label: 'Game log', act: openLog }],   // ends: true when it ends the game
  lang: getLang                              // optional: 'ru' puts the shared words in Russian
});
window.KamekoSettings.registerSection('my-game-settings', {
  tab: 'settings',                      // the default; or 'game' or 'music'
  title: () => t('set.title'),          // string, or function re-evaluated per open
  when:  () => state.phase !== 'menu',  // optional — section is hidden when false
  render: function (container) {        // rebuild controls; read live state here
    container.innerHTML = '…';
    // bind events on the fresh elements
  }
});
// openDrawer('settings') opens it on a tab; closeDrawer() closes it.
```
Labels and hints may be functions. An action that ends the game in play asks for a second press on the same row ("Sure? Press again"), for five seconds.

`describe()` gives the same actions and settings as plain data, `{ actions, settings }`. The handheld menu in VR shows them from there (`shared/vr/game-tab.js`), so a game built with `registerGame` and the row builders below needs nothing more for VR.

**Row builders (`window.KamekoSettings.ui`)** — use these instead of hand-styled controls so every drawer reads the same: `ui.group([rows])` (a card of rows; falsy entries skipped), `ui.toggle({ label, hint?, checked, onChange(on), id? })` (the whole row is the tap target) `ui.segmented({ label, hint?, options: [{value, label}], value, onChange(value) })`, `ui.action({ label, hint?, icon?, id?, onClick })` (a row that opens something, with an arrow; icons `rules`, `list`, `restart`, `watch`) and `ui.value({ label, value })` (a row that only shows something). Anything on/off is a `toggle` — never a button whose label flips ("Turn on…"), which can't show the current state. `games/durak/main.js` is the reference.
**A game that plays itself (`registerWatchSection(gamePrefix, { title, hint, stopLabel, onStart, onStop })`):** only for a game that is good to look at while music plays, on the Music tab; River Run is the only one. It flips `<gamePrefix>_autoPlay` in localStorage; pass `onStart`/`onStop` when the game mirrors that key in live state. Yevster asked for it to go everywhere else on 2026-12-28 (p1-89): don't bring it back to a game as a feature. The studio's River Run uses it too.

Conventions: settings are **instant-apply, persisted** controls only, the ones you flip mid-game first (coach hints, Durak's show-playable), and each says in a few words what it does when its name doesn't. Match-scoped choices (names, rules, target score) belong on the game's own setup screen, not in the drawer: `games/durak/` (start overlay) and `games/tysiacha/` (`#setup` overlay). Each tab should fit a phone without scrolling.

**Where ☰ sits:** 8px from the top and left, plus the safe area, 44×44. Give a top bar 60px so it lands in the middle, with the first 62px left free; another height sets `--menu-top` (and `--menu-left`, `--menu-size`) on `:root` in the game's CSS. Never restyle the button itself. Controls in the opposite corner go 8px in too, so the two line up. `npm run e2e` checks every gallery page for anything under the button, and that its icon is centered.

**Back (`#ks-back`):** beside ☰ on every page but Home, put there by `settings.js`, also on Lab prototypes without ☰. In a game it is gone while `playing()` is true, since one stray tap would end the run; ☰ has Home then. The three calm puzzles save as you go, so theirs stays.
- **Where it leads:** to the page you came from, through the browser's history; from game to game, or from a game to the town or Lab, it goes up instead (the town if you came from there, the Lab for a prototype, else Home), so it never goes round in circles.
- **A game says more with `back` in `registerGame`**, a page without that with `registerBack`: `{ when, steps, pages, up, inner }`.
  - `steps`: what can be open over the page, top one first. Each is a close button's selector, or a function that returns how to close it (or nothing when it isn't open).
  - `pages`: the same for whole screens you went into, such as a level list. Back and Esc close them; a tap beside doesn't, because there is no beside.
  - `up()`: for Back alone, once nothing is open; true when it went somewhere itself. `inner()`: the window of a game open over the page, which gets Esc first (the town).
- **The same list closes things three more ways**, so a new card, panel or screen needs its close button in there and nothing else. Don't write your own Esc or backdrop handler.
  - **Esc** closes the top one, one for each press, and does nothing when nothing is open: it never leaves a page or ends a run. Over the flat town, a page with nothing open and no run to lose closes too.
  - **A tap outside** closes a `step`, a `<dialog>` or ☰, and never presses what is behind it. A drag isn't a tap.
  - **Android's back gesture** does what Esc does, through `CloseWatcher`, where the browser has it. No iPhone has it yet.
- **Room for it:** pad a top bar with `var(--back-space, 0px)` after the room for ☰; it is 0 while Back is away. A crowded bar sets `--back-text: none; --back-width: 52px` on `:root` for the arrow alone.
- **In the town:** hidden on a page over the flat town, which has ← Town above it. On the big screen in VR it goes to the page before on that screen, then to the town (`townBack` in `3d/game-screen.js`).

## Music player: `music.js`

`settings.js` loads it on every page outside `studio/`, except games opened in a layer over the 3D town, which keeps its own player. In such a layer the drawer's links leave the whole page (`<base target="_top">`). It fills the drawer's Music tab: a song list with play/pause, position and volume, separate from every game's own sound effects and mute.

- **Add a song:** put a 160 kbps MP3 in `shared/music/` and add a line to `SONGS` in `music.js`. `npm test` checks that the list and the folder match.
- Each page is a new document, so the song, position and on/off state are saved and the next page resumes them, on the first tap where the browser blocks autoplay. Music pauses while the page is hidden, except in the town's VR (`KamekoMusic.setVR`), where the headset's session decides.
- A game with its own background tune stays quiet while `window.KamekoMusic?.isPlaying()` (River Run does).
- An iPhone ignores `audio.volume`: it takes the value, then puts the old one back a moment later, so reading it back proves nothing. The song goes through a Web Audio gain instead, on every device. The audio context needs a tap before it runs, so the song waits for one rather than playing on in silence.

## Export and Import

`KamekoSettings.openSaves()`, or a link to `#saves` on any page with the menu.

- **`SAVES` in `saves.js` is the one list of saved keys.** Each key has a rule for two devices becoming one: the highest or lowest number, everything from both (season levels, medals, decks, maps), the game in progress from the device that played it last, or the imported setting. Combining twice changes nothing, so counts take the higher side and are never added up. Time played adds up instead: `play_stats` has a part for each device, and each part takes the higher side. Unlisted keys belong to other sites at the same address and never leave the device.
- **Three ways out, one format.** The QR code and the link hold the saves themselves, squeezed, after `#saves=`; browsers don't send that part to the site. The code uses digits, which a QR code packs tightest. The file is plain JSON. Files from the old Save a backup button still open.
- **Nothing changes before a press.** The panel says what is coming and from where, then offers Combine or Replace. The page reloads, since games hold their saves in memory, and the panel offers Undo for a day (`arcade_undoImport`).
- **Separate saves on one device:** an iPhone home-screen app and a Mac Dock app don't share the browser's saves, and a link or code always opens in the browser. So the panel takes a pasted link, and on an iPhone the review offers Copy for the app.
- **Limits:** a QR code holds about 2,900 bytes of squeezed saves. Past that the panel says to use a link or a file. Many decks or maps can get there.

## Installed App and Offline

- **`sw.js`** (repo root) saves every file listed in `offline-files.js` on the device and serves pages from there. Files are kept by content hash: an update downloads only what changed, and a deploy that is only half out is refused, so a version runs whole or not at all. MP3s are saved the first time they play. The manifest and icons come from the live site first, because a phone keeps whatever name and icon it sees when the arcade is added. `studio/` and `docs/` are not saved.
- **`offline-files.js`** is generated by `scripts/build-offline-files.js`, which `bump-version.js` runs. On a merge conflict, take either copy and bump again.
- **Updates:** every page checks when it opens, when it comes back to the front or online, and every ten minutes, because an installed app can stay open for days. Don't count on `register()` to look for a new version: Safari only answers with the one it has. A new version installs in the background. Home and the Lab's list reload into it when they have just opened or come back, then say what's new. Anywhere else ☰ gets a dot and the menu an Update card at the top; pages outside the games also show a notice. Its ×, Esc or a tap anywhere else closes it (that tap still does its job), and it stays closed for that version on every page; ☰ keeps the update. The Lab's prototypes have no ☰, so they load `settings.js` with `data-menu="none"` and show the notice at the top.
- **What's new:** the words given to `bump-version.js` go into `news` in `version.json`, and players see them on the update notice. `version.json?t=…` always asks the live site; plain `version.json` is the running version.
- **Only on https.** On localhost nothing is saved, so edits show at once. Tests turn it on with `window.KAMEKO_OFFLINE = true` before the page loads.
- **Install panel:** `KamekoSettings.openInstall()`, or a link to `#install` on any page. It has the steps for each device, whether the arcade is saved, and a button to Export and import. An iPhone home-screen app keeps its own saves, and removing it deletes them, so the panel says to export first. The iPhone steps follow Apple's guide (support.apple.com/guide/iphone/iphea86e5236/ios); Safari's buttons move between iOS versions, so check it before rewording them.
