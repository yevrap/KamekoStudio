// Which cabinet spot each game stands on: yours if you moved some, or else as games.js has it.
// Rules only, no drawing. Card tables stay where they are.
import { CABINETS } from './town.js';
import { GAMES } from './games.js';

const SAVED = 'arcadeTown_games';
const movable = GAMES.filter(g => CABINETS.some(c => c.name === g.at));
export const canMove = slug => movable.some(g => g.slug === slug);
export const usual = () => Object.fromEntries(movable.map(g => [g.slug, g.at]));
export const isUsual = spots => movable.every(g => spots[g.slug] === g.at);

// Every game gets a spot of its own, whatever was saved: a game that is new since then, or whose
// spot is no good, takes its usual one if that is free, and the first free one if not.
export function cleanSpots(saved) {
    const spots = {}, free = new Set(CABINETS.map(c => c.name));
    const give = (slug, at) => {
        if (slug in spots || !free.delete(at)) return;
        spots[slug] = at;
    };
    if (saved && typeof saved === 'object') for (const { slug } of movable) give(slug, saved[slug]);
    for (const { slug, at } of movable) give(slug, at);
    for (const { slug } of movable) if (!(slug in spots)) give(slug, [...free][0]);
    return spots;
}

export const swapped = (spots, a, b) => ({ ...spots, [a]: spots[b], [b]: spots[a] });

export function loadSpots() {
    try {
        return cleanSpots(JSON.parse(localStorage.getItem(SAVED)));
    } catch {
        return usual();
    }
}
export const saveSpots = spots => localStorage.setItem(SAVED, JSON.stringify(spots));
