// ═══════════════════════════════════════════════════════════════════════════
// SKY — where the Sun, Moon and planets really are, worked out on the device.
//
// Planets: Standish's "Keplerian elements for approximate positions" (JPL,
// 1800-2050). Moon: the largest terms of Meeus, Astronomical Algorithms, ch. 47.
// Checked against the astronomy-engine library for 1920-2050: every body within
// 0.2 degrees, against signs that are 30 wide. DOM-free, no imports.
// Longitudes are tropical, in degrees: 0 is the start of Aries.
// ═══════════════════════════════════════════════════════════════════════════

const DAY = 86400000;
const RAD = Math.PI / 180;
const sin = d => Math.sin(d * RAD), cos = d => Math.cos(d * RAD);
export const turn = d => ((d % 360) + 360) % 360;

const centuries = ms => (ms / DAY - 10957.5) / 36525; // since noon, 1 January 2000

// a, e, inclination, mean longitude, perihelion, node; then each one's change per century
const ORBITS = {
    mercury: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
    venus: [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255, 0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
    home: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
    mars: [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
    jupiter: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
    saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
    uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
    neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
    pluto: [39.48211675, 0.24882730, 17.14001206, 238.92903833, 224.06891629, 110.30393684, -0.00031596, 0.00005170, 0.00004818, 145.20780515, -0.04062942, -0.01183482],
};
export const BODIES = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];

// where a planet is around the Sun, in the fixed frame of the year 2000
function around(name, T) {
    const o = ORBITS[name];
    const [a, e, i, L, peri, node] = [0, 1, 2, 3, 4, 5].map(k => o[k] + o[k + 6] * T);
    const M = turn(L - peri) * RAD;
    let E = M + e * Math.sin(M);
    for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
    const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const w = peri - node;
    return [
        (cos(w) * cos(node) - sin(w) * sin(node) * cos(i)) * x + (-sin(w) * cos(node) - cos(w) * sin(node) * cos(i)) * y,
        (cos(w) * sin(node) + sin(w) * cos(node) * cos(i)) * x + (-sin(w) * sin(node) + cos(w) * cos(node) * cos(i)) * y,
    ];
}

// size, then how many of: Moon from Sun, Sun's anomaly, Moon's anomaly, Moon from node
const MOON = [
    [6.288774, 0, 0, 1, 0], [1.274027, 2, 0, -1, 0], [0.658314, 2, 0, 0, 0], [0.213618, 0, 0, 2, 0],
    [-0.185116, 0, 1, 0, 0], [-0.114332, 0, 0, 0, 2], [0.058793, 2, 0, -2, 0], [0.057066, 2, -1, -1, 0],
    [0.053322, 2, 0, 1, 0], [0.045758, 2, -1, 0, 0], [-0.040923, 0, 1, -1, 0], [-0.034720, 1, 0, 0, 0],
    [-0.030383, 0, 1, 1, 0], [0.015327, 2, 0, 0, -2], [0.010980, 0, 0, 1, -2], [0.010675, 4, 0, -1, 0],
];

export function longitude(body, ms) {
    const T = centuries(ms);
    if (body === 'moon') {
        const D = 297.8501921 + 445267.1114034 * T, S = 357.5291092 + 35999.0502909 * T;
        const M = 134.9633964 + 477198.8675055 * T, F = 93.2720950 + 483202.0175233 * T;
        return turn(218.3164477 + 481267.88123421 * T
            + MOON.reduce((sum, [size, d, s, m, f]) => sum + size * sin(d * D + s * S + m * M + f * F), 0));
    }
    const [hx, hy] = around('home', T);
    const [x, y] = body === 'sun' ? [0, 0] : around(body, T);
    // 1.397 a century: the zodiac's start slides back against the stars
    return turn(Math.atan2(y - hy, x - hx) / RAD + 1.39697 * T);
}

export const signAt = lon => Math.floor(turn(lon) / 30) % 12;

/** Is it going backwards, seen from here? */
export const isRetrograde = (body, ms) =>
    turn(longitude(body, ms + DAY / 2) - longitude(body, ms - DAY / 2)) > 180;

/** When `what(ms)` next has another value, to the hour; null when not within `days`. */
export function nextChange(what, ms, days) {
    const now = what(ms);
    for (let d = 1; d <= days; d++) {
        if (what(ms + d * DAY) === now) continue;
        let lo = ms + (d - 1) * DAY, hi = ms + d * DAY;
        while (hi - lo > DAY / 24) {
            const mid = (lo + hi) / 2;
            if (what(mid) === now) lo = mid; else hi = mid;
        }
        return hi;
    }
    return null;
}

// How far the Moon is ahead of the Sun: 0 new, 90 first quarter, 180 full.
export const moonAge = ms => turn(longitude('moon', ms) - longitude('sun', ms));
export const PHASES = ['new', 'waxingCrescent', 'firstQuarter', 'waxingGibbous', 'full', 'waningGibbous', 'lastQuarter', 'waningCrescent'];
export const phaseAt = age => PHASES[Math.floor(turn(age + 22.5) / 45) % 8];

/** The point of the zodiac coming up over the eastern horizon. */
export function ascendant(ms, lat, lon) {
    const T = centuries(ms);
    const tilt = 23.4393 - 0.0130 * T;
    const sky = 280.46061837 + 360.98564736629 * (ms / DAY - 10957.5) + lon; // local sidereal time
    return turn(Math.atan2(cos(sky), -(sin(sky) * cos(tilt) + Math.tan(lat * RAD) * sin(tilt))) / RAD);
}

/* ---------------- clocks ---------------- */

function offsetAt(ms, tz) {
    const parts = {};
    for (const { type, value } of new Intl.DateTimeFormat('en-US', {
        timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
        hour: 'numeric', minute: 'numeric', second: 'numeric',
    }).formatToParts(ms)) parts[type] = +value;
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - Math.floor(ms / 1000) * 1000;
}

/** A clock reading in a time zone as a moment, summer time and old rules included. */
export function momentOf([y, m, d], [h, min], tz) {
    const wall = Date.UTC(y, m - 1, d, h, min);
    let ms = wall - offsetAt(wall, tz);
    return wall - offsetAt(ms, tz);
}

/**
 * A birth chart. `birth` is { date: 'YYYY-MM-DD', time: 'HH:MM' or '', }, `city` has lat, lon, tz.
 * Without a time there is no rising sign, positions are for noon, and `moonSigns` holds
 * both signs when the Moon changed sign that day.
 */
export function chartOf(birth, city) {
    const date = birth.date.split('-').map(Number);
    const known = !!birth.time;
    const ms = momentOf(date, known ? birth.time.split(':').map(Number) : [12, 0], city.tz);
    const at = Object.fromEntries(BODIES.map(b => [b, longitude(b, ms)]));
    const range = body => known ? [signAt(at[body])]
        : [...new Set([[0, 0], [23, 59]].map(t => signAt(longitude(body, momentOf(date, t, city.tz)))))];
    return {
        ms, at, sunSigns: range('sun'), moonSigns: range('moon'),
        rising: known ? ascendant(ms, city.lat, city.lon) : null,
    };
}
