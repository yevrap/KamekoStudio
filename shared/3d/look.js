// What you look like in the town: the choices, and saving them. No drawing here, so tests
// can check it; people.js draws a look. An option with a third part costs tickets: prizes.js.
import { prizeOptions } from '../prizes.js';

const SAVED = 'arcadeTown_look';

const SKINS = ['#ffe0c4', '#ffd2b0', '#f0b98d', '#d99a6c', '#b87546', '#8a5230', '#5d3620', '#9ee6c0', '#b9a5f5'];
const HAIRS = ['#3a1030', '#1f1a2e', '#6b4438', '#a8653a', '#e8a15c', '#ffd98a', '#d8482f', '#b8b3d6', '#fff8ee', '#2a9d9a', '#5b3fa8', '#ff7fa8'];
// The screen shows the first six, and any other from the device's picker. A board in VR has them all.
const PAINTS = ['#ff5570', '#ffd166', '#4fb37a', '#4a8df0', '#5b3fa8', '#fff8ee', '#ff8570', '#9c2850', '#ffb074', '#ffe3b8', '#6ff5d0', '#2a9d9a', '#2b1a59', '#3a1030'];
const EYES = ['#2b1a3a', '#5a3522', '#2f6fc4', '#1f8a5a', '#7a4fd0', '#b0303f'];

// The golden wings let you fly, so they aren't a thing to wear like the others: they are on or off,
// over whatever is on your back, and their own button says which.
export const WINGS = 'skywings';

const pick = (key, label, options) => ({ key, label, options });
const color = (key, label, colors = PAINTS, when = null) => ({ key, label, colors, when, few: colors === PAINTS ? 6 : Infinity });
const worn = key => look => look[key] !== 'none';

// The Customize panel shows these groups in this order. An option is [value, name].
export const LOOK_GROUPS = [
    // What you wear: bag.js puts these in places on your body.
    { id: 'bag', title: 'Clothes', fields: [
        pick('hat', 'On your head', [['none', 'Nothing'], ['cap', 'Cap'], ['beanie', 'Beanie'], ['sunhat', 'Sun hat'], ['wizard', 'Pointed hat'],
            ['crown', 'Crown'], ['ears', 'Cat ears'], ['headphones', 'Headphones'], ['flower', 'Flower'], ...prizeOptions('hat')]),
        color('hatColor', 'Its color', PAINTS, worn('hat')),
        pick('neck', 'Round your neck', [['none', 'Nothing'], ['scarf', 'Scarf'], ['bow', 'Bow tie'], ['medal', 'Medal'], ...prizeOptions('neck')]),
        color('neckColor', 'Its color', PAINTS, worn('neck')),
        pick('top', 'Top', [['coat', 'Coat'], ['hoodie', 'Hoodie'], ['stripes', 'Stripes'], ['overalls', 'Overalls'], ['dress', 'Dress']]),
        color('topColor', 'Its color'),
        color('trim', 'Second color'),
        pick('glasses', 'Glasses', [['none', 'Nothing'], ['round', 'Round glasses'], ['square', 'Square glasses'], ['shades', 'Shades']]),
        color('glassesColor', 'Its color', PAINTS, worn('glasses')),
        pick('back', 'On your back', [['none', 'Nothing'], ['guitar', 'Guitar'], ['backpack', 'Backpack'], ['cape', 'Cape'], ['wings', 'Wings'], ...prizeOptions('back').filter(o => o[0] !== WINGS)]),
        color('backColor', 'Its color', PAINTS, worn('back')),
        color('legs', 'Trousers'),
        color('shoes', 'Shoes')
    ] },
    { id: 'body', title: 'Body', fields: [
        pick('body', 'Shape', [['classic', 'Classic'], ['slim', 'Slim'], ['round', 'Round'], ['blocky', 'Blocky']]),
        pick('size', 'Height', [['small', 'Small'], ['medium', 'Medium'], ['tall', 'Tall']]),
        pick('head', 'Head', [['round', 'Round'], ['long', 'Long'], ['wide', 'Wide']]),
        color('skin', 'Skin', SKINS)
    ] },
    { id: 'hair', title: 'Hair', fields: [
        pick('hair', 'Style', [['tuft', 'Tuft'], ['short', 'Short'], ['spikes', 'Spikes'], ['curls', 'Curls'], ['bob', 'Bob'],
            ['long', 'Long'], ['ponytail', 'Ponytail'], ['pigtails', 'Pigtails'], ['bun', 'Bun'], ['mohawk', 'Mohawk'], ['none', 'None']]),
        color('hairColor', 'Color', HAIRS, worn('hair'))
    ] },
    { id: 'face', title: 'Face', fields: [
        pick('eyes', 'Eyes', [['round', 'Round'], ['big', 'Big'], ['happy', 'Happy'], ['sleepy', 'Sleepy']]),
        color('eyeColor', 'Eye color', EYES),
        pick('cheeks', 'Cheeks', [['rosy', 'Rosy'], ['freckles', 'Freckles'], ['none', 'Plain']])
    ] }
];

// Saved with your look, but no choice in the Wardrobe.
const ALSO = { fields: [{ key: 'wings', options: [['none'], ['on']] }, { key: 'wingsColor' }] };

export const DEFAULT_LOOK = {
    wings: 'none', wingsColor: '#ffd166',
    body: 'classic', size: 'medium', head: 'round', skin: '#ffd2b0', hair: 'tuft', hairColor: '#3a1030',
    eyes: 'round', eyeColor: '#2b1a3a', cheeks: 'rosy', glasses: 'none', glassesColor: '#3a1030',
    top: 'coat', topColor: '#ff8570', trim: '#ffe3b8', legs: '#2b1a59', shoes: '#fff8ee',
    hat: 'none', hatColor: '#6ff5d0', neck: 'none', neckColor: '#ff5570', back: 'none', backColor: '#ffb074'
};

// The outfits on the stands in the Wardrobe. Putting one on leaves your body, hair and face alone.
const outfit = (name, top, topColor, trim, legs, shoes, [hat, hatColor], [neck, neckColor], [back, backColor]) =>
    ({ name, wear: { top, topColor, trim, legs, shoes, hat, hatColor, neck, neckColor, back, backColor } });
const NO = ['none', '#fff8ee'];
export const OUTFITS = [
    outfit('Musician', 'stripes', '#fff8ee', '#ff5570', '#2b1a59', '#ff5570', ['headphones', '#6ff5d0'], NO, ['guitar', '#ffb074']),
    outfit('Explorer', 'coat', '#4fb37a', '#ffe3b8', '#3a1030', '#ffb074', ['cap', '#ffd166'], NO, ['backpack', '#ff8570']),
    outfit('Stargazer', 'dress', '#5b3fa8', '#ffd166', '#2b1a59', '#ffd166', ['wizard', '#5b3fa8'], NO, ['cape', '#2b1a59']),
    outfit('Gardener', 'overalls', '#4a8df0', '#fff8ee', '#4a8df0', '#9c2850', ['sunhat', '#ffe3b8'], ['bow', '#ff5570'], NO),
    outfit('Snow day', 'hoodie', '#ff5570', '#fff8ee', '#2a9d9a', '#fff8ee', ['beanie', '#ff5570'], ['scarf', '#6ff5d0'], NO),
    outfit('Royal', 'coat', '#9c2850', '#ffd166', '#fff8ee', '#ffd166', ['crown', '#ffd166'], ['medal', '#ffd166'], ['cape', '#ff5570'])
];
export const wears = (look, wear) => Object.keys(wear).every(key => look[key] === wear[key] || (key.endsWith('Color') && look[key.slice(0, -5)] === 'none'));

// Keeps what is valid, and fills in the rest: saves outlive changes to the choices.
export function clean(groups, defaults, saved) {
    const result = { ...defaults };
    if (!saved || typeof saved !== 'object') return result;
    for (const { key, options } of groups.flatMap(g => g.fields)) {
        const value = saved[key];
        const valid = options ? options.some(o => o[0] === value) : /^#[0-9a-f]{6}$/i.test(value);
        if (valid) result[key] = value;
    }
    return result;
}

// mine(prize): whether one that costs tickets may be in it.
export function shuffled(groups, roll = Math.random, mine = () => false) {
    const any = list => list[Math.floor(roll() * list.length)];
    const result = {};
    for (const { key, options, colors } of groups.flatMap(g => g.fields)) result[key] = options ? any(options.filter(o => !o[2] || mine(o[2])))[0] : any(colors);
    return result;
}

export function load(key, groups, defaults) {
    try {
        return clean(groups, defaults, JSON.parse(localStorage.getItem(key)));
    } catch {
        return { ...defaults };
    }
}

export function cleanLook(saved) {
    // Until v179 the wings were on your back.
    if (saved && saved.back === WINGS) saved = { ...saved, back: 'none', wings: 'on', wingsColor: saved.backColor };
    return clean([...LOOK_GROUPS, ALSO], DEFAULT_LOOK, saved);
}
export function loadLook() {
    try {
        return cleanLook(JSON.parse(localStorage.getItem(SAVED)));
    } catch {
        return { ...DEFAULT_LOOK };
    }
}
// For the Prizes page: whether you have this prize on, and your look with it on or off.
export const hasOn = (look, p) => p.value === WINGS ? look.wings === 'on' : look[p.field] === p.value;
export const putOn = (look, p) => p.value === WINGS ? { ...look, wings: 'on' } : { ...look, [p.field]: p.value, ...(hasOn(look, p) ? {} : { [p.field + 'Color']: p.color }) };
export const putOff = (look, p) => !hasOn(look, p) ? look : p.value === WINGS ? { ...look, wings: 'none' } : { ...look, [p.field]: 'none' };
export const saveLook = look => localStorage.setItem(SAVED, JSON.stringify(look));
