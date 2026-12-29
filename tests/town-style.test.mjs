import test from 'node:test';
import assert from 'node:assert/strict';
import { TOWN_GROUPS, PARTS, THEMES, DEFAULT_STYLE, cleanStyle, themeOf, partOf, fromTheme, mixed } from '../shared/3d/style.js';

const fields = TOWN_GROUPS.flatMap(g => g.fields);

test('every theme is a full set of choices that are on offer', () => {
  assert.deepEqual(fields.find(f => f.key === 'theme').options.map(o => o[0]).sort(), Object.keys(THEMES).sort());
  for (const [name, style] of Object.entries(THEMES)) {
    assert.deepEqual(cleanStyle(style), { ...DEFAULT_STYLE, ...style }, name);
    assert.equal(themeOf(style), name);
    for (const part of PARTS) assert.equal(partOf(style, part), name, `${part.id} of ${name} looks like another theme's`);
    for (const key of ['time', 'air']) assert.ok(fields.find(f => f.key === key).options.some(o => o[0] === style[key]));
  }
});

test('every choice of a theme belongs to one part', () => {
  assert.deepEqual([...PARTS.flatMap(p => p.keys), 'time', 'air'].sort(), Object.keys(THEMES.sunny).sort());
});

test('changing a part leaves the theme, and the time of day does not', () => {
  assert.equal(themeOf({ ...THEMES.snow, trees: 'palm' }), 'none');
  assert.equal(themeOf({ ...THEMES.snow, ...fromTheme('candy', PARTS[0]) }), 'none');
  assert.equal(themeOf({ ...THEMES.snow, time: 'sunset', air: 'bubbles' }), 'snow');
  assert.equal(partOf({ ...THEMES.snow, roofA: '#123456' }, PARTS[0]), 'own');
});

test('a mixed town and a broken save are still whole towns', () => {
  for (let i = 0; i < 50; i++) {
    const style = mixed();
    assert.deepEqual(cleanStyle(style), { ...DEFAULT_STYLE, ...style });
  }
  assert.deepEqual(cleanStyle({ trees: 'cactus', sky: 5 }), DEFAULT_STYLE);
});
