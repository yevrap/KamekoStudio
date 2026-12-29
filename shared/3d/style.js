// What the town looks like: the choices, the themes and saving them. No drawing here;
// world.js and hall.js draw a style. A theme is one full set of choices.
import { clean, load } from './look.js';
import { prizeOptions } from '../prizes.js';
import { STANDS } from './town.js';

const SAVED = 'arcadeTown_style';

const pick = (key, label, options, when = null) => ({ key, label, options, when });
const color = (key, label, colors, when = null) => ({ key, label, colors, when, few: 6 });

const BRIGHTS = ['#ff5570', '#ffd166', '#4fb37a', '#4a8df0', '#5b3fa8', '#fff8ee', '#ff8570', '#9c2850', '#ffb074', '#2a9d9a', '#8a5a48', '#3a1030'];
const NAMES = [['sunny', 'Sunny'], ['blossom', 'Blossom'], ['seaside', 'Seaside'], ['autumn', 'Autumn'], ['snow', 'Snow'], ['candy', 'Candy'], ['neon', 'Neon']];

// The parts of the town that can come from another theme. Their colors go together, so you choose
// a part whole. keys: what belongs to it in a style.
export const PARTS = [
    { id: 'houses', name: 'Houses', keys: ['roofA', 'roofB', 'wallA', 'wallB'] },
    { id: 'outdoors', name: 'Outdoors', keys: ['sky', 'trees', 'leafA', 'leafB', 'bits', 'bitColor', 'grass', 'paving', 'path', 'water'] },
    { id: 'arcade', name: 'Arcade', keys: ['front', 'trim', 'awning'] },
    { id: 'inside', name: 'Inside it', keys: ['paper', 'panels', 'carpetPattern', 'carpet', 'runner'] }
];

// What costs no tickets (pieces.js draws it).
export const FREE_PIECES = [['pots', 'Flower pots'], ['bench', 'Bench'], ['toadstools', 'Toadstools']];

// The Workshop's choices. where: the spot you are decorating, which is not saved. A part of the
// town is 'own' when it matches no theme: see own.js.
export const TOWN_GROUPS = [
    { id: 'theme', title: 'Theme', fields: [
        pick('theme', 'The whole town', NAMES),
        pick('time', 'Time of day', [['auto', 'Automatic'], ['day', 'Day'], ['sunset', 'Sunset'], ['night', 'Night']]),
        pick('air', 'In the air', [['none', 'Nothing'], ['petals', 'Petals'], ['leaves', 'Leaves'], ['snow', 'Snow'], ['bubbles', 'Bubbles'], ['fireflies', 'Fireflies'], ...prizeOptions('air')])
    ] },
    { id: 'parts', title: 'Mix', fields: PARTS.map(({ id, name }) => pick(id, name, [...NAMES, ['own', 'Yours']])) },
    { id: 'stands', title: 'Decorations', fields: [
        pick('where', 'Where', STANDS.map(s => [s.key, s.name])),
        ...STANDS.flatMap(({ key }) => [
            pick(key, 'What stands there', [['none', 'Nothing'], ...FREE_PIECES, ...prizeOptions('stand')], s => s.where === key),
            color(key + 'Color', 'Its color', BRIGHTS, s => s.where === key && s[key] !== 'none')
        ])
    ] }
];

const SUNNY = {
    time: 'auto', air: 'none', sky: '#3f9df0', roofA: '#ff8570', roofB: '#2a9d9a', wallA: '#ffe3b8', wallB: '#e9dcff',
    trees: 'round', leafA: '#4fb37a', leafB: '#35926b', bits: 'flowers', bitColor: '#ff5570', grass: '#8ed081', paving: 'cobbles', path: '#f6e2bf', water: '#4fc3ea',
    front: '#ffe3b8', trim: '#ff8570', awning: '#ff5570', paper: '#5b3fa8', panels: '#9c2850', carpetPattern: 'stars', carpet: '#3d2a78', runner: '#ff8570'
};
// The decorations aren't part of a theme: changing it leaves them where they are.
export const DEFAULT_STYLE = { ...SUNNY, ...Object.fromEntries(STANDS.flatMap(({ key }) => [[key, 'none'], [key + 'Color', '#ff5570']])) };
const theme = changes => ({ ...SUNNY, ...changes });

export const THEMES = {
    sunny: SUNNY,
    blossom: theme({ air: 'petals', sky: '#6fb8f5', roofA: '#5b3fa8', roofB: '#ff5570', wallA: '#fff8ee', wallB: '#ffd3e2', leafA: '#ffb7d0', leafB: '#ff8fb5',
        bitColor: '#ff8570', path: '#ffd3e2', front: '#ffd3e2', trim: '#9c2850', panels: '#ff5570', carpet: '#d98aa8', runner: '#fff8ee' }),
    seaside: theme({ air: 'bubbles', sky: '#35b8d8', roofA: '#4a8df0', roofB: '#ff8570', wallA: '#fff8ee', wallB: '#d3e8ff', trees: 'palm', bitColor: '#ffb074', grass: '#f0d9a0',
        paving: 'planks', path: '#e8d0a0', water: '#2fd6c0', front: '#d3e8ff', trim: '#4a8df0', awning: '#2a9d9a', paper: '#4a8df0', panels: '#fff8ee', carpetPattern: 'stripes', carpet: '#1d6b70', runner: '#ffd166' }),
    autumn: theme({ air: 'leaves', sky: '#7f9cf0', roofA: '#9c2850', roofB: '#8a5a48', wallA: '#ffe3b8', wallB: '#e8c9a0', leafA: '#f0953f', leafB: '#d8583a',
        bits: 'pumpkins', bitColor: '#ffb074', grass: '#b9d66a', path: '#e8d0a0', water: '#3f8fe0', front: '#e8c9a0', trim: '#9c2850', awning: '#ffb074', paper: '#3a2f6b', panels: '#8a5a48', carpet: '#8a2f4a', runner: '#ffb074' }),
    snow: theme({ air: 'snow', sky: '#9fb4c9', roofA: '#fff8ee', roofB: '#4a8df0', wallA: '#d3e8ff', wallB: '#ffd9c2', trees: 'pine', leafA: '#35926b', leafB: '#eef6fb',
        bits: 'none', bitColor: '#4a8df0', grass: '#eef6fb', path: '#c9e4f2', water: '#bfe9f7', front: '#d3e8ff', trim: '#4a8df0', awning: '#9c2850', paper: '#4a8df0', carpet: '#274a8f', runner: '#fff8ee' }),
    candy: theme({ sky: '#f58fb8', roofA: '#ff5570', roofB: '#5b3fa8', wallA: '#ffd3e2', wallB: '#cdf0e2', trees: 'lollipop', leafA: '#ff8fb5', leafB: '#2fd6c0',
        bits: 'mushrooms', bitColor: '#5b3fa8', grass: '#ffc4d8', paving: 'tiles', path: '#fff8ee', water: '#ff9fc4', front: '#cdf0e2', trim: '#ff5570', awning: '#5b3fa8', paper: '#ff7fa8', panels: '#5b3fa8', carpetPattern: 'checks', carpet: '#d98aa8', runner: '#ffd166' }),
    neon: theme({ time: 'night', air: 'fireflies', sky: '#a78bf0', roofA: '#ff5570', roofB: '#4a8df0', wallA: '#4d3594', wallB: '#b9b3cf', trees: 'pine', leafA: '#2fd6c0', leafB: '#8f7fe0',
        bits: 'crystals', bitColor: '#ff5570', grass: '#8f7fe0', paving: 'tiles', path: '#9a92b8', water: '#2fd6c0', front: '#4d3594', trim: '#ff5570', awning: '#2a9d9a', paper: '#3a2f6b', panels: '#ff5570', carpetPattern: 'checks', carpet: '#241a44', runner: '#2a9d9a' })
};

// The theme a part of the town is from, or 'own'.
export const partOf = (style, { keys }) => Object.keys(THEMES).find(id => keys.every(key => THEMES[id][key] === style[key])) || 'own';
export const fromTheme = (id, { keys }) => Object.fromEntries(keys.map(key => [key, THEMES[id][key]]));
// The theme of the whole town, or none once a part is from another. Any time and air will do.
export function themeOf(style) {
    const [first, ...rest] = PARTS.map(part => partOf(style, part));
    return first !== 'own' && rest.every(id => id === first) ? first : 'none';
}

// Each part of the town from a theme picked at random, so the colors of a part go together.
export function mixed(roll = Math.random) {
    const all = Object.values(THEMES), style = { ...SUNNY };
    for (const { keys } of [...PARTS, { keys: ['time', 'air'] }]) {
        const from = all[Math.floor(roll() * all.length)];
        for (const key of keys) style[key] = from[key];
    }
    return style;
}

// Everything a save may hold.
const WORDS = {
    trees: ['round', 'pine', 'palm', 'lollipop'], bits: ['flowers', 'mushrooms', 'pumpkins', 'crystals', 'none'],
    paving: ['cobbles', 'tiles', 'planks', 'smooth'], carpetPattern: ['stars', 'checks', 'stripes', 'plain']
};
const stored = [
    { fields: TOWN_GROUPS.filter(g => g.id !== 'parts').flatMap(g => g.fields).filter(f => f.key !== 'theme' && f.key !== 'where') },
    { fields: PARTS.flatMap(p => p.keys).map(key => ({ key, options: WORDS[key] && WORDS[key].map(word => [word]) })) }
];
export const cleanStyle = saved => clean(stored, DEFAULT_STYLE, saved);
export const loadStyle = () => load(SAVED, stored, DEFAULT_STYLE);
export const saveStyle = style => localStorage.setItem(SAVED, JSON.stringify(style));
