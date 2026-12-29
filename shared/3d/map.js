// The map of the town: a small one beside you, the full one, and the board on the square.
// All three are the same drawing, made from the plan in town.js in the town's own colors.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { GROUND, HOUSES, HALL, TREES, FOUNTAIN, POND, PLACES, BOARD, MAP, inHall, onMap, fromMap } from './town.js';
import { COLOR, paint, shapes, slot, recolor, mix } from './paint.js';
import { finds } from '../finds.js';

// A secret place has no name on any map until you have been there.
const isKnown = place => !place.secret || finds().some(f => f.id === 'town-yard');

const css = color => typeof color === 'string' ? color : '#' + color.toString(16).padStart(6, '0');

// Draws the town at this many pixels a meter.
function drawMap(style, scale) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round((MAP.x1 - MAP.x0) * scale);
    canvas.height = Math.round((MAP.z1 - MAP.z0) * scale);
    const g = canvas.getContext('2d');
    g.scale(scale, scale);
    g.translate(-MAP.x0, -MAP.z0);
    const round = (color, x, z, r) => {
        g.fillStyle = css(color);
        g.beginPath();
        g.arc(x, z, r, 0, 7);
        g.fill();
    };
    const block = (color, x, z, w, d, corner = 0.4) => {
        g.fillStyle = css(color);
        g.beginPath();
        g.roundRect(x - w / 2, z - d / 2, w, d, corner);
        g.fill();
    };
    g.fillStyle = style.grass;
    g.fillRect(MAP.x0, MAP.z0, MAP.x1 - MAP.x0, MAP.z1 - MAP.z0);
    const outside = GROUND.filter(p => !inHall((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2));
    for (const [color, grow] of [[mix(style.path, COLOR.wood, 0.4), 0.35], [style.path, 0]]) {
        for (const p of outside) block(color, (p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, p.x1 - p.x0 + grow * 2, p.z1 - p.z0 + grow * 2, 0.6);
    }
    HOUSES.forEach((h, i) => {
        if (h.shop) block('#ffffff', h.x, h.z, h.w + 1, h.d + 1, 0.8);      // the ones you can go into
        const roof = i % 2 ? style.roofB : style.roofA;
        block(mix(roof, COLOR.plum, 0.35), h.x, h.z, h.w, h.d);
        const flat = h.w >= h.d;       // the lit half of the roof
        block(roof, flat ? h.x : h.x - h.w / 4, flat ? h.z - h.d / 4 : h.z, flat ? h.w : h.w / 2, flat ? h.d / 2 : h.d);
    });
    for (const { x, z, r } of [FOUNTAIN, POND]) {
        round(COLOR.stone, x, z, r + 0.2);
        round(style.water, x, z, r - 0.3);
    }
    TREES.forEach((t, i) => round(i % 2 ? style.leafB : style.leafA, t.x, t.z, 1.3));
    block(style.trim, HALL.x, HALL.z, HALL.w + 0.6, HALL.d + 0.6);
    block(COLOR.plum, HALL.x, HALL.z, HALL.w - 0.8, HALL.d - 0.8);
    block(style.runner, HALL.x, HALL.z + HALL.d / 2, HALL.door, 1.6, 0.2);
    block(style.trim, BOARD.x, BOARD.z, 1.6, 0.7, 0.2);
    return canvas;
}

function label(g, text, x, y, size) {
    g.font = `600 ${size}px Inter, system-ui, sans-serif`;
    const w = g.measureText(text).width + size;
    g.fillStyle = '#3a1030';
    g.beginPath();
    g.roundRect(x - w / 2, y - size * 0.8, w, size * 1.6, size * 0.5);
    g.fill();
    g.fillStyle = '#ffe3b8';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, x, y + size * 0.06);
}

// The board on the square. face is what you tap or point at.
const FACE = { w: 1.5, h: 1.5 * (MAP.z1 - MAP.z0) / (MAP.x1 - MAP.x0), y: 1.85 };
export function makeBoard() {
    const board = new THREE.Group();
    const { w, h, y } = FACE;
    const wood = shapes()
        .box(COLOR.wood, 0.14, 3.1, 0.14, -w / 2 - 0.14, 1.55, 0)
        .box(COLOR.wood, 0.14, 3.1, 0.14, w / 2 + 0.14, 1.55, 0)
        .box(COLOR.plum, w + 0.16, h + 0.16, 0.08, 0, y, 0)
        .box(slot('roof'), w + 0.9, 0.1, 0.55, 0, 3.12, 0.22, 0.45)
        .box(slot('roof'), w + 0.9, 0.1, 0.55, 0, 3.12, -0.22, -0.45)
        .mesh(paint());
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial());
    face.position.set(0, y, 0.05);
    board.add(wood, face);
    board.position.set(BOARD.x, 0, BOARD.z);
    board.rotation.y = BOARD.turn;
    return {
        board, targets: [face, wood],
        setStyle(style) {
            recolor(wood, { roof: style.roofA });
            const map = drawMap(style, 14), g = map.getContext('2d');
            g.setTransform(1, 0, 0, 1, 0, 0);
            const at = (p, dy = 0) => [onMap(p).x * map.width, onMap(p).y * map.height + dy];
            for (const p of PLACES.filter(isKnown)) label(g, p.name.replace('The ', '').toUpperCase(), ...at(p.label || p), 44);
            g.fillStyle = '#ff5570';
            g.strokeStyle = '#ffffff';
            g.lineWidth = 7;
            g.beginPath();
            g.arc(...at(BOARD, 34), 20, 0, 7);
            g.fill();
            g.stroke();
            if (face.material.map) face.material.map.dispose();
            else face.material.needsUpdate = true;
            face.material.map = new THREE.CanvasTexture(map);
            face.material.map.colorSpace = THREE.SRGBColorSpace;
            face.material.map.anisotropy = 8;
        },
        // Where a place in town is on the board.
        pointOf(place) {
            const at = onMap(place);
            return face.localToWorld(new THREE.Vector3((at.x - 0.5) * w, (0.5 - at.y) * h, 0));
        },
        // The place in town under a point on the board.
        spotAt(point) {
            const p = face.worldToLocal(point.clone());
            return fromMap({ x: p.x / w + 0.5, y: 0.5 - p.y / h });
        }
    };
}

const SAVED = 'arcadeTown_minimap';
const REACH = 15;          // meters the small map shows to each side of you

// The two maps on the screen. go(spot) takes you to a place; onClose() when the full map asks
// to be closed.
export function createMaps({ mini, full, go, onClose }) {
    const small = mini.querySelector('canvas'), sheet = full.querySelector('#map-sheet');
    const you = full.querySelector('#map-you'), toggle = full.querySelector('#map-toggle');
    let drawing = null, last = '';

    const isOn = () => localStorage.getItem(SAVED) !== 'off';
    function showMini() {
        mini.classList.toggle('off', !isOn());
        toggle.checked = isOn();
        last = '';
    }
    toggle.addEventListener('change', () => {
        localStorage.setItem(SAVED, toggle.checked ? 'on' : 'off');
        showMini();
    });
    showMini();

    const names = PLACES.map(place => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = place.name;
        const at = onMap(place.label || place);
        button.style.left = at.x * 100 + '%';
        button.style.top = at.y * 100 + '%';
        button.addEventListener('click', () => go(place));
        sheet.append(button);
        return { place, button };
    });
    sheet.addEventListener('click', e => {
        if (e.target.tagName !== 'CANVAS') return;
        const box = sheet.getBoundingClientRect();
        go(fromMap({ x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height }));
    });
    full.querySelector('#map-close').addEventListener('click', onClose);
    full.addEventListener('click', e => { if (e.target === full) onClose(); });

    const arrow = (g, size) => {
        g.beginPath();
        g.moveTo(0, -size);
        g.lineTo(size * 0.75, size * 0.8);
        g.lineTo(0, size * 0.4);
        g.lineTo(-size * 0.75, size * 0.8);
        g.closePath();
    };

    return {
        setStyle(style) {
            drawing = drawMap(style, 14);
            drawing.dataset.grass = style.grass;      // what lies past the edge
            last = '';
            const old = sheet.querySelector('canvas');
            if (old) old.remove();
            sheet.prepend(drawing);
        },
        // Puts you in the middle of the small map. heading: 0 faces north.
        update(spot, heading) {
            if (!drawing || mini.classList.contains('off') || !mini.offsetWidth) return;
            const size = Math.round(small.clientWidth * Math.min(devicePixelRatio, 2));
            const now = [spot.x.toFixed(2), spot.z.toFixed(2), heading.toFixed(2), size].join();
            if (now === last) return;
            last = now;
            if (small.width !== size) small.width = small.height = size;
            const g = small.getContext('2d'), at = onMap(spot), scale = size / (REACH * 2 * 14);
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.fillStyle = drawing.dataset.grass || '#8ed081';
            g.fillRect(0, 0, size, size);
            g.drawImage(drawing, size / 2 - at.x * drawing.width * scale, size / 2 - at.y * drawing.height * scale, drawing.width * scale, drawing.height * scale);
            g.translate(size / 2, size / 2);
            g.rotate(-heading);
            arrow(g, size * 0.075);
            g.lineJoin = 'round';
            g.lineWidth = size * 0.035;
            g.strokeStyle = '#ffffff';
            g.stroke();
            g.fillStyle = '#ff5570';
            g.fill();
        },
        open(spot, heading) {
            const at = onMap(spot);
            you.style.left = at.x * 100 + '%';
            you.style.top = at.y * 100 + '%';
            you.style.setProperty('--turn', -heading + 'rad');
            for (const { place, button } of names) button.hidden = !isKnown(place);
            full.hidden = false;
            full.querySelector('#map-close').focus({ preventScroll: true });
        },
        close() { full.hidden = true; }
    };
}
