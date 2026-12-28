// The Durak table in VR. You sit at it: your cards stand in front of you, and you pick one
// up and put it down, close by with your hand or from afar by pointing. A quick press on a
// card plays it too. The game itself is durak-game.js.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { buildCardFaceSvg, buildCardBackSvg } from '../../games/durak/cards.js';
import { SUIT_IDS, RANK_MIN, RANK_MAX } from '../../games/durak/constants.js';
import { t } from '../../games/durak/i18n.js';
import { isMuted, setMuted } from '../../games/durak/sfx.js';
import { createDurak, defenseTargets, state, ME } from './durak-game.js';
import { board, rounded, FONT, pushedThrough } from '../vr/menu.js';

const TOP = 0.772;                       // the table's surface, in meters
const RADIUS = 0.65;
const W = 0.075, H = 0.105;              // a little larger than real cards, to read them easily
const SEAT = 0.8;                        // from the middle of the table to your eyes
const RACK = { y: TOP + 0.06, z: 0.45, tilt: -0.62, width: 0.86 };
const FIELD = { x: 0.4, z0: -0.36, z1: 0.2 };
// Cards lying on the table are further from your eyes, so they are larger: up to three
// attacks fill one row, and more need two rows of smaller ones.
const FEW = { size: 1.9, across: 0.235, rows: [-0.1], over: 0.06 };
const MANY = { size: 1.5, across: 0.2, rows: [0.0, -0.22], over: 0.045 };
const TRUMP_SIZE = 1.45;
const DECK = { x: 0.47, z: -0.12 };
const PILE = { x: -0.47, z: -0.12 };      // cards out of the game
const NEAR = 0.075;                      // how close a hand must be to a card to take it
const TAP_TIME = 0.5, TAP_MOVE = 0.06;

const turned = (x, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const PLAYED = turned(-Math.PI / 2 + 0.55);         // propped up a little towards you, to read it
const FACE_UP_ACROSS = turned(-Math.PI / 2, Math.PI / 2);
const FACE_DOWN = turned(Math.PI / 2);
const IN_RACK = turned(RACK.tilt);
const TO_OTHER = turned(-0.2, Math.PI);

// ─── Cards ─────────────────────────────────────────────────────────────────

const COLUMNS = 8, ROWS = 5, CELL_W = 240, CELL_H = 336;
const BACK = COLUMNS * ROWS - 1;
const cellOf = card => (card.suit - 1) * (RANK_MAX - RANK_MIN + 1) + card.value - RANK_MIN;

// All 36 faces and the back on one picture, from the arcade game's drawings.
function drawCards(texture) {
    const g = texture.image.getContext('2d');
    const draw = (cell, svg, paper, ink) => {
        const x = cell % COLUMNS * CELL_W, y = Math.floor(cell / COLUMNS) * CELL_H;
        rounded(g, x + 2, y + 2, CELL_W - 4, CELL_H - 4, 18, paper);
        const picture = new Image();
        picture.onload = () => {
            g.drawImage(picture, x + 6, y + 6, CELL_W - 12, CELL_H - 12);
            texture.needsUpdate = true;
        };
        const sized = svg.trim().replace('width="100%" height="100%"', `width="${CELL_W}" height="${CELL_H}" color="${ink}"`);
        picture.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sized);
    };
    for (const suit of SUIT_IDS) {
        for (let value = RANK_MIN; value <= RANK_MAX; value++) {
            draw(cellOf({ suit, value }), buildCardFaceSvg(suit, value), '#fff6e6', suit > 2 ? '#d42a4c' : '#2b1a59');
        }
    }
    draw(BACK, buildCardBackSvg(), '#4a3390', '#ffffff');
    texture.needsUpdate = true;
}

function cardGeometry(cell) {
    const side = (which, back) => {
        const u = which % COLUMNS / COLUMNS, v = 1 - (Math.floor(which / COLUMNS) + 1) / ROWS;
        const plane = new THREE.PlaneGeometry(W, H);
        const uv = plane.attributes.uv;
        for (let i = 0; i < 4; i++) uv.setXY(i, u + uv.getX(i) / COLUMNS, v + uv.getY(i) / ROWS);
        if (back) plane.rotateY(Math.PI);
        return plane.translate(0, 0, back ? -0.0004 : 0.0004).toNonIndexed();
    };
    const sides = [side(cell, false), side(BACK, true)];
    const whole = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
        whole.setAttribute(name, new THREE.Float32BufferAttribute(sides.flatMap(s => Array.from(s.attributes[name].array)), size));
    }
    return whole;
}

// ─── The table ─────────────────────────────────────────────────────────────

const SAVED = 'arcadeTown_tableHeight';
const HIGHER = 0.04, MOST = 0.32;       // meters a press moves the table, and how far it goes

// spot: the middle of the table. on.stand and on.menu: you pressed that button. on.height: the
// table's height changed.
export function createDurakTable(scene, spot, on) {
    const near = value => Math.min(MOST, Math.max(-MOST, Number(value) || 0));
    let height = near(localStorage.getItem(SAVED));
    const game = createDurak();
    const group = new THREE.Group();
    group.position.set(spot.x, 0, spot.z);
    group.visible = false;
    scene.add(group);

    const canvas = document.createElement('canvas');
    canvas.width = COLUMNS * CELL_W;
    canvas.height = ROWS * CELL_H;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    const bright = new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5 });
    const dim = new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.5, color: 0x8f86a8 });

    const cards = new Map();   // card id → { mesh, card, to, turn, shown }
    for (const suit of SUIT_IDS) {
        for (let value = RANK_MIN; value <= RANK_MAX; value++) {
            const mesh = new THREE.Mesh(cardGeometry(cellOf({ suit, value })), bright);
            mesh.visible = false;
            group.add(mesh);
            cards.set('' + value + suit, { mesh, card: null, to: new THREE.Vector3(), turn: FACE_DOWN, shown: false, size: 1 });
        }
    }

    const deck = new THREE.Mesh(new THREE.BoxGeometry(W, 1, H), new THREE.MeshLambertMaterial({ color: 0xfff6e6 }));
    group.add(deck);

    const label = (w, h, x, z, size) => {
        const mesh = board(THREE, w, h);
        mesh.position.set(x, TOP + 0.045, z);
        mesh.rotation.set(-1, 0, 0);
        mesh.userData.size = size;
        group.add(mesh);
        return mesh;
    };
    const status = label(0.5, 0.07, -0.09, 0.27, 30);
    const choice = label(0.2, 0.075, 0.28, 0.27, 34);
    const stand = label(0.16, 0.06, -0.45, 0.26, 28);
    stand.position.y += 0.005;
    stand.rotation.set(-1, 0.35, 0, 'YXZ');
    const higher = label(0.17, 0.055, 0.51, 0.09, 28);
    const lower = label(0.17, 0.055, 0.53, 0.2, 28);
    higher.position.y += 0.02;
    for (const side of [higher, lower]) side.rotation.set(-1, -0.35, 0, 'YXZ');
    const menu = label(0.13, 0.055, -0.52, 0.12, 28);
    menu.position.y += 0.02;
    menu.rotation.set(-1, 0.35, 0, 'YXZ');
    const buttons = [choice, stand, menu, higher, lower];

    const frame = [0, 1].map(() => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.01, H + 0.01), new THREE.MeshBasicMaterial({ color: 0x6ff5d0 }));
        mesh.visible = false;
        group.add(mesh);
        return mesh;
    });

    let drawn = false;
    let sureUntil = 0;         // Restart was pressed once, and waits this long for the second press
    let held = null;           // { item, hand, near, reach, time, from, at }
    let learned = false;       // you have played a card: the how-to line goes away
    let note = { text: '', time: 0 };

    // ─── Words ─────────────────────────────────────────────────────────────

    function write(mesh, text, lit, plain) {
        const key = text + lit;
        mesh.visible = Boolean(text);
        if (mesh.userData.key === key) return;
        mesh.userData.key = key;
        const { g, texture: picture, size } = mesh.userData;
        const { width, height } = g.canvas;
        g.clearRect(0, 0, width, height);
        rounded(g, 0, 0, width, height, 14, lit ? '#ffffff' : plain ? '#180f38cc' : '#4a3390');
        g.fillStyle = lit ? '#24304f' : '#f1edff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `600 ${size}px ${FONT}`;
        const words = text.split(' ');
        const lines = [''];
        for (const word of words) {
            if (g.measureText(lines.at(-1) + word).width > width - 24 && lines.at(-1)) lines.push('');
            lines[lines.length - 1] += word + ' ';
        }
        if (lines.length > 1) g.font = `600 ${size * 0.86}px ${FONT}`;
        lines.forEach((line, i) => g.fillText(line.trim(), width / 2, height / 2 + (i - (lines.length - 1) / 2) * size * 1.02));
        picture.needsUpdate = true;
    }

    function writeAll(lit) {
        const text = note.time > 0 ? note.text
            : !learned && game.myTurn() && !game.isOver() ? 'Pinch or grab a card. Let go of it over the table.'
            : game.status();
        write(status, text, false, true);
        write(choice, game.isOver() ? t('gameover.playAgain').replace('▶ ', '') : game.choiceText(), lit.includes(choice));
        write(stand, 'Stand up', lit.includes(stand));
        write(menu, 'Menu', lit.includes(menu));
        write(higher, 'Table up', lit.includes(higher));
        write(lower, 'Table down', lit.includes(lower));
    }

    // ─── Where every card belongs ──────────────────────────────────────────

    const spread = () => state.field.attacks.length > 3 ? MANY : FEW;
    const attackSpot = i => ({ x: (i % 3 - 1) * spread().across - 0.06, z: spread().rows[Math.floor(i / 3)] });

    function put(card, x, y, z, turn, shown = true, size = 1) {
        const item = cards.get(card.id);
        item.card = card;
        item.to.set(x, y, z);
        item.turn = turn;
        item.shown = shown;
        item.size = size;
        item.mesh.material = bright;
    }

    const order = c => (Number(c.suit) === state.trumpSuit ? 1000 : 0) + c.suit * 100 + c.value;

    function arrange() {
        const { deck: left, discard, field, players } = state;
        left.forEach((c, i) => put(c, DECK.x, TOP + 0.003 + left.length * 0.0008, DECK.z, FACE_DOWN, i === left.length - 1));
        // The trump lies face up under the deck, sticking out.
        if (left.length) put(left[0], DECK.x - 0.08, TOP + 0.0015, DECK.z, FACE_UP_ACROSS, true, TRUMP_SIZE);
        deck.visible = left.length > 1;
        deck.scale.y = Math.max(0.0008, left.length * 0.0008);
        deck.position.set(DECK.x, TOP + 0.002 + deck.scale.y / 2, DECK.z);
        discard.forEach((c, i) => put(c, PILE.x, TOP + 0.001 + i * 0.0008, PILE.z, FACE_DOWN, i > discard.length - 3));

        const { size, over: aside } = spread();
        field.attacks.forEach((c, i) => {
            const { x, z } = attackSpot(i);
            put(c, x, TOP + 0.05, z, PLAYED, true, size);
            const over = field.defenses[i];
            if (over) put(over, x + aside, TOP + 0.056, z + aside, PLAYED, true, size);
        });

        const other = players[1].hand;
        const gap = Math.min(0.035, 0.36 / other.length);
        other.forEach((c, i) => put(c, ((other.length - 1) / 2 - i) * gap, TOP + 0.09, -0.47 + i * 0.001, TO_OTHER));

        const mine = [...players[ME].hand].sort((a, b) => order(a) - order(b));
        const step = Math.min(0.08, (RACK.width - W) / Math.max(1, mine.length - 1));
        const choosing = game.myTurn();
        mine.forEach((c, i) => {
            const can = choosing && game.canPlay(c);
            put(c, (i - (mine.length - 1) / 2) * step, RACK.y + (can ? 0.012 : 0), RACK.z + i * 0.0015, IN_RACK);
            if (choosing && !can) cards.get(c.id).mesh.material = dim;
        });
    }

    const mine = () => state.players[ME] ? state.players[ME].hand.map(c => cards.get(c.id)) : [];

    // ─── Hands ─────────────────────────────────────────────────────────────

    const ray = new THREE.Raycaster();
    const surface = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(TOP + 0.04));
    const v = new THREE.Vector3(), hit = new THREE.Vector3();

    function cardNear(hand) {
        const tip = group.worldToLocal(v.copy(hand.tip));
        let best = null, distance = NEAR;
        for (const item of mine()) {
            const d = item.mesh.position.distanceTo(tip);
            if (d < distance) [best, distance] = [item, d];
        }
        return best;
    }

    // Where a held card should be: in the hand, or where the hand points on the table.
    function carry(out) {
        const { hand, near, reach } = held;
        if (near) return group.worldToLocal(out.copy(hand.tip));
        ray.set(hand.origin, hand.direction);
        if (ray.ray.intersectPlane(surface, out) && Math.hypot(out.x - spot.x, out.z - spot.z) < RADIUS) return group.worldToLocal(out);
        return group.worldToLocal(out.copy(hand.direction).multiplyScalar(reach).add(hand.origin));
    }

    const overField = p => Math.abs(p.x) < FIELD.x && p.z > FIELD.z0 && p.z < FIELD.z1 && p.y < TOP + 0.4;

    function attackUnder(p, card) {
        let best = 'table', distance = 0.15;
        for (const i of defenseTargets(card)) {
            const { x, z } = attackSpot(i);
            const d = Math.hypot(p.x - x, p.z - z);
            if (d < distance) [best, distance] = [i, d];
        }
        return best;
    }

    function buzz(hand, strength) {
        const pad = hand.input && hand.input.gamepad;
        const motor = pad && pad.hapticActuators && pad.hapticActuators[0];
        if (motor && motor.pulse) motor.pulse(strength, 25);
    }

    function press(button) {
        if (button === stand) return on.stand();
        if (button === menu) return on.menu();
        if (button === higher || button === lower) {
            height = near(height + (button === higher ? HIGHER : -HIGHER));
            localStorage.setItem(SAVED, height.toFixed(2));
            return on.height();
        }
        if (game.isOver()) game.start();
        else game.choose();
        arrange();
    }

    return {
        // For tests.
        game, cards, group, buttons: { choice, stand, menu, higher, lower },

        height: () => height,

        head: { x: spot.x, z: spot.z + SEAT },

        // For the handheld menu, in the shape of KamekoSettings.describe().
        describe() {
            const asking = performance.now() < sureUntil;
            const deal = () => {
                sureUntil = 0;
                held = null;
                game.start();
                arrange();
            };
            const onOff = [{ value: false, label: 'Off' }, { value: true, label: 'On' }];
            return {
                actions: [
                    asking ? { id: 'restart', label: 'Sure? Press again', hint: 'You lose the game you are in', armed: true, act: deal }
                        : { id: 'restart', label: 'Restart', hint: 'Same rules, new cards', act: game.inPlay() ? () => { sureUntil = performance.now() + 5000; return false; } : deal },
                    { id: 'higher', label: 'Table up', hint: 'Brings the cards closer to your eyes', act: () => { press(higher); return false; } },
                    { id: 'lower', label: 'Table down', hint: 'Leaves more room above the cards', act: () => { press(lower); return false; } }
                ],
                settings: [
                    { label: 'Opponent', value: localStorage.getItem('durak_difficulty') || 'normal', options: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']].map(([value, label]) => ({ value, label })),
                        onChange: value => localStorage.setItem('durak_difficulty', value) },
                    { label: 'Transfers (next deal)', value: localStorage.getItem('durak_perevodnoy') === 'true', options: onOff, onChange: on => localStorage.setItem('durak_perevodnoy', on) },
                    { label: 'Sound effects', value: !isMuted(), options: onOff, onChange: on => setMuted(!on) }
                ]
            };
        },

        sit() {
            if (!drawn) drawCards(texture);
            drawn = true;
            group.visible = true;
            if (!game.inPlay()) {
                game.start();
                for (const item of cards.values()) item.mesh.position.set(DECK.x, TOP + 0.02, DECK.z);
            }
            arrange();
        },

        leave() {
            held = null;
            group.visible = false;
        },

        // What a hand points at: { distance, … }, or null.
        point(hand) {
            if (held && held.hand === hand) return null;
            const near = cardNear(hand);
            if (near) return { id: null, card: near, near: true, distance: 0 };
            ray.set(hand.origin, hand.direction);
            const things = [...mine().map(i => i.mesh), ...buttons.filter(b => b.visible)];
            const first = ray.intersectObjects(things, false)[0];
            if (first) {
                const button = buttons.find(b => b === first.object);
                return { id: null, button, card: button ? null : mine().find(i => i.mesh === first.object), distance: first.distance };
            }
            if (!ray.ray.intersectPlane(surface, hit) || Math.hypot(hit.x - spot.x, hit.z - spot.z) > RADIUS) return null;
            return { id: null, distance: hit.distanceTo(hand.origin) };
        },

        press(hand) {
            const at = hand.on;
            if (!at || held) return;
            if (at.button) press(at.button);
            if (!at.card) return;
            held = { item: at.card, hand, near: Boolean(at.near), reach: at.distance, time: 0, from: new THREE.Vector3(), at: new THREE.Vector3() };
            carry(held.from);
            buzz(hand, 0.3);
        },

        release(hand) {
            if (!held || held.hand !== hand) return;
            const { item, from, time } = held;
            const at = carry(new THREE.Vector3());
            held = null;
            const tapped = time < TAP_TIME && at.distanceTo(from) < TAP_MOVE;
            if (tapped || overField(at)) {
                if (game.play(item.card, tapped ? 'tap' : attackUnder(at, item.card))) {
                    learned = true;
                    buzz(hand, 0.6);
                } else {
                    note = { text: game.myTurn() ? 'That card can’t be played now.' : 'It isn’t your turn yet.', time: 2 };
                }
            }
            arrange();
        },

        drop(hand) { if (held && held.hand === hand) held = null; },

        // A fingertip pushed through a button.
        poke(tip, finger) {
            const pushed = buttons.find(b => pushedThrough(THREE, b, tip, finger));
            if (pushed) press(pushed);
        },

        update(dt, hands) {
            if (game.update(dt, Boolean(held))) arrange();
            note.time -= dt;
            const lit = hands.map(h => h.on && h.on.button).filter(Boolean);
            writeAll(lit);

            const ease = 1 - Math.exp(-dt * 9), quick = 1 - Math.exp(-dt * 30);
            for (const item of cards.values()) {
                const { mesh } = item;
                if (held && held.item === item) {
                    held.time += dt;
                    carry(held.at);
                    mesh.position.lerp(held.at, quick);
                    const down = overField(held.at);
                    mesh.quaternion.slerp(down ? PLAYED : IN_RACK, quick);
                    mesh.scale.setScalar(THREE.MathUtils.lerp(mesh.scale.x, down ? spread().size : 1, quick));
                    mesh.visible = true;
                    continue;
                }
                const far = mesh.position.distanceTo(item.to);
                mesh.visible = item.shown || far > 0.01;
                mesh.position.lerp(item.to, ease);
                mesh.quaternion.slerp(item.turn, ease);
                mesh.scale.setScalar(THREE.MathUtils.lerp(mesh.scale.x, item.size, ease));
            }

            hands.forEach((hand, i) => {
                const card = hand.on && hand.on.card;
                frame[i].visible = Boolean(card) && !held;
                if (!card) return;
                frame[i].position.copy(v.set(0, 0, -0.0006).applyQuaternion(card.mesh.quaternion).add(card.mesh.position));
                frame[i].quaternion.copy(card.mesh.quaternion);
            });
        }
    };
}
