import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const load = file => import('data:text/javascript;base64,' + fs.readFileSync(new URL('../' + file, import.meta.url)).toString('base64'));
const { combine, makeExport, readExport, importSaves, undoImport, lastImport, clearSaves, pack, unpack, toDigits, fromDigits } =
  await load('shared/saves.js');

function memoryStorage(entries = {}, limit = Infinity) {
  const map = new Map(Object.entries(entries));
  return {
    get length() { return map.size; },
    key: i => [...map.keys()][i],
    getItem: k => map.has(k) ? map.get(k) : null,
    setItem: (k, v) => { if (v.length > limit) throw new Error('full'); map.set(k, String(v)); },
    removeItem: k => { map.delete(k); },
    all: () => Object.fromEntries([...map].filter(([k]) => k !== 'arcade_undoImport'))
  };
}
const j = JSON.stringify;
const both = (key, mine, theirs) => {
  const [a, b] = [mine, theirs].map(v => typeof v === 'string' ? v : j(v));
  const out = combine({ [key]: a }, { [key]: b })[key];
  assert.equal(combine({ [key]: out }, { [key]: b })[key], out, key + ' changes when the same saves are imported twice');
  try { return JSON.parse(out); } catch { return out; }
};

test('combining keeps the better score, whichever device has it', () => {
  assert.equal(both('durak_wins', '9', '10'), 10);
  assert.equal(both('durak_wins', '10', '9'), 10);
  assert.equal(both('blackHoleInOne_bestRound', '-2', '1'), -2, 'golf: lower is better');
  assert.equal(both('keypadQuestBestTime_3', '9000', '8000'), 8000);
  assert.deepEqual(combine({ durak_wins: '3' }, { hiddenObject_best: '4' }), { durak_wins: '3', hiddenObject_best: '4' });
});

test('combining keeps season levels and medals from both', () => {
  assert.deepEqual(both('season_saves',
    { 0: { counts: { durak: 2, riverRun: 1 }, cleared: { riverRun: 500 } } },
    { 0: { counts: { durak: 3 }, cleared: { durak: 900, riverRun: 400 } }, 1: { counts: { durak: 1 } } }),
  { 0: { counts: { durak: 3, riverRun: 1 }, cleared: { riverRun: 400, durak: 900 } }, 1: { counts: { durak: 1 }, cleared: {} } });
  assert.deepEqual(both('medal_saves',
    { totals: { durak: { win: [5, 1] } }, got: { a: { bronze: 10 } }, seen: { a: 'bronze' } },
    { totals: { durak: { win: [3, 2] } }, got: { a: { bronze: 5, silver: 20 } }, seen: { a: 'silver' } }),
  { totals: { durak: { win: [5, 2] } }, got: { a: { bronze: 5, silver: 20 } }, seen: { a: 'silver' } });
  assert.deepEqual(both('medal_saves', { got: {} }, { got: { a: { gold: 1 } } }).got, { a: { gold: 1 } });
});

test('combining keeps everyone’s decks, maps, routes and upgrades', () => {
  const deck = (id, name, q) => ({ id, name, pairs: [[q, q]] });
  assert.deepEqual(both('keypadQuest_decks', [deck('u-1', 'Mine', 'a')], [deck('u-1', 'Mine', 'b'), deck('u-9', 'Same', 'a')]),
    [deck('u-1', 'Mine', 'a'), deck('u-1-2', 'Mine (2)', 'b')]);
  assert.deepEqual(both('blackHoleInOne_myMaps', [{ name: 'A' }], [{ name: 'A' }, { name: 'B' }]), [{ name: 'A' }, { name: 'B' }]);
  assert.deepEqual(both('riverRun_routes', ['ice'], ['sea', 'ice']), ['ice', 'sea']);
  assert.deepEqual(both('mazeWarden_meta', { essence: 5, overcharge: 1 }, { essence: 2, overcharge: 3 }), { essence: 5, overcharge: 3 });
  assert.deepEqual(both('blackHoleInOne_inventory', { x: { owned: true, enabled: true } }, { x: { owned: false, enabled: false } }),
    { x: { owned: true, enabled: false } });
});

test('settings come from the import, a damaged save loses, and a game in progress comes from where it was played last', () => {
  assert.equal(both('durak_difficulty', 'easy', 'hard'), 'hard');
  assert.deepEqual(both('season_saves', '{oops', { 0: { counts: {}, cleared: {} } }), { 0: { counts: {}, cleared: {} } });
  assert.deepEqual(both('riverRun_routes', ['ice'], 'null'), ['ice']);
  const mine = { lastPlayed_lineUp: '100', lineUp_save: '{"level":2}' };
  assert.equal(combine(mine, { lastPlayed_lineUp: '200', lineUp_save: '{"level":1}' }).lineUp_save, '{"level":1}');
  assert.equal(combine(mine, { lastPlayed_lineUp: '50', lineUp_save: '{"level":9}' }).lineUp_save, '{"level":2}');
});

test('only the arcade’s saves leave the device, not other sites’ or what belongs to this device', () => {
  const data = makeExport(memoryStorage({ durak_wins: '7', 'some-other-site': 'x', devMode: 'true', arcade_undoImport: '{}' }), 'Mac');
  assert.deepEqual(data.saves, { durak_wins: '7' });
});

test('an import can replace, leaves other sites alone, and can be undone for a day', () => {
  const start = { durak_wins: '9', theme: 'light', devMode: 'true', other: 'x' };
  const data = readExport(j(makeExport(memoryStorage({ durak_wins: '2', lastPlayed_durak: '5' }), 'iPhone')));
  const storage = memoryStorage(start);
  importSaves(storage, data, { replace: true, now: 1000 });
  assert.deepEqual(storage.all(), { devMode: 'true', other: 'x', durak_wins: '2', lastPlayed_durak: '5' });
  assert.equal(lastImport(storage, 2000).from, 'iPhone');
  undoImport(storage);
  assert.deepEqual(storage.all(), start);
  assert.equal(lastImport(storage, 2000), null);

  importSaves(storage, data, { now: 1000 });
  assert.deepEqual(storage.all(), { ...start, lastPlayed_durak: '5' });
  assert.equal(lastImport(storage, 1000 + 86400000), null);
  assert.equal(storage.getItem('arcade_undoImport'), null, 'the copy should be gone');
});

test('an import that runs out of room puts the old saves back', () => {
  const start = { durak_wins: '1', theme: 'light', other: 'x' };
  const storage = memoryStorage(start, 200);
  assert.throws(() => importSaves(storage, { saves: { durak_wins: '2', tysiacha_settings: 'x'.repeat(300) } }), /full/);
  assert.deepEqual(storage.all(), start);
  assert.equal(storage.getItem('arcade_undoImport'), null);
});

test('files from before this version open, others are turned away with a reason', () => {
  const old = { app: 'kameko-arcade', format: 1, savedAt: '2026-12-27T00:00:00Z', saves: { durak_wins: '7', 'some-other-site': 'x' } };
  assert.deepEqual(readExport(j(old)).saves, { durak_wins: '7' });
  for (const bad of ['', 'nope', 'null', '{}', j({ ...old, saves: { a: 1 } }), j({ ...old, saves: [] })]) {
    assert.throws(() => readExport(bad), /aren’t saves from the arcade/);
  }
  assert.throws(() => readExport(j({ ...old, format: 2, saves: { newGame_best: '1' } })), /newer version/);
});

test('saves survive the trip as a link and as a QR code’s digits', async () => {
  const data = makeExport(memoryStorage({ 'durak_name_ai_1': 'Борис 🐻', durak_wins: '7' }), 'Quest');
  const { link, digits } = await pack(data);
  assert.match(link, /^[\w-]+$/);
  assert.match(digits, /^\d+$/);
  for (const text of [link, digits, 'https://x.test/a/#saves=' + link, ' https://x.test/a/#saves=' + digits + '\n', j(data)]) {
    assert.deepEqual((await unpack(text)).saves, data.saves);
  }
  await assert.rejects(unpack(link.slice(0, -9)), /isn’t complete/);
  await assert.rejects(unpack(digits.slice(0, -9)), /isn’t complete/);
  await assert.rejects(unpack('hello'), /isn’t complete/);
  for (let n = 0; n < 20; n++) {
    const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 97 + 255) % 256);
    assert.deepEqual(fromDigits(toDigits(bytes)), bytes);
  }
});

test('Clear all game data takes the arcade’s saves and nothing else', () => {
  const storage = memoryStorage({ durak_wins: '1', tokens: '3', tysiacha_name_0: 'A', studio_firstVisit: '1', other: 'x' });
  assert.equal(clearSaves(storage), 3);
  assert.deepEqual(storage.all(), { studio_firstVisit: '1', other: 'x' });
});
