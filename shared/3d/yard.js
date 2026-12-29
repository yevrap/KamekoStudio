// The yard behind the arcade: eight stones round its middle that play a note when you step on
// them, and strings of lights. Where it all is: town.js. AI-made stand-ins:
// docs/games/music-town/README.md.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { STONES, YARD } from './town.js';
import { COLOR, shapes, mix } from './paint.js';
import { stone as ring } from './sfx.js';

// Notes that sound well together in any order.
const NOTES = [262, 294, 330, 392, 440, 523, 587, 659];
const COLORS = [COLOR.rose, COLOR.coral, COLOR.peach, COLOR.gold, COLOR.leaf, COLOR.teal, COLOR.water, COLOR.lilac];

// bulb: the paint of the street lamps' bulbs, so the strings light up with them.
export function buildYard(scene, bulb) {
    const yard = new THREE.Group(), still = shapes(), lights = shapes();
    scene.add(yard);
    const { x0, x1, z0, z1 } = YARD, posts = [[x0 - 0.3, z1 + 0.2], [x1 + 0.35, z1 + 0.2], [x1 + 0.35, z0 - 0.3], [x0 - 0.3, z0 - 0.3]];
    for (const [x, z] of posts) still.tube(COLOR.wood, 0.06, 0.08, 3.6, x, 1.8, z, 8).ball(COLOR.gold, 0.11, x, 3.65, z);
    const string = ([ax, az], [bx, bz], low) => {
        const n = Math.round(Math.hypot(bx - ax, bz - az) / 0.95);
        const at = i => [ax + (bx - ax) * i / n, 3.5 - low * (1 - (2 * i / n - 1) ** 2), az + (bz - az) * i / n];
        for (let i = 0; i < n; i++) {
            const a = new THREE.Vector3(...at(i)), b = new THREE.Vector3(...at(i + 1)), way = b.clone().sub(a);
            still.add(COLOR.plum, new THREE.CylinderGeometry(0.012, 0.012, way.length(), 4)
                .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate(...a.add(b).multiplyScalar(0.5).toArray()));
            if (i) lights.add(0xffffff, new THREE.IcosahedronGeometry(0.095, 0).translate(at(i)[0], at(i)[1] - 0.08, at(i)[2]));
        }
    };
    posts.forEach((post, i) => string(post, posts[(i + 1) % 4], 0.55));
    string(posts[0], posts[2], 0.75);
    string(posts[1], posts[3], 0.75);
    // A low fence on the two sides with nothing behind them.
    const fence = (x, z, w, d) => {
        const n = Math.round(Math.max(w, d) / 0.55);
        for (let i = 0; i <= n; i++) still.box(COLOR.white, 0.12, 0.8, 0.12, x + w * i / n, 0.4, z + d * i / n);
        for (const y of [0.3, 0.62]) still.box(COLOR.white, w || 0.05, 0.08, d || 0.05, x + w / 2, y, z + d / 2);
    };
    fence(x0 - 0.3, z0 - 0.3, x1 - x0 + 0.6, 0);
    fence(x0 - 0.3, z0 - 0.3, 0, z1 - z0 + 0.5);
    const stones = STONES.map(({ x, z, r }, i) => {
        still.tube(COLOR.stone, r, r + 0.05, 0.06, x, 0.05, z, 28).tube(COLORS[i], r - 0.09, r - 0.09, 0.02, x, 0.085, z, 28)
            .add(mix(COLORS[i], 0xffffff, 0.55), new THREE.TorusGeometry(r * 0.45, 0.03, 4, 20).rotateX(Math.PI / 2).translate(x, 0.098, z));
        const glow = new THREE.Mesh(new THREE.CircleGeometry(r - 0.09, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: mix(COLORS[i], 0xffffff, 0.45), transparent: true, opacity: 0, depthWrite: false }));
        glow.position.set(x, 0.135, z);
        glow.visible = false;
        yard.add(glow);
        return { glow, lit: false, bright: 0 };
    });
    yard.add(still.mesh(), lights.mesh(bulb, false));
    let on = -1;
    return {
        // From the square nobody sees it, so it isn't drawn.
        show(near) { yard.visible = near; },
        lit: () => stones.filter(s => s.lit).length,
        // you: { x, z, up }, or null while you are elsewhere. played(stone, all): you stepped on
        // one, and whether it was the last that wasn't lit.
        update(dt, you, played) {
            const now = you && you.up < 0.3 ? STONES.findIndex(s => Math.hypot(you.x - s.x, you.z - s.z) < s.r) : -1;
            if (now !== on && now >= 0) {
                const stone = stones[now];
                ring(NOTES[now]);
                stone.lit = true;
                stone.bright = 1;
                const all = stones.every(s => s.lit);
                played(STONES[now], all);
                if (all) for (const s of stones) s.lit = false;
            }
            on = now;
            stones.forEach((s, i) => {
                s.bright += ((i === on ? 0.95 : s.lit ? 0.55 : 0) - s.bright) * Math.min(1, dt * 5);
                s.glow.material.opacity = s.bright;
                s.glow.visible = s.bright > 0.01;
            });
        }
    };
}
