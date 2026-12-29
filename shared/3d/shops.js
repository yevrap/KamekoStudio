// Two houses on the square you can go into: the Wardrobe changes how you look, the Workshop
// how the town looks. Their emblems, and the rooms behind their doors.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { COLOR, paint, shapes } from './paint.js';
import { ROOMS, STATIONS } from './town.js';
import { WEATHERS } from '../prizes.js';
import { OUTFITS } from './look.js';
import { THEMES } from './style.js';
import { makePerson } from './people.js';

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
    } else if (name === 'labroom') {
        // A flask with something bubbling in it.
        both(COLOR.white, 0, 0.42, 0.26, 0.6);
        both(COLOR.plum, 0, 0.74, 0.42, 0.1);
        s.add(COLOR.white, new THREE.CylinderGeometry(0.12, 0.58, 0.62, 24).scale(1, 1, 0.32).translate(0, -0.05, 0))
            .add(COLOR.mint, new THREE.CylinderGeometry(0.42, 0.62, 0.34, 24).scale(1, 1, 0.34).translate(0, -0.42, 0));
        for (const [x, y, r] of [[-0.12, -0.02, 0.09], [0.14, 0.12, 0.06], [0.02, 0.98, 0.08]]) s.ball(COLOR.mint, r, x, y, 0.2);
    } else {
        both(COLOR.teal, 0, 0.42, 1.1, 0.42);
        both(COLOR.plum, 0.66, 0.24, 0.08, 0.44);
        both(COLOR.plum, 0.35, 0.02, 0.66, 0.08);
        both(COLOR.plum, 0.04, -0.12, 0.08, 0.3);
        both(COLOR.wood, 0.04, -0.52, 0.2, 0.56);
    }
    return s.mesh(paint(), false);
}

// ─── The rooms ─────────────────────────────────────────────────────────────

const BACK = -2.6, FRONT = 5.5, WIDE = 14;
const MIRROR = { w: 1.8, low: 0.35, high: 3.05 };
// You and your picture stand as far from the glass, on either side of it.
export const mirrored = z => 2 * BACK - z;

// The middle of the Wardrobe, before the mirror. The close-up of you is taken here.
export const ROOM = { x: ROOMS.wardrobe.x, y: 0, z: 0 };

// Floor, walls and a doormat. front has the ceiling and the wall behind you: only a headset,
// which can look all round, needs them.
export function shell(wall, low, gap) {
    const middle = (BACK + FRONT) / 2, deep = FRONT - BACK;
    const s = shapes()
        .box(COLOR.wood, WIDE, 0.1, deep, 0, -0.05, middle)
        .box(COLOR.rose, 1.9, 0.03, 0.9, 0, 0.015, FRONT - 0.5)
        .box(COLOR.gold, 1.6, 0.03, 0.6, 0, 0.022, FRONT - 0.5);
    for (const side of [-1, 1]) {
        s.box(wall, 0.2, 5, deep, side * WIDE / 2, 2.5, middle).box(low, 0.24, 0.9, deep, side * WIDE / 2, 0.45, middle);
        // The wall you face, with room for the mirror when there is one.
        const w = (WIDE - gap) / 2, x = side * (gap + w) / 2;
        s.box(wall, w, 5, 0.2, x, 2.5, BACK).box(low, w, 0.9, 0.24, x, 0.45, BACK + 0.02).box(COLOR.peach, w, 0.08, 0.3, x, 0.94, BACK + 0.04);
    }
    const front = shapes()
        .box(COLOR.plum, WIDE, 0.1, deep, 0, 5.02, middle)
        .box(wall, WIDE, 5, 0.2, 0, 2.5, FRONT)
        .box(low, WIDE, 0.9, 0.24, 0, 0.45, FRONT - 0.02)
        .box(COLOR.plum, 1.9, 2.4, 0.1, 0, 1.2, FRONT - 0.14)
        .box(0xffd98a, 1.55, 2.2, 0.1, 0, 1.1, FRONT - 0.17);
    return { s, front };
}

function buildWardrobe(lamp) {
    const { s, front } = shell(COLOR.lilac, COLOR.berry, MIRROR.w);
    s.tube(COLOR.rose, 1.7, 1.7, 0.03, 0, 0.012, 0, 40).tube(COLOR.peach, 1.45, 1.45, 0.03, 0, 0.02, 0, 40);
    for (let i = -6; i <= 6; i++) if (Math.abs(i) > 1) s.box(0x6a4bbd, 0.12, 4, 0.03, i, 3, BACK + 0.11);

    // Through the glass: the same room the other way round, as far as you can see of it.
    const { w, low, high } = MIRROR, frame = 0.14, deep = FRONT - BACK, middle = mirrored((BACK + FRONT) / 2);
    s.box(COLOR.wood, 7, 0.1, deep, 0, -0.05, middle)
        .tube(COLOR.rose, 1.7, 1.7, 0.03, 0, 0.012, mirrored(0), 40).tube(COLOR.peach, 1.45, 1.45, 0.03, 0, 0.02, mirrored(0), 40)
        .box(COLOR.lilac, 7, 5, 0.2, 0, 2.5, mirrored(FRONT)).box(COLOR.berry, 7, 0.9, 0.24, 0, 0.45, mirrored(FRONT) + 0.02)
        .box(COLOR.plum, 1.9, 2.4, 0.1, 0, 1.2, mirrored(FRONT) + 0.14).box(0xffd98a, 1.55, 2.2, 0.1, 0, 1.1, mirrored(FRONT) + 0.17)
        .box(COLOR.plum, 7, 0.1, deep, 0, 5.02, middle);
    for (const side of [-1, 1]) s.box(COLOR.lilac, 0.2, 5, deep, side * 3.5, 2.5, middle);
    // The wall under and over the glass, and the frame.
    s.box(COLOR.berry, w, low, 0.24, 0, low / 2, BACK + 0.02).box(COLOR.lilac, w, 5 - high, 0.2, 0, (5 + high) / 2, BACK)
        .box(COLOR.plum, w + frame * 2, frame, 0.3, 0, low, BACK + 0.1).box(COLOR.plum, w + frame * 2, frame, 0.3, 0, high, BACK + 0.1);
    const bulbs = shapes();
    for (const side of [-1, 1]) {
        s.box(COLOR.plum, frame, high - low, 0.3, side * (w + frame) / 2, (low + high) / 2, BACK + 0.1);
        for (let i = 0; i < 7; i++) bulbs.ball(0xfff0c0, 0.07, side * (w / 2 + 0.07), low + 0.15 + i * 0.4, BACK + 0.3);
        // Curtains, a rail of clothes, and hats on a shelf.
        for (let i = 0; i < 6; i++) s.tube(i % 2 ? COLOR.rose : COLOR.berry, 0.15, 0.17, 3.9, side * (1.45 + i * 0.21), 2.1, BACK + 0.3, 10);
        s.box(COLOR.gold, 1.5, 0.08, 0.08, side * 2, 4.08, BACK + 0.3);
        const x = side * 4.2, z = -1.7;
        s.box(COLOR.gold, 2.4, 0.06, 0.06, x, 1.9, z);
        for (const end of [-1.2, 1.2]) s.box(COLOR.gold, 0.06, 1.9, 0.06, x + end, 0.95, z).box(COLOR.gold, 0.06, 0.06, 0.7, x + end, 0.05, z);
        [COLOR.teal, COLOR.coral, COLOR.gold, COLOR.mint, COLOR.lilac, COLOR.peach, COLOR.white].forEach((color, i) => {
            s.box(color, 0.16, 0.85 + (i * 37 % 3) * 0.12, 0.62, x - 0.96 + i * 0.32, 1.36, z);
        });
        s.box(COLOR.wood, 2.4, 0.08, 0.5, x, 2.6, BACK + 0.3);
        [COLOR.mint, COLOR.rose, COLOR.gold].forEach((color, i) => {
            s.tube(color, 0.2, 0.24, 0.24, x - 0.75 + i * 0.75, 2.76, BACK + 0.32).tube(color, 0.36, 0.36, 0.03, x - 0.75 + i * 0.75, 2.65, BACK + 0.32);
        });
    }

    const room = new THREE.Group(), lamplit = [lamp];
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, high - low), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.14, depthWrite: false }));
    glass.position.set(0, (low + high) / 2, BACK + 0.06);
    room.add(bulbs.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false), glass);

    // An outfit on each stand, facing the middle.
    OUTFITS.forEach(({ wear }, i) => {
        const at = STATIONS.find(t => t.name === `outfit ${i + 1}`), x = at.x - ROOMS.wardrobe.x;
        s.tube(COLOR.plum, at.r, at.r + 0.05, 0.14, x, 0.07, at.z, 28).tube(COLOR.gold, at.r - 0.06, at.r - 0.06, 0.03, x, 0.15, at.z, 28);
        const dummy = makePerson({ skin: '#ffe3b8', hair: 'none', eyes: 'happy', cheeks: 'none', ...wear });
        dummy.traverse(o => { o.castShadow = o.receiveShadow = false; });
        dummy.position.set(x, 0.16, at.z);
        dummy.rotation.y = Math.sign(x) * Math.PI / 2 * 0.8;
        lamplit.push(dummy.userData.paint);
        room.add(dummy);
    });
    return { room, s, front, lamplit };
}

// A small town in one style, on a round board: what a theme looks like, before you choose it.
function miniTown(style, lamp) {
    const s = shapes();
    s.tube(COLOR.wood, 0.6, 0.6, 0.05, 0, 0.025, 0, 32).tube(style.grass, 0.57, 0.57, 0.03, 0, 0.06, 0, 32)
        .box(style.path, 0.2, 0.012, 0.98, 0.02, 0.08, 0).box(style.path, 0.8, 0.012, 0.2, 0, 0.081, 0.16)
        .tube(COLOR.stone, 0.13, 0.13, 0.05, 0.02, 0.1, 0.16, 20).tube(style.water, 0.11, 0.11, 0.02, 0.02, 0.12, 0.16, 20);
    const house = (wall, roof, x, z, turn) => s
        .add(wall, new THREE.BoxGeometry(0.24, 0.2, 0.22).rotateY(turn).translate(x, 0.17, z))
        .add(roof, new THREE.ConeGeometry(0.21, 0.16, 4).rotateY(Math.PI / 4 + turn).translate(x, 0.35, z))
        .add(0xffd98a, new THREE.BoxGeometry(0.06, 0.11, 0.23).rotateY(turn).translate(x, 0.13, z));
    house(style.wallA, style.roofA, -0.3, -0.02, 0.4);
    house(style.wallB, style.roofB, 0.33, -0.04, -0.4);
    // The arcade at the far end.
    s.box(style.front, 0.4, 0.2, 0.18, 0.02, 0.17, -0.36).box(style.trim, 0.44, 0.04, 0.22, 0.02, 0.29, -0.36).box(style.awning, 0.4, 0.03, 0.07, 0.02, 0.2, -0.25).box(COLOR.plum, 0.12, 0.12, 0.19, 0.02, 0.13, -0.36);
    const tree = (leaf, x, z) => {
        s.tube(COLOR.wood, 0.014, 0.02, 0.16, x, 0.14, z, 8);
        if (style.trees === 'pine') for (const i of [0, 1, 2]) s.add(leaf, new THREE.ConeGeometry(0.1 - i * 0.022, 0.12, 10).translate(x, 0.21 + i * 0.07, z));
        else if (style.trees === 'palm') for (let i = 0; i < 5; i++) s.add(leaf, new THREE.SphereGeometry(0.05, 8, 6).scale(1.7, 0.3, 0.6).translate(0.07, 0, 0).rotateZ(-0.35).rotateY(i * 1.257).translate(x, 0.25, z));
        else if (style.trees === 'lollipop') s.add(leaf, new THREE.CylinderGeometry(0.095, 0.095, 0.04, 20).rotateX(Math.PI / 2).translate(x, 0.29, z)).add(COLOR.white, new THREE.CylinderGeometry(0.05, 0.05, 0.045, 16).rotateX(Math.PI / 2).translate(x, 0.29, z));
        else s.ball(leaf, 0.1, x, 0.28, z);
    };
    tree(style.leafA, -0.38, 0.3);
    tree(style.leafB, 0.4, 0.28);
    tree(style.leafB, -0.3, -0.33);
    tree(style.leafA, 0.37, -0.32);
    if (style.bits !== 'none') for (const [x, z] of [[-0.2, 0.42], [0.2, 0.45], [-0.5, 0.12], [0.5, 0.1]]) s.ball(style.bitColor, 0.028, x, 0.1, z);
    return s.mesh(lamp, false);
}

// A glass globe with a little weather in it.
const glass = new THREE.MeshBasicMaterial({ color: 0xcdefff, transparent: true, opacity: 0.2, depthWrite: false });
function makeGlobe(id, lamp) {
    const s = shapes(), globe = new THREE.Group(), night = id === 'stars';
    s.add(night ? COLOR.violet : COLOR.leaf, new THREE.SphereGeometry(0.36, 24, 8, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.38));
    s.tube(night ? COLOR.violet : id === 'snow' ? COLOR.white : COLOR.leaf, 0.335, 0.335, 0.02, 0, -0.13, 0, 28);
    if (id === 'snow') {
        for (const [i, r] of [0.13, 0.1, 0.065].entries()) s.add(i ? COLOR.leafDark : COLOR.teal, new THREE.ConeGeometry(r, 0.13, 12).translate(0, -0.03 + i * 0.09, 0));
        for (let i = 0; i < 22; i++) s.ball(COLOR.white, 0.017, Math.sin(i * 2.4) * (0.1 + i % 4 * 0.05), -0.08 + i * 0.016, Math.cos(i * 2.4) * (0.1 + i % 4 * 0.05));
    } else if (id === 'rain') {
        [COLOR.rose, COLOR.gold, COLOR.mint, 0x4a8df0].forEach((color, i) => s.add(color, new THREE.TorusGeometry(0.25 - i * 0.03, 0.016, 6, 24, Math.PI).translate(0, -0.12, 0)));
        for (const [x, y, r] of [[-0.09, 0.17, 0.07], [0, 0.2, 0.09], [0.1, 0.17, 0.07]]) s.ball(COLOR.white, r, x, y, 0.08);
        for (const [x, y] of [[-0.1, 0.05], [0, 0.02], [0.1, 0.06], [-0.05, -0.05], [0.06, -0.06]]) s.box(COLOR.water, 0.012, 0.05, 0.012, x, y, 0.1);
    } else {
        for (let i = 0; i < 9; i++) {
            const a = i * 2.4, r = 0.08 + i % 3 * 0.08;
            s.add(i % 3 ? COLOR.gold : COLOR.white, new THREE.OctahedronGeometry(i % 3 ? 0.032 : 0.05).translate(Math.sin(a) * r, -0.02 + i * 0.03, Math.cos(a) * r));
        }
    }
    const inner = s.mesh(lamp, false), ball = new THREE.Mesh(new THREE.SphereGeometry(0.38, 28, 18), glass);
    globe.add(inner, ball);
    globe.userData.inner = inner;
    return globe;
}

function buildWorkshop(lamp) {
    const { s, front } = shell(0x3f8f8d, COLOR.plum, 0);
    const globes = {};
    const room = new THREE.Group(), tables = STATIONS.filter(t => t.room === 'workshop' && !t.name.endsWith('out'));
    s.box(COLOR.wood, 12.6, 0.1, 1.5, 0, 0.8, -1.7).box(COLOR.plum, 12.4, 0.75, 1.2, 0, 0.38, -1.75);
    for (const { name, x: at, z, r } of tables) {
        const [kind, n] = name.split(' '), x = at - ROOMS.workshop.x, theme = kind === 'theme' && Object.values(THEMES)[n - 1];
        if (r) s.tube(COLOR.wood, r + 0.02, r + 0.02, 0.1, x, 0.8, z, 32).tube(COLOR.plum, 0.12, 0.3, 0.76, x, 0.38, z, 16);
        if (kind === 'globe') {
            const { id } = WEATHERS[n - 1], globe = globes[id] = makeGlobe(id, lamp);
            s.tube(COLOR.plum, 0.24, 0.32, 0.12, x, 0.9, z, 24).tube(COLOR.gold, 0.25, 0.25, 0.03, x, 0.96, z, 24);
            globe.position.set(x, 1.26, z);
            globe.rotation.y = -Math.PI / 4;
            room.add(globe);
        }
        if (!theme) continue;
        const model = miniTown(theme, lamp);
        model.position.set(x, 0.85, z);
        room.add(model);
    }
    // Paint pots on a shelf over the themes.
    s.box(COLOR.wood, 9, 0.1, 0.5, 0, 3.1, BACK + 0.32);
    [COLOR.coral, COLOR.gold, COLOR.mint, COLOR.rose, COLOR.lilac, COLOR.teal, COLOR.peach, COLOR.white, COLOR.berry].forEach((color, i) => {
        s.tube(COLOR.stone, 0.17, 0.17, 0.32, (i - 4) * 0.95, 3.31, BACK + 0.32, 16).tube(color, 0.18, 0.18, 0.06, (i - 4) * 0.95, 3.48, BACK + 0.32, 16);
    });
    // The town as it is now, on the bench in the middle.
    const bench = STATIONS.find(t => t.name === 'bench');
    let now = null;
    return { room, s, front, lamplit: [lamp], stir(id, dt) {
        // The globe whose weather is on goes round.
        if (id) globes[id].userData.inner.rotation.y += dt * 0.9;
    }, setStyle(style) {
        if (now) {
            room.remove(now);
            now.geometry.dispose();
        }
        now = miniTown(style, lamp);
        now.position.set(bench.x - ROOMS.workshop.x, 0.85, bench.z);
        now.scale.setScalar(1.35);
        room.add(now);
    } };
}

// Both rooms: { wardrobe, workshop }, each with its room and closed(yes), and lamplit, the
// paints that take the light of the lamps.
export function buildRooms(scene) {
    const lamp = paint();
    const all = { wardrobe: buildWardrobe(lamp), workshop: buildWorkshop(lamp) };
    for (const [slug, { room, s, front }] of Object.entries(all)) {
        const lid = front.mesh(lamp, false);
        room.add(s.mesh(lamp, false), lid);
        room.position.set(ROOMS[slug].x, 0, 0);
        room.visible = false;
        scene.add(room);
        all[slug].closed = yes => { lid.visible = yes; };
    }
    return { ...all, lamp, lamplit: Object.values(all).flatMap(r => r.lamplit) };
}
