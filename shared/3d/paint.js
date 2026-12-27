// Colors, materials and shapes for everything in the town. The look is the arcade's shared
// one: docs/planning/art-direction.md. All of it is AI-made for now; the list of pieces to
// replace with handmade ones is in docs/games/music-town/README.md.
import * as THREE from '../vendor/three-r185/three.module.min.js';

export const COLOR = {
    plum: 0x3a1030, berry: 0x9c2850, rose: 0xff5570, coral: 0xff8570, peach: 0xffb074, cream: 0xffe3b8,
    gold: 0xffd166, mint: 0x6ff5d0, teal: 0x2a9d9a, night: 0x180f38, violet: 0x2b1a59, lilac: 0x5b3fa8,
    white: 0xfff8ee, stone: 0xd9d3e4, wood: 0x8a5a48, bark: 0x6b4438, leaf: 0x4fb37a, leafDark: 0x35926b, water: 0x4fc3ea
};

// Light and sky by the time of day. tint is what the hour does to the color of the ground; the
// daytime sky takes the color chosen in style.js.
export const DAY = { top: 0x3f9df0, low: 0xdff4ff, fog: 0xcfeaff, tint: 0xffffff, puff: 0xffffff,
    sky: 0xffffff, ground: 0xcbb8d8, fill: 1.75, sun: 0xfff1d6, sunlight: 2.5, glass: 0x9adcf7, cloud: 1, stars: 0, lamps: 0, indoors: [1, 1, 1] };
export const NIGHT = { top: 0x0e0b2b, low: 0x4a3796, fog: 0x35287a, tint: 0x8c88f4, puff: 0x8d7fd6,
    sky: 0x9d93ff, ground: 0x4a3a80, fill: 1.25, sun: 0xaab6ff, sunlight: 0.9, glass: 0xffd98a, cloud: 0.22, stars: 1, lamps: 1, indoors: [2.9, 2.5, 1.35] };
export const SUNSET = { top: 0x5360bd, low: 0xffc08a, fog: 0xf0b3a0, tint: 0xffe8e6, puff: 0xffc4b8,
    sky: 0xffdccb, ground: 0xa583b8, fill: 1.55, sun: 0xffc592, sunlight: 2.2, glass: 0xffd98a, cloud: 0.95, stars: 0, lamps: 1, indoors: [1.15, 1.15, 1.1] };

// Three flat steps of light, like a painted cartoon.
const steps = new THREE.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, THREE.RedFormat);
steps.minFilter = steps.magFilter = THREE.NearestFilter;
steps.needsUpdate = true;
export const paint = (options = {}) => new THREE.MeshToonMaterial({ gradientMap: steps, vertexColors: true, ...options });
export const plain = (color, options = {}) => new THREE.MeshToonMaterial({ gradientMap: steps, color, ...options });

const blend = new THREE.Color(), other = new THREE.Color();
export const mix = (a, b, share) => blend.set(a).lerp(other.set(b), share).getHex();

// A color that can change later: shapes painted with a slot take their color from recolor().
export const slot = name => ({ slot: name });

export function recolor(mesh, colors) {
    const { color } = mesh.geometry.attributes;
    for (const { name, from, to } of mesh.userData.slots) {
        blend.set(colors[name]);
        for (let i = from; i < to; i += 3) blend.toArray(color.array, i);
    }
    color.needsUpdate = true;
}

// Collects colored shapes into one mesh, so a phone and a headset have few things to draw.
export function shapes() {
    const position = [], normal = [], color = [], slots = [];
    const tint = new THREE.Color();
    const api = {
        add(paintColor, geometry) {
            const flat = geometry.index ? geometry.toNonIndexed() : geometry;
            const p = flat.attributes.position.array, n = flat.attributes.normal.array;
            if (paintColor.slot) slots.push({ name: paintColor.slot, from: color.length, to: color.length + p.length });
            else tint.set(paintColor);
            for (let i = 0; i < p.length; i += 3) {
                position.push(p[i], p[i + 1], p[i + 2]);
                normal.push(n[i], n[i + 1], n[i + 2]);
                color.push(tint.r, tint.g, tint.b);
            }
            return api;
        },
        box(paintColor, w, h, d, x, y, z, tilt = 0) {
            return api.add(paintColor, new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z));
        },
        tube(paintColor, top, bottom, h, x, y, z, sides = 12) {
            return api.add(paintColor, new THREE.CylinderGeometry(top, bottom, h, sides).translate(x, y, z));
        },
        ball(paintColor, r, x, y, z, sx = 1, sy = 1, sz = 1) {
            return api.add(paintColor, new THREE.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z));
        },
        mesh(material = paint(), shadows = true) {
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
            geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
            geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
            const mesh = new THREE.Mesh(geometry, material);
            mesh.castShadow = mesh.receiveShadow = shadows;
            mesh.userData.slots = slots;
            return mesh;
        }
    };
    return api;
}

// A picture drawn in code: draw(g, width, height).
export function picture(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
}

// A steady stream of numbers from 0 to 1, the same on every visit.
export function dice(seed) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
