// A board in VR with choices on it: tabs, options, color swatches and buttons, and an X.
// It draws what it is given and knows what is where; whoever makes one places it. handheld.js
// is the menu that every game in VR can use. THREE is passed in: the town and River Run each
// have their own version of it.

export const PIXELS = 1000;          // per meter
export const FONT = 'Inter, system-ui, sans-serif';

export function board(THREE, w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * PIXELS);
    canvas.height = Math.round(h * PIXELS);
    const texture = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
    else texture.encoding = THREE.sRGBEncoding;       // r128
    texture.anisotropy = 4;
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: texture, transparent: true, fog: false }));
    mesh.userData = { w, h, g: canvas.getContext('2d'), texture };
    return mesh;
}

export function rounded(g, x, y, w, h, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
}

// Puts words on a board that is one button or one line, only when they change. size: in pixels.
export function writeOn(mesh, text, { size, lit = false, plain = false }) {
    const key = text + lit;
    mesh.visible = Boolean(text);
    if (mesh.userData.key === key) return;
    mesh.userData.key = key;
    const { g, texture } = mesh.userData;
    const { width, height } = g.canvas;
    g.clearRect(0, 0, width, height);
    rounded(g, 0, 0, width, height, 14, lit ? '#ffffff' : plain ? '#180f38cc' : '#4a3390');
    g.fillStyle = lit ? '#24304f' : '#f1edff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `600 ${size}px ${FONT}`;
    const lines = [''];
    for (const word of text.split(' ')) {
        if (g.measureText(lines.at(-1) + word).width > width - 24 && lines.at(-1)) lines.push('');
        lines[lines.length - 1] += word + ' ';
    }
    if (lines.length > 1) g.font = `600 ${size * 0.86}px ${FONT}`;
    lines.forEach((line, i) => g.fillText(line.trim(), width / 2, height / 2 + (i - (lines.length - 1) / 2) * size * 1.02));
    texture.needsUpdate = true;
}

// Where a pointing ray meets a board: { x, y } in the board's own meters from its top left
// corner, and how far away; or null. margin: how far past the edges still counts.
export function meets(THREE, mesh, origin, direction, margin = 0) {
    if (!mesh.visible) return null;
    mesh.updateWorldMatrix(true, false);
    const inverse = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
    const from = new THREE.Vector3().copy(origin).applyMatrix4(inverse);
    const to = new THREE.Vector3().copy(origin).add(direction).applyMatrix4(inverse);
    const { w, h } = mesh.userData;
    const distance = -from.z / (to.z - from.z);
    if (!(distance > 0)) return null;
    const x = from.x + (to.x - from.x) * distance + w / 2;
    const y = h / 2 - (from.y + (to.y - from.y) * distance);
    return x < -margin || y < -margin || x > w + margin || y > h + margin ? null : { x, y, distance };
}

// Where a fingertip went through a board this frame, as above; or null.
export function pushedThrough(THREE, mesh, tip, finger) {
    const before = finger.get(mesh);
    finger.delete(mesh);
    if (!mesh.visible) return null;
    mesh.updateWorldMatrix(true, false);
    const p = mesh.worldToLocal(new THREE.Vector3().copy(tip));
    const { w, h } = mesh.userData;
    if (Math.abs(p.y) > h / 2 || Math.abs(p.x) > w / 2 || Math.abs(p.z) > 0.08 / mesh.scale.x) return null;
    finger.set(mesh, p.z);
    return before > 0 && p.z <= 0 ? { x: p.x + w / 2, y: h / 2 - p.y } : null;
}

const W = 1200, H = 900;
const EDGE = 40, LABEL = 220, GAP = 12, CHIP = 68, SWATCH = 54;
const ACTION = 450;                  // the least a button with its explanation beside it takes
const TOP = 124, FOOT = 112;         // the title's strip, and the buttons' strip

export function createMenu(THREE) {
    const mesh = board(THREE, W / PIXELS, H / PIXELS);
    mesh.visible = false;
    const { g, texture } = mesh.userData;
    let make = null;                 // gives what to show, asked again after every press
    let spots = [];                  // { id, x, y, w, h, act }
    let page = 0, tab = null;
    let lit = [];

    function chip(id, x, y, w, { text, color, on, act }) {
        const over = lit.includes(id), h = CHIP;
        if (color) {
            if (on || over) rounded(g, x - 5, y + 2, w + 10, h - 4, 16, on ? '#ffffff' : '#b9a5f5');
            rounded(g, x, y + 7, w, h - 14, 12, color);
        } else {
            rounded(g, x, y, w, h, 18, over ? '#ffffff' : on ? '#ff9a4d' : '#4a3390');
            g.fillStyle = over || on ? '#2a1238' : '#f1edff';
            g.textAlign = 'center';
            g.fillText(text, x + w / 2, y + h / 2 + 2);
        }
        spots.push({ id, x: x - GAP / 2, y: y - GAP / 2, w: w + GAP, h: h + GAP, act });
    }

    const font = (size, weight = 600) => { g.font = `${weight} ${size}px ${FONT}`; };
    const wide = text => Math.max(CHIP, g.measureText(text).width + 40);

    function writeText(parts, y) {
        g.textAlign = 'left';
        for (const [title, text] of parts) {
            g.fillStyle = '#ffd98a';
            font(44);
            g.fillText(title, EDGE, y);
            g.fillStyle = '#f1edff';
            font(38, 400);
            let line = '';
            for (const word of text.split(' ')) {
                if (g.measureText(line + word).width > W - EDGE * 2) {
                    g.fillText(line, EDGE, y += 48);
                    line = '';
                }
                line += word + ' ';
            }
            g.fillText(line, EDGE, y += 48);
            y += 66;
        }
    }

    // Puts a field's options in lines, and says how tall it is. A field with a hint is one
    // button, with the hint beside it. label: how much room the labels get.
    function layField(field, label) {
        if (field.hint) {
            const [option] = field.options;
            return { field, chips: [{ option, x: EDGE, y: 0, w: Math.max(ACTION, wide(option.text)) }], h: CHIP + 20 };
        }
        const chips = [];
        let x = EDGE + label, y = 0;
        for (const option of field.options) {
            const w = option.color ? SWATCH : wide(option.text);
            if (x + w > W - EDGE) {
                x = EDGE + label;
                y += CHIP + GAP;
            }
            chips.push({ option, x, y, w });
            x += w + (option.color ? 9 : GAP);
        }
        return { field, chips, h: y + CHIP + 20 };
    }

    function draw() {
        const spec = make();
        spots = [];
        g.clearRect(0, 0, W, H);
        rounded(g, 0, 0, W, H, 40, '#180f38f2');
        g.textBaseline = 'middle';
        g.textAlign = 'left';
        g.fillStyle = '#f1edff';
        font(56);
        if (spec.title) g.fillText(spec.title, EDGE, 66);

        // The X.
        rounded(g, W - 112, 18, 92, 92, 46, lit.includes('close') ? '#ffffff' : '#ff9a4d');
        g.strokeStyle = '#2a1238';
        g.lineWidth = 10;
        g.lineCap = 'round';
        g.beginPath();
        for (const slope of [-1, 1]) {
            g.moveTo(W - 66 - 19, 64 - 19 * slope);
            g.lineTo(W - 66 + 19, 64 + 19 * slope);
        }
        g.stroke();
        spots.push({ id: 'close', x: W - 130, y: 0, w: 130, h: TOP, act: spec.close });

        let y = TOP;
        if (spec.text) writeText(spec.text, y + 30);
        font(32);
        if (spec.tabs) {
            // Without a title, the tabs take its place.
            const top = spec.title ? y : (TOP - CHIP) / 2;
            let x = EDGE;
            for (const t of spec.tabs) {
                const w = wide(t.text);
                chip('tab ' + t.id, x, top, w, t);
                x += w + GAP;
            }
            if (spec.title) y += CHIP + 26;
        }
        const now = spec.tabs && spec.tabs.find(t => t.on).id;
        if (now !== tab) page = 0;
        tab = now;

        // As many fields as fit; the rest are on the next page.
        const label = spec.labels || LABEL;
        const pages = [[]];
        let left = H - FOOT - y;
        for (const laid of (spec.fields || []).map(field => layField(field, label))) {
            if (laid.h > left && pages.at(-1).length) {
                pages.push([]);
                left = H - FOOT - y;
            }
            pages.at(-1).push(laid);
            left -= laid.h;
        }
        page = Math.min(page, pages.length - 1);
        for (const { field, chips, h } of pages[page]) {
            g.textAlign = 'left';
            g.fillStyle = '#d9d0ff';
            if (field.hint) {
                const from = EDGE + chips[0].w + 28;
                font(29, 400);
                g.fillText(field.hint, from, y + CHIP / 2 + 2, W - EDGE - from);
                font(32);
            } else {
                g.fillText(field.label, EDGE, y + CHIP / 2 + 2, label - 16);
            }
            for (const { option, x, y: down, w } of chips) chip(`${field.key} ${option.value}`, x, y + down, w, option);
            y += h;
        }

        const buttons = [...spec.buttons || []];       // what the caller has, and always last, its footer
        if (pages.length > 1) buttons.push({ id: 'more', text: page < pages.length - 1 ? 'More ›' : '‹ Back', act: () => { page = (page + 1) % pages.length; } });
        buttons.push(...spec.footer || []);
        let x = EDGE;
        for (const b of buttons) {
            const w = wide(b.text);
            chip(b.id, x, H - FOOT + 14, w, b);
            x += w + GAP;
        }
        texture.needsUpdate = true;
    }

    return {
        mesh,
        shown: () => mesh.visible,
        // make() returns { title, close, text, tabs, fields, labels, buttons, footer }; every choice has an act.
        // fields: [{ key, label, options }], or [{ key, hint, options: [one] }] for a button with its explanation.
        show(next) {
            make = next;
            page = 0;
            tab = null;
            mesh.visible = true;
            draw();
        },
        hide() { mesh.visible = false; },
        redraw() { if (mesh.visible) draw(); },
        // What is at this place, in meters from the top left corner: an id, or null.
        at(x, y) {
            const spot = spots.find(s => x * PIXELS >= s.x && x * PIXELS <= s.x + s.w && y * PIXELS >= s.y && y * PIXELS <= s.y + s.h);
            return spot ? spot.id : null;
        },
        light(ids) {
            const next = ids.filter(id => spots.some(s => s.id === id));
            if (next.join() === lit.join()) return;
            lit = next;
            if (mesh.visible) draw();
        },
        press(id) {
            const spot = mesh.visible && spots.find(s => s.id === id);
            if (!spot) return false;
            spot.act();
            if (mesh.visible) draw();
            return true;
        },
        // For tests: where something is, in the world.
        center(id) {
            const s = spots.find(s => s.id === id);
            return s && mesh.localToWorld(new THREE.Vector3((s.x + s.w / 2 - W / 2) / PIXELS, (H / 2 - s.y - s.h / 2) / PIXELS, 0));
        }
    };
}
