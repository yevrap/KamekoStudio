// The three calm puzzles in VR, each on a board within reach, in the quiet dark that the big
// screen hangs in. You pick things up with your hand or a controller, close by or by pointing.
// It runs the same game as the flat page (gameplay.js) from the same save; how it looks here
// is the game's own vr.js:
//   id, unit, scale (meters per board unit), area (what the board covers, in its units)
//   front (meters it stands out towards you, if it does)
//   createGame(fx), build(group, palette), which gives show(game, fx, over)
// vr.js treats it like the card table: see durak-table.js.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { buildDark, DEEP } from './game-screen.js';
import { board, rounded, writeOn, pushedThrough, FONT } from '../vr/menu.js';
import { createEffects } from '../puzzle/effects.js';
import { paletteFor, colorOf } from '../puzzle/palette.js';
import { keep } from '../puzzle/saving.js';
import { listWeeks, inAll } from '../puzzle/weeks.js';
import { drawWeek, weekWidth, lit, star } from '../puzzle/sky.js';
import { many } from './solids.js';

export const PUZZLES = {
    'line-up': () => import('../../games/line-up/vr.js'),
    'drop-merge': () => import('../../games/drop-merge/vr.js'),
    'block-fall': () => import('../../games/block-fall/vr.js')
};

const EYES = DEEP + 1.6;
const MIDDLE = { y: -0.24, z: -0.62 }, TILT = -0.3;   // the board from your eyes, leaning away like a desk
const REACH = { front: 0.14, behind: -0.08 };         // meters from the board where a hand takes hold itself
const SURE = 5000;

// where: { x, z } you stand at in the town. back(): the way out. menu(): opens the handheld
// menu. left(): you have gone, by whatever way.
export function createPuzzleRoom(scene, puzzle, where, { back, menu, left }) {
    const { id, unit, scale, area, front = 0 } = puzzle;
    const palette = paletteFor(true);
    const group = buildDark();
    group.position.set(where.x, EYES, where.z);
    group.visible = false;
    scene.add(group);

    // stand holds the board and its words, in meters, middle of the board at 0. field is the
    // same in the game's units, from its own corner.
    const stand = new THREE.Group(), field = new THREE.Group();
    const wide = (area.x1 - area.x0) * scale, tall = (area.y1 - area.y0) * scale;
    stand.position.set(0, MIDDLE.y, MIDDLE.z);
    stand.rotation.x = TILT;
    field.scale.setScalar(scale);
    field.position.set(-wide / 2 - area.x0 * scale, tall / 2 + area.y0 * scale, 0);
    stand.add(field);
    group.add(stand);

    const fx = createEffects(unit);
    const game = puzzle.createGame(fx);
    game.layout(1220, 1000);                 // a wide window's layout
    const saves = keep(id, game);
    const show = puzzle.build(field, palette);
    const bits = many(new THREE.SphereGeometry(1, 10, 8), 240, { flat: true });
    field.add(bits.mesh);
    fx.dot = ({ x, y, z, size, tone }) => bits.add({ x, y, z, k: size, tone });

    // ─── Words ─────────────────────────────────────────────────────────────

    const label = (w, h, x, y, size) => {
        const mesh = board(THREE, w, h);
        mesh.position.set(x, y, 0.03 + front);
        mesh.userData.size = size;
        stand.add(mesh);
        return mesh;
    };
    // The words to read are above the board, where your eyes are; the ways out are below it.
    const hint = label(0.52, 0.075, 0, tall / 2 + 0.06, 27);
    const status = label(0.24, 0.06, 0, tall / 2 + 0.135, 40);
    const next = label(0.3, 0.085, 0, tall / 2 + 0.01, 42);    // over the middle, which a finished level fills
    next.position.z += 0.08;
    const out = label(0.32, 0.06, -0.1, -tall / 2 - 0.06 - front / 3, 28);
    const more = label(0.13, 0.06, 0.15, -tall / 2 - 0.06 - front / 3, 28);
    const buttons = [next, out, more];

    // This week's levels above the count, and the weeks before them on a board at your left.
    const strip = board(THREE, 0.44, 0.06), wall = board(THREE, 0.42, 0.56);
    strip.position.set(0, tall / 2 + 0.205, 0.03 + front);
    wall.position.set(-wide / 2 - 0.3, 0.02, 0.1);
    wall.rotation.y = 0.45;
    stand.add(strip, wall);
    // A star in the room's own sky for every level you finished, in front of you and above.
    const spark = document.createElement('canvas');
    spark.width = spark.height = 64;
    spark.getContext('2d').fillStyle = '#ffffff';
    star(spark.getContext('2d'), 32, 32, 31);
    const heaven = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: palette.star, size: 0.55, map: new THREE.CanvasTexture(spark), transparent: true, alphaTest: 0.3, fog: false }));
    group.add(heaven);
    function lightStars() {
        const spots = lit(game).flatMap(random => {
            // To either side of the words over the board, never behind them.
            const side = (random() - 0.5) * 2.4, a = side + Math.sign(side) * 0.32, up = 0.05 + random() * 0.85;
            return [Math.sin(a) * Math.cos(up) * 16, Math.sin(up) * 16, -Math.cos(a) * Math.cos(up) * 16];
        });
        heaven.geometry.dispose();
        heaven.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    }

    let drawn = '';
    function drawWeeks() {
        const key = [game.week, game.doneIn(game.week)].join();
        if (key === drawn) return;
        drawn = key;
        lightStars();
        const g = strip.userData.g, box = 50;
        g.clearRect(0, 0, 440, 60);
        g.save();
        g.translate((440 - weekWidth(game, game.week, box)) / 2, 5);
        drawWeek(g, game, palette, game.week, box);
        g.restore();
        strip.userData.texture.needsUpdate = true;

        const w = wall.userData.g;
        w.clearRect(0, 0, 420, 560);
        rounded(w, 0, 0, 420, 560, 18, '#180f38cc');
        const text = (words, x, y, size, color) => {
            Object.assign(w, { font: `600 ${size}px ${FONT}`, textAlign: 'left', textBaseline: 'middle', fillStyle: color });
            w.fillText(words, x, y, 380);
        };
        text('Your weeks', 20, 36, 32, '#f1edff');
        text(inAll(game) || 'Every level lights a star', 20, 74, 21, '#c4badf');
        listWeeks(game).slice(0, 4).forEach(({ week, name }, i) => {
            const y = 124 + i * 110;
            text(name, 20, y, 23, '#f1edff');
            w.save();
            w.translate(16, y + 20);
            drawWeek(w, game, palette, week, 48);
            w.restore();
        });
        wall.userData.texture.needsUpdate = true;
    }

    function write(lit) {
        drawWeeks();
        const line = (mesh, text, plain) => writeOn(mesh, text, { size: mesh.userData.size, lit: lit.includes(mesh), plain });
        line(status, game.status(), true);
        line(next, game.next());
        line(hint, game.next() ? '' : game.hint(), true);
        line(out, '← Back to the town');
        line(more, 'Menu');
    }

    // The words that rise from a chain, each a small board while it lasts.
    const words = new Map();
    function drawWords() {
        for (const [bit, mesh] of words) {
            if (fx.list.includes(bit)) continue;
            words.delete(bit);
            drop(mesh);
        }
        for (const bit of fx.list) {
            if (!bit.text) continue;
            let mesh = words.get(bit);
            if (!mesh) {
                mesh = board(THREE, 0.5, 0.08);
                const { g, texture } = mesh.userData;
                Object.assign(g, { font: `800 56px ${FONT}`, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', lineWidth: 14, strokeStyle: palette.ground, fillStyle: palette.text });
                g.strokeText(bit.text, 250, 42);
                g.fillText(bit.text, 250, 42);
                texture.needsUpdate = true;
                stand.add(mesh);
                words.set(bit, mesh);
            }
            mesh.position.set(field.position.x + bit.x * scale, field.position.y - bit.y * scale, 0.1);
            mesh.material.opacity = Math.min(1, bit.left / bit.life * 1.6);
        }
    }
    function drop(object) {
        object.removeFromParent();
        object.traverse(o => {
            if (o.geometry) o.geometry.dispose();
            if (o.material) {
                if (o.material.map) o.material.map.dispose();
                o.material.dispose();
            }
            if (o.isInstancedMesh) o.dispose();
        });
    }

    // The season's note is on the page, where nobody in a headset sees it.
    const cleared = () => Boolean(window.KamekoSeason && window.KamekoSeason.levels().find(l => l.id === id && l.cleared));
    let was = cleared();
    game.onChange = () => {
        saves.store();
        if (was === cleared()) return;
        was = !was;
        if (was) fx.word('Season level cleared!', (area.x0 + area.x1) / 2, area.y0 + (area.y1 - area.y0) * 0.3);
    };

    // ─── Hands ─────────────────────────────────────────────────────────────

    const ray = new THREE.Raycaster(), v = new THREE.Vector3(), normal = new THREE.Vector3(), corner = new THREE.Vector3();
    const plane = new THREE.Plane();
    let holding = null;          // { hand, near, dx, dy }: how far what you took is from the knuckle, for a bare hand
    let lead = null;             // the hand that points, when both do
    let sureUntil = 0;           // Restart was pressed once, and waits this long for the second press

    const inside = (p, margin = 0.04) => p.x > area.x0 - margin / scale && p.x < area.x1 + margin / scale && p.y > area.y0 - margin / scale && p.y < area.y1 + margin / scale;
    // Where a hand is on the board, in the game's units: right at it, or where it points.
    function touching(hand, at = v.copy(hand.tip)) {
        const p = field.worldToLocal(at);
        return { x: p.x, y: -p.y, z: p.z * scale };
    }
    // A pinch moves the fingertip as it closes and opens, but hardly the knuckle, so once you
    // hold something the knuckle leads.
    const byKnuckle = ({ hand, near }) => near && Boolean(hand.input && hand.input.hand);
    const knuckle = hand => touching(hand, hand.pointer.parent.localToWorld(v.copy(hand.knuckle)));
    function pointing(hand) {
        ray.set(hand.origin, hand.steady && hand.input && hand.input.hand ? hand.steady : hand.direction);
        plane.setFromNormalAndCoplanarPoint(normal.set(0, 0, 1).transformDirection(field.matrixWorld), corner.setFromMatrixPosition(field.matrixWorld));
        if (!ray.ray.intersectPlane(plane, v)) return null;
        const distance = v.distanceTo(hand.origin), p = field.worldToLocal(v);
        return { x: p.x, y: -p.y, distance };
    }
    function spotOf(held) {
        const p = byKnuckle(held) ? knuckle(held.hand) : held.near ? touching(held.hand) : pointing(held.hand);
        return p && { x: p.x + held.dx, y: p.y + held.dy };
    }

    function buzz(hand, strength) {
        const pad = hand.input && hand.input.gamepad, motor = pad && pad.hapticActuators && pad.hapticActuators[0];
        if (motor && motor.pulse) motor.pulse(strength, 20);
    }
    function push(button) {
        if (button === out) return back();
        if (button === more) return menu();
        saves.touched();
        game.goNext();
    }
    function cancel() {
        if (!holding) return;
        holding = null;
        game.cancel();
    }
    function restart() {
        sureUntil = 0;
        cancel();
        saves.touched();
        game.restart();
    }

    return {
        // For tests.
        game, group, field, buttons: { next, out, more }, holding: () => Boolean(holding),

        eyes: EYES,
        plays: id,
        wayOut: 'Back to the town',
        head: where,

        // For the handheld menu, in the shape of KamekoSettings.describe().
        describe() {
            const asking = performance.now() < sureUntil;
            return {
                actions: [asking ? { id: 'restart', label: 'Sure? Press again', hint: game.restartHint, armed: true, act: restart }
                    : { id: 'restart', label: 'Restart', hint: game.restartHint, act() { sureUntil = performance.now() + SURE; return false; } }],
                settings: []
            };
        },

        sit() {
            saves.load();
            write([]);
            group.visible = true;
        },

        leave() {
            cancel();
            saves.store();
            scene.remove(group);
            drop(group);
            left();
        },

        // What a hand is at: { x, y } on the board, a button, or null.
        point(hand) {
            stand.updateWorldMatrix(true, true);
            const near = touching(hand);
            // Once a level is done there is only the button to press.
            if (!game.next() && near.z < REACH.front && near.z > REACH.behind && inside(near)) return { id: null, near: true, distance: 0, x: near.x, y: near.y };
            ray.set(hand.origin, hand.direction);
            const hit = ray.intersectObjects(buttons.filter(b => b.visible), false)[0];
            if (hit) return { id: null, button: hit.object, distance: hit.distance };
            const far = pointing(hand);
            return far && !game.next() && inside(far) ? { id: null, ...far } : null;
        },

        press(hand) {
            const { on } = hand;
            if (!on || holding) return;
            lead = hand;
            if (on.button) return push(on.button);
            holding = { hand, near: Boolean(on.near), dx: 0, dy: 0 };
            if (byKnuckle(holding)) {
                const from = knuckle(hand);
                Object.assign(holding, { dx: on.x - from.x, dy: on.y - from.y });
            }
            saves.touched();
            game.press({ x: on.x, y: on.y });
            buzz(hand, 0.3);
        },

        release(hand) {
            if (!holding || holding.hand !== hand) return;
            const p = spotOf(holding);
            holding = null;
            if (!p) return game.cancel();
            game.lift({ x: p.x, y: p.y });
            buzz(hand, 0.5);
        },

        drop(hand) {
            if (lead === hand) lead = null;
            if (holding && holding.hand === hand) cancel();
        },

        // A fingertip pushed through a button.
        poke(tip, finger) {
            const pushed = buttons.find(b => pushedThrough(THREE, b, tip, finger));
            if (pushed) push(pushed);
        },

        update(dt, hands) {
            for (const hand of hands) {
                // A bare hand shakes, so its line is smoothed.
                if (!hand.input) continue;
                if (hand.steady) hand.steady.lerp(hand.direction, 1 - Math.exp(-dt * 14)).normalize();
                else hand.steady = hand.direction.clone();
            }
            const hand = [lead, ...hands].find(h => h && h.on && h.on.x !== undefined);
            const over = holding ? spotOf(holding) : hand ? hand.on : null;
            if (over) game.move({ x: over.x, y: over.y });
            const step = Math.min(dt, 0.05);
            game.update(step);
            fx.update(step);
            bits.reset();
            for (const b of fx.list) if (!b.text) fx.dot({ x: b.x, y: b.y, z: 0.5 * unit, size: b.size, tone: colorOf(palette, b.tone) });
            show(game, fx, over);
            bits.done();
            drawWords();
            write(hands.map(h => h.on && h.on.button).filter(Boolean));
        }
    };
}
