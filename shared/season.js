// season.js — timed seasons across the whole arcade. shared/medals.js loads it on every
// page; index.html and season.html import it too.
//
// A season is four weeks and has a level in every arcade game. Clearing
// 3, 6 and 10 of them earns a bronze, silver and gold medal. When the season ends the levels
// reset and the medal stays. Nothing is online: the calendar date picks the season,
// so every device agrees on it.
//
// A game says what happened with one line, which does nothing where this isn't loaded:
//   globalThis.KamekoSeason?.report('durak', { win: 1 });
// Runs that Watch Mode plays must not report.

export const SAVE_KEY = 'season_saves';
export const SEASON_DAYS = 28;
// tickets: what a medal of this grade is worth, here and in medals.js. What for: prizes.js.
export const LEVEL_TICKETS = 10;
export const MEDALS = [
  { id: 'bronze', name: 'Bronze', at: 3, tickets: 20, coin: '#e09a5f', shade: '#b56a3c' },
  { id: 'silver', name: 'Silver', at: 6, tickets: 30, coin: '#dfe6f5', shade: '#a3aecb' },
  { id: 'gold', name: 'Gold', at: 10, tickets: 50, coin: '#ffd166', shade: '#dd9a35' }
];

const DAY = 86400000;
const FIRST_DAY = Date.UTC(2026, 11, 28); // season 1 starts on this Monday, by the device's own calendar

/* ── The levels ─────────────────────────────────────────────────────────────── */

// Three goals per game; each season uses the next one, so a season's levels come back
// after twelve weeks. `sum` adds up over the season, `best` has to happen in one go.
export const GOALS = {
  hiddenObject: [
    { sum: 'found', need: 12, text: 'Find 12 objects' },
    { sum: 'house', need: 1, text: 'Clear the house' },
    { sum: 'house', need: 3, text: 'Clear the house 3 times' }
  ],
  keypadQuest: [
    { sum: 'wave', need: 8, text: 'Clear 8 waves' },
    { sum: 'wave', need: 12, text: 'Clear 12 waves' },
    { sum: 'wave', need: 10, text: 'Clear 10 waves' }
  ],
  riverRun: [
    { sum: 'sea', need: 1, text: 'Reach the sea' },
    { best: 'endless', need: 60, text: 'Score 60 in Endless' },
    { sum: 'sea', need: 3, text: 'Reach the sea 3 times' }
  ],
  materialsRun: [
    { sum: 'targets', need: 30, text: 'Hit 30 targets' },
    { sum: 'trail', need: 1, text: 'Cross the Trail' },
    { sum: 'trail', need: 3, text: 'Cross the Trail 3 times' }
  ],
  durak: [
    { sum: 'win', need: 3, text: 'Win 3 games' },
    { sum: 'bigWin', need: 2, text: 'Win 2 games with 4 or more players' },
    { sum: 'win', need: 5, text: 'Win 5 games' }
  ],
  tysiacha: [
    { sum: 'marriage', need: 4, text: 'Declare 4 marriages' },
    { sum: 'bid', need: 4, text: 'Make your bid 4 times' },
    { sum: 'match', need: 1, text: 'Win a match' }
  ],
  astroSalon: [
    { best: 'salon', need: 14, text: 'Earn 14 stars in one Salon' },
    { best: 'chart', need: 20, text: 'Earn 20 stars in one Chart Reading' },
    { sum: 'stars', need: 40, text: 'Earn 40 stars' }
  ],
  pachinkoBazaar: [
    { sum: 'round', need: 8, text: 'Clear 8 rounds' },
    { best: 'cleared', need: 4, text: 'Clear round 4' },
    { sum: 'round', need: 12, text: 'Clear 12 rounds' }
  ],
  blackHoleInOne: [
    { sum: 'hole', need: 9, text: 'Sink 9 holes in Endless' },
    { best: 'reached', need: 6, text: 'Sink hole 6 in Endless' },
    { sum: 'par', need: 5, text: 'Sink 5 holes at par or better' }
  ],
  mazeWarden: [
    { best: 'cleared', need: 8, text: 'Clear wave 8' },
    { sum: 'wave', need: 20, text: 'Clear 20 waves' },
    { best: 'cleared', need: 12, text: 'Clear wave 12' }
  ],
  lineUp: [
    { sum: 'level', need: 5, text: 'Finish 5 levels' },
    { best: 'chain', need: 4, text: 'Make a chain of 4' },
    { sum: 'matches', need: 120, text: 'Make 120 matches' }
  ],
  dropMerge: [
    { sum: 'merges', need: 150, text: 'Join 150 pairs' },
    { sum: 'level', need: 7, text: 'Finish 7 weekly levels' },
    { sum: 'biggest', need: 2, text: 'Make the biggest piece twice' }
  ],
  blockFall: [
    { sum: 'rows', need: 40, text: 'Clear 40 rows or columns' },
    { sum: 'level', need: 7, text: 'Finish 7 weekly levels' },
    { sum: 'rows', need: 60, text: 'Clear 60 rows or columns' }
  ],
  lamplighter: [
    { sum: 'place', need: 3, text: 'Light up 3 places' },
    { sum: 'lights', need: 60, text: 'Light 60 lights' },
    { sum: 'allLeft', need: 1, text: 'Light a place with every lantern left' }
  ]
};

export const GAMES = [
  { id: 'hiddenObject', slug: 'hidden-object', name: 'Hidden Object' },
  { id: 'keypadQuest', slug: 'keypad-quest', name: 'Keypad Quest' },
  { id: 'riverRun', slug: 'river-run', name: 'River Run' },
  { id: 'materialsRun', slug: 'materials-run', name: 'Materials Run' },
  { id: 'durak', slug: 'durak', name: 'Durak' },
  { id: 'tysiacha', slug: 'tysiacha', name: 'Tysiacha' },
  { id: 'astroSalon', slug: 'astro-salon', name: 'Astro Salon' },
  { id: 'pachinkoBazaar', slug: 'pachinko-bazaar', name: 'Pachinko Bazaar' },
  { id: 'blackHoleInOne', slug: 'black-hole-in-one', name: 'Black Hole in One' },
  { id: 'mazeWarden', slug: 'maze-warden', name: 'Maze Warden' },
  { id: 'lineUp', slug: 'line-up', name: 'Line Up' },
  { id: 'dropMerge', slug: 'drop-merge', name: 'Drop & Merge' },
  { id: 'blockFall', slug: 'block-fall', name: 'Block Fall' },
  { id: 'lamplighter', slug: 'lamplighter', name: 'Lamplighter' }
];

/* ── The thirteen seasons of a year ─────────────────────────────────────────── */

// `art` is drawn on a 48 x 48 square, in the outline and flat colors of
// docs/planning/art-direction.md. AI-made stand-ins.
const INK = '#3a1030';
const petals = (n, one) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${i * 360 / n} 24 24)">${one}</g>`).join('');
export const THEMES = [
  { name: 'First Snow', art: petals(6, '<path d="M24 24V6M24 13l-5-4M24 13l5-4" fill="none" stroke-width="4.4"/>') },
  { name: 'Paper Lanterns', art: '<path d="M24 5v6M24 37v7" fill="none"/><ellipse cx="24" cy="24" rx="15" ry="13" fill="#ff8570"/><path d="M24 11c-7 7-7 19 0 26M24 11c7 7 7 19 0 26" fill="none"/><path d="M18 11h12M18 37h12"/>' },
  { name: 'Kite Wind', art: '<path d="M27 5 39 18 21 35 12 15z" fill="#6ff5d0"/><path d="M27 5 21 35M12 15l27 3" fill="none"/><path d="M21 35c-6 1-3 6-10 8" fill="none"/>' },
  { name: 'First Bloom', art: petals(5, '<ellipse cx="24" cy="13" rx="6.5" ry="8.5" fill="#ff9fc0"/>') + '<circle cx="24" cy="24" r="5.5" fill="#ffd166"/>' },
  { name: 'Soft Rain', art: '<path d="M24 5c8 11 12 16 12 23a12 12 0 0 1-24 0c0-7 4-12 12-23z" fill="#7fb8ff"/><path d="M18 29a6.5 6.5 0 0 0 5 6" fill="none" stroke="#fff"/>' },
  { name: 'Honeycomb', art: '<path d="M24 5l8 4.7v9.3l-8 4.7-8-4.7V9.7z" fill="#ffd166"/><path d="M16 19l8 4.7V33l-8 4.7L8 33v-9.3z" fill="#ff9a4d"/><path d="M32 19l8 4.7V33l-8 4.7L24 33v-9.3z" fill="#ffe3b8"/>' },
  { name: 'Long Days', art: petals(8, '<path d="M24 4v6" fill="none" stroke-width="4.4"/>') + '<circle cx="24" cy="24" r="10" fill="#ffd166"/>' },
  { name: 'High Tide', art: '<path d="M5 37c0-19 12-27 24-24 8 2 11 10 6 14-1-5-6-6-9-3-4 4 0 12 17 13z" fill="#5cc8e8"/>' },
  { name: 'Falling Stars', art: '<path d="M5 9l12 9M11 4l9 8M4 18l9 6" fill="none"/><path d="M29 13l4.5 9 10 1.5-7.2 7 1.7 10L29 35.8l-9 4.7 1.7-10-7.2-7 10-1.5z" fill="#ffd166"/>' },
  { name: 'Harvest', art: '<path d="M24 15c-6-4-15-2-15 9 0 10 7 18 12 18 1.5 0 2-1 3-1s1.5 1 3 1c5 0 12-8 12-18 0-11-9-13-15-9z" fill="#ff5570"/><path d="M24 15c0-4 1-7 3-9" fill="none"/><path d="M28 10c3-4 7-4 10-3-1 4-5 6-10 3z" fill="#6ff5d0"/>' },
  { name: 'Turning Leaves', art: '<path d="M40 7C20 6 8 14 8 27c0 4 2 8 4 9 12 3 27-3 28-29z" fill="#ff9a4d"/><path d="M6 43c6-13 14-20 24-26M18 26v-8M22 29h8" fill="none"/>' },
  { name: 'Campfire', art: '<path d="M25 4c1 9 13 13 13 25a14 14 0 0 1-28 0c0-6 3-9 6-13 1 3 2 4 4 5 1-6 0-11 5-17z" fill="#ff8570"/><path d="M24 25c1 4 6 5 6 11a6 6 0 0 1-12 0c0-4 4-6 6-11z" fill="#ffd166"/>' },
  { name: 'Long Nights', art: '<path d="M29 6a18 18 0 1 0 13 25A16 16 0 0 1 29 6z" fill="#ffe3b8"/><path d="M37 9v8M33 13h8" fill="none"/>' }
];

// A season's coin is round; a game's medal (shared/medals.js) has a wavy edge.
const WAVY = 'M' + Array.from({ length: 97 }, (_, i) => {
  const a = i / 96 * 2 * Math.PI, r = 44.5 + 2.6 * Math.cos(12 * a);
  return (50 + r * Math.sin(a)).toFixed(1) + ' ' + (50 - r * Math.cos(a)).toFixed(1);
}).join('L') + 'Z';

/** The edge of a coin, for the parts of it that aren't a picture. `paint` is any SVG attributes. */
export const coinEdge = (wavy, paint) => wavy ? `<path d="${WAVY}" ${paint}/>` : `<circle cx="50" cy="50" r="45" ${paint}/>`;

/** A coin with a picture on it, drawn on 48 x 48. Without a grade it is an empty outline. */
export function coinSvg(picture, grade, wavy = false) {
  const m = MEDALS.find(x => x.id === grade);
  const line = m ? INK : 'currentColor';
  const art = `<g transform="translate(26 26)" stroke="${line}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" fill="${line}">${picture}</g>`;
  return '<svg viewBox="0 0 100 100" aria-hidden="true">' + (m
    ? coinEdge(wavy, `fill="${m.shade}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"`) + `<circle cx="50" cy="${wavy ? 50 : 48}" r="${wavy ? 35.5 : 37}" fill="${m.coin}"/>${art}`
    : coinEdge(wavy, 'fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="7 7" opacity=".55"') + `<g opacity=".6">${art}</g>`) + '</svg>';
}

/** A season's coin. */
export const medalSvg = (season, medal) => coinSvg(themeOf(season).art, medal);

/* ── The calendar ───────────────────────────────────────────────────────────── */

export const themeOf = season => THEMES[season % THEMES.length];

/** The season on this date, counted from 0. Before the first one starts it is already open. */
export function seasonAt(date = new Date()) {
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.max(0, Math.floor((today - FIRST_DAY) / (SEASON_DAYS * DAY)));
}

/** Midnight at the start of a season, on the device's clock. */
export function startOf(season) {
  const day = new Date(FIRST_DAY + season * SEASON_DAYS * DAY);
  return new Date(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
}

/** How long the season has left, in words. */
export function timeLeft(season, now = new Date()) {
  const ms = startOf(season + 1) - now;
  const days = Math.round((startOf(season + 1) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / DAY);
  if (days > 1) return days + ' days left';
  const hours = Math.ceil(ms / 3600000);
  return hours > 1 ? hours + ' hours left' : 'Last hour';
}

// Weeks run from Monday, four to a season. The puzzles have new levels in each: shared/puzzle/weeks.js.
export function weekAt(date = new Date()) {
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.max(0, Math.floor((today - FIRST_DAY) / (7 * DAY)));
}
export function startOfWeek(week) {
  const day = new Date(FIRST_DAY + week * 7 * DAY);
  return new Date(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
}
/** How many of this week's levels a puzzle has finished, or null for a game without weeks. */
export function weekDone(game, storage = localStorage, now = new Date()) {
  if (!['lineUp', 'dropMerge', 'blockFall'].includes(game)) return null;
  try { return Math.min(7, JSON.parse(storage.getItem(game + '_weeks'))[weekAt(now)] || 0); } catch { return 0; }
}
export const weekName = week => `${themeOf(Math.floor(week / 4)).name}, week ${week % 4 + 1}`;

export function goalOf(season, game) {
  const list = GOALS[game];
  return list[season % list.length];
}

/* ── Progress ───────────────────────────────────────────────────────────────── */

export const medalFor = cleared => MEDALS.filter(m => cleared >= m.at).pop()?.id || null;

function readSaves(storage) {
  try {
    const saves = JSON.parse(storage.getItem(SAVE_KEY));
    return saves && typeof saves === 'object' && !Array.isArray(saves) ? saves : {};
  } catch { return {}; }
}

/** A season's levels, one per game: what to do, how far along, and whether it's done. */
export function levels(season = seasonAt(), storage = localStorage) {
  const saved = readSaves(storage)[season] || {};
  return GAMES.map(game => {
    const goal = goalOf(season, game.id);
    const cleared = !!saved.cleared?.[game.id];
    const have = cleared ? goal.need : Math.min(goal.need, saved.counts?.[game.id] || 0);
    return { ...game, text: goal.text, need: goal.need, have, cleared };
  });
}

/** Every season with a cleared level, newest first: [{ season, cleared, medal }]. */
export function medals(storage = localStorage) {
  return Object.entries(readSaves(storage))
    .map(([season, saved]) => ({ season: Number(season), cleared: Object.keys(saved.cleared || {}).length }))
    .filter(s => s.cleared > 0)
    .map(s => ({ ...s, medal: medalFor(s.cleared) }))
    .sort((a, b) => b.season - a.season);
}

/**
 * Something happened in a game: { stat: amount, … }. Counts it toward this season's
 * level there. Returns what was cleared, or null when no level was finished by it.
 */
export function report(game, stats, { storage = localStorage, now = new Date() } = {}) {
  if (!GOALS[game]) return null;
  const season = seasonAt(now);
  const goal = goalOf(season, game);
  const amount = Number(stats[goal.sum || goal.best]) || 0;
  if (amount <= 0) return null;

  const saves = readSaves(storage);
  const saved = saves[season] ||= {};
  saved.counts ||= {};
  saved.cleared ||= {};
  if (saved.cleared[game]) return null;

  const before = saved.counts[game] || 0;
  const have = goal.sum ? before + amount : Math.max(before, amount);
  if (have === before) return null;
  saved.counts[game] = have;
  let won = null;
  if (have >= goal.need) {
    // Kept as cleared, so changing a goal later never takes a level or a medal away.
    saved.cleared[game] = now.getTime();
    const cleared = Object.keys(saved.cleared).length;
    won = { season, game, text: goal.text, cleared, medal: MEDALS.find(m => m.at === cleared)?.id || null };
  }
  try { storage.setItem(SAVE_KEY, JSON.stringify(saves)); } catch { return null; }
  if (won && typeof document !== 'undefined') announce(won);
  return won;
}

/* ── The note that says so ──────────────────────────────────────────────────── */

function announce({ season, text, cleared, medal }) {
  const won = MEDALS.find(m => m.id === medal);
  note({
    coin: medalSvg(season, medal || medalFor(cleared)),
    title: won ? won.name + ' season medal!' : 'Season level cleared',
    detail: `${text} · ${cleared} of ${GAMES.length} · +${LEVEL_TICKETS + (won ? won.tickets : 0)} tickets`,
    big: !!medal
  });
}

const waiting = [];

/** Shows a note over the page for a few seconds, one at a time. A big one has a medal in it. */
export function note(words) {
  waiting.push(words);
  if (waiting.length === 1) showNote();
}

function showNote() {
  const { coin, title, detail, big } = waiting[0];
  const box = document.createElement('div');
  box.setAttribute('role', 'status');
  box.id = 'season-note';
  // Never takes a tap, so it can't get between a player and the game.
  box.style.cssText = 'position:fixed;z-index:9000;left:50%;top:calc(60px + env(safe-area-inset-top, 0px));transform:translateX(-50%);' +
    'display:flex;align-items:center;gap:12px;box-sizing:border-box;width:max-content;max-width:calc(100vw - 24px);padding:10px 18px 10px 12px;border-radius:16px;' +
    `background:#211650;color:#f1edff;border:${big ? '2px solid #ffd166' : '1px solid rgba(190,170,255,.4)'};box-shadow:0 8px 28px rgba(5,2,25,.5);` +
    'font:600 15px/1.35 system-ui,sans-serif;text-align:left;pointer-events:none;opacity:0;transition:opacity .2s';
  const picture = document.createElement('span');
  picture.style.cssText = `width:${big ? 76 : 48}px;height:${big ? 76 : 48}px;flex:none`;
  picture.innerHTML = coin;
  const words = document.createElement('span');
  const top = document.createElement('span');
  top.textContent = title;
  top.style.cssText = `display:block;color:${big ? '#ffd166' : '#6ff5d0'};font-size:${big ? 17 : 15}px`;
  const under = document.createElement('span');
  under.textContent = detail;
  words.append(top, under);
  box.append(picture, words);
  document.body.append(box);
  requestAnimationFrame(() => { box.style.opacity = 1; });
  if (big && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    picture.animate({ transform: ['rotateY(-540deg) scale(.4)', 'rotateY(0) scale(1)'] }, { duration: 900, easing: 'cubic-bezier(.2,.8,.3,1)' });
  }
  setTimeout(() => { box.style.opacity = 0; }, big ? 5200 : 4200);
  setTimeout(() => { box.remove(); waiting.shift(); if (waiting.length) showNote(); }, big ? 5500 : 4500);
}
