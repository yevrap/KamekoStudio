// The cellar under the Lab: its rooms (shared/3d/cellar-plan.js) and what happens there
// (shared/3d/cellar-rules.js). A simple player walks and hits its way through all of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CELLAR_ROOMS, CELLAR_DOORS, CELLAR_SPOTS, ARRIVE, open, roomAt, fits, barrelsOf } from '../shared/3d/cellar-plan.js';
import { createRun, HEARTS, REACH, cellarSave, keepRun, clock, CELLAR_KEY } from '../shared/3d/cellar-rules.js';
import { canStand, walk, findPath, areaAt, doorOf, doorNear, groundAt, hopArc, placeAt, STATIONS } from '../shared/3d/town.js';
import { findPrize, owns } from '../shared/prizes.js';
import { combine } from '../shared/saves.js';

const DT = 1 / 60;
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const store = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const last = CELLAR_ROOMS.length - 1;
const into = room => ({ x: CELLAR_ROOMS[room].x, z: CELLAR_ROOMS[room].z + CELLAR_ROOMS[room].d / 2 - 1 });
const empty = (run, room) => run.foes.splice(0, run.foes.length, ...run.foes.filter(f => f.room !== room));

test('you can stand at everything in the cellar, and it is its own area', () => {
  const doors = CELLAR_SPOTS.map(s => ({ ...doorOf(s.name), name: s.name }));
  assert.ok(canStand(ARRIVE.x, ARRIVE.z));
  assert.equal(doorNear(doors, ARRIVE.x, ARRIVE.z), null);
  assert.equal(areaAt(ARRIVE.x, ARRIVE.z), 'cellar');
  assert.equal(placeAt(ARRIVE.x, ARRIVE.z).name, 'The cellar');
  for (const { name, stand } of CELLAR_SPOTS) {
    assert.ok(canStand(stand.x, stand.z), name);
    assert.equal(doorNear(doors, stand.x, stand.z).name, name);
    assert.ok(!STATIONS.some(s => s.name === name), name + ' is a name in another room');
  }
});

test('every creature, jar and barrel has room, and none waits at the door', () => {
  const run = createRun(dice(1));
  for (const f of run.foes) {
    const room = CELLAR_ROOMS[f.room];
    assert.ok(fits(room, f.x, f.z, f.r), `${f.kind} in ${room.name}`);
    for (const d of CELLAR_DOORS.filter(d => d.b === f.room)) assert.ok(Math.hypot(d.x - f.x, d.z - f.z) > 3, `${f.kind} at the door of ${room.name}`);
  }
  for (const jar of run.jars) assert.ok(fits(CELLAR_ROOMS[jar.room], jar.x, jar.z, 0.2));
  for (const r of CELLAR_ROOMS) for (const b of barrelsOf(r)) assert.equal(CELLAR_ROOMS[roomAt(b.x, b.z)], r);
});

test('doors: shut until you take the joystick, shut while you fight, and there is a way to each room', () => {
  const run = createRun(dice(2));
  assert.ok(open.every(o => !o));
  run.arm();
  assert.deepEqual([...open], [true, false, false, false, false]);
  let from = ARRIVE;
  for (const room of [1, 2, 3, 4, 5]) {
    const at = into(room);
    if (room !== 3) assert.ok(findPath(from, at), 'no way to ' + CELLAR_ROOMS[room].name);
    assert.ok(run.update(DT, at).some(e => e.type === 'shut' && e.room === room));
    assert.ok(open.every(o => !o), 'a door is open while you fight');
    empty(run, room);
    assert.ok(run.update(DT, at).some(e => e.type === 'quiet'));
    from = at;
  }
  assert.ok(open.every(o => o));
  assert.ok(findPath(from, ARRIVE), 'no way back');
  assert.ok(run.canOpen() && run.openChest() > 0 && run.openChest() === null);
});

test('in VR you cannot point or hop through a wall or a shut door', () => {
  const run = createRun(dice(3)), hand = { x: ARRIVE.x, y: 1.4, z: -1 };
  const toward = (x, z) => { const d = { x: x - hand.x, y: -hand.y, z: z - hand.z }, l = Math.hypot(d.x, d.y, d.z); return { x: d.x / l, y: d.y / l, z: d.z / l }; };
  assert.equal(groundAt(hand, toward(ARRIVE.x, -6)).ok, false);
  assert.equal(hopArc({ ...hand, z: -2.4 }, { x: 0, y: 0.5, z: -0.86 }).ok, false);
  run.arm();
  assert.equal(groundAt(hand, toward(ARRIVE.x, -6)).ok, true);
  assert.equal(groundAt(hand, toward(ARRIVE.x + 3, -6.5)).ok, false, 'through the wall beside the door');
});

test('a swing hits what is in front of you and in reach, and nothing else', () => {
  const run = createRun(dice(4)), at = into(1);
  run.arm();
  run.update(DT, at);
  const [a, b] = run.foes.filter(f => f.room === 1);
  Object.assign(a, { x: at.x, z: at.z - 1.2 });
  Object.assign(b, { x: at.x, z: at.z - REACH - b.r - 0.2 });
  assert.equal(run.swing(at, 0).length, 0, 'it hit behind you');
  assert.equal(run.swing(at, Math.PI), null, 'too soon after the last one');
  for (let i = 0; i < 30; i++) run.update(DT, { x: at.x, z: at.z + 0.4 });
  Object.assign(a, { x: at.x, z: at.z - 1.2 });
  Object.assign(b, { x: at.x, z: at.z - REACH - b.r - 0.2 });
  assert.deepEqual(run.swing(at, Math.PI).map(e => e.type), ['hit']);
  assert.ok(a.life === 1 && b.life === 2);
});

test('a hit bubble flies back and breaks the flask that blew it', () => {
  const run = createRun(dice(5)), at = into(2);
  run.arm();
  run.update(DT, at);
  run.foes.splice(0, run.foes.length, ...run.foes.filter(f => f.room === 2).slice(0, 1));
  const [f] = run.foes;
  let blown = false, broken = false;
  for (let i = 0; i < 60 * 12 && !broken; i++) {
    const events = run.update(DT, at);
    blown ||= events.some(e => e.type === 'blow');
    broken = events.some(e => e.type === 'gone');
    const b = run.bubbles.find(b => !b.yours && Math.hypot(b.x - at.x, b.z - at.z) < 1.2);
    if (b) run.strikeAt({ x: b.x, y: b.y, z: b.z }, 0.2, at);
  }
  assert.ok(blown && broken && !run.foes.includes(f));
});

test('the big one falls apart into three, and hearts run out, once at a time', () => {
  const run = createRun(dice(6)), at = into(last);
  run.arm();
  run.update(DT, at);
  const big = run.foes.find(f => f.kind === 'big');
  big.life = 1;
  run.strikeAt({ x: big.x, y: big.y, z: big.z }, 0.2, at);
  assert.equal(run.foes.filter(f => f.room === last && f.kind === 'goo').length, 3);
  let hurts = 0, out = 0, t = 0;
  for (; t < 60 * 60 && !out; t++) for (const e of run.update(DT, at)) { hurts += e.type === 'hurt'; out += e.type === 'out'; }
  assert.equal(hurts, HEARTS);
  assert.ok(out === 1 && t > 60 * 4, 'your hearts were gone in ' + t / 60 + ' seconds');
  assert.deepEqual(run.update(DT, at), []);
});

// Someone who walks straight at things and hits when they are near: no dodging at all.
function play(seed, careful) {
  const run = createRun(dice(seed));
  let at = { x: ARRIVE.x, z: ARRIVE.z }, hearts = [];
  run.arm();
  for (const room of [1, 2, 3, 4, 5]) {
    const goal = into(room);
    if (room === 3) goal.x -= 1.8;
    for (let t = 0; t < 60 * 90; t++) {
      if (run.over) return { run, room };
      if (!run.fighting && run.isQuiet(room)) break;
      let to = goal;
      const foe = run.fighting && run.nearest(at, 30);
      if (foe) {
        to = foe;
        const d = Math.hypot(foe.x - at.x, foe.z - at.z) - foe.r;
        if (d < 1.2 && t % 24 === 0) run.swing(at, Math.atan2(foe.x - at.x, foe.z - at.z));
        if (careful && d < 0.9) to = { x: 2 * at.x - foe.x, z: 2 * at.z - foe.z };
      } else if (!run.fighting) {
        const path = findPath(at, goal);
        if (path) to = path[0];
      }
      const l = Math.hypot(to.x - at.x, to.z - at.z);
      if (l > 0.1) at = { ...walk(at, (to.x - at.x) / l * 4 * DT, (to.z - at.z) / l * 4 * DT) };
      run.update(DT, at);
    }
    if (!run.isQuiet(room)) return { run, room, stuck: true };
    hearts.push(run.hearts);
  }
  return { run, room: 6, hearts };
}
test('somebody a little careful gets through, in a few minutes', t => {
  const runs = Array.from({ length: 24 }, (_, i) => play(i * 97 + 5, true)), rash = Array.from({ length: 24 }, (_, i) => play(i * 97 + 5, false));
  const won = runs.filter(r => r.room === 6), dashed = rash.filter(r => r.room === 6);
  t.diagnostic(`careful: ${won.length} of 24, ${Math.round(won.reduce((s, r) => s + r.run.time, 0) / won.length)} s, ${(won.reduce((s, r) => s + r.run.hearts, 0) / won.length).toFixed(1)} hearts left; rash: ${dashed.length} of 24; out in rooms ${rash.concat(runs).filter(r => r.room < 6).map(r => r.room)}`);
  assert.ok(!runs.concat(rash).some(r => r.stuck), 'a room never gets quiet');
  assert.ok(won.length >= 16, `only ${won.length} of 24 get through`);
});

test('going up keeps what is quiet and gives your hearts back', () => {
  const run = createRun(dice(8)), at = into(1);
  run.arm();
  run.update(DT, at);
  empty(run, 1);
  run.update(DT, at);
  run.hearts = 1;
  run.leave();
  assert.equal(run.hearts, HEARTS);
  assert.deepEqual([...open], [true, true, false, false, false]);
});

test('the first time brings the little goo home, the fastest is kept, and two devices combine', () => {
  const storage = store(), goo = findPrize('hat', 'goo');
  assert.equal(cellarSave(storage), null);
  assert.ok(!owns(goo, storage));
  assert.deepEqual(keepRun(130.4, storage, 1000), { first: true, fastest: false });
  assert.ok(owns(goo, storage));
  assert.deepEqual(keepRun(150, storage, 2000), { first: false, fastest: false });
  assert.deepEqual(keepRun(99, storage, 3000), { first: false, fastest: true });
  assert.deepEqual(cellarSave(storage), { won: 1000, best: 99 });
  const both = combine({ [CELLAR_KEY]: JSON.stringify({ won: 1000, best: 99 }) }, { [CELLAR_KEY]: JSON.stringify({ won: 500, best: 140 }) });
  assert.deepEqual(JSON.parse(both[CELLAR_KEY]), { won: 500, best: 99 });
  storage.setItem(CELLAR_KEY, 'broken');
  assert.equal(cellarSave(storage), null);
  assert.equal(clock(130.4), '2:10');
  assert.equal(clock(59.8), '1:00');
});
