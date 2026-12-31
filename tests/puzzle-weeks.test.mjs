// The puzzles' weekly levels (shared/puzzle/weeks.js), for the two games that play on without stopping.
import test from 'node:test';
import assert from 'node:assert/strict';
import { starAt, lit } from '../shared/puzzle/sky.js';
import { PER_WEEK, listWeeks, starWords, starRows, rowNow, allStars } from '../shared/puzzle/weeks.js';
import { weekAt, startOfWeek, startOf, weekName } from '../shared/season.js';
import { createEffects } from '../shared/puzzle/effects.js';
import * as drop from '../games/drop-merge/rules.js';
import * as block from '../games/block-fall/rules.js';
import { createGame as createDrop } from '../games/drop-merge/gameplay.js';
import { createGame as createBlock } from '../games/block-fall/gameplay.js';

test('four weeks make a season, and each starts on a Monday', () => {
  for (let season = 0; season < 14; season++) assert.deepEqual(startOfWeek(season * 4), startOf(season));
  for (let week = 0; week < 60; week++) {
    const day = startOfWeek(week);
    assert.equal(day.getDay(), 1);
    assert.equal(weekAt(day), week);
    if (week) assert.equal(weekAt(new Date(day - 1)), week - 1);
  }
  assert.equal(weekName(5), 'Paper Lanterns, week 2');
});

for (const [name, createGame, { goalFor }] of [['Drop & Merge', createDrop, drop], ['Block Fall', createBlock, block]]) {
  const open = (week, weeks = {}, saved = null) => { const g = createGame(createEffects()); g.today = () => week; g.weeks = weeks; g.load(saved, {}); return g; };

  test(`${name}: every level can be done and says what to do`, () => {
    for (let week = 0; week < 60; week++) for (let n = 0; n < 12; n++) {
      const goal = goalFor(week, n);
      const { say, ...rest } = goalFor(week, n);
      assert.deepEqual({ ...rest, words: say(2) }, { kind: goal.kind, need: goal.need, words: goal.say(2) });
      assert.ok([goal.need, 1].every(n => [true, false].every(more => goal.say(n, more).length <= 36)), 'too many words: ' + goal.say(goal.need));
      assert.ok(goal.need > 0 && ['rows', 'pairs', 3, 4, 5, 6].includes(goal.kind), JSON.stringify(goal));
    }
  });

  test(`${name}: levels follow each other, are reported, and go on past the seventh`, () => {
    const reports = [];
    globalThis.KamekoSeason = { report: (game, stats) => reports.push(stats) };
    try {
      const g = open(3);
      for (let i = 1; i <= PER_WEEK + 2; i++) { g.count('something else', 99); g.count(g.goal.kind, g.goal.need); assert.equal(g.doneIn(3), i); }
      assert.equal(reports.filter(r => r.level === 1).length, 9);
      assert.equal(g.goal.have, 0);
    } finally { delete globalThis.KamekoSeason; }
  });

  test(`${name}: the bar follows the goal, fills when it is done, then starts over`, () => {
    const g = open(3), wait = seconds => { for (let t = 0; t < seconds; t += 1 / 60) g.tick(1 / 60); };
    wait(2);
    assert.ok(g.progress() < 0.01 && !g.moving());
    g.goal.need = 4;
    g.count(g.goal.kind);
    assert.ok(g.moving());
    wait(2);
    assert.ok(Math.abs(g.progress() - 0.25) < 0.01 && !g.moving());
    g.count(g.goal.kind, 3);
    wait(0.8);
    assert.ok(g.progress() > 0.95);
    wait(2);
    assert.ok(g.progress() < 0.01 && !g.moving());
  });

  test(`${name}: a level half done waits for you; a new week starts over and keeps the old one`, () => {
    const g = open(3, { 1: 2, 3: 1 });
    g.count(g.goal.kind);
    const saved = JSON.parse(JSON.stringify(g.save()));
    assert.equal(open(3, { 3: 1 }, saved).goal.have, 1);
    assert.equal(open(3, { 3: 2 }, saved).goal.have, 0, 'the other device was further');
    const later = open(4, { 1: 2, 3: 1 }, saved);
    assert.equal(later.goal.have, 0);
    assert.equal(later.greeting, 'New week, new levels.');
    assert.deepEqual(listWeeks(later).map(w => [w.week, w.done]), [[4, 0], [3, 1], [1, 2]]);
    assert.match(starWords(later), /^3 stars, one for every level/);
  });

  test(`${name}: a level begun on Sunday still counts for that week on Monday`, () => {
    let week = 3;
    const g = open(3);
    g.today = () => week;
    week = 4;
    g.count(g.goal.kind, g.goal.need);
    assert.deepEqual([g.weeks, g.week], [{ 3: 1 }, 4]);
  });
}

test('every finished level has a star, always in the same place, and each game its own sky', () => {
  const open = createGame => { const g = createGame(createEffects()); g.weeks = { 0: 7, 2: 9 }; return g; };
  const g = open(createDrop), other = open(createBlock);
  for (let week = 0; week < 60; week++) for (let n = 0; n < PER_WEEK; n++) {
    const { x, y, r } = starAt(g, week, n);
    assert.deepEqual(starAt(g, week, n), { x, y, r });
    assert.ok(x > n && x < n + 1 && y - r * 1.25 > -0.2 && y + r * 1.25 < 1.2);
  }
  assert.notDeepEqual(starAt(g, 1, 0), starAt(other, 1, 0));
  assert.equal(lit(g).length, 16);
  assert.deepEqual(lit(g, 5).map(random => random()), lit(g).slice(-5).map(random => random()));
});

test('the stars you see are the levels you finished, never a number for the rest', () => {
  const g = createDrop(createEffects());
  const rows = weeks => { g.weeks = weeks; g.week = 3; return starRows(g); };
  assert.deepEqual(rows({}), []);
  for (const weeks of [{ 3: 18 }, { 1: 2, 3: 7 }, { 0: 9, 2: 14, 3: 1 }]) {
    assert.equal(rows(weeks).reduce((sum, r) => sum + r.lit, 0), allStars(g));
    assert.match(starWords(g), new RegExp(`^${allStars(g)} star`));
    assert.deepEqual(rowNow(g), rows(weeks)[0]);
  }
  // After the seventh star the constellation stays whole until the next one is lit.
  assert.deepEqual([0, 1, 7, 8, 18].map(n => { rows({ 3: n }); const r = rowNow(g); return [r.from, r.lit]; }), [[0, 0], [0, 1], [0, 7], [7, 1], [14, 4]]);
  assert.ok(starAt(g, 3, 15).x > 1 && starAt(g, 3, 15).x < 2);
});
