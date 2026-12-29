// Pictures of you and of what you can get, for the pages that aren't 3D. One hidden renderer
// draws each onto an ordinary canvas, so the big screen in VR can show them too.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { makePerson, makeThing, dress } from './people.js';
import { makePiece, dropPiece } from './pieces.js';

const PORTRAIT_KEY = 'arcade_portrait';       // { look, picture }

// Null when this browser can't draw in 3D.
export function createStudio() {
    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch { return null; }
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.5);
    sun.position.set(-3, 5, 6);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xcbb8d8, 1.75), sun);
    const person = makePerson();
    let piece = null, kind = '';

    // canvas: where to; its size in pixels is the picture's. at, high: the middle and height of
    // what has to fit. turn: in radians, 0 from the front. near: only head and shoulders.
    function shoot(canvas, at, high) {
        const { width, height } = canvas;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        // All of it has to fit, sideways too.
        const far = high / 2 / Math.tan(camera.fov * Math.PI / 360) / Math.min(1, camera.aspect * 1.6);
        camera.position.set(0, at + far * 0.12, far);
        camera.lookAt(0, at, 0);
        camera.updateProjectionMatrix();
        renderer.render(scene, camera);
        const g = canvas.getContext('2d');
        g.clearRect(0, 0, width, height);
        g.drawImage(renderer.domElement, 0, 0, width, height);
    }
    return {
        person(canvas, look, { turn = 0, near = false } = {}) {
            const wanted = JSON.stringify(look);
            if (person.userData.look !== wanted) dress(person, look);
            person.userData.look = wanted;
            if (piece) piece.visible = false;
            person.visible = true;
            scene.add(person);
            person.rotation.y = Math.PI + turn;
            shoot(canvas, near ? 1.34 : 1.08, near ? 1.3 : 2.3);
        },
        piece(canvas, name, color, { turn = 0.35 } = {}) {
            if (kind !== name + color) {
                if (piece) dropPiece(piece);
                piece = makePiece(name, color);
                scene.add(piece);
            }
            kind = name + color;
            piece.visible = true;
            person.visible = false;
            piece.rotation.y = turn;
            shoot(canvas, name === 'guitar' ? 1.5 : 1.2, name === 'guitar' ? 3.5 : 2.9);
        },
        // One thing you wear, filling the picture. Things for your back are seen from behind.
        thing(canvas, look, key) {
            const thing = makeThing(look, key);
            person.visible = false;
            if (piece) piece.visible = false;
            thing.rotation.set(0.15, key === 'back' ? 0.35 : Math.PI - 0.35, 0);
            const box = new THREE.Box3().setFromObject(thing), size = box.getSize(new THREE.Vector3()), middle = box.getCenter(new THREE.Vector3());
            thing.position.sub(middle);
            scene.add(thing);
            shoot(canvas, 0, Math.max(size.x, size.y) * 1.25);
            scene.remove(thing);
            for (const o of thing.children) o.geometry.dispose();
            thing.userData.paint.dispose();
        },
        close() {
            renderer.dispose();
            renderer.forceContextLoss();
        }
    };
}

/** Takes the picture of you that Home and Your stats show, unless the last one still fits. */
export function keepPortrait(look, studio = null) {
    const now = JSON.stringify(look);
    try {
        if (JSON.parse(localStorage.getItem(PORTRAIT_KEY))?.look === now) return;
    } catch { /* take a new one */ }
    const own = studio || createStudio();
    if (!own) return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 176;
    own.person(canvas, look, { turn: -0.3, near: true });
    try {
        localStorage.setItem(PORTRAIT_KEY, JSON.stringify({ look: now, picture: canvas.toDataURL('image/png') }));
    } catch { /* full or blocked */ }
    if (!studio) own.close();
}
