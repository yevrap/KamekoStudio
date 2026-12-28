import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';


const { build, OUT } = createRequire(import.meta.url)('../scripts/build-offline-files.js');
const root = new URL('../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8');

// shared/ holds classic scripts, so Node needs telling that this one is a module.
const installUrl = 'data:text/javascript;base64,' + Buffer.from(read('shared/install.js')).toString('base64');
const { makeBackup, readBackup, restoreBackup } = await import(installUrl);

function memoryStorage(entries = {}, limit = Infinity) {
  const map = new Map(Object.entries(entries));
  return {
    get length() { return map.size; },
    key: i => [...map.keys()][i],
    getItem: k => map.has(k) ? map.get(k) : null,
    setItem: (k, v) => { if (v.length > limit) throw new Error('full'); map.set(k, v); },
    removeItem: k => { map.delete(k); },
    all: () => Object.fromEntries(map)
  };
}

test('offline-files.js matches the files on disk', () => {
  assert.ok(fs.readFileSync(OUT, 'utf8') === build(),
    'offline-files.js is out of date, so installed copies would miss this change. Run: node scripts/bump-version.js');
});

test('arcade pages load nothing from other sites', () => {
  const pages = ['index.html', '3d.html', 'drafts/index.html',
    ...fs.readdirSync(new URL('games/', root)).map(g => 'games/' + g + '/index.html')]
    .filter(p => fs.existsSync(new URL(p, root)));
  for (const page of pages) {
    const outside = read(page).match(/<(?:script|link)[^>]+(?:src|href)="https?:[^"]*"/g);
    assert.equal(outside, null, page + ' would break offline');
  }
});

test('every Lab page notices a new version', () => {
  const pages = ['index.html', ...fs.readdirSync(new URL('drafts/', root)).map(d => d + '/index.html')]
    .map(p => 'drafts/' + p).filter(p => fs.existsSync(new URL(p, root)));
  for (const page of pages) {
    if (/http-equiv="refresh"/.test(read(page))) continue; // only forwards to another page
    assert.match(read(page), /<script src="[./]+shared\/settings\.js" data-gallery-depth="[12]"/, page);
  }
});

test('the installed app is called Vibe Arcade everywhere, and its icons exist', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  assert.deepEqual([manifest.name, manifest.short_name], ['Vibe Arcade', 'Vibe Arcade']);
  assert.match(read('index.html'), /apple-mobile-web-app-title" content="Vibe Arcade"/);
  assert.match(read('shared/settings.js'), /apple-mobile-web-app-title', 'content', 'Vibe Arcade'/);
  for (const icon of manifest.icons) assert.ok(fs.existsSync(new URL(icon.src, root)), icon.src);
});

test('a backup restores the saves it holds and leaves other keys alone', () => {
  const backup = readBackup(JSON.stringify(makeBackup(memoryStorage({ durak_wins: '7', theme: 'light' }))));
  const storage = memoryStorage({ durak_wins: '1', other: 'x' });
  restoreBackup(storage, backup.saves);
  assert.deepEqual(storage.all(), { durak_wins: '7', theme: 'light', other: 'x' });
});

test('a restore that runs out of room puts the old saves back', () => {
  const storage = memoryStorage({ a: '1' }, 5);
  assert.throws(() => restoreBackup(storage, { a: '2', b: '3', c: 'too long' }), /full/);
  assert.deepEqual(storage.all(), { a: '1' });
});

test('only an arcade backup is accepted', () => {
  for (const bad of ['', 'nope', 'null', '{}', '{"app":"kameko-arcade","format":1,"saves":{"a":1}}',
    '{"app":"kameko-arcade","format":1,"saves":[]}']) {
    assert.throws(() => readBackup(bad), /isn’t an arcade backup/);
  }
});
