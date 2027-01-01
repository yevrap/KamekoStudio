# Tests

Run all tests:
```
npm test
```

Requires Node.js 18+. The browser tests also need `npm install` once, and Chrome.

## Coverage

| Test file | Functions covered |
|-----------|------------------|
| `materials-run.test.mjs` | `games/materials-run/`: board shapes, pull and materials, hits, crashes, the danger zone, the survival clock |
| `materials-run-trail.test.mjs` | `games/materials-run/trail.js`: the six boards, the way out, spare cubes, things to take along, the bar |
| `deck.test.mjs` | `shared/deck.js` and `shared/hand-fit.js`: ranks and suits fit the strip a fanned hand shows, hands fit a phone, 36 distinct Durak cards, backs |
| `keypad-quest.test.js` | `shared/utils.js`: `parsePlainText`, `deckToPlainText`, `typeForStreak`, `shuffle`, `lerpHex` |
| `keypad-decks.test.mjs` | `games/keypad-quest/constants.js`: the built-in decks (answers right and typeable, all 50 states) |
| `durak.test.mjs` | `games/durak/`: constants, state, gameplay rules, AI logic (`_test_aiTurn`) |
| `durak-alchemist.test.mjs` | `gridLogic.js` (`spawnCard`, `getEmptyCells`, `spawnRandomBaseCard`, `slideGrid`, `isGameOver`), `combatLogic.js` (`canBeat`, `canTransfer`, `getExposedRanks`), `constants.js` (`getRankLabel`) |
| `durak-dungeon.test.mjs` | `constants.js` (`mulberry32`, `seedFromString`, `shuffle`, `displayValue`, `suitEmoji`, `suitName`), `state.js` (`hasRelic`, `getActiveTrumpSuit`, `canDefend` incl. the `no-trumps` mutation branch) |
| `docs-links.test.mjs` | `docs/`: relative links resolve, game-doc and questionnaire frontmatter, the Studio Dashboard lists every game doc and questionnaire with its status |
| `durak-tactics.test.mjs` | `constants.js` (`getDisplayVal`). Combat/map logic lives in `gameplay.js`, which reads DOM elements at module load and can't be unit-tested without a DOM shim. |
| `durak-i18n.test.mjs` | `games/durak/`: English and Russian text |
| `tysiacha.test.mjs` | `games/tysiacha/`: constants, state, scoring, log text, AI bidding |
| `astro-salon.test.mjs` | `games/astro-salon/`: sign data, scoring, charts, text, the real sky, lessons |
| `black-hole-in-one.test.mjs`, `explore.test.mjs` | `games/black-hole-in-one/`: physics, holes, rounds, Explore mode |
| `maze-warden.test.mjs` | `games/maze-warden/`: pathfinding, wave scaling, costs, effect limits |
| `puzzle-medals.test.mjs` | The puzzles' medals come the moment they are earned |
| `puzzle-weeks.test.mjs` | The puzzles' weekly levels: the calendar, goals, and what a new week keeps |
| `lamplighter.test.mjs` | Lamplighter's table: whole games by a simulated player, and each place's own thing |
| `line-up.test.mjs`, `drop-merge.test.mjs`, `block-fall.test.mjs` | The three calm puzzles, rules and whole games played without a page |
| `hover-still.test.mjs` | No `:hover` style in the arcade moves or resizes anything |
| `river-run-trip.test.mjs` | `games/river-run/trip.js`: forks, routes, the clock, the rapids' gaps, sliding on ice, damaged saves |
| `hidden-object-house.test.mjs` | `games/hidden-object/house.js`: rooms, lists, the clock, hints, what is taken along |
| `river-run-ammo.test.mjs` | `games/river-run/ammo.js`: limited shots, the slow refill, crates and where they float |
| `river-run-vr.test.mjs` | `games/river-run/vr-input.js`: steering, aiming and touch for VR. The headset flows run in `npm run e2e`, in Meta's WebXR emulator (`iwer`) |
| `arcade-town.test.mjs` | `shared/3d/`: the town's plan, doors and walking |
| `durak-table.test.mjs` | `shared/3d/durak-game.js`: the VR table's Durak, played to the end many times. Sitting down and moving cards run in `npm run e2e` |
| `town-look.test.mjs`, `town-style.test.mjs`, `town-moving.test.mjs`, `town-thumb.test.mjs` | `shared/3d/`: what the Wardrobe and the Workshop offer, ways of moving in VR, the stick under a thumb, damaged saves |
| `town-cellar.test.mjs` | `shared/3d/cellar-plan.js`, `cellar-rules.js`: the dungeon's rooms and doors, hitting and being hit, a simple player who gets through |
| `town-weather.test.mjs` | `shared/3d/weather.js`: when special weather is paid for, its ten minutes outside, stopping it and going on, broken saves |
| `town-own.test.mjs` | `shared/3d/own.js`: what you chose yourself is still there after trying others |
| `town-bag.test.mjs` | `shared/3d/bag.js`: the places on your body, putting things on and off, pictures for everything |
| `town-lend.test.mjs` | `shared/3d/lend.js`: a game borrows the headset and gives it back. Playing each game on the VR screen runs in `npm run e2e` |
| `vr-actions.test.mjs` | `shared/vr/actions.js`: sticks, triggers, pinches and thumb swipes |
| `medals.test.mjs` | `shared/medals.js`: what earns each medal, old saves, what is new |
| `prizes.test.mjs` | `shared/prizes.js`: what earns tickets, getting and giving back, two devices together, every prize drawn |
| `river-run-bubbles.test.mjs` | River Run's bubbles and visitors, and `shared/finds.js`: the small surprises kept |
| `stats.test.mjs` | `shared/stats.js`: what counts as time played, two devices together, the reminder, every game's numbers |
| `season.test.mjs` | `shared/season.js`: when a season turns over, goals, medals |
| `music.test.mjs` | `shared/music/`: every song has its file, small enough for a phone |
| `pachinko-bazaar.test.mjs` | `games/pachinko-bazaar/`: quotas, pegs, scoring |
| `guard-localStorage.test.mjs` | every key a page saves is listed in `shared/saves.js` |
| `offline.test.mjs` | `offline-files.js` is up to date, pages load nothing from other sites |
| `page-zoom.test.mjs` | Every page tells a phone not to zoom in by itself |
| `saves.test.mjs` | `shared/saves.js`: combining two devices, undo, old files, links and QR digits, Clear all game data |
| `repo-hygiene.test.mjs` | Tracked markdown holds no secrets, contact details or personal paths |
| `studio/` | Shadow Studio's checks and games; some drive a browser (see `studio/README.md`) |

Browser-side logic (game loop, DOM, T9 input state machine) is verified manually by playing the game.

## Running games locally

Games that use ES modules (`type="module"`) require an HTTP server — they won't work via `file://` protocol. Use:

```
npx serve .
```

Then open `http://localhost:3000` in your browser. VS Code Live Server also works.

