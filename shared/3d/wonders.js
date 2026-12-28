// Little surprises: what in the town does something when you touch it. A coin in the fountain,
// a fish in the pond, fireflies in the lamps, a bird in every tree. Tap or click it, point at
// it in VR, or put your hand to it. All AI-made stand-ins: docs/games/music-town/README.md.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { FOUNTAIN, POND, CHAIR, LAMPS, TREES, STANDS } from './town.js';
import { COLOR, paint, shapes, mix } from './paint.js';
import { stride } from './people.js';
import * as sounds from './sfx.js';
import { found } from '../finds.js';

const COUNT = 700;             // bits in the air at once, for all effects together
const DROP = 0, GLOW = 1, LEAF = 2;       // their shapes
const WATER = [{ name: 'fountain', ...FOUNTAIN, r: FOUNTAIN.r - 0.22, y: 0.52 }, { name: 'pond', ...POND, r: POND.r - 0.35, y: 0.09 }];
const COINS_FOR_FIREWORKS = 3;
const LIT = 7;                 // seconds the fountain dances after a coin
const HINT_EVERY = 2.4, HINT_NEAR = 10;   // now and then something near you glitters

const pick = list => list[Math.floor(Math.random() * list.length)];
const spread = far => (Math.random() * 2 - 1) * far;

// One cloud of points for every drop, spark and leaf.
function makeBits() {
    const bits = Array.from({ length: COUNT }, () => ({ left: 0 }));
    const at = new Float32Array(COUNT * 3), color = new Float32Array(COUNT * 3), look = new Float32Array(COUNT * 3);
    const geometry = new THREE.BufferGeometry();
    for (const [name, array] of [['position', at], ['tint', color], ['look', look]]) geometry.setAttribute(name, new THREE.BufferAttribute(array, 3).setUsage(THREE.DynamicDrawUsage));
    const uniforms = { tall: { value: 800 } };
    const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false,
        // look: size in meters, how solid, and the shape
        vertexShader: `attribute vec3 tint, look; uniform float tall; varying vec3 vTint, vLook; varying float vTurn;
            void main() {
                vec4 seen = viewMatrix * vec4(position, 1.0);
                gl_Position = projectionMatrix * seen;
                gl_PointSize = look.x > 0.0 ? clamp(look.x * projectionMatrix[1][1] * tall / max(0.3, -seen.z), 2.0, 220.0) : 0.0;
                vTint = tint; vLook = look; vTurn = position.x * 3.0 + position.y * 4.0;
            }`,
        fragmentShader: `varying vec3 vTint, vLook; varying float vTurn;
            void main() {
                vec2 at = gl_PointCoord * 2.0 - 1.0;
                if (vLook.z > 1.5) at = mat2(cos(vTurn), sin(vTurn), -sin(vTurn), cos(vTurn)) * at * vec2(1.0, 1.9);
                float r = length(at);
                bool glow = vLook.z > 0.5 && vLook.z < 1.5;
                float solid = glow ? pow(max(0.0, 1.0 - r), 1.5) : 1.0 - smoothstep(0.75, 1.0, r);
                solid *= vLook.y;
                if (solid < 0.02) discard;
                gl_FragColor = vec4(glow ? mix(vTint, vec3(1.0), pow(max(0.0, 1.0 - r), 4.0)) : vTint, solid);
                #include <colorspace_fragment>
            }`
    }));
    points.frustumCulled = false;
    points.visible = false;
    points.renderOrder = 3;
    const tint = new THREE.Color();
    let next = 0;
    return {
        points,
        add(x, y, z, { vx = 0, vy = 0, vz = 0, life = 1, size = 0.08, color: paintColor = 0xffffff, shape = DROP, fall = 0, drag = 0, sway = 0 }) {
            const i = next;
            next = (next + 1) % COUNT;
            Object.assign(bits[i], { x, y, z, vx, vy, vz, life, left: life, size, shape, fall, drag, sway, seed: Math.random() * 7 });
            tint.set(paintColor).toArray(color, i * 3);
            points.visible = true;
        },
        update(dt, tall) {
            if (!points.visible) return;
            uniforms.tall.value = tall;
            let any = false;
            bits.forEach((b, i) => {
                if (b.left <= 0) return void (look[i * 3] = 0);
                any = true;
                b.left -= dt;
                const slow = Math.exp(-b.drag * dt);
                b.vx *= slow; b.vz *= slow;
                b.vy = b.vy * slow - b.fall * dt;
                b.x += (b.vx + Math.sin(b.left * 2.3 + b.seed) * b.sway) * dt;
                b.y += b.vy * dt;
                b.z += (b.vz + Math.cos(b.left * 1.9 + b.seed * 2) * b.sway) * dt;
                if (b.fall && b.y < 0.04) {
                    b.y = 0.04;
                    b.vx = b.vy = b.vz = b.sway = 0;
                    if (b.shape === DROP) b.left = 0;
                }
                at[i * 3] = b.x; at[i * 3 + 1] = b.y; at[i * 3 + 2] = b.z;
                look[i * 3] = b.left > 0 ? b.size : 0;
                look[i * 3 + 1] = Math.min(1, b.left / b.life * 2.5);
                look[i * 3 + 2] = b.shape;
            });
            for (const name of ['position', 'tint', 'look']) geometry.attributes[name].needsUpdate = true;
            points.visible = any;
        }
    };
}

const soft = () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d'), light = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    light.addColorStop(0, '#fff');
    light.addColorStop(0.45, '#fff8');
    light.addColorStop(1, '#fff0');
    g.fillStyle = light;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
};

// sitter: the neighbor on the porch. pieceAt(key): the decoration on a stand, or null.
// style(): the town's colors now. calm(): whether to keep the movement low.
export function makeWonders(scene, { sitter, pieceAt, style, calm }) {
    const bits = makeBits();
    scene.add(bits.points);
    const running = new Set();       // each one is called every frame until it returns false
    // goes(share of the time done, seconds since the last frame), for this many seconds
    function run(seconds, goes, done = () => {}, wait = 0) {
        let time = -wait;
        running.add(dt => {
            time += dt;
            if (time < 0) return true;
            goes(Math.min(1, time / seconds), dt);
            if (time < seconds) return true;
            done();
            return false;
        });
    }
    const later = (seconds, act) => run(0.001, () => {}, act, seconds);
    const many = n => Math.ceil(calm() ? n / 3 : n);

    // ─── Water ─────────────────────────────────────────────────────────────

    const rings = Array.from({ length: 10 }, () => {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }));
        ring.visible = false;
        scene.add(ring);
        return ring;
    });
    function ripple(water, x, z, wide = 1, wait = 0) {
        const ring = rings.find(r => !r.visible);
        if (!ring) return;
        // It stops at the edge of the water.
        const room = Math.max(0.1, Math.min(wide, water.r - Math.hypot(x - water.x, z - water.z)));
        ring.position.set(x, water.y + 0.015, z);
        ring.scale.setScalar(0.01);
        ring.visible = true;
        run(1.3, t => {
            ring.scale.setScalar(0.05 + room * t);
            ring.material.opacity = 0.75 * (1 - t);
        }, () => { ring.visible = false; }, wait);
    }
    function splash(water, x, z, size = 1) {
        for (let i = 0; i < many(22 * size); i++) {
            const a = Math.random() * 6.3, out = (0.3 + Math.random() * 0.9) * size;
            bits.add(x, water.y + 0.05, z, { vx: Math.sin(a) * out, vz: Math.cos(a) * out, vy: (1.6 + Math.random() * 1.8) * Math.sqrt(size), fall: 9, life: 0.9, size: 0.07 + Math.random() * 0.05, color: pick([0xffffff, 0xd8f6ff, mix(style().water, 0xffffff, 0.4)]) });
        }
        ripple(water, x, z, 1.3 * size);
        ripple(water, x, z, 0.9 * size, 0.25);
    }
    const inWater = (water, x, z) => {
        const dx = x - water.x, dz = z - water.z, far = Math.hypot(dx, dz) || 1, keep = Math.min(1, (water.r - 0.25) / far);
        return [water.x + dx * keep, water.z + dz * keep];
    };

    // ─── The fountain: a coin, then it dances in colors ────────────────────

    const [basin, pond] = WATER;
    const coin = new THREE.Group();
    coin.add(shapes().tube(COLOR.gold, 0.13, 0.13, 0.03, 0, 0, 0, 20).tube(0xfff0b8, 0.09, 0.09, 0.036, 0, 0, 0, 20).mesh(paint(), false));
    const light = soft();
    const glowing = [[basin.r * 2.3, basin.y + 0.02], [1.9, 1.76], [11, 0.05]].map(([wide, y]) => {
        const disc = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide).rotateX(-Math.PI / 2),
            new THREE.MeshBasicMaterial({ map: light, transparent: true, opacity: 0, depthWrite: false, fog: false }));
        disc.position.set(basin.x, y, basin.z);
        disc.visible = false;
        scene.add(disc);
        return disc;
    });
    let dancing = 0, turn = 0, coins = 0;
    const hue = new THREE.Color();
    function dance() {
        const already = dancing > 0;
        dancing = LIT;
        if (already) return;
        let owed = 0;
        running.add(dt => {
            dancing -= dt;
            turn += dt;
            const strong = Math.max(0, Math.min(1, dancing / 1.5, (LIT - dancing) * 3)), slow = calm();
            const now = turn * (slow ? 0.05 : 0.16);
            glowing.forEach((disc, i) => {
                disc.visible = strong > 0;
                disc.material.color.setHSL((now + i * 0.12) % 1, 0.95, 0.66);
                disc.material.opacity = strong * (i === 2 ? 0.45 : 0.85);
            });
            // Six jets that turn slowly, higher and lower.
            owed += dt * (slow ? 30 : 130) * strong;
            for (; owed >= 1; owed--) {
                const jet = Math.floor(Math.random() * 6), a = jet / 6 * Math.PI * 2 + (slow ? 0 : turn * 0.7);
                const high = 3.6 + (slow ? 0 : Math.sin(turn * 2.4 + jet * 2.1) * 1.1);
                bits.add(basin.x + Math.sin(a) * 0.12, 2, basin.z + Math.cos(a) * 0.12, { vx: Math.sin(a) * 1.35 + spread(0.08), vz: Math.cos(a) * 1.35 + spread(0.08), vy: high + spread(0.15), fall: 9, life: 1.15, size: 0.14,
                    color: hue.setHSL((now + jet / 6) % 1, 0.9, 0.78).getHex() });
            }
            return dancing > 0;
        });
    }
    function tossCoin(point, from) {
        const [x, z] = inWater(basin, ...point ? [point.x, point.z] : [basin.x + spread(1), basin.z + 1.1]);
        const mine = coin.clone(), start = from.clone(), long = 0.55 + Math.min(0.5, Math.hypot(x - from.x, z - from.z) * 0.05);
        scene.add(mine);
        sounds.toss();
        run(long, t => {
            mine.position.set(start.x + (x - start.x) * t, start.y + (basin.y - start.y) * t + Math.sin(t * Math.PI) * 1.5, start.z + (z - start.z) * t);
            mine.rotation.x = t * (calm() ? 6 : 22);
        }, () => {
            mine.removeFromParent();
            splash(basin, x, z, 0.9);
            sounds.plop();
            sounds.wish();
            dance();
            if (++coins % COINS_FOR_FIREWORKS === 0) later(0.9, () => fireworks(from));
        });
    }

    // ─── Fireworks, for every third coin ───────────────────────────────────

    const SPARKS = [COLOR.rose, COLOR.gold, COLOR.mint, 0x6fb7ff, 0xc79bff, COLOR.coral];
    function burst(x, y, z, size, color) {
        const n = many(75);
        for (let i = 0; i < n; i++) {
            const up = Math.random() * 2 - 1, a = Math.random() * 6.3, flat = Math.sqrt(1 - up * up), push = size * (i % 3 ? 3 : 1.7);
            bits.add(x, y, z, { vx: Math.sin(a) * flat * push, vy: up * push, vz: Math.cos(a) * flat * push, drag: 1.7, fall: 0.9, life: 1.5 + Math.random() * 0.7, size: 0.32 * size, shape: GLOW, color: i % 3 ? color : COLOR.cream });
        }
    }
    let high = false;            // in VR they go up over your head; on the page, where the camera sees them
    function fireworks(from) {
        found('town-fireworks');
        const around = { x: from.x, z: from.z };
        for (let i = 0; i < (calm() ? 2 : 6); i++) {
            const x = around.x + [-3, 3.4, 0.4, -4.4, 4.6, 0][i], z = around.z - (high ? 16 : 11) - i % 2 * 2, y = (high ? 12 : 6.6) + i % 3 * (high ? 2 : 0.7);
            run(0.7, (t, dt) => {
                if (dt) bits.add(x, 1 + (y - 1) * (1 - (1 - t) * (1 - t)), z, { life: 0.35, size: 0.2, shape: GLOW, color: COLOR.gold, fall: 0.5 });
            }, () => {
                burst(x, y, z, high ? 1.7 : 1, SPARKS[i]);
                sounds.pop();
            }, i * (calm() ? 1.6 : 0.5));
        }
    }

    // ─── The pond: a fish leaps ────────────────────────────────────────────

    const FISH = [[COLOR.coral, COLOR.cream], [COLOR.gold, COLOR.white], [0xfff8ee, COLOR.rose]];
    const fishes = FISH.map(([body, spots]) => {
        const fish = new THREE.Group();
        fish.add(shapes().ball(body, 0.3, 0, 0, 0, 0.55, 0.7, 1.35).ball(spots, 0.2, 0, 0.09, 0.05, 0.75, 0.75, 0.95)
            .add(spots, new THREE.ConeGeometry(0.24, 0.36, 4).rotateX(Math.PI / 2).scale(0.25, 1, 1).translate(0, 0, -0.52))
            .add(spots, new THREE.ConeGeometry(0.14, 0.24, 4).scale(0.25, 1, 1).translate(0, 0.27, -0.02))
            .ball(COLOR.plum, 0.04, 0.13, 0.06, 0.26).ball(COLOR.plum, 0.04, -0.13, 0.06, 0.26).mesh(paint(), false));
        fish.visible = false;
        scene.add(fish);
        return fish;
    });
    function wakeFish(point) {
        const fish = fishes.find(f => !f.visible);
        if (!fish) return;
        const a = Math.random() * 6.3;
        const [x0, z0] = inWater(pond, ...point ? [point.x, point.z] : [pond.x + spread(1.2), pond.z + 1]);
        // Across the middle, sideways to most people who look.
        const [x1, z1] = inWater(pond, 2 * pond.x - x0 + Math.sin(a), 2 * pond.z - z0 + Math.cos(a) * 0.5 + (Math.abs(x0 - pond.x) < 0.5 ? 0.8 : 0));
        const far = Math.hypot(x1 - x0, z1 - z0), up = 1.7, long = calm() ? 1.7 : 1.15;
        ripple(pond, x0, z0, 0.8);
        run(long, t => {
            if (!fish.visible) {
                fish.visible = true;
                splash(pond, x0, z0, 0.7);
                sounds.plop();
            }
            fish.position.set(x0 + (x1 - x0) * t, -0.25 + Math.sin(t * Math.PI) * up, z0 + (z1 - z0) * t);
            fish.rotation.set(-Math.atan2(Math.cos(t * Math.PI) * Math.PI * up, far), Math.atan2(x1 - x0, z1 - z0), 0, 'YXZ');
            fish.children[0].rotation.y = Math.sin(t * 22) * 0.25;
        }, () => {
            fish.visible = false;
            splash(pond, x1, z1, 1.2);
            sounds.plop();
        }, 0.35);
    }

    // ─── Lamps, trees, the neighbor and your decorations ───────────────────

    function fireflies({ x, z }) {
        bits.add(x, 2.82, z, { life: 1.3, size: 2.2, shape: GLOW, color: COLOR.gold });
        for (let i = 0; i < many(26); i++) {
            const a = Math.random() * 6.3, out = 0.3 + Math.random() * 1.1;
            bits.add(x, 2.8, z, { vx: Math.sin(a) * out, vz: Math.cos(a) * out, vy: spread(0.5), drag: 0.35, sway: calm() ? 0 : 0.9, life: 3 + Math.random() * 2.5, size: 0.24, shape: GLOW, color: pick([0xffe27a, 0xffc04d, 0x9dffdf]) });
        }
        sounds.twinkle();
    }

    const birds = [0, 1, 2].map(i => {
        const bird = new THREE.Group(), color = [0x4aa8ff, COLOR.rose, COLOR.gold][i];
        bird.add(shapes().ball(color, 0.17, 0, 0, 0, 0.8, 0.8, 1.25).ball(color, 0.12, 0, 0.13, 0.17).ball(COLOR.white, 0.11, 0, -0.05, 0.04, 0.9, 0.8, 1.2)
            .add(COLOR.coral, new THREE.ConeGeometry(0.035, 0.1, 6).rotateX(Math.PI / 2).translate(0, 0.12, 0.33)).box(color, 0.12, 0.03, 0.2, 0, 0.02, -0.28).mesh(paint(), false));
        for (const side of [-1, 1]) {
            const wing = new THREE.Group();
            wing.add(shapes().ball(mix(color, COLOR.plum, 0.25), 0.2, side * 0.2, 0, 0, 1, 0.15, 0.6).mesh(paint(), false));
            wing.position.set(side * 0.08, 0.05, 0);
            wing.userData.side = side;
            bird.add(wing);
        }
        bird.visible = false;
        scene.add(bird);
        return bird;
    });
    function shake({ x, z }) {
        const { leafA, leafB } = style();
        for (let i = 0; i < many(30); i++) {
            const a = Math.random() * 6.3, out = 0.4 + Math.random() * 0.9;
            bits.add(x + Math.sin(a) * out, 2.1 + Math.random() * 1.4, z + Math.cos(a) * out, { vx: Math.sin(a) * 0.5, vz: Math.cos(a) * 0.5, fall: 0.55, drag: 0.5, sway: calm() ? 0 : 0.7, life: 3.4, size: 0.2, shape: LEAF, color: pick([leafA, leafB, mix(leafA, 0xffffff, 0.35)]) });
        }
        sounds.rustle();
        const bird = birds.find(b => !b.visible);
        if (!bird) return;
        const round = Math.random() < 0.5 ? 1 : -1, begin = Math.random() * 6.3;
        bird.visible = true;
        sounds.chirp();
        run(5, t => {
            // Round the tree once, wider and higher, and away.
            const a = begin + round * t * 7, out = 0.9 + t * t * 13;
            const px = bird.position.x, pz = bird.position.z;
            bird.position.set(x + Math.sin(a) * out, 3.6 + t * 1.2 + t * t * 9, z + Math.cos(a) * out);
            if (t) bird.rotation.y = Math.atan2(bird.position.x - px, bird.position.z - pz);
            for (const wing of bird.children.slice(1)) wing.rotation.z = wing.userData.side * Math.sin(t * 95) * 0.8;
        }, () => { bird.visible = false; });
    }

    let waving = false;
    function wave() {
        if (waving) return;
        waving = true;
        const { limbs } = sitter.userData, y = sitter.position.y, legs = limbs.left.rotation.x;
        for (let i = 0; i < many(7); i++) later(i * 0.16, () => bits.add(sitter.position.x + spread(0.4), 1.9, sitter.position.z + 0.2, { vy: 0.7, sway: 0.4, life: 1.8, size: 0.26, shape: GLOW, color: pick([COLOR.rose, 0xff9fc4, COLOR.gold]) }));
        sounds.hello();
        run(2.4, t => {
            const up = Math.min(1, t * 8, (1 - t) * 8);
            limbs.rightArm.rotation.z = 0.22 + up * (2.5 + Math.sin(t * 28) * 0.35);
            sitter.position.y = y + (calm() ? 0 : Math.abs(Math.sin(t * 13)) * 0.06 * up);
        }, () => {
            stride(sitter, 0, 0);
            limbs.left.rotation.x = limbs.right.rotation.x = legs;
            sitter.position.y = y;
            waving = false;
        });
    }

    const jumping = new Set();
    function cheer({ key, x, z }) {
        const piece = pieceAt(key);
        if (!piece || jumping.has(piece)) return;
        jumping.add(piece);
        const y = piece.position.y, turned = piece.rotation.y;
        sounds.boing();
        for (let i = 0; i < many(24); i++) {
            const a = i / 24 * 6.3;
            bits.add(x + Math.sin(a) * 0.7, 0.4, z + Math.cos(a) * 0.7, { vx: Math.sin(a) * 0.7, vz: Math.cos(a) * 0.7, vy: 2 + Math.random() * 1.6, drag: 0.8, fall: 1.8, life: 1.7, size: 0.24, shape: GLOW, color: pick([style()[key + 'Color'], COLOR.gold, COLOR.cream]) });
        }
        run(1.1, t => {
            if (calm()) return;
            piece.position.y = y + Math.abs(Math.sin(t * Math.PI * 2)) * 0.6 * (1 - t * 0.6);
            piece.rotation.y = turned + (1 - (1 - t) ** 3) * Math.PI * 2;
        }, () => {
            piece.position.y = y;
            piece.rotation.y = turned;
            jumping.delete(piece);
        });
    }

    // ─── What there is to touch ────────────────────────────────────────────

    // aim: what you can tap or point at, as [shape, height of its middle]. near: how close a
    // hand must come, up to which height. top: where it glitters.
    const things = [
        { name: 'fountain', ...FOUNTAIN, act: tossCoin, aim: [[new THREE.CylinderGeometry(FOUNTAIN.r, FOUNTAIN.r, 0.55, 20), 0.28], [new THREE.CylinderGeometry(0.95, 0.4, 1.4, 12), 1.35]], top: 2.1 },
        { name: 'pond', ...POND, act: wakeFish, aim: [[new THREE.CylinderGeometry(pond.r, pond.r, 0.12, 24), 0.08]], top: 0.4 },
        { name: 'neighbor', x: CHAIR.x, z: CHAIR.z, act: wave, aim: [[new THREE.BoxGeometry(1.1, 1.7, 1), 1.2]], near: [0.65, 2.2], top: 2 },
        ...LAMPS.map(({ x, z }, i) => ({ name: `lamp ${i + 1}`, x, z, act: fireflies, aim: [[new THREE.SphereGeometry(0.5, 10, 8), 2.85], [new THREE.CylinderGeometry(0.2, 0.2, 2.4, 6), 1.2]], near: [0.25, 3.3], top: 2.9 })),
        ...TREES.map(({ x, z }, i) => ({ name: `tree ${i + 1}`, x, z, act: shake, aim: [[new THREE.SphereGeometry(1.35, 12, 8), 2.7], [new THREE.CylinderGeometry(0.3, 0.3, 1.6, 6), 0.8]], near: [0.5, 4], top: 3.4 })),
        ...STANDS.map(({ key, x, z }) => ({ name: key, key, x, z, act: cheer, aim: [[new THREE.CylinderGeometry(0.85, 0.85, 2.3, 12), 1.3]], near: [0.8, 2.6], top: 1.8, there: () => Boolean(pieceAt(key)) }))
    ];
    const targets = [];
    const thingOf = new Map();
    for (const thing of things) {
        for (const [geometry, y] of thing.aim) {
            const target = new THREE.Mesh(geometry);
            target.position.set(thing.x, y, thing.z);
            target.visible = false;           // only there to be pointed at
            if (thing.there) target.raycast = (...args) => { if (thing.there()) THREE.Mesh.prototype.raycast.apply(target, args); };
            scene.add(target);
            targets.push(target);
            thingOf.set(target, thing);
        }
    }

    // from: where you are, or your hand. point: where on it you tapped, if you did.
    function play(name, from, point = null) {
        const thing = things.find(t => t.name === name);
        if (name === 'fountain') tossCoin(point, from);
        else if (name === 'pond') wakeFish(point);
        else thing.act(thing);
        found('town-' + (thing.key ? 'stand' : name.split(' ')[0]));      // Your stats lists it
        api.played[name] = (api.played[name] || 0) + 1;
    }

    const held = new Map();          // what each hand is on: { thing, x, z }
    let hint = 0;
    const api = {
        targets, play,
        played: {},                  // how often, by name; for tests
        glitter(x, y, z, n = 14) {
            for (let i = 0; i < many(n); i++) {
                const a = Math.random() * 6.3;
                bits.add(x, y, z, { vx: Math.sin(a) * 1.4, vz: Math.cos(a) * 1.4, vy: spread(1.6), drag: 2, life: 1.1, size: 0.24, shape: GLOW, color: pick([COLOR.gold, COLOR.cream, COLOR.mint]) });
            }
        },
        dust(x, y, z) {
            for (let i = 0; i < many(8); i++) bits.add(x, y + 0.08, z, { vx: Math.sin(i * 0.8) * 1.1, vz: Math.cos(i * 0.8) * 1.1, vy: 0.4, drag: 4, life: 0.45, size: 0.16, color: 0xfff4e4 });
        },
        fireworks,
        nameOf: target => thingOf.has(target) ? thingOf.get(target).name : null,
        // A hand in VR is here now. True when it has just touched something.
        touch(hand, { x, y, z }) {
            const was = held.get(hand);
            const water = WATER.find(w => y < w.y + 0.12 && y > w.y - 0.5 && Math.hypot(x - w.x, z - w.z) < w.r);
            if (water) {
                if (was && was.thing === water && Math.hypot(x - was.x, z - was.z) < 0.18) return false;
                held.set(hand, { thing: water, x, z });
                splash(water, x, z, was && was.thing === water ? 0.25 : 0.5);
                sounds.plop();
                api.played[water.name + ' water'] = (api.played[water.name + ' water'] || 0) + 1;
                return true;
            }
            const thing = things.find(t => t.near && y < t.near[1] && Math.hypot(x - t.x, z - t.z) < t.near[0] && (!t.there || t.there()));
            if (!thing) held.delete(hand);
            else if (!was || was.thing !== thing) {
                held.set(hand, { thing, x, z });
                play(thing.name, { x, y, z });
                return true;
            }
            return false;
        },
        // you: where you are. tall: half the height of the picture in pixels.
        update(dt, you, tall, { inVR, outside }) {
            high = inVR;
            for (const go of running) if (!go(dt)) running.delete(go);
            hint += dt;
            if (hint > HINT_EVERY && outside) {
                hint = 0;
                const near = things.filter(t => Math.hypot(t.x - you.x, t.z - you.z) < HINT_NEAR && (!t.there || t.there()));
                if (near.length) {
                    const { x, z, top } = pick(near);
                    for (let i = 0; i < 3; i++) bits.add(x + spread(0.5), top + spread(0.2), z + spread(0.5), { vy: 0.25, life: 1 + i * 0.3, size: 0.26, shape: GLOW, color: COLOR.gold });
                }
            }
            bits.update(dt, tall);
        }
    };
    return api;
}
