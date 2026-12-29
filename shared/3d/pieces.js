// What can stand on the town's decoration spots, and the stall that has it. All but the free
// ones come from the prizes (shared/prizes.js). AI-made stand-ins: the list is in
// docs/games/music-town/README.md.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { COLOR, paint, shapes, picture, mix, dice } from './paint.js';
import { STANDS, PRIZE_STALL } from './town.js';
import { seasonAt, themeOf, coinSvg } from '../season.js';
import { PRIZES } from '../prizes.js';

const bright = new THREE.MeshBasicMaterial({ vertexColors: true });     // lamps and flames: as bright at night

// Each one stands on the ground at 0, about as tall as you, with its front to the south.
// s takes the colors of the hour, lit is always bright, c is the color you chose.
const DRAW = {
    duck(s, lit, c) {
        s.ball(c, 0.62, 0, 0.52, 0, 1.15, 0.85, 1).ball(c, 0.42, 0.34, 1.32, 0.12).add(c, new THREE.ConeGeometry(0.26, 0.5, 10).rotateZ(0.9).translate(-0.72, 0.75, 0))
            .ball(COLOR.coral, 0.2, 0.72, 1.24, 0.26, 1.1, 0.45, 0.9);
        for (const [x, z] of [[0.52, 0.47], [0.68, -0.12]]) s.ball(COLOR.plum, 0.06, x, 1.45, z);
        for (const z of [-0.55, 0.55]) s.ball(mix(c, COLOR.white, 0.3), 0.36, -0.1, 0.6, z, 1.2, 0.7, 0.35);
    },
    guitar(s, lit, c) {
        const lay = g => g.rotateZ(-0.18).translate(-0.12, 0, 0);
        s.add(c, lay(new THREE.CylinderGeometry(0.62, 0.62, 0.26, 28).rotateX(Math.PI / 2).translate(0, 0.62, 0)))
            .add(c, lay(new THREE.CylinderGeometry(0.46, 0.46, 0.26, 28).rotateX(Math.PI / 2).translate(0, 1.24, 0)))
            .add(COLOR.cream, lay(new THREE.TorusGeometry(0.22, 0.03, 8, 28).translate(0, 1.04, 0.13)))
            .add(COLOR.plum, lay(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 24).rotateX(Math.PI / 2).translate(0, 1.04, 0.13)))
            .add(COLOR.wood, lay(new THREE.BoxGeometry(0.17, 1.25, 0.12).translate(0, 2.05, 0.08)))
            .add(COLOR.plum, lay(new THREE.BoxGeometry(0.28, 0.4, 0.12).translate(0, 2.8, 0.06)))
            .add(COLOR.wood, lay(new THREE.BoxGeometry(0.46, 0.08, 0.06).translate(0, 0.5, 0.15)));
        for (let i = 0; i < 4; i++) s.add(COLOR.white, lay(new THREE.BoxGeometry(0.012, 2.3, 0.012).translate(-0.055 + i * 0.037, 1.62, 0.17)));
        for (const x of [-0.18, 0.18]) for (const y of [2.68, 2.8, 2.92]) s.add(COLOR.gold, lay(new THREE.SphereGeometry(0.04, 8, 6).translate(x, y, 0.06)));
    },
    sign(s, lit, c) {
        for (const x of [-0.72, 0.72]) s.box(COLOR.wood, 0.12, 1.75, 0.12, x, 0.88, 0).ball(COLOR.gold, 0.1, x, 1.82, 0);
        s.box(c, 1.8, 0.8, 0.1, 0, 1.25, 0.02).box(COLOR.cream, 1.64, 0.64, 0.04, 0, 1.25, 0.07);
    },
    snowman(s, lit, c) {
        s.ball(0xffffff, 0.56, 0, 0.48, 0).ball(0xffffff, 0.41, 0, 1.17, 0).ball(0xffffff, 0.3, 0, 1.72, 0)
            .add(COLOR.coral, new THREE.ConeGeometry(0.05, 0.28, 8).rotateX(Math.PI / 2).translate(0, 1.7, 0.4))
            .tube(COLOR.plum, 0.3, 0.3, 0.04, 0, 1.94, 0, 20).tube(COLOR.plum, 0.2, 0.21, 0.3, 0, 2.1, 0, 20)
            .add(c, new THREE.TorusGeometry(0.27, 0.07, 8, 22).rotateX(Math.PI / 2).translate(0, 1.47, 0)).box(c, 0.13, 0.42, 0.06, 0.16, 1.24, 0.37);
        for (const x of [-0.1, 0.1]) s.ball(COLOR.plum, 0.035, x, 1.79, 0.275);
        for (const y of [1.02, 1.2]) s.ball(COLOR.plum, 0.04, -0.04, y, 0.4);
        for (const side of [-1, 1]) s.add(COLOR.bark, new THREE.CylinderGeometry(0.02, 0.03, 0.6, 6).rotateZ(side * -1).translate(side * 0.6, 1.38, 0));
    },
    lanterns(s, lit, c) {
        s.tube(COLOR.plum, 0.05, 0.08, 2.6, 0, 1.3, 0, 10).box(COLOR.plum, 1.3, 0.07, 0.07, 0, 2.5, 0).ball(COLOR.gold, 0.09, 0, 2.64, 0);
        [[-0.55, 2, c], [0.55, 2.1, mix(c, COLOR.gold, 0.6)], [0, 1.55, COLOR.cream]].forEach(([x, y, color], i) => {
            const z = i === 2 ? 0.28 : 0;
            if (i === 2) s.box(COLOR.plum, 0.05, 0.05, 0.34, 0, 1.98, 0.15);
            s.tube(COLOR.plum, 0.012, 0.012, 0.3, x, y + 0.36, z, 5).tube(COLOR.plum, 0.1, 0.1, 0.05, x, y + 0.24, z, 14).tube(COLOR.plum, 0.1, 0.1, 0.05, x, y - 0.24, z, 14);
            lit.ball(color, 0.25, x, y, z, 1, 0.92, 1);
        });
    },
    pinwheel(s, lit, c) {
        s.tube(COLOR.wood, 0.04, 0.05, 1.9, 0, 0.95, 0, 10).ball(COLOR.gold, 0.1, 0, 1.75, 0.16);
        for (let i = 0; i < 6; i++) {
            const blade = new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [0.62, 0.12], [0.44, 0.5]].map(p => new THREE.Vector2(...p))), { depth: 0.04, bevelEnabled: false });
            s.add([c, COLOR.cream, COLOR.mint][i % 3], blade.rotateY(-0.25).rotateZ(i * Math.PI / 3).translate(0, 1.75, 0.08));
        }
    },
    blossom(s, lit, c) {
        s.tube(COLOR.bark, 0.08, 0.15, 1.1, 0, 0.55, 0, 9).add(COLOR.bark, new THREE.CylinderGeometry(0.04, 0.07, 0.7, 8).rotateZ(-0.8).translate(0.3, 1.15, 0));
        for (const [x, y, z, r] of [[0, 1.75, 0, 0.55], [-0.45, 1.5, 0.1, 0.4], [0.55, 1.5, 0.05, 0.42], [0.1, 2.15, -0.05, 0.38]]) s.ball(c, r, x, y, z);
        const roll = dice(8);
        for (let i = 0; i < 26; i++) {
            const a = roll() * 6.3, up = roll() * 1.1 + 1.3;
            s.ball(i % 3 ? COLOR.white : COLOR.rose, 0.045, Math.sin(a) * 0.62, up, Math.cos(a) * 0.5);
            if (i < 12) s.ball(c, 0.05, Math.sin(a * 2) * 0.7, 0.03, Math.cos(a * 2) * 0.6, 1, 0.3, 1);
        }
    },
    umbrella(s, lit, c) {
        s.tube(COLOR.wood, 0.04, 0.04, 2.3, 0, 1.15, 0, 8).ball(COLOR.gold, 0.07, 0, 2.36, 0);
        for (let i = 0; i < 8; i++) s.add(i % 2 ? COLOR.cream : c, new THREE.ConeGeometry(0.98, 0.5, 4, 1, true, i * Math.PI / 4, Math.PI / 4).translate(0, 2.05, 0));
        s.tube(mix(c, COLOR.plum, 0.3), 0.93, 0.93, 0.02, 0, 1.81, 0, 32);         // what you see from under it
        s.box(COLOR.wood, 1.1, 0.07, 0.36, 0, 0.42, 0.42);
        for (const x of [-0.45, 0.45]) s.box(COLOR.plum, 0.08, 0.4, 0.3, x, 0.2, 0.42);
    },
    beehive(s, lit, c) {
        s.box(COLOR.wood, 1, 0.08, 0.9, 0, 0.42, 0);
        for (const x of [-0.4, 0.4]) for (const z of [-0.33, 0.33]) s.box(COLOR.wood, 0.09, 0.4, 0.09, x, 0.2, z);
        [[0.42, 0.62], [0.47, 0.87], [0.42, 1.12], [0.32, 1.35], [0.18, 1.54]].forEach(([r, y], i) => s.ball(i % 2 ? mix(c, COLOR.wood, 0.25) : c, r, 0, y, 0, 1, 0.42, 1));
        s.ball(COLOR.plum, 0.13, 0, 0.72, 0.4, 1, 1, 0.35);
        for (const [x, y, z] of [[0.65, 1.3, 0.3], [-0.6, 1.6, 0.25], [0.3, 1.85, 0.35], [-0.45, 0.85, 0.55]]) {
            s.ball(COLOR.gold, 0.07, x, y, z, 1.4, 1, 1).ball(COLOR.plum, 0.066, x + 0.03, y, z, 0.35, 1.1, 1.1).ball(COLOR.white, 0.05, x, y + 0.08, z, 0.7, 0.3, 1.4);
        }
    },
    sunflowers(s, lit, c) {
        [[0, 2.05, 0, 0.3], [-0.48, 1.5, 0.15, 0.25], [0.46, 1.65, 0.1, 0.26]].forEach(([x, y, z, r]) => {
            s.tube(COLOR.leafDark, 0.03, 0.04, y, x, y / 2, z, 7);
            for (const side of [-1, 1]) s.ball(COLOR.leaf, 0.2, x + side * 0.18, y * (0.45 + side * 0.08), z, 1, 0.25, 0.5);
            for (let i = 0; i < 12; i++) {
                const a = i / 12 * Math.PI * 2;
                s.add(c, new THREE.SphereGeometry(0.13, 8, 6).scale(0.5, 1, 0.3).rotateZ(-a).translate(x + Math.sin(a) * r, y + Math.cos(a) * r, z + 0.05));
            }
            s.ball(COLOR.wood, r * 0.68, x, y, z + 0.05, 1, 1, 0.4);
        });
    },
    sandcastle(s, lit, c) {
        const sand = 0xf0d9a0, dark = 0xd9b878;
        s.ball(sand, 0.85, 0, 0.02, 0, 1, 0.2, 0.9).box(sand, 1, 0.55, 0.8, 0, 0.42, 0).tube(sand, 0.24, 0.28, 0.95, 0, 1.05, 0, 14);
        for (const x of [-0.5, 0.5]) for (const z of [-0.38, 0.38]) s.tube(sand, 0.2, 0.24, 0.8, x, 0.52, z, 12).add(dark, new THREE.ConeGeometry(0.24, 0.3, 12).translate(x, 1.06, z));
        for (let i = 0; i < 6; i++) s.box(sand, 0.1, 0.12, 0.1, Math.sin(i * 1.05) * 0.2, 1.57, Math.cos(i * 1.05) * 0.2);
        s.ball(COLOR.plum, 0.17, 0, 0.3, 0.38, 0.8, 1.3, 0.3).tube(COLOR.wood, 0.015, 0.015, 0.6, 0, 1.85, 0, 6).box(c, 0.32, 0.2, 0.02, 0.17, 2.03, 0);
        s.ball(COLOR.rose, 0.09, 0.3, 0.55, 0.42, 1, 1, 0.4).ball(COLOR.white, 0.09, -0.3, 0.55, 0.42, 1, 1, 0.4);
    },
    telescope(s, lit, c) {
        for (const a of [0.5, 2.6, 4.7]) s.add(COLOR.wood, new THREE.CylinderGeometry(0.03, 0.04, 1.35, 7).rotateX(0.38).rotateY(a).translate(Math.sin(a) * -0.24, 0.62, Math.cos(a) * -0.24));
        const lay = g => g.rotateZ(-0.95).translate(0, 1.38, 0);
        s.ball(COLOR.gold, 0.13, 0, 1.26, 0).add(c, lay(new THREE.CylinderGeometry(0.2, 0.17, 0.9, 18).translate(0, 0.2, 0))).add(COLOR.gold, lay(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 18).translate(0, 0.64, 0)))
            .add(COLOR.plum, lay(new THREE.CylinderGeometry(0.1, 0.1, 0.4, 14).translate(0, -0.42, 0))).add(COLOR.gold, lay(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 14).translate(0, -0.24, 0)));
        lit.add(0xbdf5ff, lay(new THREE.CylinderGeometry(0.175, 0.175, 0.02, 18).translate(0, 0.685, 0)));
    },
    scarecrow(s, lit, c) {
        s.tube(COLOR.wood, 0.045, 0.055, 1.3, 0, 0.65, 0, 8).box(COLOR.wood, 1.5, 0.08, 0.08, 0, 1.3, 0);
        s.tube(c, 0.22, 0.32, 0.62, 0, 1.1, 0, 14).box(c, 1.05, 0.2, 0.2, 0, 1.3, 0).ball(COLOR.cream, 0.25, 0, 1.68, 0);
        for (const x of [-0.6, 0.6]) for (const t of [-0.4, 0, 0.4]) s.add(COLOR.gold, new THREE.ConeGeometry(0.035, 0.26, 5).rotateZ(-Math.sign(x) * (Math.PI / 2 + t)).translate(x * 1.08, 1.3 + t * -0.12, 0));
        s.tube(COLOR.gold, 0.46, 0.48, 0.04, 0, 1.82, 0, 22).add(COLOR.gold, new THREE.ConeGeometry(0.26, 0.4, 16).translate(0, 2.02, 0)).tube(COLOR.berry, 0.25, 0.265, 0.06, 0, 1.87, 0, 16);
        for (const x of [-0.09, 0.09]) s.ball(COLOR.plum, 0.035, x, 1.7, 0.235);
        s.ball(COLOR.coral, 0.04, 0, 1.63, 0.25).box(COLOR.gold, 0.14, 0.14, 0.02, 0.1, 1, 0.29).ball(COLOR.leaf, 0.3, 0.45, 0.12, 0.3, 1, 0.5, 1).ball(COLOR.coral, 0.2, -0.45, 0.16, 0.35, 1.1, 0.85, 1.1);
    },
    leafpile(s, lit, c) {
        const roll = dice(12), colors = [c, COLOR.berry, COLOR.gold, COLOR.coral];
        s.ball(mix(c, COLOR.wood, 0.4), 0.8, 0, 0.1, 0, 1, 0.75, 0.95);
        for (let i = 0; i < 150; i++) {
            const a = roll() * 6.3, out = Math.sqrt(roll()), x = Math.sin(a) * out * 0.88, z = Math.cos(a) * out * 0.84;
            s.add(colors[i % 4], new THREE.SphereGeometry(0.12, 6, 4).scale(1, 0.16, 0.6).rotateX(roll() - 0.5).rotateZ(roll() * 1.4 - 0.7).rotateY(roll() * 6).translate(x, 0.1 + Math.sqrt(Math.max(0, 1 - out * out)) * 0.64, z));
        }
        s.add(COLOR.wood, new THREE.CylinderGeometry(0.025, 0.025, 1.7, 7).rotateZ(-0.3).translate(0.5, 0.95, 0.1));
        for (let i = 0; i < 6; i++) s.add(COLOR.teal, new THREE.BoxGeometry(0.03, 0.34, 0.03).rotateZ((i - 2.5) * 0.17 - 0.3).translate(0.78 + (i - 2.5) * 0.075, 1.88 - (i - 2.5) * 0.025, 0.1));
    },
    campfire(s, lit, c) {
        for (let i = 0; i < 9; i++) s.ball(COLOR.stone, 0.15, Math.sin(i * 0.7) * 0.56, 0.08, Math.cos(i * 0.7) * 0.56, 1, 0.75, 1);
        for (let i = 0; i < 5; i++) s.add(i % 2 ? COLOR.wood : COLOR.bark, new THREE.CylinderGeometry(0.06, 0.07, 0.75, 8).rotateX(0.75).rotateY(i * 1.257).translate(Math.sin(i * 1.257) * -0.2, 0.27, Math.cos(i * 1.257) * -0.2));
        for (const [x, z, h, r, color] of [[0, 0, 1.25, 0.32, c], [0.17, 0.08, 0.8, 0.2, COLOR.gold], [-0.17, 0.1, 0.9, 0.21, mix(c, COLOR.gold, 0.5)], [0, 0.17, 0.6, 0.18, 0xfff0c0]]) {
            lit.ball(color, r, x, 0.42, z, 1, 0.9, 1).add(color, new THREE.ConeGeometry(r * 0.94, h - 0.35, 12).translate(x, 0.5 + (h - 0.35) / 2, z));
        }
        s.add(COLOR.bark, new THREE.CylinderGeometry(0.14, 0.14, 0.7, 12).rotateZ(Math.PI / 2).translate(0, 0.13, -0.78));
    },
    moonlamp(s, lit, c) {
        s.tube(COLOR.plum, 0.32, 0.38, 0.14, 0, 0.07, 0, 20).tube(COLOR.plum, 0.05, 0.06, 0.9, 0, 0.55, 0, 10);
        const moon = new THREE.Shape();
        moon.absarc(0, 0, 0.62, 0.6, Math.PI * 2 - 0.6, false);
        moon.absarc(0.34, 0, 0.394, -1.09, 1.09, true);
        lit.add(c, new THREE.ExtrudeGeometry(moon, { depth: 0.2, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 24 }).rotateZ(0.35).translate(0, 1.55, -0.1));
        for (const [x, y] of [[0.42, 1.95], [0.5, 1.45], [0.25, 1.68]]) lit.add(COLOR.white, new THREE.OctahedronGeometry(0.08).scale(1, 1.4, 0.6).translate(x, y, 0.05));
    }
};
// These cost nothing, so there is always something to put up: FREE_PIECES in style.js.
Object.assign(DRAW, {
    pots(s, lit, c) {
        for (const [x, z, size, flower] of [[-0.42, 0.1, 1, c], [0.38, 0.2, 0.8, COLOR.gold], [0.05, -0.35, 1.25, mix(c, COLOR.white, 0.4)]]) {
            s.tube(COLOR.coral, 0.3 * size, 0.2 * size, 0.42 * size, x, 0.21 * size, z, 18).tube(COLOR.peach, 0.33 * size, 0.33 * size, 0.09 * size, x, 0.43 * size, z, 18)
                .ball(COLOR.leaf, 0.32 * size, x, 0.62 * size, z, 1, 0.8, 1);
            for (let i = 0; i < 7; i++) {
                const a = i * 0.9, out = i ? 0.24 * size : 0, y = (i ? 0.76 : 0.9) * size;
                s.ball(flower, 0.1 * size, x + Math.sin(a) * out, y, z + Math.cos(a) * out).ball(COLOR.cream, 0.045 * size, x + Math.sin(a) * out * 1.2, y + 0.075 * size, z + Math.cos(a) * out * 1.2);
            }
        }
    },
    bench(s, lit, c) {
        for (const z of [-0.14, 0.04, 0.22]) s.box(c, 1.5, 0.07, 0.15, 0, 0.48, z);
        for (const y of [0.78, 0.98]) s.box(c, 1.5, 0.15, 0.06, 0, y, -0.29);
        for (const x of [-0.62, 0.62]) s.box(COLOR.plum, 0.09, 0.46, 0.5, x, 0.23, 0.02).box(COLOR.plum, 0.08, 0.66, 0.07, x, 0.75, -0.34).box(COLOR.plum, 0.08, 0.06, 0.5, x, 0.72, 0);
        s.ball(COLOR.gold, 0.2, 0.42, 0.62, -0.1, 1, 0.9, 0.6);
    },
    toadstools(s, lit, c) {
        for (const [x, z, size] of [[0, -0.2, 1], [-0.55, 0.25, 0.55], [0.55, 0.2, 0.68]]) {
            s.tube(COLOR.cream, 0.13 * size, 0.22 * size, 1 * size, x, 0.5 * size, z, 14).ball(c, 0.55 * size, x, 1 * size, z, 1, 0.62, 1);
            for (let i = 0; i < 6; i++) s.ball(COLOR.white, 0.09 * size, x + Math.sin(i * 1.05) * 0.38 * size, 1.22 * size, z + Math.cos(i * 1.05) * 0.38 * size, 1, 0.5, 1);
            s.ball(COLOR.white, 0.11 * size, x, 1.33 * size, z, 1, 0.4, 1);
        }
    }
});
export const PIECES = Object.keys(DRAW);

const nameOnSign = () => {
    let name = '';
    try { name = localStorage.getItem('player_name') || ''; } catch { /* blocked */ }
    return name || 'Player';
};

// One piece, on its own. lamp: the paint it shares, or a new one.
export function makePiece(kind, color, lamp = paint(), shadows = true) {
    const piece = new THREE.Group(), s = shapes(), lit = shapes();
    DRAW[kind](s, lit, color);
    piece.add(s.mesh(lamp, shadows), lit.mesh(bright, false));
    if (kind === 'sign') {
        const text = nameOnSign();
        const words = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.6), new THREE.MeshBasicMaterial({ transparent: true, map: picture(640, 240, (g, w, h) => {
            g.fillStyle = '#3a1030';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.font = '700 130px Inter, system-ui, sans-serif';
            g.font = `700 ${Math.min(130, 130 * (w - 40) / g.measureText(text).width)}px Inter, system-ui, sans-serif`;
            g.fillText(text, w / 2, h / 2 + 6);
        }) }));
        words.position.set(0, 1.25, 0.095);
        piece.add(words);
    }
    return piece;
}

export function dropPiece(piece) {
    piece.removeFromParent();
    piece.traverse(o => {
        if (!o.geometry) return;
        o.geometry.dispose();
        if (o.material.map) {
            o.material.map.dispose();
            o.material.dispose();
        }
    });
}

// A low stone on every spot, with what you put on it.
export function makeStands(scene) {
    const stone = shapes(), lamp = paint();
    for (const { x, z, r } of STANDS) {
        stone.tube(COLOR.stone, r - 0.04, r, 0.22, x, 0.11, z, 30).tube(COLOR.white, r - 0.1, r - 0.1, 0.04, x, 0.225, z, 30);
    }
    scene.add(stone.mesh(lamp));
    const now = {};
    // True when something else stands there, so the shadow has to be drawn again.
    return { pieceAt: key => now[key] && now[key].piece, setStyle(style) {
        let changed = false;
        for (const { key, x, z, turn } of STANDS) {
            const kind = style[key], color = style[key + 'Color'], wanted = kind + color + (kind === 'sign' ? nameOnSign() : '');
            if (now[key] && now[key].wanted === wanted) continue;
            if (!now[key] && kind === 'none') continue;
            if (now[key] && now[key].piece) dropPiece(now[key].piece);
            const piece = kind === 'none' ? null : makePiece(kind, color, lamp);
            if (piece) {
                piece.position.set(x, 0.24, z);
                piece.rotation.y = turn;
                scene.add(piece);
            }
            now[key] = { wanted, piece };
            changed = true;
        }
        return changed;
    } };
}

// The stall: this season's coin over a striped roof, and what the season brought on the counter.
export function makeStall(now = new Date()) {
    const season = seasonAt(now), theme = themeOf(season);
    const mine = PRIZES.filter(p => p.season === season % 13), colors = mine.map(p => p.color);
    const [main, second] = [colors[1] || COLOR.rose, COLOR.cream];
    const s = shapes(), stall = new THREE.Group();
    s.box(COLOR.wood, 2, 0.85, 0.8, 0, 0.43, 0.25).box(COLOR.plum, 2.12, 0.08, 0.95, 0, 0.88, 0.25).box(COLOR.plum, 2.1, 0.08, 0.9, 0, 0.04, 0.25)
        .box(COLOR.lilac, 2, 1.5, 0.06, 0, 1.6, -0.75);
    for (let i = 0; i < 5; i++) s.box(i % 2 ? second : main, 0.4, 0.7, 0.04, -0.8 + i * 0.4, 0.46, 0.67);
    for (const x of [-1, 1]) for (const z of [-0.75, 0.6]) s.box(COLOR.wood, 0.09, 2.45, 0.09, x, 1.22, z);
    for (let i = 0; i < 8; i++) s.box(i % 2 ? second : main, 0.3, 0.07, 1.75, -1.05 + i * 0.3, 2.48, 0.02, 0.2).ball(i % 2 ? second : main, 0.15, -1.05 + i * 0.3, 2.3, 0.86, 1, 0.8, 0.35);
    for (const [x, color] of [[-0.75, COLOR.mint], [0.75, COLOR.gold]]) s.box(color, 0.34, 0.26, 0.34, x, 1.05, 0.2).box(COLOR.white, 0.07, 0.27, 0.35, x, 1.05, 0.2).ball(COLOR.white, 0.07, x, 1.2, 0.2, 1.6, 0.8, 1);
    stall.add(s.mesh());
    const show = mine.find(p => p.field === 'stand');
    if (show) {
        const small = makePiece(show.value, show.color);
        small.scale.setScalar(0.42);
        small.position.set(0, 0.92, 0.2);
        stall.add(small);
    }
    // The coin of the season.
    const map = new THREE.CanvasTexture(document.createElement('canvas'));
    map.image.width = map.image.height = 256;
    map.colorSpace = THREE.SRGBColorSpace;
    const img = new Image();
    img.onload = () => {
        map.image.getContext('2d').drawImage(img, 0, 0, 256, 256);
        map.needsUpdate = true;
    };
    img.src = 'data:image/svg+xml,' + encodeURIComponent(coinSvg(theme.art, 'gold').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" '));
    const coin = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
    coin.position.set(0, 1.85, -0.7);
    stall.add(coin);
    stall.position.set(PRIZE_STALL.x, 0, PRIZE_STALL.z);
    return stall;
}
