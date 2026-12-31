// The stick under a thumb, wherever it lands. No drawing here, so tests can check it.

export const STICK_REACH = 50;       // pixels to the ring
export const RUN_FROM = 1.7, RUN_UNTIL = 1.35;      // how far past its ring you pull a stick to run, and to walk again
const TRAILS_FROM = 2.1;             // further than this the ring comes along, so turning back is a short way
const CLOSEST = 20, MARGIN = 6;      // pixels

// Beside the edge of the screen the ring is smaller that way, so there is room to run.
function reachTo(from, x, y, screen) {
    const room = (at, step, size) => step > 0 ? (size - at) / step : step < 0 ? -at / step : Infinity;
    return Math.min(STICK_REACH, Math.max(CLOSEST, (Math.min(room(from.x, x, screen.w), room(from.y, y, screen.h)) - MARGIN) / RUN_FROM));
}

// from: where the ring is. at: where the thumb is. Returns { x, y }, the push, at most 1 long;
// far, 1 on the ring; and from, where the ring is now.
export function pullOf(from, at, screen) {
    const dx = at.x - from.x, dy = at.y - from.y, long = Math.hypot(dx, dy);
    if (!long) return { x: 0, y: 0, far: 0, from };
    const x = dx / long, y = dy / long, reach = reachTo(from, x, y, screen);
    const far = Math.min(TRAILS_FROM, long / reach), push = Math.min(1, far), behind = long - far * reach;
    return { x: x * push, y: y * push, far, from: { x: from.x + x * behind, y: from.y + y * behind } };
}
