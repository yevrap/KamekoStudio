// What is kept: the most lanterns you had left in each place, 1 to 3. { lane: 3, pond: 1 }
import { PLACES } from './places.js';
import { BALLS } from './table.js';
const BEST = 'lamplighter_best';

export function best(storage = localStorage) {
    try {
        const saved = JSON.parse(storage.getItem(BEST));
        return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    } catch { return {}; }
}
export function keep(id, left, storage = localStorage) {
    const all = best(storage);
    if (!(all[id] >= left)) storage.setItem(BEST, JSON.stringify({ ...all, [id]: left }));
}
/** The first place still dark, or the first one once all are lit. */
export const nextPlace = all => Math.max(0, PLACES.findIndex(p => !all[p.id]));

/** What a finished game leaves behind, on the page and in VR: tell() passes on every event. */
export function record(what, table) {
    if (what === 'won') {
        keep(table.place.id, table.left);
        globalThis.KamekoSeason?.report('lamplighter', { place: 1, lights: table.lit(), allLeft: table.left === BALLS ? 1 : 0 });
    }
    if (what === 'over') globalThis.KamekoSeason?.report('lamplighter', { lights: table.lit() });
}
