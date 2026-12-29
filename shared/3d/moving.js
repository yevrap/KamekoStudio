// How you move in VR: the choices, and saving them. No drawing here, so tests can check it;
// vr.js does the moving. The options follow Meta's guidance on locomotion preferences
// (developers.meta.com/horizon/design/locomotion-user-preferences).
import { load } from './look.js';

const SAVED = 'arcadeTown_moving';

const pick = (key, label, options, when = null) => ({ key, label, options, when });

export const MOVING = [
    pick('move', 'Move by', [['walk', 'Walking and hopping'], ['hop', 'Only hopping'], ['point', 'Only pointing']]),
    pick('jump', 'Jump', [['off', 'Off'], ['on', 'On']], m => m.move !== 'hop'),
    pick('turn', 'Turn', [['30', '30°'], ['45', '45°'], ['90', '90°'], ['smooth', 'Smoothly']]),
    pick('speed', 'Speed', [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']], m => m.move !== 'hop'),
    pick('edges', 'Dark edges', [['off', 'Off'], ['some', 'Some'], ['strong', 'Strong']]),
    pick('toward', 'Forward is', [['look', 'Where I look'], ['hand', 'Where I point']], m => m.move === 'walk'),
    pick('stick', 'Walk with', [['left', 'Left stick'], ['right', 'Right stick']], m => m.move === 'walk'),
    pick('height', 'I play', [['standing', 'Standing'], ['seated', 'Sitting down']])
];

export const DEFAULT_MOVING = { move: 'walk', turn: '45', speed: 'normal', edges: 'some', toward: 'look', stick: 'left', jump: 'on', height: 'standing' };

// Nothing slides past you: you hop with a blink, and turn in steps.
const LOW_MOTION = { move: 'hop', turn: '45', edges: 'strong' };
const NORMAL = Object.fromEntries(Object.keys(LOW_MOTION).map(key => [key, DEFAULT_MOVING[key]]));

// Up and down slides past you too, so only hopping has no jump.
export const canJump = moving => moving.jump === 'on' && moving.move !== 'hop';

export const isLowMotion = moving => Object.keys(LOW_MOTION).every(key => moving[key] === LOW_MOTION[key]);
export const lowMotion = (moving, on) => ({ ...moving, ...(on ? LOW_MOTION : NORMAL) });

export const PACE = { slow: 1.4, normal: 2, fast: 2.8 };     // meters a second; people walk at 1.4
export const RUN = 1.6;                                      // times as fast while you run

export const loadMoving = () => load(SAVED, [{ fields: MOVING }], DEFAULT_MOVING);
export const saveMoving = moving => localStorage.setItem(SAVED, JSON.stringify(moving));

// Where a bare hand points, forgivingly. A hand shakes and a pinch moves it, so anything near
// the line will do, and the place you are already on holds on a little.
// places: [{ aim: {x, y, z}, … }]. Returns the best one, or null.
const NEAR_LINE = 0.22, HOLDS_ON = 0.1;      // radians
export const CLOSE_BY = 0.11;                // when you clearly point at the ground, only this near
const PER_METER = 0.008;                     // of two in line, the nearer one
export function snapTo(places, origin, direction, held = null, near = NEAR_LINE) {
    let best = null, least = Infinity;
    for (const place of places) {
        const dx = place.aim.x - origin.x, dy = place.aim.y - origin.y, dz = place.aim.z - origin.z;
        const far = Math.hypot(dx, dy, dz) || 1;
        const along = (dx * direction.x + dy * direction.y + dz * direction.z) / far;
        const off = Math.acos(Math.min(1, Math.max(-1, along))) - (place === held ? HOLDS_ON : 0);
        const score = off + far * PER_METER;
        if (off < near && score < least) [best, least] = [place, score];
    }
    return best;
}

const DEAD = 0.18;
const past = v => Math.abs(v) < DEAD ? 0 : (v - Math.sign(v) * DEAD) / (1 - DEAD);

// What the thumbsticks ask for. With two controllers one stick walks and the other turns;
// a single one does both: forward and back walk, left and right turn.
// sticks: [{ hand: 'left' | 'right', x, y }]. Returns { side, ahead, turn }, each from -1 to 1,
// and by, the hand that walks.
export function readSticks(sticks, moving) {
    const result = { side: 0, ahead: 0, turn: 0, by: null };
    const alone = sticks.length === 1;
    for (const { hand, x, y } of sticks) {
        const walks = moving.move === 'walk' && (alone || hand === moving.stick);
        const turns = moving.move !== 'walk' || alone || hand !== moving.stick;
        if (walks) {
            const push = Math.min(1, Math.hypot(x, y)), kept = past(push) / (push || 1);
            result.side = alone ? 0 : x * kept;
            result.ahead = alone ? -past(y) : -y * kept;
            result.by = hand;
        }
        if (turns && Math.abs(x) > Math.abs(y) && Math.abs(past(x)) > Math.abs(result.turn)) result.turn = past(x);
    }
    return result;
}
