// An iPhone zooms in on a text box it finds small and stays there, unless the page says not to.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pages = [
  ...fs.readdirSync(ROOT).filter(f => f.endsWith('.html')),
  'drafts/index.html',
  ...['games', 'drafts'].flatMap(dir => fs.readdirSync(path.join(ROOT, dir)).map(name => `${dir}/${name}/index.html`))
].filter(f => fs.existsSync(path.join(ROOT, f)));

test('no page zooms in by itself (p1-105)', () => {
  assert.ok(pages.length > 20, 'found only ' + pages.length + ' pages');
  for (const page of pages) {
    const viewport = /<meta name="viewport" content="([^"]*)"/.exec(fs.readFileSync(path.join(ROOT, page), 'utf8'));
    assert.match(viewport?.[1] || '', /user-scalable=no/, page);
  }
});
