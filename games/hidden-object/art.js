// art.js — the 34 things to find, the attic they float in, and the icons. All
// drawn here by AI as stand-ins until Yev's own pieces (docs/planning/readiness.md,
// p2-60). Colors: docs/planning/art-direction.md.

const LINE = '#3a1030', CREAM = '#fff6e6', SAND = '#ffe3b8', GOLD = '#ffd166', PEACH = '#ffb074', CORAL = '#ff8570',
    ROSE = '#ff5570', BERRY = '#9c2850', MINT = '#6ff5d0', TEAL = '#2a9d9a', VIOLET = '#7a5fd0', DEEP = '#4a3390',
    SKY = '#58b1f0', LEAF = '#4fae6a', BROWN = '#a8683c', GRAY = '#a9a6cf';

// Shapes with the line around them, and plain ones for the parts inside.
const p = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const c = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const e = (x, y, rx, ry, fill) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const r = (x, y, w, h, round, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${round}" fill="${fill}"/>`;
const flat = inner => `<g stroke="none">${inner}</g>`;
const line = (d, color = LINE, width = 3) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const eyes = (x1, x2, y, size = 2.6) => flat(c(x1, y, size, LINE) + c(x2, y, size, LINE));
const star = (x, y, big, small, points = 5) => Array.from({ length: points * 2 }, (_, i) => {
    const turn = -Math.PI / 2 + i * Math.PI / points, far = i % 2 ? small : big;
    return `${i ? 'L' : 'M'}${(x + Math.cos(turn) * far).toFixed(1)},${(y + Math.sin(turn) * far).toFixed(1)}`;
}).join('') + 'Z';

// Each is drawn in a square from -32 to 32.
const DRAWINGS = {
    'Key': p('M-3,-3 L24,-3 L24,11 L17,11 L17,4 L11,4 L11,9 L4,9 L4,4 L-3,4Z', GOLD) + c(-14, 0, 14, GOLD) + c(-15, 0, 5, DEEP),
    'Star': p(star(0, 2, 28, 13), GOLD) + flat(p('M-6,-6 L-2,-15 L0,-9Z', CREAM)),
    'Apple': p('M0,-12 C-10,-20 -27,-14 -25,5 C-24,20 -10,30 0,24 C10,30 24,20 25,5 C27,-14 10,-20 0,-12Z', ROSE) + line('M0,-12 C0,-19 2,-24 6,-27', LINE, 4)
        + p('M4,-19 C10,-29 20,-27 22,-24 C18,-16 10,-15 4,-19Z', LEAF) + flat(e(-14, -2, 4, 7, '#ffb3bf')),
    'Balloon': line('M0,14 C-6,20 6,25 0,31', LINE, 3) + p('M-4,17 L0,11 L4,17Z', BERRY) + e(0, -8, 19, 22, ROSE) + flat(e(-7, -15, 4, 7, '#ffb3bf')),
    'Diamond': p('M-26,-8 L-14,-22 L14,-22 L26,-8 L0,25Z', MINT) + flat(p('M-10,-8 L0,22 L10,-8Z', CREAM)) + line('M-26,-8 L26,-8 M-14,-22 L-10,-8 L0,-22 L10,-8 L14,-22', LINE, 2.5),
    'Books': r(-25, 9, 50, 14, 3, ROSE) + r(-21, -5, 44, 14, 3, TEAL) + r(-24, -19, 42, 14, 3, GOLD)
        + flat(r(-12, 14, 28, 4, 1, CREAM) + r(-10, 0, 24, 4, 1, CREAM) + r(-13, -14, 22, 4, 1, CREAM)),
    'Clock': line('M-14,18 L-20,27 M14,18 L20,27', LINE, 5) + c(-17, -18, 8, CORAL) + c(17, -18, 8, CORAL) + c(0, 2, 23, CORAL) + c(0, 2, 16, CREAM) + line('M0,-8 L0,3 L8,7', LINE, 3.5),
    'Mushroom': p('M-9,2 L9,2 L12,25 C6,29 -6,29 -12,25Z', SAND) + p('M-28,5 C-27,-32 27,-32 28,5 C14,9 -14,9 -28,5Z', ROSE)
        + flat(c(-11, -9, 5, CREAM) + c(7, -14, 6, CREAM) + c(18, -3, 4, CREAM)),
    'Rainbow': p('M-29,18 C-29,-28 29,-28 29,18 L10,18 C10,-3 -10,-3 -10,18Z', ROSE)
        + `<g fill="none" stroke-width="5"><path d="M-21,17 C-21,-16 21,-16 21,17" stroke="${GOLD}"/><path d="M-15.5,17 C-15.5,-8 15.5,-8 15.5,17" stroke="${SKY}"/></g>`
        + p('M-30,20 a7,7 0 0 1 6,-10 a8,8 0 0 1 14,1 a6,6 0 0 1 3,11 L-26,24Z', CREAM) + p('M30,20 a7,7 0 0 0 -6,-10 a8,8 0 0 0 -14,1 a6,6 0 0 0 -3,11 L26,24Z', CREAM),
    'Lightbulb': p('M-9,13 C-10,6 -20,2 -20,-9 C-20,-34 20,-34 20,-9 C20,2 10,6 9,13Z', GOLD) + r(-9, 13, 18, 12, 3, GRAY) + line('M-9,19 L9,19', LINE, 2.5) + line('M-6,12 L-6,-6 L0,0 L6,-6 L6,12', '#c97a2a', 2.5) + flat(e(-11, -14, 3, 5, CREAM)),
    'Soccer Ball': c(0, 0, 25, CREAM) + flat(p(star(0, 0, 9, 7.3), LINE) + p('M-8,-24 L8,-24 L4,-17 L-4,-17Z', LINE) + p('M23,-9 L25,4 L17,1 L16,-5Z', LINE) + p('M-23,-9 L-25,4 L-17,1 L-16,-5Z', LINE) + p('M9,22 L18,16 L13,12 L7,15Z', LINE) + p('M-9,22 L-18,16 L-13,12 L-7,15Z', LINE))
        + line('M0,-9 L0,-17 M8,-3 L16,-3 M-8,-3 L-16,-3 M5,7 L9,13 M-5,7 L-9,13', LINE, 2.5),
    'Gift Box': r(-22, -4, 44, 28, 3, TEAL) + r(-26, -13, 52, 12, 3, '#3fbdb4') + flat(r(-5, -12, 10, 35, 0, GOLD)) + p('M0,-13 C-22,-34 -24,-8 0,-13 C24,-8 22,-34 0,-13Z', GOLD),
    'Pizza': p('M-26,-14 C-10,-26 10,-26 26,-14 L0,28Z', GOLD) + p('M-29,-13 C-12,-30 12,-30 29,-13 L24,-7 C10,-19 -10,-19 -24,-7Z', BROWN) + flat(c(-8, -5, 5, ROSE) + c(9, -4, 5, ROSE) + c(0, 10, 5, ROSE) + r(-1, -9, 4, 4, 1, LEAF)),
    'Rocket': p('M-6,18 L0,31 L6,18Z', PEACH) + p('M-11,4 L-22,18 L-11,19Z', ROSE) + p('M11,4 L22,18 L11,19Z', ROSE) + p('M-11,19 C-15,-6 -8,-22 0,-30 C8,-22 15,-6 11,19Z', CREAM) + p('M-8,-15 C-6,-22 -3,-27 0,-30 C3,-27 6,-22 8,-15Z', ROSE) + c(0, -4, 5.5, SKY),
    'Glasses': line('M-26,-4 L-30,-12 M26,-4 L30,-12', LINE, 4) + c(-14, 3, 12, SKY) + c(14, 3, 12, SKY) + line('M-3,0 C-1,-3 1,-3 3,0', LINE, 4) + flat(p('M-20,2 L-13,-5 L-10,-5 L-19,5Z', CREAM) + p('M8,2 L15,-5 L18,-5 L9,5Z', CREAM)),
    'Camera': p('M-12,-14 L-8,-22 L8,-22 L12,-14Z', DEEP) + r(-27, -15, 54, 36, 6, VIOLET) + c(0, 4, 13, CREAM) + c(0, 4, 8, DEEP) + flat(c(-3, 1, 2.6, MINT) + r(16, -10, 7, 5, 1.5, GOLD)),
    'Trophy': line('M-15,-18 C-31,-20 -27,2 -11,2 M15,-18 C31,-20 27,2 11,2', LINE, 9) + line('M-15,-18 C-31,-20 -27,2 -11,2 M15,-18 C31,-20 27,2 11,2', GOLD, 4)
        + r(-4, 8, 8, 12, 0, PEACH) + r(-14, 18, 28, 9, 3, BERRY) + p('M-17,-25 L17,-25 C17,-2 10,10 0,10 C-10,10 -17,-2 -17,-25Z', GOLD) + flat(p(star(0, -10, 7, 3.2), CREAM)),
    'Paint Palette': p('M-2,-23 C-20,-23 -29,-10 -28,3 C-27,16 -15,25 -2,23 C6,21 -1,12 5,7 C12,2 24,11 28,-1 C31,-13 16,-23 -2,-23Z', SAND) + flat(c(-13, -9, 5, ROSE) + c(1, -14, 5, GOLD) + c(15, -8, 5, MINT) + c(-17, 5, 5, SKY)),
    'Microscope': r(-20, 21, 40, 7, 3, DEEP) + line('M6,-10 C24,-6 24,18 4,22', LINE, 10) + line('M6,-10 C24,-6 24,18 4,22', VIOLET, 5) + r(-18, 10, 22, 6, 2, GRAY) + `<g transform="rotate(-24)">${r(-6, -28, 12, 8, 2, DEEP) + r(-8, -21, 16, 24, 3, SKY) + r(-5, 3, 10, 6, 1, DEEP)}</g>`,
    'Anchor': line('M0,-14 L0,24 M-24,6 C-22,22 -10,26 0,26 C10,26 22,22 24,6', LINE, 11) + line('M0,-14 L0,24 M-24,6 C-22,22 -10,26 0,26 C10,26 22,22 24,6', SKY, 5) + line('M-12,-7 L12,-7', LINE, 11) + line('M-12,-7 L12,-7', SKY, 5) + c(0, -21, 7, SKY) + c(0, -21, 2.5, DEEP),
    'Alien': p('M0,-27 C-26,-27 -27,-4 -17,10 C-10,20 -5,26 0,26 C5,26 10,20 17,10 C27,-4 26,-27 0,-27Z', '#8fe07a') + flat(`<ellipse cx="-10" cy="-3" rx="5" ry="8.5" transform="rotate(-28 -10 -3)" fill="${LINE}"/><ellipse cx="10" cy="-3" rx="5" ry="8.5" transform="rotate(28 10 -3)" fill="${LINE}"/>` + c(-8, -6, 1.8, CREAM) + c(11, -6, 1.8, CREAM)) + line('M-4,14 C-1,17 1,17 4,14', LINE, 2.5),
    'Robot': line('M0,-18 L0,-25', LINE, 3) + c(0, -27, 3.5, ROSE) + r(-29, -5, 8, 14, 3, CORAL) + r(21, -5, 8, 14, 3, CORAL) + r(-22, -18, 44, 40, 7, GRAY) + r(-16, -10, 32, 14, 6, DEEP) + flat(c(-7, -3, 3.6, MINT) + c(7, -3, 3.6, MINT)) + line('M-10,13 L10,13 M-4,10 L-4,16 M4,10 L4,16', LINE, 2.5),
    'Ghost': p('M-20,26 L-20,-4 C-20,-34 20,-34 20,-4 L20,26 L12,19 L6,26 L0,19 L-6,26 L-12,19Z', CREAM) + eyes(-7, 7, -7, 3.6) + flat(e(0, 3, 3.5, 4.5, LINE) + e(-13, 0, 3, 2, '#ffb3bf') + e(13, 0, 3, 2, '#ffb3bf')),
    'Cactus': line('M-9,4 L-19,4 L-19,-9 M9,-1 L19,-1 L19,-14', LINE, 13) + line('M-9,4 L-19,4 L-19,-9 M9,-1 L19,-1 L19,-14', LEAF, 7) + p('M-10,14 L-10,-18 C-10,-32 10,-32 10,-18 L10,14Z', LEAF) + p('M-16,12 L16,12 L12,28 L-12,28Z', CORAL) + line('M-3,-18 L-3,-12 M4,-8 L4,-2 M-4,0 L-4,6', CREAM, 2.5) + flat(p(star(0, -26, 6, 3), ROSE)),
    'Pineapple': p('M0,-10 L-15,-20 L-7,-20 L-10,-31 L0,-23 L10,-31 L7,-20 L15,-20Z', LEAF) + e(0, 9, 16, 19, GOLD) + line('M-13,0 L8,24 M-5,-8 L15,14 M13,0 L-8,24 M5,-8 L-15,14', '#c97a2a', 2),
    'Unicorn': p('M12,-12 L24,-31 L20,-8Z', GOLD) + p('M-13,27 C-14,12 -14,0 -6,-10 L-6,-21 L3,-14 C14,-14 20,-4 25,6 C28,13 20,18 14,14 C8,11 6,12 6,17 L8,27Z', CREAM) + p('M-6,-20 C-20,-18 -26,-4 -22,6 C-26,12 -25,22 -21,27 L-12,27 C-14,12 -13,0 -4,-11Z', VIOLET) + flat(c(9, -2, 2.6, LINE) + c(20, 9, 1.5, LINE) + p('M-19,-3 C-15,-11 -11,-14 -7,-16 C-13,-8 -16,0 -17,8Z', '#ffa8d0')),
    'Bicycle': `<g fill="none" stroke="${LINE}" stroke-width="4">` + `<circle cx="-17" cy="10" r="12"/><circle cx="17" cy="10" r="12"/></g>` + `<g fill="none"><path d="M-17,10 L-8,-9 L10,-9 L1,10Z M1,10 L-8,-9 M17,10 L9,-15" stroke="${LINE}" stroke-width="7"/><path d="M-17,10 L-8,-9 L10,-9 L1,10Z M1,10 L-8,-9 M17,10 L9,-15" stroke="${ROSE}" stroke-width="3"/></g>` + line('M9,-15 L18,-19', LINE, 4) + line('M-14,-14 L-3,-14', LINE, 5) + flat(c(-17, 10, 2.5, LINE) + c(17, 10, 2.5, LINE)),
    'Tent': p('M0,-21 L29,23 L-29,23Z', PEACH) + p('M0,-21 L10,23 L-10,23Z', DEEP) + p('M0,-21 L-13,23 L-21,23Z', CORAL) + line('M0,-21 L0,-29', LINE, 3) + p('M0,-29 L11,-25 L0,-21Z', MINT),
    'Maple Leaf': line('M0,14 L0,29', LINE, 4) + p('M0,-29 L6,-17 L14,-22 L12,-8 L22,-14 L23,-6 L30,-4 L19,8 L21,14 L3,14 L0,18 L-3,14 L-21,14 L-19,8 L-30,-4 L-23,-6 L-22,-14 L-12,-8 L-14,-22 L-6,-17Z', CORAL) + line('M0,14 L0,-14 M0,8 L-14,-2 M0,8 L14,-2', BERRY, 2.5),
    'Fire': p('M1,-30 C6,-16 22,-9 21,9 C20,22 11,28 0,28 C-11,28 -21,21 -21,8 C-21,-1 -16,-6 -13,-14 C-9,-10 -7,-7 -6,-3 C1,-10 4,-19 1,-30Z', CORAL) + flat(p('M1,-6 C4,4 13,7 12,15 C11,22 6,25 0,25 C-7,25 -12,20 -11,13 C-10,9 -8,7 -7,4 C-5,6 -4,7 -3,9 C1,5 2,0 1,-6Z', GOLD)),
    'Water Wave': p('M-29,24 C-29,-10 -10,-28 11,-22 C24,-18 27,-4 18,1 C19,-9 9,-12 4,-5 C-2,5 9,17 29,14 L29,24Z', SKY) + flat(p('M-23,17 C-20,-6 -7,-20 9,-18 C-7,-14 -15,0 -14,18Z', '#a5d9fa')) + line('M11,-22 C24,-18 27,-4 18,1', CREAM, 3),
    'Snail': p('M-28,24 C-30,14 -24,13 -20,13 L14,13 C17,4 17,-4 19,-8 C24,-13 30,-7 28,0 C26,14 22,24 12,24Z', SAND) + line('M20,-10 L17,-20 M26,-9 L28,-19', LINE, 3) + flat(c(17, -21, 2.8, LINE) + c(28, -20, 2.8, LINE)) + c(-6, 1, 18, VIOLET) + line('M-6,1 C-2,-4 5,1 1,7 C-4,13 -15,8 -14,-1 C-13,-10 -3,-13 4,-9', LINE, 3) + flat(c(24, 1, 1.8, LINE)),
    'Butterfly': p('M0,-4 C-8,-26 -30,-24 -28,-8 C-27,0 -18,4 -10,4 C-20,8 -22,22 -13,23 C-5,24 -1,12 0,6 C1,12 5,24 13,23 C22,22 20,8 10,4 C18,4 27,0 28,-8 C30,-24 8,-26 0,-4Z', PEACH) + flat(c(-18, -10, 4.5, VIOLET) + c(18, -10, 4.5, VIOLET) + c(-12, 14, 3.5, ROSE) + c(12, 14, 3.5, ROSE)) + r(-3, -10, 6, 25, 3, DEEP) + line('M-1,-10 L-7,-20 M1,-10 L7,-20', LINE, 2.5),
    'Ladybug': line('M-6,-20 L-11,-28 M6,-20 L11,-28', LINE, 3) + c(0, -14, 10, LINE) + c(0, 5, 22, ROSE) + line('M0,-16 L0,27', LINE, 3) + flat(c(-10, -2, 4, LINE) + c(10, -2, 4, LINE) + c(-10, 12, 4, LINE) + c(10, 12, 4, LINE) + c(-4, -17, 2, CREAM) + c(4, -17, 2, CREAM))
};

export const svgOf = name => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-34 -34 68 68" width="136" height="136"><g stroke="${LINE}" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">${DRAWINGS[name]}</g></svg>`;

const pictures = new Map();
export const pictureUrl = name => 'data:image/svg+xml,' + encodeURIComponent(svgOf(name));

/** Loads every drawing. Resolves when all of them can go on the canvas. */
export const picturesReady = typeof Image === 'undefined' ? Promise.resolve() : Promise.all(Object.keys(DRAWINGS).map(name => new Promise(done => {
    const image = new Image();
    image.onload = image.onerror = done;
    image.src = pictureUrl(name);
    pictures.set(name, image);
})));

// Drawn once at the size it is shown, because an SVG is slow to draw every frame.
const sprites = new Map();
export function sprite(name, px) {
    const size = Math.max(1, Math.round(px)), key = name + size;
    if (!sprites.has(key)) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        canvas.getContext('2d').drawImage(pictures.get(name), 0, 0, size, size);
        sprites.set(key, canvas);
    }
    return sprites.get(key);
}
export const forgetSprites = () => sprites.clear();

/** The attic: a round window, its light on the floor boards, and quiet wallpaper. */
function paintAttic(ctx, w, h, dark) {
    const wall = ctx.createLinearGradient(0, 0, 0, h);
    for (const [at, color] of dark ? [[0, '#3f2d86'], [1, '#5b3fa8']] : [[0, '#d3e9ff'], [1, '#eef7ff']]) wall.addColorStop(at, color);
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, h);
    const unit = Math.min(w, h), floor = h * 0.8, faint = dark ? 'rgba(255,255,255,0.04)' : 'rgba(74,51,144,0.05)';

    ctx.fillStyle = faint;
    const gap = Math.max(56, unit * 0.15);
    for (let row = 0; row * gap * 0.8 < floor; row++) for (let x = (row % 2) * gap / 2; x < w + gap; x += gap) {
        ctx.beginPath();
        const y = row * gap * 0.8 + gap * 0.3, s = gap * 0.1;
        ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s);
        ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s);
        ctx.fill();
    }

    const wx = w * 0.5, wy = h * 0.27, wr = unit * 0.21;
    ctx.fillStyle = dark ? '#33226e' : '#b4d3f2';
    ctx.beginPath(); ctx.arc(wx, wy, wr * 1.14, 0, 7); ctx.fill();
    const sky = ctx.createLinearGradient(0, wy - wr, 0, wy + wr);
    for (const [at, color] of dark ? [[0, '#2b1a59'], [1, '#6a55c0']] : [[0, '#8fcbf6'], [1, '#e4f5ff']]) sky.addColorStop(at, color);
    ctx.fillStyle = sky;
    ctx.beginPath(); ctx.arc(wx, wy, wr, 0, 7); ctx.fill();
    ctx.fillStyle = dark ? 'rgba(255,240,214,0.5)' : 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(wx + wr * 0.35, wy - wr * 0.3, wr * 0.26, 0, 7); ctx.fill();
    ctx.strokeStyle = dark ? '#33226e' : '#b4d3f2'; ctx.lineWidth = wr * 0.12;
    ctx.beginPath(); ctx.moveTo(wx, wy - wr); ctx.lineTo(wx, wy + wr); ctx.moveTo(wx - wr, wy); ctx.lineTo(wx + wr, wy); ctx.stroke();

    ctx.fillStyle = dark ? '#46318f' : '#c5dcf4';
    ctx.fillRect(0, floor, w, h - floor);
    ctx.fillStyle = dark ? '#33226e' : '#aecbe9';
    ctx.fillRect(0, floor, w, Math.max(3, unit * 0.012));
    ctx.strokeStyle = faint; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = -8; i <= 8; i++) { ctx.moveTo(w / 2 + i * w * 0.09, floor); ctx.lineTo(w / 2 + i * w * 0.2, h); }
    ctx.stroke();
    ctx.fillStyle = dark ? 'rgba(201,194,255,0.07)' : 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.moveTo(wx - wr * 0.8, wy); ctx.lineTo(wx + wr * 0.8, wy); ctx.lineTo(wx + wr * 2.1, h); ctx.lineTo(wx - wr * 2.1, h); ctx.fill();
}

// The other rooms of the house, quieter than the things in front of them. Each has
// its colors for dark and light: wall top, wall bottom, shape, inner shape, floor, and glow.
const HOUSE = {
    bedroom: { dark: ['#2c3a86', '#4a58b0', '#25306e', '#394798', '#2c3878', '#ffe9b0'], light: ['#dfe6ff', '#f5f7ff', '#bccaf2', '#d2dcfa', '#cdd8f6', '#fff3c4'] },
    kitchen: { dark: ['#6a3a68', '#94557c', '#562c58', '#7c4470', '#5a2f5c', '#ffd9a0'], light: ['#ffe9dc', '#fff6ee', '#f3cdb8', '#fbdfd0', '#f5d6c4', '#ffffff'] },
    cellar: { dark: ['#2a2a4c', '#43446e', '#222242', '#363760', '#24244a', '#ffc27a'], light: ['#d9dbe8', '#eceef6', '#bfc3d8', '#cfd2e2', '#c6cadc', '#fff0d0'] },
    greenhouse: { dark: ['#1d5a66', '#32808a', '#17464f', '#276a74', '#1c4c50', '#bff5e0'], light: ['#d4f5ee', '#effcf6', '#a9ddcf', '#c4ebdf', '#b9e2d0', '#ffffff'] },
    garden: { dark: ['#2b2f78', '#7a62b4', '#2a5a62', '#37747a', '#245058', '#ffe9b0'], light: ['#a9dcfa', '#e9f8ff', '#a8d99a', '#c2e8b4', '#9fd292', '#fff6c8'] }
};

const PAINT = {
    // Curtains around a tall window with the moon in it, and a bed.
    bedroom({ ctx, box, disc, w, h, u, shape, inner, glow }) {
        box(w / 2 - u * 0.2, h * 0.08, u * 0.4, h * 0.4, shape, u * 0.2);
        box(w / 2 - u * 0.17, h * 0.095, u * 0.34, h * 0.37, inner, u * 0.17);
        disc(w / 2 + u * 0.06, h * 0.2, u * 0.05, glow);
        for (const side of [-1, 1]) {
            ctx.fillStyle = shape;
            ctx.beginPath(); ctx.moveTo(w / 2 + side * u * 0.12, h * 0.05); ctx.quadraticCurveTo(w / 2 + side * u * 0.2, h * 0.3, w / 2 + side * u * 0.34, h * 0.52);
            ctx.lineTo(w / 2 + side * u * 0.4, h * 0.05); ctx.fill();
        }
        box(w / 2 - u * 0.36, h * 0.66, u * 0.72, h * 0.2, shape, u * 0.06);
        box(w / 2 - u * 0.4, h * 0.76, u * 0.8, h * 0.17, inner, u * 0.05);
        for (const side of [-1, 1]) box(w / 2 + side * u * 0.17 - u * 0.12, h * 0.7, u * 0.24, h * 0.08, shape, u * 0.03);
    },
    // Tiles, a shelf of cups, and a stove.
    kitchen({ ctx, box, disc, w, h, u, shape, inner }) {
        const tile = Math.max(44, u * 0.12);
        ctx.strokeStyle = inner; ctx.lineWidth = 2; ctx.beginPath();
        for (let x = (w / 2) % tile; x < w; x += tile) { ctx.moveTo(x, h * 0.36); ctx.lineTo(x, h * 0.8); }
        for (let y = h * 0.36; y < h * 0.8; y += tile) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
        ctx.stroke();
        box(w / 2 - u * 0.42, h * 0.27, u * 0.84, u * 0.025, shape, 4);
        for (let i = -2; i <= 2; i++) {
            const x = w / 2 + i * u * 0.17, wide = u * (i % 2 ? 0.09 : 0.11);
            box(x - wide / 2, h * 0.27 - wide, wide, wide, i % 2 ? shape : inner, u * 0.02);
            if (i % 2) { ctx.strokeStyle = shape; ctx.lineWidth = u * 0.014; ctx.beginPath(); ctx.arc(x + wide * 0.55, h * 0.27 - wide * 0.55, wide * 0.25, 0, 7); ctx.stroke(); }
        }
        box(w / 2 - u * 0.24, h * 0.6, u * 0.48, h * 0.27, shape, u * 0.03);
        box(w / 2 - u * 0.17, h * 0.7, u * 0.34, h * 0.13, inner, u * 0.03);
        for (let i = -1; i <= 1; i++) disc(w / 2 + i * u * 0.12, h * 0.65, u * 0.022, inner);
    },
    // Bricks, an arch, and barrels on their sides.
    cellar({ ctx, box, disc, w, h, u, shape, inner, glow }) {
        const brick = Math.max(54, u * 0.15), tall = brick * 0.45;
        for (let row = 0; row * tall < h * 0.8; row++) for (let i = -1; i * brick < w; i++) if ((row * 7 + i * 5) % 4 === 0) box(i * brick + (row % 2) * brick / 2 + 3, row * tall + 3, brick - 6, tall - 6, inner, 5);
        ctx.fillStyle = shape;
        ctx.beginPath(); ctx.arc(w / 2, h * 0.36, u * 0.24, Math.PI, 0); ctx.lineTo(w / 2 + u * 0.24, h * 0.8); ctx.lineTo(w / 2 - u * 0.24, h * 0.8); ctx.fill();
        ctx.globalAlpha = 0.25; disc(w / 2, h * 0.38, u * 0.13, glow); ctx.globalAlpha = 1;
        disc(w / 2, h * 0.38, u * 0.035, glow);
        for (const [x, y] of [[-0.3, 0.8], [0.3, 0.8], [-0.12, 0.84], [0.12, 0.84]]) {
            disc(w / 2 + x * u, h * y, u * 0.1, shape); disc(w / 2 + x * u, h * y, u * 0.078, inner); disc(w / 2 + x * u, h * y, u * 0.016, shape);
        }
    },
    // Panes of glass and big leaves.
    greenhouse({ ctx, box, w, h, u, shape, inner }) {
        const pane = Math.max(70, u * 0.24);
        for (let x = w / 2 % pane - pane; x < w; x += pane) box(x - 3, 0, 6, h * 0.8, inner);
        for (let y = pane * 0.6; y < h * 0.8; y += pane) box(0, y - 3, w, 6, inner);
        const leaf = (x, y, long, turn, color) => {
            ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.fillStyle = color;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(long * 0.32, -long * 0.5, 0, -long); ctx.quadraticCurveTo(-long * 0.32, -long * 0.5, 0, 0); ctx.fill();
            ctx.restore();
        };
        for (const x of [0.06, 0.94, 0.5]) {
            const far = x === 0.5 ? 0.7 : 1;
            [-1, -0.5, 0, 0.5, 1].forEach((turn, i) => leaf(w * x, h * 0.84, u * 0.42 * far * (1 - Math.abs(turn) * 0.2), turn, i % 2 ? inner : shape));
            box(w * x - u * 0.09 * far, h * 0.82, u * 0.18 * far, u * 0.14 * far, shape, u * 0.02);
        }
    },
    // Hills, a tree, a fence and its open gate.
    garden({ ctx, box, disc, w, h, u, shape, inner, floor, glow }) {
        disc(w * 0.78, h * 0.15, u * 0.075, glow);
        for (const [x, y, r, color] of [[0.2, 1.02, 0.62, inner], [0.85, 1.08, 0.66, inner]]) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(w * x, h * y, w * r, h * 0.52, 0, 0, 7); ctx.fill(); }
        box(w * 0.2 - u * 0.03, h * 0.45, u * 0.06, h * 0.4, shape);
        for (const [x, y, r] of [[-0.1, 0.42, 0.12], [0.1, 0.42, 0.12], [0, 0.32, 0.15]]) disc(w * 0.2 + x * u, h * y, u * r, shape);
        for (let x = u * 0.04; x < w; x += u * 0.1) if (Math.abs(x - w / 2) > u * 0.14) {
            box(x - u * 0.022, h * 0.68, u * 0.044, h * 0.16, shape, u * 0.02);
        }
        for (const y of [0.72, 0.78]) { box(0, h * y, w / 2 - u * 0.13, u * 0.018, shape); box(w / 2 + u * 0.13, h * y, w / 2, u * 0.018, shape); }
        ctx.fillStyle = inner;
        ctx.beginPath(); ctx.moveTo(w / 2 - u * 0.07, h * 0.82); ctx.lineTo(w / 2 + u * 0.07, h * 0.82); ctx.lineTo(w / 2 + u * 0.24, h); ctx.lineTo(w / 2 - u * 0.24, h); ctx.fill();
    }
};

/** What is behind the things: one of the six rooms. */
export function paintRoom(ctx, w, h, dark, name = 'attic') {
    if (!HOUSE[name]) return paintAttic(ctx, w, h, dark);
    const [top, bottom, shape, inner, floor, glow] = HOUSE[name][dark ? 'dark' : 'light'];
    const wall = ctx.createLinearGradient(0, 0, 0, h);
    wall.addColorStop(0, top); wall.addColorStop(1, bottom);
    ctx.fillStyle = wall; ctx.fillRect(0, 0, w, h);
    const box = (x, y, wide, tall, color, round = 0) => {
        const r = Math.min(round, wide / 2, tall / 2);
        ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x + r, y);
        ctx.arcTo(x + wide, y, x + wide, y + tall, r); ctx.arcTo(x + wide, y + tall, x, y + tall, r);
        ctx.arcTo(x, y + tall, x, y, r); ctx.arcTo(x, y, x + wide, y, r); ctx.fill();
    };
    const disc = (x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
    const on = { ctx, box, disc, w, h, u: Math.min(w, h * 0.9), shape, inner, floor, glow };
    if (name === 'garden') { PAINT.garden(on); return; }
    box(0, h * 0.8, w, h * 0.2, floor);
    PAINT[name](on);
}

const icon = inner => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const SPEAKER = '<path fill="currentColor" d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>';
export const ICONS = {
    soundOn: icon(SPEAKER + '<path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.3 6.5a8 8 0 0 1 0 11"/>'),
    soundOff: icon(SPEAKER + '<path d="m16 9.5 5 5M21 9.5l-5 5"/>'),
    leave: icon('<path d="m6 6 12 12M18 6 6 18"/>'),
    hint: icon('<path d="M9 17.5c0-2.5-3.5-4-3.5-8a6.5 6.5 0 0 1 13 0c0 4-3.5 5.5-3.5 8zM9.5 21h5"/>')
};
/** What can be taken along between rooms. */
export const PERK_ICONS = {
    time: icon('<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.5l3.5 2"/>'),
    hints: ICONS.hint,
    tidy: icon('<path d="M4 10h16v10H4zM3 6h18v4H3zM10 14h4"/>'),
    steady: icon('<path d="M9 11V5.5a1.7 1.7 0 0 1 3.4 0V10l4.6 1.2c1.3.3 2 1.3 1.8 2.6l-.8 4.2c-.3 1.6-1.4 2.5-3 2.5h-3.5c-1.2 0-2-.4-2.7-1.4L5 14.5c-1-1.6 1-3 2.3-1.7z"/>')
};
