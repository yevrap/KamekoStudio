// The Lab's room: a machine for everything in shared/lab.js, and the door to the cellar
// (cellar.js). main.js loads this file when you first go in, not with the town.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { COLOR, shapes, picture } from './paint.js';
import { LAB } from '../lab.js';
import { ROOMS, LAB_SPOTS } from './town.js';
import { shell } from './shops.js';
import { makeCabinet } from './hall.js';

const BACK = -2.6, FRONT = 5.5;
const GLOW = 0x6dffb8;

function cellar(s) {
    const z = BACK + 0.12;
    // A stone arch with the dark behind it.
    s.box(0x120a24, 1.8, 2.3, 0.2, 0, 1.15, z);
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++) s.box(i % 2 ? 0x8d86a8 : 0xa49dbd, 0.36, 0.45, 0.34, side * (1.02 + (i % 2) * 0.04), 0.24 + i * 0.46, z + 0.06);
    for (let i = 0; i <= 6; i++) {
        const a = i / 6 * Math.PI;
        s.add(i % 2 ? 0x8d86a8 : 0xa49dbd, new THREE.BoxGeometry(0.46, 0.36, 0.34).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * 1.03, 2.32 + Math.sin(a) * 0.4, z + 0.06));
    }
    s.box(0x7a7394, 2.3, 0.12, 0.7, 0, 0.06, z + 0.3);
}

// The two doors stand open, folded back against the arch.
function cellarDoors(lamp) {
    const both = new THREE.Group();
    for (const side of [-1, 1]) {
        const s = shapes();
        for (let i = 0; i < 3; i++) s.box(i % 2 ? 0x7c4a3a : 0x6b3d33, 0.27, 2.12, 0.1, side * (0.16 + i * 0.285), 1.2, 0);
        for (const y of [0.55, 1.85]) s.box(COLOR.plum, 0.82, 0.13, 0.14, side * 0.44, y, 0);
        s.add(COLOR.gold, new THREE.TorusGeometry(0.1, 0.025, 8, 20).translate(side * 0.2, 1.2, 0.09));
        const door = s.mesh(lamp, false), hinge = new THREE.Group();
        door.position.x = -side * 0.88;
        hinge.position.set(side * 0.88, 0, BACK + 0.24);
        hinge.rotation.y = side * 1.95;
        hinge.add(door);
        both.add(hinge);
    }
    return both;
}

function furnish(s) {
    // Striped floor tape, as in a workshop where something may go wrong.
    for (let i = -6; i <= 6; i++) s.box(i % 2 ? COLOR.gold : COLOR.plum, 0.5, 0.012, 0.12, i * 0.5, 0.012, -0.95);
    // Shelves over the machines, with jars of something.
    for (const side of [-1, 1]) {
        s.box(COLOR.wood, 4.4, 0.1, 0.5, side * 4.2, 3.25, BACK + 0.32);
        [COLOR.mint, COLOR.rose, COLOR.gold, COLOR.teal, COLOR.lilac, COLOR.coral].forEach((color, i) => {
            const x = side * (2.35 + i * 0.74), z = BACK + 0.34;
            if (i % 2) s.tube(COLOR.white, 0.07, 0.07, 0.24, x, 3.72, z).add(color, new THREE.ConeGeometry(0.22, 0.36, 18).translate(x, 3.48, z));
            else s.tube(color, 0.16, 0.16, 0.34, x, 3.47, z, 16).tube(COLOR.wood, 0.17, 0.17, 0.07, x, 3.67, z, 16);
        });
        // A pipe up to the ceiling and along it.
        s.tube(COLOR.teal, 0.11, 0.11, 5, side * 1.75, 2.5, BACK + 0.22).tube(COLOR.gold, 0.16, 0.16, 0.12, side * 1.75, 1.6, BACK + 0.22).tube(COLOR.gold, 0.16, 0.16, 0.12, side * 1.75, 3.9, BACK + 0.22);
        // A plate under each place for a machine: the free ones wait for the next prototype.
    }
    for (const { x, z, turn } of LAB_SPOTS) s.add(COLOR.plum, new THREE.BoxGeometry(1.34, 0.03, 1.1).rotateY(turn).translate(x, 0.015, z)).add(COLOR.teal, new THREE.BoxGeometry(1.2, 0.03, 0.96).rotateY(turn).translate(x, 0.02, z));
}

// { room, closed(yes), update(dt, calm) }. lamp: the paint that the rooms' lamps light.
export function buildLab(lamp) {
    const { s, front } = shell(0x4b3a8c, COLOR.plum, 0);
    furnish(s);
    cellar(s);
    const room = new THREE.Group(), lid = front.mesh(lamp, false), doors = cellarDoors(lamp);
    // Light from below: strongest at the foot.
    const glow = picture(8, 128, (g, w, h) => {
        const light = g.createLinearGradient(0, 0, 0, h);
        light.addColorStop(0.1, '#ffffff00');
        light.addColorStop(1, '#ffffff');
        g.fillStyle = light;
        g.fillRect(0, 0, w, h);
    });
    const shine = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 2.28), new THREE.MeshBasicMaterial({ color: GLOW, map: glow, transparent: true, opacity: 0.6 }));
    shine.position.set(0, 1.2, BACK + 0.24);
    room.add(s.mesh(lamp, false), lid, shine, doors);
    LAB.slice(0, LAB_SPOTS.length).forEach((game, i) => {
        const machine = makeCabinet(game, LAB_SPOTS[i]);
        machine.rotation.y = LAB_SPOTS[i].turn;
        room.add(machine);
    });
    room.position.set(ROOMS.labroom.x, 0, 0);
    room.visible = false;

    let time = 0;
    return {
        room,
        closed: yes => { lid.visible = yes; },
        // Something down there glows.
        update(dt, calm) {
            time += dt;
            shine.material.opacity = calm ? 0.65 : 0.65 + 0.2 * Math.sin(time * 1.7);
        }
    };
}
