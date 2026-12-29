import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';


const { build, OUT } = createRequire(import.meta.url)('../scripts/build-offline-files.js');
const root = new URL('../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8');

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

test('no link is committed that leads out of the repo, or GitHub Pages cannot publish the site', () => {
  const links = execFileSync('git', ['ls-files', '-s'], { cwd: root, encoding: 'utf8' }).split('\n').filter(l => l.startsWith('120000')).map(l => l.split('\t')[1]);
  assert.deepEqual(links, ['.agents/skills']);
});
