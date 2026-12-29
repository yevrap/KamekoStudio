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

test('the Lab has a place for everything on its list, and each one exists', async () => {
  const { LAB } = await import('../shared/lab.js'), { existsSync } = await import('node:fs');
  assert.ok(LAB.length <= town.LAB_SPOTS.length, 'the room is full: add places to LAB_SPOTS');
  assert.equal(new Set(LAB.map(g => g.slug)).size, LAB.length);
  for (const { slug, url } of LAB) {
    assert.ok(existsSync(new URL(`../${url}index.html`, import.meta.url)), slug);
    assert.ok(!GAMES.some(g => g.slug === slug), slug + ' is in the arcade too');
  }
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

test('up and down: you can climb to the arcade’s roof one jump at a time, and always land somewhere', () => {
  const { PLATFORMS, PICKS, ROOF, floorUnder, areaAt: area } = town;
  const at = name => PLATFORMS.find(p => p.name === name);
  const climbs = (list, jump = 1.35, apart = 2.6) => list.reduce((from, name) => {
    const to = at(name);
    assert.ok(to.top - from.top < jump - 0.2, `${name} is too high`);
    if (from.r && to.r) assert.ok(Math.hypot(to.x - from.x, to.z - from.z) - to.r - from.r < apart, `${name} is too far`);
    assert.ok(canStand(to.x, to.z, to.top), name);
    assert.equal(floorUnder(to.x, to.z, to.top).on, to);
    return to;
  }, { top: 0 });
  climbs(['step 1', 'step 2', 'step 3', 'step 4', 'roof', 'crate', 'tank']);
  climbs(['garden 1', 'garden 2']);
  climbs(['porch']);
  // From the ground a step is a wall, and you can walk round to it.
  assert.ok(!canStand(at('step 1').x, at('step 1').z));
  assert.ok(findPath(START, nearestOpen({ x: 10.6, z: -7.8 })), 'no way to the first step');
  // On the roof you are outside, over a hall you can still walk in.
  assert.equal(area(0, -15, ROOF), 'town');
  assert.equal(area(0, -15), 'arcade');
  assert.ok(canStand(0, -12) && canStand(0, -12, ROOF));
  // Wherever you walk or fall from the roof, there is something under you.
  for (let i = 0; i < 400; i++) {
    let p = { x: (i % 20 - 9.5) * 0.9, z: -20 + Math.floor(i / 20) * 0.5, up: ROOF };
    if (!canStand(p.x, p.z, p.up)) continue;
    for (let n = 0; n < 60; n++) {
      p = { ...p, ...walk(p, Math.sin(i) * 0.2, Math.cos(i) * 0.2) };
      const under = floorUnder(p.x, p.z, p.up);
      assert.ok(under, `nothing under ${p.x}, ${p.z}`);
      p.up = under.up;
      if (!canStand(p.x, p.z, p.up)) Object.assign(p, nearestOpen(p));       // it slides off what stands there
    }
  }
  assert.equal(new Set(PICKS.map(p => p.id)).size, PICKS.length);
  // Off an awning there is a way down to the square.
  let p = { x: 6.8, z: -8.3, up: at('right awning').top };
  for (let n = 0; n < 40 && p.up; n++) {
    p = { ...p, ...walk(p, 0, 0.1) };
    p.up = floorUnder(p.x, p.z, p.up).up;
  }
  assert.equal(p.up, 0);
});

test('in VR an arc or a line lands on top of a step, and goes no further', () => {
  const { groundAt } = town, step = town.PLATFORMS.find(p => p.name === 'step 1');
  const from = { x: 13.4, y: 1.4, z: step.z }, down = { x: -0.95, y: -0.16, z: 0 };
  const line = groundAt(from, down);
  assert.ok(line.ok && line.up === step.top, 'the line went past it');
  const arc = hopArc(from, { x: -0.8, y: 0.1, z: 0 });
  assert.ok(arc.ok);
  assert.equal(arc.points.length, 24);
  assert.equal(hopArc({ x: 0, y: 1.4, z: -12 }, { x: 0, y: 0.7, z: -0.7 }).up, undefined, 'from inside the arcade you hopped on its roof');
});

test('every game keeps a cabinet of its own, whatever was saved about where they stand', async () => {
  const { cleanSpots, usual, isUsual, swapped, canMove } = await import('../shared/3d/arrange.js');
  const all = town.CABINETS.map(c => c.name).sort();
  const full = spots => assert.deepEqual(Object.values(spots).sort(), all);
  full(usual());
  assert.ok(isUsual(cleanSpots(null)));
  const moved = swapped(usual(), 'river-run', 'lab');
  full(moved);
  assert.ok(!isUsual(moved));
  assert.deepEqual(cleanSpots(moved), moved);
  assert.ok(isUsual(swapped(moved, 'river-run', 'lab')));
  // A game that is new since you saved, two on one spot, and nonsense.
  const { 'line-up': gone, ...older } = moved;
  assert.equal(cleanSpots(older)['line-up'], gone);
  for (const bad of [{ 'river-run': 'back 4' }, { 'river-run': 'back 4', lab: 'back 4' }, { lab: 'left table', durak: 'front 1' }, { lab: 7 }, [], 'x', 3]) full(cleanSpots(bad));
  assert.ok(!canMove('durak') && !('durak' in cleanSpots({ durak: 'front 1' })));
});

test('there is no place in the town you can’t walk out of, on the ground or up high', () => {
  const { floorUnder, ROOF, PLATFORMS } = town, S = 0.1;
  const levels = [...new Set([0, ...PLATFORMS.map(p => p.top)])], id = (i, j, up) => `${i} ${j} ${up}`;
  const cells = new Map();
  for (let i = -215; i <= 230; i++) for (let j = -355; j <= 245; j++) {
    for (const up of levels) {
      const under = floorUnder(i * S, j * S, up);
      if (under && under.up === up && canStand(i * S, j * S, up)) cells.set(id(i, j, up), { i, j, up, from: [] });
    }
  }
  // One step over, on the same level or down to what is below. Turned round: who gets here from where.
  for (const c of cells.values()) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const i = c.i + di, j = c.j + dj;
    if (!canStand(i * S, j * S, c.up)) continue;
    let { up } = floorUnder(i * S, j * S, c.up);
    let to = cells.get(id(i, j, up));
    // Where you would land in something, the game slides you to the nearest open ground.
    if (!to) {
      const open = nearestOpen({ x: i * S, z: j * S }, up), x = Math.round(open.x / S), z = Math.round(open.z / S);
      const wall = inHall(open.x, open.z) !== inHall(c.i * S, c.j * S) && up < 3 && c.up > 3;
      assert.ok(!wall, `falling at ${i * S}, ${j * S} from ${c.up} you slide through the arcade's wall`);
      to = cells.get(id(x, z, (floorUnder(open.x, open.z, up) || {}).up));
    }
    if (to) to.from.push(c);
  }
  const start = cells.get(id(START.x / S, START.z / S, 0)), out = new Set([start]);
  for (const c of out) for (const f of c.from) out.add(f);
  const stuck = [...cells.values()].filter(c => !out.has(c)).map(c => `${(c.i * S).toFixed(1)}, ${(c.j * S).toFixed(1)} at ${c.up}`);
  assert.deepEqual(stuck.slice(0, 5), [], `${stuck.length} of ${cells.size} places`);
  assert.ok([...out].some(c => c.up === ROOF), 'it never looked on the roof');
});

test('with wings you go over everything, stay over the town, and always come down where you can stand', async () => {
  const { fly, lowest, landingAt, CEILING } = await import('../shared/3d/flight.js');
  const dt = 0.05;
  // Straight up, and no further than the ceiling.
  let p = { x: 0, z: 0, up: 0 };
  for (let n = 0; n < 200; n++) p = fly(p, 0, 0, dt, { rises: true });
  assert.equal(p.up, CEILING);
  // Let go anywhere over the town, and you land on something you can stand on, with a way home.
  for (let x = -24; x <= 31; x += 1.1) for (let z = -44; z <= 33; z += 1.1) {
    let q = { x, z, up: Math.max(6, lowest(x, z)) }, n = 0;
    while (!q.landed && n++ < 1200) q = fly(q, 0, 0, dt);
    assert.ok(q.landed && canStand(q.x, q.z, q.up), `from ${x.toFixed(1)}, ${z.toFixed(1)} you never land: ${JSON.stringify(q)}`);
    assert.ok(!inHall(q.x, q.z) || q.up >= town.ROOF, 'you came down through the roof');
  }
  // Pushed against a house or the arcade, you go up and over, never inside.
  for (const [x, z, dx, dz] of [[0, -4, 0, -1], [1, 14.5, 1, 0], [-2, -1, -1, 0], [18.5, -30, 0, -1], [18.5, -30, 1, 0]]) {
    let q = { x, z, up: 1 };
    for (let n = 0; n < 400; n++) {
      q = fly(q, dx * 0.25, dz * 0.25, dt);
      assert.ok(q.up >= lowest(q.x, q.z) - 0.06, `inside something at ${JSON.stringify(q)}`);
      if (q.landed) q.up += 0.5;
    }
    assert.ok(q.x >= -24 && q.x <= 31 && q.z >= -44 && q.z <= 33, 'you left the town');
    assert.ok(Math.hypot(q.x - x, q.z - z) > 6, `stuck at ${JSON.stringify(q)}`);
  }
  assert.equal(landingAt(0, -12, 10), town.ROOF);
});
