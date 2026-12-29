// What the town looks like: the choices, the themes and saving them. No drawing here;
// world.js and hall.js draw a style. A theme is one full set of choices.
import { clean, load } from './look.js';
import { prizeOptions } from '../prizes.js';
import { STANDS } from './town.js';

const SAVED = 'arcadeTown_style';

const pick = (key, label, options, when = null) => ({ key, label, options, when });
const color = (key, label, colors, when = null) => ({ key, label, colors, when });

const BRIGHTS = ['#ff8570', '#ff5570', '#9c2850', '#ffb074', '#ffd166', '#4fb37a', '#2a9d9a', '#4a8df0', '#5b3fa8', '#8a5a48', '#3a1030', '#fff8ee'];
const PALES = ['#ffe3b8', '#fff8ee', '#ffd9c2', '#ffd3e2', '#e9dcff', '#d3e8ff', '#cdf0e2', '#e8c9a0', '#b9b3cf', '#4d3594'];
const GREENS = ['#4fb37a', '#35926b', '#8ed081', '#c9d86a', '#ffb7d0', '#ff8fb5', '#f0953f', '#d8583a', '#eef6fb', '#b5d9e0', '#8f7fe0', '#2fd6c0'];
const GROUNDS = ['#f6e2bf', '#fff8ee', '#e8d0a0', '#d9d3e4', '#ffd3e2', '#cfa27a', '#c9e4f2', '#9a92b8', '#5c4c8f'];

// What costs no tickets (pieces.js draws it).
export const FREE_PIECES = [['pots', 'Flower pots'], ['bench', 'Bench'], ['toadstools', 'Toadstools']];

// where: the spot you are decorating, which is not saved.
export const TOWN_GROUPS = [
    { id: 'theme', title: 'Theme', fields: [
        pick('theme', 'Theme', [['sunny', 'Sunny'], ['blossom', 'Blossom'], ['seaside', 'Seaside'], ['autumn', 'Autumn'], ['snow', 'Snow'], ['candy', 'Candy'], ['neon', 'Neon']]),
        pick('time', 'Time of day', [['auto', 'Automatic'], ['day', 'Day'], ['sunset', 'Sunset'], ['night', 'Night']]),
        pick('air', 'In the air', [['none', 'Nothing'], ['petals', 'Petals'], ['leaves', 'Leaves'], ['snow', 'Snow'], ['bubbles', 'Bubbles'], ['fireflies', 'Fireflies'], ...prizeOptions('air')]),
        color('sky', 'Daytime sky', ['#3f9df0', '#6fb8f5', '#35b8d8', '#7f9cf0', '#a78bf0', '#f58fb8', '#f5a86a', '#9fb4c9'], s => s.time === 'auto' || s.time === 'day')
    ] },
    { id: 'stands', title: 'Decorations', fields: [
        pick('where', 'Where', STANDS.map(s => [s.key, s.name])),
        ...STANDS.flatMap(({ key }) => [
            pick(key, 'What stands there', [['none', 'Nothing'], ...FREE_PIECES, ...prizeOptions('stand')], s => s.where === key),
            color(key + 'Color', 'Its color', BRIGHTS, s => s.where === key && s[key] !== 'none')
        ])
    ] },
    { id: 'houses', title: 'Houses', fields: [
        color('roofA', 'Roofs', BRIGHTS),
        color('roofB', 'More roofs', BRIGHTS),
        color('wallA', 'Walls', PALES),
        color('wallB', 'More walls', PALES)
    ] },
    { id: 'outdoors', title: 'Outdoors', fields: [
        pick('trees', 'Trees', [['round', 'Round'], ['pine', 'Pine'], ['palm', 'Palm'], ['lollipop', 'Lollipop']]),
        color('leafA', 'Leaves', GREENS),
        color('leafB', 'More leaves', GREENS),
        pick('bits', 'By the paths', [['flowers', 'Flowers'], ['mushrooms', 'Mushrooms'], ['pumpkins', 'Pumpkins'], ['crystals', 'Crystals'], ['none', 'Bushes only']]),
        color('bitColor', 'Their color', BRIGHTS, s => s.bits !== 'none'),
        color('grass', 'Grass', ['#8ed081', '#6fbf7a', '#b9d66a', '#f0d9a0', '#e0a860', '#eef6fb', '#ffc4d8', '#8f7fe0']),
        pick('paving', 'Paths', [['cobbles', 'Cobbles'], ['tiles', 'Tiles'], ['planks', 'Planks'], ['smooth', 'Smooth']]),
        color('path', 'Path color', GROUNDS),
        color('water', 'Water', ['#4fc3ea', '#3f8fe0', '#2fd6c0', '#bfe9f7', '#ff9fc4', '#a78bf0'])
    ] },
    { id: 'arcade', title: 'Arcade', fields: [
        color('front', 'Front', PALES),
        color('trim', 'Edges', BRIGHTS),
        color('awning', 'Awnings', BRIGHTS)
    ] },
    { id: 'inside', title: 'Inside', fields: [
        color('paper', 'Walls', ['#5b3fa8', '#4a8df0', '#2a9d9a', '#4fb37a', '#ff8570', '#ff7fa8', '#ffe3b8', '#3a2f6b']),
        color('panels', 'Lower walls', BRIGHTS),
        pick('carpetPattern', 'Carpet', [['stars', 'Stars'], ['checks', 'Checks'], ['stripes', 'Stripes'], ['plain', 'Plain']]),
        color('carpet', 'Carpet color', ['#3d2a78', '#274a8f', '#1d6b70', '#2f6b4a', '#8a2f4a', '#7a4a34', '#d98aa8', '#241a44']),
        color('runner', 'Runner', BRIGHTS)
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

// The theme a style still matches, or none once you have changed a part. Any time of day will do.
export const themeOf = style => Object.keys(THEMES).find(id =>
    Object.keys(SUNNY).every(key => key === 'time' || THEMES[id][key] === style[key])) || 'none';

// Each part of the town from a theme picked at random, so the colors of a part go together.
export function mixed(roll = Math.random) {
    const all = Object.values(THEMES), style = { ...SUNNY };
    for (const { fields } of TOWN_GROUPS) {
        const from = all[Math.floor(roll() * all.length)];
        for (const { key } of fields) if (key in SUNNY) style[key] = from[key];
    }
    return style;
}

const stored = TOWN_GROUPS.map(g => ({ ...g, fields: g.fields.filter(f => f.key !== 'theme' && f.key !== 'where') }));
export const cleanStyle = saved => clean(stored, DEFAULT_STYLE, saved);
export const loadStyle = () => load(SAVED, stored, DEFAULT_STYLE);
export const saveStyle = style => localStorage.setItem(SAVED, JSON.stringify(style));
