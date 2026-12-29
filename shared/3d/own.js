// What you put together yourself: the clothes you last chose piece by piece, and any part of the
// town that matches no theme. The Wardrobe and the Workshop offer it as "Yours", so trying an
// outfit or a theme never costs you your own. No drawing here.
import { LOOK_GROUPS, OUTFITS, DEFAULT_LOOK, clean, wears } from './look.js';
import { PARTS, partOf, cleanStyle } from './style.js';
import { findPrize, owns } from '../prizes.js';

export const SAVED = 'arcadeTown_own';       // { clothes, parts: { part: its choices } }
const KEYS = LOOK_GROUPS[0].fields.map(f => f.key);
const some = (from, keys) => Object.fromEntries(keys.map(key => [key, from[key]]));
const isObject = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

function read() {
    try {
        const saved = JSON.parse(localStorage.getItem(SAVED));
        if (isObject(saved)) return { clothes: isObject(saved.clothes) ? saved.clothes : null, parts: isObject(saved.parts) ? saved.parts : {} };
    } catch { /* starts over */ }
    return { clothes: null, parts: {} };
}
function write(own) {
    try { localStorage.setItem(SAVED, JSON.stringify(own)); } catch { /* full or blocked */ }
}

/** Your own clothes, less what you gave back since; or null. */
export function ownClothes() {
    const { clothes } = read();
    if (!clothes) return null;
    const mine = some(clean(LOOK_GROUPS, DEFAULT_LOOK, clothes), KEYS);
    for (const key of ['hat', 'neck', 'back']) {
        const prize = findPrize(key, mine[key]);
        if (prize && !owns(prize)) mine[key] = 'none';
    }
    return mine;
}
export function keepClothes(look) {
    if (OUTFITS.some(o => wears(look, o.wear) && look.glasses === 'none') || wears(look, some(DEFAULT_LOOK, KEYS))) return;
    write({ ...read(), clothes: some(look, KEYS) });
}

/** What you had in a part of the town from when every color could be chosen; or null. */
export function ownPart(id) {
    const saved = read().parts[id];
    return isObject(saved) ? some(cleanStyle(saved), PARTS.find(p => p.id === id).keys) : null;
}
/** Keeps the parts that match no theme. */
export function keepParts(style) {
    const mine = PARTS.filter(p => partOf(style, p) === 'own');
    if (!mine.length) return;
    const own = read();
    for (const { id, keys } of mine) own.parts[id] = some(style, keys);
    write(own);
}
