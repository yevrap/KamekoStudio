import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeWeather, weathered, LASTS } from '../shared/3d/weather.js';
import { THEMES, cleanStyle } from '../shared/3d/style.js';
import { WEATHERS, SAVE_KEY, tickets } from '../shared/prizes.js';
import { STATIONS } from '../shared/3d/town.js';
import { combine } from '../shared/saves.js';

const box = (data = {}) => ({ data, getItem: k => data[k] ?? null, setItem(k, v) { data[k] = String(v); }, get length() { return Object.keys(data).length; }, key: i => Object.keys(data)[i] ?? null });
const rich = () => box({ durak_wins: '1' });          // a bronze medal: 20 tickets

test('every weather has a globe in the Workshop, and leaves the style you chose alone', () => {
  assert.equal(STATIONS.filter(s => s.name.startsWith('globe')).length, WEATHERS.length);
  for (const { id } of WEATHERS) for (const style of Object.values(THEMES)) {
    const before = JSON.stringify(style), over = weathered(style, id);
    assert.equal(JSON.stringify(style), before);
    assert.notEqual(over.air, style.air);
    for (const [key, value] of Object.entries(over)) if (key !== 'air') assert.equal(cleanStyle(over)[key], value, `${id}: ${key} is ${value}`);
  }
  assert.equal(weathered(THEMES.sunny, null), THEMES.sunny);
});

test('you pay when you walk out into it, and until then it can go back', () => {
  const storage = rich(), w = makeWeather(storage);
  w.toggle('snow');
  assert.deepEqual([w.now(), tickets(storage)], ['snow', 20]);
  assert.equal(makeWeather(storage).now(), 'snow', 'picked on the Prizes page, it is lost on the way to the town');
  w.toggle('snow');
  assert.deepEqual([w.now(), w.tick(1), tickets(storage)], [null, null, 20]);
  w.toggle('snow');
  w.toggle('rain');
  assert.equal(w.tick(0.1), 'began');
  assert.deepEqual([w.now(), w.minutes('rain'), w.minutes('snow'), tickets(storage)], ['rain', 10, 0, 18]);
});

test('ten minutes outside, which you can stop and go on with, also after a closed page', () => {
  const storage = rich(), w = makeWeather(storage);
  w.toggle('stars');
  w.tick(0.1);
  for (let t = 0; t < LASTS / 2; t++) assert.equal(w.tick(1), null);
  w.toggle('stars');
  assert.equal(w.tick(100), null);
  const again = makeWeather(storage);
  assert.deepEqual([again.now(), again.minutes('stars')], [null, 5]);
  w.toggle('stars');
  again.load();
  assert.equal(again.now(), 'stars', 'what another page changed is not seen');
  again.toggle('stars');
  again.toggle('stars');
  assert.equal(makeWeather(storage).now(), 'stars');
  let news = null, seconds = 0;
  while (!news) { news = again.tick(1); seconds++; }
  assert.deepEqual([news, seconds, again.now(), again.minutes('stars'), tickets(storage)], ['over', LASTS / 2, null, 0, 18]);
});

test('without the tickets there is none, and you are never left owing', () => {
  const none = makeWeather(box());
  none.toggle('snow');
  assert.deepEqual([none.canHave('snow'), none.now()], [false, null]);
  const storage = rich(), w = makeWeather(storage);
  w.toggle('snow');
  storage.setItem(SAVE_KEY, JSON.stringify({ paid: { 'sky-peach': 19 } }));
  assert.deepEqual([w.tick(1), w.now(), tickets(storage)], ['short', null, 1]);
});

test('a broken save is clear skies, and two devices keep the more of either', () => {
  for (const bad of ['{', 'null', '[]', '7', '{"on":"fog","left":{"fog":9}}', '{"on":"","left":{"snow":"x"}}']) {
    assert.equal(makeWeather(box({ arcadeTown_weather: bad })).now(), null, bad);
  }
  const both = combine({ arcadeTown_weather: '{"on":null,"left":{"snow":60}}' }, { arcadeTown_weather: '{"on":"rain","left":{"snow":120,"rain":30}}' });
  assert.deepEqual(JSON.parse(both.arcadeTown_weather).left, { snow: 120, rain: 30 });
});
