// ═══════════════════════════════════════════════════════════════════════════
// STATE — shared mutable game state + small persisted-value helpers.
// ═══════════════════════════════════════════════════════════════════════════

import { cityNamed } from './cities.js';

const hasLS = typeof localStorage !== 'undefined';

export const TOTAL_GUESTS = 5;

// The active salon session, or null before the first session starts.
export let G = null;
export function setG(next) { G = next; }

// settings drawer pause: turn-based game, so "pause" means "ignore taps"
// while the drawer is open, rather than freezing a timer/animation loop.
let paused = false;
export function isPaused() { return paused; }
export function setPaused(v) { paused = v; }

/* ---------------- persisted values ---------------- */

export function getMySign() {
    const n = hasLS ? parseInt(localStorage.getItem('astroSalon_mySign'), 10) : NaN;
    return (Number.isInteger(n) && n >= 0 && n <= 11) ? n : null;
}
export function setMySign(id) {
    if (hasLS) localStorage.setItem('astroSalon_mySign', String(id));
}
export function clearMySign() {
    if (hasLS) localStorage.removeItem('astroSalon_mySign');
}

// best stars are tracked per session type — the two rooms have different maxima
const BEST_KEY = { salon: 'astroSalon_bestStars', chart: 'astroSalon_bestStarsChart' };

export function getBestStars(mode = 'salon') {
    const n = hasLS ? parseInt(localStorage.getItem(BEST_KEY[mode]), 10) : NaN;
    return Number.isFinite(n) ? n : 0;
}
export function reportSessionStars(stars, mode = 'salon') {
    if (!hasLS) return getBestStars(mode);
    const best = Math.max(getBestStars(mode), stars);
    localStorage.setItem(BEST_KEY[mode], String(best));
    return best;
}

/* ---------------- lessons, and the player's own birthday ---------------- */

const readJSON = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };

export function getLessons() {
    const done = hasLS ? readJSON('astroSalon_lessons') : null;
    return Array.isArray(done) ? done : [];
}
export function lessonDone(id) {
    if (hasLS && !getLessons().includes(id)) localStorage.setItem('astroSalon_lessons', JSON.stringify([...getLessons(), id]));
}

// { date: 'YYYY-MM-DD', time: 'HH:MM' or '', city: a name from cities.js }. Never leaves the device.
export function getBirth() {
    const b = hasLS ? readJSON('astroSalon_birth') : null;
    return b && /^\d{4}-\d\d-\d\d$/.test(b.date) && cityNamed(b.city) ? b : null;
}
export function setBirth(birth) {
    if (!hasLS) return;
    if (birth) localStorage.setItem('astroSalon_birth', JSON.stringify(birth));
    else localStorage.removeItem('astroSalon_birth');
}
