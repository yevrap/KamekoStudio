// How far a bare hand pushes its walking stick (hand-stick.js). No drawing here, so tests can check it.

export const FULL = 0.11;           // meters from the middle to a full push
const TRAIL = 1.5;                  // pushed further than this many times that, the middle comes along

// How far the stick is pushed, as a thumbstick would say it: x to the right, y back, up to 1.
// middle and hand: { x, z } in the player's space; yaw: the way you faced when you took it.
// Moves the middle along when the hand goes far, so that turning back answers at once.
export function reach(middle, hand, yaw) {
    let dx = hand.x - middle.x, dz = hand.z - middle.z;
    const far = Math.hypot(dx, dz), most = FULL * TRAIL;
    if (far > most) {
        middle.x += dx * (1 - most / far);
        middle.z += dz * (1 - most / far);
        dx *= most / far;
        dz *= most / far;
    }
    const size = Math.max(FULL, Math.hypot(dx, dz));
    return { x: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / size, y: (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / size };
}
