// The bag: the places on your body, what you have for each, and putting things on and taking
// them off. What you wear is your look, as look.js saves it: one value for each place, and
// 'none' for an empty one. No drawing here, so tests can check it; bag-panel.js shows it.
import { LOOK_GROUPS } from './look.js';
import { findPrize, isHere, owns } from '../prizes.js';

const field = key => LOOK_GROUPS.flatMap(g => g.fields).find(f => f.key === key);
// key: the choice in your look that says what is there; its first color is the one that comes
// with a thing. Your trousers and shoes only have colors.
const place = (id, name, key, ...colors) => ({ id, name, key, field: key ? field(key) : null, colors: colors.map(field) });
export const SLOTS = [
    place('head', 'Head', 'hat', 'hatColor'),
    place('neck', 'Neck', 'neck', 'neckColor'),
    place('body', 'Body', 'top', 'topColor', 'trim'),
    place('eyes', 'Eyes', 'glasses', 'glassesColor'),
    place('back', 'Back', 'back', 'backColor'),
    place('legs', 'Legs', null, 'legs', 'shoes')
];
const slotOf = key => SLOTS.find(s => s.key === key);

// Everything there is for a place: { slot, value, name, prize, mine }. What isn't yours costs
// tickets. What a coming season brings is left out.
export const thingsFor = slot => slot.key ? slot.field.options.filter(([value, , prize]) => value !== 'none' && (!prize || isHere(prize)))
    .map(([value, name, prize]) => ({ slot, value, name, prize, mine: !prize || owns(prize) })) : [];
export const nameOf = (slot, look) => slot.key ? slot.field.options.find(o => o[0] === look[slot.key])[1] : 'Trousers and shoes';
export const canBeEmpty = slot => Boolean(slot.key) && slot.field.options.some(o => o[0] === 'none');

// Until you leave, a thing you take off keeps its color, and a place what was there before.
const colors = new Map(), before = new Map();
const colorKey = key => slotOf(key).colors[0].key;
/** The color a thing has, on you or in the bag. */
export function colorOf(look, key, value) {
    if (look[key] === value) return look[colorKey(key)];
    return colors.get(key + ' ' + value) || findPrize(key, value)?.color || look[colorKey(key)];
}

// Each of these gives a new look and leaves the old one alone. key: 'hat', 'neck', 'top',
// 'glasses' or 'back'.
export function equip(look, key, value) {
    if (look[key] === value) return look;
    colors.set(key + ' ' + look[key], look[colorKey(key)]);
    before.set(key, look[key]);
    return { ...look, [key]: value, ...value === 'none' ? {} : { [colorKey(key)]: colorOf(look, key, value) } };
}
export const takeOff = (look, key) => canBeEmpty(slotOf(key)) ? equip(look, key, 'none') : look;
/** Puts it on, or takes it off and puts back what was there before it. */
export function toggle(look, key, value) {
    if (look[key] !== value) return equip(look, key, value);
    const last = before.get(key);
    return thingsFor(slotOf(key)).some(t => t.value === last && t.mine) ? equip(look, key, last) : takeOff(look, key);
}
