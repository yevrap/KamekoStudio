// How to play, in pictures (shared/how.js).
import { how, hand, arrow, cross } from '../../shared/how.js';
import { stamp } from '../../shared/how-art.js';
import { NIGHT, drawTower, drawBomber, drawGate, drawCore } from './art.js';

// A corner of the board, `size` to a square. `things` are [draw, column, row], counted from 0.
const board = (size, things) => stamp(c => {
  for (let y = 0; y * size < 100; y++) for (let x = 0; x * size < 160; x++) { c.fillStyle = (x + y) % 2 ? NIGHT.floor2 : NIGHT.floor; c.fillRect(x * size, y * size, size, size); }
  for (const [draw, x, y] of things) { c.save(); c.translate((x + 0.5) * size, (y + 0.5) * size); c.scale(size, size); draw(c); c.restore(); }
});
const tower = (key, level = 0) => c => drawTower(c, key, level, 0);
const steps = d => `<path d="${d}" fill="none" stroke="${NIGHT.dot}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="0.1 9"/>`;
const wall = [[1, 0], [1, 1], [1, 2], [3, 1], [3, 2], [3, 3]].map(([x, y], i) => [tower(['spire', 'prism', 'volt'][i % 3]), x + 0.2, y]);

export const cards = () => how([
  [board(40, [[tower('spire'), 0, 0.75]]) + '<rect x="81" y="21" width="38" height="38" rx="5" fill="#6ff5d0" fill-opacity=".3" stroke="#6ff5d0" stroke-width="3" stroke-dasharray="6 5"/>' + arrow(46, 34, 74, 34, 8) + hand(101, 42), 'Pick a tower, tap a square'],
  [board(25, [...wall, [drawGate, -0.1, 0.1], [drawCore, 5.1, 3]]) + steps('M12,34 V88 H67 V12 H118 V88 H124'), 'Walls keep them from the heart'],
  [board(40, [[tower('spire'), 0.1, 0.75], [tower('spire', 2), 2.7, 0.75]]) + arrow(58, 50, 100, 50) + hand(26, 56), 'Tap a tower to make it stronger'],
  [board(40, [[tower('volt'), 0.1, 0.75], [drawBomber, 2, 0.75]]) + '<circle cx="100" cy="50" r="27" fill="none" stroke="#3a1030" stroke-width="9"/><path d="M100,23 A27,27 0 1 1 73,50" fill="none" stroke="#ff5570" stroke-width="5" stroke-linecap="round"/>' + arrow(68, 26, 42, 26, -4), 'Stop bombers before the ring fills']
]);

