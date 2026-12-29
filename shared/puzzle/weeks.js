// The weekly levels of the calm puzzles: seven new ones every Monday, the same on every
// device, four weeks to a season (shared/season.js). A finished level counts for the season
// through the game's own report, and stays for good as a small picture under "Your weeks".
//
// Only counts are kept (<id>_weeks, { week: levels finished }). A picture is worked out from
// its week and number, so another look needs only another picture() in a game's draw.js.

import { weekAt, weekName, startOfWeek } from '../season.js';

export const PER_WEEK = 7;

/** Numbers from 0 to 1 that come out the same everywhere for one level of one week. */
export function dice(week, n) {
    let seed = (week + 1) * 7919 + n * 104729;
    return () => {
        seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

/** Gives a game its weeks. A level belongs to the week it was started in, even if it ends later. */
export function addWeeks(g) {
    Object.assign(g, {
        weeks: {}, week: 0, greeting: '',
        today: weekAt,
        doneIn: week => g.weeks[week] || 0,
        startWeek() { g.week = g.today(); },
        // One line for someone who is back in a new week.
        greet() {
            const before = Object.keys(g.weeks).map(Number).filter(w => w < g.week).sort((a, b) => b - a)[0];
            const n = g.doneIn(before);
            g.greeting = n && !g.doneIn(g.week) ? `Seven new levels. ${before === g.week - 1 ? 'Last week' : 'Last time'} you finished ${n}.` : '';
        },
        finishLevel() {
            g.weeks[g.week] = g.doneIn(g.week) + 1;
            g.greeting = '';
        }
    });
}

/**
 * For a game that never stops: its level is something to do along the way.
 * goalFor(week, n) gives { kind, need, text }; the game calls count(kind, amount),
 * and done(words) is called when a level is finished. near(kind) says how close the next one
 * is, 0 to 1, for the bar. The game calls tick(dt), and draws while moving() is true.
 */
export function addGoals(g, goalFor, done, near = () => 0) {
    addWeeks(g);
    let shown = 0, full = 0;         // the bar as drawn, and how long it still stays full
    const want = () => (full > 0 ? 1 : Math.min(1, (g.goal.have + near(g.goal.kind)) / g.goal.need));
    g.progress = () => shown;
    g.tick = dt => {
        if (full > 0) {
            full -= dt;
            if (full <= 0) shown = 0;
        }
        shown += (want() - shown) * Math.min(1, dt * 9);
    };
    g.moving = () => full > 0 || Math.abs(want() - shown) > 0.003;
    const start = have => { g.goal = { ...goalFor(g.week, g.doneIn(g.week)), have }; };
    g.startGoal = saved => {
        g.startWeek();
        start(saved?.week === g.week && saved.n === g.doneIn(g.week) ? saved.have || 0 : 0);
        g.greet();
    };
    g.count = (kind, amount = 1) => {
        if (kind !== g.goal.kind) return;
        g.goal.have += amount;
        if (g.goal.have < g.goal.need) return;
        g.finishLevel();
        full = 0.9;
        const n = g.doneIn(g.week);
        done(n === PER_WEEK ? 'All seven done!' : `Level ${n} done!`);
        g.startWeek();
        start(0);
    };
    g.savedGoal = () => ({ week: g.week, n: g.doneIn(g.week), have: g.goal.have });
    g.goalText = () => g.greeting || g.goal.text + (g.goal.need > 1 ? ` · ${g.goal.have} of ${g.goal.need}` : '');
}

/* ── Drawing: the same for the page and for VR ──────────────────────────────── */

/** A week's seven levels in a row, as wide as seven boxes of `box` pixels; then how many more. */
export function drawWeek(ctx, g, palette, week, box) {
    const done = g.doneIn(week);
    for (let n = 0; n < PER_WEEK; n++) {
        const now = week === g.week && n === done;
        ctx.save();
        ctx.translate(n * box, 0);
        ctx.scale(box, box);
        if (now) {
            ctx.strokeStyle = palette.bright;
            ctx.lineWidth = 0.06;
            ctx.beginPath();
            ctx.roundRect(0.04, 0.04, 0.92, 0.92, 0.2);
            ctx.stroke();
        }
        ctx.translate(0.5, 0.5);
        ctx.scale(0.72, 0.72);
        ctx.globalAlpha = n < done ? 1 : now ? 0.6 : 0.28;
        g.picture(ctx, palette, week, n, n < done);
        ctx.restore();
    }
    if (done <= PER_WEEK) return;
    ctx.fillStyle = palette.text;
    ctx.font = `700 ${box * 0.42}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('+' + (done - PER_WEEK), PER_WEEK * box + box * 0.12, box / 2);
}
export const weekWidth = (g, week, box) => box * (PER_WEEK + (g.doneIn(week) > PER_WEEK ? 1.1 : 0));

/** Every week with a finished level, and this one: [{ week, name, done }], newest first. */
export const listWeeks = g => [...new Set([g.week, ...Object.keys(g.weeks).map(Number)])]
    .sort((a, b) => b - a).map(week => ({ week, name: weekName(week), done: g.doneIn(week) }));

/** "23 levels finished since December 28", or '' before the first. */
export function inAll(g) {
    const weeks = Object.keys(g.weeks).map(Number).filter(g.doneIn);
    const n = weeks.reduce((sum, week) => sum + g.doneIn(week), 0);
    if (!n) return '';
    const day = startOfWeek(Math.min(...weeks)).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
    return `${n} level${n === 1 ? '' : 's'} finished since ${day}`;
}
