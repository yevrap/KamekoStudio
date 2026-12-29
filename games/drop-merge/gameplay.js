// Drop & Merge as it is played: the piece in hand, the jar, chains and fresh jars. No drawing
// and no page here, so the tests, the flat page and VR all run the same game. Places are in
// the jar's own units (rules.js), with y going down from the rim.

import { addGoals } from '../../shared/puzzle/weeks.js';
import { goalFor, JAR, RADII, BIGGEST, pickPiece, newJar, addPiece, dropPiece, stepJar } from './rules.js';

export const HEADROOM = 123;     // above the rim, for the piece in hand and the bar
const STEP = 1 / 60, READY = 0.4;
const HOP = 0.7, HOP_CHAIN = 4;

export function createGame(fx) {
    const g = {
        jar: newJar(),
        held: 0, queue: [0, 0],
        total: 0,                // biggest pieces ever made
        aim: JAR.w / 2,
        cooldown: 0,
        chain: 0, chainLeft: 0,
        hop: 0,                  // time left of a hop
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

    function fresh() {
        g.jar = newJar();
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
        } else if (e.type === 'full') empty();
        g.onChange();
    }

    // A full jar is not a loss: everything floats out and a fresh jar starts.
    function empty() {
        g.leaving = g.jar.pieces.map(p => ({ ...p, up: 0, wait: (p.y / JAR.h) * 0.7 + Math.random() * 0.2 }));
        fx.word('Fresh jar!', JAR.w / 2, JAR.h * 0.4);
        g.jar = newJar();
        g.cooldown = 1.4;
    }

    function drop() {
        if (g.cooldown > 0 || g.leaving.length) return;
        dropPiece(g.jar, g.held, g.aim);
        g.held = g.queue.shift();
        g.queue.push(pickPiece());
        g.cooldown = READY;
        if (owed) { owed = false; g.count(g.goal.kind); }
        g.onChange();
    }

    g.update = dt => {
        g.tick(dt);
        g.cooldown = Math.max(0, g.cooldown - dt);
        g.chainLeft = Math.max(0, g.chainLeft - dt);
        if (!g.chainLeft) g.chain = 0;
        g.hop = Math.max(0, g.hop - dt);
        spare = Math.min(spare + dt, 0.1);
        while (spare >= STEP) {
            spare -= STEP;
            if (g.jar.still < 1) stepJar(g.jar).forEach(happen);
        }
        for (const p of g.leaving) {
            p.wait -= dt;
            if (p.wait < 0) { p.up += 900 * dt; p.y -= p.up * dt; }
        }
        if (g.leaving.length) g.leaving = g.leaving.filter(p => p.y > -HEADROOM - 150);
    };
    g.busy = () => g.moving() || g.jar.still < 1 || g.cooldown > 0 || g.hop > 0 || g.leaving.length > 0;

    // How far up a piece is drawn, as a wave from left to right. It is only drawn: the pile never notices.
    g.lifted = p => {
        const t = (1 - g.hop / HOP) * 1.4 - p.x / JAR.w * 0.4;
        return g.hop && t > 0 && t < 1 ? Math.sin(t * Math.PI) * 26 : 0;
    };

    const aimAt = x => { g.aim = Math.max(0, Math.min(JAR.w, x)); };
    // How ready the piece in hand is, 0 to 1, and where it hangs.
    g.inHand = () => {
        const r = RADII[g.held];
        return { x: Math.max(r, Math.min(JAR.w - r, g.aim)), y: -r - 14, ready: 1 - Math.min(1, g.cooldown / READY) };
    };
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
        fresh();
        g.total = Math.max(saved?.total || 0, records?.dropMerge_made || 0);
        const level = n => Number.isInteger(n) && n >= 0 && n <= BIGGEST;
        for (const [n, x, y] of saved?.pieces || []) if (level(n) && Number.isFinite(x + y)) addPiece(g.jar, n, x, y).age = 2;
        if (saved && level(saved.held) && saved.queue?.length === 2 && saved.queue.every(level)) { g.held = saved.held; g.queue = saved.queue; g.jar.drops = saved.drops || 0; }
        g.startGoal(saved?.goal);
        // Levels begun before circles in the jar counted: if they are all there, the next drop finishes it.
        owed = saved?.goal?.have === g.goal.have && saved.goal.before === undefined && g.goal.before >= g.goal.need;
    };
    g.save = () => ({ pieces: g.jar.pieces.map(p => [p.level, Math.round(p.x), Math.round(p.y)]), held: g.held, queue: g.queue, drops: g.jar.drops, total: g.total, goal: g.savedGoal() });
    g.records = () => ({ dropMerge_made: g.total });
    g.restart = () => { if (g.jar.pieces.length) { empty(); g.onChange(); } };
    g.status = () => `◯ ${g.total}`;
    g.next = () => '';
    g.goNext = () => {};
    g.hint = () => (!g.total && !g.doneIn(g.week) && g.jar.drops < 4 ? 'Tap to drop. Two of the same join into a bigger one.' : g.goalText());
    return g;
}
