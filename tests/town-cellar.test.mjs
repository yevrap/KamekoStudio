// The cellar under the Lab: its rooms (shared/3d/cellar-plan.js) and what happens there
// (shared/3d/cellar-rules.js). A simple player walks and hits its way through all of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CELLAR_ROOMS, CELLAR_DOORS, CELLAR_SPOTS, ARRIVE, open, roomAt, fits, barrelsOf } from '../shared/3d/cellar-plan.js';
import { createRun, HEARTS, REACH, KITS, SIDES, cellarSave, keepRun, clock, CELLAR_KEY } from '../shared/3d/cellar-rules.js';
import { canStand, walk, findPath, areaAt, doorOf, doorNear, groundAt, hopArc, placeAt, STATIONS } from '../shared/3d/town.js';
import { BOOSTS, findPrize, owns } from '../shared/prizes.js';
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

// Someone who walks straight at things and hits when they are near: no dodging at all. Careful
// steps back every time. 'human' thinks only a few times a second, and doesn't always step back.
function play(seed, careful, kit = 'joystick', side = null) {
  const run = createRun(dice(seed));
  const roll = dice(seed + 7), away = kit === 'yoyo' ? 1.8 : 0.9;
  let at = { x: ARRIVE.x, z: ARRIVE.z }, hearts = [], step = null;
  run.arm(kit);
  run.beside(side);
  for (const room of [1, 2, 3, 4, 5]) {
    const goal = into(room);
    if (room === 3) goal.x -= 1.8;
    let path = null;
    for (let t = 0; t < 60 * 90; t++) {
      if (run.over) return { run, room };
      if (!run.fighting && run.isQuiet(room)) break;
      let to = goal;
      const foe = run.fighting && run.nearest(at, 30);
      if (foe) {
        to = foe;
        const d = Math.hypot(foe.x - at.x, foe.z - at.z) - foe.r;
        if (d < (kit === 'yoyo' ? 2.9 : 1.2) && t % 24 === 0) run.swing(at, Math.atan2(foe.x - at.x, foe.z - at.z));
        if (careful === 'human') {
          if (t % 18 === 0) step = d < away && roll() < 0.6 ? { x: at.x - foe.x, z: at.z - foe.z } : { x: foe.x - at.x, z: foe.z - at.z };
          if (step) to = { x: at.x + step.x, z: at.z + step.z };
        } else if (careful && d < away) to = { x: 2 * at.x - foe.x, z: 2 * at.z - foe.z };
      } else if (!run.fighting) {
        // Looking for a way is slow, so not on every frame.
        if (!path || t % 12 === 0) path = findPath(at, goal);
        if (path && Math.hypot(path[0].x - at.x, path[0].z - at.z) < 0.12 && path.length > 1) path.shift();
        if (path) to = path[0];
      }
      const l = Math.hypot(to.x - at.x, to.z - at.z);
      if (l > 0.1) {
        const [dx, dz] = [(to.x - at.x) / l * 4 * DT, (to.z - at.z) / l * 4 * DT], next = walk(at, dx, dz);
        // Round a barrel that is in the way.
        at = Math.hypot(next.x - at.x, next.z - at.z) > 0.01 ? { ...next } : { ...walk(at, t % 240 < 120 ? -dz : dz, t % 240 < 120 ? dx : -dx) };
      }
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

// ─── What you take along ───────────────────────────────────────────────────

const inFirst = (kit, side = null) => {
  const run = createRun(dice(9)), at = into(1);
  run.arm(kit);
  run.beside(side);
  const events = run.update(DT, at), [a, b] = run.foes.filter(f => f.room === 1);
  for (const f of run.foes) f.wait = 99;
  return { run, at, a, b, events };
};
const pass = (run, at, seconds) => { const all = []; for (let i = 0; i < seconds * 60; i++) all.push(...run.update(DT, at)); return all; };

test('everything that costs tickets has rules and a stand, and only the first fight begins the run', () => {
  assert.deepEqual(BOOSTS.filter(b => b.game === 'cellar' && b.place === 'hand').map(b => b.id), Object.keys(KITS).filter(k => k !== 'joystick'));
  assert.deepEqual(BOOSTS.filter(b => b.game === 'cellar' && b.place === 'side').map(b => b.id), Object.keys(SIDES));
  for (const b of BOOSTS) assert.ok(CELLAR_SPOTS.some(s => s.name === b.id), b.name);
  const { run, events } = inFirst('hammer');
  assert.ok(run.begun && events.find(e => e.type === 'shut').first);
  empty(run, 1);
  run.update(DT, into(1));
  assert.equal(run.update(DT, into(2)).find(e => e.type === 'shut').first, false);
});

test('the hammer lands late, on everything round you, and is slow to come up again', () => {
  const { run, at, a, b } = inFirst('hammer');
  Object.assign(a, { x: at.x, z: at.z - 1.2 });
  Object.assign(b, { x: at.x + 1.3, z: at.z + 0.2 });
  assert.deepEqual(run.swing(at, 0), []);
  assert.ok(!pass(run, at, 0.15).length, 'it lands at once');
  const events = pass(run, at, 0.15);
  assert.deepEqual(events.filter(e => e.type !== 'quiet').map(e => e.type), ['slam', 'gone', 'gone']);
  assert.equal(run.swing(at, 0), null);
});

test('the yo-yo hits one thing from far away and comes back', () => {
  const { run, at, a, b } = inFirst('yoyo');
  Object.assign(a, { x: at.x, z: at.z - 2.4 });
  Object.assign(b, { x: at.x, z: at.z - 3.3 });
  run.swing(at, Math.PI);
  assert.equal(run.swing(at, Math.PI), null, 'two at once');
  assert.deepEqual(pass(run, at, 1).map(e => e.type), ['hit']);
  assert.ok(a.life === 1 && b.life === 2 && !run.yo);
});

test('the goo friend fights by itself, costs two hearts, and stays with you', () => {
  const { run, at, a } = inFirst('joystick', 'friend');
  assert.ok(run.hearts === 3 && run.most === 3);
  const events = pass(run, at, 6);
  assert.ok(a.life < 2 || events.some(e => e.type === 'gone'), 'it does nothing');
  empty(run, 1);
  pass(run, at, 0.1);
  const next = { x: at.x, z: at.z + 3 };
  pass(run, next, 3);
  assert.ok(Math.hypot(run.friend.x - next.x, run.friend.z - next.z) < 1.3, 'it stays behind');
  run.beside(null);
  assert.ok(run.hearts === HEARTS && !run.friend);
});

test('the bubble jar sends off a bubble with every third hit, and red jars help less', () => {
  const { run, at, a, b } = inFirst('joystick', 'jar');
  a.life = b.life = 9;
  const blown = [];
  for (let i = 0; i < 6; i++) {
    Object.assign(a, { x: at.x, z: at.z - 1.2, push: { x: 0, z: 0 } });
    blown.push(run.swing(at, Math.PI).filter(e => e.type === 'blow').length);
    pass(run, at, 0.6);
  }
  assert.ok(blown.reduce((x, y) => x + y) >= 1 && blown[0] === 0 && blown[1] === 0 && b.life < 9, blown.join());
  run.hearts = 2;
  Object.assign(run.jars[0], at);
  run.update(DT, at);
  assert.equal(run.hearts, 3);
});

test('with every mix you can get through, and none is a sure thing', t => {
  for (const kit of Object.keys(KITS)) for (const side of [null, 'friend', 'jar']) {
    const runs = Array.from({ length: 4 }, (_, i) => play(i * 97 + 5, true, kit, side)), won = runs.filter(r => r.room === 6).length;
    const human = Array.from({ length: 8 }, (_, i) => play(i * 97 + 5, 'human', kit, side)), far = human.reduce((sum, r) => sum + r.room, 0) / 8;
    t.diagnostic(`${kit} and ${side || 'nothing'}: careful ${won} of 4; clumsy ${human.filter(r => r.room === 6).length} of 8, to room ${far.toFixed(1)}`);
    assert.ok(won >= 2, `${kit} and ${side}: careful ${won} of 4`);
    assert.ok(human.filter(r => r.room === 6).length <= 6, `${kit} and ${side} is too easy`);
  }
});
