// VR mode: you stand in the town at life size, and hop to where you point.
// The controls are the arcade's shared set: see shared/vr/actions.js.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { createActions } from '../vr/actions.js';
import { hopArc, walk, inHall } from './town.js';
import { createPanel } from './panel.js';

const TURN = Math.PI / 4;
const STEP = 0.8;
const SIGN_REACH = 14;          // meters you can point at a game from
const BLINK_OUT = 0.1;
const BLINK_IN = 0.18;
const HOPS_LEARNED = 3;       // the help board goes away once you have hopped this often

export function createVR({ renderer, scene, camera, rig, music, targets, outside, onPlay, onSign }) {
    const xr = renderer.xr;
    xr.enabled = true;
    xr.setReferenceSpaceType('local-floor');

    const readActions = createActions();
    const head = { local: new THREE.Vector3(), yaw: 0, position: new THREE.Vector3(), forward: new THREE.Vector3(), up: new THREE.Vector3() };
    const turnOnly = new THREE.Euler(0, 0, 0, 'YXZ');
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    let arriving = null;      // where to stand on the first frame
    let blink = null;         // { time, act }
    let hops = 0;
    let table = null;         // the card table you sit at

    const panel = createPanel(rig, {
        turnLeft: () => blinkThen(() => turn(TURN)),
        turnRight: () => blinkThen(() => turn(-TURN)),
        musicOn: () => music.isOn(),
        music: () => music.toggle(),
        play: onPlay,
        leave: () => xr.getSession().end()
    });

    // A black shell round your eyes for the blink.
    const lid = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }));
    lid.renderOrder = 999;
    lid.visible = false;
    camera.add(lid);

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
    scene.add(marker);

    const hands = [0, 1].map(i => {
        const pointer = xr.getController(i);
        const grip = xr.getControllerGrip(i);
        grip.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.12), new THREE.MeshLambertMaterial({ color: 0xf4f4f5 })));
        rig.add(pointer, grip);
        const hand = { pointer, input: null, aim: null, landing: null, on: null, finger: new Map(), beam: line(2), origin: new THREE.Vector3(), tip: new THREE.Vector3(), direction: new THREE.Vector3() };
        pointer.addEventListener('connected', e => { hand.input = e.data; });
        pointer.addEventListener('disconnected', () => { hand.input = null; hand.aim = null; if (table) table.drop(hand); });
        pointer.addEventListener('selectstart', () => {
            point(hand);
            if (table) return table.press(hand);
            if (hand.on && hand.on.sign) onSign(hand.on.sign, hand.on.point);
            else if (hand.on) panel.press(hand.on.id);
            else startAim(hand, 'select');
        });
        pointer.addEventListener('selectend', () => table ? table.release(hand) : release(hand, 'select'));
        return hand;
    });

    function startAim(hand, by) {
        if (hand.aim) return;
        hands.forEach(h => { h.aim = null; });
        hand.landing = null;
        hand.aim = by;
    }

    function release(hand, by) {
        if (hand.aim !== by) return;
        hand.aim = null;
        const landing = hand.landing;
        if (!landing || !landing.ok) return;
        blinkThen(() => standAt(landing.x, landing.z));
        if (++hops === HOPS_LEARNED) panel.hideHelp();
    }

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
        rig.position.set(x - v.x, 0, z - v.z);
        rig.updateMatrixWorld(true);
        placeHead();
    }

    function turn(angle) {
        const { x, z } = head.position;
        rig.rotation.y += angle;
        standAt(x, z);
    }

    function step(ahead) {
        const a = head.yaw + rig.rotation.y;
        blinkThen(() => {
            let p = { x: head.position.x, z: head.position.z };
            for (let i = 0; i < 8; i++) p = walk(p, -Math.sin(a) * ahead / 8, -Math.cos(a) * ahead / 8);
            standAt(p.x, p.z);
        });
    }

    function act(hand, action) {
        const grabbed = action.grab && !hand.grabbing, letGo = !action.grab && hand.grabbing;
        hand.grabbing = action.grab;
        if (table) {
            // At a table a grip or a fist takes a card, like the trigger or a pinch.
            if (grabbed) table.press(hand);
            if (letGo) table.release(hand);
            return;
        }
        if (hand.aim === 'stick') {
            if (action.cancel) hand.aim = null;
            else if (!action.stickForward) release(hand, 'stick');
        } else if (action.stickForward && !hand.stickUsed) {
            startAim(hand, 'stick');
        }
        hand.stickUsed = action.stickForward;
        if (action.tap) {
            if (hand.aim === 'tap') release(hand, 'tap');
            else startAim(hand, 'tap');
        }
        if (action.turn) blinkThen(() => turn(-action.turn * TURN));
        if (action.stepBack) step(-STEP);
        if (action.stepForward) step(STEP);
    }

    function point(hand) {
        hand.pointer.updateWorldMatrix(true, false);
        hand.origin.setFromMatrixPosition(hand.pointer.matrixWorld);
        hand.direction.set(0, 0, -1).transformDirection(hand.pointer.matrixWorld);
        if (!hand.fingertip) hand.tip.copy(hand.direction).multiplyScalar(0.05).add(hand.origin);
        if (table) {
            hand.on = hand.input ? table.point(hand) : null;
            return;
        }
        hand.on = hand.input && !hand.aim ? panel.point(hand.origin, hand.direction) || pointAtSign(hand) : null;
    }

    const ray = new THREE.Raycaster();
    ray.far = SIGN_REACH;
    function pointAtSign(hand) {
        // Not through the arcade's walls.
        const seen = inHall(head.position.x, head.position.z) ? targets : outside;
        ray.set(hand.origin, hand.direction);
        const hit = ray.intersectObjects(seen, false)[0];
        return hit ? { id: null, sign: hit.object, point: hit.point, distance: hit.distance } : null;
    }

    function touch(hand, frame) {
        const joint = hand.input && hand.input.hand && hand.input.hand.get('index-finger-tip');
        const pose = joint && frame.getJointPose(joint, xr.getReferenceSpace());
        hand.fingertip = Boolean(pose);
        if (!pose) return;
        rig.localToWorld(hand.tip.copy(pose.transform.position));
        if (table) return table.poke(hand.tip, hand.finger);
        const pushed = panel.poke(hand.tip, hand.finger);
        if (pushed) panel.press(pushed);
    }

    function drawPointing() {
        for (const hand of hands) {
            point(hand);
            hand.beam.visible = Boolean(hand.on);
            if (!hand.on) continue;
            const p = hand.beam.geometry.attributes.position;
            p.setXYZ(0, hand.origin.x, hand.origin.y, hand.origin.z);
            v.copy(hand.direction).multiplyScalar(hand.on.distance).add(hand.origin);
            p.setXYZ(1, v.x, v.y, v.z);
            p.needsUpdate = true;
        }
        panel.hover(hands.filter(h => h.on && h.on.id).map(h => h.on.id));

        const hand = hands.find(h => h.aim);
        arc.visible = Boolean(hand);
        marker.visible = false;
        if (!hand) return;
        const landing = hand.landing = hopArc(hand.origin, hand.direction);
        landing.points.forEach((p, i) => arc.geometry.attributes.position.setXYZ(i, p.x, p.y, p.z));
        arc.geometry.attributes.position.needsUpdate = true;
        arc.material.color.set(landing.ok ? 0xffffff : 0x3a3c40);
        marker.visible = landing.ok;
        marker.position.set(landing.x, 0.05, landing.z);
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

        // Sit down at a card table (durak-table.js), facing north, and stand up from it.
        sit(at) {
            blinkThen(() => {
                table = at;
                hands.forEach(h => { h.aim = null; });
                rig.rotation.y = -head.yaw;
                standAt(at.head.x, at.head.z);
                panel.stow(true);
                at.sit();
            });
        },
        stand({ x, z }) {
            blinkThen(() => {
                table.leave();
                table = null;
                panel.stow(false);
                standAt(x, z);
            });
        },
        isSeated: () => Boolean(table),
        hopTo: ({ x, z }) => blinkThen(() => standAt(x, z)),
        leave: () => xr.getSession().end(),

        // Call from a tap. heading is the way you face on arrival, in radians.
        async enter(x, z, heading, onEnd, onHidden) {
            const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] });
            arriving = { x, z, heading };
            hops = 0;
            session.addEventListener('end', () => {
                blink = null;
                hands.forEach(h => { h.aim = null; h.beam.visible = false; });
                lid.visible = arc.visible = marker.visible = false;
                if (table) table.leave();
                table = null;
                panel.close();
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
                standAt(arriving.x, arriving.z);
                arriving = null;
                panel.open();
            }
            const actions = readActions(frame.session.inputSources);
            panel.update(dt, head.local, head.yaw, actions.some(a => a.isHand));
            for (const action of actions) {
                const hand = hands.find(h => h.input === action.source);
                if (hand) act(hand, action);
            }
            hands.forEach(hand => touch(hand, frame));
            drawPointing();
            if (table) table.update(dt, hands);
            runBlink(dt);
            return true;
        }
    };
}
