// The people of the town. They face -z, like the camera of a headset. How each one looks is
// a set of choices from look.js.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { COLOR, paint, shapes } from './paint.js';
import { DEFAULT_LOOK } from './look.js';

export const NEIGHBORS = [
    { hair: 'tuft', hairColor: '#2a9d9a', topColor: '#ffd166', trim: '#fff8ee', legs: '#9c2850', shoes: '#3a1030' },
    { hair: 'bun', hairColor: '#e8a15c', topColor: '#5b3fa8', trim: '#6ff5d0', legs: '#3a1030', top: 'stripes' },
    { hair: 'short', hairColor: '#b8b3d6', topColor: '#2a9d9a', trim: '#ffe3b8', legs: '#4a3a80', shoes: '#3a1030', glasses: 'round' }
];

const SIZE = { small: 0.82, medium: 1, tall: 1.17 };
const HEAD = { round: [1, 0.96, 0.96], long: [0.9, 1.08, 0.94], wide: [1.14, 0.92, 1] };
// Radius at the shoulders and the hem, and how far out the arms and legs are.
const BODY = { classic: [0.15, 0.23, 0.22, 0.1], slim: [0.125, 0.165, 0.185, 0.075], round: [0.2, 0.29, 0.28, 0.12], blocky: [0.23, 0.23, 0.265, 0.11] };

export function makePerson(look) {
    const person = new THREE.Group();
    dress(person, look);
    return person;
}

// Gives a person this look, in place of the one they had.
export function dress(person, choices) {
    const look = { ...DEFAULT_LOOK, ...choices };
    person.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    if (person.userData.paint) person.userData.paint.dispose();
    person.clear();
    const material = person.userData.paint = paint({ side: THREE.DoubleSide });
    const figure = new THREE.Group();
    figure.scale.setScalar(SIZE[look.size]);
    person.add(figure);
    const part = (set, x, y, z) => {
        const mesh = set.mesh(material);
        mesh.position.set(x, y, z);
        figure.add(mesh);
        return mesh;
    };

    const [shoulder, hem, armOut, legOut] = BODY[look.body];
    const torso = shapes();
    drawTop(torso, look, shoulder, hem);
    drawNeck(torso, look, shoulder);
    drawBack(torso, look, hem);
    part(torso, 0, 0, 0);

    const head = shapes().ball(look.skin, 0.27, 0, 0, 0);
    drawHair(head, look);
    drawFace(head, look);
    drawHat(head, look);
    part(head, 0, 1.3, 0).scale.set(...HEAD[look.head]);

    const wide = look.body === 'round' ? 1.2 : look.body === 'slim' ? 0.85 : 1;
    const leg = x => part(shapes()
        .tube(look.legs, 0.085 * wide, 0.08 * wide, 0.5, 0, -0.25, 0)
        .ball(look.shoes, 0.1, 0, -0.52, -0.03, 0.95, 0.65, 1.35), x, 0.6, 0);
    const arm = x => part(shapes()
        .tube(look.top === 'overalls' ? look.trim : look.topColor, 0.06 * wide, 0.07 * wide, 0.34, 0, -0.17, 0)
        .ball(look.skin, 0.07, 0, -0.38, 0), x, 1.03, 0);
    person.userData.limbs = { left: leg(-legOut), right: leg(legOut), leftArm: arm(-armOut), rightArm: arm(armOut) };
    stride(person, 0, 0);
    return person;
}

function drawTop(s, look, shoulder, hem) {
    const { topColor, trim, legs } = look;
    const blocky = look.body === 'blocky';
    // A piece of the body from one height to another, following its outline.
    const at = y => shoulder + (hem - shoulder) * (1.07 - y) / 0.5;
    const piece = (color, y0, y1, grow = 0) => blocky
        ? s.box(color, (0.225 + grow) * 2, y1 - y0, (0.15 + grow) * 2, 0, (y0 + y1) / 2, 0)
        : s.tube(color, at(y1) + grow, at(y0) + grow, y1 - y0, 0, (y0 + y1) / 2, 0, 18);
    const front = blocky ? 0.15 : null;
    const frontAt = y => -(front || at(y));

    if (look.top === 'overalls') {
        piece(trim, 0.56, 1.07);
        piece(legs, 0.55, 0.8, 0.012);
        s.box(legs, 0.2, 0.2, 0.04, 0, 0.88, frontAt(0.88) - 0.005);
        for (const x of [-0.08, 0.08]) {
            s.box(legs, 0.045, 0.16, 0.04, x, 1.02, frontAt(1.02) - 0.01);
            s.ball(COLOR.gold, 0.022, x, 0.95, frontAt(0.95) - 0.03);
        }
        return;
    }
    if (look.top === 'dress') {
        piece(topColor, 0.75, 1.07);
        s.tube(topColor, at(0.78), hem + 0.15, 0.42, 0, 0.56, 0, 20);
        s.tube(trim, hem + 0.145, hem + 0.165, 0.06, 0, 0.37, 0, 20);
        piece(trim, 0.75, 0.8, 0.012);
        return;
    }
    piece(topColor, 0.57, 1.07);
    if (look.top === 'stripes') {
        for (const y of [0.62, 0.74, 0.86, 0.98]) piece(trim, y, y + 0.055, 0.006);
        return;
    }
    piece(trim, 0.56, 0.62, 0.01);
    if (look.top === 'hoodie') {
        s.ball(topColor, 0.2, 0, 1.06, 0.12, 1, 0.55, 0.75);
        s.box(trim, 0.2, 0.1, 0.03, 0, 0.72, frontAt(0.72) - 0.01);
        for (const x of [-0.045, 0.045]) s.tube(trim, 0.011, 0.011, 0.14, x, 0.95, frontAt(0.95) - 0.015, 6);
        return;
    }
    piece(trim, 1.02, 1.08, 0.015);                    // the coat's collar and buttons
    for (const y of [0.72, 0.82, 0.92]) s.ball(trim, 0.02, 0, y, frontAt(y) - 0.005);
}

function drawNeck(s, look, shoulder) {
    const { neck, neckColor } = look;
    const r = Math.max(shoulder, 0.15);
    if (neck === 'scarf') {
        s.add(neckColor, new THREE.TorusGeometry(r + 0.015, 0.055, 8, 20).rotateX(Math.PI / 2).translate(0, 1.07, 0));
        s.box(neckColor, 0.09, 0.26, 0.05, 0.09, 0.93, -r - 0.05);
    } else if (neck === 'bow') {
        for (const side of [-1, 1]) s.add(neckColor, new THREE.ConeGeometry(0.055, 0.1, 4).rotateZ(side * Math.PI / 2).translate(side * 0.05, 1.03, -r - 0.035));
        s.ball(neckColor, 0.025, 0, 1.03, -r - 0.045);
    } else if (neck === 'medal') {
        for (const side of [-1, 1]) s.add(neckColor, new THREE.BoxGeometry(0.03, 0.2, 0.015).rotateZ(side * 0.4).translate(side * 0.04, 0.97, -r - 0.035));
        s.add(COLOR.gold, new THREE.CylinderGeometry(0.05, 0.05, 0.025, 14).rotateX(Math.PI / 2).translate(0, 0.86, -r - 0.06));
    }
}

function drawBack(s, look, hem) {
    const { back, backColor } = look;
    const z = look.body === 'blocky' ? 0.16 : hem - 0.02;
    if (back === 'backpack') {
        s.ball(backColor, 0.17, 0, 0.86, z + 0.08, 1, 1.2, 0.65);
        s.ball(COLOR.cream, 0.09, 0, 0.77, z + 0.17, 1.2, 0.8, 0.4);
        for (const x of [-0.1, 0.1]) s.box(backColor, 0.04, 0.3, 0.03, x, 0.92, -(z + 0.005));
    } else if (back === 'guitar') {
        // Slung across the back, neck up over the shoulder.
        const lay = geometry => geometry.rotateZ(-0.6).translate(0, 0.84, z + 0.07);
        s.add(backColor, lay(new THREE.SphereGeometry(0.17, 16, 10).scale(1, 1, 0.3).translate(0, -0.14, 0)))
            .add(backColor, lay(new THREE.SphereGeometry(0.13, 16, 10).scale(1, 1, 0.38).translate(0, 0.06, 0)))
            .add(COLOR.plum, lay(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 14).rotateX(Math.PI / 2).translate(0, -0.02, 0.05)))
            .add(COLOR.wood, lay(new THREE.BoxGeometry(0.045, 0.46, 0.035).translate(0, 0.33, 0.03)))
            .add(COLOR.plum, lay(new THREE.BoxGeometry(0.075, 0.11, 0.035).translate(0, 0.6, 0.03)))
            .add(COLOR.cream, lay(new THREE.BoxGeometry(0.03, 0.5, 0.008).translate(0, 0.16, 0.06)));
        const strap = new THREE.TorusGeometry(z + 0.06, 0.016, 6, 24).scale(1, 1.15, 1).rotateX(Math.PI / 2).rotateZ(0.75);
        s.add(COLOR.plum, strap.translate(0, 0.86, 0));
    } else if (back === 'cape') {
        const cloth = new THREE.CylinderGeometry(0.17, 0.36, 0.75, 16, 1, true, -Math.PI * 0.42, Math.PI * 0.84);
        s.add(backColor, cloth.translate(0, 0.7, 0.03));
        s.add(COLOR.gold, new THREE.TorusGeometry(0.16, 0.02, 6, 20).rotateX(Math.PI / 2).translate(0, 1.07, 0));
    } else if (back === 'wings') {
        for (const side of [-1, 1]) {
            for (const [length, tilt, y] of [[0.24, 0.75, 1], [0.2, 0.2, 0.88], [0.15, -0.35, 0.78]]) {
                s.add(backColor, new THREE.SphereGeometry(1, 12, 8).scale(length, 0.075, 0.03).translate(length, 0, 0)
                    .rotateZ(tilt).rotateY(-0.45).scale(side, 1, 1).translate(side * 0.04, y, z + 0.03));
            }
        }
    }
}

// From here on, places are measured from the middle of the head.
function drawHair(s, look) {
    const { hair, hairColor: c } = look;
    if (hair === 'none') return;
    if (hair === 'mohawk') {
        for (let i = 0; i < 7; i++) {
            const a = -0.75 + i * 0.36;
            s.ball(c, 0.09, 0, Math.cos(a) * 0.3, Math.sin(a) * 0.29, 0.6, 1.1, 1);
        }
        return;
    }
    // Under a hat only the sides show, so nothing pokes through.
    const covered = ['cap', 'beanie', 'sunhat', 'wizard'].includes(look.hat);
    s.ball(c, 0.295, 0, 0.055, 0.045, 1, covered ? 0.86 : 0.94, 0.96);
    if (!covered) s.ball(c, 0.13, -0.13, 0.17, -0.19, 1.1, 0.6, 0.6).ball(c, 0.13, 0.1, 0.18, -0.2, 1.2, 0.55, 0.6);
    if (hair === 'tuft' && !covered) s.ball(c, 0.09, 0.04, 0.35, 0.06, 0.7, 1, 1);
    if (hair === 'spikes' && !covered) {
        for (const [x, y, z, lean, tip] of [[0, 0.36, 0, 0, 0], [-0.16, 0.31, 0, 0.5, 0], [0.16, 0.31, 0, -0.5, 0], [0, 0.31, 0.17, 0, 0.6],
            [0, 0.32, -0.16, 0, -0.5], [-0.25, 0.19, 0.06, 1, 0], [0.25, 0.19, 0.06, -1, 0], [0, 0.17, 0.27, 0, 1.2]]) {
            s.add(c, new THREE.ConeGeometry(0.09, 0.2, 8).rotateZ(lean).rotateX(tip).translate(x, y, z));
        }
    }
    if (hair === 'curls') {
        for (let ring = 0; ring < 3; ring++) {
            if (covered && ring > 0) break;
            const count = [11, 9, 5][ring], y = [0.03, 0.2, 0.32][ring], r = [0.27, 0.23, 0.12][ring];
            for (let i = 0; i < count; i++) {
                const a = i / count * Math.PI * 2;
                const z = Math.cos(a) * r + 0.03;
                if (ring === 0 && z < -0.08) continue;    // leaves the face free
                s.ball(c, 0.1, Math.sin(a) * r, y, z);
            }
        }
    }
    if (hair === 'bob' || hair === 'long') {
        const far = hair === 'long' ? 1.9 : 1.2;
        s.ball(c, 0.25, 0, hair === 'long' ? -0.2 : -0.08, 0.13, 1.1, far * 0.85, 0.6);
        for (const x of [-0.24, 0.24]) s.ball(c, 0.1, x, hair === 'long' ? -0.14 : -0.06, 0.02, 0.75, far * 1.3, 1.2);
    }
    if (hair === 'ponytail') s.ball(COLOR.gold, 0.05, 0, 0.1, 0.33).ball(c, 0.11, 0, -0.06, 0.4, 0.9, 1.9, 0.9);
    if (hair === 'pigtails') {
        for (const x of [-1, 1]) s.ball(COLOR.gold, 0.045, x * 0.29, 0.04, 0.08).ball(c, 0.1, x * 0.36, -0.12, 0.09, 0.85, 1.7, 0.85);
    }
    if (hair === 'bun') s.ball(c, 0.13, 0, covered ? 0.02 : 0.37, covered ? 0.36 : 0.07);
}

function drawFace(s, look) {
    const { eyes, eyeColor, cheeks, glasses, glassesColor } = look;
    for (const x of [-0.1, 0.1]) {
        if (eyes === 'happy' || eyes === 'sleepy') {
            const curve = new THREE.TorusGeometry(0.038, 0.012, 6, 12, Math.PI);
            if (eyes === 'sleepy') curve.rotateZ(Math.PI);
            s.add(eyeColor, curve.rotateX(0.05).translate(x, eyes === 'happy' ? -0.02 : 0.01, -0.255));
        } else {
            const size = eyes === 'big' ? 1.4 : 1;
            s.ball(eyeColor, 0.042 * size, x, -0.01, -0.245, 0.85, 1.3, 0.5);
            s.ball(0xffffff, 0.014 * size, x + 0.01, 0.018 * size, -0.247 - 0.021 * size);
        }
        const side = Math.sign(x);
        if (cheeks === 'rosy') s.ball(0xff9f8f, 0.04, side * 0.17, -0.09, -0.2, 1, 0.6, 0.5);
        if (cheeks === 'freckles') {
            for (const [dx, dy] of [[-0.025, 0], [0.025, 0.004], [0, -0.026]]) s.ball(0xa86a4a, 0.009, side * 0.155 + dx, -0.08 + dy, -0.222);
        }
        if (glasses === 'none') continue;
        if (glasses === 'shades') s.add(glassesColor, new THREE.BoxGeometry(0.15, 0.095, 0.02).rotateY(-side * 0.42).translate(side * 0.095, 0, -0.275));
        else {
            const frame = glasses === 'round' ? new THREE.TorusGeometry(0.068, 0.011, 6, 20) : new THREE.TorusGeometry(0.085, 0.012, 4, 4).rotateZ(Math.PI / 4);
            s.add(glassesColor, frame.rotateY(-side * 0.42).translate(side * 0.1, 0, -0.275));
        }
        s.box(glassesColor, 0.014, 0.018, 0.26, side * 0.268, 0.01, -0.12);
    }
    if (glasses !== 'none') s.box(glassesColor, 0.07, 0.016, 0.016, 0, 0.012, -0.302);
}

function drawHat(s, look) {
    const { hat, hatColor: c } = look;
    const dome = (r, y, tall = 1) => new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, tall, 1).translate(0, y, 0.03);
    if (hat === 'cap') {
        s.add(c, dome(0.325, 0.08, 0.95)).add(c, new THREE.CylinderGeometry(0.2, 0.2, 0.025, 18).scale(1, 1, 1.05).translate(0, 0.1, -0.29))
            .ball(COLOR.cream, 0.03, 0, 0.385, 0.03);
    } else if (hat === 'beanie') {
        s.add(c, dome(0.325, 0.1, 1.05)).tube(COLOR.cream, 0.335, 0.335, 0.09, 0, 0.12, 0.03, 20).ball(COLOR.cream, 0.08, 0, 0.47, 0.03);
    } else if (hat === 'sunhat') {
        s.add(c, dome(0.3, 0.13, 0.85)).tube(c, 0.5, 0.54, 0.03, 0, 0.13, 0.03, 26).tube(COLOR.rose, 0.31, 0.315, 0.06, 0, 0.17, 0.03, 20);
    } else if (hat === 'wizard') {
        s.add(c, new THREE.ConeGeometry(0.29, 0.62, 18).rotateX(0.12).translate(0, 0.46, 0.05)).tube(c, 0.46, 0.48, 0.03, 0, 0.16, 0.03, 24)
            .tube(COLOR.gold, 0.275, 0.29, 0.06, 0, 0.2, 0.035, 18);
    } else if (hat === 'crown') {
        s.tube(c, 0.19, 0.19, 0.13, 0, 0.335, 0.03, 16);
        for (let i = 0; i < 6; i++) {
            const a = i / 6 * Math.PI * 2, x = Math.sin(a) * 0.17, z = Math.cos(a) * 0.17 + 0.03;
            s.add(c, new THREE.ConeGeometry(0.05, 0.12, 4).translate(x, 0.45, z)).ball(COLOR.rose, 0.022, x * 1.12, 0.37, (z - 0.03) * 1.12 + 0.03);
        }
    } else if (hat === 'ears') {
        for (const x of [-1, 1]) {
            s.add(c, new THREE.ConeGeometry(0.1, 0.2, 4).rotateY(Math.PI / 4).rotateZ(-x * 0.3).translate(x * 0.18, 0.34, 0))
                .add(0xffb3bf, new THREE.ConeGeometry(0.055, 0.12, 4).rotateY(Math.PI / 4).rotateZ(-x * 0.3).translate(x * 0.18, 0.325, -0.05));
        }
    } else if (hat === 'headphones') {
        s.add(c, new THREE.TorusGeometry(0.335, 0.028, 8, 24, Math.PI).translate(0, 0.02, 0.03));
        for (const x of [-1, 1]) {
            s.add(c, new THREE.CylinderGeometry(0.095, 0.095, 0.07, 16).rotateZ(Math.PI / 2).translate(x * 0.32, -0.01, 0.03));
            s.add(COLOR.plum, new THREE.CylinderGeometry(0.06, 0.06, 0.02, 16).rotateZ(Math.PI / 2).translate(x * 0.362, -0.01, 0.03));
        }
    } else if (hat === 'flower') {
        for (let i = 0; i < 5; i++) {
            const a = i / 5 * Math.PI * 2;
            s.ball(c, 0.05, 0.2 + Math.cos(a) * 0.058, 0.24 + Math.sin(a) * 0.058, -0.13, 1, 1, 0.6);
        }
        s.ball(COLOR.gold, 0.035, 0.2, 0.24, -0.16);
    }
}

// One moment of walking. phase turns the legs; amount fades from standing, 0, to walking, 1.
export function stride(person, phase, amount) {
    const { left, right, leftArm, rightArm } = person.userData.limbs;
    const swing = Math.sin(phase) * 0.75 * amount;
    left.rotation.x = swing;
    right.rotation.x = -swing;
    leftArm.rotation.set(-swing * 0.9, 0, -0.22);
    rightArm.rotation.set(swing * 0.9, 0, 0.22);
}
