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
        'Every level has another jar. In some, a part moves after every drop.',
        'The biggest one makes everything it touches grow, then leaves the jar.',
        'A full jar is not a loss. It empties itself and you go on.',
        'Every level you finish lights a star. Tap the stars at the top to see them all. New levels come every Monday.'
    ]
});
