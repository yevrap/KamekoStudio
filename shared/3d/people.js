// The people of the town. They face -z, like the camera of a headset.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { COLOR, paint, shapes } from './paint.js';

const YOU = { hair: COLOR.plum, top: COLOR.coral, trim: COLOR.cream, legs: COLOR.violet, shoes: COLOR.white };
export const NEIGHBORS = [
    { hair: 0x2a9d9a, top: COLOR.gold, trim: COLOR.white, legs: COLOR.berry, shoes: COLOR.plum },
    { hair: 0xe8a15c, top: COLOR.lilac, trim: COLOR.mint, legs: COLOR.plum, shoes: COLOR.white },
    { hair: 0xb8b3d6, top: COLOR.teal, trim: COLOR.cream, legs: 0x4a3a80, shoes: COLOR.plum }
];
const SKIN = 0xffd2b0;

export function makePerson(look = YOU) {
    const person = new THREE.Group();
    const material = paint();
    const part = (build, x, y, z) => {
        const mesh = build(shapes()).mesh(material);
        mesh.position.set(x, y, z);
        person.add(mesh);
        return mesh;
    };
    part(s => s
        .tube(look.top, 0.15, 0.23, 0.5, 0, 0.82, 0, 16)
        .tube(look.trim, 0.235, 0.24, 0.06, 0, 0.59, 0, 16)
        .tube(look.trim, 0.13, 0.17, 0.07, 0, 1.06, 0, 16)
        .ball(SKIN, 0.27, 0, 1.3, 0, 1, 0.96, 0.96)
        // Hair: a cap set back from the face, a fringe, and a tuft.
        .ball(look.hair, 0.3, 0, 1.36, 0.045, 1, 0.94, 0.96)
        .ball(look.hair, 0.13, -0.13, 1.47, -0.19, 1.1, 0.6, 0.6)
        .ball(look.hair, 0.13, 0.1, 1.48, -0.2, 1.2, 0.55, 0.6)
        .ball(look.hair, 0.09, 0.04, 1.65, 0.06, 0.7, 1, 1)
        .ball(0x2b1a3a, 0.042, -0.1, 1.29, -0.245, 0.8, 1.35, 0.5)
        .ball(0x2b1a3a, 0.042, 0.1, 1.29, -0.245, 0.8, 1.35, 0.5)
        .ball(0xffffff, 0.014, -0.09, 1.315, -0.268)
        .ball(0xffffff, 0.014, 0.11, 1.315, -0.268)
        .ball(0xff9f8f, 0.04, -0.17, 1.21, -0.2, 1, 0.6, 0.5)
        .ball(0xff9f8f, 0.04, 0.17, 1.21, -0.2, 1, 0.6, 0.5), 0, 0, 0);
    const leg = x => part(s => s
        .tube(look.legs, 0.085, 0.08, 0.5, 0, -0.25, 0)
        .ball(look.shoes, 0.1, 0, -0.52, -0.03, 0.95, 0.65, 1.35), x, 0.6, 0);
    const arm = x => part(s => s
        .tube(look.top, 0.06, 0.07, 0.34, 0, -0.17, 0)
        .ball(SKIN, 0.07, 0, -0.38, 0), x, 1.03, 0);
    person.userData.limbs = { left: leg(-0.1), right: leg(0.1), leftArm: arm(-0.22), rightArm: arm(0.22) };
    stride(person, 0, 0);
    return person;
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
