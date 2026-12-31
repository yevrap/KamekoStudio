import { createGame } from './gameplay.js';
import { draw } from './draw.js';
import { pictures } from './help.js';
import { createEffects } from '../../shared/puzzle/effects.js';
import { openPuzzle } from '../../shared/puzzle/page.js';

const fx = createEffects();
export const game = createGame(fx);

openPuzzle({
    id: 'blockFall', title: 'Block Fall', game, fx, draw, pictures,
    keys: '1, 2 and 3 choose, R turns, arrows move, space places'
});
