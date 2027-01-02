// medals.js — the medals you keep: one for each arcade game, two for the arcade as a
// whole, and a coin from every season (shared/season.js). medals.html shows them.
//
// A game's medal has three grades, bronze, silver and gold, and never resets. It counts
// what the game saves anyway where it can, so everything played before medals existed
// counts too. shared/settings.js loads this on every page, and a game says what happened
// with one line that feeds the season as well:
//   globalThis.KamekoSeason?.report('durak', { win: 1 });

import {
  GAMES, MEDALS, seasonAt, themeOf, levels, medals as seasonMedals, medalFor, coinSvg, coinEdge,
  report as reportSeason, note
} from './season.js';

export const SAVE_KEY = 'medal_saves';

/* ── The medals ─────────────────────────────────────────────────────────────── */

// `steps` are bronze, silver and gold. `count` gets what is known: total(stat) and
// best(stat) of what the game reported, and saved(key), a number the game keeps itself.
// `art` is drawn on 48 x 48 like the seasons' pictures. AI-made stand-ins.
export const GAME_MEDALS = [
  {
    game: 'durak', name: 'Never the Fool', steps: [1, 10, 50], text: n => n === 1 ? 'Win a game' : `Win ${n} games`,
    count: d => d.saved('durak_wins'),
    art: '<path d="M10 32C4 24 5 14 11 10c1 7 4 9 7 10 0-7 2-11 6-15 4 4 6 8 6 15 3-1 6-3 7-10 6 4 7 14 1 22z" fill="#ff5570"/><path d="M24 5c4 4 6 8 6 15v12H18V20c0-7 2-11 6-15z" fill="#ffe3b8"/><path d="M9 32h30v7H9z" fill="#5b3fa8"/><circle cx="11" cy="9" r="3.2" fill="#6ff5d0"/><circle cx="37" cy="9" r="3.2" fill="#6ff5d0"/>'
  },
  {
    game: 'tysiacha', name: 'Thousand Club', steps: [1, 5, 20], text: n => n === 1 ? 'Win a match' : `Win ${n} matches`,
    count: d => Math.max(d.total('match'), d.saved('tysiachaHighScore') > 0 ? 1 : 0),
    art: '<path d="M7 36 5 14l10 8 9-14 9 14 10-8-2 22z" fill="#ff8570"/><path d="M7 36h34v6H7z" fill="#9c2850"/><circle cx="24" cy="29" r="3.6" fill="#6ff5d0"/><circle cx="5" cy="12" r="2.6"/><circle cx="24" cy="6" r="2.6"/><circle cx="43" cy="12" r="2.6"/>'
  },
  {
    game: 'keypadQuest', name: 'Keeper of the Keys', steps: [5, 15, 30], text: n => `Clear wave ${n}`,
    count: d => d.saved('keypadQuestHighWave'),
    art: '<circle cx="15" cy="16" r="10" fill="#6ff5d0"/><circle cx="15" cy="16" r="3.6" fill="#ffe3b8"/><path d="m22 23 18 18M33 34l5-5M39 40l4-4" fill="none" stroke-width="5"/>'
  },
  {
    game: 'riverRun', name: 'Sea Legs', steps: [1, 5, 15], text: n => n === 1 ? 'Reach the sea' : `Reach the sea ${n} times`,
    count: d => Math.max(d.total('sea'), d.saved('riverRun_river') - 1),
    art: '<path d="M25 5v26" fill="none"/><path d="M28 7c8 5 11 12 11 20H28z" fill="#ffe3b8"/><path d="M22 11c-6 4-10 9-11 16h11z" fill="#ff8570"/><path d="M6 31h36c-2 6-6 9-11 9H17c-5 0-9-3-11-9z" fill="#9c2850"/><path d="M4 45c4-3 6-3 10 0s6 3 10 0 6-3 10 0 6 3 10 0" fill="none" stroke="#2a9d9a" stroke-width="3.6"/>'
  },
  {
    game: 'materialsRun', name: 'Sure Foot', steps: [10, 20, 40], text: n => `Hit ${n} targets in one run`,
    count: d => d.saved('gridGameTopScoreScore'),
    art: '<circle cx="24" cy="24" r="19" fill="#ff5570"/><circle cx="24" cy="24" r="12.5" fill="#ffe3b8"/><circle cx="24" cy="24" r="6" fill="#ff5570"/><path d="m24 24 15-15M39 9l1-6 5 5z" fill="none"/>'
  },
  {
    game: 'hiddenObject', name: 'Sharp Eye', steps: [20, 100, 300], text: n => `Find ${n} objects`,
    count: d => d.total('found'),
    art: '<path d="M3 24C10 12 17 8 24 8s14 4 21 16c-7 12-14 16-21 16S10 36 3 24z" fill="#ffe3b8"/><circle cx="24" cy="24" r="10" fill="#5b3fa8"/><circle cx="24" cy="24" r="4"/><circle cx="28" cy="20" r="2.2" fill="#fff" stroke="none"/>'
  },
  {
    game: 'astroSalon', name: 'Stargazer', steps: [25, 100, 300], text: n => `Earn ${n} stars`,
    count: d => Math.max(d.total('stars'), d.saved('astroSalon_bestStars'), d.saved('astroSalon_bestStarsChart')),
    art: '<path d="M8 42 20 26M22 26l8 16M21 26v17" fill="none"/><path d="m9 24 22-15 7 10-23 13z" fill="#5b3fa8"/><path d="m31 9 5-3 7 10-5 3z" fill="#ff8570"/><path d="m9 4 1.5 3.5L14 9l-3.5 1.5L9 14l-1.5-3.5L4 9l3.5-1.5z" fill="#ffe3b8" stroke-width="1.8"/>'
  },
  {
    game: 'pachinkoBazaar', name: 'Golden Drop', steps: [3500, 15000, 50000], text: n => `Score ${n.toLocaleString('en-US')} in one run`,
    count: d => d.saved('bestScore_pachinkoBazaar'),
    art: '<circle cx="24" cy="11" r="7.5" fill="#ff5570"/><path d="M5 31h38l-4 12H9z" fill="#5b3fa8"/><path d="M18 31v12M30 31v12" fill="none"/><circle cx="10" cy="22" r="2.6" fill="#6ff5d0"/><circle cx="24" cy="25" r="2.6" fill="#6ff5d0"/><circle cx="38" cy="22" r="2.6" fill="#6ff5d0"/>'
  },
  {
    game: 'blackHoleInOne', name: 'Event Horizon', steps: [10, 50, 150], text: n => `Sink ${n} holes in Endless`,
    count: d => d.total('hole'),
    art: '<path d="M27 25V5l14 6-14 6" fill="#6ff5d0"/><ellipse cx="24" cy="31" rx="21" ry="10" fill="#ff9a4d"/><ellipse cx="24" cy="30" rx="13" ry="6" fill="#ffe3b8"/><ellipse cx="24" cy="30" rx="8" ry="3.6"/><path d="M27 29V5" fill="none"/>'
  },
  {
    game: 'mazeWarden', name: 'Master Builder', steps: [10, 20, 35], text: n => `Reach wave ${n}`,
    count: d => d.saved('mazeWarden_bestWave'),
    art: '<path d="M10 43V20h28v23z" fill="#ff8570"/><path d="M7 20V7h7v5h6V7h8v5h6V7h7v13z" fill="#ffb074"/><path d="M19 43V33c0-7 10-7 10 0v10z"/><path d="M15 26h5M29 26h4" fill="none"/>'
  },
  {
    game: 'lineUp', name: 'Clear View', steps: [5, 20, 50], text: n => `Reach level ${n}`,
    count: d => d.saved('lineUp_level'),
    art: '<path d="M4 19h40v13H4z" fill="#ffe3b8"/><circle cx="11.5" cy="25.5" r="4" fill="#ff5570"/><circle cx="24" cy="25.5" r="4" fill="#ff5570"/><circle cx="36.5" cy="25.5" r="4" fill="#ff5570"/><path d="M24 4l5 5.5-5 5.5-5-5.5z" fill="#6ff5d0"/><path d="M19 36.5h10V46H19z" fill="#7a63c9"/>'
  },
  {
    game: 'dropMerge', name: 'Full Jar', steps: [1, 5, 20], text: n => n === 1 ? 'Make the biggest piece' : `Make the biggest piece ${n} times`,
    count: d => d.saved('dropMerge_made'),
    art: '<path d="M9 9h30v29c0 4-2 6-6 6H15c-4 0-6-2-6-6z" fill="#ffe3b8"/><circle cx="19" cy="33.5" r="8" fill="#ff9a4d"/><circle cx="32.5" cy="36" r="5" fill="#ff5570"/><circle cx="31" cy="25.5" r="4.5" fill="#6ff5d0"/><path d="M6 9h36" fill="none" stroke-width="4"/>'
  },
  {
    game: 'blockFall', name: 'Solid Ground', steps: [50, 250, 1000], text: n => `Clear ${n.toLocaleString('en-US')} rows or columns`,
    count: d => d.saved('blockFall_rows'),
    art: '<path d="M17 4h14v9H17z" fill="#ff5570"/><path d="M24 15v5M21 18l3 3 3-3" fill="none"/><path d="M4 24h13v10H4zM31 24h13v10H31z" fill="#6ff5d0"/><path d="M4 34h20v10H4z" fill="#ff9a4d"/><path d="M24 34h20v10H24z" fill="#7a63c9"/>'
  },
  {
    game: 'lamplighter', name: 'First Light', steps: [3, 15, 50], text: n => `Light up ${n} places`,
    count: d => d.total('place'),
    art: '<path d="M17 12c0-9 14-9 14 0" fill="none" stroke-width="3.4"/><path d="M14 12h20v5H14zM13 38h22v6H13z" fill="#5b3fa8"/><path d="M15 17h18v21H15z" fill="#ffe3b8"/><path d="M24 20c5 5 6 8 6 11a6 6 0 0 1-12 0c0-3 1-6 6-11z" fill="#ff9a4d"/>'
  }
];

// For the arcade as a whole.
export const WIDE_MEDALS = [
  {
    id: 'grandTour', name: 'Grand Tour', steps: [4, 8, GAMES.length], text: n => n === GAMES.length ? 'Play every game' : `Play ${n} different games`,
    count: d => GAMES.filter(g => d.saved('lastPlayed_' + g.id) > 0).length,
    art: '<path d="M24 5v39" fill="none" stroke-width="4"/><path d="M12 8h23l7 6-7 6H12z" fill="#6ff5d0"/><path d="M36 24H15l-7 5.5 7 5.5h21z" fill="#ff8570"/>'
  },
  {
    id: 'yearRound', name: 'Year Round', steps: [1, 4, 13], text: n => n === 1 ? 'Earn a season medal' : `Earn medals in ${n} seasons`,
    count: d => d.seasons,
    art: '<path d="M7 10h34v32H7z" fill="#ffe3b8"/><path d="M7 10h34v9H7z" fill="#ff5570"/><path d="M15 5v8M33 5v8" fill="none" stroke-width="3.6"/><path d="m24 22 2.7 5.3 5.8.8-4.2 4 1 5.9-5.3-2.8-5.3 2.8 1-5.9-4.2-4 5.8-.8z" fill="#ffd166" stroke-width="2"/>'
  }
];

const LASTING = [...GAME_MEDALS.map(m => ({ ...m, id: m.game })), ...WIDE_MEDALS];
export const TOTAL = LASTING.length * MEDALS.length;

/* ── What has been earned ───────────────────────────────────────────────────── */

// { totals: { game: { stat: [sum, best] } }, got: { medal: { bronze: time } }, seen: { medal: grade } }
function read(storage) {
  let saves;
  try { saves = JSON.parse(storage.getItem(SAVE_KEY)); } catch { /* starts over */ }
  if (!saves || typeof saves !== 'object' || Array.isArray(saves)) saves = {};
  for (const part of ['totals', 'got', 'seen']) if (!saves[part] || typeof saves[part] !== 'object') saves[part] = {};
  return saves;
}

function write(storage, saves) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(saves)); } catch { /* full or blocked */ }
}

function countOf(medal, saves, storage) {
  const stats = saves.totals[medal.game] || {};
  return Math.max(0, medal.count({
    total: stat => stats[stat]?.[0] || 0,
    best: stat => stats[stat]?.[1] || 0,
    saved: key => Number(storage.getItem(key)) || 0,
    seasons: seasonMedals(storage).filter(s => s.medal).length
  }));
}

/** What a game reported so far: total(stat), and best(stat) in one go. */
export function counted(game, storage = localStorage) {
  const stats = read(storage).totals[game] || {};
  return { total: stat => stats[stat]?.[0] || 0, best: stat => stats[stat]?.[1] || 0 };
}

// Writes down every grade reached since last time. Returns them: [{ medal, grade }].
function settle(saves, storage, now) {
  const fresh = [];
  for (const medal of LASTING) {
    const count = countOf(medal, saves, storage);
    MEDALS.forEach((grade, i) => {
      if (count < medal.steps[i] || saves.got[medal.id]?.[grade.id]) return;
      (saves.got[medal.id] ||= {})[grade.id] = now.getTime();
      fresh.push({ medal, grade });
    });
  }
  return fresh;
}

/** Something happened in a game. Counts it for the season and for the game's medal. */
export function report(game, stats, { storage = localStorage, now = new Date() } = {}) {
  const level = reportSeason(game, stats, { storage, now });
  const saves = read(storage);
  const mine = saves.totals[game] ||= {};
  for (const [stat, amount] of Object.entries(stats)) {
    if (!(amount > 0)) continue;
    const [sum, best] = mine[stat] || [0, 0];
    mine[stat] = [sum + amount, Math.max(best, amount)];
  }
  const fresh = settle(saves, storage, now);
  write(storage, saves);
  if (typeof document !== 'undefined') {
    // Only what this game just earned. Older things wait on the medals page. The best grade of each is enough.
    const best = new Map(fresh.filter(f => !f.medal.game || f.medal.game === game).map(f => [f.medal.id, f]));
    for (const { medal, grade } of best.values()) {
      const worth = fresh.filter(f => f.medal === medal).reduce((n, f) => n + f.grade.tickets, 0);
      note({
        coin: coinSvg(medal.art, grade.id, true), big: true, title: `${grade.name} medal: ${medal.name}`,
        detail: `${medal.text(medal.steps[MEDALS.indexOf(grade)])} · +${worth} tickets`
      });
    }
  }
  return { level, medals: fresh.map(f => ({ id: f.medal.id, grade: f.grade.id })) };
}

/**
 * Every medal, in the order the page shows them. `grade` is the best one earned or null,
 * `next` what comes after it, and `isNew` that it hasn't been looked at yet.
 */
export function collection({ storage = localStorage, now = new Date() } = {}) {
  const saves = read(storage);
  if (settle(saves, storage, now).length) write(storage, saves);
  const known = (id, grade) => !!grade && saves.seen[id] !== grade;

  const lasting = LASTING.map(medal => {
    const got = saves.got[medal.id] || {};
    const at = MEDALS.findLastIndex(m => got[m.id]);
    const grade = at < 0 ? null : MEDALS[at].id;
    const count = countOf(medal, saves, storage), need = medal.steps[at + 1];
    return {
      id: medal.id, kind: medal.game ? 'game' : 'wide', name: medal.name, art: medal.art, wavy: true,
      game: GAMES.find(g => g.id === medal.game) || null, grade, when: got[grade] || 0,
      earned: at < 0 ? '' : medal.text(medal.steps[at]),
      next: need ? { grade: MEDALS[at + 1].id, text: medal.text(need), have: Math.min(count, need), need } : null,
      grades: MEDALS.map((m, i) => ({ id: m.id, text: medal.text(medal.steps[i]), when: got[m.id] || 0 })),
      isNew: known(medal.id, grade)
    };
  });

  const current = seasonAt(now);
  const past = seasonMedals(storage).filter(s => s.medal && s.season !== current).map(s => s.season);
  const seasons = [current, ...past].map(season => {
    const list = levels(season, storage), cleared = list.filter(l => l.cleared).length;
    const grade = medalFor(cleared), next = season === current && MEDALS.find(m => m.at > cleared);
    const when = seasonDates(season, storage);
    const at = MEDALS.findIndex(m => m.id === grade);
    const text = m => `Clear ${m.at} levels`;
    return {
      id: 'season' + season, kind: 'season', season, name: themeOf(season).name, art: themeOf(season).art, wavy: false, game: null,
      grade, when: when[at] || 0, earned: at < 0 ? '' : text(MEDALS[at]),
      next: next ? { grade: next.id, text: text(next), have: cleared, need: next.at } : null,
      grades: MEDALS.map((m, i) => ({ id: m.id, text: text(m), when: when[i] || 0 })),
      isNew: known('season' + season, grade)
    };
  });
  return [...seasons, ...lasting];
}

// When a season's bronze, silver and gold were reached.
function seasonDates(season, storage) {
  let cleared = {};
  try { cleared = JSON.parse(storage.getItem('season_saves'))[season].cleared; } catch { /* nothing yet */ }
  const times = Object.values(cleared).sort((a, b) => a - b);
  return MEDALS.map(m => times[m.at - 1] || 0);
}

/** You have looked at a medal, so it isn't new any more. */
export function markSeen({ id, grade }, storage = localStorage) {
  const saves = read(storage);
  saves.seen[id] = grade;
  write(storage, saves);
}

export const faceSvg = (medal, grade = medal.grade) => coinSvg(medal.art, grade, medal.wavy);

/** The other side of a medal: what it was for and when, cut into the metal. */
export function backSvg(medal) {
  const m = MEDALS.find(x => x.id === medal.grade);
  const words = medal.earned.split(' '), lines = [''];
  for (const word of words) {
    if (lines.at(-1) && (lines.at(-1) + ' ' + word).length > 13) lines.push('');
    lines[lines.length - 1] = (lines.at(-1) + ' ' + word).trim();
  }
  if (medal.when) lines.push(new Date(medal.when).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }));
  const top = 50 - (lines.length - 1) * 5 + 2.6;
  return '<svg viewBox="0 0 100 100" aria-hidden="true">' +
    coinEdge(medal.wavy, `fill="${m.shade}" stroke="#3a1030" stroke-width="4" stroke-linejoin="round"`) +
    `<circle cx="50" cy="50" r="36" fill="${m.coin}"/><circle cx="50" cy="50" r="32.5" fill="none" stroke="${m.shade}" stroke-width="1.5"/>` +
    `<g font-family="Inter, system-ui, sans-serif" font-size="7.6" font-weight="700" text-anchor="middle" fill="#3a1030">` +
    lines.map((line, i) => `<text x="50" y="${top + i * 10}"${i === lines.length - 1 && medal.when ? ' font-size="6" opacity=".75"' : ''}>${line}</text>`).join('') + '</g></svg>';
}

if (typeof window !== 'undefined') window.KamekoSeason = { report, levels, medals: seasonMedals, seasonAt, collection };
