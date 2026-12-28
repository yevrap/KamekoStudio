// The medals that stay (shared/medals.js): what earns them, and what is new.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { GAMES, MEDALS } from '../shared/season.js';
import { GAME_MEDALS, WIDE_MEDALS, SAVE_KEY, TOTAL, report, collection, markSeen, faceSvg, backSvg } from '../shared/medals.js';

const box = (data = {}) => ({ getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = String(v); }, data });
const now = new Date(2027, 0, 2, 12);
const later = new Date(2027, 0, 9, 12);
const find = (storage, id, when = now) => collection({ storage, now: when }).find(m => m.id === id);

test('every game has a medal, and each one gets harder from bronze to gold', () => {
  assert.deepEqual(GAME_MEDALS.map(m => m.game).sort(), GAMES.map(g => g.id).sort());
  const all = [...GAME_MEDALS, ...WIDE_MEDALS];
  assert.equal(new Set(all.map(m => m.name)).size, all.length);
  assert.equal(TOTAL, all.length * 3);
  for (const { name, steps, text } of all) {
    assert.ok(steps.length === 3 && steps[0] > 0 && steps[0] < steps[1] && steps[1] < steps[2], name);
    assert.equal(new Set(steps.map(text)).size, 3, name);
  }
});

test('what you played before medals existed counts, and starts out new', () => {
  const storage = box({ durak_wins: '12', keypadQuestHighWave: '4' });
  const durak = find(storage, 'durak');
  assert.deepEqual([durak.grade, durak.isNew, durak.when], ['silver', true, now.getTime()]);
  assert.deepEqual([durak.next.grade, durak.next.have, durak.next.need], ['gold', 12, 50]);
  const keypad = find(storage, 'keypadQuest');
  assert.deepEqual([keypad.grade, keypad.isNew, keypad.next.have], [null, false, 4]);

  markSeen(durak, storage);
  assert.equal(find(storage, 'durak', later).isNew, false);
  assert.equal(find(storage, 'durak', later).when, now.getTime(), 'the date stays the day you earned it');
  storage.data.durak_wins = '50';
  assert.deepEqual([find(storage, 'durak', later).grade, find(storage, 'durak', later).isNew], ['gold', true], 'a better grade is new again');
});

test('a report adds up, and gives each grade once', () => {
  const storage = box();
  const holes = n => { let won = []; for (let i = 0; i < n; i++) won = won.concat(report('blackHoleInOne', { hole: 1, reached: i + 1, par: 0 }, { storage, now }).medals); return won; };
  assert.deepEqual(holes(9), []);
  assert.deepEqual(holes(1), [{ id: 'blackHoleInOne', grade: 'bronze' }]);
  assert.deepEqual(holes(30), []);
  assert.equal(find(storage, 'blackHoleInOne').next.have, 40);
});

test('a medal is never taken back', () => {
  const storage = box({ durak_wins: '10' });
  find(storage, 'durak');
  delete storage.data.durak_wins;
  assert.equal(find(storage, 'durak').grade, 'silver');
});

test('the medals for the whole arcade count games and seasons', () => {
  const played = Object.fromEntries(GAMES.map(g => ['lastPlayed_' + g.id, '1']));
  assert.equal(find(box(played), 'grandTour').grade, 'gold');
  const seasons = Object.fromEntries([0, 1, 2, 3].map(n => [n, { cleared: { durak: 1, riverRun: 2, tysiacha: 3 } }]));
  const storage = box({ season_saves: JSON.stringify(seasons) });
  assert.equal(find(storage, 'yearRound').grade, 'silver');
  const coins = collection({ storage, now }).filter(m => m.kind === 'season');
  assert.deepEqual(coins.map(c => c.season), [0, 3, 2, 1], 'this season first');
  assert.deepEqual([coins[0].grade, coins[0].when], ['bronze', 3]);
});

test('a broken save starts over instead of stopping the game', () => {
  for (const bad of ['{', 'null', '[]', '7', '{"got":3,"totals":null}']) {
    const storage = box({ [SAVE_KEY]: bad });
    assert.ok(collection({ storage, now }).length > GAMES.length);
    assert.ok(report('riverRun', { sea: 1 }, { storage, now }).medals.length);
  }
});

test('both sides of every medal draw', () => {
  for (const medal of collection({ storage: box(), now })) {
    for (const [i, { id }] of MEDALS.entries()) {
      const won = { ...medal, grade: id, when: now.getTime(), earned: medal.grades[i].text };
      assert.doesNotMatch(faceSvg(won) + backSvg(won), /undefined|NaN|Invalid/);
    }
    assert.doesNotMatch(faceSvg(medal), /undefined|NaN/);
  }
});

// A medal that counts something no game says or saves could never be earned.
test('every medal counts something its game reports or saves', () => {
  for (const medal of GAME_MEDALS) {
    const { id, slug } = GAMES.find(g => g.id === medal.game);
    const dir = new URL(`../games/${slug}/`, import.meta.url);
    const code = readdirSync(dir).filter(f => /\.(js|html)$/.test(f)).map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n');
    const calls = [...code.matchAll(new RegExp(`KamekoSeason\\?\\.report\\('${id}',([\\s\\S]*?)\\);`, 'g'))].map(m => m[1]).join(' ');
    medal.count({
      total: stat => { assert.match(calls, new RegExp(`\\b${stat}:`), `${slug} never reports ${stat}`); return 0; },
      best: stat => { assert.match(calls, new RegExp(`\\b${stat}:`), `${slug} never reports ${stat}`); return 0; },
      saved: key => { assert.match(code, new RegExp(`\\b${key}\\b`), `${slug} never saves ${key}`); return 0; },
      seasons: 0
    });
  }
});
