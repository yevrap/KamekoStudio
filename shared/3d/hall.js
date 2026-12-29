// The arcade: a hall with a cabinet for every game and two card tables.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { HALL, ROOF, TABLES, CABINETS, CABINET } from './town.js';
import { COLOR, paint, shapes, picture, slot, recolor, mix } from './paint.js';
import { makePerson, NEIGHBORS } from './people.js';

const FONT = 'Inter, system-ui, sans-serif';
const left = HALL.x - HALL.w / 2, right = HALL.x + HALL.w / 2;
const back = HALL.z - HALL.d / 2, front = HALL.z + HALL.d / 2;

// A game's name over its cabinet or table.
const SIGN = { w: 2.3, h: 0.52 };
export function makeGameSign({ name, color }, at) {
    const map = picture(920, 208, (g, w, h) => {
        g.fillStyle = '#3a1030';
        g.beginPath();
        g.roundRect(0, 0, w, h, 44);
        g.fill();
        g.fillStyle = '#ffe3b8';
        g.beginPath();
        g.roundRect(12, 12, w - 24, h - 24, 34);
        g.fill();
        g.fillStyle = color;
        g.beginPath();
        g.roundRect(40, h - 46, w - 80, 14, 7);
        g.fill();
        g.fillStyle = '#3a1030';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `600 100px ${FONT}`;
        g.font = `600 ${Math.min(100, 100 * (w - 90) / g.measureText(name).width)}px ${FONT}`;
        g.fillText(name, w / 2, 88);
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(SIGN.w, SIGN.h), new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.4 }));
    sign.position.set(at.x, at.y, at.z);
    return sign;
}

export const cabinetPaint = paint();

// ─── Cabinets ──────────────────────────────────────────────────────────────

// Shaped like the arcade's own icon, with the game's color on the front.
export function makeCabinet(game, at) {
    const cabinet = new THREE.Group();
    const w = CABINET.w - 0.12;
    const body = shapes()
        .box(COLOR.plum, w + 0.1, 0.12, 0.98, 0, 0.06, 0)
        .box(game.color, w, 0.82, 0.8, 0, 0.53, 0)
        .box(COLOR.cream, w - 0.5, 0.4, 0.02, 0, 0.5, 0.41)
        .box(COLOR.plum, w - 0.58, 0.32, 0.02, 0, 0.5, 0.42)
        .box(COLOR.rose, w, 0.12, 0.88, 0, 0.98, 0.04)
        .box(COLOR.peach, w, 0.08, 0.6, 0, 1.08, 0.25, 0.2)
        .box(COLOR.plum, w, 1.02, 0.4, 0, 1.55, -0.2)
        .box(COLOR.peach, w, 0.34, 0.72, 0, 2.2, -0.04)
        .box(COLOR.white, w - 0.2, 0.18, 0.02, 0, 2.2, 0.33);
    // The sides follow one line from the foot to the top, like the icon's.
    const side = new THREE.Shape([[-0.44, 0], [0.42, 0], [0.42, 0.88], [0.58, 1], [0.55, 1.14], [0.16, 1.24], [0.06, 2],
        [0.36, 2.04], [0.36, 2.4], [-0.44, 2.4]].map(p => new THREE.Vector2(...p)));
    for (const x of [-w / 2 - 0.06, w / 2]) {
        body.add(COLOR.berry, new THREE.ExtrudeGeometry(side, { depth: 0.06, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x + 0.06, 0, 0));
    }
    body.tube(COLOR.plum, 0.022, 0.022, 0.16, -0.32, 1.2, 0.33)
        .ball(COLOR.rose, 0.062, -0.32, 1.3, 0.33)
        .tube(COLOR.rose, 0.055, 0.055, 0.05, 0.14, 1.12, 0.33)
        .tube(COLOR.mint, 0.055, 0.055, 0.05, 0.34, 1.12, 0.33);
    cabinet.add(body.mesh(cabinetPaint, false));

    const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.04, 0.78).rotateX(-0.13),
        new THREE.MeshBasicMaterial({ map: standIn(game) }));
    screen.position.set(0, 1.6, 0.1);
    cabinet.add(screen);
    cabinet.position.set(at.x, 0, at.z);
    cabinet.userData.screen = screen;
    return cabinet;
}

// Until a game's cover has loaded, or if it has none, its screen shows its emoji.
function standIn(game) {
    const map = picture(400, 300, (g, w, h) => {
        const sky = g.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#2b1a59');
        sky.addColorStop(1, game.color);
        g.fillStyle = sky;
        g.fillRect(0, 0, w, h);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `150px ${FONT}`;
        g.fillText(game.emoji, w / 2, h / 2 + 8);
    });
    if (game.cover) {
        const cover = new Image();
        cover.onload = () => {
            const { width, height } = map.image;
            map.image.getContext('2d').drawImage(cover, 0, 0, width, height);
            map.needsUpdate = true;
        };
        cover.src = game.cover;
    }
    return map;
}

// ─── The building ──────────────────────────────────────────────────────────

const css = color => '#' + color.toString(16).padStart(6, '0');

function carpet({ carpet: base, carpetPattern: pattern, runner }) {
    return picture(1024, 704, (g, w, h) => {
        const px = w / (HALL.w - 0.6);
        const X = x => (x - left - 0.3) * px, Z = z => (z - back - 0.3) * px;
        g.fillStyle = base;
        g.fillRect(0, 0, w, h);
        const threads = [0.16, 0.24, 0.09].map(share => css(mix(base, 0xffffff, share)));
        if (pattern === 'checks' || pattern === 'stripes') {
            const size = w / 24;
            g.fillStyle = threads[0];
            for (let i = 0; i < 24; i += pattern === 'checks' ? 1 : 2) {
                if (pattern === 'stripes') g.fillRect(i * size, 0, size, h);
                else for (let j = i % 2; j * size < h; j += 2) g.fillRect(i * size, j * size, size, size);
            }
        }
        // Stars and dots, sewn in.
        for (let j = 0; pattern === 'stars' && j < 12; j++) {
            for (let i = 0; i < 18; i++) {
                const x = (i + (j % 2) / 2 + 0.25) * w / 18, y = (j + 0.5) * h / 12;
                g.fillStyle = threads[(i * 2 + j) % 3];
                g.save();
                g.translate(x, y);
                g.rotate(Math.PI / 4);
                g.fillRect(-7, -7, 14, 14);
                g.restore();
            }
        }
        // The runner from the door, and across in front of each row.
        g.fillStyle = runner;
        g.fillRect(X(-1.3), Z(-18.8), 2.6 * px, h);
        for (const z of [-18.4, -14.2]) g.fillRect(X(-7.9), Z(z) - 0.55 * px, 15.8 * px, 1.1 * px);
        g.fillStyle = css(mix(runner, 0xffe3b8, 0.3));
        g.fillRect(X(-1.05), Z(-18.6), 2.1 * px, h);
        for (const z of [-18.4, -14.2]) g.fillRect(X(-7.7), Z(z) - 0.38 * px, 15.4 * px, 0.76 * px);
        // Soft shade where things stand.
        g.fillStyle = '#180f3866';
        for (const c of CABINETS) {
            g.beginPath();
            g.roundRect(X(c.x - 0.78), Z(c.z - 0.6), 1.56 * px, 1.3 * px, 10);
            g.fill();
        }
        for (const t of TABLES) {
            g.fillStyle = '#2a9d9a';
            g.beginPath();
            g.arc(X(t.x), Z(t.z), 1.9 * px, 0, 7);
            g.fill();
            g.fillStyle = '#23807f';
            g.beginPath();
            g.arc(X(t.x), Z(t.z), 1.6 * px, 0, 7);
            g.fill();
        }
    });
}

export function buildHall(scene) {
    const inside = new THREE.Group();
    const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(HALL.w - 0.6, HALL.d - 0.6).rotateX(-Math.PI / 2),
        new THREE.MeshLambertMaterial());
    floor.position.set(HALL.x, 0.035, HALL.z);
    inside.add(floor);

    // Three walls that stay, seen from inside: wood below, plum paper above, a lit rail.
    const room = shapes();
    const t = HALL.wall, h = HALL.h;
    const wall = (w, d, x, z, inX, inZ) => {
        room.box(slot('paper'), w, h, d, x, h / 2, z);
        const thinX = w < d;
        const bw = thinX ? 0.06 : w, bd = thinX ? d : 0.06;
        const px = x + inX * (t / 2 + 0.03), pz = z + inZ * (t / 2 + 0.03);
        room.box(slot('panels'), bw, 1, bd, px, 0.5, pz);
        room.box(COLOR.peach, bw, 0.08, bd, px + inX * 0.02, 1.02, pz + inZ * 0.02);
        room.box(COLOR.gold, bw, 0.07, bd, px, 3.5, pz);
    };
    wall(HALL.w, t, HALL.x, back + t / 2, 0, 1);
    wall(t, HALL.d, left + t / 2, HALL.z, 1, 0);
    wall(t, HALL.d, right - t / 2, HALL.z, -1, 0);
    // Outside, the side and back walls are the town's cream.
    room.box(slot('front'), 0.1, h, HALL.d, left - 0.05, h / 2, HALL.z)
        .box(slot('front'), 0.1, h, HALL.d, right + 0.05, h / 2, HALL.z)
        .box(slot('front'), HALL.w + 0.2, h, 0.1, HALL.x, h / 2, back - 0.05)
        .box(slot('trim'), 0.16, 0.7, HALL.d, left - 0.08, 0.35, HALL.z)
        .box(slot('trim'), 0.16, 0.7, HALL.d, right + 0.08, 0.35, HALL.z);
    const walls = room.mesh(paint(), false);
    walls.castShadow = true;
    inside.add(walls);
    inside.add(cardTables());
    scene.add(inside);

    // The front and the roof go away when you are in, so the camera can see you.
    const shell = [paint(), new THREE.MeshBasicMaterial({ vertexColors: true }), new THREE.MeshBasicMaterial({ vertexColors: true })];
    const face = shapes(), lit = shapes(), lamps = shapes();
    const gap = HALL.door / 2, side = (HALL.w - HALL.door) / 2;
    for (const s of [-1, 1]) {
        const x = HALL.x + s * (gap + side / 2);
        face.box(slot('front'), side, h, t, x, h / 2, front - t / 2)
            .box(slot('trim'), side + 0.04, 0.7, t + 0.1, x, 0.35, front - t / 2)
            .box(slot('posts'), 0.34, h, 0.5, HALL.x + s * (gap + 0.05), h / 2, front)
            .box(COLOR.plum, 4.5, 2.2, 0.08, x + s * 0.2, 2, front + 0.02);
        for (const i of [-1, 0, 1]) lit.box(0xffffff, 1.32, 1.95, 0.05, x + s * 0.2 + i * 1.45, 2, front + 0.06);
        // A striped awning over each window.
        for (let i = 0; i < 9; i++) face.box(i % 2 ? COLOR.white : slot('awning'), 0.54, 0.07, 2.2, x + s * 0.2 + (i - 4) * 0.54, 3.42, front + 1.05, 0.16);
        face.tube(COLOR.leaf, 0.5, 0.36, 0.5, HALL.x + s * 3.1, 0.75, front + 0.55).tube(COLOR.peach, 0.4, 0.3, 0.5, HALL.x + s * 3.1, 0.25, front + 0.55);
    }
    face.box(slot('front'), HALL.door, h - 3, t, HALL.x, 3 + (h - 3) / 2, front - t / 2)
        .box(COLOR.stone, HALL.door + 1.2, 0.06, 1.3, HALL.x, 0.03, front + 0.55)
        // A rim, and a stepped front like an old picture house.
        .box(slot('trim'), HALL.w + 0.7, 0.45, 0.6, HALL.x, h + 0.2, front)
        .box(slot('front'), 11, 1.2, 0.5, HALL.x, h + 1, front)
        .box(slot('trim'), 11.3, 0.2, 0.6, HALL.x, h + 1.7, front)
        .box(slot('front'), 6.4, 1, 0.5, HALL.x, h + 2.3, front)
        .box(slot('trim'), 6.7, 0.2, 0.6, HALL.x, h + 2.9, front)
        .box(COLOR.plum, 8.4, 1.75, 0.3, HALL.x, h + 1.35, front + 0.35);
    // The flat roof you can climb on is there while you are on it, when the front is not.
    const top = shapes().box(slot('paper'), HALL.w + 0.5, 0.26, HALL.d + 0.4, HALL.x, h + 0.13, HALL.z);
    for (let i = 0; i < 20; i++) top.box(i % 2 ? COLOR.wood : mix(COLOR.wood, COLOR.peach, 0.25), (HALL.w + 0.5) / 20, 0.04, HALL.d + 0.3, HALL.x + (i - 9.5) * (HALL.w + 0.5) / 20, h + 0.28, HALL.z);
    const roofPaint = paint(), roofMesh = top.mesh(roofPaint);
    scene.add(roofMesh);
    // Lamps in the ceiling, for whoever stands inside in a headset.
    for (const z of [-11.5, -15, -18.5]) for (const x of [-5, 0, 5]) lamps.box(COLOR.cream, 1.6, 0.06, 0.4, x, h - 0.03, z);
    const frontMesh = face.mesh(shell[0]);
    const litMesh = lit.mesh(shell[1], false);
    const name = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.45), new THREE.MeshBasicMaterial({ map: marquee(), transparent: true }));
    name.position.set(HALL.x, h + 1.35, front + 0.52);
    scene.add(frontMesh, litMesh, lamps.mesh(shell[2], false), name);

    const bounds = new THREE.Box3(new THREE.Vector3(left, 0, back), new THREE.Vector3(right, h + 3, front + 0.4));
    // Everything inside is lit by the arcade's lamps: see hallLight in world.js.
    const lamplit = new Set();
    inside.traverse(o => { if (o.material) lamplit.add(o.material); });
    let laid = '';
    function setStyle(style) {
        const colors = { ...style, posts: mix(style.trim, COLOR.plum, 0.45) };
        recolor(walls, colors);
        recolor(frontMesh, colors);
        recolor(roofMesh, colors);
        const wanted = style.carpet + style.carpetPattern + style.runner;
        if (wanted === laid) return;
        laid = wanted;
        if (floor.material.map) floor.material.map.dispose();
        else floor.material.needsUpdate = true;
        floor.material.map = carpet(style);
    }
    const over = new THREE.Box3(new THREE.Vector3(-5.7, ROOF, front - 0.3), new THREE.Vector3(5.7, h + 3, front + 0.6));
    const roof = { paint: roofPaint, materials: [roofPaint], glass: [], bounds, opacity: 1, roof: true };
    return { inside, roof, over, lamplit, setStyle, materials: [...shell, name.material], glass: [shell[1]], bounds, opacity: 1, hides: true };
}

function marquee() {
    return picture(1408, 256, (g, w, h) => {
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `600 190px ${FONT}`;
        g.letterSpacing = '34px';
        g.fillStyle = '#ff5570';
        g.fillText('ARCADE', w / 2 + 24, h / 2 + 18);
        g.fillStyle = '#ffe3b8';
        g.fillText('ARCADE', w / 2 + 17, h / 2 + 8);
        g.fillStyle = '#6ff5d0';
        for (let x = 34; x < w; x += 67) for (const y of [16, h - 16]) {
            g.beginPath();
            g.arc(x, y, 8, 0, 7);
            g.fill();
        }
    });
}

// Two card tables, each with four seats and someone waiting to play.
function cardTables() {
    const group = new THREE.Group();
    const set = shapes();
    TABLES.forEach((table, i) => {
        const { x, z } = table;
        set.tube(COLOR.wood, 0.68, 0.68, 0.05, x, 0.735, z, 28)
            .tube(COLOR.teal, 0.61, 0.61, 0.05, x, 0.745, z, 28)
            .tube(COLOR.plum, 0.07, 0.1, 0.7, x, 0.36, z)
            .tube(COLOR.plum, 0.34, 0.38, 0.05, x, 0.06, z, 20)
            .box(COLOR.plum, 0.08, 2.4, 0.08, x, 1.2, z - 1.75);
        for (const [dx, dz] of [[0, 1.15], [0, -1.15], [1.15, 0], [-1.15, 0]]) {
            set.tube(COLOR.coral, 0.24, 0.24, 0.1, x + dx, 0.45, z + dz, 18)
                .tube(COLOR.plum, 0.05, 0.05, 0.4, x + dx, 0.2, z + dz)
                .tube(COLOR.plum, 0.18, 0.2, 0.04, x + dx, 0.05, z + dz, 16);
        }
        const neighbor = makePerson(NEIGHBORS[i]);
        neighbor.scale.setScalar(0.92);
        neighbor.rotation.y = Math.PI;
        neighbor.position.set(x, 0, z - 1.3);
        neighbor.traverse(o => { o.castShadow = o.receiveShadow = false; });
        group.add(neighbor);
    });
    group.add(set.mesh(paint(), false));
    return group;
}

// The mint ring that shows where you play from: mint means "go here" across the arcade.
export function makePointer() {
    const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.56, 40).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: COLOR.mint, fog: false }));
    ring.position.y = 0.06;
    ring.visible = false;
    return ring;
}
