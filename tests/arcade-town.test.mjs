import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GAMES } from '../shared/3d/games.js';
import * as town from '../shared/3d/town.js';

const { START, PLACES, SONG, GROUND, HOUSES, canStand, walk, placeAt, loudness, stereoShare, edgeFade, hopArc, doorOf, doorNear, nearestOpen } = town;

test('you can walk from the start to every place', () => {
  const cell = 0.5;
  const key = (i, j) => i + ',' + j;
  const seen = new Set([key(0, 0)]);
  const queue = [[0, 0]];
  const reached = new Set();
  while (queue.length) {
    const [i, j] = queue.shift();
    const place = placeAt(START.x + i * cell, START.z + j * cell);
    if (place) reached.add(place.name);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = [i + di, j + dj];
      if (seen.has(key(...next)) || !canStand(START.x + next[0] * cell, START.z + next[1] * cell)) continue;
      seen.add(key(...next));
      queue.push(next);
    }
  }
  assert.deepEqual([...reached].sort(), PLACES.map(p => p.name).sort());
});

test('no house stands on walkable ground or in another house', () => {
  const rects = HOUSES.map(h => ({ x0: h.x - h.w / 2, x1: h.x + h.w / 2, z0: h.z - h.d / 2, z1: h.z + h.d / 2 }));
  const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
  rects.forEach((r, i) => {
    assert.ok(!GROUND.some(g => overlap(r, g)), `house ${i} is on the path`);
    assert.ok(!rects.some((other, j) => j > i && overlap(r, other)), `house ${i} touches another`);
  });
});

test('walking slides along a wall and round the fountain, and never leaves the ground', () => {
  const along = walk({ x: -16, z: 18.95 }, 0.05, -0.05);
  assert.ok(along.x > -16 && along.z === 18.95);
  let p = { x: 0, z: 6 };
  for (let i = 0; i < 600; i++) {
    p = walk(p, 0.02, -0.05);
    assert.ok(canStand(p.x, p.z));
  }
  assert.ok(p.z < -2, `stuck at ${p.x}, ${p.z}`);
});

test('the song is full on the porch, faint in the square and silent in the courtyard', () => {
  const from = ({ x, z }) => loudness(Math.hypot(x - SONG.x, z - SONG.z));
  const [porch, square, courtyard] = PLACES.map(from);
  assert.equal(porch, 1);
  assert.ok(square > 0 && square < 0.05, `square ${square}`);
  assert.equal(courtyard, 0);
  assert.equal(stereoShare(2), 1);
  assert.equal(stereoShare(12), 0);
});

test('a song that starts and stops dead is faded at both ends', () => {
  assert.equal(edgeFade(0, 220), 0);
  assert.equal(edgeFade(100, 220), 1);
  assert.equal(edgeFade(220, 220), 0);
  assert.equal(edgeFade(5, NaN), 1);
});

test('a hop lands on the ground, and only where you may stand', () => {
  const level = hopArc({ x: START.x, y: 1.2, z: START.z }, { x: 1, y: 0, z: 0 });
  assert.ok(Math.abs(level.points.at(-1).y) < 1e-9);
  assert.ok(level.x > START.x + 2 && level.x < START.x + 6);
  assert.equal(level.ok, true);
  const intoHouse = hopArc({ x: START.x, y: 1.2, z: START.z }, { x: 0, y: 0.5, z: -0.87 });
  assert.equal(intoHouse.ok, false);
});

test('every arcade game has a door in the town, and every door opens a page', () => {
  const home = fs.readFileSync('index.html', 'utf8');
  const arcade = new Set([...home.matchAll(/href="games\/([\w-]+)\/" class="play-btn"/g)].map(m => m[1]));
  assert.ok(arcade.size >= 10);
  assert.deepEqual(GAMES.map(g => g.slug).filter(s => s !== 'lab').sort(), [...arcade].sort());
  for (const { url } of GAMES) assert.ok(fs.existsSync(url + 'index.html'), url);
  assert.equal(new Set(GAMES.map(g => g.at)).size, GAMES.length, 'two games share a door');
});

test('you can stand at every door, and get that game there', () => {
  const doors = GAMES.map(g => ({ ...doorOf(g.at), slug: g.slug }));
  for (const door of doors) {
    const spot = nearestOpen(door);
    assert.equal(doorNear(doors, spot.x, spot.z)?.slug, door.slug, `${door.slug} from ${spot.x}, ${spot.z}`);
  }
  assert.equal(doorNear(doors, START.x, START.z), null, 'you should not arrive at a door');
});
