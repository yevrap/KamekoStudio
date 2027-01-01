// The arcade's seasons (shared/season.js): the calendar, the levels and the medals.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  GAMES, GOALS, MEDALS, THEMES, SAVE_KEY, SEASON_DAYS,
  seasonAt, startOf, timeLeft, goalOf, levels, medals, medalFor, medalSvg, report
} from '../shared/season.js';

const box = (saves) => {
  const data = saves ? { [SAVE_KEY]: saves } : {};
  return { getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = String(v); } };
};
const at = (y, m, d, h = 12, min = 0) => new Date(y, m - 1, d, h, min);

test('a season turns over at midnight, four weeks after it began', () => {
  assert.equal(seasonAt(at(2026, 12, 27)), 0, 'open before its first day');
  assert.equal(seasonAt(at(2026, 12, 28, 0)), 0);
  assert.equal(seasonAt(at(2027, 1, 24, 23, 59)), 0);
  assert.equal(seasonAt(at(2027, 1, 25, 0)), 1);
  // Each season starts at its own midnight, also across the clock changes in spring and autumn.
  for (let n = 1; n < 40; n++) {
    const start = startOf(n);
    assert.equal(start.getHours(), 0);
    assert.equal(seasonAt(start), n);
    assert.equal(seasonAt(new Date(start - 1000)), n - 1);
  }
});

test('the time left counts days, then hours', () => {
  assert.equal(timeLeft(0, at(2026, 12, 28, 0)), SEASON_DAYS + ' days left');
  assert.equal(timeLeft(0, at(2027, 1, 23, 9)), '2 days left');
  assert.equal(timeLeft(0, at(2027, 1, 24, 9)), '15 hours left');
  assert.equal(timeLeft(0, at(2027, 1, 24, 23, 30)), 'Last hour');
});

test('every season has a level in each arcade game', () => {
  assert.deepEqual(Object.keys(GOALS).sort(), GAMES.map(g => g.id).sort());
  assert.ok(MEDALS.at(-1).at <= GAMES.length, 'gold can be reached');
  for (let season = 0; season < 6; season++) {
    for (const level of levels(season, box())) {
      assert.ok(level.text && level.need > 0 && !level.cleared, `${level.id} in season ${season}`);
    }
  }
  assert.notEqual(goalOf(0, 'durak').text, goalOf(1, 'durak').text);
  assert.equal(new Set(THEMES.map(t => t.name)).size, 13);
});

test('a goal that adds up is cleared once, on the run that reaches it', () => {
  const storage = box(), now = at(2027, 1, 2);
  const win = () => report('durak', { win: 1, bigWin: 0 }, { storage, now });
  assert.equal(win(), null);
  assert.equal(win(), null);
  assert.equal(levels(0, storage).find(l => l.id === 'durak').have, 2);
  assert.equal(win().cleared, 1);
  assert.equal(win(), null);
  const level = levels(0, storage).find(l => l.id === 'durak');
  assert.deepEqual([level.have, level.need, level.cleared], [3, 3, true]);
});

test('a goal for one run keeps the best run and does not add up', () => {
  const storage = box(), now = at(2027, 1, 2);
  const run = cleared => report('mazeWarden', { wave: 1, cleared }, { storage, now });
  run(5); run(4); run(5);
  assert.equal(levels(0, storage).find(l => l.id === 'mazeWarden').have, 5);
  assert.ok(run(8));
});

test('losing, other goals and unknown games count for nothing', () => {
  const storage = box(), now = at(2027, 1, 2);
  report('riverRun', { sea: 0 }, { storage, now });
  report('riverRun', { endless: 500 }, { storage, now });
  report('chess', { win: 1 }, { storage, now });
  assert.equal(storage.getItem(SAVE_KEY), null);
});

test('the levels reset with the season, and the medal stays', () => {
  const storage = box(), now = at(2027, 1, 20);
  const got = GAMES.map(g => {
    const goal = goalOf(0, g.id);
    return report(g.id, { [goal.sum || goal.best]: goal.need }, { storage, now }).medal;
  });
  assert.deepEqual(got, [null, null, 'bronze', null, null, 'silver', null, null, null, 'gold', null, null, null, null]);
  assert.ok(levels(1, storage).every(l => !l.cleared && l.have === 0));
  report('durak', { win: 1, bigWin: 1 }, { storage, now: at(2027, 1, 25) });
  assert.deepEqual(medals(storage), [{ season: 0, cleared: GAMES.length, medal: 'gold' }]);
});

test('medals start at three levels', () => {
  assert.deepEqual([0, 2, 3, 5, 6, 9, 10].map(medalFor), [null, null, 'bronze', 'bronze', 'silver', 'silver', 'gold']);
});

test('a broken save starts over instead of stopping the game', () => {
  for (const bad of ['{', 'null', '[]', '7']) {
    const storage = box(bad);
    assert.equal(levels(0, storage).length, GAMES.length);
    assert.ok(report('riverRun', { sea: 1 }, { storage, now: at(2027, 1, 2) }));
  }
});

test('each picture draws, with a medal and without', () => {
  for (let season = 0; season < THEMES.length; season++) {
    for (const medal of [null, ...MEDALS.map(m => m.id)]) assert.doesNotMatch(medalSvg(season, medal), /undefined|NaN/);
  }
});

// A goal that no game reports could never be cleared.
test('every goal is something its game reports', () => {
  for (const { id, slug } of GAMES) {
    const dir = new URL(`../games/${slug}/`, import.meta.url);
    const code = readdirSync(dir).filter(f => /\.(js|html)$/.test(f)).map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n');
    const calls = [...code.matchAll(new RegExp(`KamekoSeason\\?\\.report\\('${id}',([\\s\\S]*?)\\);`, 'g'))].map(m => m[1]).join(' ');
    assert.ok(calls, `${slug} reports nothing`);
    for (const goal of GOALS[id]) {
      const stat = goal.sum || goal.best;
      const named = new RegExp(`\\b${stat}:`).test(calls) || (id === 'astroSalon' && calls.includes('[G.mode]:'));
      assert.ok(named, `${slug} never reports ${stat}`);
    }
  }
});
