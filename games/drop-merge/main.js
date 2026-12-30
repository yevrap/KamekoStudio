import { createGame } from './gameplay.js';
import { draw } from './draw.js';
import { createEffects } from '../../shared/puzzle/effects.js';
import { openPuzzle } from '../../shared/puzzle/page.js';

const fx = createEffects(45);
export const game = createGame(fx);

openPuzzle({
    id: 'dropMerge', title: 'Drop &amp; Merge', game, fx, draw,
    rules: [
        'Drag to aim and let go, or just tap, to drop the circle. The next two are shown at the top.',
        'Two of the same join into the next size up. There are seven sizes. The faint circle shows where yours will land, and a ring shows what it will join.',
        'Now and then a special one comes. The one with every color joins with anything, the one with arrows sinks and pops small ones on its way, and the spiky one pops the small ones around it.',
        'The jar changes shape from level to level, and the pile rolls along.',
        'The biggest one makes everything it touches grow, then leaves the jar. The number at the top counts them.',
        'A full jar is not a loss. It empties itself and you go on.',
        'Every level you finish lights a star. Seven new levels come every Monday: tap the stars at the top to see all your weeks.'
    ]
});
