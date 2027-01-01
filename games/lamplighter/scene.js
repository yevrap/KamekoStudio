// The picture of a table, in three.js: the page puts it under a camera, and VR can stand it in a
// room. unit is the size of one table unit in the scene, because lights and points don't scale by
// themselves. island: the table ends at its own edge, instead of in a wood that fills the screen.
import * as THREE from '../../shared/vendor/three-r185/three.module.min.js';
import { W, H, R, FLIP } from './table.js';

const NIGHT = new THREE.Color(0x0e0b2b), DAWN = new THREE.Color(0xffb38a);
const glowPicture = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, '#fff'); fade.addColorStop(0.25, '#fff8'); fade.addColorStop(0.6, '#fff2'); fade.addColorStop(1, '#fff0');
    g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
})();
const shine = (color, size, opacity = 1) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowPicture, color, opacity, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }));
    s.scale.setScalar(size);
    return s;
};
const pool = (color, size) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: glowPicture, color, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    m.position.z = 0.03;
    return m;
};
const solid = (color, more) => new THREE.MeshLambertMaterial({ color, ...more });
const put = (to, geometry, material, x, y, z) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); to.add(m); return m; };
const block = (points, high) => {
    const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(s, { depth: high, bevelEnabled: false });
};
const strip = (to, ax, ay, bx, by, r, high, material) => {
    const m = put(to, new THREE.BoxGeometry(Math.hypot(bx - ax, by - ay) + r, r * 2, high), material, (ax + bx) / 2, (ay + by) / 2, high / 2);
    m.rotation.z = Math.atan2(by - ay, bx - ax);
    return m;
};
const COLD = new THREE.Color(0xa9c4ff), HOT = new THREE.Color(0xfff0c8), FIRE = new THREE.Color(0xffa04d);
const WARM = [0xffd166, 0xffb074, 0xff8570, 0xffe3b8];

export function createPicture(table, { unit = 1, island = false } = {}) {
    const { place } = table;
    const group = new THREE.Group(), sky = new THREE.Color(NIGHT);
    group.scale.setScalar(unit);
    const air = new THREE.HemisphereLight(0x9fa8ff, 0x3a2a70, 1), sun = new THREE.DirectionalLight(0xffd0a0, 0);
    sun.position.set(-8, 10, 9);
    air.position.set(0, 1000, 0);           // its light comes from its place, so far up, wherever the table stands
    group.add(air, sun, sun.target);

    // Lanterns: three are enough for the fair. Each has a real light, a glow and a tail.
    const TAIL = 16;
    const lanterns = [0, 1, 2].map(i => {
        const ball = new THREE.Group();
        const core = put(ball, new THREE.SphereGeometry(R, 20, 14), new THREE.MeshBasicMaterial(), 0, 0, 0), halo = shine(0xffb35c, 3.4);
        ball.add(halo);
        const lamp = i < 2 ? new THREE.PointLight(0xffb870, 0, 11 * unit, 1.7) : null;
        if (lamp) { lamp.position.z = 1.5; ball.add(lamp); }
        const tail = Array.from({ length: TAIL }, (_, k) => { const s = shine(0xff9a4d, 1, 0.35 * (1 - k / TAIL)); group.add(s); return s; });
        group.add(ball);
        return { ball, core, halo, lamp, tail, path: [] };
    });

    // Sparks: one cloud of points for everything that bursts.
    const SPARKS = 260, sparkAt = new Float32Array(SPARKS * 3), sparkTint = new Float32Array(SPARKS * 3);
    const sparks = Array.from({ length: SPARKS }, () => ({ life: 0 }));
    const cloud = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size: 0.32 * unit, map: glowPicture, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    cloud.geometry.setAttribute('position', new THREE.BufferAttribute(sparkAt, 3));
    cloud.geometry.setAttribute('color', new THREE.BufferAttribute(sparkTint, 3));
    cloud.frustumCulled = false;
    group.add(cloud);
    let nextSpark = 0;
    function burst(x, y, z, count, color, force = 5) {
        const tint = new THREE.Color(color);
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2, v = force * (0.3 + Math.random());
            Object.assign(sparks[nextSpark++ % SPARKS], { x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 2 + Math.random() * force, life: 1, tint });
        }
    }

    // Shadows: whatever stands on the table throws one away from the lantern, and they swing
    // as it flies past. Flat shapes on the ground, so they cost next to nothing.
    const SHADOWS = 40, shadowAt = new Float32Array(SHADOWS * 18), shadowTint = new Float32Array(SHADOWS * 24);
    const shade = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    shade.geometry.setAttribute('position', new THREE.BufferAttribute(shadowAt, 3));
    shade.geometry.setAttribute('color', new THREE.BufferAttribute(shadowTint, 4));
    shade.frustumCulled = false;
    shade.position.z = 0.015;
    group.add(shade);
    function castShadows(b, strength) {
        let n = 0;
        const cast = (ax, ay, bx, by) => {
            if (n >= SHADOWS) return;
            const near = Math.hypot((ax + bx) / 2 - b.x, (ay + by) / 2 - b.y), dark = strength * Math.max(0, 1 - near / 8);
            const away = (x, y) => { const d = Math.hypot(x - b.x, y - b.y) || 1; return [x + (x - b.x) / d * 4.5, y + (y - b.y) / d * 4.5]; };
            const [cx, cy] = away(ax, ay), [dx, dy] = away(bx, by);
            [[ax, ay, dark], [bx, by, dark], [dx, dy, 0], [ax, ay, dark], [dx, dy, 0], [cx, cy, 0]].forEach(([x, y, a], i) => {
                shadowAt.set([x, y, 0], n * 18 + i * 3);
                shadowTint.set([0.03, 0.02, 0.1, a], n * 24 + i * 4);
            });
            n++;
        };
        if (b) {
            for (const p of table.posts) {
                const d = Math.hypot(p.x - b.x, p.y - b.y) || 1, r = p.kind === 'tent' ? p.r : 0.3, ox = -(p.y - b.y) / d * r, oy = (p.x - b.x) / d * r;
                cast(p.x + ox, p.y + oy, p.x - ox, p.y - oy);
            }
            for (const w of table.walls) if (!w.edge) cast(w.ax, w.ay, w.bx, w.by);
            if (table.sail) { const s = table.sail, [x, y] = table.ends(s.x, s.y, s.angle, s.long); cast(2 * s.x - x, 2 * s.y - y, x, y); }
        }
        shade.geometry.setDrawRange(0, n * 6);
        shade.geometry.attributes.position.needsUpdate = shade.geometry.attributes.color.needsUpdate = true;
    }

    const town = new THREE.Group(), parts = { things: new Map(), springs: [] };
    let dawn = 0;
    group.add(town);
    {
        const ground = island ? put(town, block([[-7.6, -1.6], [7.6, -1.6], [7.6, 18], [5, 20.6], [-5, 20.6], [-7.6, 18]], 1.2), solid(0x3b3480), 0, 0, -1.25)
            : put(town, new THREE.PlaneGeometry(90, 70), solid(0x1c1745), 0, 9, -0.05);
        ground.renderOrder = -2;
        const floor = put(town, block([...table.edge], 0.01), solid(place.ground), 0, 0, -0.02);
        floor.renderOrder = -1;
        const stone = solid(0x6f63b5), hedge = solid(0x3f8f78), wood = solid(0xb0764f);
        for (const w of table.walls) {
            if (w.edge) strip(town, w.ax * 1.02, w.ay, w.bx * 1.02, w.by, 0.16, 0.55, stone);
            else if (w.fence) strip(town, w.ax, w.ay, w.bx, w.by, 0.1, 0.4, wood);
        }
        for (const s of [-1, 1]) put(town, block([[s * 2.05, 4.2], [s * 3, 4.95], [s * 3, 6.3]], 0.5), hedge, 0, 0, 0);

        // Trees all around, for the wide screens that can see them.
        const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(0.9, 2.4, 7).rotateX(Math.PI / 2), solid(0x2c5d6b), island ? 60 : 150), spot = new THREE.Object3D();
        for (let i = 0; i < trees.count; i++) {
            const side = i % 2 ? 1 : -1, k = (i * 0.618) % 1, j = (i * 0.4142) % 1;
            spot.position.set(side * (6.5 + k * 22), -3 + j * 34, 1.1);
            if (i % 7 === 0) spot.position.set((k - 0.5) * 30, 19.8 + j * 9, 1.1);
            spot.scale.setScalar(0.7 + ((i * 0.27) % 1) * 0.7);
            if (island) {
                // Along the edge, and low in front, where your hands are.
                spot.position.set(side * (6.1 + k * 1.1), 1 + j * 17, 0.6);
                if (i % 7 === 0) spot.position.set((k - 0.5) * 9, 19 + j * 0.9, 0.6);
                spot.scale.multiplyScalar(0.55);
            }
            spot.updateMatrix();
            trees.setMatrixAt(i, spot.matrix);
        }
        town.add(trees);

        for (const t of table.things) {
            const group = new THREE.Group(), color = WARM[t.id % WARM.length];
            const glass = new THREE.MeshBasicMaterial({ color: 0x8c7fd0 });      // dark: a clear violet, so you see what's left
            let top = 1;
            if (t.kind === 'lamp') {
                group.position.set(t.x, t.y, 0);
                put(group, new THREE.CylinderGeometry(0.5, 0.56, 0.3, 20).rotateX(Math.PI / 2), stone, 0, 0, 0.15);
                put(group, new THREE.CylinderGeometry(0.1, 0.1, 1, 8).rotateX(Math.PI / 2), wood, 0, 0, 0.7);
                put(group, new THREE.SphereGeometry(0.36, 16, 12), glass, 0, 0, 1.3);
                top = 1.3;
            } else if (t.kind === 'tent') {
                group.position.set(t.x, t.y, 0);
                put(group, new THREE.CylinderGeometry(1.05, 1.05, 0.7, 12).rotateX(Math.PI / 2), solid(0xffe3b8), 0, 0, 0.35);
                put(group, new THREE.ConeGeometry(1.25, 0.9, 12).rotateX(Math.PI / 2), solid(0xff5570), 0, 0, 1.15);
                put(group, new THREE.SphereGeometry(0.24, 12, 10), glass, 0, 0, 1.7);
                top = 1.7;
            } else if (t.kind === 'flower') {
                group.position.set(t.x, t.y, 0);
                for (let i = 0; i < 6; i++) {
                    const a = i * Math.PI / 3;
                    put(group, new THREE.CircleGeometry(0.2, 14), glass, Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.05);
                }
                put(group, new THREE.CircleGeometry(0.17, 14), new THREE.MeshBasicMaterial({ color: 0x2b1a59 }), 0, 0, 0.06);
                top = 0.2;
            } else {
                const s = t.side, cx = s * 4.35, cy = t.y;
                put(group, block(t.shape, 0.9), solid(0x8a6fb8), 0, 0, 0);
                put(group, block(t.shape.map(([x, y]) => [cx + (x - cx) * 0.97, cy + (y - cy) * 0.97]), 0.12), solid([0xff8570, 0x58b1f0, 0xe0a04f, 0x6fd6a8][t.id % 4]), 0, 0, 0.9);
                // A big window in the roof, seen from above, and one in the wall.
                put(group, new THREE.BoxGeometry(0.55, 0.65, 0.06), glass, s * 4.4, cy, 1.04);
                put(group, new THREE.BoxGeometry(0.06, 0.6, 0.45), glass, s * 3.72, cy, 0.48);
                top = 1;
            }
            const halo = shine(color, t.kind === 'flower' ? 2 : 3, 0), light = pool(color, t.kind === 'tent' ? 8 : 6);
            halo.position.set(t.kind === 'house' ? t.side * 4.3 : 0, t.kind === 'house' ? t.y : 0, top);
            light.position.x = halo.position.x; light.position.y = halo.position.y;
            group.add(halo, light);
            town.add(group);
            parts.things.set(t.id, { group, glass, halo, light, color: new THREE.Color(color), on: 0, pop: 0 });
        }
        parts.flippers = table.flippers.map(f => {
            const m = new THREE.Group(), paint = new THREE.MeshLambertMaterial({ color: 0xff9a4d, emissive: 0xff7a2d, emissiveIntensity: 0.55 });
            put(m, new THREE.CapsuleGeometry(FLIP.r, FLIP.long, 6, 14).rotateZ(Math.PI / 2), paint, FLIP.long / 2, 0, 0.3);
            m.position.set(f.side * FLIP.x, FLIP.y, 0);
            town.add(m);
            return m;
        });
        for (const s of table.springs) parts.springs.push(put(town, new THREE.BoxGeometry(0.75, 0.25, 0.3), new THREE.MeshBasicMaterial({ color: 0x6ff5d0 }), s.side * 4.5, 0.9, 0.2));
        if (table.sail) {
            parts.sail = new THREE.Group();
            put(parts.sail, new THREE.BoxGeometry(table.sail.long * 2 + 0.3, 0.32, 0.5), solid(0xffe3b8), 0, 0, 0.35);
            put(parts.sail, new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14).rotateX(Math.PI / 2), wood, 0, 0, 0.45);
            parts.sail.position.set(table.sail.x, table.sail.y, 0);
            town.add(parts.sail);
        }
        parts.moon = new THREE.Group();
        put(parts.moon, new THREE.SphereGeometry(0.62, 20, 14), new THREE.MeshBasicMaterial({ color: 0xe4f0ff }), 0, 0, 1.2);
        const halo = shine(0xa5c8ff, 3.6, 0.5); halo.position.z = 1.2; parts.moon.add(halo);
        town.add(parts.moon);

        const { pond, wells, bell } = place;
        if (pond) {
            const bank = put(town, new THREE.CircleGeometry(pond.r + 0.18, 40), solid(0xc9b48a), pond.x, pond.y, 0.02);
            bank.renderOrder = -1;
            put(town, new THREE.CircleGeometry(pond.r, 40), new THREE.MeshBasicMaterial({ color: 0x4fa6d8 }), pond.x, pond.y, 0.03);
            parts.ripples = [0, 1].map(() => put(town, new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, depthWrite: false }), pond.x, pond.y, 0.04));
        }
        for (const w of wells || []) {
            put(town, new THREE.RingGeometry(0.5, 0.78, 28), stone, w.x, w.y, 0.06);
            put(town, new THREE.CircleGeometry(0.5, 28), new THREE.MeshBasicMaterial({ color: 0x07051a }), w.x, w.y, 0.05);
            put(town, new THREE.RingGeometry(0.44, 0.52, 28), new THREE.MeshBasicMaterial({ color: 0x6ff5d0 }), w.x, w.y, 0.07);
        }
        if (bell) {
            parts.bell = new THREE.Group();
            put(town, new THREE.CylinderGeometry(bell.r, bell.r + 0.08, 0.35, 24).rotateX(Math.PI / 2), stone, bell.x, bell.y, 0.17);
            put(parts.bell, new THREE.CylinderGeometry(0.26, 0.66, 0.85, 24, 1, true).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x8a5a10, side: THREE.DoubleSide }), 0, 0, 0.85);
            put(parts.bell, new THREE.SphereGeometry(0.27, 16, 10), new THREE.MeshLambertMaterial({ color: 0xffd166, emissive: 0x8a5a10 }), 0, 0, 1.25);
            parts.bell.position.set(bell.x, bell.y, 0);
            town.add(parts.bell);
        }
    }
    let swing = 0, rippled = 0;

    const pondSize = place.pond ? place.pond.r : 1;
    let time = 0;
    function draw(dt) {
        time += dt;
        const won = table.state === 'won';
        dawn += ((won ? 1 : table.lit() / table.things.length * 0.3) - dawn) * Math.min(1, dt * (won ? 1.4 : 2));
        sky.copy(NIGHT).lerp(DAWN, dawn * dawn);
        air.intensity = 2.3 + dawn * dawn * 2.2;
        sun.intensity = dawn * dawn * 4;
        for (const t of table.things) {
            const p = parts.things.get(t.id);
            p.on += ((t.lit ? 1 : 0) - p.on) * Math.min(1, dt * 9);
            p.pop = Math.max(0, p.pop - dt * 4);
            p.glass.color.set(0x8c7fd0).lerp(p.color, p.on);
            p.halo.material.opacity = p.on * 0.6 + p.pop * 0.4;
            p.light.material.opacity = p.on * 0.42 + p.pop * 0.35;
            if (t.kind !== 'house') p.group.scale.setScalar(1 + p.pop * 0.22);
        }
        table.flippers.forEach((f, i) => { parts.flippers[i].rotation.z = f.side < 0 ? f.angle : Math.PI - f.angle; });
        table.springs.forEach((s, i) => { parts.springs[i].visible = s.ready; });
        if (table.sail) parts.sail.rotation.z = table.sail.angle;
        parts.moon.position.set(table.moon, H - 1.3, 0);
        parts.moon.visible = table.state === 'hang';
        lanterns.forEach((l, i) => {
            const b = table.balls[i];
            l.ball.visible = Boolean(b);
            // Burning: gold, bright and with a tail. Out: a cool blue ball in a small pool of light.
            const fire = b ? Math.min(1, b.flame / 0.7) : 0;
            l.core.material.color.copy(COLD).lerp(HOT, fire);
            l.halo.material.opacity = 0.18 + fire * 0.65;
            l.halo.material.color.copy(COLD).lerp(FIRE, fire);
            if (l.lamp) { l.lamp.intensity = b ? (20 + fire * 45) * unit ** 1.7 : 0; l.lamp.color.copy(COLD).lerp(FIRE, fire); }
            if (b) { l.ball.position.set(b.x, b.y, R); l.path.unshift([b.x, b.y]); l.path.length = Math.min(l.path.length, TAIL); } else l.path.length = 0;
            l.tail.forEach((s, k) => {
                s.visible = k < l.path.length;
                if (s.visible) { s.position.set(...l.path[k], R); s.scale.setScalar(1.6 * (1 - k / TAIL) * fire + 0.001); }
            });
        });
        castShadows(table.balls[0], 0.6 * (1 - dawn));
        sparks.forEach((s, i) => {
            s.life = Math.max(0, s.life - dt * 1.4);
            if (!s.life) { sparkTint.fill(0, i * 3, i * 3 + 3); return; }
            s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vz -= 9 * dt;
            sparkAt.set([s.x, s.y, s.z], i * 3);
            sparkTint.set([s.tint.r * s.life, s.tint.g * s.life, s.tint.b * s.life], i * 3);
        });
        cloud.geometry.attributes.position.needsUpdate = cloud.geometry.attributes.color.needsUpdate = true;
        if (parts.bell) { swing *= Math.exp(-dt * 2.2); parts.bell.rotation.y = Math.sin(time * 11) * swing; }
        if (parts.ripples) parts.ripples.forEach((ring, i) => {
            const k = (time * 0.35 + i / 2) % 1;
            ring.scale.setScalar(pondSize * (0.2 + k * 0.8));
            ring.material.opacity = (1 - k) * (0.35 + rippled);
        });
        rippled = Math.max(0, rippled - dt);
    }

    // What the table reports, as something to see.
    function tell(what, d) {
        if (what === 'kick') {
            burst(d.x, d.y, 0.6, 6, 0xffb074, 4);
            if (d.thing) parts.things.get(d.thing.id).pop = 1;
        }
        if (what === 'light') {
            const p = parts.things.get(d.thing.id);
            p.pop = 1;
            burst(d.thing.x, d.thing.y, 0.8, 22, p.color, 6);
        }
        if (what === 'strike') burst(d.x, d.y, 0.4, 8, 0xff9a4d, 5);
        if (what === 'spring') burst(d.side * 4.5, 1, 0.3, 20, 0x6ff5d0, 6);
        if (what === 'hiss') { burst(d.x, d.y, 0.3, 14, 0xbfe6ff, 3); rippled = 0.6; }
        if (what === 'well') for (const w of [d.from, d.to]) burst(w.x, w.y, 0.2, 14, 0x6ff5d0, 5);
        if (what === 'ring') { swing = 0.5; burst(d.x, d.y, 1.2, 16, 0xffd166, 7); }
    }

    function dispose() {
        group.removeFromParent();
        group.traverse(o => { if (!o.isSprite) o.geometry?.dispose(); o.material?.dispose(); });
    }
    return { group, sky, draw, tell, dispose, dawn: () => dawn };
}
