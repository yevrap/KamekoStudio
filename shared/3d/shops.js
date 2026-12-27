// Two houses on the square you can go into: the Wardrobe changes how you look, the Workshop
// how the town looks. Their emblems, and the Wardrobe's room.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { COLOR, paint, shapes } from './paint.js';

// A coat on a disc, and a paint roller: each stands on the edge of its roof.
export function makeEmblem(name) {
    const s = shapes()
        .add(COLOR.plum, new THREE.CylinderGeometry(1.15, 1.15, 0.16, 32).rotateX(Math.PI / 2))
        .add(COLOR.cream, new THREE.CylinderGeometry(1.02, 1.02, 0.2, 32).rotateX(Math.PI / 2));
    // Goes right through the disc, so it shows on both sides.
    const both = (color, x, y, w, h, tilt = 0, thick = 0.34) => s.add(color, new THREE.BoxGeometry(w, h, thick).rotateZ(tilt).translate(x, y, 0));
    if (name === 'wardrobe') {
        both(COLOR.coral, 0, -0.12, 0.72, 0.95);
        both(COLOR.coral, -0.47, 0.1, 0.26, 0.56, -0.5, 0.3);
        both(COLOR.coral, 0.47, 0.1, 0.26, 0.56, 0.5, 0.3);
        both(COLOR.white, 0, 0.33, 0.3, 0.12, 0, 0.38);
        both(COLOR.plum, 0, -0.18, 0.05, 0.8, 0, 0.38);
    } else {
        both(COLOR.teal, 0, 0.42, 1.1, 0.42);
        both(COLOR.plum, 0.66, 0.24, 0.08, 0.44);
        both(COLOR.plum, 0.35, 0.02, 0.66, 0.08);
        both(COLOR.plum, 0.04, -0.12, 0.08, 0.3);
        both(COLOR.wood, 0.04, -0.52, 0.2, 0.56);
    }
    return s.mesh(paint(), false);
}

// The Wardrobe's room lies under the town, where nothing else is in view.
export const ROOM = { x: 0, y: -30, z: 0 };

export function buildRoom(scene) {
    const s = shapes();
    const back = -2.6;
    s.box(COLOR.wood, 14, 0.1, 9, 0, -0.05, 1)
        .tube(COLOR.rose, 1.7, 1.7, 0.03, 0, 0.012, 0, 40)
        .tube(COLOR.peach, 1.45, 1.45, 0.03, 0, 0.02, 0, 40)
        .box(COLOR.lilac, 14, 5, 0.2, 0, 2.5, back)
        .box(COLOR.berry, 14, 0.9, 0.24, 0, 0.45, back + 0.02)
        .box(COLOR.peach, 14, 0.08, 0.3, 0, 0.94, back + 0.04)
        // In a headset you can look all round: a ceiling, the sides, and a wall behind you.
        .box(COLOR.plum, 14, 0.1, 9, 0, 5.02, 1)
        .box(COLOR.lilac, 0.2, 5, 9, -7, 2.5, 1)
        .box(COLOR.lilac, 0.2, 5, 9, 7, 2.5, 1)
        .box(COLOR.lilac, 14, 5, 0.2, 0, 2.5, 5.5)
        .box(COLOR.berry, 14, 0.9, 0.24, 0, 0.45, 5.48);
    for (let i = -6; i <= 6; i++) s.box(0x6a4bbd, 0.12, 4, 0.03, i, 3, back + 0.11);

    // A tall mirror in the middle, with bulbs round it.
    s.box(COLOR.plum, 2, 2.9, 0.1, 0, 1.75, back + 0.2)
        .box(0xbfe6ff, 1.7, 2.6, 0.1, 0, 1.75, back + 0.23)
        .add(0xe4f6ff, new THREE.BoxGeometry(0.28, 2.3, 0.02).rotateZ(-0.35).translate(-0.25, 1.75, back + 0.285));
    const bulbs = shapes();
    for (let i = 0; i < 7; i++) for (const x of [-0.93, 0.93]) bulbs.ball(0xfff0c0, 0.07, x, 0.55 + i * 0.4, back + 0.3);

    // Curtains, and a rail of clothes on each side.
    for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) s.tube(i % 2 ? COLOR.rose : COLOR.berry, 0.15, 0.17, 3.9, side * (1.45 + i * 0.21), 2.1, back + 0.3, 10);
        s.box(COLOR.gold, 1.5, 0.08, 0.08, side * 2, 4.08, back + 0.3);
        const x = side * 4;
        s.box(COLOR.gold, 2.4, 0.06, 0.06, x, 1.9, -1.4);
        for (const end of [-1.2, 1.2]) s.box(COLOR.gold, 0.06, 1.9, 0.06, x + end, 0.95, -1.4).box(COLOR.gold, 0.06, 0.06, 0.7, x + end, 0.05, -1.4);
        [COLOR.teal, COLOR.coral, COLOR.gold, COLOR.mint, COLOR.lilac, COLOR.peach, COLOR.white].forEach((color, i) => {
            s.box(color, 0.16, 0.85 + (i * 37 % 3) * 0.12, 0.62, x - 0.96 + i * 0.32, 1.36, -1.4);
        });
        s.box(COLOR.wood, 2.4, 0.08, 0.5, x, 2.6, back + 0.3);
        [COLOR.mint, COLOR.rose, COLOR.gold].forEach((color, i) => {
            s.tube(color, 0.2, 0.24, 0.24, x - 0.75 + i * 0.75, 2.76, back + 0.32).tube(color, 0.36, 0.36, 0.03, x - 0.75 + i * 0.75, 2.65, back + 0.32);
        });
    }
    const walls = s.mesh(paint(), false);
    const room = new THREE.Group();
    room.add(walls, bulbs.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false));
    room.position.set(ROOM.x, ROOM.y, ROOM.z);
    room.visible = false;
    scene.add(room);
    return { room, lamplit: [walls.material] };
}
