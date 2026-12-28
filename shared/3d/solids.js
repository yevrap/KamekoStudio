// Solid, softly shaded shapes for the puzzles in VR. Their shading comes from a small picture,
// not from the town's lamps, so a color looks the same there at any hour.
import * as THREE from '../vendor/three-r185/three.module.min.js';

let shade = null;
function shading() {
    if (shade) return shade;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d');
    const light = g.createRadialGradient(54, 44, 6, 64, 64, 64);
    light.addColorStop(0, '#ffffff');
    light.addColorStop(0.5, '#f0f0f4');
    light.addColorStop(0.8, '#b4b2c8');
    light.addColorStop(1, '#6d6990');
    g.fillStyle = light;
    g.fillRect(0, 0, 128, 128);
    shade = new THREE.CanvasTexture(canvas);
    shade.colorSpace = THREE.SRGBColorSpace;
    return shade;
}

// Many of one shape in one draw. Each frame: reset(), add() what there is, done().
// Places are a puzzle's own: y goes down, and turns are clockwise, as on its flat page.
export function many(geometry, most, { flat = false, opacity = 1 } = {}) {
    const options = { fog: false, transparent: opacity < 1, opacity, depthWrite: opacity === 1 };
    const mesh = new THREE.InstancedMesh(geometry, flat ? new THREE.MeshBasicMaterial(options) : new THREE.MeshMatcapMaterial({ matcap: shading(), ...options }), most);
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const at = new THREE.Vector3(), size = new THREE.Vector3(), turned = new THREE.Quaternion(), ahead = new THREE.Vector3(0, 0, 1);
    const matrix = new THREE.Matrix4(), color = new THREE.Color();
    let count = 0;
    return {
        mesh,
        reset() { count = 0; },
        add({ x, y, z = 0, k = 1, wide = k, tall = k, deep = k, turn = 0, tone }) {
            if (count >= most) return;
            matrix.compose(at.set(x, -y, z), turned.setFromAxisAngle(ahead, -turn), size.set(wide, tall, deep));
            mesh.setMatrixAt(count, matrix);
            mesh.setColorAt(count++, color.set(tone));
        },
        done() {
            mesh.count = count;
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
    };
}

// A flat outline given some depth, with its front at z = 0 and softened edges.
// points: [x, y] with y going down; round: how far its corners are cut.
export function slab(points, deep, bevel = 0.04) {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, -y)).reverse());
    return new THREE.ExtrudeGeometry(shape, { depth: deep - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 1 })
        .translate(0, 0, bevel - deep);
}
export function roundedBox(x0, y0, x1, y1, r) {
    const corners = Array.isArray(r) ? r : [r, r, r, r], points = [];
    for (const [x, y, dx, dy, from, size] of [[x0, y0, 1, 1, Math.PI, corners[0]], [x1, y0, -1, 1, Math.PI * 1.5, corners[1]], [x1, y1, -1, -1, 0, corners[2]], [x0, y1, 1, -1, Math.PI / 2, corners[3]]]) {
        if (!size) { points.push([x, y]); continue; }
        for (let i = 0; i <= 4; i++) {
            const a = from + i * Math.PI / 8;
            points.push([x + dx * size + Math.cos(a) * size, y + dy * size + Math.sin(a) * size]);
        }
    }
    return points;
}
