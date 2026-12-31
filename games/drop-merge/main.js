import { createGame } from './gameplay.js';
import { draw } from './draw.js';
import { pictures } from './help.js';
import { createEffects } from '../../shared/puzzle/effects.js';
import { openPuzzle } from '../../shared/puzzle/page.js';

const fx = createEffects(45);
export const game = createGame(fx);

openPuzzle({
    id: 'dropMerge', title: 'Drop &amp; Merge', game, fx, draw, pictures
});
