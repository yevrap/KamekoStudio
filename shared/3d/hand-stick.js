// The walking stick for bare hands in VR. Pinch, hold on, and it is in your hand: push it
// to walk, sideways to turn, and let go to stop. While you don't hold it, it waits beside you.
// reach.js says how far it is pushed, and vr.js does the walking.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { board, rounded, FONT } from '../vr/menu.js';
import { FULL } from './reach.js';

function createStick() {
    const group = new THREE.Group();
    const plain = (geometry, color, opacity = 1) => {
        const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, opacity, transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false }));
        mesh.renderOrder = 12;
        group.add(mesh);
        return mesh;
    };
    plain(new THREE.CircleGeometry(FULL, 40).rotateX(-Math.PI / 2), 0x180f38, 0.45);
    plain(new THREE.RingGeometry(FULL * 0.93, FULL, 40).rotateX(-Math.PI / 2), 0x6ff5d0);
    for (let i = 0; i < 4; i++) {
        plain(new THREE.CircleGeometry(FULL * 0.16, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2)
            .translate(0, 0.001, -FULL * 0.7).rotateY(i * Math.PI / 2), 0xffffff);
    }
    const knob = plain(new THREE.SphereGeometry(FULL * 0.3, 20, 14), 0xff9a4d);
    knob.position.y = FULL * 0.2;
    group.visible = false;
    return { group, knob };
}

// One for each hand, and one that waits: { held: [stick, stick], waiting }.
export function createHandSticks(rig) {
    const held = [createStick(), createStick()], waiting = createStick();
    waiting.group.scale.setScalar(0.6);
    const label = board(THREE, 0.42, 0.15);
    const { g, texture } = label.userData;
    rounded(g, 0, 0, 420, 150, 30, '#180f38e6');
    g.fillStyle = '#f1edff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `600 38px ${FONT}`;
    g.fillText('Quick pinch: hop', 210, 48);
    g.fillText('Hold and push: walk', 210, 104);
    texture.needsUpdate = true;
    label.position.set(0, 0.09, -FULL * 1.3);
    label.rotation.x = -0.7;
    label.renderOrder = 12;
    waiting.group.add(label);
    rig.add(waiting.group, ...held.map(s => s.group));

    return {
        waiting: waiting.group,
        // shown: bare hands walk with sticks now. learned: you know how, so the words can go.
        update(sticks, shown, learned) {
            label.visible = !learned;
            waiting.group.visible = shown && !sticks.some(Boolean);
            held.forEach(({ group, knob }, i) => {
                const stick = sticks[i];
                // A quick pinch hops, so a stick waits a moment before it shows.
                group.visible = Boolean(stick) && (stick.pushed || performance.now() - stick.since > 150);
                if (!stick) return;
                group.position.copy(stick.middle);
                group.rotation.y = stick.yaw;
                knob.position.set(stick.x * FULL, FULL * 0.2, stick.y * FULL);
            });
        }
    };
}
