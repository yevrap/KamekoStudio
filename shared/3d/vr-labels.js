// What the buttons in your hand do, on a small card beside a controller while you look at it.
// The words change with what you can do right now. Bare hands have real buttons instead (panel.js).
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { board, rounded, PIXELS, FONT } from '../vr/menu.js';
import { readSticks } from './moving.js';

const LOOKING = 0.42;         // radians from the middle of your view that still count as looking at it
const LINE = 0.034, EDGE = 0.012, WIDTH = 0.29, KEY = 0.062, LINES = 5;

// side: 'left' or 'right'. alone: the only controller. moving: the choices in moving.js.
// uses: A works what you stand at. jumps, flies: you could now. flying: you are in the air.
// fights: 'armed' in the cellar, where the hand that doesn't walk you swings the giant joystick.
// Returns [[button, words]], from top to bottom.
export function labelsFor({ side, alone, moving, uses, jumps, flies, flying, fights = false }) {
    const [a, b] = side === 'left' ? ['X', 'Y'] : ['A', 'B'];
    const { ahead } = readSticks([{ hand: side, x: 0, y: -1 }, ...alone ? [] : [{ hand: side === 'left' ? 'right' : 'left', x: 0, y: 0 }]], moving);
    const blinks = moving.move === 'hop';
    const up = uses ? 'Use this' : flying || flies && blinks ? (blinks ? 'Go up' : 'Hold to go up')
        : flies ? (jumps ? 'Jump, hold to fly' : 'Hold to fly') : jumps ? 'Jump' : '';
    return [
        ['Stick', ahead ? (alone ? 'Walk and turn' : 'Walk, press to run') : 'Turn'],
        ['Trigger', flying ? 'Land there' : moving.move === 'point' ? 'Walk there' : 'Hop there'],
        ...up ? [[a, up]] : [],
        [b, 'Menu'],
        ...fights === 'armed' && (side !== moving.stick || alone) ? [['Swing', 'Hit']] : []
    ];
}

export function createLabels(rig) {
    const cards = [0, 1].map(() => {
        const mesh = board(THREE, WIDTH, LINE * LINES + EDGE * 2);
        mesh.material.depthTest = false;
        mesh.renderOrder = 13;
        mesh.visible = false;
        rig.add(mesh);
        return { mesh, words: '', lines: [] };
    });

    function draw(card) {
        const { g, texture } = card.mesh.userData, { width, height } = g.canvas, line = LINE * PIXELS, edge = EDGE * PIXELS, key = KEY * PIXELS;
        const tall = card.lines.length * line + edge * 2;
        g.clearRect(0, 0, width, height);
        rounded(g, 0, height - tall, width, tall, 18, '#180f38e6');
        g.textBaseline = 'middle';
        card.lines.forEach(([button, words], i) => {
            const y = height - tall + edge + (i + 0.5) * line, letter = button.length === 1;
            rounded(g, edge, y - 14, key, 28, 14, letter ? '#ffd98a' : '#4a3390');
            g.fillStyle = letter ? '#24304f' : '#f1edff';
            g.textAlign = 'center';
            g.font = `600 ${letter ? 22 : 16}px ${FONT}`;
            g.fillText(button, edge + key / 2, y + 1);
            g.fillStyle = '#f1edff';
            g.textAlign = 'left';
            g.font = `600 21px ${FONT}`;
            g.fillText(words, edge * 2 + key, y + 1);
        });
        texture.needsUpdate = true;
    }

    const way = new THREE.Vector3(), forward = new THREE.Vector3();
    return {
        // held: for each hand { at, lines }, its place in the rig, or null for none. eyes and
        // look: where your head is in the rig, and where it faces.
        update(held, eyes, look) {
            forward.set(0, 0, -1).applyQuaternion(look);
            cards.forEach((card, i) => {
                const hand = held[i];
                card.mesh.visible = Boolean(hand) && way.copy(hand.at).sub(eyes).angleTo(forward) < LOOKING;
                if (!card.mesh.visible) return;
                const words = JSON.stringify(hand.lines);
                if (words !== card.words) {
                    Object.assign(card, { words, lines: hand.lines });
                    draw(card);
                }
                card.mesh.position.copy(hand.at);
                card.mesh.position.y += 0.13;
                // Facing you.
                way.copy(eyes).sub(card.mesh.position);
                card.mesh.rotation.set(-Math.atan2(way.y, Math.hypot(way.x, way.z)), Math.atan2(way.x, way.z), 0, 'YXZ');
            });
        },
        // For tests: what the cards you can see say.
        shown: () => cards.filter(c => c.mesh.visible).map(c => c.lines)
    };
}
