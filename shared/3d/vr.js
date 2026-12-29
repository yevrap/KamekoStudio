// VR mode: you stand in the town at life size, and walk, point or hop, as you choose (moving.js).
// The controls are the arcade's shared set: see shared/vr/actions.js.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { createActions } from '../vr/actions.js';
import { fly, lowest, landingAt, nearestLanding, CEILING, GRAVITY, JUMP, BOUNCE } from './flight.js';
import { hopArc, groundAt, groundToward, walk, canStand, floorUnder, nearestOpen, findPath, areaAt } from './town.js';
import { createHandheld } from '../vr/handheld.js';
import { board, writeOn } from '../vr/menu.js';
import { createPanel } from './panel.js';
import { createLender } from './lend.js';
import { gameTabs } from '../vr/game-tab.js';
import { townTabs } from './vr-menu.js';
import { loadMoving, saveMoving, readSticks, snapTo, canJump, CLOSE_BY, PACE, RUN } from './moving.js';
import { createHandSticks } from './hand-stick.js';
import { reach } from './reach.js';
import { createLabels, labelsFor } from './vr-labels.js';
import { isMuted, setMuted, jump as jumpSound, bounce as bounceSound } from './sfx.js';
import { createHandModel, createControllerModel } from './hands.js';

const STEP = 0.8;
const FLY_STEP = 3;            // meters up or down, in one blink
const FLY_PACE = 0.5;          // times as fast up as on a screen
const SIGN_REACH = 14;          // meters you can point at a game from
const BLINK_OUT = 0.1;
const BLINK_IN = 0.18;
const TABLE_EYES = 1.27;      // how high your eyes should be to look down on a table's cards
const HOPS_LEARNED = 3;       // the help board goes away once you have hopped this often,
const WALK_LEARNED = 8;       // or walked this many meters
const TURN_AGAIN = 0.4;       // seconds between steps while you hold the stick to the side
const TURN_SPEED = 1.9;       // radians a second, turning smoothly
const QUICK = 500;            // milliseconds: a shorter pinch that pushes nothing hops where you point
const PUSHED = 0.3;           // how far, of a full push, counts as pushing the stick
const EYES = 1.55;            // how high your eyes are lifted when you play sitting down
// Dark edges: how far from the middle of your view they begin and are black, in radians.
const EDGES = { some: [0.62, 0.95], strong: [0.36, 0.62] };

// inView(from): what you can point at from there. shortcuts: () => the places on the menu, and travel(id) takes you to one. standUp leaves the table. onOutside: out of the building, to the square. fights(): 'armed' or 'unarmed' in the cellar, where you don't jump. onTouch(hand, tip): true when that hand has just touched something.
export function createVR({ renderer, scene, camera, rig, music, stats, inView, places, placeOf, exact, shortcuts, travel: goThere, standUp, onPlay, onMove, winged, wings, arranged, bag, onOutside, onSign, onPlace, onTouch, fights = () => false }) {
    const xr = renderer.xr;
    xr.enabled = true;
    xr.setReferenceSpaceType('local-floor');

    const readActions = createActions();
    const head = { local: new THREE.Vector3(), turn: new THREE.Quaternion(), yaw: 0, position: new THREE.Vector3(), forward: new THREE.Vector3(), up: new THREE.Vector3() };
    const turnOnly = new THREE.Euler(0, 0, 0, 'YXZ');
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const held = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), buzz: null };
    let arriving = null;      // where to stand on the first frame
    let welcome = false;      // open the help on the first frame
    let blink = null;         // { time, act }
    let hops = 0, walked = 0;
    let moving = loadMoving();
    let floor = 0;            // how high your feet are
    let rise = null;          // in a jump, how fast you go up, meters a second
    let lift = 0;             // how far you are raised, playing seated
    const seat = { lift: 0, head: 0, moved: 0 };     // how far you are raised at the table, and for what height
    let route = null;         // the corners still to walk through, to a place you picked
    let shade = 0;            // the dark edges, 0 to 1
    let turned = 0;           // seconds the stick has been held to the side
    let lead = null;          // the hand that pointed last
    let table = null;         // the card table you sit at

    const panel = createPanel(rig, {
        turnLeft: () => turnStep(1),
        turnRight: () => turnStep(-1),
        menu: () => toggleMenu(),
        jump: () => jump(),
        play: onPlay,
        more: onMove,
        up: () => flyStep(1),
        down: () => flyStep(-1),
        outside: onOutside
    });
    let kind = 'controller';
    const choices = {
        get: () => moving,
        set(next) {
            const height = next.height !== moving.height;
            moving = next;
            saveMoving(next);
            halt();
            if (height && !table) blinkThen(() => { sitOrStand(); standAt(head.position.x, head.position.z); });
        }
    };
    // At a table or a game's screen, the menu is about that game first. describe: see game-tab.js.
    const ofTown = townTabs({ stats: { text: stats.text, open() { menu.close(); stats.open(); } }, places: shortcuts, moving: choices, music, arranged, wings, bag, effects: { isOn: () => !isMuted(), set: on => setMuted(!on) }, kind: () => kind, go(id) { menu.close(); goThere(id); }, seated: () => Boolean(table) });
    const ofGame = () => table && table.describe && table.describe() ? gameTabs({ describe: table.describe, close: () => menu.close(), redraw: () => menu.redraw() }) : [];
    const menu = createHandheld({
        THREE, rig,
        tabs: () => [...ofGame(), ...ofTown()],
        footer: () => [
            ...table ? [{ id: 'standUp', text: table.wayOut || 'Back to the town', act() { menu.close(); standUp(); } }] : [],
            { id: 'leave', text: 'Leave VR', act: () => xr.getSession().end() }
        ]
    });
    const toggleMenu = from => { const [first] = ofGame(); menu.toggle(from, first && first.id); };
    const hideHelp = () => { if (menu.showing() === 'help') menu.close(); };

    const labels = createLabels(rig);
    const sticks = createHandSticks(rig);
    panel.follow(sticks.waiting, -0.56, 0.52, -0.24, 0.6);

    // Sitting down to play, you still see the town from a grown person's height.
    function sitOrStand() {
        lift = moving.height === 'seated' ? Math.min(0.8, Math.max(0, EYES - head.local.y)) : 0;
    }

    // A black shell round your eyes for the blink.
    const lid = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
    lid.renderOrder = 999;
    lid.visible = false;
    camera.add(lid);

    // A line in front of your eyes for a moment, for what a page would show as a note.
    const words = board(THREE, 0.62, 0.08);
    words.position.set(0, 0.17, -0.95);
    words.material.depthTest = false;
    words.renderOrder = 15;
    words.visible = false;
    camera.add(words);
    let wordsLeft = 0;

    // Dark edges while you glide keep most people well: a shell round your eyes, clear in front.
    const edges = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 24), new THREE.ShaderMaterial({
        uniforms: { from: { value: 2 }, to: { value: 2.4 } },
        vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec3 way; uniform float from, to; void main() { float a = acos(clamp(-normalize(way).z, -1.0, 1.0)); gl_FragColor = vec4(0.04, 0.02, 0.1, smoothstep(from, to, a)); }',
        side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false
    }));
    edges.renderOrder = 9;        // under the buttons
    edges.frustumCulled = false;
    edges.visible = false;
    camera.add(edges);

    const line = points => {
        const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(points * 3), 3));
        const mesh = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0xffffff, fog: false }));
        mesh.frustumCulled = false;
        mesh.visible = false;
        mesh.renderOrder = 11;
        scene.add(mesh);
        return mesh;
    };
    const arc = line(24);
    const marker = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6ff5d0, fog: false }));
    marker.visible = false;
    const marker2 = marker.clone();       // for the other bare hand
    scene.add(marker, marker2);

    const hands = [0, 1].map(i => {
        const pointer = xr.getController(i);
        const grip = xr.getControllerGrip(i);
        const controller = createControllerModel(), fingers = createHandModel();
        grip.add(controller);
        rig.add(pointer, grip, fingers.mesh);
        const hand = { pointer, controller, fingers, input: null, aim: null, landing: null, on: null, stick: null, knuckle: new THREE.Vector3(), finger: new Map(), beam: line(2), origin: new THREE.Vector3(), tip: new THREE.Vector3(), direction: new THREE.Vector3() };
        pointer.addEventListener('connected', e => {
            hand.input = e.data;
            controller.visible = !e.data.hand;
        });
        pointer.addEventListener('disconnected', () => { hand.input = hand.aim = hand.stick = hand.target = hand.calm = null; fingers.mesh.visible = false; menu.drop(pointer); if (table) table.drop(hand); });
        pointer.addEventListener('selectstart', () => {
            point(hand);
            lead = hand;
            if (hand.on && hand.on.menu) {
                buzz(hand, 0.5, 20);
                if (hand.on.id) menu.press(hand.on.id);
                else menu.grab(pointer);
                return;
            }
            if (table) return table.press(hand);
            if (hand.on) buzz(hand, 0.5, 20);
            if (steers(hand) && !(hand.on && hand.on.id && hand.on.id !== 'play')) return takeStick(hand);
            if (!hand.on && bare(hand)) return go(hand.target);
            if (hand.on && hand.on.sign) onSign(hand.on.sign, hand.on.point, hand.origin);
            else if (hand.on) panel.press(hand.on.id);
            else startAim(hand, 'select');
        });
        pointer.addEventListener('selectend', () => menu.holds(pointer) ? menu.drop(pointer) : table ? table.release(hand) : hand.stick ? dropStick(hand) : release(hand, 'select'));
        return hand;
    });

    // A short tick in a controller. Bare hands feel nothing.
    function buzz(hand, strength, ms) {
        const motor = hand.input && hand.input.gamepad && hand.input.gamepad.hapticActuators && hand.input.gamepad.hapticActuators[0];
        if (motor && motor.pulse) motor.pulse(strength, ms).catch(() => {});
    }

    // A bare hand shows with a ring where a quick pinch would take you; pointing roughly will do.
    // A pinch that you hold on to is a stick to walk with. Only one of the two ever happens:
    // a pinch that has pushed the stick, or lasted, doesn't hop.
    const bare = hand => Boolean(hand.input && hand.input.hand) && !table;
    const steers = hand => bare(hand) && moving.move === 'walk';

    function takeStick(hand) {
        halt();
        hand.stick = { middle: hand.knuckle.clone(), yaw: head.yaw, x: 0, y: 0, since: performance.now(), pushed: false, on: hand.on, to: hand.target };
    }

    function dropStick(hand) {
        const { on, to, since, pushed } = hand.stick;
        hand.stick = null;
        if (pushed || performance.now() - since > QUICK) return;
        if (on && on.sign) onSign(on.sign, on.point, hand.origin);
        else if (on) panel.press(on.id);
        else go(to);
    }

    function pushStick(hand) {
        const { stick } = hand;
        if (!stick) return;
        if (!steers(hand)) return void (hand.stick = null);
        Object.assign(stick, reach(stick.middle, hand.knuckle, stick.yaw));
        if (Math.hypot(stick.x, stick.y) > PUSHED) stick.pushed = true;
    }

    function go(target) {
        if (!target) return;
        halt();
        if (target.here) return onPlace(target);       // you stand there already: use it
        if (moving.move === 'point') return goTo(target);
        blinkThen(() => {
            arriveAt(target);
        });
        if (++hops === HOPS_LEARNED) hideHelp();
    }

    const steady = new THREE.Vector3();
    function findTarget(hand, dt) {
        // The line is smoothed, so a shaking hand holds still.
        steady.copy(hand.direction);
        if (hand.calm) hand.calm.lerp(steady, 1 - Math.exp(-dt * 9)).normalize();
        else hand.calm = steady.clone();
        // The place you are at doesn't pull the ring to it, or it would hold you there.
        const near = places(head.position).filter(p => !p.here);
        const place = hand.hit && placeOf(hand.hit) || snapTo(near, hand.origin, hand.calm, hand.target, hand.calm.y < -0.2 ? CLOSE_BY : undefined);
        if (place) return place;
        const spot = groundToward(hand.origin, hand.calm, floor);
        return spot.ok ? { x: spot.x, z: spot.z, up: spot.up || 0 } : null;
    }

    const hopping = () => moving.move === 'hop';

    function startAim(hand, by) {
        if (hand.aim) return;
        hands.forEach(h => { h.aim = null; });
        halt();
        lead = hand;
        hand.landing = null;
        hand.aim = by;
    }

    function release(hand, by) {
        if (hand.aim !== by) return;
        hand.aim = null;
        const landing = hand.landing;
        if (landing && landing.ok) goTo(landing);
    }

    // To a place you picked: hop there, or walk round whatever is between if you like that better.
    function goTo(to) {
        halt();
        if (moving.move === 'point' && !floor && !to.up) {
            const here = canStand(head.position.x, head.position.z) ? head.position : nearestOpen(head.position);
            route = findPath({ x: here.x, z: here.z }, nearestOpen(to));
            if (route) return;
        }
        blinkThen(() => {
            floor = to.up || 0;
            flying = false;
            rise = null;
            standAt(to.x, to.z);
        });
        if (++hops === HOPS_LEARNED) hideHelp();
    }

    function halt() { route = null; }

    function blinkThen(act) {
        // While your eyes open again, the next move may already start.
        if (!blink || !blink.act) blink = { time: 0, act };
    }

    function readHead(frame) {
        const pose = frame.getViewerPose(xr.getReferenceSpace());
        if (!pose) return false;
        const { position, orientation } = pose.transform;
        head.local.copy(position);
        q.copy(orientation);
        head.turn.copy(q);
        head.yaw = turnOnly.setFromQuaternion(q, 'YXZ').y;
        q.premultiply(rig.quaternion);
        head.forward.set(0, 0, -1).applyQuaternion(q);
        head.up.set(0, 1, 0).applyQuaternion(q);
        placeHead();
        return true;
    }

    const placeHead = () => head.position.copy(head.local).applyQuaternion(rig.quaternion).add(rig.position);

    // Moves the room so that your head, not the middle of your play area, is on the spot.
    function standAt(x, z) {
        v.copy(head.local).applyQuaternion(rig.quaternion);
        rig.position.set(x - v.x, table ? seat.lift : floor + lift, z - v.z);
        rig.updateMatrixWorld(true);
        placeHead();
    }

    function arriveAt({ x, z, up = 0, aim, step, turned = 0 }) {
        floor = up;
        flying = false;
        rise = null;
        if (aim && !step) rig.rotation.y = Math.atan2(x - aim.x, z - aim.z) + turned - head.yaw;
        standAt(x, z);
    }

    // The table can't move, so you do: whatever chair you are in, its cards lie as far below
    // your eyes. The table's own buttons change that, and it is remembered.
    function fitTable() {
        seat.head = head.local.y;
        seat.moved = 0;
        // A game's screen says how high your eyes should be, wherever it hangs.
        seat.lift = table.eyes !== undefined ? table.eyes - head.local.y : Math.min(0.9, Math.max(-0.5, TABLE_EYES - table.height() - head.local.y));
        standAt(table.head.x, table.head.z);
    }

    // Sat down after all, or on another chair: fit again. Leaning over the cards is not enough.
    function watchSeat(dt) {
        seat.moved = Math.abs(head.local.y - seat.head) > 0.15 ? seat.moved + dt : 0;
        if (seat.moved > 1.2 && !blink) blinkThen(() => { if (table) fitTable(); });
    }

    function turn(angle) {
        const { x, z } = head.position;
        rig.rotation.y += angle;
        standAt(x, z);
    }

    function step(ahead) {
        const a = head.yaw + rig.rotation.y;
        halt();
        blinkThen(() => {
            let p = { x: head.position.x, z: head.position.z };
            for (let i = 0; i < 8; i++) p = flying ? fly({ ...p, up: floor }, -Math.sin(a) * ahead / 8, -Math.cos(a) * ahead / 8, 0, { sinks: false }) : level(p, -Math.sin(a) * ahead / 8, -Math.cos(a) * ahead / 8);
            standAt(p.x, p.z);
        });
    }

    function act(hand, action) {
        const grabbed = action.grab && !hand.grabbing, letGo = !action.grab && hand.grabbing;
        hand.grabbing = action.grab;
        if (action.menu) toggleMenu(hand.pointer);
        if (letGo && menu.holds(hand.pointer)) return menu.drop(hand.pointer);
        if (grabbed && hand.on && hand.on.menu) return menu.grab(hand.pointer);
        if (table) {
            // At a table a grip or a fist takes a card, like the trigger or a pinch.
            if (grabbed) table.press(hand);
            if (letGo) table.release(hand);
            return;
        }
        // The stick that doesn't walk you aims a hop when you push it forward.
        const alone = hands.filter(h => h.input).length === 1;
        if (!action.isHand && (moving.move !== 'walk' || !alone && action.source.handedness !== moving.stick)) {
            if (hand.aim === 'stick') {
                if (action.cancel) hand.aim = null;
                else if (!action.stickForward) release(hand, 'stick');
            } else if (action.stickForward && !hand.stickUsed) {
                startAim(hand, 'stick');
            }
        }
        hand.stickUsed = action.stickForward;
        if (action.cancel) hand.running = true;
        if (Math.hypot(action.stick.x, action.stick.y) < 0.2) hand.running = false;
        if (hand.stick) return;           // your thumb is busy pinching
        if (action.tap && bare(hand) && !hand.on) go(hand.target);
        if (action.isHand && action.turn) turnStep(-action.turn);
        if (action.stepBack && (action.isHand || moving.move !== 'walk')) step(-STEP);
        if (action.stepForward) step(STEP);
    }

    // One step round. It is quick enough not to need a blink, unless you want little motion.
    function turnStep(way) {
        const angle = way * THREE.MathUtils.degToRad(Number(moving.turn) || 45);
        if (moving.edges === 'strong') blinkThen(() => turn(angle));
        else turn(angle);
    }

    // Walking never takes you over an edge: up and down is a hop, with a blink.
    function level({ x, z }, dx, dz) {
        const p = walk({ x, z, up: floor }, dx, dz), under = floorUnder(p.x, p.z, floor);
        return under && under.up > floor - 0.4 ? p : { x, z };
    }

    // ─── Flying, with wings on ──────────────────────────────────────────────
    // You hang where you are until you go up or down, so nothing moves that you didn't ask for.
    // A or X held rises slowly. The buttons below your view go up or down in one blink, which is
    // also how a bare hand and low motion do it. Pointing at the ground and hopping lands you.
    let flying = false, lifting = false, used = false, tick = 0;
    const outdoors = () => floor > 3 || areaAt(head.position.x, head.position.z) === 'town';
    const canFly = () => !table && winged() && outdoors();

    function flyStep(way) {
        if (!flying && (way < 0 || !canFly())) return;
        halt();
        blinkThen(() => {
            let { x, z } = head.position, up = floor + way * FLY_STEP;
            const low = lowest(x, z);
            flying = true;
            rise = null;
            if (way > 0) up = Math.min(CEILING, Math.max(up, low));
            else if (up <= low + 0.3) {
                if (landingAt(x, z, floor) === null) ({ x, z } = nearestLanding(x, z));
                up = landingAt(x, z, CEILING);
                flying = false;
            }
            floor = up;
            standAt(x, z);
        });
    }

    // Set down at once, where you can stand: the wings came off.
    function setDown() {
        blinkThen(() => {
            const at = nearestLanding(head.position.x, head.position.z);
            floor = landingAt(at.x, at.z, CEILING) || 0;
            flying = false;
            standAt(at.x, at.z);
        });
    }

    // Holding the button, or walking in the air. True while it moves you.
    function flyBy(dx, dz, dt, rises) {
        const { x, z } = head.position, now = fly({ x, z, up: floor }, dx, dz, dt * FLY_PACE, { rises, sinks: false });
        const moved = now.up !== floor || dx || dz;
        floor = now.up;
        standAt(now.x, now.z);
        return Boolean(moved);
    }

    // ─── Jumping ────────────────────────────────────────────────────────────
    // The same jump as on a screen, but nothing bounces you unless you jump: in a headset only
    // your own button may throw you about.
    const jumps = () => canJump(moving) && !fights();

    function jump() {
        if (table || flying || rise !== null || blink && blink.act || !jumps()) return;
        const under = floorUnder(head.position.x, head.position.z, floor), bouncy = Boolean(under && under.on && under.on.bouncy);
        halt();
        rise = bouncy ? BOUNCE : JUMP;
        if (bouncy) bounceSound();
        else jumpSound();
    }

    function fall(dt) {
        const { x, z } = head.position, under = floorUnder(x, z, floor) || { up: 0 };
        rise -= GRAVITY * dt;
        floor += rise * dt;
        if (rise > 0 || floor > under.up) return standAt(x, z);
        floor = under.up;
        rise = null;
        standAt(x, z);
        if (!canStand(x, z, floor)) blinkThen(() => { const open = nearestOpen(head.position, floor); standAt(open.x, open.z); });
    }

    // Moves you over open ground. dx and dz are in the world.
    function glide(dx, dz) {
        if (flying) return void flyBy(dx, dz, tick, false);
        const { x, z } = head.position;
        if (rise !== null) {
            const p = walk({ x, z, up: floor }, dx, dz);      // in a jump you may go over an edge
            return standAt(p.x, p.z);
        }
        // Really stepping about can put your head in a wall. Then you go back to open ground.
        const under = canStand(x, z, floor) && floorUnder(x, z, floor);
        if (!under) {
            const open = nearestOpen(head.position);
            return blinkThen(() => {
                floor = 0;
                standAt(open.x, open.z);
            });
        }
        if (under.up < floor - 0.4) return blinkThen(() => { floor = under.up; standAt(x, z); });      // really stepped off
        const p = level({ x, z }, dx, dz);
        floor = floorUnder(p.x, p.z, floor).up;
        standAt(p.x, p.z);
        learnWalking(Math.hypot(p.x - x, p.z - z));
    }

    function learnWalking(distance) {
        const before = walked;
        walked += distance;
        if (before < WALK_LEARNED && walked >= WALK_LEARNED) hideHelp();
    }

    const ahead = new THREE.Vector3();
    // Sticks walk you, a controller's and a bare hand's; a route takes you to the place you picked.
    // The change of speed is instant on purpose: speeding up slowly is what makes people unwell.
    function travel(dt, actions) {
        tick = dt;
        const lifts = actions.some(a => a.lift), pressed = lifts && !lifting;
        lifting = lifts;
        // A or X uses what you stand at, and anywhere else you jump. With wings on, hold it and at
        // the top of the jump you fly on up.
        if (!lifts) used = false;
        else if (pressed && !flying && panel.canPlay()) {
            used = true;
            return onPlay();
        }
        const pushed = actions.filter(a => !a.isHand && a.source.gamepad).map(a => ({ hand: a.source.handedness, ...a.stick }));
        for (const { stick, input } of hands) if (stick) pushed.push({ hand: input.handedness, x: stick.x, y: stick.y });
        const asked = readSticks(pushed, moving);
        let gliding = false;
        if (flying && !winged()) setDown();
        else if (used) { /* let go first */ } else if (lifts && hopping()) {
            if (pressed) flyStep(1);
        } else if (pressed && !flying && jumps()) {
            jump();
        } else if (lifts && (flying || canFly() && (rise === null ? !jumps() : rise <= 0))) {
            flying = true;
            rise = null;
            halt();
            gliding = flyBy(0, 0, dt, true);
        }

        if (!asked.turn) turned = 0;
        else if (moving.turn === 'smooth') {
            turn(-asked.turn * TURN_SPEED * dt);
            gliding = true;
        } else if (Math.abs(asked.turn) > 0.6) {
            if (!turned || turned > TURN_AGAIN) {
                turnStep(-Math.sign(asked.turn));
                turned = 0;
            }
            turned += dt;
        }

        const pace = PACE[moving.speed] * dt;
        if (asked.side || asked.ahead) {
            halt();
            const walker = hands.find(h => h.input && h.input.handedness === asked.by);
            const way = moving.toward === 'hand' && walker ? ahead.copy(walker.direction) : ahead.copy(head.forward);
            // Looking straight down or up, forward is where the top of your head points.
            if (Math.hypot(way.x, way.z) < 0.3 && moving.toward === 'look') way.copy(head.up).multiplyScalar(-Math.sign(head.forward.y));
            const length = Math.hypot(way.x, way.z) || 1, fx = way.x / length, fz = way.z / length;
            const go = pace * (walker && walker.running ? RUN : 1);
            glide((fx * asked.ahead - fz * asked.side) * go, (fz * asked.ahead + fx * asked.side) * go);
            gliding = true;
        } else if (route && !(blink && blink.act)) {
            follow(pace * 1.2);
            gliding = true;
        }

        if (rise !== null) {
            fall(dt);
            gliding = true;
        }

        const goal = gliding && moving.edges !== 'off' ? 1 : 0;
        shade += (goal - shade) * (1 - Math.exp(-dt * (goal ? 14 : 6)));
        if (shade < 0.01) shade = 0;
        edges.visible = shade > 0;
        const [from, to] = EDGES[moving.edges] || EDGES.some;
        edges.material.uniforms.from.value = from + (1 - shade) * 0.8;
        edges.material.uniforms.to.value = to + (1 - shade) * 0.8;
    }

    function follow(distance) {
        let { x, z } = head.position;
        learnWalking(distance);
        while (route && distance > 0) {
            const next = route[0], left = Math.hypot(next.x - x, next.z - z), go = Math.min(left, distance);
            if (left > 0.001) {
                x += (next.x - x) / left * go;
                z += (next.z - z) / left * go;
            }
            distance -= go;
            if (go === left) route.shift();
            else break;
            if (!route.length) route = null;
        }
        standAt(x, z);
    }

    function point(hand) {
        hand.pointer.updateWorldMatrix(true, false);
        hand.origin.setFromMatrixPosition(hand.pointer.matrixWorld);
        hand.direction.set(0, 0, -1).transformDirection(hand.pointer.matrixWorld);
        if (!hand.fingertip) hand.tip.copy(hand.direction).multiplyScalar(0.05).add(hand.origin);
        const was = hand.on && (hand.on.id || hand.on.sign);
        const held = menu.holds(hand.pointer);
        const onMenu = hand.input && !hand.aim && !hand.stick && !held && menu.point(hand.origin, hand.direction);
        if (onMenu || held) {
            hand.on = onMenu || { menu: true, id: null, distance: 0 };
            hand.hit = null;
            if (hand.on.id && hand.on.id !== was) buzz(hand, 0.2, 10);
            return;
        }
        if (table) {
            hand.on = hand.input ? table.point(hand) : null;
            return;
        }
        hand.on = hand.input && !hand.aim && !hand.stick ? panel.point(hand.origin, hand.direction, bare(hand)) || pointAtSign(hand) : null;
        const now = hand.on && (hand.on.id || hand.on.sign);
        if (now && now !== was) buzz(hand, 0.2, 10);
    }

    const ray = new THREE.Raycaster();
    ray.far = SIGN_REACH;
    function pointAtSign(hand) {
        // Not through walls.
        const seen = inView(head.position);
        ray.set(hand.origin, hand.direction);
        const hit = ray.intersectObjects(seen, false)[0];
        hand.hit = hit && hit.object;
        if (hit && bare(hand) && !exact(hit.object)) return null;      // findTarget takes you there
        return hit ? { id: null, sign: hit.object, point: hit.point, distance: hit.distance } : null;
    }

    function touch(hand, frame) {
        const find = name => hand.input && hand.input.hand && frame.getJointPose(hand.input.hand.get(name), xr.getReferenceSpace());
        const pose = find('index-finger-tip');
        // The stick follows a knuckle: it goes where the hand goes, and a pinch hardly moves it.
        const knuckle = find('index-finger-phalanx-proximal');
        if (knuckle) hand.knuckle.copy(knuckle.transform.position);
        hand.fingertip = Boolean(pose);
        if (!pose) return;
        rig.localToWorld(hand.tip.copy(pose.transform.position));
        const onMenu = menu.poke(hand.tip, hand.finger);
        if (onMenu) return menu.press(onMenu);
        if (table) return table.poke(hand.tip, hand.finger);
        if (hand.stick) return;
        const pushed = panel.poke(hand.tip, hand.finger);
        if (pushed) panel.press(pushed);
    }

    function drawPointing(dt) {
        for (const hand of hands) {
            point(hand);
            hand.target = bare(hand) && !hand.on && !hand.stick ? findTarget(hand, dt) : null;
            hand.beam.visible = Boolean(hand.on);
            if (!hand.on) continue;
            const p = hand.beam.geometry.attributes.position;
            p.setXYZ(0, hand.origin.x, hand.origin.y, hand.origin.z);
            v.copy(hand.direction).multiplyScalar(hand.on.distance).add(hand.origin);
            p.setXYZ(1, v.x, v.y, v.z);
            p.needsUpdate = true;
        }
        const lit = hands.filter(h => h.on && h.on.id);
        panel.hover(lit.filter(h => !h.on.menu).map(h => h.on.id));
        menu.hover(lit.filter(h => h.on.menu).map(h => h.on.id));

        arc.visible = marker.visible = marker2.visible = false;
        if (table) return;
        if (route) {
            showMarker(route[route.length - 1]);
            return;
        }
        const easyHands = hands.some(h => h.stick && h.stick.pushed) ? [] : hands.filter(h => h.target);
        for (const hand of easyHands) {
            const { target } = hand, end = target.aim || { x: target.x, y: (target.up || 0) + 0.05, z: target.z };
            const p = hand.beam.geometry.attributes.position;
            p.setXYZ(0, hand.origin.x, hand.origin.y, hand.origin.z);
            p.setXYZ(1, end.x, end.y, end.z);
            p.needsUpdate = true;
            hand.beam.visible = true;
            showMarker(target, target.aim ? 2 : 1.5, hand === hands[0] ? marker : marker2);
        }
        if (easyHands.length) return;
        const aiming = hands.find(h => h.aim);
        if (hopping() || aiming && aiming.aim === 'stick') {
            if (!aiming) return;
            const landing = aiming.landing = hopArc(aiming.origin, aiming.direction);
            landing.points.forEach((p, i) => arc.geometry.attributes.position.setXYZ(i, p.x, p.y, p.z));
            arc.geometry.attributes.position.needsUpdate = true;
            arc.material.color.set(landing.ok ? 0xffffff : 0x3a3c40);
            arc.visible = true;
            if (landing.ok) showMarker(landing);
            return;
        }
        // Controllers show where the trigger would take you when that is your way of moving,
        // and otherwise while you hold it.
        for (const hand of hands) {
            const pointing = hand.input && !hand.input.hand && !hand.on && (hand.aim || moving.move === 'point');
            hand.landing = pointing ? groundAt(hand.origin, hand.direction) : null;
        }
        const shown = [aiming, lead, ...hands].find(h => h && h.landing && h.landing.ok);
        if (shown && shade < 0.5) showMarker(shown.landing);
    }

    // Look at a controller and it says what its buttons do.
    function drawLabels() {
        const held = hands.map(({ input, pointer, aim }) => input && !input.hand && !table && !aim && !menu.holds(pointer) ? {
            at: pointer.position,
            lines: labelsFor({ side: input.handedness, alone: hands.filter(h => h.input).length === 1, moving, uses: !flying && panel.canPlay(), jumps: jumps(), flies: canFly(), flying, fights: fights() })
        } : null);
        labels.update(held, head.local, head.turn);
    }

    function showMarker({ x, z, up = 0 }, size = 1, ring = marker) {
        ring.scale.setScalar(size);
        ring.visible = true;
        ring.position.set(x, up + 0.05, z);
    }

    function runBlink(dt) {
        if (!blink) return;
        blink.time += dt;
        if (blink.act && blink.time >= BLINK_OUT) {
            blink.act();
            blink.act = null;
        }
        const shut = blink.act ? blink.time / BLINK_OUT : 1 - (blink.time - BLINK_OUT) / BLINK_IN;
        lid.material.opacity = Math.min(1, Math.max(0, shut));
        lid.visible = shut > 0;
        if (!blink.act && shut <= 0) blink = null;
    }

    return {
        head,
        panel,
        menu,
        toggleMenu,

        // Sit down at a card table (durak-table.js), facing north, and stand up from it.
        sit(at) {
            blinkThen(() => {
                table = at;
                floor = 0;
                flying = false;
                rise = null;
                hands.forEach(h => { h.aim = h.stick = null; });
                halt();
                edges.visible = false;
                rig.rotation.y = -head.yaw;
                fitTable();
                panel.stow(true);
                menu.close();             // it would hang in front of the cards or the screen
                at.sit();
            });
        },
        tell(text) {
            writeOn(words, text, { size: 36, plain: true });
            wordsLeft = 8;
        },
        fitTable: () => { if (table) fitTable(); },
        floor: () => floor,
        flying: () => flying,
        jumping: () => rise !== null,
        labels: () => labels.shown(),       // for tests
        // What holds the joystick in the cellar: the hand that doesn't walk you, or the only one.
        weapon() {
            const there = hands.filter(h => h.input);
            const hand = there.find(h => h.input.handedness !== moving.stick) || there[0];
            if (!hand) return null;
            hand.pointer.updateWorldMatrix(true, false);
            hand.pointer.matrixWorld.decompose(held.position, held.quaternion, v);
            held.buzz = (strength, ms) => buzz(hand, strength, ms);
            return held;
        },
        tips: () => hands.filter(h => h.input).map(h => h.tip),
        isSeated: () => Boolean(table),
        // Lends the headset to a game that has its own VR mode, until it gives it back.
        async lend(guest) {
            const session = xr.getSession();
            if (!session.lender) session.lender = createLender(session);
            await session.lender.lend(guest);
        },
        // To a place at once, also from the table. aim: what to face there, if anything, and turned:
        // how far to the left of it.
        hopTo(to) {
            halt();
            blinkThen(() => {
                if (table) {
                    table.leave();
                    table = null;
                    panel.stow(false);
                }
                arriveAt(to);
            });
        },
        goTo,
        target: side => (hands.find(h => h.input && h.input.handedness === side) || {}).target || null,       // for tests
        tip: side => hands.find(h => h.input && h.input.handedness === side)?.tip,       // for tests
        moving: () => moving,
        leave: () => xr.getSession().end(),

        // Call from a tap. heading is the way you face on arrival, in radians.
        async enter(x, z, heading, onEnd, onHidden, up = 0) {
            const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
            arriving = { x, z, heading, up };
            flying = false;
            rise = null;
            hops = walked = lift = shade = floor = 0;
            route = null;
            session.addEventListener('end', () => {
                blink = null;
                hands.forEach(h => { h.aim = h.stick = null; h.beam.visible = false; });
                lid.visible = edges.visible = arc.visible = marker.visible = marker2.visible = false;
                if (table) table.leave();
                table = null;
                panel.close();
                menu.close();
                rig.position.set(0, 0, 0);
                rig.rotation.set(0, 0, 0);
                onEnd();
            });
            session.addEventListener('visibilitychange', () => onHidden(session.visibilityState === 'hidden'));
            await xr.setSession(session);
        },

        update(dt, frame) {
            if (!frame || !readHead(frame)) return false;
            if (arriving) {
                rig.rotation.y = arriving.heading - head.yaw;
                sitOrStand();
                floor = arriving.up;
                standAt(arriving.x, arriving.z);
                arriving = null;
                panel.open();
                welcome = true;
            }
            const actions = readActions(frame.session.inputSources);
            const now = actions.some(a => a.isHand) ? 'hand' : 'controller';
            if (now !== kind) {
                kind = now;
                menu.redraw();
            }
            panel.key(kind === 'controller' ? 'A' : '');
            panel.wings(flying || canFly(), flying);
            panel.jumps(kind === 'hand' && jumps());
            panel.update(dt, head.local, head.yaw);
            menu.update(head.local, head.yaw);
            if (welcome) {
                welcome = false;
                menu.open(null, 'help');
            }
            for (const action of actions) {
                const hand = hands.find(h => h.input === action.source);
                if (hand) act(hand, action);
            }
            for (const hand of hands) {
                touch(hand, frame);
                if (hand.input && !table && !hand.stick && onTouch(hand, hand.tip)) buzz(hand, 0.4, 30);
                pushStick(hand);
            }
            if (table) watchSeat(dt);
            else travel(dt, actions);
            sticks.update(hands.map(h => h.stick), hands.some(steers), walked >= WALK_LEARNED);
            for (const hand of hands) {
                hand.fingers.update(hand.input, frame, xr.getReferenceSpace());
            }
            drawPointing(dt);
            drawLabels();
            if (table) table.update(dt, hands, actions.map(a => a.stick));
            runBlink(dt);
            wordsLeft = Math.max(0, wordsLeft - dt);
            words.visible = wordsLeft > 0;
            return true;
        }
    };
}
