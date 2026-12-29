// vr.js — River Run in a headset.
//
// The river is a model about 3 m wide in front of the player, who stays still:
// only the boat and the water move, so nothing pulls the view around. The game
// itself (obstacles, shots, score) is the one in index.html, reached through
// window.riverRunGame; this file adds the view, the hands and the menus.
//
// Moving and shooting are separate actions, so both can happen at once,
// with one hand or two:
//
//   Controllers: thumbstick steers, or hold grip to drag the boat.
//                Trigger shoots, and so does A or X.
//   Hands:       the boat follows the hand that pressed Start: point where it
//                should go. A pinch shoots, with that hand or the other one.
//   Menus:       either hand; point and select, or touch.
//
// These match the town (shared/3d). The palm pinch and the Meta button belong to the headset and are left alone.
// Input is read from the WebXR session directly rather than through three.js
// r128's controller objects, so swapping controllers for hands mid-game works.

import { inHeadset } from '../../shared/vr/actions.js';
import { stickAxis, pointedX, dragToX, pickTarget, leadDirection, buttonAt, fingerPress } from './vr-input.js';

const THREE = window.THREE;
const game = window.riverRunGame;

const UNITS_PER_METRE = 4.5;                     // the 15-unit river becomes 3.3 m
const HEAD = { x: 0, y: 4, z: -8.1 };            // 1 m above the water, 1.8 m behind the boat
const DRAG_GAIN = 26;                            // river units per metre of hand travel
const POINT_REACH = 14;                          // river units past the boat where pointing stops counting
const LOST_HAND_MS = 800;                        // a steering hand gone this long gives the boat to the other
const SHOT_DOTS = 6;                              // between the boat and what it aims at
const AIM_HINT_MS = 8000;
const AIM_ANGLE = 7;                             // degrees either side of the pointer
const MENU_GUARD_MS = 700;                       // a shot at the moment of a crash isn't "Restart"
const TOUCH_RANGE = 0.12;                        // metres: closer than this, the finger takes over from the ray
const STEER_COLOR = 0xfb923c;                    // the boat's orange: this hand moves it
const SHOOT_COLOR = 0xfde047;                    // the shots' yellow
const FONT = 'system-ui, sans-serif';

let session = null;
let giveBack = null;                              // the town lent us its headset, and wants it back
let rig, origin, scenery, menu, hud, pauseButton;
let hands = new Map();                           // XRInputSource → what that hand is doing
let paused = false;
let inSettings = false;           // the menu shows its settings
let aimHintUntil = 0;                            // the first cross a player ever sees is explained
let started = false;                             // a run has been played since entering VR
let menuShownAt = 0;
let lastTime = 0;
let needsRecentre = true;
let pointsScaled = false;
let savedPointSizes = null;
let savedNear = 0.1;

const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const m1 = new THREE.Matrix4();
const q1 = new THREE.Quaternion();
const raycaster = new THREE.Raycaster();

const playing = () => !game.isGameOver && !paused;
const usingHands = () => [...hands.values()].some(h => h.source.hand);

let boatSide = 'right';                          // the bare hand the boat follows
let boatHandSeen = 0;
const steersByHand = h => !!h.source.hand && h.source.handedness === boatSide;

// ── Panels: a canvas with buttons, floating in front of the player ───────────

class Panel {
  constructor(widthPx, heightPx, widthMetres) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = widthPx;
    this.canvas.height = heightPx;
    this.w = widthMetres;
    this.h = widthMetres * heightPx / widthPx;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.minFilter = THREE.LinearFilter;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(this.w, this.h),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, fog: false })
    );
    this.buttons = [];
    this.drawn = '';
  }

  /** Redraws only when what it shows has changed. */
  show(content, hover, pressed) {
    const key = JSON.stringify([content, hover, pressed]);
    if (key === this.drawn) return;
    this.drawn = key;
    this.buttons = content.buttons || [];
    const ctx = this.canvas.getContext('2d');
    const { width, height } = this.canvas;
    ctx.clearRect(0, 0, width, height);
    if (content.background) {
      ctx.fillStyle = content.background;
      roundRect(ctx, 0, 0, width, height, 40);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const line of content.lines || []) {
      ctx.font = `${line.plain ? 500 : 800} ${line.size}px ${FONT}`;
      ctx.fillStyle = line.color || '#ffffff';
      ctx.textAlign = line.left ? 'left' : 'center';
      ctx.fillText(line.text, line.x ?? width / 2, line.y);
    }
    ctx.textAlign = 'center';
    for (const b of this.buttons) {
      ctx.fillStyle = b.color || '#4a3390';
      roundRect(ctx, b.x, b.y, b.w, b.h, 24);
      ctx.fill();
      if (pressed === b.id) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); }
      if (hover === b.id) { ctx.lineWidth = 10; ctx.strokeStyle = '#ffffff'; ctx.stroke(); }
      ctx.font = `700 ${b.size || 36}px ${FONT}`;
      ctx.fillStyle = b.ink || '#ffffff';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 3);
    }
    this.texture.needsUpdate = true;
  }

  /** Metres on the panel, from its centre, to the button drawn there. */
  buttonAtLocal(x, y) {
    return buttonAt(this.buttons,
      (x / this.w + 0.5) * this.canvas.width,
      (0.5 - y / this.h) * this.canvas.height);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const SETTINGS = [
  { id: 'sound', label: 'Sound', hint: 'Music and effects', on: () => !game.muted, flip: () => game.toggleMute() },
  { id: 'autofire', label: 'Auto-fire', hint: 'The boat shoots by itself', on: () => game.autoFire, flip: () => game.setAutoFire(!game.autoFire) },
  { id: 'aim', label: 'Aim cross', hint: 'Marks what your next shot will hit', on: () => localStorage.getItem('riverRun_aimCross') !== 'false',
    flip() { localStorage.setItem('riverRun_aimCross', String(!this.on())); } }
];

function settingsContent() {
  const row = i => 160 + i * 150;
  return {
    background: 'rgba(33, 22, 80, 0.95)',
    lines: [{ text: 'Settings', size: 60, y: 80 }, ...SETTINGS.flatMap(({ label, hint }, i) => [
      { text: label, size: 42, x: 62, y: row(i) + 34, left: true },
      { text: hint, size: 32, x: 62, y: row(i) + 82, left: true, plain: true, color: '#bdb2e6' }])],
    buttons: [
      ...SETTINGS.map(({ id, on }, i) => ({ id, label: on() ? 'On' : 'Off', x: 742, y: row(i), w: 220, h: 110, size: 42, ...(on() ? { color: '#6ff5d0', ink: '#2a1238' } : {}) })),
      { id: 'back', label: 'Back', x: 62, y: 640, w: 900, h: 110, size: 46, color: '#ff9a4d', ink: '#2a1238' }
    ]
  };
}

function menuContent() {
  if (inSettings) return settingsContent();
  const crashed = started && game.isGameOver;
  const lines = [];
  if (paused) {
    lines.push({ text: 'Paused', size: 60, y: 90 }, { text: `Score ${game.score}`, size: 36, y: 180 });
  } else if (crashed) {
    const { title, lines: said, good } = game.outcome;
    lines.push({ text: title, size: title.length > 14 ? 44 : 60, y: 80 },
      { text: said[0], size: 32, y: 152 },
      { text: said.slice(1).join('  '), size: said.length > 2 ? 24 : 30, y: 206, color: good ? '#6ff5d0' : undefined });
  } else {
    lines.push({ text: 'River Runner', size: 60, y: 90 }, { text: game.mode === 'trip' ? `River ${game.river}: get to the sea` : `Endless: best ${game.best}`, size: 32, y: 180 });
  }
  const help = usingHands()
    ? ['The boat goes where you point. Pinch to shoot.', 'The hand that presses Start steers. Both can shoot.']
    : ['Thumbstick steers, or hold the grip and move your hand.', 'Trigger or A shoots. One controller does it all.'];
  help.forEach((text, i) => lines.push({ text, size: 35, plain: true, color: '#bdb2e6', y: 270 + i * 54 }));

  return {
    background: 'rgba(33, 22, 80, 0.95)',
    lines,
    buttons: [
      paused
        ? { id: 'resume', label: 'Resume', x: 62, y: 390, w: 900, h: 120, size: 52, color: '#ff9a4d', ink: '#2a1238' }
        : { id: 'start', label: crashed ? 'Play again' : 'Start', x: 62, y: 390, w: 900, h: 120, size: 52, color: '#ff9a4d', ink: '#2a1238' },
      paused
        ? { id: 'start', label: 'Restart', x: 62, y: 535, w: 435, h: 105 }
        : { id: 'watch', label: 'Just watch', x: 62, y: 535, w: 280, h: 105, size: 34, color: '#4a3390' },
      ...(paused ? [] : [{ id: 'mode', label: game.mode === 'trip' ? 'Endless' : `River ${game.river}`, x: 372, y: 535, w: 280, h: 105, size: 34, color: '#4a3390' }]),
      paused
        ? { id: 'settings', label: 'Settings', x: 527, y: 535, w: 435, h: 105 }
        : { id: 'settings', label: 'Settings', x: 682, y: 535, w: 280, h: 105, size: 34 },
      { id: 'leave', label: giveBack ? 'Back to town' : 'Leave VR', x: 62, y: 665, w: 900, h: 95, size: 34, color: '#4a3390' }
    ]
  };
}

function press(id, h) {
  if (h.source.hand && ['start', 'resume', 'mode'].includes(id)) boatSide = h.source.handedness;
  if (id === 'pause') return setPaused(true);
  if (id === 'resume') return setPaused(false);
  if (id === 'settings' || id === 'back') {
    menuShownAt = performance.now();
    inSettings = id === 'settings';
    return;
  }
  const setting = SETTINGS.find(s => s.id === id);
  if (setting) return setting.flip();
  if (id === 'leave') return leave();
  if (id === 'mode') game.mode = game.mode === 'trip' ? 'endless' : 'trip';
  if (id === 'start' || id === 'watch' || id === 'mode') {
    if (game.isGameOver === false) game.endRun();   // Restart from the pause menu
    paused = false;
    started = true;
    game.start(id === 'watch');
  }
}

function setPaused(on) {
  if (on === paused || (on && game.isGameOver)) return;
  paused = on;
  if (on) menuShownAt = performance.now();
  letGoOfEverything();
}

function letGoOfEverything() {
  for (const h of hands.values()) { h.steer = null; h.pressed = null; }
}

// ── The scene around the river ───────────────────────────────────────────────

function build() {
  rig = new THREE.Group();                       // the player's place in the river, in metres
  rig.position.set(HEAD.x, HEAD.y, HEAD.z);
  rig.rotation.y = Math.PI;                      // WebXR looks along -z; the river runs along +z
  rig.scale.setScalar(UNITS_PER_METRE);
  origin = new THREE.Group();                    // undoes wherever the head was at the last recentre
  origin.matrixAutoUpdate = false;
  rig.add(origin);

  menu = new Panel(1024, 790, 0.66);
  menu.mesh.position.set(0, -0.16, -0.58);
  menu.mesh.rotation.x = -0.25;
  hud = new Panel(1024, 230, 2);
  hud.mesh.position.set(0, 0.3, -3.2);
  pauseButton = new Panel(256, 128, 0.13);
  // Beside the river and above it, so a hand steering the boat never points here.
  pauseButton.mesh.position.set(-0.42, -0.06, -0.5);
  pauseButton.mesh.rotation.set(-0.1, 0.65, 0);
  rig.add(menu.mesh, hud.mesh, pauseButton.mesh);

  // A river bed and two still banks: the points alone read as empty space in a
  // headset, and something that never moves keeps the view steady.
  scenery = new THREE.Group();
  const flat = (width, x, y, color) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, 90), new THREE.MeshBasicMaterial({ color }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, 25);
    return mesh;
  };
  scenery.add(flat(18, 0, -0.75, 0x0b2f4a), flat(40, 29, -0.45, 0x1f4d3a), flat(40, -29, -0.45, 0x1f4d3a));
}

/** Puts the river straight ahead of wherever the player is looking now. */
function recentre(pose) {
  const { position: p, orientation: o } = pose.transform;
  v1.set(0, 0, -1).applyQuaternion(q1.set(o.x, o.y, o.z, o.w));
  q1.setFromAxisAngle(v2.set(0, 1, 0), Math.atan2(-v1.x, -v1.z));
  origin.matrix.compose(v1.set(p.x, p.y, p.z), q1, v2.set(1, 1, 1)).invert();
  origin.updateMatrixWorld(true);
  needsRecentre = false;
}

/**
 * three.js r128 sizes points from the page's canvas and in river units, so in a
 * headset they come out many times too big. This converts them once per session.
 */
function scalePoints(view) {
  const viewport = session.renderState.baseLayer.getViewport(view);
  const pageHeight = game.renderer.getSize(new THREE.Vector2()).y;
  if (!viewport || !viewport.height || !pageHeight) return;
  const k = view.projectionMatrix[5] * viewport.height / pageHeight / UNITS_PER_METRE
    / game.renderer.getPixelRatio();             // the page's, which three.js applies here too
  savedPointSizes = game.pointClouds.map(points => [points.material, points.material.size]);
  for (const [material, size] of savedPointSizes) material.size = size * k;
  pointsScaled = true;
}

// ── Hands and controllers ────────────────────────────────────────────────────

function addHand(source) {
  const h = {
    source,
    group: new THREE.Group(),
    rayOrigin: new THREE.Vector3(), rayDir: new THREE.Vector3(), hasRay: false,
    x: 0, hasGrip: false,                        // metres to the player's right
    steer: null, pressed: null, hover: null,
    tip: null, armed: new Map(), touching: false,
    buttonHeld: false
  };
  h.line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, fog: false })
  );
  h.line.matrixAutoUpdate = false;
  h.line.frustumCulled = false;
  h.cursor = new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }));
  h.aim = gunSight();
  h.aim.visible = false;
  game.scene.add(h.aim);

  const skin = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7 });
  if (source.hand) {
    h.joints = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), skin, source.hand.size);
    h.joints.frustumCulled = false;
    h.bones = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), skin, source.hand.size);
    h.bones.frustumCulled = false;
    h.group.add(h.joints, h.bones);
  } else {
    h.body = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.11, 12), skin);
    h.body.rotation.x = Math.PI / 2;
    h.grip = new THREE.Group();
    h.grip.matrixAutoUpdate = false;
    h.grip.add(h.body);
    h.group.add(h.grip);
  }
  h.group.add(h.line);
  origin.add(h.group);
  rig.add(h.cursor);
  hands.set(source, h);
  return h;
}

function removeHand(source) {
  const h = hands.get(source);
  if (!h) return;
  origin.remove(h.group);
  rig.remove(h.cursor);
  game.scene.remove(h.aim);
  for (const root of [h.group, h.cursor, h.aim]) {
    root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  }
  hands.delete(source);
}

/** Reads where one hand is. Everything is kept relative to the rig, in metres. */
function readHand(h, frame, space) {
  const ray = frame.getPose(h.source.targetRaySpace, space);
  h.hasRay = !!ray;
  if (ray) {
    m1.fromArray(ray.transform.matrix);
    h.line.matrix.copy(m1);
    m1.premultiply(origin.matrix);
    h.rayOrigin.setFromMatrixPosition(m1);
    h.rayDir.set(0, 0, -1).transformDirection(m1);
  }

  const grip = h.source.gripSpace ? frame.getPose(h.source.gripSpace, space) : ray;
  h.hasGrip = !!grip;
  if (grip) {
    const p = grip.transform.position;
    h.x = v1.set(p.x, p.y, p.z).applyMatrix4(origin.matrix).x;
    if (h.grip) h.grip.matrix.fromArray(grip.transform.matrix);
  }

  h.tip = null;
  if (h.joints) {
    let i = 0;
    let wrist = null;
    let previous = null;                         // the joint before this one on the same finger
    for (const [name, joint] of h.source.hand) {
      const pose = frame.getJointPose(joint, space);
      const at = pose && new THREE.Vector3().copy(pose.transform.position);
      const r = pose ? pose.radius || 0.008 : 0;
      h.joints.setMatrixAt(i, m1.compose(at || v1.set(0, 0, 0), q1.identity(), v2.set(r, r, r)));
      if (name === 'wrist') wrist = at;
      const from = name.endsWith('metacarpal') ? wrist : previous;
      h.bones.setMatrixAt(i, boneMatrix(from, at, r * 0.85));
      if (name === 'index-finger-tip' && at) h.tip = at.clone().applyMatrix4(origin.matrix);
      previous = at;
      i++;
    }
    h.joints.visible = h.bones.visible = !!wrist;
    h.joints.instanceMatrix.needsUpdate = h.bones.instanceMatrix.needsUpdate = true;
  }
  if (h.grip) h.grip.visible = h.hasGrip;
}

/** A cylinder of radius `r` from one joint to the next, or nothing if either is lost. */
function boneMatrix(from, to, r) {
  if (!from || !to || from.equals(to)) return m1.makeScale(0, 0, 0);
  const along = v1.copy(to).sub(from);
  const length = along.length();
  q1.setFromUnitVectors(v2.set(0, 1, 0), along.divideScalar(length));
  return m1.compose(along.copy(from).add(to).multiplyScalar(0.5), q1, v2.set(r, length, r));
}

const activePanels = () => (playing() ? [pauseButton] : [menu]);

/** What a hand is pointing at on the panels: { panel, button, point } or null. */
function pointAtPanels(h) {
  if (!h.hasRay) return null;
  raycaster.ray.origin.copy(h.rayOrigin).applyMatrix4(rig.matrixWorld);
  raycaster.ray.direction.copy(h.rayDir).transformDirection(rig.matrixWorld);
  for (const panel of activePanels()) {
    const hit = raycaster.intersectObject(panel.mesh)[0];
    if (!hit) continue;
    const local = panel.mesh.worldToLocal(hit.point.clone());
    return { panel, button: panel.buttonAtLocal(local.x, local.y), point: rig.worldToLocal(hit.point.clone()) };
  }
  return null;
}

/** Direct touch: a fingertip pushed through a button presses it. */
function touchPanels(h) {
  h.touching = false;
  if (!h.tip) return null;
  let touched = null;
  for (const panel of activePanels()) {
    const local = panel.mesh.worldToLocal(rig.localToWorld(v1.copy(h.tip)));
    const over = Math.abs(local.x) < panel.w / 2 && Math.abs(local.y) < panel.h / 2;
    if (!over || local.z > TOUCH_RANGE || local.z < -0.08) { h.armed.set(panel, local.z >= 0.02); continue; }
    h.touching = true;
    const step = fingerPress(!!h.armed.get(panel), local.z);
    h.armed.set(panel, step.armed);
    h.hover = panel.buttonAtLocal(local.x, local.y);
    if (step.pressed && h.hover) touched = h.hover;
  }
  return touched;
}

/** A cross on what the next shot will hit, and dots from the boat to it. A ring looked like something to pick up. */
function gunSight() {
  const material = new THREE.MeshBasicMaterial({ color: 0xff5570, fog: false, depthTest: false, transparent: true });
  const sight = new THREE.Group(), cross = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.6), material);
    tick.position.set(Math.sin(i * Math.PI / 2) * 0.65, Math.cos(i * Math.PI / 2) * 0.65, 0);
    tick.rotation.z = -i * Math.PI / 2;
    cross.add(tick);
  }
  cross.add(new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), material));
  const dot = new THREE.SphereGeometry(0.09, 8, 6);
  sight.userData = { cross, dots: Array.from({ length: SHOT_DOTS }, () => new THREE.Mesh(dot, material)) };
  sight.add(cross, ...sight.userData.dots);
  sight.traverse(part => { part.renderOrder = 5; });
  return sight;
}

function placeSight(sight, target) {
  const { cross, dots } = sight.userData;
  cross.position.copy(target);
  cross.lookAt(rig.position);
  dots.forEach((dot, i) => dot.position.copy(game.muzzle).lerp(target, (i + 1) / (dots.length + 1.5)));
}

/** The obstacle a hand is pointing at, in river coordinates. */
function aimedObstacle(h) {
  if (!h.hasRay) return null;
  const from = rig.localToWorld(v1.copy(h.rayOrigin));
  const dir = v2.copy(h.rayDir).transformDirection(rig.matrixWorld);
  const ahead = game.obstacles.filter(o => o.mesh.position.z > game.boat.position.z + 1);
  const i = pickTarget(from, dir, ahead.map(o => o.mesh.position), AIM_ANGLE);
  return i < 0 ? null : ahead[i];
}

function shoot(h) {
  game.takeOver();
  const target = aimedObstacle(h) || game.nearestObstacleAhead();
  const direction = target && leadDirection(game.muzzle, game.meetingPoint(target), game.shotSpeed, game.speed);
  const shot = game.shoot(direction ? new THREE.Vector3(direction.x, direction.y, direction.z) : null);
  buzz(h, shot ? 0.35 : 0.1, shot ? 35 : 15);
}

function takeBoat(h) {
  if (!h.hasGrip) return;
  game.takeOver();
  // One hand steers at a time: the newest grab wins.
  for (const other of hands.values()) other.steer = null;
  h.steer = { handStart: h.x, boatStart: game.steeredX };
}

/** The boat goes where the steering hand points, so a pinch is free to shoot. */
function followHand(time, step) {
  if (game.watching) return;
  const bare = [...hands.values()].filter(h => h.source.hand);
  let h = bare.find(steersByHand);
  if (h && h.hasRay) boatHandSeen = time;
  else if (time - boatHandSeen > LOST_HAND_MS && (h = bare.find(other => other.hasRay))) boatSide = h.source.handedness;
  if (!h || !h.hasRay || pointAtPanels(h)) return;
  const from = rig.localToWorld(v1.copy(h.rayOrigin));
  const dir = v2.copy(h.rayDir).transformDirection(rig.matrixWorld);
  const target = pointedX(from, dir, game.boat.position.y, game.boat.position.z + POINT_REACH);
  // Easing takes the shake out of a hand held in the air.
  if (target !== null) game.moveBoat(game.steeredX + (target - game.steeredX) * (1 - Math.pow(0.75, step)));
}

function buzz(h, strength, ms) {
  const actuator = h.source.gamepad?.hapticActuators?.[0];
  try { actuator?.pulse?.(strength, ms)?.catch?.(() => {}); } catch { /* no motor in a hand */ }
}

function onInput(event) {
  const h = hands.get(event.inputSource) || addHand(event.inputSource);
  const space = game.renderer.xr.getReferenceSpace();
  if (!needsRecentre && space) readHand(h, event.frame, space);

  if (event.type === 'selectstart') {
    if (h.touching) return;                      // the fingertip is doing the pressing
    const at = pointAtPanels(h);
    if (at) {
      if (performance.now() - menuShownAt > MENU_GUARD_MS) h.pressed = at.button;
    } else if (playing()) {
      shoot(h);
    }
  } else if (event.type === 'selectend') {
    // Fingers shift as a pinch opens, so letting go anywhere on the panel counts.
    const button = h.pressed;
    h.pressed = null;
    if (button && pointAtPanels(h)) { buzz(h, 0.5, 40); press(button.id, h); }
  } else if (event.type === 'squeezestart') {
    if (playing() && !h.source.hand) { takeBoat(h); buzz(h, 0.2, 25); }
  } else if (event.type === 'squeezeend') {
    h.steer = null;
  }
}

// ── Every frame ──────────────────────────────────────────────────────────────

function onFrame(time, frame) {
  if (!frame || !session) return;
  const space = game.renderer.xr.getReferenceSpace();
  const pose = space && frame.getViewerPose(space);
  if (!pose) return;
  if (!paused) window.KamekoStats?.beat();
  if (needsRecentre) recentre(pose);
  if (!pointsScaled) scalePoints(pose.views[0]);

  for (const source of [...hands.keys()]) if (![...session.inputSources].includes(source)) removeHand(source);
  for (const source of session.inputSources) {
    if (source.targetRayMode === 'tracked-pointer' && !hands.has(source)) addHand(source);
  }

  let stick = 0;
  for (const h of hands.values()) {
    readHand(h, frame, space);
    h.hover = null;
    const touched = touchPanels(h);
    if (touched) { press(touched.id, h); continue; }
    const pad = h.source.gamepad;
    if (h.source.hand) continue;
    const push = stickAxis(pad?.axes?.[2]);
    if (Math.abs(push) > Math.abs(stick)) stick = push;
    const buttonHeld = !!pad?.buttons?.[4]?.pressed;   // A on the right, X on the left
    if (buttonHeld && !h.buttonHeld && playing()) shoot(h);
    h.buttonHeld = buttonHeld;
  }

  // Game steps are 1/60 s; headsets run at 72 to 120 frames a second.
  const step = lastTime ? Math.min((time - lastTime) / (1000 / 60), 3) : 1;
  lastTime = time;
  if (playing()) {
    if (stick) game.takeOver();
    game.steer(stick);
    const holder = [...hands.values()].find(h => h.steer);
    if (holder && holder.hasGrip) {
      game.moveBoat(dragToX(holder.steer.boatStart, holder.steer.handStart, holder.x, DRAG_GAIN));
    }
    if (!holder && !stick) followHand(time, step);
    const before = game.score, carried = game.carrying, shots = game.ammo.left;
    game.update(step);
    if (game.isGameOver) {
      menuShownAt = performance.now();
      letGoOfEverything();
      for (const h of hands.values()) buzz(h, 1, 250);
    } else if (game.score - before >= 5 || game.carrying !== carried || game.ammo.left > shots + 1) {
      for (const h of hands.values()) buzz(h, 0.6, 50);
    }
  } else if (started && game.isGameOver) {
    game.afterRun(step);                         // the wreck, or sailing out to sea; the view never shakes
  }
  game.boat.material.emissive.setHex([...hands.values()].some(h => h.steer || (playing() && steersByHand(h) && h.hasRay)) ? 0x552200 : 0x000000);

  draw();
  game.renderer.render(game.scene, game.camera);
}

/** The score, then the fork ahead or the stretch the boat is in and what it carries. */
function hudLines() {
  const { fork, trip, ammo } = game;
  const lines = [{ text: `Score ${game.score}`, x: 256, size: 44, y: 47 },
    { text: '●'.repeat(ammo.left) + '○'.repeat(ammo.hold - ammo.left), x: 720, size: 40, y: 45, color: ammo.left ? '#ffd166' : '#ff8570' }];
  if (fork) {
    lines.push({ text: `◄ ${fork.left[0]}`, x: 256, y: 120, size: 32 }, { text: fork.left[1], x: 256, y: 180, size: 46, plain: true, color: '#6ff5d0' },
      { text: `${fork.right[0]} ►`, x: 768, y: 120, size: 32 }, { text: fork.right[1], x: 768, y: 180, size: 46, plain: true, color: '#6ff5d0' });
  } else if (performance.now() < aimHintUntil) {
    lines.push({ text: 'The red cross is what you’ll hit.', y: 120, size: 42, plain: true },
      { text: usingHands() ? 'Pinch to shoot it.' : 'Pull the trigger to shoot it.', y: 180, size: 42, plain: true, color: '#6ff5d0' });
  } else if (!ammo.left && !game.watching) {
    lines.push({ text: 'Out of shots: dodge, or ride over a crate.', y: 120, size: 42, plain: true, color: '#ffd166' });
  } else if (trip) {
    const stretch = window.riverTrip.STRETCHES[window.riverTrip.stretchOf(trip)];
    lines.push({ text: `${stretch.name}: ${stretch.hint}`, y: 120, size: 42, plain: true },
      { text: game.carrying, y: 180, size: 42, plain: true, color: '#6ff5d0' });
  }
  return lines;
}

function draw() {
  const { bed, grass } = game.banks;
  scenery.children.forEach((flat, i) => flat.material.color.set(i ? grass : bed));
  menu.mesh.visible = !playing();
  hud.mesh.visible = pauseButton.mesh.visible = playing();

  let hover = null;
  let pressed = null;
  for (const h of hands.values()) {
    const at = h.touching ? null : pointAtPanels(h);
    if (h.joints) h.joints.material.color.setHex(steersByHand(h) ? STEER_COLOR : SHOOT_COLOR);
    if (at) h.hover = at.button;
    if (h.hover) hover = h.hover.id;
    if (h.pressed) pressed = h.pressed.id;

    h.cursor.visible = !!at;
    if (at) h.cursor.position.copy(at.point);
    h.line.visible = h.hasRay && !h.touching;
    // The line stops at a panel; over the river it stays short and out of the way.
    const length = at ? at.point.distanceTo(h.rayOrigin) : 0.35;
    h.line.matrix.scale(v1.set(1, 1, length));

    const target = playing() && !at && !game.watching && game.ammo.left && localStorage.getItem('riverRun_aimCross') !== 'false' ? aimedObstacle(h) : null;
    h.aim.visible = !!target;
    if (target) {
      placeSight(h.aim, target.mesh.position);
      if (!localStorage.getItem('riverRun_sawAim')) {
        localStorage.setItem('riverRun_sawAim', 'true');
        aimHintUntil = performance.now() + AIM_HINT_MS;
      }
    }
  }

  if (menu.mesh.visible) menu.show(menuContent(), hover, pressed);
  else {
    hud.show({ lines: hudLines() });
    pauseButton.show({ buttons: [{ id: 'pause', label: 'Pause', x: 6, y: 6, w: 244, h: 116, size: 34, color: '#4a3390' }] }, hover, pressed);
  }
}

// ── In and out of VR ─────────────────────────────────────────────────────────

/** With no arguments, starts VR from this page. The 3D town lends its own session instead. */
async function enterVR(lent = null, back = null) {
  if (session) return;
  game.startAudio();                             // needs this tap; music is still muted if it was
  const next = lent || await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['hand-tracking'] });
  session = next;
  giveBack = back;
  if (!rig) build();
  hands = new Map();
  paused = inSettings = false;
  started = false;
  needsRecentre = true;
  pointsScaled = false;
  lastTime = 0;
  menuShownAt = 0;

  for (const type of ['selectstart', 'selectend', 'squeezestart', 'squeezeend']) next.addEventListener(type, onInput);
  next.addEventListener('visibilitychange', onVisibility);

  try {
    game.enterVR();
    game.scene.add(rig, scenery);
    game.scene.fog = new THREE.Fog(game.scene.background, 7.5, 11.5);
    savedNear = game.camera.near;
    game.camera.near = 0.05;
    origin.add(game.camera);
    const { xr } = game.renderer;
    xr.enabled = true;
    xr.setReferenceSpaceType('local');
    await xr.setSession(next);
    // After setSession, so three.js has let go of the headset before we redraw the page.
    next.addEventListener('end', leftVR);
    xr.getReferenceSpace().addEventListener('reset', () => { needsRecentre = true; });
    game.renderer.setAnimationLoop(onFrame);
  } catch (err) {
    if (!lent) await next.end().catch(() => {});
    leftVR();
    throw err;
  }
}

function onVisibility() {
  if (session.visibilityState !== 'visible') setPaused(true);   // the headset's own menu is open
}

function leave() {
  if (!session) return;
  if (!giveBack) return session.end();
  const back = giveBack;
  leftVR();
  back();
}

function leftVR() {
  if (!session) return;
  for (const type of ['selectstart', 'selectend', 'squeezestart', 'squeezeend']) session.removeEventListener(type, onInput);
  session.removeEventListener('visibilitychange', onVisibility);
  session.removeEventListener('end', leftVR);
  session = giveBack = null;
  for (const source of [...hands.keys()]) removeHand(source);
  game.renderer.setAnimationLoop(null);
  game.renderer.xr.enabled = false;
  game.scene.remove(rig, scenery);
  game.scene.fog = null;
  if (savedPointSizes) for (const [material, size] of savedPointSizes) material.size = size;
  savedPointSizes = null;
  game.boat.material.emissive.setHex(0);
  origin.remove(game.camera);
  game.camera.near = savedNear;
  game.camera.scale.set(1, 1, 1);
  paused = false;
  game.leaveVR();
}

window.kamekoVR = { enter: enterVR };            // for the 3D town: see shared/3d/lend.js

const button = document.getElementById('start-vr-button');
button.classList.toggle('quiet', !inHeadset()); // a small last line on phones and computers
async function offerVR() {
  const ok = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
  button.style.display = ok ? '' : 'none';
}
if (navigator.xr) {
  offerVR();
  navigator.xr.addEventListener?.('devicechange', offerVR);
}
button.addEventListener('click', () => {
  enterVR().catch(err => {
    console.error('River Run could not start VR', err);
    game.say("VR didn't start. Try again.");
  });
});
