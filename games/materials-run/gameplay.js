import {
    ZONE_SIZE, MATERIALS, MATERIAL_TYPES,
    BASE_ACCELERATION, MAX_SPEED, PHYSICS_MODIFIERS,
    ACCELERATION_THRESHOLD, ROTATION_FACTOR, PIN_LIFESPAN,
    SHOOTING_RANGE, SHOOTING_INTERVAL, BULLET_SPEED, MIN_SPEED_TO_SHOOT,
    DANGER_ZONE_SIZE, DANGER_ZONE_APPEAR_INTERVAL, DANGER_ZONE_DURATION, DANGER_ZONE_GRACE_PERIOD,
    ENEMY_COUNT, ENEMY_SPEED, ENEMY_MOVE_INTERVAL, SURVIVAL_DURATION,
    TOP_SCORE_SCORE_KEY, TOP_SCORE_SURVIVAL_KEY, TRAIL_KEY,
    CROSSING_GAP, CRASH_PAUSE, pickBoardShape, formatTime,
} from './constants.js';
import { state, dom } from './state.js';
import * as trails from './trail.js';
import { paintGround, DRIFTER, PIN, EXIT } from './art.js';
import { targetHit, crash, dangerAppears, dangerInside, survived, crossInto, wayOut, boardDone } from './sfx.js';

function isInBounds(x, y) {
    return x >= 0 && x < state.cols && y >= 0 && y < state.rows;
}

/** Scales the board to the space it has. A run keeps its shape when the screen turns. */
export function fitBoard({ reshape = false } = {}) {
    const box = dom.gameContainer;
    if (!box) return;
    const border = 4; // the grid's own, both sides, in board units
    if (reshape) Object.assign(state, pickBoardShape(box.clientWidth, box.clientHeight));
    state.gridPixelWidth = state.cols * state.cellSize;
    state.gridPixelHeight = state.rows * state.cellSize;
    state.scale = Math.min(box.clientWidth / (state.gridPixelWidth + border), box.clientHeight / (state.gridPixelHeight + border));
    dom.gridElement.style.setProperty('--cols', state.cols);
    dom.gridElement.style.setProperty('--rows', state.rows);
    dom.gridElement.style.setProperty('--scale', state.scale);
}

/** The ground is one picture under the cells, painted again when the theme changes. */
export function drawGround() {
    if (!state.gridData.length) return;
    const unit = Math.min(64, Math.ceil(state.cellSize * state.scale * Math.min(window.devicePixelRatio || 1, 2)));
    dom.ground.width = state.cols * unit;
    dom.ground.height = state.rows * unit;
    paintGround(dom.ground.getContext('2d'), state.gridData, unit, document.body.classList.contains('dark-mode'));
}

function getMaterialAtPixel(px, py) {
    const gridX = Math.floor(px / state.cellSize);
    const gridY = Math.floor(py / state.cellSize);
    if (!isInBounds(gridX, gridY)) return null;
    if (state.gridData.length > gridY && state.gridData[gridY].length > gridX) {
        return state.gridData[gridY][gridX];
    }
    console.error(`Grid data error at (${gridX}, ${gridY})`);
    return MATERIALS.GRASS;
}

function selectNewTarget() {
    if (state.currentTargetElement) {
        state.currentTargetElement.classList.remove('blinking-target');
    }
    let newX, newY;
    const playerGridX = Math.floor((state.playerPos.x + state.playerSize / 2) / state.cellSize);
    const playerGridY = Math.floor((state.playerPos.y + state.playerSize / 2) / state.cellSize);
    do {
        newX = Math.floor(Math.random() * state.cols);
        newY = Math.floor(Math.random() * state.rows);
    } while (!isInBounds(newX, newY) || (newX === playerGridX && newY === playerGridY) || (newX === state.targetTile.x && newY === state.targetTile.y));
    state.targetTile = { x: newX, y: newY };
    state.currentTargetElement = dom.gridElement?.querySelector(`.cell[data-x="${state.targetTile.x}"][data-y="${state.targetTile.y}"]`);
    if (state.currentTargetElement) {
        state.currentTargetElement.classList.add('blinking-target');
    }
}

function activateDangerZone() {
    if (state.gameState !== 'playing') return;
    const zoneSize = DANGER_ZONE_SIZE;
    const startX = Math.floor(Math.random() * (state.cols - zoneSize + 1));
    const startY = Math.floor(Math.random() * (state.rows - zoneSize + 1));
    state.dangerZone = { x: startX, y: startY, size: zoneSize };
    state.dangerZoneCells = [];
    state.isDangerZoneActive = true;
    state.timePlayerInDangerZone = 0;
    state.dangerZoneEndTime = state.clock + DANGER_ZONE_DURATION;
    state.nextDangerZoneAppearTime = 0;
    dangerAppears();
    for (let y = startY; y < startY + zoneSize; y++) {
        for (let x = startX; x < startX + zoneSize; x++) {
            state.dangerZoneCells.push({ x, y });
            const cellElement = dom.gridElement?.querySelector(`.cell[data-x="${x}"][data-y="${y}"]`);
            if (cellElement) cellElement.classList.add('danger-zone-blinking');
        }
    }
}

function deactivateDangerZone() {
    if (!state.isDangerZoneActive) return;
    state.isDangerZoneActive = false;
    state.dangerZoneEndTime = 0;
    state.nextDangerZoneAppearTime = state.clock + DANGER_ZONE_APPEAR_INTERVAL;
    state.dangerZoneCells.forEach(coord => {
        const cellElement = dom.gridElement?.querySelector(`.cell[data-x="${coord.x}"][data-y="${coord.y}"]`);
        if (cellElement) cellElement.classList.remove('danger-zone-blinking');
    });
    state.dangerZoneCells = [];
}

function createEnemies() {
    dom.gridElement?.querySelectorAll('.enemy').forEach(el => el.remove());
    state.enemies = [];
    for (let i = 0; i < (state.trail ? trails.boardOf(state.trail).drifters : ENEMY_COUNT); i++) {
        let startX, startY, startGridX, startGridY;
        const playerGridX = Math.floor((state.playerPos.x + state.playerSize / 2) / state.cellSize);
        const playerGridY = Math.floor((state.playerPos.y + state.playerSize / 2) / state.cellSize);
        do {
            startGridX = Math.floor(Math.random() * state.cols);
            startGridY = Math.floor(Math.random() * state.rows);
        } while (!isInBounds(startGridX, startGridY) || (Math.abs(startGridX - playerGridX) < 3 && Math.abs(startGridY - playerGridY) < 3));
        startX = startGridX * state.cellSize + (state.cellSize / 2) - (state.enemySize / 2);
        startY = startGridY * state.cellSize + (state.cellSize / 2) - (state.enemySize / 2);
        state.enemies.push({
            id: state.nextEnemyId++, x: startX, y: startY,
            targetPixelX: startX, targetPixelY: startY, element: null,
            nextMoveTime: state.clock + Math.random() * ENEMY_MOVE_INTERVAL,
        });
    }
}

/** Resets the game state for a new game */
function resetGame() {
    if (!dom.gridElement || !dom.playerElement) {
        console.error("Cannot reset grid, essential elements not found!");
        return;
    }
    // Clear dynamic elements
    dom.gridElement.querySelectorAll('.cell').forEach(cell => cell.remove());
    dom.gridElement.querySelectorAll('.bullet').forEach(b => b.remove());
    dom.gridElement.querySelectorAll('.enemy').forEach(e => e.remove());
    dom.gridElement.querySelectorAll('.pin').forEach(p => p.remove()); // Clear old pins
    dom.gridElement.querySelectorAll('.spark').forEach(p => p.remove());
    closeExit();

    // Reset game variables
    fitBoard({ reshape: true });
    state.clock = 0;
    state.material = null;
    state.lastCrossingTime = 0;
    state.gridData = [];
    state.bullets = [];
    state.enemies = [];
    state.activePins = []; // Reset pins
    state.nextPinId = 0;
    state.playerVel = { x: 0, y: 0 };
    state.playerRotation = 0;
    state.targetPos = null; // Reset target position
    state.score = 0;
    updateScoreDisplay();
    state.targetTile = { x: null, y: null };
    state.currentTargetElement = null;
    state.lastShotTime = 0;
    state.nextBulletId = 0;
    state.nextEnemyId = 0;
    deactivateDangerZone();
    const board = state.trail && trails.boardOf(state.trail);
    // On the Trail's short boards the first red zone comes sooner; the early boards have none.
    state.nextDangerZoneAppearTime = !board ? DANGER_ZONE_APPEAR_INTERVAL : board.zones ? DANGER_ZONE_APPEAR_INTERVAL / 2 : 0;
    state.safeUntil = board ? trails.SAFE_MS : 0;
    state.timePlayerInDangerZone = 0;
    state.gameStartTime = state.clock;
    if (dom.timerBox) dom.timerBox.style.display = 'none';

    // Regenerate grid materials
    const zoneMaterials = [];
    const mixed = board && trails.mixGrounds(board, Math.ceil(state.rows / ZONE_SIZE) * Math.ceil(state.cols / ZONE_SIZE));
    for (let zy = 0; zy < Math.ceil(state.rows / ZONE_SIZE); zy++) {
        let zoneRow = [];
        for (let zx = 0; zx < Math.ceil(state.cols / ZONE_SIZE); zx++) {
            zoneRow.push(mixed ? mixed.pop() : MATERIAL_TYPES[Math.floor(Math.random() * MATERIAL_TYPES.length)]);
        }
        zoneMaterials.push(zoneRow);
    }

    // Create grid cells and assign materials
    for (let y = state.rows - 1; y >= 0; y--) {
        const row = [];
        for (let x = state.cols - 1; x >= 0; x--) {
            const zoneX = Math.floor(x / ZONE_SIZE);
            const zoneY = Math.floor(y / ZONE_SIZE);
            const material = zoneMaterials[zoneY]?.[zoneX] || MATERIALS.GRASS;
            row.unshift(material);
            const cell = document.createElement('div');
            cell.classList.add('cell', material);
            cell.dataset.x = x;
            cell.dataset.y = y;
            dom.gridElement.insertBefore(cell, dom.gridElement.firstChild);
        }
        state.gridData.unshift(row);
    }

    drawGround();

    // Find a starting position for the player (prefer grass)
    let startGridX = -1, startGridY = -1;
    outerLoop:
    for (let y = 0; y < state.rows; y++) {
        for (let x = 0; x < state.cols; x++) {
            if (state.gridData[y][x] === MATERIALS.GRASS) {
                startGridX = x;
                startGridY = y;
                break outerLoop;
            }
        }
    }
    if (startGridX === -1) { startGridX = 0; startGridY = 0; } // Fallback if no grass found

    // Position the player
    const playerOffset = (state.cellSize - state.playerSize) / 2;
    state.playerPos.x = startGridX * state.cellSize + playerOffset;
    state.playerPos.y = startGridY * state.cellSize + playerOffset;

    // Initialize game elements
    selectNewTarget();
    createEnemies();
    renderPlayer(); // Initial render
}

function renderPlayer() {
    if (!dom.playerElement) return;
    dom.playerElement.classList.toggle('safe', state.clock < state.safeUntil && state.gameState === 'playing');
    dom.playerElement.style.transform = `translate(${state.playerPos.x}px, ${state.playerPos.y}px)`;
    if (dom.spinArcsContainer) {
        dom.spinArcsContainer.style.transform = `rotate(${state.playerRotation}deg)`;
    } else {
        dom.spinArcsContainer = dom.playerElement.querySelector('.spin-arcs-container');
        if (dom.spinArcsContainer) {
            dom.spinArcsContainer.style.transform = `rotate(${state.playerRotation}deg)`;
        } else {
            console.warn("Spin arcs container not found for rotation.");
        }
    }
}

function updateScoreDisplay() {
    if (dom.scoreDisplay) dom.scoreDisplay.textContent = state.score;
}

function renderBullets() {
    if (!dom.gridElement) return;
    const existingBulletElements = dom.gridElement.querySelectorAll('.bullet');
    const activeBulletIds = new Set(state.bullets.map(b => `bullet-${b.id}`));
    existingBulletElements.forEach(el => { if (!activeBulletIds.has(el.id)) el.remove(); });
    state.bullets.forEach(bullet => {
        if (!bullet.element) {
            bullet.element = document.createElement('div');
            bullet.element.classList.add('bullet');
            bullet.element.id = `bullet-${bullet.id}`;
            dom.gridElement.appendChild(bullet.element);
        }
        bullet.element.style.left = `${bullet.x - 3}px`;
        bullet.element.style.top = `${bullet.y - 3}px`;
    });
}

function renderEnemies() {
    if (!dom.gridElement) return;
    const existingEnemyElements = dom.gridElement.querySelectorAll('.enemy');
    const activeEnemyIds = new Set(state.enemies.map(e => `enemy-${e.id}`));
    existingEnemyElements.forEach(el => { if (!activeEnemyIds.has(el.id)) el.remove(); });
    state.enemies.forEach(enemy => {
        if (!enemy.element) {
            enemy.element = document.createElement('div');
            enemy.element.classList.add('enemy');
            enemy.element.id = `enemy-${enemy.id}`;
            enemy.element.innerHTML = DRIFTER;
            dom.gridElement.appendChild(enemy.element);
        }
        enemy.element.style.transform = `translate(${enemy.x}px, ${enemy.y}px)`;
    });
}

function getPointerPosOnGrid(event) {
    if (!dom.gridElement) return null;
    const rect = dom.gridElement.getBoundingClientRect();
    if (!rect) return null;
    const border = dom.gridElement.clientLeft;
    return { x: (event.clientX - rect.left) / state.scale - border, y: (event.clientY - rect.top) / state.scale - border };
}

/** Handles placing a movement pin on the grid */
export function handlePointerDown(event) {
    if (state.gameState !== 'playing') return;
    // Allow placing pins with primary mouse button or touch
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    const pos = getPointerPosOnGrid(event);
    if (pos && pos.x >= 0 && pos.x <= state.gridPixelWidth && pos.y >= 0 && pos.y <= state.gridPixelHeight) {
        event.preventDefault(); // Prevent default actions like text selection
        dropPin(pos.x, pos.y);
    }
}

function dropPin(x, y) {
    const element = document.createElement('div');
    element.className = 'pin';
    element.style.left = `${x}px`;
    element.style.top = `${y}px`;
    element.innerHTML = PIN;
    dom.gridElement.appendChild(element);
    state.activePins.push({ id: state.nextPinId++, x, y, creationTime: state.clock, element });
}

/** A dotted line from the player to the middle of the pins, which is where it is pulled. */
function renderPull() {
    const from = state.playerPos, half = state.playerSize / 2, to = state.targetPos;
    dom.pull.style.display = to ? '' : 'none';
    if (!to) return;
    const dx = to.x - from.x - half, dy = to.y - from.y - half;
    dom.pull.style.width = `${Math.hypot(dx, dy)}px`;
    dom.pull.style.transform = `translate(${from.x + half}px, ${from.y + half}px) rotate(${Math.atan2(dy, dx)}rad)`;
}

function getTopScore(mode) {
    const key = mode === 'survival' ? TOP_SCORE_SURVIVAL_KEY : TOP_SCORE_SCORE_KEY;
    return parseInt(localStorage.getItem(key) || '0');
}

function updateTopScore(mode, currentScore) {
    const key = mode === 'survival' ? TOP_SCORE_SURVIVAL_KEY : TOP_SCORE_SCORE_KEY;
    const topScore = getTopScore(mode);
    if (currentScore > topScore) {
        localStorage.setItem(key, currentScore.toString());
        return currentScore;
    }
    return topScore;
}

// --- The Trail ---

const cellOfPlayer = () => ({
    x: Math.floor((state.playerPos.x + state.playerSize / 2) / state.cellSize),
    y: Math.floor((state.playerPos.y + state.playerSize / 2) / state.cellSize)
});

function showParts(place, crossed = false) {
    const parts = trails.progress(state.trail, crossed);
    if (place.children.length !== parts.length) place.replaceChildren(...parts.map(() => document.createElement('i')));
    parts.forEach((full, i) => {
        place.children[i].style.setProperty('--full', full);
        place.children[i].classList.toggle('now', !crossed && i === state.trail.at);
    });
    place.setAttribute('role', 'img');
    place.setAttribute('aria-label', `${parts.filter(full => full === 1).length} of ${parts.length} boards done`);
}

function showTrail() {
    if (!state.trail || !dom.trailText) return;
    const left = trails.leftOf(state.trail);
    dom.trailText.textContent = left ? `${left} target${left === 1 ? '' : 's'} to go` : 'Reach the way out';
    showParts(dom.trailParts);
    dom.spareCount.textContent = state.trail.spares;
    dom.spares.setAttribute('aria-label', `${state.trail.spares} spare cubes`);
}

function clearTarget() {
    state.currentTargetElement?.classList.remove('blinking-target');
    state.currentTargetElement = null;
    state.targetTile = { x: null, y: null };
}

function openExit() {
    clearTarget();
    state.exit = { ...trails.placeExit(state.cols, state.rows, cellOfPlayer()), element: null };
    wayOut();
    if (!dom.gridElement) return;
    const element = document.createElement('div');
    element.className = 'exit';
    element.innerHTML = EXIT;
    element.style.left = `${(state.exit.x + 0.5) * state.cellSize}px`;
    element.style.top = `${(state.exit.y + 0.5) * state.cellSize}px`;
    dom.gridElement.appendChild(element);
    state.exit.element = element;
}

function closeExit() {
    state.exit?.element?.remove();
    state.exit = null;
}

const atExit = (x, y) => state.exit && Math.hypot(x - (state.exit.x + 0.5) * state.cellSize, y - (state.exit.y + 0.5) * state.cellSize) < trails.EXIT_RADIUS * state.cellSize;

const reportBoard = over => globalThis.KamekoSeason?.report('materialsRun',
    { run: over ? 1 : 0, targets: state.trail.hits, trail: over === 'crossed' ? 1 : 0 });

/** Through the way out: something to take along and the next board, or the end. */
function leaveBoard() {
    const trail = state.trail;
    if (trails.isLast(trail)) return crossTrail();
    reportBoard();
    boardDone();
    state.choosing = state.paused = true;
    if (!dom.boardOverlay) return;
    const next = trails.BOARDS[trail.at + 1];
    dom.boardTitle.textContent = `${trails.boardOf(trail).name} done`;
    showParts(dom.boardParts);
    dom.boardParts.children[trail.at].style.setProperty('--full', 1);
    dom.boardNext.textContent = `Next: ${next.name}, ${next.targets} targets`;
    dom.boardHint.textContent = next.hint;
    dom.perks.replaceChildren(...trails.offer(trail).map(id => {
        const button = document.createElement('button');
        button.innerHTML = `<b>${trails.PERKS[id].name}</b><small>${trails.PERKS[id].text}</small>`;
        button.dataset.perk = id;
        button.addEventListener('click', () => nextBoard(id));
        return button;
    }));
    dom.boardOverlay.style.display = 'flex';
}

export function nextBoard(perk) {
    if (!state.choosing) return;
    if (dom.boardOverlay) dom.boardOverlay.style.display = 'none';
    trails.enterNext(state.trail, perk);
    state.choosing = state.paused = false;
    resetGame();
    state.lastTimestamp = 0;
    showTrail();
}

function crossTrail() {
    const trail = state.trail;
    localStorage.setItem(TRAIL_KEY, String(Math.max(trails.readTrail(localStorage.getItem(TRAIL_KEY)), trail.number + 1)));
    if (state.exit) burst((state.exit.x + 0.5) * state.cellSize, (state.exit.y + 0.5) * state.cellSize, '#6ff5d0', 16);
    triggerWin();
}

/** A crash on the Trail: carry on from here with a spare cube, a moment safe. False when none is left. */
function useSpare() {
    if (!state.trail || !trails.crashed(state.trail)) return false;
    crash();
    showCrash();
    state.playerVel = { x: 0, y: 0 };
    state.activePins.forEach(pin => pin.element?.remove());
    state.activePins = [];
    state.targetPos = null;
    state.timePlayerInDangerZone = 0;
    if (state.isDangerZoneActive) deactivateDangerZone();
    state.safeUntil = state.clock + trails.SAFE_MS;
    showTrail();
    return true;
}

function showTrailEnd(crossed) {
    const trail = state.trail;
    dom.endTitle.textContent = crossed ? 'You made it across!' : 'Out of cubes';
    showParts(dom.endParts, crossed);
    dom.finalScoreElement.textContent = crossed
        ? `Six boards and ${trails.TOTAL_TARGETS} targets in ${formatTime(trail.ms)}, with ${trail.crashes === 0 ? 'no crashes' : trail.crashes === 1 ? '1 crash' : `${trail.crashes} crashes`}`
        : `You got to ${trails.boardOf(trail).name}, board ${trail.at + 1} of ${trails.BOARDS.length}`;
    dom.endBest.textContent = crossed ? `Trail ${trail.number + 1} is open. Its drifters are faster.` : '';
    dom.playAgainButtonLose.textContent = crossed ? `Start Trail ${trail.number + 1}` : 'Try again';
}

/** Displays end screen (Game Over or Win). `delay` leaves the crash in view for a moment; the score is saved right away. */
function showEndScreen(isWin, delay = 0) {
    const run = state.runId;
    if (dom.gameOverOverlay) setTimeout(() => {
        if (state.runId === run && (state.gameState === 'gameover' || state.gameState === 'won')) dom.gameOverOverlay.style.display = 'flex';
    }, delay);
    dom.endParts?.classList.toggle('off', !state.trail);
    dom.finalScoreElement?.classList.toggle('words', !!state.trail);
    if (state.trail) {
        reportBoard(isWin ? 'crossed' : 'crashed');
        if (dom.gameOverOverlay) showTrailEnd(isWin);
        return;
    }
    const finalScore = state.score;
    const priorTop = getTopScore(state.currentGameMode);
    updateTopScore(state.currentGameMode, finalScore); // Update score for the mode played
    const isNewRecord = finalScore > priorTop;
    globalThis.KamekoSeason?.report('materialsRun', { run: 1, targets: finalScore, survived: isWin && state.currentGameMode === 'survival' ? 1 : 0 });

    const mode = state.currentGameMode;
    if (!dom.gameOverOverlay) return; // no page: the unit tests run the rules alone
    dom.endTitle.textContent = isWin ? 'You made it!' : 'Crash!';
    dom.finalScoreElement.textContent = finalScore;
    dom.endBest.textContent = isNewRecord ? 'New best!' : `Your best in ${mode === 'survival' ? 'Survival' : 'Score Attack'}: ${getTopScore(mode)}`;
    dom.endBest.classList.toggle('new-best', isNewRecord);
    dom.playAgainButtonLose.textContent = 'Play again';
}

/** The best scores on the start card's two buttons, and in the scores card. */
function showBests() {
    for (const [mode, places] of [['score', dom.bestScore], ['survival', dom.bestSurvival]]) {
        for (const place of places) place.textContent = getTopScore(mode);
    }
    const open = trails.readTrail(localStorage.getItem(TRAIL_KEY));
    if (dom.trailNumber) dom.trailNumber.textContent = open > 1 ? `Trail ${open}` : '';
    if (dom.trailsCrossed) dom.trailsCrossed.textContent = open - 1;
}

/** Cleans up game state and shows the start screen */
export function goToStartScreen() {
    if (dom.gameOverOverlay) dom.gameOverOverlay.style.display = 'none';
    showBests();
    if (dom.startScreenOverlay) dom.startScreenOverlay.style.display = 'flex';
    if (dom.topScoresOverlay) dom.topScoresOverlay.style.display = 'none';
    if (dom.boardOverlay) dom.boardOverlay.style.display = 'none';
    if (dom.leaveOverlay) dom.leaveOverlay.style.display = 'none';
    state.gameState = 'menu';
    state.paused = state.choosing = state.leaving = false;
    state.trail = null;
    closeExit();
    document.body.classList.remove('trail', 'in-run');
    state.runId++;
    // Clean up game elements
    dom.gridElement?.querySelectorAll('.cell').forEach(cell => cell.remove());
    dom.gridElement?.querySelectorAll('.bullet').forEach(b => b.remove());
    dom.gridElement?.querySelectorAll('.enemy').forEach(e => e.remove());
    dom.gridElement?.querySelectorAll('.pin').forEach(p => p.remove()); // Clear pins on menu return
    state.activePins = []; // Clear pin data
    if (dom.playerElement) dom.playerElement.style.transform = 'translate(-1000px, -1000px)'; // Hide player
    if (dom.pull) dom.pull.style.display = 'none';

    // Stop game loop when returning to menu
    if (state.animationFrameId) {
        cancelAnimationFrame(state.animationFrameId);
        state.animationFrameId = null; // Reset the ID
    }
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Throws a few short-lived sparks out from a point on the board. */
function burst(x, y, color, count) {
    if (!dom.gridElement || calm()) return;
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
        const reach = state.cellSize * (0.9 + Math.random() * 0.9);
        const spark = document.createElement('div');
        spark.className = 'spark';
        spark.style.left = `${x}px`;
        spark.style.top = `${y}px`;
        spark.style.backgroundColor = color;
        dom.gridElement.appendChild(spark);
        spark.animate([
            { transform: 'translate(-50%, -50%)', opacity: 1 },
            { transform: `translate(calc(-50% + ${Math.cos(angle) * reach}px), calc(-50% + ${Math.sin(angle) * reach}px)) scale(0.3)`, opacity: 0 },
        ], { duration: 380, easing: 'ease-out' }).onfinish = () => spark.remove();
    }
}

function showCrash() {
    if (!dom.gridElement) return;
    burst(state.playerPos.x + state.playerSize / 2, state.playerPos.y + state.playerSize / 2, '#ff9a4d', 14);
    dom.gridElement.classList.add('crashed');
    setTimeout(() => dom.gridElement.classList.remove('crashed'), 400);
    if (navigator.vibrate) navigator.vibrate(60);
}

function triggerGameOver() {
    if (state.gameState === 'gameover' || state.gameState === 'won' || state.clock < state.safeUntil) return;
    if (useSpare()) return;
    state.gameState = 'gameover';
    state.targetPos = null;
    state.activePins = [];
    dom.gridElement?.querySelectorAll('.pin').forEach(p => p.remove());
    deactivateDangerZone();
    if (state.currentTargetElement) {
        state.currentTargetElement.classList.remove('blinking-target');
        state.currentTargetElement = null;
        state.targetTile = { x: null, y: null };
    }
    state.bullets.forEach(b => b.element?.remove());
    state.bullets = [];
    crash();
    showCrash();
    showEndScreen(false, CRASH_PAUSE);
}

function triggerWin() {
    if (state.gameState === 'gameover' || state.gameState === 'won') return;
    state.gameState = 'won';
    state.targetPos = null;
    state.activePins = [];
    dom.gridElement?.querySelectorAll('.pin').forEach(p => p.remove());
    deactivateDangerZone();
    if (state.currentTargetElement) {
        state.currentTargetElement.classList.remove('blinking-target');
        state.currentTargetElement = null;
        state.targetTile = { x: null, y: null };
    }
    state.bullets.forEach(b => b.element?.remove());
    state.bullets = [];
    survived();
    showEndScreen(true);
}

function updateEnemies(deltaTime, now) {
    state.enemies.forEach(enemy => {
        if (now >= enemy.nextMoveTime) {
            const currentGridX = Math.floor((enemy.x + state.enemySize / 2) / state.cellSize);
            const currentGridY = Math.floor((enemy.y + state.enemySize / 2) / state.cellSize);
            const possibleMoves = [{ dx: 0, dy: 0 }, { dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }];
            let nextGridX, nextGridY, moveFound = false;
            possibleMoves.sort(() => Math.random() - 0.5);
            for (const move of possibleMoves) {
                nextGridX = currentGridX + move.dx;
                nextGridY = currentGridY + move.dy;
                if (isInBounds(nextGridX, nextGridY)) { moveFound = true; break; }
            }
            if (moveFound) {
                enemy.targetPixelX = nextGridX * state.cellSize + (state.cellSize / 2) - (state.enemySize / 2);
                enemy.targetPixelY = nextGridY * state.cellSize + (state.cellSize / 2) - (state.enemySize / 2);
            } else {
                enemy.targetPixelX = enemy.x;
                enemy.targetPixelY = enemy.y;
            }
            enemy.nextMoveTime = now + ENEMY_MOVE_INTERVAL + (Math.random() * 500 - 250);
        }
        const dirX = enemy.targetPixelX - enemy.x;
        const dirY = enemy.targetPixelY - enemy.y;
        const distToTarget = Math.sqrt(dirX ** 2 + dirY ** 2);
        const moveAmount = ENEMY_SPEED * (state.trail ? trails.drifterPace(state.trail) : 1) * deltaTime;
        if (distToTarget > 1) {
            if (moveAmount >= distToTarget) {
                enemy.x = enemy.targetPixelX;
                enemy.y = enemy.targetPixelY;
            } else {
                enemy.x += (dirX / distToTarget) * moveAmount;
                enemy.y += (dirY / distToTarget) * moveAmount;
            }
        }
    });
}

export function handleResize() {
    fitBoard({ reshape: state.gameState === 'menu' });
    if (state.gameState !== 'menu') drawGround();
}

export function showTopScores() {
    if (!dom.topScoresOverlay) return;
    showBests();
    dom.topScoresOverlay.style.display = 'flex';
    state.paused = true;
}

export function hideTopScores() {
    if (dom.topScoresOverlay) dom.topScoresOverlay.style.display = 'none';
    unpause();
}

/** After a card closes: play goes on, unless another card is still up. */
export function unpause() {
    state.paused = state.choosing || state.leaving;
}

/** The X: the run waits while a card asks. After a crash the end card is on its way, with its own way out. */
export function askToLeave() {
    if (state.gameState !== 'playing') return;
    state.leaving = state.paused = true;
    dom.leaveNote.textContent = state.trail
        ? `You’re on board ${state.trail.at + 1} of ${trails.BOARDS.length}. Next time you start from the first.`
        : 'This run won’t count toward your best.';
    dom.leaveOverlay.style.display = 'flex';
    dom.keepPlayingButton.focus();
}

export function keepPlaying() {
    dom.leaveOverlay.style.display = 'none';
    state.leaving = false;
    unpause();
}

/** Main game update loop */
export function update(deltaTime) {
    if (state.gameState !== 'playing' || state.paused) return;
    if (!deltaTime || deltaTime > 0.1) { deltaTime = 0.016; } // Prevent large jumps
    state.clock += deltaTime * 1000;
    if (state.trail) state.trail.ms += deltaTime * 1000;
    const now = state.clock;

    // --- Update and Remove Expired Pins ---
    state.activePins = state.activePins.filter(pin => {
        if (now - pin.creationTime > PIN_LIFESPAN) {
            if (pin.element) {
                pin.element.classList.add('fading-out');
                setTimeout(() => pin.element?.remove(), 500); // Match CSS transition duration
            }
            return false;
        }
        return true;
    });

    // --- Calculate Average Pin Position (Target Position) ---
    if (state.activePins.length > 0) {
        let sumX = 0, sumY = 0;
        state.activePins.forEach(pin => { sumX += pin.x; sumY += pin.y; });
        state.targetPos = { x: sumX / state.activePins.length, y: sumY / state.activePins.length };
    } else {
        state.targetPos = null; // No pins, no target
    }

    // --- Player Physics ---
    const playerRadius = state.playerSize / 2;
    const playerCenterX = state.playerPos.x + playerRadius;
    const playerCenterY = state.playerPos.y + playerRadius;

    const currentMaterial = getMaterialAtPixel(playerCenterX, playerCenterY) || MATERIALS.GRASS;
    if (currentMaterial !== state.material) {
        if (state.material && now - state.lastCrossingTime > CROSSING_GAP) {
            crossInto(currentMaterial);
            state.lastCrossingTime = now;
        }
        state.material = currentMaterial;
    }
    const mods = PHYSICS_MODIFIERS[currentMaterial] || PHYSICS_MODIFIERS[MATERIALS.GRASS];
    const currentAcceleration = BASE_ACCELERATION * mods.acceleration * (trails.has(state.trail, 'pull') ? 4 / 3 : 1);
    const kept = Math.pow(mods.glide, deltaTime);

    let accX = 0, accY = 0;
    // Accelerate towards the average pin position if it exists
    if (state.targetPos) {
        const directionX = state.targetPos.x - playerCenterX;
        const directionY = state.targetPos.y - playerCenterY;
        const distance = Math.sqrt(directionX ** 2 + directionY ** 2);
        if (distance > ACCELERATION_THRESHOLD) {
            const normX = directionX / distance;
            const normY = directionY / distance;
            accX = normX * currentAcceleration;
            accY = normY * currentAcceleration;
        }
    }

    // Apply acceleration
    state.playerVel.x += accX * deltaTime;
    state.playerVel.y += accY * deltaTime;

    // Apply friction if not accelerating towards a target
    if (!state.targetPos || (accX === 0 && accY === 0)) {
        state.playerVel.x *= kept;
        state.playerVel.y *= kept;
        // Stop movement if velocity is very low
        if (Math.abs(state.playerVel.x) < 1) state.playerVel.x = 0;
        if (Math.abs(state.playerVel.y) < 1) state.playerVel.y = 0;
    }

    // Clamp speed
    let currentSpeed = Math.sqrt(state.playerVel.x ** 2 + state.playerVel.y ** 2);
    if (currentSpeed > MAX_SPEED) {
        const scale = MAX_SPEED / currentSpeed;
        state.playerVel.x *= scale;
        state.playerVel.y *= scale;
        currentSpeed = MAX_SPEED;
    }

    // Update position
    state.playerPos.x += state.playerVel.x * deltaTime;
    state.playerPos.y += state.playerVel.y * deltaTime;

    // Update rotation (based on velocity and acceleration cross product)
    let rotationSpeed = 0;
    if (currentSpeed > 1.0 && (accX !== 0 || accY !== 0)) {
        const crossProduct = (state.playerVel.x * accY - state.playerVel.y * accX);
        const crossProductThreshold = 1000; // Threshold to prevent jitter
        if (Math.abs(crossProduct) > crossProductThreshold) {
            rotationSpeed = Math.sign(crossProduct) * currentSpeed * ROTATION_FACTOR;
        }
    }
    state.playerRotation += rotationSpeed * deltaTime;
    state.playerRotation %= 360; // Keep rotation within 0-360

    // Boundary collision
    const minX = 0, minY = 0;
    const maxX = state.gridPixelWidth - state.playerSize;
    const maxY = state.gridPixelHeight - state.playerSize;
    if (state.playerPos.x < minX) { state.playerPos.x = minX; state.playerVel.x = 0; }
    if (state.playerPos.x > maxX) { state.playerPos.x = maxX; state.playerVel.x = 0; }
    if (state.playerPos.y < minY) { state.playerPos.y = minY; state.playerVel.y = 0; }
    if (state.playerPos.y > maxY) { state.playerPos.y = maxY; state.playerVel.y = 0; }

    // --- Shooting Logic ---
    if (state.targetTile.x !== null && currentSpeed > MIN_SPEED_TO_SHOOT && now > state.lastShotTime + SHOOTING_INTERVAL) {
        const targetCenterX = state.targetTile.x * state.cellSize + state.cellSize / 2;
        const targetCenterY = state.targetTile.y * state.cellSize + state.cellSize / 2;
        const distToTarget = Math.sqrt((targetCenterX - playerCenterX) ** 2 + (targetCenterY - playerCenterY) ** 2);
        if (distToTarget <= SHOOTING_RANGE * (trails.has(state.trail, 'reach') ? 1.5 : 1)) {
            const velMagnitude = Math.sqrt(state.playerVel.x ** 2 + state.playerVel.y ** 2);
            if (velMagnitude > 0) { // Only shoot if moving
                const ahead = Math.atan2(state.playerVel.y, state.playerVel.x);
                for (const turn of trails.has(state.trail, 'fan') ? [-0.2, 0, 0.2] : [0]) {
                    state.bullets.push({ id: state.nextBulletId++, x: playerCenterX, y: playerCenterY, vx: Math.cos(ahead + turn) * BULLET_SPEED, vy: Math.sin(ahead + turn) * BULLET_SPEED, element: null });
                }
                state.lastShotTime = now;
            }
        }
    }

    // --- Bullet Update & Collision ---
    const targetLeft = state.targetTile.x * state.cellSize;
    const targetRight = targetLeft + state.cellSize;
    const targetTop = state.targetTile.y * state.cellSize;
    const targetBottom = targetTop + state.cellSize;
    for (let i = state.bullets.length - 1; i >= 0; i--) {
        const bullet = state.bullets[i];
        bullet.x += bullet.vx * deltaTime;
        bullet.y += bullet.vy * deltaTime;
        let hit = false;
        // Check collision with target tile
        if (state.targetTile.x !== null && bullet.x >= targetLeft && bullet.x <= targetRight && bullet.y >= targetTop && bullet.y <= targetBottom) {
            hit = true;
            targetHit();
            burst((targetLeft + targetRight) / 2, (targetTop + targetBottom) / 2, '#ffd166', 8);
            state.score++;
            updateScoreDisplay();
            if (state.trail && trails.hit(state.trail)) openExit();
            else selectNewTarget(); // Select a new target immediately
            showTrail();
        }
        // Remove bullet if hit or out of bounds
        if (hit || bullet.x < 0 || bullet.x > state.gridPixelWidth || bullet.y < 0 || bullet.y > state.gridPixelHeight) {
            bullet.element?.remove(); // Safely remove element if it exists
            state.bullets.splice(i, 1);
        }
    }

    if (atExit(state.playerPos.x + playerRadius, state.playerPos.y + playerRadius)) { leaveBoard(); return; }

    // --- Danger Zone Logic ---
    if (!state.isDangerZoneActive && now >= state.nextDangerZoneAppearTime && state.nextDangerZoneAppearTime !== 0) activateDangerZone();
    if (state.isDangerZoneActive && now >= state.dangerZoneEndTime) deactivateDangerZone();
    if (state.isDangerZoneActive) {
        const playerGridX = Math.floor(playerCenterX / state.cellSize);
        const playerGridY = Math.floor(playerCenterY / state.cellSize);
        let isInside = false;
        if (playerGridX >= state.dangerZone.x && playerGridX < state.dangerZone.x + state.dangerZone.size &&
            playerGridY >= state.dangerZone.y && playerGridY < state.dangerZone.y + state.dangerZone.size) {
            isInside = true;
        }
        if (isInside) {
            if (state.timePlayerInDangerZone === 0) dangerInside();
            state.timePlayerInDangerZone += deltaTime * 1000; // Accumulate time in ms
            if (state.timePlayerInDangerZone >= DANGER_ZONE_GRACE_PERIOD) {
                triggerGameOver(); return; // Exit update early
            }
        } else {
            state.timePlayerInDangerZone = 0; // Reset timer if outside
        }
    } else {
        state.timePlayerInDangerZone = 0; // Ensure timer is 0 if zone not active
    }

    // --- Enemy Update ---
    updateEnemies(deltaTime, now);

    // --- Player-Enemy Collision Check ---
    const enemyRadius = state.enemySize / 2; // Approximation for collision
    state.enemies.forEach(enemy => {
        if (state.gameState !== 'playing') return; // Don't check if already game over
        const enemyCenterX = enemy.x + enemyRadius;
        const enemyCenterY = enemy.y + enemyRadius;
        const dx = playerCenterX - enemyCenterX;
        const dy = playerCenterY - enemyCenterY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const collisionDistance = playerRadius + enemyRadius;
        if (distance < collisionDistance) {
            triggerGameOver();
            return; // Exit check early
        }
    });
    if (state.gameState !== 'playing') return; // Exit update if game over triggered by collision

    // --- Survival Timer Check ---
    if (state.currentGameMode === 'survival') {
        const elapsedTime = now - state.gameStartTime;
        const remainingTime = SURVIVAL_DURATION - elapsedTime;
        if (dom.timerDisplay) dom.timerDisplay.textContent = formatTime(remainingTime);
        if (remainingTime <= 0) {
            triggerWin();
            return; // Exit update early
        }
    }
}

export function gameLoop(timestamp) {
    if (!state.lastTimestamp) state.lastTimestamp = timestamp;
    const deltaTime = (timestamp - state.lastTimestamp) / 1000;
    state.lastTimestamp = timestamp;

    if (state.gameState === 'playing') {
        update(deltaTime);
        renderPlayer();
        renderPull();
        renderBullets();
        renderEnemies();
    }
    // Only request next frame if not in menu state
    if (state.gameState !== 'menu') {
        state.animationFrameId = requestAnimationFrame(gameLoop);
    } else {
        state.animationFrameId = null; // Ensure ID is null if loop stops
    }
}

/** Starts the selected game mode */
export function startGame(mode) {
    state.currentGameMode = mode;
    state.trail = mode === 'trail' ? trails.newTrail(trails.readTrail(localStorage.getItem(TRAIL_KEY))) : null;
    state.choosing = state.paused = state.leaving = false;
    state.runId++;
    document.body.classList.toggle('trail', !!state.trail);
    document.body.classList.add('in-run');
    if (dom.leaveOverlay) dom.leaveOverlay.style.display = 'none';
    if (dom.boardOverlay) dom.boardOverlay.style.display = 'none';
    if (dom.startScreenOverlay) dom.startScreenOverlay.style.display = 'none';
    if (dom.gameOverOverlay) dom.gameOverOverlay.style.display = 'none';
    state.gameState = 'playing';
    resetGame(); // Full reset before starting
    showTrail();
    state.lastTimestamp = 0; // Reset timestamp for deltaTime calculation
    state.gameStartTime = state.clock; // Reset game start time
    if (dom.timerBox) dom.timerBox.style.display = (mode === 'survival' ? 'block' : 'none');

    // Stop any previous loop and start a new one
    if (state.animationFrameId) {
        cancelAnimationFrame(state.animationFrameId);
    }
    state.animationFrameId = requestAnimationFrame(gameLoop);
}
