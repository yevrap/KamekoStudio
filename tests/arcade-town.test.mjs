import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GAMES } from '../shared/3d/games.js';
import * as town from '../shared/3d/town.js';

const { START, PLACES, GROUND, HOUSES, HALL, canStand, walk, findPath, placeAt, inHall, hopArc, doorOf, doorNear, nearestOpen, landing, onMap, fromMap, SHOPS, STATIONS, areaAt, throughDoor, insideOf, outsideOf, TOUCHABLE, LAMPS } = town;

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
  const rects = HOUSES.concat(HALL).map(h => ({ x0: h.x - h.w / 2, x1: h.x + h.w / 2, z0: h.z - h.d / 2, z1: h.z + h.d / 2 }));
  const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;
  rects.forEach((r, i) => {
    if (i < HOUSES.length) assert.ok(!GROUND.some(g => overlap(r, g)), `house ${i} is on the path`);
    assert.ok(!rects.some((other, j) => j > i && overlap(r, other)), `house ${i} touches another`);
  });
});

test('walking slides along a wall and round the fountain, and never leaves the ground', () => {
  const along = walk({ x: -16, z: 18.95 }, 0.05, -0.05);
  assert.ok(along.x > -16 && along.z === 18.95);
  let p = { x: -5, z: 6 };
  for (let i = 0; i < 600; i++) {
    p = walk(p, 0.02, -0.05);
    assert.ok(canStand(p.x, p.z));
  }
  assert.ok(p.z < -2, `stuck at ${p.x}, ${p.z}`);
});

test('straight ahead from the start is the arcade, and you walk in', () => {
  let p = START;
  for (let i = 0; i < 400 && !inHall(p.x, p.z); i++) p = walk(p, 0, -0.05);
  assert.ok(inHall(p.x, p.z), `stopped at ${p.x}, ${p.z}`);
});

test('a tap finds a way round walls and cabinets to every game, from everywhere', () => {
  const stands = [...GAMES.map(g => g.at), ...SHOPS.map(s => s.slug), 'map', 'medals', 'prizes'].map(at => nearestOpen(doorOf(at).stand));
  const corners = PLACES.map(p => nearestOpen(p));
  for (const from of [START, ...corners, ...stands]) {
    for (const to of stands) {
      const path = findPath(from, to);
      assert.ok(path && path.length, `no way from ${from.x}, ${from.z} to ${to.x}, ${to.z}`);
      assert.deepEqual(path.at(-1), { x: to.x, z: to.z });
      let here = from;
      for (const next of path) {
        const steps = Math.ceil(Math.hypot(next.x - here.x, next.z - here.z) / 0.1);
        for (let i = 1; i <= steps; i++) {
          const x = here.x + (next.x - here.x) * i / steps, z = here.z + (next.z - here.z) * i / steps;
          assert.ok(canStand(x, z), `walks through something at ${x}, ${z}`);
        }
        here = next;
      }
    }
  }
  assert.equal(findPath(START, { x: 60, z: 60 }), null);
});

test('a hop lands on the ground, and only where you may stand', () => {
  const level = hopArc({ x: START.x, y: 1.2, z: START.z }, { x: 1, y: 0, z: 0 });
  assert.ok(Math.abs(level.points.at(-1).y) < 1e-9);
  assert.ok(level.x > START.x + 2 && level.x < START.x + 6);
  assert.equal(level.ok, true);
  const porch = PLACES.find(p => p.name === 'The porch');
  const intoHouse = hopArc({ x: porch.x, y: 1.2, z: porch.z }, { x: 0, y: 0.5, z: -0.87 });
  assert.equal(intoHouse.ok, false);
});

test('every arcade game has a door in the town, and every door opens a page', () => {
  const home = fs.readFileSync('index.html', 'utf8');
  const arcade = new Set([...home.matchAll(/href="games\/([\w-]+)\/" class="play-btn"/g)].map(m => m[1]));
  assert.ok(arcade.size >= 10);
  assert.deepEqual(GAMES.map(g => g.slug).filter(s => s !== 'lab').sort(), [...arcade].sort());
  for (const { url } of GAMES) assert.ok(fs.existsSync(url + 'index.html'), url);
  assert.equal(new Set(GAMES.map(g => g.at)).size, GAMES.length, 'two games share a place');
});

test('you can stand at every door, and get that game there', () => {
  const doors = [...GAMES, ...['wardrobe', 'workshop', 'map', 'medals', 'prizes'].map(slug => ({ slug, at: slug }))].map(g => ({ ...doorOf(g.at), slug: g.slug }));
  for (const door of doors) {
    const spot = nearestOpen(door.stand);
    assert.equal(doorNear(doors, spot.x, spot.z)?.slug, door.slug, `${door.slug} from ${spot.x}, ${spot.z}`);
  }
  assert.equal(doorNear(doors, START.x, START.z), null, 'you should not arrive at a door');
});

test('picking any named place on the map takes you there, and a wood far off does not', () => {
  for (const place of PLACES) {
    const there = landing(place);
    assert.ok(there && canStand(there.x, there.z), place.name);
    assert.equal(placeAt(there.x, there.z).name, place.name);
    const { x, y } = onMap(place), back = fromMap({ x, y });
    assert.ok(x > 0 && x < 1 && y > 0 && y < 1 && Math.hypot(back.x - place.x, back.z - place.z) < 1e-9);
  }
  assert.equal(landing({ x: -20, z: -38 }), null);
});

test('in the shops you can stand at everything, and walk in and out at the doors', () => {
  const doors = STATIONS.map(s => ({ ...doorOf(s.name), name: s.name }));
  for (const { name, room, stand } of STATIONS) {
    assert.ok(canStand(stand.x, stand.z), name);
    assert.equal(areaAt(stand.x, stand.z), room);
    assert.equal(doorNear(doors, stand.x, stand.z).name, name);
    assert.equal(throughDoor(stand.x, stand.z), null, name + ' is in the doorway');
    assert.ok(findPath(insideOf(room), stand), 'no way to ' + name);
  }
  for (const { slug, out } of SHOPS) {
    const come = (from, dx, dz) => {
      let p = from;
      for (let i = 0; i < 100 && !throughDoor(p.x, p.z); i++) p = walk(p, dx, dz);
      return throughDoor(p.x, p.z);
    };
    assert.equal(throughDoor(outsideOf(slug).x, outsideOf(slug).z), null);
    assert.equal(throughDoor(insideOf(slug).x, insideOf(slug).z), null);
    assert.deepEqual(come(outsideOf(slug), -out * 0.05, 0), { slug, into: true });
    assert.deepEqual(come(insideOf(slug), 0, 0.05), { slug, into: false });
  }
  assert.equal(areaAt(START.x, START.z), 'town');
});

test('you can walk up to the fountain, the pond and the neighbor, and no game loses its button to them', () => {
  const others = [...town.CABINETS.map(c => c.name), ...town.TABLES.map(t => t.name), ...SHOPS.map(s => s.slug), 'map', 'medals', 'prizes'];
  const doors = [...others, ...TOUCHABLE].map(name => ({ ...doorOf(name), name }));
  for (const { name, stand } of doors) {
    const at = nearestOpen(stand);
    assert.equal(doorNear(doors, at.x, at.z).name, name);
    assert.ok(findPath(START, at), 'no way to ' + name);
  }
  assert.equal(doorNear(doors, START.x, START.z), null);
  for (const { x, z } of LAMPS) assert.ok(!town.HOUSES.some(h => Math.abs(x - h.x) < h.w / 2 && Math.abs(z - h.z) < h.d / 2), `the lamp at ${x}, ${z} is in a house`);
});
