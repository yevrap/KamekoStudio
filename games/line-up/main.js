import { createGame } from './gameplay.js';
import { draw } from './draw.js';
import { createEffects } from '../../shared/puzzle/effects.js';
import { openPuzzle } from '../../shared/puzzle/page.js';

const fx = createEffects();
export const game = createGame(fx);

openPuzzle({
    id: 'lineUp', title: 'Line Up', game, fx, draw,
    rules: [
        'Swap two neighbors to line up three of the same: swipe one, or tap one and then the other.',
        'The squares under a match pop. Pop every square to finish the level.',
        'A square with a frame takes two pops: first the frame goes, then the square.',
        'Four in a line clears the whole line. Five clears every shape of that kind.',
        'A shape with no square under it still counts: it flies to the nearest square and pops that one.',
        'There is no clock and no way to lose. Wait a little and a good swap wiggles.',
        'Every level you finish lights a star. Seven new levels come every Monday: tap the stars at the top to see all your weeks.'
    ]
});
