/**
 * actions.js — one set of VR actions for the whole arcade, for controllers and hands.
 *
 *   Trigger or pinch     select: press what you point at
 *   Grip or fist         grab: hold a thing
 *   Thumbstick           moves you; left and right turn in steps
 *   B or Y               opens the handheld menu (handheld.js)
 *   A or X               use what you stand at, or lift: held to go up, where a game lets you fly
 *   Thumb gestures       hands only: swipe left/right turns, forward/back steps, tap aims
 *
 * Either hand does everything. The Quest's own menu button and palm pinch are left alone:
 * they take you out of VR (developers.meta.com/horizon/documentation/web/webxr-hands).
 * The mapping follows Meta's locomotion and interaction input maps
 * (developers.meta.com/vr/design/locomotion-input-maps). A hand's thumb gestures sit on
 * buttons 5 to 9 of its gamepad and fire no events, so they are read every frame.
 *
 * Usage, once a frame:
 *   const read = createActions();
 *   for (const a of read(session.inputSources)) { a.source, a.isHand, a.turn, … }
 */

const GESTURES = ['left', 'right', 'forward', 'back', 'tap'];
const FIRST_GESTURE_BUTTON = 5;
const PUSHED = 0.7;
const CENTERED = 0.3;

const pressed = (gamepad, i) => Boolean(gamepad && gamepad.buttons[i] && gamepad.buttons[i].pressed);

export function createActions() {
    const memory = new WeakMap();

    return function read(inputSources) {
        return Array.from(inputSources || []).filter(s => s.targetRayMode === 'tracked-pointer').map(source => {
            const gamepad = source.gamepad;
            const isHand = Boolean(source.hand);
            const was = memory.get(source) || { gestures: [], flick: null, stickClick: false, menu: false };

            // A flick counts once, until the stick comes back to the middle.
            const x = !isHand && gamepad && gamepad.axes.length > 3 ? gamepad.axes[2] : 0;
            const y = !isHand && gamepad && gamepad.axes.length > 3 ? gamepad.axes[3] : 0;
            let flick = was.flick;
            let began = null;
            if (Math.hypot(x, y) < CENTERED) flick = null;
            else if (!flick && Math.hypot(x, y) > PUSHED) {
                flick = began = Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'forward' : 'back');
            }

            const gestures = GESTURES.map((_, i) => isHand && pressed(gamepad, FIRST_GESTURE_BUTTON + i));
            const gesture = GESTURES.find((_, i) => gestures[i] && !was.gestures[i]) || null;
            const stickClick = !isHand && pressed(gamepad, 3);
            const menu = !isHand && pressed(gamepad, 5);
            memory.set(source, { gestures, flick, stickClick, menu });

            const step = began || gesture;
            return {
                source,
                isHand,
                select: pressed(gamepad, 0),
                grab: pressed(gamepad, 1),
                stick: { x, y },
                turn: step === 'left' ? -1 : step === 'right' ? 1 : 0,       // once per flick or swipe
                stepBack: step === 'back',
                stepForward: gesture === 'forward',
                stickForward: flick === 'forward',                           // true while held
                tap: gesture === 'tap',
                lift: !isHand && pressed(gamepad, 4),                        // true while held
                cancel: stickClick && !was.stickClick,
                menu: menu && !was.menu
            };
        });
    };
}

// Whether this is a headset's own browser. Phones and computers can report that they open VR
// too, so vrSupported() alone doesn't mean that someone has a headset on.
export const inHeadset = () => /OculusBrowser|PicoBrowser|Wolvic|\bQuest\b/.test(navigator.userAgent);

export async function vrSupported() {
    if (!navigator.xr) return false;
    try {
        return await navigator.xr.isSessionSupported('immersive-vr');
    } catch {
        return false;
    }
}
