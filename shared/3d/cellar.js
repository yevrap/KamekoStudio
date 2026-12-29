// The cellar under the Lab, drawn: six rooms, two kinds of creatures, and what you can take
// along to hit them with. The plan is cellar-plan.js, the rules cellar-rules.js. main.js loads this file when
// you first go down. All AI-made stand-ins: docs/games/music-town/README.md.
//
// Kept light on purpose: a room is four meshes, and only rooms you can see into are drawn.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { COLOR, paint, shapes, dice, mix } from './paint.js';
import { drawGoo } from './people.js';
import { CELLAR_ROOMS, CELLAR_DOORS, CELLAR_SPOTS, barrelsOf, open, roomAt } from './cellar-plan.js';
import { createRun, KITS, HEARTS, REACH, SQUASH, GLOW } from './cellar-rules.js';
import * as sounds from './sfx.js';

const TALL = 2.8, LOW = 0.16;          // a wall's height, and the share of it that stays when it is in the way
const THICK = 0.5;
const SWING = 0.2;                      // seconds
const RING = 0.3;
const FAST = 1.5;                       // meters a second the joystick must move in VR to hit
const CLUB = 0.78;                      // from your hand to the middle of its ball
const STONE = [0x6f66a0, 0x665c98, 0x786fa9], FLOOR = [0x4d437f, 0x554a88, 0x483e78];
const STAND_COLOR = { weapon: COLOR.gold, hammer: COLOR.gold, yoyo: COLOR.gold, friend: COLOR.mint, jar: COLOR.mint };
const GOO = 0x6ff5d0, BIG = 0xb59cff;

// ─── Rooms ─────────────────────────────────────────────────────────────────

function buildRoom(r, i, stone, bright) {
    const roll = dice(i + 11), any = list => list[Math.floor(roll() * list.length)];
    const group = new THREE.Group(), floor = shapes(), sides = { back: shapes(), left: shapes(), right: shapes(), front: shapes() }, lit = shapes();
    const left = r.x - r.w / 2, right = r.x + r.w / 2, back = r.z - r.d / 2, near = r.z + r.d / 2;
    const tile = (w, d, x, z) => floor.add(any(FLOOR), new THREE.PlaneGeometry(w - 0.03, d - 0.03).rotateX(-Math.PI / 2).translate(x, 0.01, z));
    floor.box(0x2a2150, r.w + 1, 0.1, r.d + 1, r.x, -0.05, r.z);
    const across = Math.round(r.w), along = Math.round(r.d);
    for (let a = 0; a < across; a++) for (let b = 0; b < along; b++) tile(r.w / across, r.d / along, left + (a + 0.5) * r.w / across, back + (b + 0.5) * r.d / along);

    // Walls, with a gap where there is a door.
    const doors = CELLAR_DOORS.filter(d => d.a === i || d.b === i);
    const wall = (set, alongX, x, z, long) => {
        const door = doors.find(d => alongX ? !d.side && Math.abs(d.z - z) < 1 : d.side && Math.abs(d.x - x) < 1);
        const middle = door ? alongX ? door.x : door.z : 0, half = 1.2, from = (alongX ? x : z) - long / 2, to = from + long;
        for (const [p, q] of door ? [[from, middle - half], [middle + half, to]] : [[from, to]]) {
            const w = q - p, at = (p + q) / 2, box = (color, h, y, more = 0) => set.box(color, alongX ? w + more / 5 : THICK + more, h, alongX ? THICK + more : w + more / 5, alongX ? at : x, y, alongX ? z : at);
            // The cap sits on the wall, not in it: two surfaces in one place flicker.
            box(STONE[0], TALL - 0.16, (TALL - 0.16) / 2);
            box(COLOR.violet, 0.3, 0.15, 0.08);
            box(0x9a90c8, 0.16, TALL - 0.08, 0.1);
            // Some stones stand out.
            const laid = [];
            for (let n = 0; n < w * 1.3; n++) {
                const s = p + 0.35 + roll() * Math.max(0, w - 0.7), y = 0.5 + roll() * 1.9;
                if (laid.some(l => Math.abs(l.s - s) < 0.54 && Math.abs(l.y - y) < 0.28)) continue;
                laid.push({ s, y });
                set.box(any(STONE.slice(1)), alongX ? 0.5 : THICK + 0.06, 0.24, alongX ? THICK + 0.06 : 0.5, alongX ? s : x, y, alongX ? z : s);
            }
        }
    };
    const t = THICK / 2;
    wall(sides.back, true, r.x, back - t, r.w + THICK * 2);
    wall(sides.left, false, left - t, r.z, r.d);
    wall(sides.right, false, right + t, r.z, r.d);
    wall(sides.front, true, r.x, near + t, r.w + THICK * 2);

    // Jars of light on the back wall, with a pool of it on the floor.
    for (const side of [-1, 1]) {
        const x = r.x + side * (r.w / 2 - 1.1), color = i % 2 ? COLOR.gold : COLOR.mint;
        sides.back.box(COLOR.wood, 0.5, 0.08, 0.4, x, 1.5, back + 0.2);
        lit.add(color, new THREE.CylinderGeometry(0.13, 0.15, 0.34, 10).translate(x, 1.72, back + 0.2));
        floor.add(mix(color, FLOOR[0], 0.72), new THREE.CircleGeometry(1.1, 20).rotateX(-Math.PI / 2).translate(x, 0.018, back + 1.1));
    }
    for (const b of barrelsOf(r)) {
        floor.tube(COLOR.wood, 0.42, 0.42, 1, b.x, 0.5, b.z, 14).tube(COLOR.bark, 0.36, 0.36, 0.03, b.x, 1.01, b.z, 14);
        for (const y of [0.22, 0.78]) floor.tube(COLOR.teal, 0.445, 0.445, 0.09, b.x, y, b.z, 14);
    }
    // The floor of the doors that lead further in, and their posts.
    for (const d of doors.filter(d => d.b === i)) {
        floor.box(FLOOR[1], d.w, 0.1, d.d, d.x, -0.04, d.z);
        for (const side of [-1, 1]) floor.box(COLOR.plum, d.side ? 0.7 : 0.24, 0.6, d.side ? 0.24 : 0.7, d.side ? d.x : d.x + side * 1.2, 0.3, d.side ? d.z + side * 1.2 : d.z);
    }
    if (i === 0) {
        // The stairs you came down, and the stands: gold for your hand, mint for your side.
        const { x, z } = CELLAR_SPOTS.find(s => s.name === 'stairs');
        for (let n = 0; n < 6; n++) floor.box(n % 2 ? 0x8d86a8 : 0xa49dbd, 0.3, 0.3 * (n + 1), 1.5, x + 0.75 - n * 0.3, 0.15 * (n + 1), z);
        for (const s of CELLAR_SPOTS.filter(s => STAND_COLOR[s.name])) floor.tube(COLOR.plum, 0.3, 0.38, 0.5, s.x, 0.25, s.z, 16).tube(STAND_COLOR[s.name], 0.31, 0.31, 0.06, s.x, 0.5, s.z, 16);
    }
    // Only a headset looks up.
    const roof = shapes().box(0x1d1540, r.w + 1, 0.1, r.d + 1, r.x, TALL + 0.05, r.z).mesh(stone, false);
    // beyond: whether something is behind that wall, seen from the room.
    const beyond = { back: at => at.z < back, left: at => at.x < left, right: at => at.x > right, front: () => true };
    const walls = Object.entries(sides).map(([name, set]) => ({ mesh: set.mesh(stone, false), beyond: beyond[name] })), lights = lit.mesh(bright, false);
    group.add(floor.mesh(stone, false), ...walls.map(w => w.mesh), lights, roof);
    return { group, walls, lights, roof };
}

// ─── Creatures ─────────────────────────────────────────────────────────────

const gooShape = color => drawGoo(shapes(), color, 1, 0, 0, 0).mesh(undefined, false).geometry;
// A lab flask that floats, with a face and something fizzing in it.
function fizzShape() {
    const s = shapes();
    s.add(COLOR.rose, new THREE.SphereGeometry(0.34, 16, 10)).tube(0xffc3cf, 0.1, 0.12, 0.3, 0, 0.42, 0, 12).tube(COLOR.wood, 0.12, 0.1, 0.12, 0, 0.61, 0, 12);
    for (const side of [-1, 1]) {
        s.add(COLOR.white, new THREE.SphereGeometry(0.095, 10, 8).translate(side * 0.13, 0.06, -0.29)).add(COLOR.plum, new THREE.SphereGeometry(0.052, 8, 6).translate(side * 0.12, 0.05, -0.37));
    }
    s.add(COLOR.white, new THREE.SphereGeometry(0.055, 8, 6).scale(1.2, 0.8, 0.6).translate(-0.17, 0.22, -0.2)).add(COLOR.plum, new THREE.SphereGeometry(0.05, 8, 6).scale(1, 1, 0.5).translate(0, -0.1, -0.33));
    return s.mesh(undefined, false).geometry;
}

// A giant arcade joystick: your hand is at 0, its ball at CLUB.
function joystick(material) {
    const s = shapes()
        .tube(COLOR.plum, 0.032, 0.036, 0.24, 0, 0.02, 0, 10).tube(COLOR.gold, 0.055, 0.055, 0.035, 0, 0.15, 0, 12)
        .tube(COLOR.cream, 0.024, 0.026, 0.52, 0, 0.42, 0, 10)
        .add(COLOR.rose, new THREE.SphereGeometry(0.135, 16, 12).translate(0, CLUB, 0)).add(COLOR.white, new THREE.SphereGeometry(0.035, 8, 6).translate(-0.06, CLUB + 0.08, -0.07));
    return s.mesh(material, false);
}

// A toy hammer, as big as you, held like the joystick.
function mallet(material) {
    return shapes().tube(COLOR.wood, 0.034, 0.038, 0.86, 0, 0.32, 0, 10).tube(COLOR.gold, 0.05, 0.05, 0.035, 0, 0.12, 0, 12)
        .add(COLOR.teal, new THREE.CylinderGeometry(0.19, 0.19, 0.4, 18).rotateX(Math.PI / 2).translate(0, CLUB, 0))
        .add(COLOR.gold, new THREE.CylinderGeometry(0.215, 0.215, 0.07, 18).rotateX(Math.PI / 2).translate(0, CLUB, -0.2)).add(COLOR.gold, new THREE.CylinderGeometry(0.215, 0.215, 0.07, 18).rotateX(Math.PI / 2).translate(0, CLUB, 0.2)).mesh(material, false);
}
// Two halves with a gap for the string, lying flat.
const spool = (s, y) => {
    for (const side of [-1, 1]) s.add(side < 0 ? COLOR.rose : COLOR.gold, new THREE.SphereGeometry(0.16, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).rotateX(side < 0 ? Math.PI : 0).translate(0, y + side * 0.018, 0));
    return s;
};
// A jar with bubbles in it.
function bubbleJar(material) {
    const s = shapes().tube(COLOR.teal, 0.15, 0.17, 0.28, 0, 0.14, 0, 14).tube(COLOR.cream, 0.1, 0.1, 0.06, 0, 0.31, 0, 12);
    for (const [x, y, z, r] of [[0, 0.42, 0, 0.075], [0.09, 0.5, 0.02, 0.045], [-0.07, 0.53, -0.02, 0.04], [0.02, 0.14, -0.15, 0.05], [-0.08, 0.2, -0.13, 0.03]]) s.add(COLOR.mint, new THREE.SphereGeometry(r, 10, 8).translate(x, y, z));
    return s.mesh(material, false);
}

// lamp: the light indoors, a color that follows the time of day. host: { say(words), glitter(x, y, z, n),
// hurt(dx, dz), out(), changed(), began(), kept(), picked() }. began: the first fight, when what you took is
// paid for. kept: { hand, side } of a run that a closed page cut short, or null. picked: the same
// of what you chose and haven't paid for.
export function buildCellar(scene, lamp, host) {
    const stone = paint(), bright = new THREE.MeshBasicMaterial({ vertexColors: true });
    const all = new THREE.Group();
    all.visible = false;
    scene.add(all);
    const rooms = CELLAR_ROOMS.map((r, i) => buildRoom(r, i, stone, bright));
    for (const { group } of rooms) all.add(group);

    const bars = shapes();
    for (let i = -3; i <= 3; i++) bars.tube(COLOR.plum, 0.05, 0.05, 2.3, i * 0.36, 1.15, 0, 8).add(COLOR.gold, new THREE.ConeGeometry(0.07, 0.16, 8).translate(i * 0.36, 2.36, 0));
    for (const y of [0.5, 1.6]) bars.box(COLOR.plum, 2.4, 0.12, 0.09, 0, y, 0);
    const gate = bars.mesh(stone, false).geometry;
    const gates = CELLAR_DOORS.map(d => {
        const mesh = new THREE.Mesh(gate, stone);
        mesh.position.set(d.x, 0, d.z);
        if (d.side) mesh.rotation.y = Math.PI / 2;
        all.add(mesh);
        return mesh;
    });

    // The chest: its lid turns on a hinge at the back.
    const chestAt = CELLAR_SPOTS.find(s => s.name === 'chest'), chest = new THREE.Group();
    chest.name = 'chest';
    const lid = shapes().add(COLOR.berry, new THREE.CylinderGeometry(0.42, 0.42, 1.2, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, 0, 0.42)).box(COLOR.gold, 0.2, 0.24, 0.08, 0, 0.02, 0.86).mesh(stone, false);
    lid.position.set(0, 0.62, -0.42);
    chest.add(shapes().box(COLOR.berry, 1.2, 0.6, 0.84, 0, 0.31, 0).box(COLOR.gold, 1.24, 0.08, 0.88, 0, 0.58, 0).box(COLOR.gold, 0.12, 0.6, 0.88, -0.45, 0.31, 0).box(COLOR.gold, 0.12, 0.6, 0.88, 0.45, 0.31, 0).mesh(stone, false), lid);
    chest.position.set(chestAt.x, 0, chestAt.z);
    all.add(chest);

    const shapeOf = { goo: gooShape(GOO), big: gooShape(BIG), fizz: fizzShape() };
    const shade = new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2), dark = new THREE.MeshBasicMaterial({ color: 0x0e0826, transparent: true, opacity: 0.4, depthWrite: false });
    const bodies = new Map();           // a creature of the rules and what shows it
    function bodyOf(f) {
        let body = bodies.get(f);
        if (body) return body;
        const mesh = new THREE.Mesh(shapeOf[f.kind], paint()), under = new THREE.Mesh(shade, dark);
        body = { mesh, under };
        bodies.set(f, body);
        all.add(mesh, under);
        return body;
    }
    function forget(f) {
        const { mesh, under } = bodies.get(f);
        mesh.material.dispose();
        all.remove(mesh, under);
        bodies.delete(f);
    }

    const bubbleShape = new THREE.SphereGeometry(1, 12, 9), wild = new THREE.MeshBasicMaterial({ color: 0xff9fb4 }), yours = new THREE.MeshBasicMaterial({ color: COLOR.mint });
    const bubbles = Array.from({ length: 10 }, () => {
        const mesh = new THREE.Mesh(bubbleShape, wild);
        mesh.visible = false;
        all.add(mesh);
        return mesh;
    });
    const heartJar = shapes().tube(COLOR.rose, 0.17, 0.19, 0.3, 0, 0.17, 0, 14).tube(COLOR.cream, 0.1, 0.1, 0.08, 0, 0.36, 0, 12).tube(COLOR.wood, 0.11, 0.09, 0.08, 0, 0.43, 0, 12)
        .add(COLOR.white, new THREE.SphereGeometry(0.06, 8, 6).translate(-0.045, 0.2, -0.16)).add(COLOR.white, new THREE.SphereGeometry(0.06, 8, 6).translate(0.045, 0.2, -0.16)).mesh(bright, false).geometry;
    const jars = Array.from({ length: CELLAR_ROOMS.reduce((n, r) => n + r.jars.length, 0) }, () => {
        const mesh = new THREE.Mesh(heartJar, bright);
        all.add(mesh);
        return mesh;
    });

    // ─── The joystick ──────────────────────────────────────────────────────

    const clubPaint = paint(), club = new THREE.Group();
    const inHand = { joystick: joystick(clubPaint), hammer: mallet(clubPaint), yoyo: spool(shapes().tube(COLOR.cream, 0.008, 0.008, 0.14, 0, 0.02, 0, 6), 0.12).mesh(clubPaint, false) };
    club.add(...Object.values(inHand));
    // On their stands, until you take them.
    const palShape = gooShape(COLOR.gold), jar = bubbleJar(clubPaint);
    const shown = Object.entries({ weapon: inHand.joystick.geometry, hammer: inHand.hammer.geometry, yoyo: inHand.yoyo.geometry, friend: palShape, jar: jar.geometry }).map(([name, shape]) => {
        const mesh = new THREE.Mesh(shape, clubPaint), at = CELLAR_SPOTS.find(s => s.name === name);
        mesh.position.set(at.x, { yoyo: 0.76, friend: 0.56, jar: 0.53 }[name] || 0.62, at.z);
        if (name === 'friend') {
            mesh.scale.setScalar(0.26);
            mesh.rotation.y = Math.PI;
        } else if (name === 'yoyo') {
            // On its edge, so you can see what it is.
            mesh.scale.setScalar(1.5);
            mesh.rotation.set(0.3, 0, Math.PI / 2);
            mesh.position.x += 0.18;
        }
        else if (name === 'jar') mesh.scale.setScalar(1.25);
        else mesh.rotation.z = 0.14;
        all.add(mesh);
        return { name, mesh };
    });
    // The yo-yo on its way, its string, and the goo that is with you.
    const thrown = spool(shapes(), 0).mesh(clubPaint, false), string = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0xfff4d6 }));
    thrown.scale.setScalar(1.5);
    const pal = new THREE.Mesh(palShape, clubPaint), palShade = new THREE.Mesh(shade, dark);
    all.add(thrown, string, pal, palShade);
    // Your hearts, as lights along it: how you see them in a headset.
    const lights = Array.from({ length: HEARTS }, (_, i) => {
        const mesh = new THREE.Mesh(bubbleShape, new THREE.MeshBasicMaterial());
        mesh.scale.setScalar(0.021);
        mesh.position.set(0, 0.24 + i * 0.075, 0.022);
        club.add(mesh);
        return mesh;
    });
    // What a swing reaches, for a moment.
    const sweep = new THREE.Mesh(new THREE.RingGeometry(0.45, REACH + 0.25, 24, 1, Math.PI / 2 - 1.3, 2.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff4d6, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    sweep.visible = false;
    all.add(sweep);
    // Where the hammer came down.
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COLOR.gold, transparent: true, opacity: 0, depthWrite: false }));
    ring.visible = false;
    all.add(ring);

    let run = null, time = 0, swinging = 0, long = SWING, slow = 0, landed = 0;     // long: how long this swing takes
    const head = new THREE.Vector3(), was = new THREE.Vector3(), tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.9), local = new THREE.Vector3();
    let hadHead = false;
    const dim = new THREE.Color(0.86, 0.84, 1.05);

    function tell(events, you) {
        for (const e of events) {
            if (e.type === 'hit') { sounds.whack(); host.glitter(e.x, e.y + 0.3, e.z, 5); }
            else if (e.type === 'gone') { sounds.splat(); host.glitter(e.x, e.y + 0.2, e.z, 16); }
            else if (e.type === 'back') { sounds.whack(); host.glitter(e.x, e.y, e.z, 6); }
            else if (e.type === 'blow') sounds.blow();
            else if (e.type === 'slam') {
                sounds.slam();
                ring.position.set(e.x, 0.05, e.z);
                landed = RING;
            }
            else if (e.type === 'shut') {
                sounds.gate();
                if (e.first) host.began();
            }
            else if (e.type === 'heal') { sounds.heal(); host.glitter(e.x, 0.6, e.z, 10); }
            else if (e.type === 'hurt') { sounds.ouch(); host.hurt(e.dx, e.dz, run.hearts); }
            else if (e.type === 'out') host.out();
            else if (e.type === 'quiet') {
                sounds.gate();
                if (e.room === run.last) host.say('It’s quiet now. What’s in the chest?');
            }
            if (e.type === 'gone' || e.type === 'quiet' || e.type === 'heal' || e.type === 'hurt') host.changed();
        }
    }

    function drawCreatures(calm) {
        for (const f of bodies.keys()) if (!run.foes.includes(f)) forget(f);
        for (const f of run.foes) {
            const { mesh, under } = bodyOf(f);
            mesh.visible = under.visible = rooms[f.room].group.visible;
            if (!mesh.visible) continue;
            const glow = f.struck > 0 ? 0.85 : f.kind === 'fizz' && f.wait < GLOW ? 1 - f.wait / GLOW : 0;
            mesh.material.emissive.setHex(f.struck > 0 ? 0xffffff : 0xffb074).multiplyScalar(glow * 0.75);
            mesh.rotation.y = f.way + Math.PI;
            under.position.set(f.x, 0.025, f.z);
            if (f.kind === 'fizz') {
                mesh.position.set(f.x, f.y + (calm ? 0 : Math.sin(time * 2.4 + f.side) * 0.08), f.z);
                mesh.scale.setScalar(1 + glow * 0.22);
                under.scale.setScalar(f.r * 0.8);
                continue;
            }
            // Down before a hop, long in the air.
            const press = run.fighting && !f.hop && f.wait < SQUASH ? Math.sin(Math.min(1, (1 - f.wait / SQUASH) * 1.3) * Math.PI / 2) : 0;
            const breathe = calm ? 0 : Math.sin(time * 3 + f.side * 2) * 0.04, tall = f.hop ? 1.18 : 1 - press * 0.42 + breathe, wide = f.hop ? 0.92 : 1 + press * 0.24 - breathe;
            mesh.scale.set(f.r * wide, f.r * tall, f.r * wide);
            mesh.position.set(f.x, 0.08 * f.r + f.up, f.z);
            under.scale.setScalar(f.r * 1.15 * (1 - f.up * 0.3));
        }
        bubbles.forEach((mesh, i) => {
            const b = run.bubbles[i];
            mesh.visible = Boolean(b);
            if (!b) return;
            mesh.material = b.yours ? yours : wild;
            mesh.position.set(b.x, b.y, b.z);
            mesh.scale.setScalar(b.r * (1 + (calm ? 0 : Math.sin(time * 14) * 0.08)));
        });
        jars.forEach((mesh, i) => {
            const jar = run.jars[i];
            mesh.visible = Boolean(jar) && rooms[jar.room].group.visible;
            if (jar) mesh.position.set(jar.x, 0.12 + (calm ? 0 : Math.sin(time * 2) * 0.05), jar.z);
        });
    }

    // What you took along, and what is still on its stand. from: where the yo-yo's string starts.
    function drawKit(dt, from, calm) {
        for (const { name, mesh } of shown) mesh.visible = rooms[0].group.visible && name !== run.side && !(run.armed && name === (run.kit === 'joystick' ? 'weapon' : run.kit));
        for (const [name, mesh] of Object.entries(inHand)) mesh.visible = name === run.kit && !run.yo;
        thrown.visible = string.visible = Boolean(run.yo);
        if (run.yo) {
            thrown.position.set(run.yo.x, 0.75, run.yo.z);
            if (!calm) thrown.rotation.y = time * 22;
            string.position.copy(from);
            string.lookAt(thrown.position);
            string.scale.z = Math.max(0.01, string.position.distanceTo(thrown.position));
        }
        const { friend } = run;
        pal.visible = palShade.visible = Boolean(friend);
        if (friend) {
            const breathe = calm ? 0 : Math.sin(time * 4) * 0.05, tall = friend.hop ? 1.15 : 1 + breathe;
            pal.scale.set(friend.r / Math.sqrt(tall), friend.r * tall, friend.r / Math.sqrt(tall));
            pal.position.set(friend.x, 0.03 + friend.up, friend.z);
            pal.rotation.y = friend.way + Math.PI;
            palShade.position.set(friend.x, 0.025, friend.z);
            palShade.scale.setScalar(friend.r * 1.1);
        }
        landed = Math.max(0, landed - dt);
        ring.visible = landed > 0;
        ring.scale.setScalar(KITS.hammer.round * (calm ? 1 : 1 - (landed / RING) ** 2 * 0.7));
        ring.material.opacity = 0.7 * landed / RING;
    }

    // Rooms you can see into, with the walls between you and the camera down.
    function drawRooms(dt, you, inVR, eye) {
        const now = roomAt(you.x, you.z);
        const ease = 1 - Math.exp(-dt * 9), here = now < 0 ? run.here : now;
        rooms.forEach(({ group, walls, lights, roof }, i) => {
            const joined = CELLAR_DOORS.some((d, n) => (d.a === i && d.b === here || d.b === i && d.a === here) && (open[n] || gates[n].position.y > -2.2));
            const show = i === here || joined;
            // One that comes into view has its walls as they should be.
            const jump = show && !group.visible ? 1 : ease;
            group.visible = show;
            roof.visible = inVR;
            for (const { mesh, beyond } of walls) mesh.scale.y += ((inVR || i === here && !(eye && beyond(eye)) ? 1 : LOW) - mesh.scale.y) * jump;
            lights.visible = walls[0].mesh.scale.y > 0.85;
        });
        gates.forEach((mesh, i) => {
            const { a, b } = CELLAR_DOORS[i];
            mesh.position.y += ((open[i] ? -2.6 : 0) - mesh.position.y) * (1 - Math.exp(-dt * 8));
            mesh.visible = mesh.position.y > -2.5 && (a === here || b === here);
        });
        chest.visible = rooms[run.last].group.visible;
        lid.rotation.x += ((run.opened ? -1.7 : 0) - lid.rotation.x) * (1 - Math.exp(-dt * 6));
    }

    // What you picked before you came down, here or on the Prizes page.
    function pickUp() {
        const { hand, side } = host.picked();
        if (hand || run.armed) run.arm(hand || 'joystick');
        run.beside(side || null);
    }

    const cellar = {
        room: all,
        run: () => run,
        // Whether you can see that far from here.
        shows: at => rooms[roomAt(at.x, at.z)].group.visible,
        // Going down. Whatever you made quiet before you went up stays quiet; after the chest, or
        // when your hearts ran out, it all begins again.
        begin() {
            if (run && !run.over && !run.opened) return void (run.begun || pickUp());
            for (const f of [...bodies.keys()]) forget(f);
            run = createRun();
            const had = host.kept();
            if (had) {
                run.arm(had.hand);
                run.beside(had.side);
                run.begun = true;
            } else pickUp();
            lid.rotation.x = 0;
        },
        // You are somewhere else.
        leave() {
            all.visible = false;
            club.removeFromParent();
            jar.removeFromParent();
            sweep.visible = hadHead = false;
            swinging = 0;
            if (run && !run.over) run.leave();
        },
        arm(kind) {
            const first = !run.armed;
            run.arm(kind);
            sounds.golden();
            if (first) sounds.gate();
        },
        // Something for your side, or null to put it back.
        beside(kind) {
            run.beside(kind);
            if (kind) sounds.golden();
        },
        // How near a creature has to be to hit it from here.
        reach: () => KITS[run.kit].far - 0.7,
        // One swing on a screen, at the nearest thing or straight ahead. Returns the way to face.
        swing(you, heading) {
            const to = run.nearest(you, KITS[run.kit].far);
            const facing = to ? Math.atan2(to.x - you.x, to.z - you.z) : heading + Math.PI;
            const events = run.swing(you, facing, to);
            if (!events) return null;
            sounds.swish();
            swinging = long = KITS[run.kit].late || SWING;
            sweep.rotation.y = facing + Math.PI;
            tell(events, you);
            return facing - Math.PI;
        },
        // The creature under a thumb or a mouse, if any.
        under(ray) {
            return run.foes.filter(f => bodies.has(f) && bodies.get(f).mesh.visible && ray.distanceSqToPoint(local.set(f.x, f.y + f.up, f.z)) < (f.r + 0.2) ** 2)
                .sort((a, b) => ray.origin.distanceTo(local.set(a.x, a.y, a.z)) - ray.origin.distanceTo(local.set(b.x, b.y, b.z)))[0] || null;
        },
        // In your character's hand. Call after stride().
        hold(person, dt) {
            if (run.side !== 'jar') jar.removeFromParent();
            else if (jar.parent !== person) {
                person.add(jar);
                jar.position.set(-0.36, 0.42, 0.05);
                jar.scale.setScalar(0.6);
            }
            if (!run.armed) return;
            const { rightArm } = person.userData.limbs;
            if (club.parent !== rightArm) {
                rightArm.add(club);
                club.position.set(0, -0.38, 0);
                club.rotation.set(-1.15, 0, 0);
                club.scale.setScalar(1.25);
            }
            const t = swinging / long;
            rightArm.rotation.set(swinging ? 0.35 + t * 2.5 : 0.55, 0, swinging ? 0.1 - (1 - t) * 0.5 : 0.22);
        },
        // you: { x, z, up }. hand: in VR, what holds the joystick: { position, quaternion, buzz }. rig: what you ride on.
        update(dt, you, { eye = null, inVR = false, calm = false, paused = false, hand = null, rig = null }) {
            all.visible = true;
            time += dt;
            // Dimmer than the rooms upstairs, and a little blue.
            stone.color.copy(lamp).multiply(dim);
            for (const { mesh } of bodies.values()) mesh.material.color.copy(lamp);
            clubPaint.color.copy(lamp);
            club.visible = run.armed && !(inVR && !hand);
            for (const [i, light] of lights.entries()) {
                light.visible = inVR && run.armed && i < run.most;
                light.material.color.setHex(i < run.hearts ? COLOR.rose : COLOR.violet);
            }
            if (!paused) {
                tell(run.update(dt, inVR && hand ? { x: you.x, z: you.z, up: you.up, hand: hand.position } : you), you);
                if (inVR && hand && run.armed) this.follow(dt, you, hand, rig);
            }
            swinging = Math.max(0, swinging - dt);
            sweep.visible = swinging > 0 && run.kit === 'joystick';
            if (sweep.visible) {
                sweep.position.set(you.x, 0.75, you.z);
                sweep.material.opacity = 0.5 * swinging / SWING;
            }
            drawRooms(dt, you, inVR, eye);
            drawKit(dt, inVR && hand ? hand.position : local.set(you.x, 0.85, you.z), calm);
            drawCreatures(calm);
        },
        follow(dt, you, hand, rig) {
            if (club.parent !== all) {
                all.add(club);
                club.scale.setScalar(1);
            }
            club.position.copy(hand.position);
            club.quaternion.copy(hand.quaternion).multiply(tilt);
            head.set(0, run.kit === 'yoyo' ? 0.12 : CLUB, 0).applyQuaternion(club.quaternion).add(club.position);
            // How fast you swing it, whatever you ride on does.
            local.copy(head);
            rig.worldToLocal(local);
            const speed = hadHead && dt ? local.distanceTo(was) / dt : 0;
            const from = rig.localToWorld(was.clone());
            was.copy(local);
            hadHead = true;
            slow = speed > FAST ? slow : Math.max(0, slow - dt);
            if (speed > FAST && !slow) {
                sounds.swish();
                slow = 0.12;
            }
            if (speed < FAST) return;
            // The yo-yo flies the way your hand points, or at a creature that is about there.
            if (run.kit === 'yoyo') {
                if (run.yo) return;
                const way = local.set(0, 0, -1).applyQuaternion(hand.quaternion), facing = Math.atan2(way.x, way.z), to = run.nearest(you, KITS.yoyo.far, facing);
                if (run.swing({ x: you.x, z: you.z, hand: hand.position }, to ? Math.atan2(to.x - hand.position.x, to.z - hand.position.z) : facing, to)) hand.buzz(0.4, 40);
                return;
            }
            // Everywhere it has been since the last frame, so a quick swing never jumps over something.
            const events = [];
            for (let i = 1; i <= 5 && !events.length; i++) events.push(...run.strikeAt(from.lerp(head, 1 / (6 - i)), KITS[run.kit].head, you));
            if (events.length) hand.buzz(0.8, 60);
            tell(events, you);
        }
    };
    return cellar;
}
