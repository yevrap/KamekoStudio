// The stand in the arcade with every medal on it: those you have shine, the others are outlines.
// medals.html opens from it. What the medals are: shared/medals.js.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { MEDAL_STAND } from './town.js';
import { COLOR, paint, shapes } from './paint.js';
import { collection, faceSvg } from '../medals.js';

const WIDE = 2.2, STEPS = 3, PIXELS = 1024;
const SIZE = 0.42;                                 // meters across one medal, at most

// This season's coin first, then every medal that stays. Older seasons are on the page.
const onShow = () => collection().filter((m, i) => i === 0 || m.kind !== 'season');

export function makeMedalStand() {
    const stand = new THREE.Group();
    stand.position.set(MEDAL_STAND.x, 0, MEDAL_STAND.z);
    const steps = shapes().box(COLOR.plum, WIDE + 0.2, 0.1, 1.5, 0, 0.05, 0);
    const rows = [];
    for (let i = 0; i < STEPS; i++) {              // the lowest in front
        const top = 0.55 + i * 0.4, z = 0.45 - i * 0.45;
        steps.box(COLOR.lilac, WIDE, top - 0.1, 0.45, 0, 0.1 + (top - 0.1) / 2, z)
            .box(COLOR.peach, WIDE + 0.06, 0.05, 0.49, 0, top, z);
        const canvas = document.createElement('canvas');
        canvas.width = PIXELS;
        canvas.height = Math.round(PIXELS * SIZE / WIDE);
        const map = new THREE.CanvasTexture(canvas);
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 8;
        const medals = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, SIZE),
            new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
        medals.position.set(0, top + 0.02 + SIZE / 2, z + 0.05);
        rows.push({ canvas, map, medals });
    }
    stand.add(steps.mesh(paint(), false), ...rows.map(r => r.medals));

    let shown = '';
    function draw() {
        const list = onShow(), now = list.map(m => m.id + m.grade).join();
        if (now === shown) return;
        shown = now;
        const each = Math.ceil(list.length / STEPS);
        rows.forEach(({ canvas, map }, i) => {
            const g = canvas.getContext('2d'), { width, height } = canvas;
            const row = list.slice((STEPS - 1 - i) * each, (STEPS - i) * each);
            const gap = width / Math.max(each, 5), size = Math.min(gap * 0.94, height);
            g.clearRect(0, 0, width, height);
            row.forEach((medal, j) => {
                const img = new Image();
                img.onload = () => {
                    if (now !== shown) return;
                    g.drawImage(img, width / 2 + (j - row.length / 2 + 0.5) * gap - size / 2, height - size, size, size);
                    map.needsUpdate = true;
                };
                img.src = 'data:image/svg+xml,' + encodeURIComponent(faceSvg(medal)
                    .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" ').replaceAll('currentColor', '#ffe3b8'));
            });
        });
    }
    draw();
    return {
        stand, draw,
        count() {
            const have = onShow().filter(m => m.grade).length;
            return have ? have + ' earned' : '';
        }
    };
}
