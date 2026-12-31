// The weekly levels of the calm puzzles: seven new ones every Monday, the same on every
// device, four weeks to a season (shared/season.js). A finished level counts for the season
// through the game's own report, and stays for good as a star (sky.js).
//
// Only counts are kept (<id>_weeks, { week: levels finished }).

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
// sky: which of the games it is, so each has constellations of its own.
export function addWeeks(g, sky) {
    Object.assign(g, {
        sky,
        weeks: {}, week: 0, greeting: '',
        today: weekAt,
        doneIn: week => g.weeks[week] || 0,
        startWeek() { g.week = g.today(); },
        // One line for someone who is back in a new week.
        greet() {
            const before = Object.keys(g.weeks).map(Number).filter(w => w < g.week).sort((a, b) => b - a)[0];
            const n = g.doneIn(before);
            g.greeting = n && !g.doneIn(g.week) ? 'New week, new levels.' : '';
        },
        finishLevel() {
            g.weeks[g.week] = g.doneIn(g.week) + 1;
            g.greeting = '';
        }
    });
}

/**
 * For a game that never stops: its level is something to do along the way.
 * goalFor(week, n) gives { kind, need, say(left, more) }, say in a few words; the game calls count(kind, amount),
 * and done(words) is called when a level is finished. near(kind) says how close the next one
 * is, 0 to 1, for the bar. there(kind) says how many already lie on the board: a new level
 * counts them, but always leaves one to make. The game calls tick(dt), and draws while moving() is true.
 */
export function addGoals(g, sky, goalFor, done, near = () => 0, there = () => 0) {
    addWeeks(g, sky);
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
    const start = have => {
        const goal = goalFor(g.week, g.doneIn(g.week)), before = there(goal.kind);
        g.goal = { ...goal, before, have: Math.max(have, Math.min(before, goal.need - 1)) };
    };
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
        done(n % PER_WEEK ? `Level ${n} done!` : 'All seven stars!');
        g.startWeek();
        start(0);
    };
    g.savedGoal = () => ({ week: g.week, n: g.doneIn(g.week), have: g.goal.have, before: g.goal.before });
    g.goalText = () => g.greeting || g.goal.say(g.goalLeft(), g.goal.have + g.goal.before > 0);
    g.goalLeft = () => g.goal.need - g.goal.have;
}

/* ── For Your stars ───────────────────────────────────────────────────────────── */

/** Every week with a finished level, and this one: [{ week, name, done }], newest first. */
export const listWeeks = g => [...new Set([g.week, ...Object.keys(g.weeks).map(Number)])]
    .sort((a, b) => b - a).map(week => ({ week, name: weekName(week), done: g.doneIn(week) }));

/** Every star is one finished level. */
export const allStars = g => listWeeks(g).reduce((sum, w) => sum + w.done, 0);
export function starWords(g) {
    const n = allStars(g);
    return n ? `${n} star${n === 1 ? '' : 's'}, one for every level you finished` : 'Every level you finish lights a star';
}

/** The constellation you are on: seven stars, and after the seventh a new one. { week, from, lit }, from being its first level. */
export function rowNow(g) {
    const done = g.doneIn(g.week), from = Math.floor(Math.max(0, done - 1) / PER_WEEK) * PER_WEEK;
    return { week: g.week, from, lit: done - from };
}
/** Every constellation with a star in it, newest first. */
export const starRows = g => listWeeks(g).flatMap(({ week, done }) => Array.from({ length: Math.ceil(done / PER_WEEK) },
    (_, k) => ({ week, from: k * PER_WEEK, lit: Math.min(PER_WEEK, done - k * PER_WEEK) })).reverse());
