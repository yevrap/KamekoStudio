// The town outside: sky, ground, houses, trees and the places between them. The arcade
// itself is hall.js. What stands where is town.js.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { HOUSES, HALL, ROOF, GROUND, FOUNTAIN, POND, TREES, LAMPS, PLACES, CHAIR, inHall } from './town.js';
import { COLOR, DAY, NIGHT, SUNSET, paint, plain, shapes, picture, dice, slot, recolor, mix } from './paint.js';
import { makePerson, NEIGHBORS } from './people.js';
import { buildHall, cabinetPaint } from './hall.js';
import { makeAir } from './air.js';
import { makeWeatherSky } from './weather-sky.js';
import { weathered } from './weather.js';
import { makeEmblem, buildRooms } from './shops.js';
import { buildClimb } from './climb.js';
import { makeStands } from './pieces.js';
import { buildYard } from './yard.js';

// Two chosen colors make five roofs, and two make four walls.
const roofs = ({ roofA, roofB }) => [roofA, roofB, mix(roofA, COLOR.plum, 0.4), mix(roofB, COLOR.plum, 0.4), mix(roofA, COLOR.gold, 0.35)];
const walls = ({ wallA, wallB }) => [wallA, COLOR.white, mix(wallA, wallB, 0.5), wallB];

function roofGeometry(w, d, h) {
    const alongX = w >= d;
    const span = (alongX ? d : w) / 2 + 0.45;
    const length = (alongX ? w : d) + 0.7;
    const triangle = new THREE.Shape([[-span, 0], [span, 0], [0, h]].map(p => new THREE.Vector2(...p)));
    const geometry = new THREE.ExtrudeGeometry(triangle, { depth: length, bevelEnabled: false });
    geometry.translate(0, 0, -length / 2);
    if (alongX) geometry.rotateY(Math.PI / 2);
    return geometry;
}

function buildHouse(scene, spec) {
    const { x, z, w, d, h, roof, door, shop } = spec;
    const body = shapes(), glass = shapes();
    const top = slot('roof');
    body.box(slot('wall'), w, h, d, 0, h / 2, 0)
        .box(COLOR.stone, w + 0.12, 0.5, d + 0.12, 0, 0.25, 0)
        .add(top, roofGeometry(w, d, roof).translate(0, h, 0))
        .box(COLOR.plum, w >= d ? w + 0.72 : 0.2, 0.12, w >= d ? 0.2 : d + 0.72, 0, h + roof - 0.02, 0)
        .box(COLOR.berry, 0.6, 1.3, 0.6, w * 0.24, h + roof * 0.72, d * 0.18)
        .box(COLOR.plum, 0.72, 0.14, 0.72, w * 0.24, h + roof * 0.72 + 0.7, d * 0.18);

    // The front, drawn as if it faced south, then turned to its side.
    const turn = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 }[door];
    const facesZ = door === 'n' || door === 's';
    const width = facesZ ? w : d, depth = facesZ ? d : w;
    const on = (set, color, bw, bh, bd, along, y, out) =>
        set.add(color, new THREE.BoxGeometry(bw, bh, bd).translate(along, y, depth / 2 + out).rotateY(turn));
    const materials = [paint(), new THREE.MeshBasicMaterial({ vertexColors: true })];
    if (shop) {
        // An open door with light behind it, a mat, and a striped awning.
        on(body, COLOR.plum, 1.9, 2.4, 0.1, 0, 1.2, 0.02);
        on(glass, 0xffd98a, 1.55, 2.2, 0.1, 0, 1.1, 0.05);
        for (const side of [-1, 1]) on(body, COLOR.wood, 0.12, 2.2, 0.75, side * 0.84, 1.1, 0.4);
        on(body, COLOR.stone, 2.1, 0.1, 0.9, 0, 0.05, 0.45);
        on(body, COLOR.rose, 1.3, 0.04, 0.6, 0, 0.12, 0.45);
        for (let i = 0; i < 7; i++) on(body, i % 2 ? COLOR.white : COLOR.rose, 0.36, 0.08, 1, (i - 3) * 0.36, 2.55, 0.5);
        const emblem = makeEmblem(shop);
        const reach = depth / 2 - 0.1;
        emblem.position.set(x + Math.sin(turn) * reach, h + 1.5, z + Math.cos(turn) * reach);
        emblem.rotation.y = turn * 0.45;       // half towards the south, where the camera is
        scene.add(emblem);
        materials.push(emblem.material);       // it goes away with the house
    } else {
        // No door, and a hedge along the front: this house is there to look at.
        for (let i = 0; i <= width / 0.7; i++) {
            body.add(slot('hedge'), new THREE.SphereGeometry(0.42, 10, 7).scale(1, 0.95, 0.8).translate(-width / 2 + i * 0.7, 0.3, depth / 2 + 0.25).rotateY(turn));
        }
    }
    const rows = h > 4 ? [1.55, 3.5] : [1.6];
    for (const y of rows) {
        for (const along of shop ? [-width * 0.32, width * 0.32] : [-width * 0.3, 0, width * 0.3]) {
            if (!along && width < 6.5) continue;
            on(body, COLOR.white, 1.2, 1.25, 0.1, along, y, 0.02);
            on(glass, 0xffffff, 0.98, 1.02, 0.1, along, y, 0.05);
            on(body, COLOR.white, 0.07, 1.02, 0.1, along, y, 0.08);
            on(body, COLOR.white, 0.98, 0.07, 0.1, along, y, 0.08);
            if (y > 2) continue;
            on(body, COLOR.wood, 1.2, 0.2, 0.28, along, y - 0.72, 0.16);
            for (const dx of [-0.4, 0, 0.4]) {
                body.add([COLOR.rose, COLOR.gold, COLOR.coral][Math.round(dx * 2.5) + 1],
                    new THREE.SphereGeometry(0.13, 8, 6).translate(along + dx, y - 0.56, depth / 2 + 0.18).rotateY(turn));
            }
        }
    }
    const meshes = [body.mesh(materials[0]), glass.mesh(materials[1], false)];
    for (const mesh of meshes) mesh.position.set(x, 0, z);
    scene.add(...meshes);

    const bounds = new THREE.Box3(
        new THREE.Vector3(x - w / 2 - 0.3, 0, z - d / 2 - 0.3),
        new THREE.Vector3(x + w / 2 + 0.3, h + roof, z + d / 2 + 0.3));
    return { body: meshes[0], materials, glass: [materials[1]], bounds, opacity: 1 };
}

// ─── Sky ───────────────────────────────────────────────────────────────────

function buildSky(scene) {
    const colors = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(170, 24, 16), new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, uniforms: colors,
        vertexShader: 'varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform vec3 top; uniform vec3 low; varying vec3 at;
            void main() {
                float up = clamp(normalize(at).y * 1.7, 0.0, 1.0);
                gl_FragColor = vec4(mix(low, top, pow(up, 0.6)), 1.0);
                #include <colorspace_fragment>
            }`
    }));
    dome.renderOrder = -3;
    scene.add(dome);

    const roll = dice(7);
    const spots = [];
    for (let i = 0; i < 420; i++) {
        const a = roll() * Math.PI * 2, up = 0.06 + roll() * 0.94;
        const flat = Math.sqrt(1 - up * up) * 160;
        spots.push(Math.cos(a) * flat, up * 160, Math.sin(a) * flat);
    }
    const stars = new THREE.Points(
        new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)),
        new THREE.PointsMaterial({ color: 0xfff4d6, size: 2.4, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false }));
    stars.renderOrder = -2;
    scene.add(stars);

    // Tall white clouds, in three shapes.
    const clouds = new THREE.Group();
    const looks = [1, 2, 3].map(seed => new THREE.MeshBasicMaterial({ map: cloudPicture(seed), transparent: true, depthWrite: false, fog: false }));
    for (let i = 0; i < 13; i++) {
        const a = (i + roll() * 0.6) / 13 * Math.PI * 2, size = 46 + roll() * 44;
        const cloud = new THREE.Mesh(new THREE.PlaneGeometry(size, size / 2), looks[i % 3]);
        cloud.position.set(Math.sin(a) * 150, size / 4 + 1 + roll() * 16, -Math.cos(a) * 150);
        cloud.lookAt(0, cloud.position.y, 0);
        cloud.renderOrder = -1;
        clouds.add(cloud);
    }
    scene.add(clouds);
    return { colors, stars, clouds: looks };
}

function cloudPicture(seed) {
    return picture(512, 256, (g, w, h) => {
        const roll = dice(seed * 31);
        const puffs = [];
        for (let i = 0; i < 26; i++) {
            const along = roll() * 2 - 1;
            const tall = (1 - along * along) * (0.35 + roll() * 0.65);
            const r = 22 + 34 * (1 - Math.abs(along)) * (0.5 + roll() * 0.5);
            puffs.push([w / 2 + along * (w / 2 - 60), h - 62 - tall * (h - 130), r]);
        }
        const all = (dx, dy, grow, fill) => {
            g.fillStyle = fill;
            for (const [x, y, r] of puffs) {
                g.beginPath();
                g.arc(x + dx, y + dy, r + grow, 0, 7);
                g.fill();
            }
        };
        all(0, 0, 0, '#cfe3fa');
        g.globalCompositeOperation = 'source-atop';
        all(-8, -12, -2, '#eef6ff');
        all(-14, -20, -7, '#ffffff');
        // Clouds thin out towards the bottom.
        g.globalCompositeOperation = 'destination-out';
        const fade = g.createLinearGradient(0, h - 95, 0, h - 20);
        fade.addColorStop(0, '#0000');
        fade.addColorStop(1, '#000');
        g.fillStyle = fade;
        g.fillRect(0, h - 95, w, 95);
    });
}

// ─── Ground and green ──────────────────────────────────────────────────────

function paving(kind) {
    const map = picture(256, 256, (g, w) => {
        const roll = dice(3);
        const stone = (x, y, wide, high, round) => {
            const light = 236 + Math.round(roll() * 19);
            g.fillStyle = `rgb(${light},${light},${light})`;
            for (const at of x < 0 ? [x, x + w] : [x]) {
                g.beginPath();
                g.roundRect(at + 2, y + 2, wide - 4, high - 4, round);
                g.fill();
            }
        };
        g.fillStyle = kind === 'smooth' ? '#f6f6f6' : '#ded6cd';
        g.fillRect(0, 0, w, w);
        if (kind === 'cobbles') for (let j = 0; j < 4; j++) for (let i = -1; i < 4; i++) stone(i * 64 + (j % 2) * 32, j * 64, 64, 64, 9);
        if (kind === 'tiles') for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) stone(i * 128, j * 128, 128, 128, 3);
        if (kind === 'planks') for (let j = 0; j < 6; j++) stone(j % 2 ? -128 : 0, j * w / 6, 256, w / 6, 3);
        if (kind === 'smooth') for (let i = 0; i < 160; i++) {
            g.fillStyle = roll() < 0.5 ? '#ffffff' : '#e6e3de';
            g.fillRect(roll() * w, roll() * w, 3, 3);
        }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return map;
}

function buildGround(scene) {
    const land = new THREE.Mesh(new THREE.PlaneGeometry(340, 340).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial());
    land.receiveShadow = true;
    const outside = GROUND.filter(g => !inHall((g.x0 + g.x1) / 2, (g.z0 + g.z1) / 2));
    const path = new THREE.MeshLambertMaterial();
    const edge = new THREE.MeshLambertMaterial();
    scene.add(land);
    for (const [material, grow, y] of [[edge, 0.22, 0.012], [path, 0, 0.024]]) {
        for (const g of outside) {
            const w = g.x1 - g.x0 + grow * 2, d = g.z1 - g.z0 + grow * 2;
            const x = (g.x0 + g.x1) / 2, z = (g.z0 + g.z1) / 2;
            const geometry = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
            // The stones line up across pieces of path.
            const uv = geometry.attributes.uv, p = geometry.attributes.position;
            for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + x) / 2.4, -(p.getZ(i) + z) / 2.4);
            const strip = new THREE.Mesh(geometry, material);
            strip.position.set(x, y, z);
            strip.receiveShadow = true;
            scene.add(strip);
        }
    }
    return { land: land.material, path, edge };
}

// Trees, bushes and what grows by the paths. Drawn again when their shape changes.
function drawGreen({ trees: kind, bits }) {
    const still = shapes();
    const trunk = COLOR.bark;
    const tree = (x, z, size, dark, far = false) => {
        // The woods are far off, and there are many of them: rounder than this nobody can see.
        const ball = (color, r, bx, by, bz, high = 1) => still.add(color, new THREE.SphereGeometry(r, far ? 9 : 14, far ? 6 : 10).scale(1, high, 1).translate(bx, by, bz));
        const leaf = slot(dark ? 'leafB' : 'leafA'), tip = slot(dark ? 'leafA' : 'leafC');
        if (kind === 'pine') {
            still.tube(trunk, 0.14 * size, 0.2 * size, 0.8 * size, x, 0.4 * size, z, 8);
            [[1.25, 1.5, 1.3], [1, 1.35, 2.2], [0.7, 1.2, 3.1]].forEach(([r, h, y], i) => still.add(i === 2 ? tip : leaf, new THREE.ConeGeometry(r * size, h * size, 12).translate(x, y * size, z)));
        } else if (kind === 'palm') {
            for (let i = 0; i < 5; i++) still.tube(trunk, (0.15 - i * 0.012) * size, (0.19 - i * 0.012) * size, 0.7 * size, x + i * i * 0.03 * size, (0.33 + i * 0.64) * size, z, 8);
            const px = x + 0.55 * size, py = 3.25 * size;
            for (let i = 0; i < 8; i++) {
                still.add(i % 2 ? leaf : tip, new THREE.SphereGeometry(1, 10, 6).scale(0.85 * size, 0.07 * size, 0.25 * size).translate(0.75 * size, 0, 0)
                    .rotateZ(i % 2 ? -0.45 : -0.12).rotateY(i / 8 * Math.PI * 2).translate(px, py, z));
            }
            for (const [dx, dz] of [[0.14, 0], [-0.08, 0.12], [-0.06, -0.13]]) still.ball(COLOR.wood, 0.13 * size, px + dx * size, py - 0.16 * size, z + dz * size);
        } else if (kind === 'lollipop') {
            still.tube(COLOR.white, 0.1 * size, 0.1 * size, 2.2 * size, x, 1.1 * size, z, 8);
            ball(leaf, 1.05 * size, x, 2.9 * size, z);
            for (const turn of [0, 1, 2]) still.add(COLOR.white, new THREE.TorusGeometry(1.03 * size, 0.07 * size, 5, 24).rotateX(Math.PI / 2 + 0.5).rotateY(turn * Math.PI / 3).translate(x, 2.9 * size, z));
        } else {
            still.tube(trunk, 0.13 * size, 0.2 * size, 1.9 * size, x, 0.95 * size, z, 8);
            ball(leaf, 1.2 * size, x, 2.7 * size, z, 0.9);
            ball(leaf, 0.85 * size, x - 0.7 * size, 2.25 * size, z + 0.3 * size);
            ball(leaf, 0.8 * size, x + 0.75 * size, 2.35 * size, z - 0.1 * size);
            ball(tip, 0.75 * size, x - 0.2 * size, 3.35 * size, z + 0.15 * size);
        }
    };
    const bit = (x, z) => {
        const color = slot(['bitA', 'bitB', 'bitC', 'bitD'][Math.floor(roll() * 4)]);
        if (bits === 'flowers') still.tube(slot('leafB'), 0.015, 0.015, 0.2, x, 0.1, z, 4).add(color, new THREE.IcosahedronGeometry(0.085, 0).translate(x, 0.24, z));
        if (roll() < 0.55) return;            // the rest are bigger, so there are fewer
        if (bits === 'mushrooms') still.tube(COLOR.white, 0.05, 0.07, 0.24, x, 0.12, z, 8).ball(color, 0.17, x, 0.25, z, 1, 0.65, 1).ball(COLOR.white, 0.035, x + 0.06, 0.35, z + 0.04);
        if (bits === 'pumpkins') still.ball(color, 0.2, x, 0.15, z, 0.75, 0.85, 1.1).ball(color, 0.2, x, 0.15, z, 1.1, 0.85, 0.75).tube(COLOR.leafDark, 0.025, 0.035, 0.12, x, 0.35, z, 5);
        if (bits === 'crystals') {
            still.add(color, new THREE.OctahedronGeometry(0.15).scale(0.8, 2.2, 0.8).translate(x, 0.24, z))
                .add(color, new THREE.OctahedronGeometry(0.1).scale(0.8, 2, 0.8).rotateZ(-0.4).translate(x + 0.16, 0.13, z + 0.04));
        }
    };
    const roll = dice(21);
    TREES.forEach((t, i) => tree(t.x, t.z, 1, i % 2));
    const free = (x, z, room) => !inHall(x, z) &&
        !HOUSES.concat(HALL).some(h => Math.abs(x - h.x) < h.w / 2 + room && Math.abs(z - h.z) < h.d / 2 + room) &&
        !GROUND.some(g => x > g.x0 - room && x < g.x1 + room && z > g.z0 - room && z < g.z1 + room);
    // Woods round the town, then flowers and bushes by the paths.
    for (let i = 0; i < 150; i++) {
        const a = roll() * Math.PI * 2, far = 34 + roll() * 26;
        const x = Math.cos(a) * far + 2, z = Math.sin(a) * far * 0.95 - 5;
        if (free(x, z, 2.5) && z < 42) tree(x, z, 1.1 + roll() * 0.9, roll() < 0.5, true);
    }
    for (let i = 0; i < 700; i++) {
        const x = roll() * 56 - 26, z = roll() * 74 - 40;
        if (!free(x, z, 0.35) || free(x, z, 1.5)) continue;
        if (roll() < 0.16) still.ball(slot('leafB'), 0.42, x, 0.26, z, 1.2, 0.9, 1);
        else bit(x, z);
    }
    return still.mesh();
}

function buildHills(scene) {
    const roll = dice(4);
    // Hills far off, soft in the haze.
    const hills = shapes();
    for (let i = 0; i < 22; i++) {
        const a = i / 22 * Math.PI * 2 + roll() * 0.2, far = 105 + roll() * 25, r = 16 + roll() * 18;
        hills.ball(slot(i % 2 ? 'hillA' : 'hillB'), r, Math.cos(a) * far, -r * 0.35, Math.sin(a) * far, 1.7, 0.8, 1);
    }
    const mesh = hills.mesh(paint(), false);
    scene.add(mesh);
    return mesh;
}

// ─── Places ────────────────────────────────────────────────────────────────

function buildPlaces(scene) {
    const still = shapes();
    // The porch, with someone in the chair.
    still.box(COLOR.wood, 8, 0.3, 3.5, -16, 0.15, 16.25)
        .box(slot('roof'), 8.4, 0.15, 3.9, -16, 2.95, 16.25)
        .box(COLOR.wood, 2, 0.15, 0.5, -16, 0.08, 18.2)
        .box(COLOR.teal, 0.6, 0.45, 0.6, CHAIR.x, 0.52, CHAIR.z)
        .box(COLOR.teal, 0.6, 0.7, 0.1, CHAIR.x, 1.1, CHAIR.z - 0.3);
    for (const x of [-19.8, -12.2]) still.box(COLOR.white, 0.16, 2.6, 0.16, x, 1.6, 17.8);
    for (const x of [-18.4, -13.6]) still.box(COLOR.white, 2.7, 0.08, 0.08, x, 1.1, 17.8);

    // The fountain, and the garden's pond.
    const water = plain(COLOR.water);
    const disc = (r, x, y, z) => {
        const pool = new THREE.Mesh(new THREE.CircleGeometry(r, 36).rotateX(-Math.PI / 2), water);
        pool.position.set(x, y, z);
        scene.add(pool);
    };
    const { x: fx, z: fz, r: fr } = FOUNTAIN;
    still.tube(COLOR.stone, fr, fr, 0.5, fx, 0.25, fz, 28)
        .tube(COLOR.white, 0.22, 0.34, 1.5, fx, 0.9, fz)
        .tube(COLOR.stone, 0.95, 0.5, 0.25, fx, 1.6, fz, 24)
        .ball(COLOR.gold, 0.22, fx, 1.95, fz);
    disc(fr - 0.22, fx, 0.52, fz);
    disc(0.82, fx, 1.74, fz);
    for (let i = 0; i < 22; i++) {
        const a = i / 22 * Math.PI * 2;
        still.ball(i % 3 ? COLOR.stone : COLOR.white, 0.36, POND.x + Math.cos(a) * (POND.r - 0.28), 0.1, POND.z + Math.sin(a) * (POND.r - 0.28), 1, 0.65, 1);
    }
    disc(POND.r - 0.35, POND.x, 0.09, POND.z);
    for (const [dx, dz, r] of [[-1, 0.6, 0.42], [0.9, 1, 0.34], [0.5, -1.1, 0.46]]) {
        still.tube(slot('leafA'), r, r, 0.03, POND.x + dx, 0.12, POND.z + dz, 14);
        still.ball(COLOR.rose, 0.13, POND.x + dx + 0.1, 0.19, POND.z + dz);
    }
    for (const [x, z] of [[9.4, -28.6], [18.7, -28.6]]) {
        still.box(COLOR.wood, 0.5, 0.08, 1.7, x, 0.45, z);
        for (const dz of [-0.65, 0.65]) still.box(COLOR.plum, 0.4, 0.42, 0.1, x, 0.21, z + dz);
    }

    const sitter = makePerson(NEIGHBORS[2]);
    sitter.scale.setScalar(0.92);
    sitter.rotation.y = Math.PI;
    sitter.position.set(CHAIR.x, 0.42, CHAIR.z + 0.12);
    sitter.userData.limbs.left.rotation.x = sitter.userData.limbs.right.rotation.x = 1.35;
    scene.add(sitter);

    // Street lamps: the bulbs and the light on the ground come on at night.
    const bulbs = shapes();
    const pools = new THREE.MeshBasicMaterial({ map: glow(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    for (const { x, z } of LAMPS) {
        still.tube(COLOR.plum, 0.05, 0.08, 2.7, x, 1.35, z, 8).tube(COLOR.plum, 0.02, 0.24, 0.18, x, 3.02, z, 10);
        bulbs.ball(0xffffff, 0.17, x, 2.82, z);
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), pools);
        pool.position.set(x, 0.045, z);
        scene.add(pool);
    }
    const bulb = new THREE.MeshBasicMaterial({ vertexColors: true });
    const solids = still.mesh();
    scene.add(solids, bulbs.mesh(bulb, false));

    for (const { name, sign } of PLACES) {
        if (!sign) continue;
        const post = shapes().box(COLOR.wood, 0.1, 1.5, 0.1, 0, 0.75, 0).box(COLOR.plum, 1.7, 0.5, 0.06, 0, 1.6, 0).mesh();
        const words = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.42), new THREE.MeshBasicMaterial({ map: placeName(name) }));
        words.position.set(0, 1.6, 0.035);
        post.add(words);
        post.position.set(sign.x, 0, sign.z);
        scene.add(post);
    }
    return { bulb, pools, water, solids, sitter };
}

const glow = () => picture(128, 128, (g, w) => {
    const light = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    light.addColorStop(0, '#ffcf8899');
    light.addColorStop(1, '#ffcf8800');
    g.fillStyle = light;
    g.fillRect(0, 0, w, w);
});

const placeName = text => picture(512, 132, (g, w, h) => {
    g.fillStyle = '#ffe3b8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a1030';
    g.font = '600 62px Inter, system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 4);
});

// ─── The whole ─────────────────────────────────────────────────────────────

export function buildWorld() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(COLOR.plum).multiplyScalar(0.6);       // round the shops' rooms; the sky hides it
    scene.fog = new THREE.Fog(0xffffff, 45, 150);
    const fill = new THREE.HemisphereLight();
    const sun = new THREE.DirectionalLight();
    sun.position.set(-22, 34, 24);
    sun.target.position.set(3, 0, -5);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 110 });
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.08;
    scene.add(fill, sun, sun.target);

    const sky = buildSky(scene);
    const ground = buildGround(scene);
    const hills = buildHills(scene);
    const { bulb, pools, water, solids, sitter } = buildPlaces(scene);
    const homes = HOUSES.map(spec => buildHouse(scene, spec));
    const hall = buildHall(scene);
    const houses = [...homes, hall, hall.roof];
    const climb = buildClimb(scene, hall.roof);
    const hallLight = new THREE.Color();
    const rooms = buildRooms(scene);
    const lamplit = [...hall.lamplit, ...rooms.lamplit, cabinetPaint];
    const stands = makeStands(scene), yard = buildYard(scene, bulb);
    const air = makeAir(), weatherSky = makeWeatherSky(scene);
    scene.add(air.points);
    let green = null, greenKind = '', pavingKind = '';

    const world = {
        scene, houses, hallLight, air, weatherSky, rooms, lampPaint: rooms.lamp, sitter, climb, yard, pieceAt: stands.pieceAt, dark: false,
        // Paints the town in this style (style.js). dark: whether the arcade is in dark mode.
        // weather: the special weather over it (weather.js), if there is any.
        // Returns true if a shape changed, so the shadow has to be drawn again.
        setStyle(chosen, dark, weather = null) {
            const style = weathered(chosen, weather);
            const time = style.time === 'auto' ? (dark ? 'night' : 'day') : style.time;
            const look = { day: DAY, sunset: SUNSET, night: NIGHT }[time];
            world.dark = time === 'night';
            const day = time === 'day';
            sky.colors.top.value.set(day ? style.sky : look.top);
            sky.colors.low.value.set(day ? mix(style.sky, 0xffffff, 0.76) : look.low);
            sky.stars.visible = Boolean(look.stars);
            for (const cloud of sky.clouds) {
                cloud.color.set(look.puff);
                cloud.opacity = look.cloud;
            }
            scene.fog.color.set(day ? mix(style.sky, 0xffffff, 0.66) : look.fog);
            fill.color.set(look.sky);
            fill.groundColor.set(look.ground);
            fill.intensity = look.fill;
            sun.color.set(look.sun);
            sun.intensity = look.sunlight;

            const tint = new THREE.Color(weather === 'snow' ? mix(look.tint, 0xffffff, 0.45) : look.tint);      // snow is bright at night too
            ground.land.color.set(style.grass).multiply(tint);
            ground.path.color.set(style.path).multiply(tint);
            ground.edge.color.set(mix(style.path, COLOR.wood, 0.3)).multiply(tint);
            water.color.set(style.water);
            if (style.paving !== pavingKind) {
                pavingKind = style.paving;
                if (ground.path.map) ground.path.map.dispose();
                else ground.path.needsUpdate = true;
                ground.path.map = paving(pavingKind);
            }

            const colors = {
                roof: style.roofA, leafA: style.leafA, leafB: style.leafB, leafC: mix(style.leafA, 0xffffff, 0.25),
                bitA: style.bitColor, bitB: mix(style.bitColor, 0xffffff, 0.45), bitC: COLOR.gold, bitD: COLOR.white,
                hillA: mix(style.grass, 0x4f9fa8, 0.4), hillB: mix(style.grass, 0x8fd0d8, 0.4)
            };
            if (style.bits !== 'flowers') Object.assign(colors, { bitC: style.bitColor, bitD: colors.bitB });
            const wanted = style.trees + style.bits, greener = wanted !== greenKind, moved = stands.setStyle(style);
            if (greener) {
                greenKind = wanted;
                if (green) {
                    scene.remove(green);
                    green.geometry.dispose();
                    green.material.dispose();
                }
                green = drawGreen(style);
                scene.add(green);
            }
            for (const mesh of [green, hills, solids]) recolor(mesh, colors);
            const roof = roofs(style), wall = walls(style);
            homes.forEach((home, i) => recolor(home.body, { roof: roof[i % roof.length], wall: wall[i % wall.length], hedge: colors.leafB }));
            hall.setStyle(style);
            rooms.workshop.setStyle(style);
            air.set(style.air);
            weatherSky.set(weather, time === 'night');

            // The arcade's lamps make up for the light the night takes away.
            hallLight.setRGB(...look.indoors);
            for (const material of lamplit) material.color.copy(hallLight);
            bulb.color.set(look.lamps ? 0xffe2a0 : 0xfff8ee);
            pools.visible = Boolean(look.lamps);
            for (const house of houses) for (const glass of house.glass) glass.color.set(look.glass);
            return greener || moved;
        }
    };
    return world;
}

// In browser mode, a house between the camera and you goes away until you have passed. So do
// the arcade's front and roof once you are inside.
const ray = new THREE.Ray();
const hit = new THREE.Vector3();
export function fadeHouses(houses, eye, target, dt) {
    const high = eye && target.y > ROOF;      // you are on the arcade's roof
    for (const house of houses) {
        let goal = 1;
        const bounds = high && house.over || house.bounds;
        if (eye && !(high && house.roof)) {
            ray.origin.copy(eye);
            ray.direction.subVectors(target, eye);
            const reach = ray.direction.length();
            ray.direction.normalize();
            // One that stands beside the camera would fill the corner of the screen.
            const crowding = bounds.min.z > target.z + 2 && bounds.distanceToPoint(eye) < 7;
            const blocking = crowding || bounds.containsPoint(target) || (ray.intersectBox(bounds, hit) !== null && hit.distanceTo(eye) < reach);
            if (blocking) goal = 0;
        }
        if (house.opacity === goal) continue;
        const step = dt * 4;
        house.opacity = goal > house.opacity ? Math.min(goal, house.opacity + step) : Math.max(goal, house.opacity - step);
        for (const material of house.materials) {
            material.opacity = house.opacity;
            material.visible = house.opacity > 0;
            const clear = house.opacity < 1 || Boolean(material.map);
            if (material.transparent !== clear) {
                material.transparent = clear;
                material.needsUpdate = true;
            }
        }
    }
}
