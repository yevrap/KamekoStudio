export const BW = 400, BH = 580;               // logical board size
export const G = 1500;                          // gravity px/s^2
export const REST_PEG = 0.48, REST_WALL = 0.5;
export const MAX_SPEED = 1100;
export const ORB_R = 8, PEG_R = 7;
export const STEP = 1 / 120;
export const WALL = 12;                         // side wall thickness
export const BUCKET_TOP = BH - 100;
export const DIVIDERS = [80, 160, 240, 320];    // divider center x
export const BUCKET_MULTS = [1, 2, 5, 2, 1];
// Also what each kind of peg says it is: plain, star, plus and coin.
export const PEG_COLORS = { blue: '#8ea2ff', gold: '#ffd166', mult: '#ff7d95', coin: '#6ff5d0' };
export const BASE_DROPS = 5;
export const START_COINS = 4;

export const QUOTAS = [800, 1160, 1680, 2440, 3540, 5130, 7440, 10790, 15650, 22690];
export const quotaFor = r => r <= QUOTAS.length ? QUOTAS[r - 1] : Math.round(QUOTAS[QUOTAS.length - 1] * Math.pow(1.45, r - QUOTAS.length) / 10) * 10;

export const ITEMS = [
    { id: 'heavy',   name: 'Heavy Orb',    desc: 'Every tray multiplies by one more', price: 4 },
    { id: 'magnet',  name: 'Magnet',       desc: 'Pegs gently pull your orb in', price: 5 },
    { id: 'split',   name: 'Split Orb',    desc: 'The first star peg of a drop splits your orb in two', price: 6 },
    { id: 'golden',  name: 'Golden Touch', desc: 'Star pegs score double', price: 5 },
    { id: 'extra',   name: 'Extra Orb',    desc: 'One more orb every round', price: 7 },
    { id: 'bouncy',  name: 'Bouncy',       desc: 'Bounces higher and hits more pegs', price: 4 },
    { id: 'coinx2',  name: 'Coin Doubler', desc: 'Coin pegs pay twice as much', price: 4 },
    { id: 'ghost',   name: 'Ghost Orb',    desc: 'Slips through its first peg and still scores it', price: 5 },
    { id: 'upgrade', name: 'Peg Upgrader', desc: 'The first plain peg of a drop becomes a star for the round', price: 6 },
];
