import { createGame } from './gameplay.js';
import { draw } from './draw.js';
import { createEffects } from '../../shared/puzzle/effects.js';
import { openPuzzle } from '../../shared/puzzle/page.js';

const fx = createEffects();
export const game = createGame(fx);

openPuzzle({
    id: 'blockFall', title: 'Block Fall', game, fx, draw,
    rules: [
        'Drag one of the three shapes into any open space. It slides into the nearest one and stays there.',
        'Tap a shape to turn it.',
        'A full row clears. Everything above it falls and can clear more.',
        'When the board is nearly empty, gray rows with gaps come up from below.',
        'If nothing fits, the bottom rows clear and you go on. On a computer: 1, 2 and 3 choose, R turns, arrows move, space places.',
        'Every level you finish lights a star. Seven new levels come every Monday: tap the stars at the top to see all your weeks.'
    ]
});
