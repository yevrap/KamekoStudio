// The jars of Drop & Merge: what shape each one has, and how it keeps a circle inside. Every
// level has one. It changes shape under the pile, and in two of them a part moves after every drop.
// Places are in the jar's own units, with y going down from the rim.

export const JAR = { w: 360, h: 500, line: 0 };
const BOWL = 95, SLOPE = 60, HILL = 60, HILL_R = 150, MORPH = 1.3, SWAY = 0.9;
const MID = JAR.w / 2;
const WHEEL = { x: MID, y: 150, arm: 44, r: 6 };

// Every gap is wider than the big circles, so none gets stuck above an empty jar.
// circles: { x, y, r } that stand still. bars: rounded bars from x0, y0 to x1, y1.
const POSTS = {
    peg: [{ x: MID, y: 170, r: 16 }],
    pegs: [{ x: MID, y: 120, r: 15 }, { x: 0, y: 250, r: 34 }, { x: JAR.w, y: 250, r: 34 }],
    waist: [{ x: 0, y: 235, r: 62 }, { x: JAR.w, y: 235, r: 62 }]
};
const RAMP = { x0: 0, y0: 125, x1: 196, y1: 168, r: 7 };
export const SHAPES = ['bowl', 'peg', 'rocker', 'hill', 'slope', 'wheel', 'waist', 'ramp', 'pegs'];

/** A week starts with the straight one, then has all the others before one comes back. Each week starts at another. */
export const jarFor = (week, n) => (n % (SHAPES.length + 1) ? SHAPES[(week * 2 + n) % SHAPES.length] : 'plain');

const ease = t => t * t * (3 - 2 * t);
// Which side of a sloping floor is up: 1 the left, -1 the right.
const lean = jar => (jar.shape === 'slope' ? 1 : 1 - 2 * ease(jar.sway));

/** What stands in the jar: circles and bars, as thick as they are right now. */
export function partsOf(jar) {
    const { shape, amount } = jar, thick = list => list.map(p => ({ ...p, r: p.r * amount, full: p.r }));
    if (shape === 'ramp') return { circles: [], bars: thick([RAMP]) };
    if (shape !== 'wheel') return { circles: thick(POSTS[shape] || []), bars: [] };
    const bars = [0, 1].map(k => {
        // It rests as an X, so a circle can lie in it until the next quarter turn.
        const a = Math.PI / 4 + (k + ease(jar.sway)) * Math.PI / 2, x = Math.cos(a) * WHEEL.arm, y = Math.sin(a) * WHEEL.arm;
        return { x0: WHEEL.x - x, y0: WHEEL.y - y, x1: WHEEL.x + x, y1: WHEEL.y + y, r: WHEEL.r };
    });
    return { circles: [], bars: thick(bars) };
}

// The bottom of a bowl is part of a big circle that ends BOWL higher at the walls.
function bowl(jar) {
    const d = Math.max(0.5, BOWL * jar.amount), r = (JAR.w * JAR.w / 4 + d * d) / (2 * d);
    return { x: MID, y: JAR.h - r, r };
}
// A hill is the top of a big circle that comes up through the floor.
const hill = jar => ({ x: MID, y: JAR.h + HILL_R - HILL * jar.amount, r: HILL_R });
const sloping = jar => jar.shape === 'slope' || jar.shape === 'rocker';

/** How low the middle of a circle of size r can be at x. With r = 0, the floor itself. */
export function lowest(jar, x, r = 0) {
    const flat = JAR.h - r;
    if (jar.shape === 'bowl') {
        const b = bowl(jar), dx = x - b.x, reach = b.r - r;
        return Math.min(flat, b.y + Math.sqrt(Math.max(0, reach * reach - dx * dx)));
    }
    if (jar.shape === 'hill') {
        const b = hill(jar), dx = x - b.x, reach = b.r + r;
        return Math.abs(dx) < reach ? Math.min(flat, b.y - Math.sqrt(reach * reach - dx * dx)) : flat;
    }
    if (sloping(jar)) {
        const side = lean(jar), rise = SLOPE * jar.amount * Math.abs(side) / JAR.w;
        return Math.min(flat, JAR.h - (side > 0 ? JAR.w - x : x) * rise - r * Math.hypot(1, rise));
    }
    return flat;
}

/** How low it gets at x coming straight down, with what stands in the jar in its way. */
export function firstTouch(jar, x, r) {
    let y = lowest(jar, x, r);
    const { circles, bars } = partsOf(jar);
    const ends = bars.flatMap(b => [{ x: b.x0, y: b.y0, r: b.r }, { x: b.x1, y: b.y1, r: b.r }]);
    for (const c of [...circles, ...ends]) {
        const reach = r + c.r, dx = x - c.x;
        if (Math.abs(dx) < reach) y = Math.min(y, c.y - Math.sqrt(reach * reach - dx * dx));
    }
    for (const b of bars) {
        const dx = b.x1 - b.x0, dy = b.y1 - b.y0, long = Math.hypot(dx, dy);
        if (Math.abs(dx) < 1) continue;
        // Where it touches the long side from above, if that is between the ends.
        const top = b.y0 + (x - b.x0) * dy / dx - (r + b.r) * long / Math.abs(dx);
        const t = ((x - b.x0) * dx + (top - b.y0) * dy) / (long * long);
        if (t > 0 && t < 1) y = Math.min(y, top);
    }
    return y;
}

/** Keeps a circle inside the jar, pushing it straight away from what it touches. */
export function contain(jar, p, parts) {
    const away = (x, y, full) => {
        // It never balances on a post, and is eased aside while one grows.
        let dx = p.x - x;
        const dy = p.y - y, reach = (p.r + full) * jar.amount;
        if (Math.abs(dx) < 1) dx = p.id % 2 ? 1 : -1;
        const d = Math.hypot(dx, dy);
        if (d < reach) { p.x = x + dx / d * reach; p.y = y + dy / d * reach; }
    };
    for (const c of parts.circles) away(c.x, c.y, c.full);
    for (const b of parts.bars) {
        const dx = b.x1 - b.x0, dy = b.y1 - b.y0;
        const t = Math.max(0, Math.min(1, ((p.x - b.x0) * dx + (p.y - b.y0) * dy) / (dx * dx + dy * dy)));
        away(b.x0 + dx * t, b.y0 + dy * t, b.full);
    }
    if (jar.shape === 'bowl') {
        const b = bowl(jar), dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy), reach = b.r - p.r;
        if (dy > 0 && d > reach) { p.x = b.x + dx / d * reach; p.y = b.y + dy / d * reach; }
    } else if (jar.shape === 'hill') {
        const b = hill(jar), dx = Math.abs(p.x - b.x) < 1 ? (p.id % 2 ? 1 : -1) : p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy), reach = b.r + p.r;
        if (d < reach) { p.x = b.x + dx / d * reach; p.y = b.y + dy / d * reach; }
    } else if (sloping(jar)) {
        const over = p.y - lowest(jar, p.x, p.r), side = lean(jar), rise = SLOPE * jar.amount * Math.abs(side) / JAR.w;
        if (over > 0) { const n = over / (1 + rise * rise); p.y -= n; p.x += n * rise * Math.sign(side); }
    }
    p.x = Math.max(p.r, Math.min(JAR.w - p.r, p.x));
    p.y = Math.min(JAR.h - p.r, p.y);
}

/** Moves the jar itself on by dt. True while anything of it is moving. */
export function moveJar(jar, dt) {
    let moving = true;
    if (jar.shape !== jar.want) {
        jar.amount = Math.max(0, jar.amount - dt / MORPH * 2);
        if (!jar.amount) jar.shape = jar.want;
    } else if (jar.amount < 1) jar.amount = Math.min(1, jar.amount + dt / MORPH);
    else moving = false;
    // A part goes over once for every circle that has landed, so the aim was right for it.
    const to = jar.landed % 2;
    if (jar.sway !== to) {
        jar.sway = to ? Math.min(1, jar.sway + dt / SWAY) : Math.max(0, jar.sway - dt / SWAY);
        moving ||= jar.shape === 'rocker' || jar.shape === 'wheel';
    }
    return moving;
}
