// What drifts through the air: petals, leaves, snow, bubbles or fireflies. One cloud of points
// that follows you, moved by the graphics chip.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { dice } from './paint.js';

const COUNT = 1500, FEW = 420;       // most kinds need only a few
// shape: 0 a flake, 1 a petal that turns, 2 a glow that blinks, 3 a bubble, 4 a streak
const KINDS = {
    petals: { colors: [0xff9fc4, 0xffe0ec], fall: 0.7, sway: 0.9, size: 0.15, shape: 1 },
    leaves: { colors: [0xf08a35, 0xc8452f], fall: 0.9, sway: 1.1, size: 0.2, shape: 1 },
    snow: { colors: [0xffffff, 0xe3f0ff], fall: 1, sway: 0.4, size: 0.1, shape: 0 },
    bubbles: { colors: [0xffffff, 0xbdf5ff], fall: -0.35, sway: 0.5, size: 0.2, shape: 3 },
    sparks: { colors: [0xffb347, 0xff6fa8], fall: -0.8, sway: 0.7, size: 0.17, shape: 2 },
    fireflies: { colors: [0xffe27a, 0x8affd8], fall: 0.05, sway: 1.6, size: 0.2, shape: 2 },
    // Special weather: weather.js.
    snowfall: { colors: [0xffffff, 0xd6e8ff], fall: 1.7, sway: 0.7, size: 0.14, shape: 0, count: COUNT },
    rain: { colors: [0xd8f0ff, 0x9fd0f5], fall: 11, sway: 0, size: 0.55, shape: 4, count: 1100 },
    stardust: { colors: [0xffe6a0, 0xbfd0ff], fall: 0.35, sway: 0.8, size: 0.16, shape: 2 }
};

export function makeAir() {
    const roll = dice(5);
    const at = Array.from({ length: COUNT * 3 }, () => roll() * 48);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geometry.setAttribute('roll', new THREE.Float32BufferAttribute(Array.from({ length: COUNT }, roll), 1));
    const uniforms = {
        time: { value: 0 }, middle: { value: new THREE.Vector3() }, tall: { value: 800 }, fall: { value: 1 }, sway: { value: 1 },
        size: { value: 0.1 }, shape: { value: 0 }, one: { value: new THREE.Color() }, two: { value: new THREE.Color() }
    };
    const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false,
        vertexShader: `attribute float roll; uniform float time, tall, fall, sway, size; uniform vec3 middle;
            varying float vRoll, vFar;
            void main() {
                vec3 room = vec3(40.0, 14.0, 40.0);
                vec3 p = position;
                p.y -= time * fall * (0.7 + 0.6 * roll);
                p.x += sin(time * 0.8 + roll * 40.0) * sway;
                p.z += cos(time * 0.6 + roll * 70.0) * sway;
                p = mod(p - middle + room / 2.0, room) - room / 2.0 + middle;
                vec4 seen = viewMatrix * vec4(p, 1.0);
                gl_Position = projectionMatrix * seen;
                gl_PointSize = clamp(size * (0.7 + 0.6 * roll) * projectionMatrix[1][1] * tall / max(0.5, -seen.z), 1.5, 64.0);
                vRoll = roll;
                vFar = length(p.xz - middle.xz) / 20.0;
            }`,
        fragmentShader: `uniform float time, shape; uniform vec3 one, two; varying float vRoll, vFar;
            void main() {
                vec2 at = gl_PointCoord * 2.0 - 1.0;
                float a = time * (vRoll - 0.5) * 3.0 + vRoll * 30.0;
                vec2 turned = mat2(cos(a), sin(a), -sin(a), cos(a)) * at;
                float r = length(at), solid = 1.0 - smoothstep(0.75, 1.0, r);
                if (shape == 1.0) solid = 1.0 - smoothstep(0.8, 1.0, length(turned * vec2(1.0, 1.9)));
                if (shape == 2.0) solid = pow(max(0.0, 1.0 - r), 1.6) * (0.55 + 0.45 * sin(time * 1.7 + vRoll * 50.0));
                if (shape == 3.0) solid *= smoothstep(0.55, 0.85, r) * 0.7 + 0.12 + (1.0 - smoothstep(0.1, 0.2, length(at - vec2(-0.35)))) * 0.8;
                if (shape == 4.0) solid = (1.0 - smoothstep(0.03, 0.09, abs(at.x))) * (1.0 - abs(at.y)) * 0.75;
                solid *= 1.0 - smoothstep(0.75, 1.0, vFar);
                if (solid < 0.02) discard;
                gl_FragColor = vec4(mix(one, two, step(0.5, fract(vRoll * 7.0))), solid);
                #include <colorspace_fragment>
            }`
    }));
    points.frustumCulled = false;
    points.visible = false;
    let kind = null;
    const slow = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.2 : 1;
    return {
        points,
        set(name) {
            kind = KINDS[name] || null;
            if (!kind) return;
            geometry.setDrawRange(0, kind.count || FEW);
            uniforms.one.value.set(kind.colors[0]);
            uniforms.two.value.set(kind.colors[1]);
            for (const key of ['fall', 'sway', 'size', 'shape']) uniforms[key].value = kind[key];
        },
        // x, z: whom it surrounds. tall: half the height of the picture in pixels.
        update(dt, x, z, tall, indoors) {
            points.visible = Boolean(kind) && !indoors;
            uniforms.time.value += dt * slow;
            uniforms.middle.value.set(x, 7, z);
            uniforms.tall.value = tall;
        }
    };
}
