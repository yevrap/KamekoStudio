/**
 * saves.js — every key the arcade saves, and moving them between devices.
 *
 * SAVES is the one list. Export, import and "Clear all game data" all read it, and
 * `npm test` fails when a game saves a key that isn't here. Only listed keys leave the
 * device: other sites at the same address share this storage.
 *
 * Nothing here touches the page; shared/saves-panel.js is what people see.
 */

/* ── How two devices' values become one ─────────────────────────────────────── */

const json = text => { try { return JSON.parse(text); } catch { return null; } };
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);

// For JSON saves. A damaged side loses to the other one.
const parsed = (check, join) => (mine, theirs) => {
  const a = json(mine), b = json(theirs);
  if (!check(a)) return check(b) ? theirs : mine;
  try { return check(b) ? JSON.stringify(join(a, b)) : mine; } catch { return mine; }
};

const number = pick => (mine, theirs) => {
  const a = parseFloat(mine), b = parseFloat(theirs);
  if (Number.isNaN(a)) return theirs;
  return Number.isNaN(b) || pick(a, b) === a ? mine : theirs;
};
const highest = number(Math.max);
const lowest = number(Math.min);

const setting = (mine, theirs) => theirs; // the imported one
const ours = mine => mine;               // only fills a gap

// Objects of numbers, switches and more objects: the higher number, and on beats off.
function higherOfEach(a, b) {
  const out = { ...a };
  for (const [key, theirs] of Object.entries(b)) {
    const mine = out[key];
    if (mine === undefined || mine === null) out[key] = theirs;
    else if (isObject(mine) && isObject(theirs)) out[key] = higherOfEach(mine, theirs);
    else if (typeof mine === 'number' && typeof theirs === 'number') out[key] = Math.max(mine, theirs);
    else if (typeof mine === 'boolean' && typeof theirs === 'boolean') out[key] = mine || theirs;
  }
  return out;
}
const each = parsed(isObject, higherOfEach);

const union = parsed(Array.isArray, (a, b) => {
  const have = new Set(a.map(x => JSON.stringify(x)));
  return [...a, ...b.filter(x => !have.has(JSON.stringify(x)))];
});

// Decks edited on both devices are both kept, and importing twice adds nothing.
const decks = parsed(Array.isArray, (a, b) => {
  const out = [...a];
  const taken = key => value => out.some(d => d[key] === value);
  const free = (start, used, next) => { let v = start; for (let n = 2; used(v); n++) v = next(n); return v; };
  for (const deck of b) {
    if (out.some(d => JSON.stringify(d.pairs) === JSON.stringify(deck.pairs))) continue;
    out.push({ ...deck,
      id: free(deck.id, taken('id'), n => deck.id + '-' + n),
      name: free(deck.name, taken('name'), n => deck.name + ' (' + n + ')') });
  }
  return out;
});

const items = parsed(isObject, (a, b) => {
  const out = { ...a };
  for (const [key, item] of Object.entries(b)) {
    out[key] = isObject(out[key]) && isObject(item) ? { ...out[key], ...item, owned: out[key].owned || item.owned } : item;
  }
  return out;
});

const higherWave = parsed(isObject, (a, b) => (b.wave || 0) > (a.wave || 0) ? b : a);

const mergeEarliest = (a = {}, b = {}) => {
  const out = { ...a };
  for (const [key, when] of Object.entries(b)) out[key] = out[key] ? Math.min(out[key], when) : when;
  return out;
};

const firsts = parsed(isObject, mergeEarliest);

const seasons = parsed(isObject, (a, b) => {
  const out = { ...a };
  for (const [season, theirs] of Object.entries(b)) {
    const mine = out[season] || {};
    out[season] = { ...theirs, ...mine,
      counts: higherOfEach(mine.counts || {}, theirs.counts || {}),
      cleared: mergeEarliest(mine.cleared, theirs.cleared) };
  }
  return out;
});

const GRADES = ['bronze', 'silver', 'gold'];
const medals = parsed(isObject, (a, b) => {
  const out = { ...b, ...a, totals: { ...a.totals }, got: { ...a.got }, seen: { ...a.seen } };
  for (const [game, stats] of Object.entries(b.totals || {})) {
    const mine = out.totals[game] = { ...out.totals[game] };
    for (const [stat, [sum, best]] of Object.entries(stats)) {
      const [mySum, myBest] = mine[stat] || [0, 0];
      mine[stat] = [Math.max(sum, mySum), Math.max(best, myBest)];
    }
  }
  for (const [medal, grades] of Object.entries(b.got || {})) out.got[medal] = mergeEarliest(out.got[medal], grades);
  for (const [medal, grade] of Object.entries(b.seen || {})) {
    if (GRADES.indexOf(grade) > GRADES.indexOf(out.seen[medal])) out.seen[medal] = grade;
  }
  return out;
});

// A game in progress: the one from the device that played it last.
const playedLast = game => (mine, theirs, a, b) =>
  Number(b['lastPlayed_' + game] || 0) > Number(a['lastPlayed_' + game] || 0) ? theirs : mine;

/* ── The list ───────────────────────────────────────────────────────────────── */

const here = null; // belongs to this device or this moment, so it never travels

// [rule, keys]. A key ending in * covers every key that starts that way.
// Don't take a key out when a game stops using it: older files still hold it, and
// Clear all game data still has to remove it. Move it to the last group instead.
const SAVES = [
  [highest, `lastPlayed_*
    gridGameTopScoreScore gridGameTopScoreSurvival riverRunHighScore riverRun_river keypadQuestHighWave
    blobZapperHighScore alchemistHighScore tysiachaHighScore astroSalon_bestStars astroSalon_bestStarsChart
    bestScore_pachinkoBazaar hiddenObject_best hiddenObject_house materialsRun_trail durakDungeon_bestFloor durakDungeon_victories durakTactics_victories
    durak_wins durak_losses durak_draws mazeWarden_bestWave blackHoleInOne_stardust
    lineUp_level dropMerge_made blockFall_rows
    studio_samovar_best studio_riverRun_highScore`],
  [lowest, 'blackHoleInOne_bestRound keypadQuestBestTime_*'], // golf, and seconds
  [each, 'play_stats'],     // every device has its own part, so its time is never counted twice
  [each, 'lineUp_weeks dropMerge_weeks blockFall_weeks lamplighter_best mazeWarden_meta blackHoleInOne_upgrades blackHoleInOne_glossarySeen'],
  [union, 'astroSalon_lessons riverRun_routes blackHoleInOne_myMaps blackHoleInOne_discoveredChunks'],
  [decks, 'keypadQuest_decks'],
  [items, 'blackHoleInOne_inventory'],
  [higherWave, 'keypadQuestCheckpoint'],
  [seasons, 'season_saves'],
  [medals, 'medal_saves'],
  [firsts, 'small_finds arcadeTown_picks'],
  [firsts, 'arcadeTown_cellar'],   // when you first did it, and your fastest: the lower of each
  [each, 'arcadeTown_weather'],   // the minutes left: the more of either
  [each, 'prize_saves'],    // what either device got; prizes.js forgives tickets that were spent on both
  [playedLast('lineUp'), 'lineUp_save'],
  [playedLast('dropMerge'), 'dropMerge_save'],
  [playedLast('blockFall'), 'blockFall_save'],
  [playedLast('blackHoleInOne'), 'blackHoleInOne_exploreHome'],
  [setting, `theme arcade_start player_name play_reminder arcade_sky music_song music_volume medal_muted
    arcadeTown_look arcadeTown_style arcadeTown_own arcadeTown_games arcadeTown_moving arcadeTown_muted arcadeTown_thumb arcadeTown_jumpSide arcadeTown_minimap arcadeTown_tableHeight
    hiddenObject_muted materialsRun_muted pachinkoBazaar_muted muted
    riverRun_invertDrag riverRun_autoFire riverRun_fireSide riverRun_aimCross riverRun_sawAim
    durak_mode durak_playerCount durak_difficulty durak_coach durak_showPlayable durak_muted durak_perevodnoy
    durak_first_transfer durak_sort durak_lang durak_name_ai_* durak_name_hotseat_* durakDungeon_lastSeed
    keypadQuest_activeDeckIds keypadQuest_inputMode keypadQuest_muted keypadQuest_customDeck
    tysiacha_lang tysiacha_difficulty tysiacha_muted tysiacha_settings tysiacha_name_*
    astroSalon_lang astroSalon_mySign astroSalon_muted
    blackHoleInOne_mode blackHoleInOne_muted blackHoleInOne_freezeAim mazeWarden_speed mazeWarden_muted lamplighter_muted lamplighter_hands`],
  [ours, 'studio_*'], // Shadow Studio's games. Clear all game data leaves them.
  [here, `astroSalon_birth arcade_portrait play_device play_reminded arcade_seenVersion arcade_closedUpdate arcade_undoImport devMode music_on music_position riverRun_autoPlay
    tokens tokenHistory riverRun_autoShoot riverRun_autoAvoid riverRun_invertControls riverRun_autoPlaySpeed
    riverRun_autoRestart blobZapper_autoPlay blobZapper_autoRestart durak_autoPlay durak_autoPlaySpeed
    durak_revealHands durak_autoRestart keypadQuest_autoPlay keypadQuest_autoPlaySpeed keypadQuest_autoRestart
    tysiacha_autoPlay tysiacha_autoPlaySpeed tysiacha_revealHands tysiacha_autoRestart`]
];

const exact = new Map(), prefixes = [];
for (const [rule, keys] of SAVES) {
  for (const key of keys.split(/\s+/)) {
    if (key.endsWith('*')) prefixes.push([key.slice(0, -1), rule]);
    else exact.set(key, rule);
  }
}

/** How a key combines, null when it stays on this device, undefined when it isn't the arcade's. */
export function ruleFor(key) {
  if (exact.has(key)) return exact.get(key);
  return prefixes.find(([start]) => key.startsWith(start))?.[1];
}

const keysOf = storage => Array.from({ length: storage.length }, (_, i) => storage.key(i));

export function clearSaves(storage) {
  const mine = keysOf(storage).filter(key => ruleFor(key) !== undefined && !key.startsWith('studio_'));
  mine.forEach(key => storage.removeItem(key));
  return mine.length;
}

/* ── Out ────────────────────────────────────────────────────────────────────── */

export function readSaves(storage) {
  return Object.fromEntries(keysOf(storage).filter(ruleFor).sort().map(key => [key, storage.getItem(key)]));
}

export function makeExport(storage, from, now = new Date()) {
  return { app: 'kameko-arcade', format: 2, savedAt: now.toISOString(), from, saves: readSaves(storage) };
}

/* ── In ─────────────────────────────────────────────────────────────────────── */

/** Reads a saves file, old or new. Throws with words for the player. */
export function readExport(text) {
  const data = json(text);
  const saves = isObject(data) && data.app === 'kameko-arcade' && data.saves;
  if (!isObject(saves) || !Object.values(saves).every(v => typeof v === 'string')) {
    throw new Error('Those aren’t saves from the arcade.');
  }
  // Format 1 took everything stored at the address, other sites' keys too.
  if (data.format !== 1 && (data.format !== 2 || Object.keys(saves).some(key => ruleFor(key) === undefined))) {
    throw new Error('These saves come from a newer version of the arcade. Update it here first (☰, then About), then try again.');
  }
  return { ...data, saves: Object.fromEntries(Object.entries(saves).filter(([key]) => ruleFor(key))) };
}

export function combine(mine, theirs) {
  const out = { ...theirs, ...mine };
  for (const key of Object.keys(theirs)) {
    if (key in mine) out[key] = ruleFor(key)(mine[key], theirs[key], mine, theirs);
  }
  return out;
}

// All or nothing: if the browser refuses one save, the old ones come back.
function write(storage, saves, undo) {
  const before = readSaves(storage);
  const undoBefore = storage.getItem(UNDO);
  const put = (next, note) => {
    Object.keys(readSaves(storage)).forEach(key => { if (!(key in next)) storage.removeItem(key); });
    if (note === null) storage.removeItem(UNDO); else storage.setItem(UNDO, note);
    Object.entries(next).forEach(([key, value]) => storage.setItem(key, value));
  };
  try { put(saves, undo); } catch (err) {
    storage.removeItem(UNDO);
    Object.keys(saves).forEach(key => storage.removeItem(key));
    put(before, undoBefore);
    throw err;
  }
}

const UNDO = 'arcade_undoImport';
const DAY = 86400000;

/** Puts saves on this device: combined with what's here, or in place of it. */
export function importSaves(storage, data, { replace = false, now = Date.now() } = {}) {
  const before = readSaves(storage);
  write(storage, replace ? data.saves : combine(before, data.saves),
    JSON.stringify({ at: now, from: data.from, saves: before }));
}

/** The last import, for a day: { at, from }. After that its copy is dropped. */
export function lastImport(storage, now = Date.now()) {
  const undo = json(storage.getItem(UNDO));
  if (undo && now - undo.at < DAY) return undo;
  storage.removeItem(UNDO);
  return null;
}

export function undoImport(storage) {
  const undo = json(storage.getItem(UNDO));
  if (undo) write(storage, undo.saves, null);
}

/** For telling two devices apart: how many games were played, and when last. */
export function describeSaves(saves) {
  const times = Object.keys(saves).filter(k => k.startsWith('lastPlayed_')).map(k => Number(saves[k])).filter(Boolean);
  return { games: times.length, last: times.length ? new Date(Math.max(...times)) : null };
}

/* ── As a link, or a square code ────────────────────────────────────────────── */

// The saves go after the # of an address, which browsers don't send to the site.
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

// A square code packs plain digits tightest: 7 bytes fit in 17 of them.
const DIGITS = [0, 3, 5, 8, 10, 13, 15, 17];
export function toDigits(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 7) {
    const part = bytes.subarray(i, i + 7);
    out += part.reduce((n, b) => n * 256n + BigInt(b), 0n).toString().padStart(DIGITS[part.length], '0');
  }
  return out;
}
export function fromDigits(text) {
  const out = [];
  for (let i = 0; i < text.length; i += 17) {
    const part = text.slice(i, i + 17);
    let n = BigInt(part);
    const bytes = [];
    for (let k = DIGITS.indexOf(part.length); k > 0; k--) { bytes.unshift(Number(n & 255n)); n >>= 8n; }
    out.push(...bytes);
  }
  return Uint8Array.from(out);
}

/** { link, digits }: the same saves as letters for a link, and as digits for a square code. */
export async function pack(data) {
  const bytes = await pipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream('deflate'));
  const letters = btoa(Array.from(bytes, b => String.fromCharCode(b)).join(''));
  return { link: letters.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), digits: toDigits(bytes) };
}

/** Reads whatever was pasted: a link, only its last part, or a file's text. */
export async function unpack(text) {
  text = text.trim();
  if (text.startsWith('{')) return readExport(text);
  const code = text.replace(/^[^]*#saves=/, '').replace(/\s+/g, '');
  let plain;
  try {
    const bytes = /^\d+$/.test(code) ? fromDigits(code)
      : Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    plain = new TextDecoder().decode(await pipe(bytes, new DecompressionStream('deflate')));
  } catch {
    throw new Error('That link isn’t complete. Copy all of it and try again.');
  }
  return readExport(plain);
}
