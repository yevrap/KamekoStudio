// Your stats (shared/stats.js): what counts as time played, two devices together, and the reminder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { GAMES } from '../shared/season.js';
import { report } from '../shared/medals.js';
import { addTime, playTime, week, timeText, rowsOf, gamesPlayed, profile, shortStats, reminder, createClock, playedAt, dayOf, SAVE_KEY } from '../shared/stats.js';

const { combine } = await import('data:text/javascript;base64,' + readFileSync(new URL('../shared/saves.js', import.meta.url)).toString('base64'));
const box = (data = {}) => ({ getItem: k => data[k] ?? null, setItem: (k, v) => { data[k] = String(v); }, data });
const noon = new Date(2027, 0, 10, 12).getTime(), DAY = 86400000;

test('time adds up by game and by day, and only two weeks of days are kept', () => {
  const storage = box();
  for (let ago = 20; ago >= 0; ago--) addTime(storage, 'durak', 60, noon - ago * DAY);
  addTime(storage, 'town', 30, noon);
  const time = playTime(storage), w = week(storage, noon);
  assert.deepEqual(time.games, { durak: 21 * 60, town: 30 });
  assert.equal(time.total, 21 * 60 + 30);
  assert.deepEqual([w.today, w.total, w.before], [90, 7 * 60 + 30, 7 * 60]);
  assert.equal(w.days[6].date.getDate(), 10);
  assert.equal(Object.keys(Object.values(JSON.parse(storage.data[SAVE_KEY]))[0].days).length, 14);
});

test('two devices add up, and importing again changes nothing', () => {
  const phone = box(), quest = box();
  addTime(phone, 'durak', 600, noon);
  addTime(quest, 'durak', 300, noon);
  addTime(quest, 'riverRun', 60, noon);
  const travels = ({ data }) => ({ [SAVE_KEY]: data[SAVE_KEY] });
  Object.assign(phone.data, combine(travels(phone), travels(quest)));
  assert.deepEqual(playTime(phone).games, { durak: 900, riverRun: 60 });
  addTime(phone, 'durak', 100, noon);
  addTime(quest, 'durak', 50, noon);
  Object.assign(phone.data, combine(travels(phone), travels(quest)));
  Object.assign(phone.data, combine(travels(phone), travels(quest)));
  assert.equal(playTime(phone).games.durak, 1050);
  assert.equal(week(phone, noon).today, 1110);
});

test('the clock counts only what is played, without long gaps, and keeps games apart', () => {
  const storage = box();
  let t = noon, id = 'durak';
  const clock = createClock({ who: () => id, storage, now: () => t });
  const run = (seconds, step = 1000) => { for (let i = 0; i < seconds * 1000; i += step) { t += step; clock.count(); } };
  clock.count();
  run(20);
  t += 3600000;                 // the phone was put away
  clock.count();
  run(10, 100);
  id = null;                    // a page over the town
  run(30);
  id = 'town';
  run(6);
  clock.rest();
  run(5);
  clock.save();
  assert.deepEqual(playTime(storage).games, { durak: 30, town: 5 + 4 });
});

test('the reminder speaks once a day, after as long as you asked for', () => {
  const storage = box();
  addTime(storage, 'durak', 4000, noon);
  assert.equal(reminder(storage, noon), null, 'off until you ask for it');
  storage.data.play_reminder = '120';
  assert.equal(reminder(storage, noon), null);
  storage.data.play_reminder = '60';
  assert.match(reminder(storage, noon), /1 h 6 min today/);
  assert.equal(reminder(storage, noon), null);
  assert.equal(reminder(storage, noon + DAY), null);
  addTime(storage, 'durak', 3600, noon + DAY);
  assert.match(reminder(storage, noon + DAY), /1 h today/);
});

test('times read well', () => {
  assert.deepEqual([0, 40, 60, 3599, 3600, 3660, 4e6].map(s => timeText(s)), ['0 min', 'Under a minute', '1 min', '59 min', '1 h', '1 h 1 min', '1,111 h 6 min']);
  assert.equal(timeText(3660, 'ru'), '1 ч 1 мин');
});

test('what you played before shows, wins and losses with their share', () => {
  const storage = box({ durak_wins: '3', durak_losses: '1', lastPlayed_durak: String(noon) });
  assert.deepEqual(rowsOf('durak', storage), [['Won', '3'], ['Lost', '1'], ['Win rate', '75%']]);
  assert.deepEqual(rowsOf('durak', storage, 'ru')[0], ['Победы', '3']);
  addTime(storage, 'riverRun', 60, noon);
  const me = profile(storage, noon);
  assert.deepEqual(me.games.map(g => g.id), ['riverRun', 'durak']);
  assert.deepEqual([me.favorite.id, me.name, me.total], ['riverRun', '', 60]);
  assert.match(shortStats('durak', storage, noon)[0][1], /Won: 3/);
  assert.match(shortStats(null, storage, noon).flat().join(' '), /2 of 13 played/);
});

test('nothing played, or a broken save, is an empty profile', () => {
  for (const bad of [undefined, '{', '[]', '7', '{"a":3,"b":{"games":{}}}']) {
    const storage = box(bad ? { [SAVE_KEY]: bad } : {});
    assert.deepEqual([profile(storage, noon).total, gamesPlayed(storage).length, week(storage, noon).total], [0, 0, 0]);
    assert.equal(shortStats(null, storage, noon).length, 2);
    addTime(storage, 'durak', 5, noon);
    assert.equal(playTime(storage).total, 5);
  }
});

test('each address counts for its own game', () => {
  assert.equal(playedAt('/KamekoStudio/games/river-run/'), 'riverRun');
  assert.equal(playedAt('/games/durak-dungeon/index.html'), 'lab');
  assert.equal(playedAt('/drafts/something/'), 'lab');
  for (const path of ['/', '/drafts/', '/stats.html', '/studio/games/river-run/']) assert.equal(playedAt(path), null, path);
});

// A row that counts something no game says or saves would never show.
test('every game has stats, and each counts something the game reports or saves', () => {
  for (const { id, slug } of GAMES) {
    const dir = new URL(`../games/${slug}/`, import.meta.url);
    const code = readdirSync(dir).filter(f => /\.(js|html)$/.test(f)).map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n');
    const calls = [...code.matchAll(new RegExp(`KamekoSeason\\?\\.report\\('${id}',([\\s\\S]*?)\\);`, 'g'))].map(m => m[1]).join(' ');
    const stats = {}, seen = new Set();
    for (const [, stat] of calls.matchAll(/\b(\w+):/g)) stats[stat] = 2;
    const storage = box();
    report(id, stats, { storage, now: new Date(noon) });
    const all = rowsOf(id, { getItem: key => { if (key === 'medal_saves') return storage.getItem(key); seen.add(key); return '2'; } });
    const src = readFileSync(new URL('../shared/stats.js', import.meta.url), 'utf8').match(new RegExp(`\\n  ${id}: ([\\s\\S]*?\\]\\])`))[1];
    for (const [, stat] of src.matchAll(/d\.(?:total|best)\('(\w+)'\)/g)) assert.ok(stats[stat], `${slug} never reports ${stat}`);
    for (const key of seen) assert.match(code, new RegExp(`\\b${key}\\b`), `${slug} never saves ${key}`);
    assert.ok(all.length >= 2, slug);
  }
});
