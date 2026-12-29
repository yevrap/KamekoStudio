import test from 'node:test';
import assert from 'node:assert/strict';
import { TOWN_GROUPS, THEMES, DEFAULT_STYLE, cleanStyle, themeOf, mixed } from '../shared/3d/style.js';

const fields = TOWN_GROUPS.flatMap(g => g.fields);

test('every theme is a full set of choices that are on offer', () => {
  assert.deepEqual(fields.find(f => f.key === 'theme').options.map(o => o[0]).sort(), Object.keys(THEMES).sort());
  for (const [name, style] of Object.entries(THEMES)) {
    assert.deepEqual(cleanStyle(style), { ...DEFAULT_STYLE, ...style }, name);
    assert.equal(themeOf(style), name);
    for (const f of fields.filter(f => f.key !== 'theme' && f.key !== 'where' && !f.key.startsWith('stand'))) {
      assert.ok(f.options ? f.options.some(o => o[0] === style[f.key]) : f.colors.includes(style[f.key]), `${name}: ${f.key} ${style[f.key]} has no button`);
    }
  }
});

test('changing a part leaves the theme, and the time of day does not', () => {
  assert.equal(themeOf({ ...THEMES.snow, trees: 'palm' }), 'none');
  assert.equal(themeOf({ ...THEMES.snow, time: 'sunset' }), 'snow');
});

test('a mixed town and a broken save are still whole towns', () => {
  for (let i = 0; i < 50; i++) {
    const style = mixed();
    assert.deepEqual(cleanStyle(style), { ...DEFAULT_STYLE, ...style });
  }
  assert.deepEqual(cleanStyle({ trees: 'cactus', sky: 5 }), DEFAULT_STYLE);
});
