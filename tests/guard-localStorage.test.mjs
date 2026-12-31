import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = new URL('../', import.meta.url).pathname;
// shared/ holds classic scripts, so Node needs telling that this one is a module.
const { ruleFor } = await import('data:text/javascript;base64,' + fs.readFileSync(root + 'shared/saves.js').toString('base64'));

const files = ['index.html', '3d.html', 'season.html', 'medals.html', 'stats.html', 'prizes.html'];
for (const dir of ['shared', 'games', 'drafts']) {
  for (const file of fs.readdirSync(root + dir, { recursive: true })) {
    if (/\.(js|html)$/.test(file) && !file.startsWith('vendor')) files.push(path.join(dir, file));
  }
}
const code = files.map(file => fs.readFileSync(root + file, 'utf8')).join('\n');

test('every key a page saves is listed in shared/saves.js, so it is exported and cleared', () => {
  const found = new Set();
  const add = regex => { for (const [, key] of code.matchAll(regex)) found.add(key); };

  // localStorage.setItem('key', …), and keys built with a + after the quote.
  add(/localStorage\.(?:get|set|remove)Item\(\s*['"`]([^'"`$]+)['"`]/g);
  // Keys kept in constants: anything that starts with a game's name and an underscore.
  const games = new Set([...code.matchAll(/lastPlayed_([A-Za-z]+)/g)].map(m => m[1]));
  for (const game of [...games, 'arcade', 'arcadeTown', 'music', 'season', 'medal']) {
    add(new RegExp(`['"\`](${game}_[A-Za-z_]+)['"\`]`, 'g'));
  }
  add(/['"`](lastPlayed_[A-Za-z]+)['"`]/g);

  const elsewhere = [
    'arcade_opened',                      // sessionStorage: the arcade is open, so Home stays Home
    'arcadeTown_spot',                    // sessionStorage: where you stood, for one visit
    'durak_name_', 'lastPlayed_'          // the start of keys that are listed in full
  ];
  assert.ok(found.size > 80, 'the search found too little');
  const missing = [...found].filter(key => ruleFor(key) === undefined && !elsewhere.includes(key));
  assert.deepEqual(missing, [], 'add these to SAVES in shared/saves.js, with how two devices combine');
});
