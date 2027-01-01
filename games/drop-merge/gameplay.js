// Drop & Merge as it is played: the piece in hand, the jar, chains and fresh jars. No drawing
// and no page here, so the tests, the flat page and VR all run the same game. Places are in
// the jar's own units (rules.js), with y going down from the rim.

import { addGoals } from '../../shared/puzzle/weeks.js';
import { goalFor, jarFor, JAR, BIGGEST, pickPiece, pickNext, isRare, sizeOf, newJar, addPiece, dropPiece, landing, touched, marked, canPop, stepJar } from './rules.js';

export const HEADROOM = 123;     // above the rim, for the piece in hand and the bar
const STEP = 1 / 60, READY = 0.4;
const AIM_AFTER = 0.25, AIM_IN = 0.25;  // seconds after a drop until the aim comes back, and how long that takes
const HOP = 0.7, HOP_CHAIN = 4;
const AWAKE = 4;                 // seconds the aim line keeps moving after you did something
const SAYS = {
    wild: 'Joins with any color.',
    heavy: 'Sinks, and pops blue, pink and yellow.',
    pop: 'Pops blue, pink and yellow near it.'
};

export function createGame(fx) {
    const g = {
        jar: newJar(),
        held: 0, queue: [0, 0],
        total: 0,                // biggest pieces ever made
        aim: JAR.w / 2,
        cooldown: 0,
        chain: 0, chainLeft: 0,
        hop: 0,                  // time left of a hop
        since: 9,                // seconds since the last drop
        side: 0,                 // where what comes next is shown: 0 at the right, 1 at the left
        beams: [],               // from a rare circle to each one it just popped
        flow: 0, awake: AWAKE,   // how far the aim line has run, and how long it still will
        dim: 0,                  // from 0 to 1, how faint the ones a rare circle can't pop are
        leaving: [],             // pieces floating out of a full jar
        restartHint: 'A fresh jar. Your count stays',
        onChange() {}
    };
    addGoals(g, 1, goalFor, words => {
        globalThis.KamekoSeason?.report('dropMerge', { level: 1 });
        fx.word(words, JAR.w / 2, JAR.h * 0.3, 0.9);
    }, size => {
        // The biggest piece on its way there; it takes two of each size to make the next.
        const best = Math.max(-1, ...g.jar.pieces.map(p => p.level).filter(level => level < size));
        return best < 0 ? 0 : 0.5 ** (size - best);
    }, size => g.jar.pieces.filter(p => p.level === size).length);
    let spare = 0, owed = false;
    // The outline of where it lands glides when the pile moves under it: how far it still has to go.
    let slip = 0, landed = null, from = null;

    function fresh() {
        g.jar = newJar();
        g.jar.shape = g.jar.want = jarFor(g.week, g.doneIn(g.week));
        g.held = pickPiece();
        g.queue = [pickPiece(), pickPiece()];
        g.chain = g.chainLeft = 0;
    }

    function happen(e) {
        if (e.type === 'merge') {
            g.chain = g.chainLeft > 0 ? g.chain + 1 : 1;
            g.chainLeft = 1;
            // The biggest one counts the moment it is made. Saved first, because the medal reads the saved count.
            const biggest = e.level === BIGGEST ? 1 : 0;
            g.total += biggest;
            g.onChange();
            globalThis.KamekoSeason?.report('dropMerge', { merges: 1, chain: g.chain, biggest });
            fx.burst(e.x, e.y, e.level, 5 + e.level);
            g.count(e.level);
            // A surprise nobody is told about: on a long chain the whole jar hops for joy.
            if (g.chain === HOP_CHAIN) {
                g.hop = HOP;
                globalThis.KamekoFinds?.found('dropMerge-hop');
            }
            if (g.chain > 2) fx.word(`Chain of ${g.chain}!`, e.x, e.y - 20);
        } else if (e.type === 'glow') {
            g.chainLeft = 1.4;
            fx.burst(e.x, e.y, 'bright', 16, 6);
            for (const p of e.lit) { fx.burst(p.x, p.y, 'bright', 5); g.count(p.level); }
            const grown = e.lit.filter(p => p.level === BIGGEST).length;
            g.total += grown;
            g.onChange();
            if (grown) globalThis.KamekoSeason?.report('dropMerge', { biggest: grown });
        } else if (e.type === 'pop') {
            for (const p of e.hit) {
                fx.burst(p.x, p.y, p.level, 10, 4.5);
                g.beams.push({ x0: e.x, y0: e.y, x1: p.x, y1: p.y, left: 1 });
            }
        } else if (e.type === 'thump') {
            fx.burst(e.x, e.y, 'quiet', 16, 5);
        } else if (e.type === 'full') empty();
        g.onChange();
    }

    // A full jar is not a loss: everything floats out and a fresh jar starts.
    function empty() {
        g.leaving = g.jar.pieces.map(p => ({ ...p, up: 0, wait: (p.y / JAR.h) * 0.7 + Math.random() * 0.2 }));
        fx.word('Fresh jar!', JAR.w / 2, JAR.h * 0.4);
        g.jar = newJar(g.jar);
        g.cooldown = 1.4;
    }

    function drop() {
        if (g.cooldown > 0 || g.leaving.length) return;
        dropPiece(g.jar, g.held, g.aim);
        g.held = g.queue.shift();
        g.queue.push(pickNext([g.held, ...g.queue]));
        g.cooldown = READY;
        g.since = 0;
        from = slot(0);
        slip = 0; landed = null;
        g.awake = AWAKE;
        if (owed) { owed = false; g.count(g.goal.kind); }
        g.onChange();
    }

    g.update = dt => {
        g.tick(dt);
        g.cooldown = Math.max(0, g.cooldown - dt);
        g.chainLeft = Math.max(0, g.chainLeft - dt);
        if (!g.chainLeft) g.chain = 0;
        g.hop = Math.max(0, g.hop - dt);
        // It slows to a stop, so an open game that nobody touches draws nothing.
        g.awake = Math.max(0, g.awake - dt);
        g.flow += dt * 46 * Math.min(1, g.awake);
        spare = Math.min(spare + dt, 0.1);
        // Every level has its own jar; the next one's takes shape under the pile.
        const want = jarFor(g.week, g.doneIn(g.week));
        if (g.jar.want !== want) { g.jar.want = want; g.jar.still = 0; }
        while (spare >= STEP) {
            spare -= STEP;
            if (g.jar.still < 1) stepJar(g.jar).forEach(happen);
        }
        g.since += dt;
        // While you hold one that pops, or it is on its way, what it can't pop fades back.
        const pops = [...g.jar.pieces.filter(p => p.marks).map(p => p.level), g.held].some(level => level === 'pop' || level === 'heavy');
        g.dim = Math.max(0, Math.min(1, g.dim + (pops && !g.leaving.length ? dt : -dt) * 4));
        for (const b of g.beams) b.left -= dt / 0.45;
        g.beams = g.beams.filter(b => b.left > 0);
        const y = landing(g.jar, g.held, g.over()).y;
        if (landed?.aim === g.aim && landed.held === g.held) slip += landed.y - y;
        slip *= Math.exp(-dt * 14);
        if (Math.abs(slip) < 0.3) slip = 0;
        landed = { y, aim: g.aim, held: g.held };
        // They go to the other side once the piece in hand is well over them.
        const left = g.aim > JAR.w * (g.side > 0.5 ? 0.55 : 0.65);
        g.side = Math.max(0, Math.min(1, g.side + (left ? dt : -dt) * 5));
        for (const p of g.leaving) {
            p.wait -= dt;
            if (p.wait < 0) { p.up += 900 * dt; p.y -= p.up * dt; }
        }
        if (g.leaving.length) g.leaving = g.leaving.filter(p => p.y > -HEADROOM - 150);
    };
    g.busy = () => g.moving() || g.jar.still < 1 || g.cooldown > 0 || g.awake > 0 || g.hop > 0 || g.beams.length > 0 || g.leaving.length > 0;

    // How far up a piece is drawn, as a wave from left to right. It is only drawn: the pile never notices.
    g.lifted = p => {
        const t = (1 - g.hop / HOP) * 1.4 - p.x / JAR.w * 0.4;
        return g.hop && t > 0 && t < 1 ? Math.sin(t * Math.PI) * 26 : 0;
    };

    const aimAt = x => { g.aim = Math.max(0, Math.min(JAR.w, x)); g.awake = AWAKE; };
    g.over = () => { const r = sizeOf(g.held); return Math.max(r, Math.min(JAR.w - r, g.aim)); };
    const slide = () => { const t = 1 - Math.min(1, g.cooldown / READY); return t * t * (3 - 2 * t); };
    const slot = i => ({ x: g.side > 0.5 ? 14 + i * 32 : JAR.w - 14 - i * 32, y: 42 - HEADROOM, r: 13 });
    const between = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, r: a.r + (b.r - a.r) * t });
    // The piece in hand: { x, y, r }. After a drop it comes over from the place of the next one.
    g.inHand = () => { const r = sizeOf(g.held); return between(from || slot(0), { x: g.over(), y: -r - 14, r }, slide()); };
    // What comes next, each moving up one place: { level, x, y, r, seen }, seen from 0 to 1.
    g.waiting = () => g.queue.map((level, i) => {
        const t = slide(), last = i === g.queue.length - 1, own = last ? 0.55 * t : 0.55 + 0.4 * t;
        return { level, ...between(slot(last ? i : i + 1), slot(i), t), seen: own * Math.abs(g.side * 2 - 1) };
    });
    // Where it would land: { x, y, r }, and the circles it would join or pop.
    g.target = () => {
        const x = g.over(), ready = Math.max(0, Math.min(1, (g.since - AIM_AFTER) / AIM_IN));
        return { x, y: landing(g.jar, g.held, x).y + slip, r: sizeOf(g.held), ready, hits: touched(g.jar, g.held, x) };
    };
    // The ones a rare circle on its way down is going to pop.
    g.doomed = () => g.jar.pieces.flatMap(p => marked(g.jar, p));
    // How clearly a circle in the jar shows: 1, or less while it can't be popped.
    g.clear = p => (canPop(p) || isRare(p.level) ? 1 : 1 - g.dim * 0.72);
    // A slow beat for the rings around those.
    g.beat = () => 1 + Math.sin(g.flow / 9) * 0.05;
    g.press = p => aimAt(p.x);
    g.move = p => aimAt(p.x);
    g.lift = p => { aimAt(p.x); drop(); };
    g.cancel = () => {};
    g.key = key => {
        if (key === 'ArrowLeft' || key === 'ArrowRight') aimAt(g.aim + (key === 'ArrowLeft' ? -18 : 18));
        else if (key === ' ' || key === 'ArrowDown' || key === 'Enter') drop();
        else return false;
        return true;
    };

    g.covers = () => ({ x0: -8, y0: -HEADROOM, x1: JAR.w + 8, y1: JAR.h + 8 });
    g.layout = (w, h) => {
        const tall = JAR.h + HEADROOM + 14;
        const size = Math.min(w / (JAR.w + 32), h / tall);
        return { size, x: (w - JAR.w * size) / 2, y: (h - tall * size) / 2 + HEADROOM * size };
    };
    g.load = (saved, records) => {
        g.startWeek();
        fresh();
        g.total = Math.max(saved?.total || 0, records?.dropMerge_made || 0);
        const level = n => Number.isInteger(n) && n >= 0 && n <= BIGGEST || isRare(n);
        for (const [n, x, y] of saved?.pieces || []) if (level(n) && Number.isFinite(x + y)) addPiece(g.jar, n, x, y).age = 2;
        if (saved && level(saved.held) && saved.queue?.length === 2 && saved.queue.every(level)) { g.held = saved.held; g.queue = saved.queue; g.jar.drops = saved.drops || 0; g.jar.sway = (g.jar.landed = g.jar.drops) % 2; }
        g.startGoal(saved?.goal);
        // Levels begun before circles in the jar counted: if they are all there, the next drop finishes it.
        owed = saved?.goal?.have === g.goal.have && saved.goal.before === undefined && g.goal.before >= g.goal.need;
    };
    g.save = () => ({ pieces: g.jar.pieces.map(p => [p.level, Math.round(p.x), Math.round(p.y)]), held: g.held, queue: g.queue, drops: g.jar.drops, total: g.total, goal: g.savedGoal() });
    g.records = () => ({ dropMerge_made: g.total });
    g.restart = () => { if (g.jar.pieces.length) { empty(); g.onChange(); } };
    g.status = () => '';
    g.next = () => '';
    g.goNext = () => {};
    g.hint = () => (isRare(g.held) ? SAYS[g.held] : !g.total && !g.doneIn(g.week) && g.jar.drops < 4 ? 'Tap to drop. Two of the same join into a bigger one.' : g.goalText());
    return g;
}
