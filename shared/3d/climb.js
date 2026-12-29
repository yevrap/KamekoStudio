// The way up: giant arcade buttons to jump on, what stands on the arcade's roof, and the golden
// guitar picks hidden about the town. What stands where is PLATFORMS and PICKS in town.js.
// All AI-made stand-ins: docs/games/music-town/README.md.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { PLATFORMS, PICKS, ROOF, PLAYER_HEIGHT } from './town.js';
import { COLOR, paint, shapes, mix } from './paint.js';

const SAVED = 'arcadeTown_picks';           // { id: when you found it }
const CAPS = [COLOR.rose, COLOR.gold, COLOR.mint, 0x6fb7ff];
const PUSH = 0.1;                          // how far a button goes down under you

// roof: the arcade's (hall.js). What stands on it goes away with it while you are inside.
export function buildClimb(scene, roof) {
    const still = shapes(), caps = new Map();
    PLATFORMS.filter(p => p.step).forEach(({ name, x, z, r, top }, i) => {
        still.tube(COLOR.plum, r - 0.08, r, top - 0.2, x, (top - 0.2) / 2, z, 28)
            .tube(COLOR.cream, r - 0.06, r - 0.02, 0.1, x, top - 0.2, z, 28);
        // Stripes round the foot, one for each step up.
        for (let n = 0; n < Math.round(top / 0.95); n++) still.tube(CAPS[i % 4], r + 0.005, r + 0.012, 0.09, x, 0.2 + n * 0.24, z, 28);
        const cap = shapes().tube(CAPS[i % 4], r - 0.2, r - 0.14, 0.2, 0, -0.1, 0, 28).tube(mix(CAPS[i % 4], 0xffffff, 0.4), r - 0.42, r - 0.42, 0.012, 0, 0, 0, 28).mesh(paint());
        cap.position.set(x, top, z);
        cap.userData.top = top;
        scene.add(cap);
        caps.set(name, cap);
    });
    // What joins the steps to the arcade's wall: a planter, a little lower than the button.
    PLATFORMS.filter(p => p.wall).forEach(({ x, z, w, d, top }) => {
        still.box(COLOR.berry, w, top - 0.1, d, x, (top - 0.1) / 2, z).box(COLOR.peach, w + 0.04, 0.1, d + 0.04, x, top - 0.05, z);
    });
    scene.add(still.mesh());

    const on = Object.fromEntries(PLATFORMS.map(p => [p.name, p]));
    const up = shapes(), lit = shapes(), { crate, tank, skylight, chimney } = on;
    up.box(COLOR.wood, crate.w, 0.95, crate.d, crate.x, ROOF + 0.475, crate.z);
    for (const s of [-1, 1]) for (const y of [0.1, 0.85]) {
        up.box(COLOR.peach, crate.w + 0.06, 0.12, 0.08, crate.x, ROOF + y, crate.z + s * crate.d / 2).box(COLOR.peach, 0.08, 0.12, crate.d + 0.06, crate.x + s * crate.w / 2, ROOF + y, crate.z);
    }
    up.tube(COLOR.teal, tank.r - 0.02, tank.r - 0.02, 1.5, tank.x, ROOF + 1.13, tank.z, 26).tube(COLOR.white, tank.r, tank.r, 0.06, tank.x, ROOF + 1.87, tank.z, 26);
    for (const y of [0.6, 1.2]) up.tube(COLOR.gold, tank.r + 0.02, tank.r + 0.02, 0.07, tank.x, ROOF + y, tank.z, 26);
    for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) up.box(COLOR.plum, 0.14, 0.4, 0.14, tank.x + dx, ROOF + 0.2, tank.z + dz);
    up.box(COLOR.white, skylight.w, 0.5, skylight.d, skylight.x, ROOF + 0.25, skylight.z);
    for (let i = 0; i < 3; i++) lit.box(0xffd98a, skylight.w / 3 - 0.16, 0.06, skylight.d - 0.22, skylight.x + (i - 1) * skylight.w / 3, ROOF + 0.52, skylight.z);
    up.box(COLOR.berry, chimney.w - 0.2, 1.7, chimney.d - 0.2, chimney.x, ROOF + 0.85, chimney.z).box(COLOR.plum, chimney.w, 0.16, chimney.d, chimney.x, ROOF + 1.72, chimney.z);
    // Pots along the back, and a string of flags.
    for (const x of [-2.6, -0.6, 1.4, 3.4]) up.tube(COLOR.peach, 0.34, 0.26, 0.4, x, ROOF + 0.2, -20.7).ball(COLOR.leaf, 0.42, x, ROOF + 0.62, -20.7, 1, 0.85, 1).ball(COLOR.rose, 0.08, x + 0.2, ROOF + 0.9, -20.45);
    for (const x of [-8.6, 8.6]) up.tube(COLOR.plum, 0.05, 0.06, 2.6, x, ROOF + 1.3, -20.9, 8).ball(COLOR.gold, 0.1, x, ROOF + 2.65, -20.9);
    for (let i = 0; i < 17; i++) {
        const x = -8 + i, sag = 1 - ((x) / 8.6) ** 2;
        up.add(CAPS[i % 4], new THREE.ConeGeometry(0.26, 0.42, 3).rotateX(Math.PI).scale(1, 1, 0.1).translate(x, ROOF + 2.35 - sag * 0.7, -20.9));
    }
    const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
    roof.materials.push(glow);
    scene.add(up.mesh(roof.paint), lit.mesh(glow, false));

    // ─── The golden picks ──────────────────────────────────────────────────

    let have = {};
    try { have = JSON.parse(localStorage.getItem(SAVED)) || {}; } catch { /* none yet */ }
    const outline = new THREE.Shape();
    outline.moveTo(0, -0.34);
    outline.bezierCurveTo(0.1, -0.34, 0.36, 0.06, 0.32, 0.2);
    outline.bezierCurveTo(0.28, 0.34, -0.28, 0.34, -0.32, 0.2);
    outline.bezierCurveTo(-0.36, 0.06, -0.1, -0.34, 0, -0.34);
    const shape = new THREE.ExtrudeGeometry(outline, { depth: 0.05, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -0.025);
    // As bright at night, with a lighter middle.
    const gold = shapes().add(COLOR.gold, shape).add(0xfff3c4, new THREE.TorusGeometry(0.13, 0.025, 6, 20).translate(0, 0.06, 0.05)).add(0xfff3c4, new THREE.TorusGeometry(0.13, 0.025, 6, 20).translate(0, 0.06, -0.05))
        .mesh(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x9a6a10 }), false);
    const picks = PICKS.filter(p => !have[p.id]).map(p => {
        const mesh = gold.clone();
        mesh.position.set(p.x, p.y, p.z);
        scene.add(mesh);
        return { ...p, mesh };
    });

    let time = 0;
    const far = (p, at) => Math.hypot(p.x - at.x, p.z - at.z);
    return {
        total: PICKS.length,
        count: () => PICKS.filter(p => have[p.id]).length,
        // you: { x, z, up }. on: the platform you stand on. hands: where they are, in VR.
        // Returns the picks you have just reached.
        update(dt, you, on, { hands = null, calm = false, indoors = false }) {
            time += dt;
            for (const [name, cap] of caps) {
                const goal = cap.userData.top - (on && on.name === name ? PUSH : 0);
                cap.position.y += (goal - cap.position.y) * Math.min(1, dt * 16);
            }
            const got = [];
            for (const p of picks) {
                p.mesh.visible = !indoors;
                p.mesh.rotation.y = time * (calm ? 0.6 : 2);
                if (!calm) p.mesh.position.y = p.y + Math.sin(time * 2.2 + p.x) * 0.08;
                // In VR nobody jumps: standing under it, or a hand on it, will do.
                const body = far(p, you) < (hands ? 0.95 : 0.75) && p.y > you.up - 0.3 && p.y < you.up + PLAYER_HEIGHT + (hands ? 1.6 : 0.3);
                const hand = hands && hands.some(h => far(p, h) < 0.4 && Math.abs(h.y - p.y) < 0.45);
                if ((body || hand) && !indoors) got.push(p);
            }
            for (const p of got) {
                picks.splice(picks.indexOf(p), 1);
                p.mesh.removeFromParent();
                have[p.id] = Date.now();
            }
            if (got.length) {
                try { localStorage.setItem(SAVED, JSON.stringify(have)); } catch { /* full or blocked */ }
            }
            return got;
        }
    };
}
