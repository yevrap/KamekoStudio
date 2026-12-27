# Tests

Run all tests:
```
npm test
```

Requires Node.js 18+. The browser tests also need `npm install` once, and Chrome.

## Coverage

| Test file | Functions covered |
|-----------|------------------|
| `keypad-quest.test.js` | `shared/utils.js`: `parsePlainText`, `deckToPlainText`, `typeForStreak`, `shuffle`, `lerpHex` |
| `durak.test.mjs` | `games/durak/`: constants, state, gameplay rules, AI logic (`_test_aiTurn`) |
| `durak-alchemist.test.mjs` | `gridLogic.js` (`spawnCard`, `getEmptyCells`, `spawnRandomBaseCard`, `slideGrid`, `isGameOver`), `combatLogic.js` (`canBeat`, `canTransfer`, `getExposedRanks`), `constants.js` (`getRankLabel`) |
| `durak-dungeon.test.mjs` | `constants.js` (`mulberry32`, `seedFromString`, `shuffle`, `displayValue`, `suitEmoji`, `suitName`), `state.js` (`hasRelic`, `getActiveTrumpSuit`, `canDefend` incl. the `no-trumps` mutation branch) |
| `docs-links.test.mjs` | `docs/`: relative links resolve, game-doc and questionnaire frontmatter, the Studio Dashboard lists every game doc and questionnaire with its status |
| `durak-tactics.test.mjs` | `constants.js` (`getDisplayVal`). Combat/map logic lives in `gameplay.js`, which reads DOM elements at module load and can't be unit-tested without a DOM shim. |

Browser-side logic (game loop, DOM, T9 input state machine) is verified manually by playing the game.

## Running games locally

Games that use ES modules (`type="module"`) require an HTTP server — they won't work via `file://` protocol. Use:

```
npx serve .
```

Then open `http://localhost:3000` in your browser. VS Code Live Server also works.

