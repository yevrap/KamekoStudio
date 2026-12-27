// What you see of your own hands in VR: a small controller, or your bare hands.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { COLOR, paint, shapes } from './paint.js';

export function createControllerModel() {
    const s = shapes()
        .add(COLOR.cream, new THREE.CapsuleGeometry(0.017, 0.075, 4, 12).rotateX(Math.PI / 2 - 0.35).translate(0, -0.012, 0.03))
        .add(COLOR.cream, new THREE.CylinderGeometry(0.027, 0.024, 0.02, 20).translate(0, 0.01, -0.025))
        .add(COLOR.plum, new THREE.CylinderGeometry(0.009, 0.009, 0.016, 12).translate(0, 0.026, -0.03))
        .add(COLOR.coral, new THREE.BoxGeometry(0.014, 0.022, 0.018).translate(0, -0.012, -0.045));
    return s.mesh(paint(), false);
}

// Each finger from its root to its tip; the wrist joins them.
const FINGERS = [
    ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'],
    ...['index', 'middle', 'ring', 'pinky'].map(f => ['wrist', `${f}-finger-metacarpal`, `${f}-finger-phalanx-proximal`,
        `${f}-finger-phalanx-intermediate`, `${f}-finger-phalanx-distal`, `${f}-finger-tip`])
];
const BONES = FINGERS.flatMap(joints => joints.slice(1).map((to, i) => [joints[i], to]));

// A mitten of rounded bones that follows the joints the headset sees.
export function createHandModel() {
    const mesh = new THREE.InstancedMesh(
        new THREE.CapsuleGeometry(1, 1, 3, 8),
        new THREE.MeshLambertMaterial({ color: 0xfff1dc }), BONES.length);
    mesh.frustumCulled = false;
    mesh.visible = false;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), size = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4();
    return {
        mesh,
        update(input, frame, space) {
            mesh.visible = false;
            if (!input || !input.hand) return;
            const poses = new Map();
            for (const [name, joint] of input.hand) {
                const pose = frame.getJointPose(joint, space);
                if (!pose) return;
                poses.set(name, pose);
            }
            BONES.forEach(([from, to], i) => {
                const start = poses.get(from), end = poses.get(to);
                a.copy(start.transform.position);
                b.copy(end.transform.position);
                way.copy(b).sub(a);
                const length = way.length() || 0.001, thick = Math.max(0.006, (end.radius || 0.008) * 0.95);
                q.setFromUnitVectors(up, way.divideScalar(length));
                // The capsule is 3 high with its round ends.
                m.compose(a.add(b).multiplyScalar(0.5), q, size.set(thick, (length + thick) / 3, thick));
                mesh.setMatrixAt(i, m);
            });
            mesh.instanceMatrix.needsUpdate = true;
            mesh.visible = true;
        }
    };
}
