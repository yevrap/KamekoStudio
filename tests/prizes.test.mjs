// Tickets and prizes (shared/prizes.js): what pays, what it costs, and that nobody loses any.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THEMES, startOf } from '../shared/season.js';
import { PRIZES, SKIES, SAVE_KEY, earned, tickets, owns, get, giveBack, isHere, shortBy, findPrize, findBoost, boostsOf, picksOf, pickBoost, beginRun, endRun } from '../shared/prizes.js';
import { combine } from '../shared/saves.js';
import { LOOK_GROUPS, DEFAULT_LOOK, clean, shuffled } from '../shared/3d/look.js';
import { cleanStyle, themeOf, DEFAULT_STYLE, THEMES as STYLES, FREE_PIECES } from '../shared/3d/style.js';
import { PIECES } from '../shared/3d/pieces.js';

const box = (data = {}) => ({ getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = String(v); }, removeItem: k => { delete data[k]; }, data });
const now = new Date(2027, 0, 2, 12);
const hat = findPrize('hat', 'tophat'), balloons = findPrize('back', 'balloons'), jetpack = findPrize('back', 'jetpack');

test('season levels and medals pay, and so does everything won before', () => {
  assert.equal(tickets(box(), now), 0);
  assert.deepEqual(earned(box({ durak_wins: '10' }), now), { levels: 0, seasons: 0, medals: 50, total: 50 }, 'bronze and silver');
  const seasons = { 0: { cleared: { durak: 1, riverRun: 2, lineUp: 3 } }, 1: { cleared: { durak: 4 } } };
  assert.deepEqual(earned(box({ season_saves: JSON.stringify(seasons) }), now), { levels: 40, seasons: 20, medals: 20, total: 80 }, 'the season medal also earns Year Round');
});

test('you can get what you can pay for, once, and give it back for all it cost', () => {
  const storage = box({ durak_wins: '10' });
  assert.equal(get(jetpack, storage, now), false);
  assert.match(shortBy(jetpack, storage, now), /^30 tickets to go\. 3 season levels/);
  assert.equal(get(balloons, storage, now), true);
  assert.deepEqual([tickets(storage, now), owns(balloons, storage), get(balloons, storage, now)], [0, true, false]);
  assert.equal(giveBack(balloons, storage), true);
  assert.deepEqual([tickets(storage, now), owns(balloons, storage), giveBack(balloons, storage)], [50, false, false]);
});

test('giving back returns what was paid, even after the price changed', () => {
  const storage = box({ durak_wins: '10', [SAVE_KEY]: '{"paid":{"hat-tophat":15}}' });
  assert.equal(tickets(storage, now), 35);
  giveBack(hat, storage);
  assert.equal(tickets(storage, now), 50);
});

test('two devices that spent the same tickets keep both things and owe nothing', () => {
  const a = box({ durak_wins: '10' }), b = box({ durak_wins: '10' });
  assert.ok(get(hat, a, now) && get(balloons, b, now));
  const both = box(combine(a.data, b.data));
  assert.ok(owns(hat, both) && owns(balloons, both));
  assert.equal(tickets(both, now), 0);
  both.data.keypadQuestHighWave = '5';
  assert.equal(tickets(both, now), 20, 'the next medal is worth all of its tickets');
  const again = box(combine(both.data, b.data));
  assert.equal(tickets(again, now), 20, 'importing twice changes nothing');
});

test('a season brings its two prizes for good, and nothing ever leaves', () => {
  THEMES.forEach((theme, season) => {
    const mine = PRIZES.filter(p => p.season === season);
    assert.equal(mine.length, 2, theme.name);
    const first = startOf(season), before = new Date(first - 3600000);
    for (const p of mine) {
      if (season) assert.equal(isHere(p, before), false, p.name);
      assert.ok(isHere(p, first) && isHere(p, startOf(season + 1)) && isHere(p, new Date(2040, 0, 1)), p.name);
    }
  });
  assert.equal(get(findPrize('hat', 'nightcap'), box({ durak_wins: '50' }), now), false, 'not before its season');
  const good = PRIZES.filter(p => isHere(p, startOf(0)));
  assert.ok(good.length > 10);
});

test('every prize has a name, a fair price and something that draws it', () => {
  assert.equal(new Set(PRIZES.map(p => p.id)).size, PRIZES.length);
  assert.equal(new Set(PRIZES.map(p => p.name)).size, PRIZES.length);
  const read = path => readFileSync(new URL('../shared/' + path, import.meta.url), 'utf8');
  for (const p of PRIZES) assert.ok(p.price >= 30 && p.price <= 80, p.name);
  assert.deepEqual([...PRIZES.filter(p => p.field === 'stand').map(p => p.value), ...FREE_PIECES.map(([id]) => id)].sort(), [...PIECES].sort());
  for (const p of PRIZES.filter(p => ['hat', 'neck', 'back'].includes(p.field))) assert.match(read('3d/people.js'), new RegExp(`${p.field} === '${p.value}'`), p.name);
  for (const p of PRIZES.filter(p => p.field === 'air')) assert.match(read('3d/air.js'), new RegExp(`\\b${p.value}: \\{`));
  for (const p of SKIES) assert.match(read('settings.css'), new RegExp(`\\[data-sky=${p.value}\\]`));
});

test('Surprise me never puts on what you do not have, and saves keep prizes', () => {
  const paid = LOOK_GROUPS.flatMap(g => g.fields).flatMap(f => (f.options || []).filter(o => o[2]).map(o => [f.key, o[0]]));
  for (let i = 0; i < 300; i++) {
    const look = shuffled(LOOK_GROUPS);
    for (const [key, value] of paid) assert.notEqual(look[key], value);
  }
  assert.equal(clean(LOOK_GROUPS, DEFAULT_LOOK, { hat: 'tophat' }).hat, 'tophat');
  const style = cleanStyle({ standLeft: 'duck', standRight: 'rocket' });
  assert.deepEqual([style.standLeft, style.standRight, themeOf(style)], ['duck', 'none', 'sunny'], 'a decoration leaves the theme as it is');
  assert.equal({ ...DEFAULT_STYLE, ...STYLES.snow }.standLeft, 'none');
});

test('a broken save starts over instead of stopping the arcade', () => {
  for (const bad of ['{', 'null', '[]', '7', '{"paid":[1],"gift":"x"}', '{"paid":{"hat-tophat":"x"}}']) {
    assert.equal(tickets(box({ durak_wins: '1', [SAVE_KEY]: bad }), now), 20, bad);
  }
});

test('a boost is paid once, survives a closed page, and is gone after its run', () => {
  const storage = box({ durak_wins: '10' }), pack = [findBoost('cellar', 'hammer'), findBoost('cellar', 'friend')];
  beginRun('cellar', [], storage);
  assert.equal(storage.data[SAVE_KEY], undefined, 'a run without any saves something');
  beginRun('cellar', pack, storage);
  assert.equal(tickets(storage, now), 46);
  assert.deepEqual(boostsOf('cellar', storage), pack);
  assert.ok(get(hat, storage, now), 'and prizes still work beside it');
  assert.deepEqual([tickets(storage, now), boostsOf('cellar', storage).length], [6, 2]);
  const other = { ...storage.data };
  endRun('cellar', storage);
  assert.deepEqual([tickets(storage, now), boostsOf('cellar', storage)], [6, []]);
  assert.deepEqual(boostsOf('cellar', box(combine(storage.data, other))), [], 'an old copy brings them back');
});

test('what you pick for the next run waits unpaid, one for each place, until the run begins', () => {
  const storage = box({ durak_wins: '10' });
  pickBoost('cellar', 'side', '', storage);
  assert.equal(storage.data[SAVE_KEY], undefined, 'picking nothing saves something');
  pickBoost('cellar', 'hand', 'yoyo', storage);
  pickBoost('cellar', 'side', 'jar', storage);
  pickBoost('cellar', 'hand', 'hammer', storage);
  const before = { ...storage.data };
  assert.deepEqual([picksOf('cellar', storage), tickets(storage, now)], [{ hand: 'hammer', side: 'jar' }, 50]);
  pickBoost('cellar', 'side', '', storage);
  assert.deepEqual(picksOf('cellar', storage), { hand: 'hammer' });
  assert.deepEqual(picksOf('cellar', box(combine(storage.data, before))), { hand: 'hammer' }, 'an old copy brings it back');
  beginRun('cellar', [findBoost('cellar', 'hammer')], storage);
  assert.deepEqual([picksOf('cellar', storage), tickets(storage, now)], [{}, 48]);
  assert.deepEqual(picksOf('cellar', box({ [SAVE_KEY]: '{"picks":{"cellar":{"hand":"jar","side":"x"}}}' })), {});
});
