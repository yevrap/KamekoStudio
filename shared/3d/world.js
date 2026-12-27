// Everything you can see. Plain gray boxes on purpose: the real art is made by hand later.
// Only the game signs have color, so that you can find them.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { HOUSES, GROUND, FOUNTAIN, TABLES, TREES, PLACES, SONG } from './town.js';

const GRAY = { sky: 0xb9bcc0, land: 0x8f9296, path: 0xb4b6b9, wall: 0xd3d4d6, roof: 0x9a9da1, dark: 0x5c5f64, person: 0xf4f4f5 };

const mat = color => new THREE.MeshLambertMaterial({ color });

function add(parent, geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
}

const box = (parent, material, w, h, d, x, y, z) => add(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z);

function roofGeometry(w, d, h) {
    const alongX = w >= d;
    const span = (alongX ? d : w) / 2 + 0.3;
    const length = (alongX ? w : d) + 0.4;
    const triangle = new THREE.Shape([[-span, 0], [span, 0], [0, h]].map(p => new THREE.Vector2(...p)));
    const geometry = new THREE.ExtrudeGeometry(triangle, { depth: length, bevelEnabled: false });
    geometry.translate(0, 0, -length / 2);
    if (alongX) geometry.rotateY(Math.PI / 2);
    return geometry;
}

// One shape from several, so a headset has fewer things to draw.
function joined(parts) {
    const flat = parts.map(p => p.toNonIndexed());
    const whole = new THREE.BufferGeometry();
    for (const name of ['position', 'normal']) {
        const values = flat.flatMap(p => Array.from(p.attributes[name].array));
        whole.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
    }
    return whole;
}

function buildHouse(scene, spec) {
    const { x, z, w, d, h, roof, door } = spec;
    const materials = [mat(GRAY.wall), mat(GRAY.roof), mat(GRAY.dark)];
    const [wall, top, dark] = materials;
    box(scene, wall, w, h, d, x, h / 2, z);
    add(scene, roofGeometry(w, d, roof), top, x, h, z);

    // A door 2.1 m tall and two windows give the boxes a human size.
    const facesZ = door === 'n' || door === 's';
    const out = door === 's' || door === 'e' ? 1 : -1;
    const width = facesZ ? w : d;
    const onFront = (along, y, bw, bh) => facesZ
        ? new THREE.BoxGeometry(bw, bh, 0.1).translate(along, y, out * d / 2)
        : new THREE.BoxGeometry(0.1, bh, bw).translate(out * w / 2, y, along);
    add(scene, joined([
        onFront(0, 1.05, 1, 2.1),
        onFront(-width * 0.32, 1.6, 0.9, 1),
        onFront(width * 0.32, 1.6, 0.9, 1)
    ]), dark, x, 0, z);

    const bounds = new THREE.Box3(
        new THREE.Vector3(x - w / 2 - 0.3, 0, z - d / 2 - 0.3),
        new THREE.Vector3(x + w / 2 + 0.3, h + roof, z + d / 2 + 0.3));
    return { materials, bounds, opacity: 1 };
}

export function makePerson() {
    const person = new THREE.Group();
    const skin = mat(GRAY.person);
    add(person, new THREE.CapsuleGeometry(0.24, 0.8, 4, 12), skin, 0, 0.72, 0);
    add(person, new THREE.SphereGeometry(0.2, 16, 12), skin, 0, 1.5, 0);
    box(person, mat(GRAY.dark), 0.1, 0.08, 0.1, 0, 1.5, -0.2); // the nose shows which way they face
    return person;
}

function makeSign(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const g = canvas.getContext('2d');
    g.fillStyle = '#5c5f64';
    g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#fff';
    g.font = '600 60px Inter, system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, 68);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

// A game's sign: its picture and name, with a stripe of its color.
const SIGN = { w: 2.3, h: 0.52 };
export function makeGameSign({ name, emoji, color }, at) {
    const canvas = document.createElement('canvas');
    canvas.width = 920;
    canvas.height = 208;
    const g = canvas.getContext('2d');
    g.fillStyle = '#1d1f22';
    g.fillRect(0, 0, 920, 208);
    g.fillStyle = color;
    g.fillRect(0, 184, 920, 24);
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillStyle = '#ffffff';
    const text = `${emoji} ${name}`;
    g.font = '600 100px Inter, system-ui, sans-serif';
    const size = Math.min(100, 100 * 870 / g.measureText(text).width);
    g.font = `600 ${size}px Inter, system-ui, sans-serif`;
    g.fillText(text, 460, 96);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(SIGN.w, SIGN.h), new THREE.MeshBasicMaterial({ map: texture }));
    sign.position.set(at.x, at.y, at.z);
    return sign;
}

export function buildWorld() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(GRAY.sky);
    scene.fog = new THREE.Fog(GRAY.sky, 40, 110);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x85888c, 1.7));
    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(-22, 30, 22);
    sun.target.position.set(3, 0, -5);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 110 });
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.normalBias = 0.08;
    scene.add(sun, sun.target);

    const land = add(scene, new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), mat(GRAY.land), 0, 0, 0);
    land.castShadow = false;
    const path = mat(GRAY.path);
    for (const g of GROUND) {
        const strip = add(scene, new THREE.PlaneGeometry(g.x1 - g.x0, g.z1 - g.z0).rotateX(-Math.PI / 2), path,
            (g.x0 + g.x1) / 2, 0.02, (g.z0 + g.z1) / 2);
        strip.castShadow = false;
    }

    const houses = HOUSES.map(spec => buildHouse(scene, spec));

    // The porch, with the chair the music comes from.
    const wall = mat(GRAY.wall), dark = mat(GRAY.dark), roof = mat(GRAY.roof);
    box(scene, wall, 8, 0.3, 3.5, -16, 0.15, 16.25);
    box(scene, roof, 8.4, 0.15, 3.9, -16, 2.95, 16.25);
    for (const x of [-19.8, -12.2]) box(scene, dark, 0.16, 2.6, 0.16, x, 1.6, 17.8);
    box(scene, dark, 2, 0.15, 0.5, -16, 0.08, 18.2);
    box(scene, dark, 0.6, 0.45, 0.6, SONG.x, 0.52, SONG.z);
    box(scene, dark, 0.6, 0.7, 0.1, SONG.x, 1.1, SONG.z - 0.3);
    const player = makePerson();
    player.scale.setScalar(0.85);
    player.rotation.y = Math.PI;
    player.position.set(SONG.x, 0.3, SONG.z);
    scene.add(player);

    const ring = (r, h, material, spot, y) =>
        add(scene, new THREE.CylinderGeometry(r, r, h, 24), material, spot.x, y, spot.z);
    ring(FOUNTAIN.r, 0.5, wall, FOUNTAIN, 0.25);
    ring(0.3, 1.6, wall, FOUNTAIN, 0.8);
    ring(0.9, 0.15, wall, FOUNTAIN, 1.6);

    // The courtyard: two card tables, each with four seats and one person waiting.
    for (const table of TABLES) {
        ring(0.65, 0.06, wall, table, 0.74);
        ring(0.08, 0.72, dark, table, 0.36);
        for (const [dx, dz] of [[0, 1.15], [0, -1.15], [1.15, 0], [-1.15, 0]]) {
            box(scene, dark, 0.45, 0.45, 0.45, table.x + dx, 0.23, table.z + dz);
        }
        box(scene, dark, 0.1, 2.3, 0.1, table.x, 1.15, table.z - 1.75);
        const neighbor = makePerson();
        neighbor.scale.setScalar(0.85);
        neighbor.rotation.y = Math.PI;
        neighbor.position.set(table.x, 0, table.z - 1.15);
        scene.add(neighbor);
    }

    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.18, 1.8, 8), dark, TREES.length);
    const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.25, 1), roof, TREES.length);
    TREES.forEach((t, i) => {
        trunks.setMatrixAt(i, new THREE.Matrix4().makeTranslation(t.x, 0.9, t.z));
        crowns.setMatrixAt(i, new THREE.Matrix4().makeTranslation(t.x, 2.7, t.z));
    });
    trunks.castShadow = crowns.castShadow = true;
    scene.add(trunks, crowns);

    for (const { name, sign } of PLACES) {
        box(scene, dark, 0.1, 1.5, 0.1, sign.x, 0.75, sign.z);
        const face = new THREE.MeshBasicMaterial({ map: makeSign(name) });
        const board = add(scene, new THREE.BoxGeometry(1.6, 0.4, 0.06), [dark, dark, dark, dark, face, dark], sign.x, 1.6, sign.z);
        board.castShadow = false;
    }

    return { scene, houses };
}

// In browser mode, a house between the camera and you turns see-through.
const ray = new THREE.Ray();
const hit = new THREE.Vector3();
export function fadeHouses(houses, eye, target, dt) {
    for (const house of houses) {
        let blocking = false;
        if (eye) {
            ray.origin.copy(eye);
            ray.direction.subVectors(target, eye);
            const reach = ray.direction.length();
            ray.direction.normalize();
            blocking = ray.intersectBox(house.bounds, hit) !== null && hit.distanceTo(eye) < reach;
        }
        const goal = blocking ? 0.2 : 1;
        if (house.opacity === goal) continue;
        const step = dt * 4;
        house.opacity = goal > house.opacity ? Math.min(goal, house.opacity + step) : Math.max(goal, house.opacity - step);
        for (const material of house.materials) {
            material.opacity = house.opacity;
            if (material.transparent !== house.opacity < 1) {
                material.transparent = house.opacity < 1;
                material.needsUpdate = true;
            }
        }
    }
}
