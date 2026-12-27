// Nothing in the arcade moves when it is pointed at (p1-66). A tile that lifts or
// a card that slides under a headset pointer slips out from under it, drops back,
// and flickers. Change the colour or the outline instead.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const styled = dir => readdirSync(new URL(dir, root), { recursive: true })
  .filter(f => /\.(css|html)$/.test(f)).map(f => dir + f);
const MOVES = /(^|[;\s])(transform|translate|scale|rotate|margin[\w-]*|top|bottom|left|right|--(shift|flip|select|fan)[\w-]*|--card-scale)\s*:/;

test('no :hover rule moves or resizes anything', () => {
  const bad = [];
  for (const file of ['index.html', '3d.html', ...styled('shared/'), ...styled('games/'), ...styled('drafts/')]) {
    const css = readFileSync(new URL(file, root), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, selector, body] of css.matchAll(/([^{}]*:hover[^{}]*)\{([^{}]*)\}/g)) {
      if (MOVES.test(body)) bad.push(`${file}: ${selector.trim()}`);
    }
  }
  assert.deepEqual(bad, []);
});
