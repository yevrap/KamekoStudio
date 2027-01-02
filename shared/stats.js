// stats.js — how long you played, how it went, and the note that says you have played enough.
// stats.html shows it all, the ☰ menu shows a game's own, and the handheld menu has it in VR.
//
// shared/settings.js loads this on every page. Time counts while a game or the town is in
// front of you and you are doing something. Wins and other counts aren't kept here: they are
// what the games save, and what they report for the seasons and medals (shared/medals.js).
//
// Everything stays on the device. Export and import carries it: every device keeps its own
// time, so putting two together adds up right, however often you do it.

import { GAMES, note } from './season.js';
import { counted, collection } from './medals.js';
import './finds.js';

export const SAVE_KEY = 'play_stats';       // { device: { since, games: { id: seconds }, days: { day: seconds } } }
const DEVICE_KEY = 'play_device';           // which of those is this one
export const REMINDER_KEY = 'play_reminder';       // minutes a day, or 0
const REMINDED_KEY = 'play_reminded';       // the day it last spoke up, and for how many minutes
export const NAME_KEY = 'player_name';
export const REMINDERS = [[0, 'Off'], [30, '30 min'], [60, '1 hour'], [120, '2 hours']];

const DAY = 86400000;
const KEPT_DAYS = 14;                       // this week and the one before it

/** A day as a whole number, by the clock of the device. */
export const dayOf = (now = Date.now()) => { const d = new Date(now); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY; };
const dateOf = day => { const d = new Date(day * DAY); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };

/* ── Time ───────────────────────────────────────────────────────────────────── */

const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);

function read(storage) {
  let saved;
  try { saved = JSON.parse(storage.getItem(SAVE_KEY)); } catch { /* starts over */ }
  const out = {};
  if (isObject(saved)) for (const [id, d] of Object.entries(saved)) if (isObject(d) && isObject(d.games) && isObject(d.days)) out[id] = d;
  return out;
}

export function addTime(storage, game, seconds, now = Date.now()) {
  try {
    let device = storage.getItem(DEVICE_KEY);
    if (!device) storage.setItem(DEVICE_KEY, device = Math.random().toString(36).slice(2, 8));
    const saved = read(storage), today = dayOf(now);
    const mine = saved[device] ||= { since: now, games: {}, days: {} };
    mine.games[game] = (mine.games[game] || 0) + seconds;
    mine.days[today] = (mine.days[today] || 0) + seconds;
    for (const day of Object.keys(mine.days)) if (day <= today - KEPT_DAYS) delete mine.days[day];
    storage.setItem(SAVE_KEY, JSON.stringify(saved));
  } catch { /* full or blocked: the game goes on */ }
}

/** { since, total, games: { id: seconds }, day(n) } from every device together. */
export function playTime(storage = localStorage) {
  const devices = Object.values(read(storage)), games = {};
  for (const d of devices) for (const [id, s] of Object.entries(d.games)) games[id] = (games[id] || 0) + s;
  return {
    games,
    since: devices.reduce((first, d) => Math.min(first, d.since || Infinity), Infinity),
    total: Object.values(games).reduce((a, b) => a + b, 0),
    day: n => devices.reduce((sum, d) => sum + (d.days[n] || 0), 0)
  };
}

/** The last seven days, today last, with the week before it to compare. */
export function week(storage = localStorage, now = Date.now()) {
  const time = playTime(storage), today = dayOf(now);
  const days = from => Array.from({ length: 7 }, (_, i) => ({ date: dateOf(from + i), seconds: time.day(from + i) }));
  const sum = list => list.reduce((a, d) => a + d.seconds, 0);
  const these = days(today - 6);
  return { days: these, today: these[6].seconds, total: sum(these), before: sum(days(today - 13)) };
}

export function timeText(seconds, lang) {
  const [h, m] = lang === 'ru' ? ['ч', 'мин'] : ['h', 'min'];
  const all = Math.floor(seconds / 60);
  if (seconds > 0 && all < 1) return (lang === 'ru' ? 'меньше минуты' : 'Under a minute');
  if (all < 60) return `${all} ${m}`;
  return `${Math.floor(all / 60).toLocaleString('en-US')} ${h}` + (all % 60 ? ` ${all % 60} ${m}` : '');
}

/* ── How it went ────────────────────────────────────────────────────────────── */

const number = n => n.toLocaleString('en-US');

// What each game shows, each a label and a number. saved(key) is a number the game keeps, and
// total(stat) and best(stat) are of what it reported. Rows with nothing in them are left out.
const wins = (won, lost, drawn = 0) => won + lost + drawn ? Math.round(won / (won + lost + drawn) * 100) + '%' : 0;
const ROWS = {
  durak: d => [['Won', d.saved('durak_wins')], ['Lost', d.saved('durak_losses')], ['Drawn', d.saved('durak_draws')],
    ['Win rate', wins(d.saved('durak_wins'), d.saved('durak_losses'), d.saved('durak_draws'))]],
  tysiacha: d => [['Won', d.total('match')], ['Lost', d.total('lost')], ['Win rate', wins(d.total('match'), d.total('lost'))],
    ['Best score', d.saved('tysiachaHighScore')], ['Bids made', d.total('bid')], ['Marriages', d.total('marriage')]],
  keypadQuest: d => [['Best wave', d.saved('keypadQuestHighWave')], ['Waves cleared', d.total('wave')]],
  riverRun: d => [['Trips finished', d.total('trip')], ['Reached the sea', d.total('sea')], ['Hardest river', d.saved('riverRun_river')],
    ['Endless runs', d.total('run')], ['Endless best', d.saved('riverRunHighScore')], ['Bubbles ridden over', d.total('bubbles')]],
  materialsRun: d => [['Runs', d.total('run')], ['Trails crossed', d.total('trail')], ['Survival won', d.total('survived')], ['Targets hit', d.total('targets')], ['Best score', d.saved('gridGameTopScoreScore')]],
  hiddenObject: d => [['Games', d.total('game')], ['Objects found', d.total('found')], ['Houses cleared', d.total('house')], ['Best Endless round', d.saved('hiddenObject_best')]],
  astroSalon: d => [['Evenings', d.total('evening')], ['Stars', d.total('stars')], ['Best salon', d.saved('astroSalon_bestStars')], ['Best chart reading', d.saved('astroSalon_bestStarsChart')]],
  pachinkoBazaar: d => [['Runs', d.total('run')], ['Rounds cleared', d.total('round')], ['Best score', d.saved('bestScore_pachinkoBazaar')]],
  blackHoleInOne: d => [['Holes sunk', d.total('hole')], ['At par or better', d.total('par')], ['Furthest hole', d.best('reached')]],
  mazeWarden: d => [['Runs', d.total('run')], ['Waves cleared', d.total('wave')], ['Best wave', d.saved('mazeWarden_bestWave')]],
  lineUp: d => [['Level', d.saved('lineUp_level')], ['Matches', d.total('matches')], ['Longest chain', d.best('chain')]],
  dropMerge: d => [['Levels done', d.total('level')], ['Pairs joined', d.total('merges')], ['Biggest made', d.saved('dropMerge_made')], ['Longest chain', d.best('chain')]],
  blockFall: d => [['Levels done', d.total('level')], ['Rows and columns', d.saved('blockFall_rows')], ['Longest chain', d.best('chain')]],
  lamplighter: d => [['Places lit up', d.total('place')], ['Lights lit', d.total('lights')], ['With every lantern left', d.total('allLeft')]]
};
// The games that speak Russian show these in it.
const RU = { Won: 'Победы', Lost: 'Поражения', Drawn: 'Ничьи', 'Win rate': 'Доля побед', 'Best score': 'Лучший счёт', 'Bids made': 'Сыгранные заявки',
  Marriages: 'Марьяжи', Evenings: 'Вечера', Stars: 'Звёзды', 'Best salon': 'Лучший салон', 'Best chart reading': 'Лучшая карта', Played: 'Время в игре' };

/** One game's numbers: [[label, text]], the interesting ones first. */
export function rowsOf(id, storage = localStorage, lang) {
  if (!ROWS[id]) return [];
  const { total, best } = counted(id, storage);
  const saved = key => Math.max(0, Number(storage.getItem(key)) || 0);
  return ROWS[id]({ saved, total, best }).filter(([, n]) => n)
    .map(([label, n]) => [lang === 'ru' ? RU[label] || label : label, typeof n === 'number' ? number(n) : n]);
}

/** Every game you have played, the one with the most time first. */
export function gamesPlayed(storage = localStorage) {
  const { games } = playTime(storage);
  return GAMES.map(g => ({ ...g, seconds: games[g.id] || 0, last: Number(storage.getItem('lastPlayed_' + g.id)) || 0, rows: rowsOf(g.id, storage) }))
    .filter(g => g.seconds || g.last || g.rows.length)
    .sort((a, b) => b.seconds - a.seconds || b.last - a.last);
}

/** What the top of the page and the card you can share say about you. */
export function profile(storage = localStorage, now = Date.now()) {
  const games = gamesPlayed(storage);
  const { total, since } = playTime(storage);
  return {
    name: storage.getItem(NAME_KEY) || '',
    total, since, games,
    ofGames: GAMES.length,
    medals: collection({ storage, now: new Date(now) }).filter(m => m.grade).length,
    favorite: games.find(g => g.seconds) || games[0] || null
  };
}

/** For the handheld menu in VR: [[title, text]]. id: the game you are at, if any. */
export function shortStats(id, storage = localStorage, now = Date.now()) {
  const time = playTime(storage), w = week(storage, now), out = [];
  const game = GAMES.find(g => g.id === id);
  if (game) {
    const rows = rowsOf(id, storage).slice(0, 4).map(([label, text]) => `${label}: ${text}`);
    out.push([game.name, [`Played: ${timeText(time.games[id] || 0)}`, ...rows].join('  ·  ')]);
  }
  out.push(['Time played', `Today: ${timeText(w.today)}  ·  Last 7 days: ${timeText(w.total)}  ·  In all: ${timeText(time.total)}`]);
  if (!game) {
    const { games, medals, ofGames } = profile(storage, now);
    out.push(['Games', `${games.length} of ${ofGames} played  ·  ${medals} ${medals === 1 ? 'medal' : 'medals'}`]);
    const most = games.filter(g => g.seconds).slice(0, 3);
    if (most.length) out.push(['Most played', most.map(g => `${g.name}: ${timeText(g.seconds)}`).join('  ·  ')]);
  }
  return out;
}

/* ── The reminder ───────────────────────────────────────────────────────────── */

/** The words, once a day, when you have played as long as you said; otherwise null. It counts as said. */
export function reminder(storage = localStorage, now = Date.now()) {
  const minutes = Number(storage.getItem(REMINDER_KEY)) || 0;
  if (!minutes) return null;
  const today = dayOf(now), said = `${today}:${minutes}`;
  if (storage.getItem(REMINDED_KEY) === said || playTime(storage).day(today) < minutes * 60) return null;
  try { storage.setItem(REMINDED_KEY, said); } catch { return null; }
  return `You’ve played ${timeText(playTime(storage).day(today))} today`;
}

/* ── The clock ──────────────────────────────────────────────────────────────── */

const GAP = 5000;            // a longer pause between two counts wasn't playing
const SAVE_EVERY = 15000;

/** who(): the id of what is being played now, or null. Times are in milliseconds. */
export function createClock({ who, storage, now = Date.now }) {
  let last = null, owed = 0, owner = null;
  function save() {
    const seconds = Math.floor(owed / 1000);
    if (!owner || !seconds) return;
    owed -= seconds * 1000;
    addTime(storage, owner, seconds, now());
  }
  return {
    save,
    count() {
      const id = who(), t = now();
      if (id !== owner) {
        save();
        owed = 0;
        owner = id;
      } else if (id && last !== null && t > last && t - last <= GAP) owed += t - last;
      last = t;
      if (owed >= SAVE_EVERY) save();
    },
    rest() {
      save();
      last = null;
    }
  };
}

/* ── On a page ──────────────────────────────────────────────────────────────── */

const IDLE = 180000;         // no touch, key or pointer for this long, and you have left it lying there
const CLOCK_FACE = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="#ffe3b8" stroke="#3a1030" stroke-width="3"/><path d="M24 12v13l8 5" fill="none" stroke="#3a1030" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** What this address plays: a game's id, 'lab' for the Lab's, or null. */
export function playedAt(path) {
  const at = !path.includes('/studio/') && /\/(games|drafts)\/([^/]+)\/(?:index(?:\.html)?)?$/.exec(path);
  if (!at) return null;
  const game = at[1] === 'games' && GAMES.find(g => g.slug === at[2]);
  return game ? game.id : 'lab';
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const here = playedAt(location.pathname);
  let who = () => here, awake = Date.now(), beaten = -Infinity;
  const clock = createClock({ who: () => who(), storage: localStorage });
  const touched = () => { awake = Date.now(); };
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) addEventListener(type, touched, { capture: true, passive: true });

  setInterval(() => {
    // In VR the page may count as hidden, so there every frame counts instead.
    if (window.townFrames || Date.now() - beaten < GAP) return;
    if (document.hidden || Date.now() - awake > IDLE) return clock.rest();
    clock.count();
    const words = who() && reminder();
    if (words) note({ coin: CLOCK_FACE, title: words, detail: 'You asked for a reminder' });
  }, 1000);
  addEventListener('pagehide', clock.save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clock.save(); });

  window.KamekoStats = {
    here, timeText, rowsOf, playTime, reminder, shortStats, touched,
    save: clock.save,
    // A game in VR calls this every frame.
    beat() { beaten = Date.now(); clock.count(); },
    // For a page that holds several games, such as the town. open(): shows the stats without leaving it.
    follow(now, open) { who = now; this.open = open; }
  };
}
