// What special weather puts in the sky: a rainbow, or stars that fall. weather.js has the rest.
import * as THREE from '../vendor/three-r185/three.module.min.js';

const FAR = 120, TRAILS = 12;

function makeRainbow() {
    const rainbow = new THREE.Mesh(new THREE.RingGeometry(34, 42, 72, 1, 0, Math.PI), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { strength: { value: 1 } },
        vertexShader: 'varying float across; void main() { across = (length(position.xy) - 34.0) / 8.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float strength; varying float across;
            void main() {
                vec3 color = clamp(abs(mod((1.0 - across) * 4.7 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
                float soft = smoothstep(0.0, 0.2, across) * (1.0 - smoothstep(0.8, 1.0, across));
                gl_FragColor = vec4(mix(color, vec3(1.0), 0.25), soft * strength);
                #include <colorspace_fragment>
            }`
    }));
    rainbow.frustumCulled = false;
    rainbow.visible = false;
    return rainbow;
}

export function makeWeatherSky(scene) {
    const rainbow = makeRainbow();
    // Every star is one long triangle, bright at the wide end.
    const at = new Float32Array(TRAILS * 9), color = new Float32Array(TRAILS * 9);
    const geometry = new THREE.BufferGeometry()
        .setAttribute('position', new THREE.BufferAttribute(at, 3))
        .setAttribute('color', new THREE.BufferAttribute(color, 3));
    const trails = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    trails.frustumCulled = false;
    trails.visible = false;
    scene.add(rainbow, trails);

    let now = null, nextFar = 0, nextNear = 2;
    const stars = Array.from({ length: TRAILS }, () => ({ left: 0, lasts: 1, from: new THREE.Vector3(), way: new THREE.Vector3(), long: 1, wide: 1, land: null }));
    const head = new THREE.Vector3(), tail = new THREE.Vector3(), side = new THREE.Vector3();
    const launch = star => {
        const free = stars.find(s => s.left <= 0);
        if (free) Object.assign(free, star, { left: star.lasts });
    };
    return {
        rainbow, trails,
        set(id, dark) {
            now = id;
            rainbow.visible = id === 'rain';
            rainbow.material.uniforms.strength.value = dark ? 0.3 : 0.6;
            trails.visible = id === 'stars';
            if (id !== 'stars') for (const s of stars) s.left = 0;
        },
        // eye: who looks. landing(): where in the town one may come down, or null.
        // landed(x, z): one just did.
        update(dt, eye, calm, landing, landed) {
            if (now === 'rain') rainbow.position.set(eye.x, -12, eye.z - FAR);
            if (now !== 'stars') return;
            nextFar -= dt;
            nextNear -= dt;
            if (nextFar <= 0) {
                nextFar = (calm ? 3 : 0.25) + Math.random() * 0.7;
                const a = (Math.random() - 0.5) * (Math.random() < 0.7 ? 0.8 : 5), to = Math.random() < 0.5 ? -1 : 1;
                launch({ from: new THREE.Vector3(eye.x + Math.sin(a) * FAR, eye.y + 14 + Math.random() * 28, eye.z - Math.cos(a) * FAR),
                    way: new THREE.Vector3(Math.cos(a) * to * 34, -20, Math.sin(a) * to * 34), lasts: 0.8 + Math.random() * 0.5, long: 0.45, wide: 0.26, land: null });
            }
            if (nextNear <= 0 && !calm) {
                nextNear = 2.5 + Math.random() * 3;
                const land = landing();
                if (land) launch({ from: new THREE.Vector3(land.x + 7, 15, land.z - 4), way: new THREE.Vector3(-7, -15, 4), lasts: 1, long: 0.28, wide: 0.07, land });
            }
            stars.forEach((s, i) => {
                const was = s.left;
                s.left = Math.max(0, was - dt);
                if (was > 0 && !s.left && s.land) landed(s.land.x, s.land.z);
                const gone = s.lasts - s.left;
                head.copy(s.from).addScaledVector(s.way, gone);
                tail.copy(s.from).addScaledVector(s.way, Math.max(0, gone - s.long));
                side.subVectors(head, eye).cross(s.way).normalize().multiplyScalar(s.left ? s.wide : 0);
                tail.toArray(at, i * 9);
                at.set([head.x + side.x, head.y + side.y, head.z + side.z, head.x - side.x, head.y - side.y, head.z - side.z], i * 9 + 3);
                // One far off fades out; one that lands stays bright until it does.
                const light = s.land ? 1 : Math.min(1, s.left / s.lasts * 2.5);
                color.set([0, 0, 0, light, light * 0.93, light * 0.7, light, light * 0.93, light * 0.7], i * 9);
            });
            geometry.attributes.position.needsUpdate = geometry.attributes.color.needsUpdate = true;
        }
    };
}
