import { test } from 'node:test';
import assert from 'node:assert/strict';

const saved = {};
globalThis.localStorage ??= { getItem: k => saved[k] ?? null, setItem: (k, v) => { saved[k] = String(v); } };
// The rules run without a page; a crash asks only for these.
const trails = await import('../games/materials-run/trail.js');
const { BOARDS, PERKS, START_SPARES, newTrail, hit, leftOf, crashed, enterNext, offer, progress, mixGrounds, placeExit, drifterPace, isLast, readTrail } = trails;
const { state } = await import('../games/materials-run/state.js');
const { update } = await import('../games/materials-run/gameplay.js');

test('six boards, each at least as hard as the one before, and the grounds change', () => {
  assert.equal(BOARDS.length, 6);
  for (let i = 1; i < BOARDS.length; i++) {
    assert.ok(BOARDS[i].targets >= BOARDS[i - 1].targets && BOARDS[i].drifters >= BOARDS[i - 1].drifters);
    assert.notDeepEqual(BOARDS[i].ground, BOARDS[i - 1].ground);
  }
});

test('the last target opens the way out, and the bar keeps the last bit for reaching it', () => {
  const trail = newTrail();
  assert.deepEqual([hit(trail), hit(trail), hit(trail)], [false, false, true]);
  assert.equal(leftOf(trail), 0);
  assert.deepEqual(progress(trail), [0.75, 0, 0, 0, 0, 0]);
  enterNext(trail, 'pull');
  assert.deepEqual(progress(trail), [1, 0, 0, 0, 0, 0]);
  assert.deepEqual(progress(trail, true), [1, 1, 1, 1, 1, 1]);
});

test('crashes use up the spare cubes, and a board done gives one back, up to the start', () => {
  const trail = newTrail();
  for (let i = 0; i < START_SPARES; i++) assert.equal(crashed(trail), true);
  assert.equal(crashed(trail), false);
  assert.equal(trail.crashes, START_SPARES + 1);
  enterNext(trail, 'pull');
  assert.equal(trail.spares, 1);
  const fresh = newTrail();
  enterNext(fresh, 'pull');
  assert.equal(fresh.spares, START_SPARES);
  enterNext(fresh, 'spare');
  assert.equal(fresh.spares, START_SPARES + 1);
});

test('two different things to pick from at every board, never one that would do nothing', () => {
  const trail = newTrail();
  while (!isLast(trail)) {
    const [a, b] = offer(trail);
    assert.ok(PERKS[a] && a !== b);
    for (const id of [a, b].filter(Boolean)) assert.ok(!PERKS[id].once || !trail.taken.includes(id));
    enterNext(trail, PERKS[a].once ? a : b ?? a);
  }
});

test('a board is mixed from its own grounds, and every one of them is on it', () => {
  for (const board of BOARDS) for (const count of [15, 16]) {
    const zones = mixGrounds(board, count);
    assert.equal(zones.length, count);
    assert.deepEqual([...new Set(zones)].sort(), Object.keys(board.ground).sort());
  }
});

test('the way out is on the board and well away from the player', () => {
  for (const [cols, rows] of [[20, 20], [15, 25], [25, 15]]) for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    const exit = placeExit(cols, rows, { x, y });
    assert.ok(exit.x >= 2 && exit.x < cols - 2 && exit.y >= 2 && exit.y < rows - 2);
    assert.ok(Math.hypot(exit.x - x, exit.y - y) >= 6, `${cols}x${rows} ${x},${y}`);
  }
});

test('later Trails have faster drifters, up to a limit, and a bad save is Trail 1', () => {
  assert.equal(drifterPace(newTrail(1)), 1);
  assert.ok(drifterPace(newTrail(3)) > drifterPace(newTrail(2)));
  assert.equal(drifterPace(newTrail(50)), 1.75);
  assert.deepEqual([null, 'x', '0', '4'].map(readTrail), [1, 1, 1, 4]);
});

const onBoard = trail => Object.assign(state, {
  gameState: 'playing', currentGameMode: 'trail', trail, paused: false, choosing: false, clock: 5000, safeUntil: 0, score: 0, exit: null,
  cols: 20, rows: 20, gridPixelWidth: 480, gridPixelHeight: 480, gridData: Array.from({ length: 20 }, () => Array(20).fill('grass')),
  playerPos: { x: 240, y: 240 }, playerVel: { x: 0, y: 0 }, activePins: [], bullets: [], targetTile: { x: null, y: null },
  enemies: [{ id: 0, x: 240, y: 240, targetPixelX: 240, targetPixelY: 240, nextMoveTime: Infinity }],
  isDangerZoneActive: false, nextDangerZoneAppearTime: 0, timePlayerInDangerZone: 0, dangerZoneCells: [],
});

test('in play: a crash costs one spare and gives a safe moment, and the last one ends the run', () => {
  onBoard(newTrail());
  update(1 / 60);
  assert.equal(state.trail.spares, START_SPARES - 1);
  for (let i = 0; i < 60; i++) update(1 / 60);
  assert.equal(state.trail.spares, START_SPARES - 1, 'hurt while safe');
  for (let i = 0; i < 60 * 10; i++) update(1 / 60);
  assert.equal(state.gameState, 'gameover');
});
