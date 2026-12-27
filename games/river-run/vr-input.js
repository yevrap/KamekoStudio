// vr-input.js — the arithmetic behind River Run's VR controls. No DOM, no
// Three.js, no headset, so tests/river-run-vr.test.mjs can check it in Node.
//
// Points and directions are plain { x, y, z }. "Game" coordinates are the
// river's own: +z is upstream, and because the player looks upstream, +x is on
// their LEFT.

/** A thumbstick reading with the drift near the centre removed, still -1 to 1. */
export function stickAxis(value, deadzone = 0.15) {
  const v = Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0;
  const size = Math.abs(v);
  return size <= deadzone ? 0 : Math.sign(v) * (size - deadzone) / (1 - deadzone);
}

/**
 * Where a held boat goes. `handStart` and `handNow` are metres to the player's
 * right; `gain` is how many river units one metre of hand travel covers.
 */
export function dragToX(boatStart, handStart, handNow, gain) {
  return boatStart - (handNow - handStart) * gain;
}

/**
 * The river column someone is pointing at: where the line meets the water, or
 * where it crosses `farZ` if it would meet it beyond that. Null when it points
 * away from the river.
 */
export function pointedX(origin, dir, waterY, farZ) {
  if (dir.z <= 0.05) return null;
  let t = (farZ - origin.z) / dir.z;
  if (dir.y < 0) t = Math.min(t, (waterY - origin.y) / dir.y);
  return origin.x + dir.x * t;
}

/**
 * The index of the point closest to the line someone is pointing along, or -1
 * if none is within `maxAngleDeg` of it.
 */
export function pickTarget(origin, dir, points, maxAngleDeg) {
  const dirLength = Math.hypot(dir.x, dir.y, dir.z);
  let best = -1;
  let bestCos = Math.cos(maxAngleDeg * Math.PI / 180);
  if (!dirLength) return best;
  points.forEach((p, i) => {
    const x = p.x - origin.x, y = p.y - origin.y, z = p.z - origin.z;
    const length = Math.hypot(x, y, z);
    if (!length) return;
    const cos = (x * dir.x + y * dir.y + z * dir.z) / (length * dirLength);
    if (cos >= bestCos) { bestCos = cos; best = i; }
  });
  return best;
}

/**
 * The direction to shoot so the shot meets a target drifting toward -z at
 * `drift` per frame. Null when they would only meet beside or behind the boat.
 */
export function leadDirection(from, target, shotSpeed, drift) {
  const x = target.x - from.x, y = target.y - from.y, z = target.z - from.z;
  // |target + drift·t − from| = shotSpeed·t, solved for t.
  const a = shotSpeed * shotSpeed - drift * drift;
  if (a <= 0) return null;
  const half = z * drift;
  const t = (-half + Math.sqrt(half * half + a * (x * x + y * y + z * z))) / a;
  const meetZ = z - drift * t;
  const length = Math.hypot(x, y, meetZ);
  if (!length || meetZ / length < 0.1) return null;
  return { x: x / length, y: y / length, z: meetZ / length };
}

/** The button under a point on a panel, in the panel's own pixels. */
export function buttonAt(buttons, x, y) {
  return buttons.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
}

/**
 * One frame of a fingertip near a panel. `depth` is metres in front of it.
 * A press needs the finger to arrive from the front, and the finger has to
 * come back out before it can press again.
 */
export function fingerPress(armed, depth, touchDepth = 0.005, releaseDepth = 0.02) {
  if (depth >= releaseDepth) return { armed: true, pressed: false };
  if (armed && depth <= touchDepth) return { armed: false, pressed: depth > -0.08 };
  return { armed, pressed: false };
}
