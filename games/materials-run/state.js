import { DANGER_ZONE_SIZE, CELL_SIZE, PLAYER_SIZE, ENEMY_SIZE } from './constants.js';

export const state = {
    gridData: [],
    playerPos: { x: 0, y: 0 },
    playerVel: { x: 0, y: 0 },
    playerRotation: 0,
    activePins: [], // Array to store {id, x, y, creationTime, element}
    nextPinId: 0,
    targetPos: null, // Average of active pins
    cols: 20,
    rows: 20,
    scale: 1, // Screen pixels per board unit
    clock: 0, // Milliseconds played; stands still while the game is paused
    paused: false,
    runId: 0, // Changes with every start and return to the menu
    cellSize: CELL_SIZE,
    playerSize: PLAYER_SIZE,
    enemySize: ENEMY_SIZE,
    material: null, // What the player is on
    lastCrossingTime: 0,
    gridPixelWidth: 0,
    gridPixelHeight: 0,
    lastTimestamp: 0,
    score: 0,
    targetTile: { x: null, y: null },
    currentTargetElement: null,
    bullets: [],
    nextBulletId: 0,
    lastShotTime: 0,
    gameState: 'menu', // 'menu', 'playing', 'gameover', 'won'
    currentGameMode: 'score', // 'trail', 'score', 'survival'
    trail: null, // The Trail being played (trail.js)
    exit: null, // The way out: {x, y, element} in cells, once a board's targets are hit
    choosing: false, // The card between two boards is up
    leaving: false, // The card that asks before a run is left is up
    safeUntil: 0, // Until then on the clock, a crash does nothing
    dangerZone: { x: null, y: null, size: DANGER_ZONE_SIZE },
    dangerZoneCells: [],
    isDangerZoneActive: false,
    timePlayerInDangerZone: 0,
    nextDangerZoneAppearTime: 0,
    dangerZoneEndTime: 0,
    enemies: [],
    nextEnemyId: 0,
    gameStartTime: 0, // For survival timer
    animationFrameId: null, // To control game loop
};

// DOM element references, populated by main.js on DOMContentLoaded
export const dom = {};
