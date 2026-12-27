import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../shared/music.js', import.meta.url), 'utf8');
const songs = [...source.matchAll(/\{ file: '([^']+)', title: '([^']+)', seconds: (\d+) \}/g)]
  .map(([, file, title, seconds]) => ({ file, title, seconds: Number(seconds) }));
const onDisk = fs.readdirSync(new URL('../shared/music/', import.meta.url)).filter(f => f.endsWith('.mp3'));

test('every song in the music player has its file, and every file is listed', () => {
  assert.deepEqual(songs.map(s => s.file).sort(), onDisk.sort());
});

test('songs stay small enough to stream on a phone', () => {
  for (const { file } of songs) {
    const { size } = fs.statSync(new URL('../shared/music/' + file, import.meta.url));
    assert.ok(size < 10e6, `${file} is ${(size / 1e6).toFixed(1)} MB; export it as a 160 kbps MP3`);
  }
});
