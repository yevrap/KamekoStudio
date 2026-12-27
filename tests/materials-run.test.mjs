import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const saved = {};
globalThis.localStorage ??= { getItem: k => saved[k] ?? null, setItem: (k, v) => { saved[k] = String(v); } };

const { pickBoardShape, formatTime, CELL_SIZE, SURVIVAL_DURATION, MATERIALS, BOARD_SHAPES, ZONE_SIZE } = await import('../games/materials-run/constants.js');
const { state } = await import('../games/materials-run/state.js');
const { update } = await import('../games/materials-run/gameplay.js');

const STEP = 1 / 60;
const play = seconds => { for (let i = 0; i < seconds * 60; i++) update(STEP); };
const center = cell => cell * CELL_SIZE + CELL_SIZE / 2;

// A 20 × 20 board of one material, the player in the middle, nothing else on it.
function board(material = MATERIALS.GRASS) {
  Object.assign(state, {
    gameState: 'playing', currentGameMode: 'score', paused: false, clock: 0, gameStartTime: 0, score: 0,
    cols: 20, rows: 20, gridPixelWidth: 480, gridPixelHeight: 480,
    gridData: Array.from({ length: 20 }, () => Array(20).fill(material)), material: null,
    playerPos: { x: 240 - state.playerSize / 2, y: 240 - state.playerSize / 2 }, playerVel: { x: 0, y: 0 },
    activePins: [], bullets: [], enemies: [], targetTile: { x: null, y: null }, lastShotTime: 0,
    isDangerZoneActive: false, nextDangerZoneAppearTime: 0, timePlayerInDangerZone: 0, dangerZoneCells: [],
  });
}
beforeEach(() => board());
const pin = (x, y) => state.activePins.push({ id: 1, x, y, creationTime: state.clock, element: null });

test('board shapes: tall on a phone, wide on a laptop, whole zones and about as many cells', () => {
  assert.deepEqual(pickBoardShape(378, 768), { cols: 15, rows: 25 });
  assert.deepEqual(pickBoardShape(1268, 644), { cols: 25, rows: 15 });
  assert.deepEqual(pickBoardShape(700, 700), { cols: 20, rows: 20 });
  for (const [cols, rows] of BOARD_SHAPES) {
    assert.equal(cols % ZONE_SIZE + rows % ZONE_SIZE, 0);
    assert.ok(Math.abs(cols * rows - 400) <= 25);
  }
});

test('formatTime: minutes and seconds, never below zero', () => {
  assert.equal(formatTime(179999), '02:59');
  assert.equal(formatTime(-5), '00:00');
});

test('a pin pulls the player toward it, and wears off after five seconds', () => {
  pin(400, 240);
  play(0.5);
  assert.ok(state.playerPos.x > 240 && Math.abs(state.playerVel.y) < 1);
  play(5);
  assert.equal(state.activePins.length, 0);
});

test('water pulls weaker than sand, and sand weaker than grass', () => {
  const travelled = material => { board(material); pin(460, 240); play(0.4); return state.playerPos.x; };
  const [grass, sand, water] = [MATERIALS.GRASS, MATERIALS.SAND, MATERIALS.WATER].map(travelled);
  assert.ok(grass > sand && sand > water, `${grass} ${sand} ${water}`);
});

test('with no pin down, ice glides furthest and sand stops the player first', () => {
  const speedAfter = material => { board(material); state.playerPos.x = 20; state.playerVel.x = 100; play(1); return state.playerVel.x; };
  const [ice, grass, water, sand] = [MATERIALS.ICE, MATERIALS.GRASS, MATERIALS.WATER, MATERIALS.SAND].map(speedAfter);
  assert.ok(100 > ice && ice > grass && grass > water && water > sand, `${ice} ${grass} ${water} ${sand}`);
});

test('a bullet on the target scores one and moves the target', () => {
  state.targetTile = { x: 3, y: 3 };
  state.bullets.push({ id: 0, x: center(3), y: center(3), vx: 1, vy: 0 });
  update(STEP);
  assert.equal(state.score, 1);
  assert.notDeepEqual(state.targetTile, { x: 3, y: 3 });
  assert.equal(state.bullets.length, 0);
});

test('touching an enemy ends the run and saves the best score', () => {
  state.score = 7;
  state.enemies.push({ id: 0, x: state.playerPos.x, y: state.playerPos.y, targetPixelX: 0, targetPixelY: 0, nextMoveTime: Infinity });
  update(STEP);
  assert.equal(state.gameState, 'gameover');
  assert.equal(localStorage.getItem('gridGameTopScoreScore'), '7');
});

test('the danger zone gives half a second to get out', () => {
  const zone = () => { board(); Object.assign(state, { isDangerZoneActive: true, dangerZoneEndTime: 7000, dangerZone: { x: 9, y: 9, size: 3 } }); };
  zone(); play(0.4);
  assert.equal(state.gameState, 'playing');
  play(0.2);
  assert.equal(state.gameState, 'gameover');
});

test('survival is won after three minutes of play, and a pause does not count', () => {
  state.currentGameMode = 'survival';
  state.clock = SURVIVAL_DURATION - 100;
  state.paused = true;
  play(1);
  assert.equal(state.gameState, 'playing');
  state.paused = false;
  play(0.2);
  assert.equal(state.gameState, 'won');
});
