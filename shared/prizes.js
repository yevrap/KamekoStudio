// prizes.js — tickets, and what you can get for them: things for your character, the town and
// the arcade's own pages. prizes.html is the shop; the Wardrobe and the Workshop sell them too.
// Why it works the way it does: docs/planning/prizes.md. The rules that keep it fair:
//   - Tickets come from season levels and medals. Never from money, time, streaks or luck.
//   - Every price is on the thing. Nothing is random, nothing sells out, nothing ever leaves.
//   - A prize can be given back for all it cost. A boost (BOOSTS) is used up by one run.
//   - What was free stays free, and every game can be played to its end without a ticket.
//
// What you earned isn't stored: it is worked out from the season and medal saves, so it can't
// be counted twice, and everything won before tickets existed counts. No drawing here.

import { MEDALS, LEVEL_TICKETS, seasonAt, medals as seasonMedals } from './season.js';
import { collection } from './medals.js';

export const SAVE_KEY = 'prize_saves';      // { paid: { prize: price }, gift, spent, runs: { game: [boosts] }, picks: { game: { place: boost } } }
export const SKY_KEY = 'arcade_sky';

/* ── What there is ──────────────────────────────────────────────────────────── */

// field: the choice it adds to, in shared/3d/look.js ('hat', 'neck', 'back') or style.js ('air',
// 'stand'), or 'sky' for the arcade's pages. season: the one that brings it, for good; without
// one it was always there. people.js, pieces.js, air.js and settings.css draw them.
const prize = (field, value, name, price, color, season = null) => ({ id: field + '-' + value, field, value, name, price, color, season });
export const PRIZES = [
  prize('hat', 'tophat', 'Top hat', 40, '#2b1a59'),
  prize('back', 'balloons', 'Balloons', 50, '#ff5570'),
  prize('back', 'jetpack', 'Jetpack', 80, '#2a9d9a'),
  // Its other way, to find instead of buy: every golden pick in the 3D town.
  { ...prize('back', 'skywings', 'Golden wings', 80, '#ffd166'), picks: 7, how: 'They let you fly in the 3D town. Find all seven golden guitar picks there, and they are yours for nothing.' },
  // The same for this one: it waits in the chest at the end of the cellar, under the Lab.
  { ...prize('hat', 'goo', 'Little goo', 60, '#6ff5d0'), cellar: true, how: 'It lives in the cellar under the Lab, in the 3D town. Open the chest at the end, and it is yours for nothing.' },
  prize('stand', 'sign', 'Your name', 30, '#5b3fa8'),
  prize('stand', 'duck', 'Giant duck', 50, '#ffd166'),
  prize('stand', 'guitar', 'Giant guitar', 80, '#ff8570'),
  prize('air', 'sparks', 'Rising sparks', 40),
  prize('sky', 'peach', 'Peach sky', 30),
  prize('sky', 'aurora', 'Aurora sky', 30),
  prize('sky', 'lavender', 'Lavender sky', 30),

  // One thing to wear and one for the town from each season of the year, in order.
  ...[
    [['hat', 'earmuffs', 'Earmuffs', '#6ff5d0'], ['snowman', 'Snowman', '#ff5570']],
    [['back', 'lantern', 'Paper lantern', '#ff5570'], ['lanterns', 'Lantern post', '#ff8570']],
    [['back', 'kite', 'Kite', '#6ff5d0'], ['pinwheel', 'Pinwheel', '#ff5570']],
    [['hat', 'wreath', 'Flower crown', '#ff9fc0'], ['blossom', 'Blossom tree', '#ffb7d0']],
    [['hat', 'rainhat', 'Rain hat', '#ffd166'], ['umbrella', 'Garden umbrella', '#4a8df0']],
    [['hat', 'antennae', 'Bee antennae', '#ffd166'], ['beehive', 'Beehive', '#ffd166']],
    [['neck', 'garland', 'Flower garland', '#ffd166'], ['sunflowers', 'Sunflowers', '#ffd166']],
    [['back', 'shell', 'Turtle shell', '#4fb37a'], ['sandcastle', 'Sandcastle', '#ff5570']],
    [['hat', 'stars', 'Ring of stars', '#ffd166'], ['telescope', 'Telescope', '#5b3fa8']],
    [['hat', 'apple', 'Apple on your head', '#ff5570'], ['scarecrow', 'Scarecrow', '#4a8df0']],
    [['hat', 'leaves', 'Leaf crown', '#ffb074'], ['leafpile', 'Leaf pile', '#ffb074']],
    [['back', 'bedroll', 'Bedroll', '#2a9d9a'], ['campfire', 'Campfire', '#ff8570']],
    [['hat', 'nightcap', 'Nightcap', '#4a8df0'], ['moonlamp', 'Moon lamp', '#ffe3b8']]
  ].flatMap(([[field, value, name, color], [stand, standName, standColor]], season) => [
    prize(field, value, name, 40, color, season),
    prize('stand', stand, standName, 60, standColor, season)
  ])
];

// What you use up: one of these is for one run of a game, and changes how it plays. game: whose.
// place: where it goes; you can take one for each place. The game works without any of them, and
// takes the tickets only when the run really begins. Why: docs/planning/prizes.md.
const boost = (game, place, id, name, gives, takes) => ({ game, place, id, name, gives, takes, price: 2 });
export const BOOSTS = [
  boost('cellar', 'hand', 'hammer', 'Hammer', 'Hits everything round you, hard', 'slow'),
  boost('cellar', 'hand', 'yoyo', 'Yo-yo', 'Hits from far away', 'one at a time, and no push'),
  boost('cellar', 'side', 'friend', 'Goo friend', 'Fights beside you', 'you have 3 hearts, not 5'),
  boost('cellar', 'side', 'jar', 'Bubble jar', 'Every third hit sends off a bubble', 'red jars give 1 heart, not 2')
];
// The same for the town: ten minutes of special weather. A globe in the Workshop has each one, and
// shared/3d/weather.js keeps the time. start and stop are what the button there says.
const weather = (id, name, about, start, stop, began, over) => ({ id, name, about, start, stop, began, over, price: 2 });
export const WEATHERS = [
  weather('snow', 'Snowfall', 'Thick snow, and it lies on everything', 'Let it snow', 'Stop the snow', 'It’s snowing!', 'The snow has melted.'),
  weather('rain', 'Sun shower', 'Warm rain and a rainbow', 'Let it rain', 'Stop the rain', 'Rain, and a rainbow!', 'The rain is over.'),
  weather('stars', 'Falling stars', 'Night comes, and some land near you', 'Let the stars fall', 'Stop the stars', 'The stars are falling!', 'The last star has fallen.')
];
export const findBoost = (game, id) => BOOSTS.find(b => b.game === game && b.id === id) || null;

export const SKIES = PRIZES.filter(p => p.field === 'sky');
export const findPrize = (field, value) => PRIZES.find(p => p.field === field && p.value === value) || null;

/** For a list of choices: [value, name, prize]. The third part is what says it costs tickets. */
export const prizeOptions = field => PRIZES.filter(p => p.field === field).map(p => [p.value, p.name, p]);

/** Whether it can be had yet: from the season that brings it on. */
export const isHere = (prize, now = new Date()) => prize.season === null || prize.season <= seasonAt(now);

/* ── What you have ──────────────────────────────────────────────────────────── */

const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);

function read(storage) {
  let saves;
  try { saves = JSON.parse(storage.getItem(SAVE_KEY)); } catch { /* starts over */ }
  if (!isObject(saves)) saves = {};
  const paid = {};
  if (isObject(saves.paid)) for (const [id, price] of Object.entries(saves.paid)) if (price >= 0) paid[id] = Number(price);
  return { paid, gift: saves.gift > 0 ? Number(saves.gift) : 0, spent: saves.spent > 0 ? Number(saves.spent) : 0, runs: isObject(saves.runs) ? saves.runs : {}, picks: isObject(saves.picks) ? saves.picks : {} };
}

function write(storage, saves) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(saves)); return true; } catch { return false; }
}

const sum = list => list.reduce((a, b) => a + b, 0);

/** Every ticket earned so far, by what for: { levels, seasons, medals, total }. */
export function earned(storage = localStorage, now = new Date()) {
  const past = seasonMedals(storage);
  const parts = {
    levels: sum(past.map(s => s.cleared * LEVEL_TICKETS)),
    seasons: sum(past.flatMap(s => MEDALS.filter(m => s.cleared >= m.at).map(m => m.tickets))),
    medals: sum(collection({ storage, now }).filter(m => m.kind !== 'season')
      .flatMap(m => m.grades.filter(g => g.when).map(g => MEDALS.find(x => x.id === g.id).tickets)))
  };
  return { ...parts, total: parts.levels + parts.seasons + parts.medals };
}

/** The tickets you have to spend. */
export function tickets(storage = localStorage, now = new Date()) {
  const saves = read(storage);
  const left = earned(storage, now).total + saves.gift - saves.spent - sum(Object.values(saves.paid));
  if (left >= 0) return left;
  // Two devices that each spent the same tickets were put together. You keep both things,
  // and the difference is forgiven, so the next ticket you earn is yours to spend.
  write(storage, { ...saves, gift: saves.gift - left });
  return 0;
}

const foundIt = (prize, storage) => {
  if (!prize.picks && !prize.cellar) return false;
  if (prize.cellar) try { return JSON.parse(storage.getItem('arcadeTown_cellar')).won > 0; } catch { return false; }
  try { return Object.keys(JSON.parse(storage.getItem('arcadeTown_picks')) || {}).length >= prize.picks; } catch { return false; }
};
/** Whether tickets went into it, which you can have back. */
export const paidFor = (prize, storage = localStorage) => prize.id in read(storage).paid;
export const owns = (prize, storage = localStorage) => paidFor(prize, storage) || foundIt(prize, storage);

/** Gets a prize. False when it isn't here yet, is yours already, or costs more than you have. */
export function get(prize, storage = localStorage, now = new Date()) {
  if (!isHere(prize, now) || owns(prize, storage) || tickets(storage, now) < prize.price) return false;
  const saves = read(storage);
  saves.paid[prize.id] = prize.price;
  return write(storage, saves);
}

/** Gives one back for all it cost. Taking it off is up to the caller. */
export function giveBack(prize, storage = localStorage) {
  const saves = read(storage);
  if (!(prize.id in saves.paid)) return false;
  delete saves.paid[prize.id];
  return write(storage, saves);
}

/* ── Boosts, used up by one run ─────────────────────────────────────────────── */

/** What you picked for the next run, on the Prizes page or at its stand, by place: { hand: 'hammer' }.
 * Nothing is paid for yet. */
export function picksOf(game, storage = localStorage) {
  const saved = read(storage).picks[game], out = {};
  if (isObject(saved)) for (const [place, id] of Object.entries(saved)) if (findBoost(game, id)?.place === place) out[place] = id;
  return out;
}
/** Picks one, or none, for a place. */
export function pickBoost(game, place, id = '', storage = localStorage) {
  const saves = read(storage);
  if ((saves.picks[game]?.[place] || '') === (id || '')) return;
  // Empty, not gone: see endRun().
  saves.picks = { ...saves.picks, [game]: { ...saves.picks[game], [place]: id || '' } };
  write(storage, saves);
}

/** The boosts of a run that began and isn't over: closing the page doesn't lose them. */
export const boostsOf = (game, storage = localStorage) => {
  const ids = read(storage).runs[game];
  return Array.isArray(ids) ? ids.map(id => findBoost(game, id)).filter(Boolean) : [];
};
/** The run begins: its boosts are paid for, and stay with it until endRun(). */
export function beginRun(game, boosts, storage = localStorage) {
  if (!boosts.length) return;
  const saves = read(storage);
  saves.spent += sum(boosts.map(b => b.price));
  saves.runs = { ...saves.runs, [game]: boosts.map(b => b.id) };
  saves.picks = { ...saves.picks, [game]: Object.fromEntries(Object.keys(saves.picks[game] || {}).map(place => [place, ''])) };
  write(storage, saves);
}
/** Uses up tickets for something that isn't a run. False when you don't have that many. */
export function spend(price, storage = localStorage, now = new Date()) {
  if (tickets(storage, now) < price) return false;
  const saves = read(storage);
  saves.spent += price;
  return write(storage, saves);
}
export function endRun(game, storage = localStorage) {
  if (!boostsOf(game, storage).length) return;
  const saves = read(storage);
  // Empty, not gone: another device's copy would bring them back.
  saves.runs = { ...saves.runs, [game]: [] };
  write(storage, saves);
}

export const ticketText = n => n.toLocaleString('en-US') + (n === 1 ? ' ticket' : ' tickets');

/** What to say when you can't have it yet: how many more, in things to do. */
export function shortBy(prize, storage = localStorage, now = new Date()) {
  const more = prize.price - tickets(storage, now);
  if (more <= 0) return '';
  const levels = Math.ceil(more / LEVEL_TICKETS);
  return `${ticketText(more)} to go. ${levels === 1 ? 'One season level' : levels + ' season levels'} would do it, or a medal.`;
}

/* ── The arcade's sky ───────────────────────────────────────────────────────── */

// shared/settings.js puts the saved one on every page; settings.css has the colors.
export const sky = (storage = localStorage) => SKIES.find(s => s.value === storage.getItem(SKY_KEY)) || null;
export function setSky(value, storage = localStorage) {
  if (value) storage.setItem(SKY_KEY, value);
  else storage.removeItem(SKY_KEY);
  if (typeof document === 'undefined') return;
  if (value) document.documentElement.dataset.sky = value;
  else delete document.documentElement.dataset.sky;
}

export const TICKET = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M5 13h38v7a5 5 0 0 0 0 9v7H5v-7a5 5 0 0 0 0-9z" fill="#ffd166" stroke="#3a1030" stroke-width="3" stroke-linejoin="round"/><path d="M33 16v17" stroke="#3a1030" stroke-width="2.6" stroke-dasharray="3 3.4"/><path d="m19 17 2.3 4.7 5.2.7-3.8 3.7.9 5.1-4.6-2.4-4.6 2.4.9-5.1-3.8-3.7 5.2-.7z" fill="#ff5570" stroke="#3a1030" stroke-width="2" stroke-linejoin="round"/></svg>';
