// Black Hole in One — every picture in the game, drawn in code.
// Functions take a 2D context already in world units; the same ones draw the
// small pictures in the menus (picture()). Colors: docs/planning/art-direction.md
'use strict';

import { COMET_R, PALETTES } from './constants.js';

const LINE = '#3a1030';
const CREAM = '#fff6e6';
const GOLD = '#ffd166';
const MINT = '#6ff5d0';
const CORAL = '#ff8570';
const ROSE = '#ff5570';
export const POWER = [MINT, GOLD, CORAL];
export const powerColor = p => POWER[p < 0.55 ? 0 : p < 0.85 ? 1 : 2];

const TAU = Math.PI * 2;

function disc(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
}

function inked(ctx, fill, width) {
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = LINE;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.stroke();
}

function star(ctx, x, y, r, points = 4, waist = 0.4, turn = -Math.PI / 2) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
        const a = turn + i * Math.PI / points, d = i % 2 ? r * waist : r;
        ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
}

function bolt(ctx, x, y, r) {
    ctx.beginPath();
    for (const [px, py] of [[0.25, -0.75], [-0.5, 0.12], [-0.06, 0.12], [-0.25, 0.75], [0.5, -0.12], [0.06, -0.12]]) {
        ctx.lineTo(x + px * r, y + py * r);
    }
    ctx.closePath();
}

/* ============================== SKY ============================== */

// Three still layers, painted once per screen size and slid at different speeds.
export function paintSky(w, h) {
    const layer = paint => {
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(w));
        cv.height = Math.max(1, Math.round(h));
        paint(cv.getContext('2d'));
        return cv;
    };
    const u = Math.sqrt(w * h) / 600;
    const back = layer(c => {
        const g = c.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#0e0b2b');
        g.addColorStop(0.55, '#180f38');
        g.addColorStop(1, '#2b1a59');
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
    });
    // Drifting layers repeat, so anything near an edge is painted again across it.
    const tiled = (c, x, y, r, draw) => {
        for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
            if (x + ox + r > 0 && x + ox - r < w && y + oy + r > 0 && y + oy - r < h) draw(c, x + ox, y + oy);
        }
    };
    const clouds = layer(c => {
        for (let i = 0; i < 4; i++) {
            const x = Math.random() * w, y = (i + Math.random() * 0.6) / 4 * h, s = (60 + Math.random() * 50) * u;
            const puffs = Array.from({ length: 6 }, (_, k) => [(k - 2.5) * s * 0.7, Math.random() * s * 0.3, s * (0.42 + 0.3 * Math.sin((k + 0.5) / 6 * Math.PI))]);
            tiled(c, x, y, s * 3, (g, px, py) => {
                g.fillStyle = i % 2 ? '#24184f' : '#2b1a59';
                g.beginPath();
                for (const [dx, dy, r] of puffs) { g.moveTo(px + dx + r, py + dy); g.ellipse(px + dx, py + dy, r, r * 0.55, 0, 0, TAU); }
                g.fill();
            });
        }
    });
    const stars = layer(c => {
        const n = Math.round(w * h / 5200 / (u * u) * 0.9);
        for (let i = 0; i < n; i++) {
            const x = Math.random() * w, y = Math.random() * h;
            const big = i % 9 === 0, r = (big ? 4.5 : 0.8 + Math.random() * 1.1) * u;
            tiled(c, x, y, r, (g, px, py) => {
                g.globalAlpha = big ? 0.75 : 0.35 + (i % 5) * 0.11;
                g.fillStyle = i % 4 ? '#ffe3b8' : '#a5d9fa';
                if (big) star(g, px, py, r, 4, 0.28); else disc(g, px, py, r);
                g.fill();
            });
        }
    });
    return [[back, 0], [clouds, 0.05], [stars, 0.14]];
}

// `vw`,`vh` are the view in world units, camX/camY where it looks.
export function drawSky(ctx, sky, vw, vh, camX, camY) {
    for (const [cv, speed] of sky) {
        if (!speed) { ctx.drawImage(cv, 0, 0, vw, vh); continue; }
        const x = -(((camX * speed) % vw) + vw) % vw, y = -(((camY * speed) % vh) + vh) % vh;
        for (const ox of [0, vw]) for (const oy of [0, vh]) {
            if (x + ox < vw && y + oy < vh) ctx.drawImage(cv, x + ox, y + oy, vw, vh);
        }
    }
}

/* ============================== PLANETS ============================== */

// Saved and shared maps carry the colors they were made with, so the look goes by name.
const LOOKS = Object.fromEntries(PALETTES.map(p => [p.name, p]));
export const lookOf = pal => LOOKS[pal && pal.name] || pal || PALETTES[0];

const PATTERNS = {
    // wide bands
    teal(c, r) {
        for (const y of [-0.42, 0.12, 0.62]) {
            c.beginPath();
            c.moveTo(-r * 1.1, y * r);
            c.bezierCurveTo(-r * 0.4, (y + 0.24) * r, r * 0.3, (y - 0.26) * r, r * 1.1, (y + 0.04) * r);
            c.stroke();
        }
    },
    // craters
    rust(c, r) {
        for (const [x, y, s] of [[0.35, -0.3, 0.26], [-0.32, 0.28, 0.2], [0.3, 0.45, 0.13], [-0.4, -0.38, 0.12]]) {
            disc(c, x * r, y * r, s * r); c.fill();
        }
    },
    // one great swirl
    violet(c, r) {
        c.beginPath();
        for (let i = 0; i <= 26; i++) {
            const a = i * 0.38, d = r * (0.08 + i * 0.034);
            c.lineTo(Math.cos(a) * d + r * 0.1, Math.sin(a) * d * 0.62);
        }
        c.stroke();
    },
    // dunes
    sand(c, r) {
        for (const [y, w] of [[-0.35, 0.7], [0.05, 1.1], [0.45, 0.85]]) {
            c.beginPath();
            for (let i = 0; i < 3; i++) c.arc((i - 1) * w * r * 0.62, y * r, r * w * 0.31, Math.PI, 0);
            c.stroke();
        }
    },
    // land and sea
    ice(c, r) {
        for (const [x, y, w, h] of [[-0.4, -0.3, 0.42, 0.26], [0.45, 0.12, 0.36, 0.4], [-0.25, 0.55, 0.34, 0.18]]) {
            c.beginPath(); c.ellipse(x * r, y * r, w * r, h * r, 0.3, 0, TAU); c.fill();
        }
    },
};

function ball(ctx, x, y, r, pal, spin) {
    const p = lookOf(pal), light = p.light || CREAM, line = Math.min(Math.max(r * 0.085, 0.4), 1.3);
    disc(ctx, x, y, r);
    ctx.fillStyle = p.base;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.translate(x, y);
    ctx.save();
    ctx.rotate((spin || 0) % 1.2 - 0.6);
    ctx.strokeStyle = ctx.fillStyle = light;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = r * 0.17;
    ctx.lineCap = 'round';
    (PATTERNS[p.name] || PATTERNS.teal)(ctx, r);
    ctx.restore();
    // shade: what is left of the ball outside a circle pushed to the upper left
    ctx.beginPath();
    ctx.rect(-r * 1.1, -r * 1.1, r * 2.2, r * 2.2);
    ctx.arc(-r * 0.26, -r * 0.28, r * 1.06, 0, TAU);
    ctx.fillStyle = p.dark;
    ctx.globalAlpha = 0.75;
    ctx.fill('evenodd');
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = CREAM;
    ctx.lineCap = 'round';
    ctx.lineWidth = r * 0.09;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, Math.PI * 1.08, Math.PI * 1.42);
    ctx.stroke();
    ctx.restore();
    disc(ctx, x, y, r);
    ctx.strokeStyle = LINE;
    ctx.lineWidth = line;
    ctx.stroke();
}

function planetRing(ctx, b, front) {
    const { radius, tilt } = b.ring, w = Math.max(0.8, b.r * 0.13);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(-0.28);
    ctx.scale(1, tilt);
    const [from, to] = front ? [0, Math.PI] : [Math.PI, TAU];
    for (const [color, width] of [[LINE, w + 1], [lookOf(b.pal).light || CREAM, w]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.arc(0, 0, radius, from, to);
        ctx.stroke();
    }
    ctx.restore();
}

export function drawPlanet(ctx, b, moonAt) {
    if (b.ring) planetRing(ctx, b, false);
    ball(ctx, b.x, b.y, b.r, b.pal, b.spin);
    if (b.ring) planetRing(ctx, b, true);
    if (b.refuelStation) {
        ctx.strokeStyle = MINT;
        ctx.lineWidth = 0.55;
        ctx.setLineDash([2.2, 1.6]);
        disc(ctx, b.x, b.y, b.r + 1.7);
        ctx.stroke();
        ctx.setLineDash([]);
        const s = Math.min(b.r * 0.42, 5);
        disc(ctx, b.x, b.y, s);
        inked(ctx, MINT, 0.5);
        bolt(ctx, b.x, b.y, s * 0.95);
        ctx.fillStyle = LINE;
        ctx.fill();
    }
    if (b.moon && moonAt) ball(ctx, moonAt.x, moonAt.y, b.moon.size, b.moon.pal, 0);
}

/* ============================== PLACES ============================== */

export function drawTee(ctx, b, isTown) {
    const { x, y, r } = b;
    if (isTown) {
        for (const [a, s, roof] of [[-0.55, 1, ROSE], [Math.PI + 0.55, 1.1, '#2a9d9a'], [0.25, 0.8, GOLD], [Math.PI - 0.25, 0.8, CORAL]]) {
            ctx.save();
            ctx.translate(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
            ctx.rotate(a + Math.PI / 2);
            ctx.scale(s, s);
            ctx.beginPath(); ctx.rect(-1, -2, 2, 2.4); inked(ctx, '#ffe3b8', 0.35);
            ctx.beginPath(); ctx.moveTo(-1.5, -1.9); ctx.lineTo(0, -3.4); ctx.lineTo(1.5, -1.9); ctx.closePath(); inked(ctx, roof, 0.35);
            ctx.fillStyle = '#ff9a4d';
            ctx.fillRect(-0.4, -1.4, 0.8, 0.8);
            ctx.restore();
        }
    }
    disc(ctx, x, y, r);
    ctx.fillStyle = '#8f7fc4';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#6a58a8';
    for (const [dx, dy, s] of [[-0.35, 0.35, 0.3], [0.42, 0.1, 0.2], [0.1, 0.72, 0.16]]) { disc(ctx, x + dx * r, y + dy * r, s * r); ctx.fill(); }
    ctx.fillStyle = '#2a9d9a';
    ctx.beginPath(); ctx.ellipse(x, y - r * 1.02, r * 1.05, r * 0.62, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = MINT;
    ctx.beginPath(); ctx.ellipse(x, y - r * 1.12, r * 1.05, r * 0.48, 0, 0, TAU); ctx.fill();
    ctx.restore();
    disc(ctx, x, y, r);
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 0.5;
    ctx.stroke();
}

// The cup: a black disc in a tilted ring. Golf's carries a flag; a wild one in
// Explore has a violet ring and none.
export function drawBlackHole(ctx, b, captureR, time, flag) {
    const { x, y, r } = b;
    const [outer, inner, front] = flag ? [CORAL, GOLD, '#ffb074'] : ['#8a63d8', '#a5d9fa', '#c4a6ff'];
    const line = Math.max(0.45, r * 0.06);
    ctx.save();
    ctx.translate(x, y);
    ctx.save();
    ctx.rotate(-0.28);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 2.5, r * 0.92, 0, 0, TAU);
    inked(ctx, outer, line);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 2, r * 0.68, 0, 0, TAU);
    ctx.fillStyle = inner; ctx.fill();
    ctx.restore();
    disc(ctx, 0, 0, r);
    inked(ctx, '#0a0618', line);
    ctx.save();
    ctx.rotate(-0.28);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.5, r * 0.92, 0, 0.12, Math.PI - 0.12);
    ctx.ellipse(0, -r * 0.06, r * 2, r * 0.6, 0, Math.PI - 0.12, 0.12, true);
    ctx.closePath();
    inked(ctx, front, line * 0.8);
    // specks being pulled round it
    ctx.fillStyle = CREAM;
    for (let i = 0; i < 5; i++) {
        const a = time * 1.1 + i * TAU / 5;
        if (Math.sin(a) < -0.2) continue;
        disc(ctx, Math.cos(a) * r * 2.24, Math.sin(a) * r * 0.78, r * 0.07);
        ctx.fill();
    }
    ctx.restore();
    if (flag) {
        ctx.lineCap = 'round';
        for (const [color, width] of [[LINE, r * 0.4], [CREAM, r * 0.2]]) {
            ctx.strokeStyle = color; ctx.lineWidth = width;
            ctx.beginPath(); ctx.moveTo(0, -r * 0.1); ctx.lineTo(0, -r * 3.1); ctx.stroke();
        }
        const wave = Math.sin(time * 2.4) * r * 0.14;
        ctx.beginPath();
        ctx.moveTo(r * 0.12, -r * 3.15);
        ctx.quadraticCurveTo(r * 0.8, -r * 3 + wave, r * 1.6, -r * 2.55 + wave);
        ctx.quadraticCurveTo(r * 0.8, -r * 2.2 + wave, r * 0.12, -r * 2);
        ctx.closePath();
        inked(ctx, MINT, line);
        ctx.lineCap = 'butt';
    }
    ctx.restore();
    ctx.strokeStyle = GOLD;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 0.3;
    ctx.setLineDash([1, 1.4]);
    disc(ctx, x, y, captureR);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
}

/* ============================== THINGS IN THE WAY ============================== */

// A star that pushes: its arrows point away from it.
export function drawPulsar(ctx, b, time) {
    const { x, y, r } = b;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#a5d9fa';
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = r * 0.2;
    const out = (time * 0.7) % 1;
    for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8, d = r * (2 + out * 0.9);
        ctx.save();
        ctx.rotate(a);
        ctx.globalAlpha = 1 - out;
        ctx.beginPath(); ctx.moveTo(d - r * 0.3, -r * 0.36); ctx.lineTo(d, 0); ctx.lineTo(d - r * 0.3, r * 0.36); ctx.stroke();
        ctx.restore();
    }
    ctx.lineCap = 'butt';
    star(ctx, 0, 0, r * 1.65, 8, 0.66);
    inked(ctx, '#58b1f0', 0.5);
    disc(ctx, 0, 0, r * 0.82);
    ctx.fillStyle = CREAM;
    ctx.fill();
    ctx.restore();
}

export function drawMine(ctx, b) {
    const { x, y, r } = b;
    star(ctx, x, y, r * 1.5, 8, 0.6, 0);
    inked(ctx, '#ffe3b8', 0.45);
    disc(ctx, x, y, r);
    inked(ctx, ROSE, 0.45);
    ctx.strokeStyle = CREAM;
    ctx.lineWidth = r * 0.26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.38, y - r * 0.38); ctx.lineTo(x + r * 0.38, y + r * 0.38);
    ctx.moveTo(x + r * 0.38, y - r * 0.38); ctx.lineTo(x - r * 0.38, y + r * 0.38);
    ctx.stroke();
    ctx.lineCap = 'butt';
}

// A trap pulls and never lets go: a berry whirl, its arms turning inward.
export function drawTrap(ctx, b, time) {
    const { x, y, r } = b;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = ROSE;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 0.35;
    ctx.setLineDash([1.4, 1.8]);
    disc(ctx, 0, 0, r * 3.4);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.rotate(-time * 1.6);
    ctx.lineCap = 'round';
    for (const [color, width] of [[LINE, r * 0.62], [ROSE, r * 0.34]]) {
        ctx.strokeStyle = color; ctx.lineWidth = width;
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            for (let k = 0; k <= 8; k++) {
                const a = i * TAU / 3 + k * 0.19, d = r * (0.8 + k * 0.14);
                ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
            }
            ctx.stroke();
        }
    }
    ctx.lineCap = 'butt';
    disc(ctx, 0, 0, r);
    inked(ctx, '#9c2850', 0.5);
    disc(ctx, 0, 0, r * 0.52);
    ctx.fillStyle = '#0a0618';
    ctx.fill();
    ctx.restore();
}

export function drawAsteroid(ctx, b) {
    const { x, y, r } = b;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
        const a = i * TAU / 9, d = r * (1 + 0.16 * Math.sin(i * 2.3 + r * 9));
        ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    inked(ctx, '#d97f55', 0.45);
    ctx.fillStyle = '#9c4f3a';
    disc(ctx, x - r * 0.3, y + r * 0.2, r * 0.3); ctx.fill();
    disc(ctx, x + r * 0.36, y - r * 0.28, r * 0.2); ctx.fill();
}

/* ============================== PICKUPS ============================== */

export function drawPickup(ctx, p, time) {
    const y = p.y + Math.sin(time * 2.2 + p.x) * 0.25;
    if (p.type === 'stardust') {
        star(ctx, p.x, y, p.r * 1.6, 5, 0.52);
        inked(ctx, GOLD, 0.4);
        return;
    }
    const r = p.r * 1.15;
    disc(ctx, p.x, y, r);
    inked(ctx, MINT, 0.45);
    bolt(ctx, p.x, y, r);
    ctx.fillStyle = LINE;
    ctx.fill();
}

/* ============================== COMET ============================== */

export function drawTail(ctx, trail, zoomLine = 1) {
    if (trail.length < 2) return;
    ctx.lineCap = 'round';
    for (const [color, width, from, alpha] of [[CORAL, 1.5, 0, 0.85], [GOLD, 0.85, 0.45, 1]]) {
        ctx.strokeStyle = color;
        ctx.globalAlpha = alpha;
        const n = trail.length;
        for (let i = Math.max(1, Math.floor(n * from)); i < n; i++) {
            const t = (i / n - from) / (1 - from);
            ctx.lineWidth = Math.max(0.12, COMET_R * width * t * zoomLine);
            ctx.beginPath();
            ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
            ctx.lineTo(trail[i].x, trail[i].y);
            ctx.stroke();
        }
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
}

export function drawComet(ctx, x, y) {
    disc(ctx, x, y, COMET_R * 1.05);
    inked(ctx, CREAM, 0.5);
    ctx.fillStyle = '#ffc98a';
    disc(ctx, x + COMET_R * 0.28, y + COMET_R * 0.3, COMET_R * 0.34);
    ctx.fill();
}

/* ============================== MENU PICTURES ============================== */

const pal = name => LOOKS[name];
const PICTURES = {
    tee: c => drawTee(c, { x: 0, y: 0, r: 8 }, false),
    town: c => { c.scale(2, 2); drawTee(c, { x: 0, y: 0.7, r: 3.2 }, true); },
    hole: c => { c.translate(0, 3); c.scale(1.05, 1.05); drawBlackHole(c, { x: 0, y: 0, r: 3.4 }, 0.01, 0.6, true); },
    warp: c => drawBlackHole(c, { x: 0, y: 0, r: 4 }, 0.01, 0.6, false),
    planet: c => ball(c, 0, 0, 8, pal('teal'), 0.6),
    pulsar: c => drawPulsar(c, { x: 0, y: 0, r: 3.6 }, 0),
    refuelStation: c => drawPlanet(c, { x: 0, y: 0, r: 7, pal: pal('violet'), refuelStation: true }),
    stardust: c => drawPickup(c, { x: 0, y: 0.4, r: 5, type: 'stardust' }, 0),
    fuel: c => drawPickup(c, { x: 0, y: 0, r: 6, type: 'fuel' }, 0),
    stardustRing: c => ringPicture(c, 'ice', 'stardust', 1.9),
    fuelRing: c => ringPicture(c, 'sand', 'fuel', 1.9),
    mine: c => drawMine(c, { x: 0, y: 0, r: 5.4 }),
    trap: c => drawTrap(c, { x: 0, y: 0, r: 4.4 }, 0),
    asteroid: c => drawAsteroid(c, { x: 0, y: 0, r: 7 }),
    moonRing: c => drawPlanet(c, { x: 0, y: 0, r: 5, pal: pal('rust'), spin: 0.4, ring: { radius: 8.2, tilt: 0.3 } }),
    flick(c) { path(c, [[-6, 6], [5, -5]], true); drawAt(c, -6, 6, () => drawComet(c, 0, 0)); },
    landing(c) { ball(c, 0, 5, 6, pal('ice'), 0.6); drawAt(c, 0, -3, () => drawComet(c, 0, 0)); path(c, [[-8, -8], [-3, -5]], true); },
    orbitCapture(c) { dashRing(c, 8); ball(c, 0, 0, 4.6, pal('rust'), 0.3); drawAt(c, 5.6, -5.6, () => drawComet(c, 0, 0)); },
    refueling: c => PICTURES.fuel(c),
    endlessFlight(c) {
        c.lineCap = 'round';
        for (const [color, w] of [[LINE, 4.2], [MINT, 2.6]]) {
            c.strokeStyle = color; c.lineWidth = w;
            c.beginPath(); c.moveTo(0, 0);
            c.bezierCurveTo(3, -7, 9, -5, 8, 0); c.bezierCurveTo(9, 5, 3, 7, 0, 0);
            c.bezierCurveTo(-3, -7, -9, -5, -8, 0); c.bezierCurveTo(-9, 5, -3, 7, 0, 0);
            c.stroke();
        }
    },
    thruster(c) {
        c.rotate(0.6);
        c.beginPath(); c.moveTo(-2.4, 4); c.lineTo(0, 9.4); c.lineTo(2.4, 4); c.closePath(); inked(c, GOLD, 0.8);
        c.beginPath(); c.moveTo(-3, 1); c.lineTo(-6, 6); c.lineTo(6, 6); c.lineTo(3, 1); c.closePath(); inked(c, ROSE, 0.8);
        c.beginPath(); c.moveTo(0, -9); c.quadraticCurveTo(6, -3, 3, 5); c.lineTo(-3, 5); c.quadraticCurveTo(-6, -3, 0, -9); inked(c, CREAM, 0.8);
        disc(c, 0, -2, 1.7); inked(c, '#58b1f0', 0.7);
    },
    orbitMagnet(c) {
        c.lineCap = 'butt';
        const u = (color, w) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(-4.6, 7); c.lineTo(-4.6, -1); c.arc(0, -1, 4.6, Math.PI, 0); c.lineTo(4.6, 7); c.stroke(); };
        u(LINE, 5.6); u(ROSE, 4);
        c.fillStyle = CREAM; c.fillRect(-6.6, 4, 4, 3); c.fillRect(2.6, 4, 4, 3);
        c.strokeStyle = LINE; c.lineWidth = 0.8; c.strokeRect(-6.8, 4, 4.4, 3.4); c.strokeRect(2.4, 4, 4.4, 3.4);
    },
    tank: c => PICTURES.fuel(c),
    siphon(c) { drawAt(c, -4, 3, () => drawPickup(c, { x: 0, y: 0, r: 3.6, type: 'fuel' }, 0)); drawAt(c, 5, -5, () => { c.scale(1.2, 1.2); drawComet(c, 0, 0); }); path(c, [[-1, 0], [2.8, -3.2]], true); },
    sensor(c) {
        c.strokeStyle = MINT; c.lineWidth = 1.2; c.lineCap = 'round';
        for (const r of [4, 7]) { c.beginPath(); c.arc(2, -2, r, -Math.PI * 0.42, -Math.PI * 0.02); c.stroke(); }
        c.beginPath(); c.arc(-1, 1, 6, 0.1, Math.PI * 0.9 + 0.5); c.closePath(); inked(c, CREAM, 0.8);
        disc(c, 1.6, -1.6, 1.4); inked(c, ROSE, 0.7);
    },
    map(c) {
        for (const [i, color] of [[0, '#2a9d9a'], [1, '#45c4b8'], [2, '#2a9d9a']]) {
            const x = -8 + i * 5.4, d = i % 2 ? 1.6 : 0;
            c.beginPath(); c.moveTo(x, -5 - d); c.lineTo(x + 5.4, -6.6 + d); c.lineTo(x + 5.4, 5 + d); c.lineTo(x, 6.6 - d); c.closePath();
            inked(c, color, 0.8);
        }
        star(c, 1, -0.5, 3.4, 5, 0.5); inked(c, GOLD, 0.7);
    },
    maker(c) {
        ball(c, -1.5, 2, 6, pal('sand'), 0.2);
        c.save(); c.translate(3, -3); c.rotate(0.75);
        c.beginPath(); c.rect(-1.5, -6, 3, 9); inked(c, GOLD, 0.8);
        c.beginPath(); c.moveTo(-1.5, 3); c.lineTo(0, 6.4); c.lineTo(1.5, 3); c.closePath(); inked(c, CREAM, 0.8);
        c.beginPath(); c.rect(-1.5, -7.6, 3, 2); inked(c, ROSE, 0.8);
        c.restore();
    },
};

function drawAt(c, x, y, draw) { c.save(); c.translate(x, y); draw(); c.restore(); }
function dashRing(c, r) { c.strokeStyle = MINT; c.lineWidth = 0.8; c.setLineDash([2, 1.8]); disc(c, 0, 0, r); c.stroke(); c.setLineDash([]); }
function ringPicture(c, look, type, r) {
    ball(c, 0, 0, 4.4, pal(look), 0.4);
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + 0.3; drawPickup(c, { x: Math.cos(a) * 7.4, y: Math.sin(a) * 7.4, r, type }, 0); }
}
function path(c, [[x0, y0], [x1, y1]], arrow) {
    c.strokeStyle = MINT; c.lineWidth = 1.3; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1);
    if (arrow) {
        const a = Math.atan2(y1 - y0, x1 - x0);
        for (const s of [-0.6, 0.6]) { c.moveTo(x1, y1); c.lineTo(x1 - Math.cos(a + s) * 3, y1 - Math.sin(a + s) * 3); }
    }
    c.stroke();
    c.lineCap = 'butt';
}

const made = new Map();
// A menu picture as <img> markup. The words beside it name it, so it has no alt text.
export function picture(key, className = 'pic') {
    if (!made.has(key)) {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 120;
        const c = cv.getContext('2d');
        c.setTransform(6, 0, 0, 6, 60, 60);
        (PICTURES[key] || PICTURES.planet)(c);
        made.set(key, cv.toDataURL());
    }
    return `<img class="${className}" src="${made.get(key)}" alt="" draggable="false">`;
}
