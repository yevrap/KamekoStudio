import {
    ROUND_DURATION, BASE_SPEED_MULTIPLIER, SPEED_INCREMENT_PER_ROUND, INITIAL_SPEED_FACTOR,
    MIN_SPEED_AFTER_COLLISION, BLINK_INTERVAL_VISIBLE_BASE, BLINK_INTERVAL_INVISIBLE_BASE, BLINK_INTERVAL_INVISIBLE_LONG,
    allPossibleItems, numItemsToDisplay, minRelativeSize, maxRelativeSize, MIN_ROOM, MAX_ROOM,
    TAP_REACH, REVEAL_MS, TICKLISH, SPIN_MS, FASTER_FROM, BLINK_FROM, BEST_KEY,
} from './constants.js';
import { state, dom } from './state.js';
import { sprite, forgetSprites, pictureUrl, paintRoom } from './art.js';
import * as sfx from './sfx.js';

const pick = list => list[Math.floor(Math.random() * list.length)];
const clamp = (value, low, high) => Math.max(low, Math.min(value, high));

/** An object's width on the screen, in CSS pixels. */
const widthOf = obj => obj.size * clamp(Math.min(state.width, state.height), MIN_ROOM, MAX_ROOM);

// --- Screens ---
function showCard(card) {
    for (const each of [dom.startCard, dom.foundCard, dom.overCard]) each.classList.toggle('show', each === card);
    dom.app.inert = !!card;
    if (card) card.querySelector('.panel').focus({ preventScroll: true });
}

export function goToMenu() {
    state.phase = 'menu';
    cancelAnimationFrame(state.animationFrameId);
    dom.bestLine.textContent = state.best ? `Your best: round ${state.best}` : '';
    showCard(dom.startCard);
}

function keepBest() {
    state.newBest = state.currentRoundNumber > state.best;
    if (!state.newBest) return;
    state.best = state.currentRoundNumber;
    localStorage.setItem(BEST_KEY, state.best);
}

// --- Rounds ---
export function startNewGameSession() {
    state.currentRoundNumber = 0;
    startNextRound();
}

export function startNextRound() {
    state.currentRoundNumber++;
    state.phase = 'playing';
    state.timeLeft = ROUND_DURATION;
    state.ripples = [];
    showCard(null);
    measure();
    scatterObjects();
    const { name } = state.targetItem;
    dom.targetPicture.src = pictureUrl(name);
    dom.targetName.textContent = name;
    dom.target.classList.remove('new');
    void dom.target.offsetWidth;   // restarts the animation
    dom.target.classList.add('new');
    dom.round.textContent = `Round ${state.currentRoundNumber}`;
    showTime();
    sfx.start();
    run();
}

export function run() {
    cancelAnimationFrame(state.animationFrameId);
    state.lastFrameTime = null;
    state.animationFrameId = requestAnimationFrame(animateScene);
}

function showTime() {
    const seconds = Math.ceil(state.timeLeft / 1000), text = `${seconds}s`;
    dom.timeFill.style.transform = `scaleX(${state.timeLeft / ROUND_DURATION})`;
    if (dom.timeText.textContent === text) return;
    dom.timeText.textContent = text;
    dom.time.classList.toggle('low', seconds <= 5);
    if (seconds <= 5 && seconds > 0 && state.phase === 'playing') sfx.tick();
}

/** The round is over: the object lights up where it was, and then its card comes. */
function endRound(wasFound) {
    state.phase = 'reveal';
    state.revealLeft = REVEAL_MS;
    state.targetItem.found = wasFound;
    if (wasFound) {
        globalThis.KamekoSeason?.report('hiddenObject', { found: 1, round: state.currentRoundNumber });
        sfx.found();
    } else {
        sfx.timeUp();
    }
}

const NEXT = {
    [FASTER_FROM - 1]: 'Next: they get faster and bounce off each other.',
    [BLINK_FROM - 1]: 'Next: they fade in and out.'
};

function showResult() {
    state.phase = 'card';
    const { name, found } = state.targetItem;
    if (found) {
        dom.foundPicture.src = pictureUrl(name);
        dom.foundTitle.textContent = `You found the ${name.toLowerCase()}!`;
        dom.foundTime.textContent = `${((ROUND_DURATION - state.timeLeft) / 1000).toFixed(1)} seconds`;
        dom.foundNext.textContent = NEXT[state.currentRoundNumber] || '';
        showCard(dom.foundCard);
    } else {
        globalThis.KamekoSeason?.report('hiddenObject', { game: 1 });
        keepBest();
        dom.overPicture.src = pictureUrl(name);
        dom.overRound.textContent = `You got to round ${state.currentRoundNumber}, looking for the ${name.toLowerCase()}.`;
        dom.overBest.textContent = state.newBest ? 'New best!' : `Your best: round ${state.best}`;
        dom.overBest.classList.toggle('new-best', state.newBest);
        showCard(dom.overCard);
    }
}

export function quit() {
    if (state.phase === 'playing' || state.phase === 'card') keepBest();
    goToMenu();
}

// --- Objects ---
function makeObject(item, isTarget) {
    const round = state.currentRoundNumber;
    const speed = (BASE_SPEED_MULTIPLIER + SPEED_INCREMENT_PER_ROUND * (round - 1)) * INITIAL_SPEED_FACTOR;
    const turn = Math.random() * 2 * Math.PI;
    const faster = round >= FASTER_FROM;
    return {
        name: item.name,
        isTarget,
        found: false,
        x: Math.random() * 0.92 + 0.04,
        y: Math.random() * 0.92 + 0.04,
        size: minRelativeSize + Math.random() * (maxRelativeSize - minRelativeSize),
        angle: (Math.random() - 0.5) * Math.PI * 0.6,
        vx: faster ? Math.cos(turn) * speed : (Math.random() - 0.5) * speed,
        vy: faster ? Math.sin(turn) * speed : (Math.random() - 0.5) * speed,
        isVisible: true,
        opacity: 1,
        shake: 0,
        pokes: 0,
        spin: 0,
        blinkTimer: BLINK_INTERVAL_VISIBLE_BASE + Math.random() * 500,
        timeVisible: BLINK_INTERVAL_VISIBLE_BASE,
        timeInvisible: round >= 15 ? BLINK_INTERVAL_INVISIBLE_LONG : BLINK_INTERVAL_INVISIBLE_BASE,
    };
}

/** Puts an object where it covers the others least. */
function place(obj) {
    let bestRoom = -Infinity, spot = obj;
    for (let tries = 0; tries < 30 && bestRoom < 0; tries++) {
        const at = { x: Math.random(), y: Math.random() };
        keepInside(Object.assign(at, { size: obj.size }));
        const room = Math.min(Infinity, ...state.gameObjects.map(other =>
            Math.hypot((other.x - at.x) * state.width, (other.y - at.y) * state.height) - (widthOf(other) + widthOf(obj)) * 0.42));
        if (room > bestRoom) { bestRoom = room; spot = at; }
    }
    obj.x = spot.x; obj.y = spot.y;
    state.gameObjects.push(obj);
}

function scatterObjects() {
    const target = pick(allPossibleItems), others = allPossibleItems.filter(item => item !== target);
    state.gameObjects = [];
    state.targetItem = makeObject(target, true);
    place(state.targetItem);
    for (let i = 1; i < numItemsToDisplay; i++) place(makeObject(pick(others), false));
}

function keepInside(obj) {
    const half = widthOf(obj) / 2, x = half / state.width, y = half / state.height;
    obj.x = clamp(obj.x, x, 1 - x);
    obj.y = clamp(obj.y, y, 1 - y);
}

/** `step` is how many 1/60 s have passed, so every screen runs at the same speed. */
function moveObjects(step) {
    for (const obj of state.gameObjects) {
        const half = widthOf(obj) / 2, x = half / state.width, y = half / state.height;
        const nextX = obj.x + obj.vx * step, nextY = obj.y + obj.vy * step;
        if (nextX < x || nextX > 1 - x) obj.vx *= -1;
        if (nextY < y || nextY > 1 - y) obj.vy *= -1;
        obj.x += obj.vx * step;
        obj.y += obj.vy * step;
        keepInside(obj);
    }
    if (state.currentRoundNumber < FASTER_FROM) return;
    const notTooSlow = v => Math.abs(v) < MIN_SPEED_AFTER_COLLISION ? (v < 0 ? -1 : 1) * MIN_SPEED_AFTER_COLLISION : v;
    state.gameObjects.forEach((a, i) => state.gameObjects.slice(i + 1).forEach(b => {
        const dx = (b.x - a.x) * state.width, dy = (b.y - a.y) * state.height;
        const apart = Math.hypot(dx, dy), overlap = (widthOf(a) + widthOf(b)) / 2 - apart;
        if (overlap <= 0) return;
        [a.vx, b.vx] = [notTooSlow(b.vx), notTooSlow(a.vx)];
        [a.vy, b.vy] = [notTooSlow(b.vy), notTooSlow(a.vy)];
        const nx = apart > 0.0001 ? dx / apart : 1, ny = apart > 0.0001 ? dy / apart : 0;
        a.x -= nx * overlap / 2 / state.width; a.y -= ny * overlap / 2 / state.height;
        b.x += nx * overlap / 2 / state.width; b.y += ny * overlap / 2 / state.height;
        keepInside(a); keepInside(b);
    }));
}

function blinkObjects(ms) {
    for (const obj of state.gameObjects) {
        if (state.currentRoundNumber >= BLINK_FROM && (obj.blinkTimer -= ms) <= 0) {
            obj.isVisible = !obj.isVisible;
            obj.blinkTimer = (obj.isVisible ? obj.timeVisible : obj.timeInvisible) + Math.random() * 200 - 100;
        }
        obj.opacity = clamp(obj.opacity + (obj.isVisible ? ms : -ms) / 220, 0, 1);
    }
}

// --- Every frame ---
export function animateScene(now) {
    if (state.paused || state.phase === 'menu' || state.phase === 'card') return;
    const ms = state.lastFrameTime === null ? 0 : clamp(now - state.lastFrameTime, 0, 100);
    state.lastFrameTime = now;

    if (state.phase === 'playing') {
        state.timeLeft = Math.max(0, state.timeLeft - ms);
        showTime();
        moveObjects(ms * 60 / 1000);
        blinkObjects(ms);
        if (state.timeLeft === 0) endRound(false);
    } else {
        state.revealLeft -= ms;
    }
    for (const obj of state.gameObjects) { obj.shake = Math.max(0, obj.shake - ms); obj.spin = Math.max(0, obj.spin - ms); }
    for (const ripple of state.ripples) ripple.age += ms;
    state.ripples = state.ripples.filter(ripple => ripple.age < 450);

    drawScene();
    if (state.phase === 'reveal' && state.revealLeft <= 0) return showResult();
    state.animationFrameId = requestAnimationFrame(animateScene);
}

// --- Drawing ---
let room = null;   // the painted backdrop, kept until the size or the theme changes

export function measure() {
    const { clientWidth: width, clientHeight: height } = dom.canvas;
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (state.width === width && state.height === height && dom.canvas.width === Math.round(width * ratio) && room) return;
    state.width = width; state.height = height;
    dom.canvas.width = Math.round(width * ratio);
    dom.canvas.height = Math.round(height * ratio);
    forgetSprites();
    paint();
}

export function paint() {
    room = document.createElement('canvas');
    room.width = dom.canvas.width; room.height = dom.canvas.height;
    paintRoom(room.getContext('2d'), room.width, room.height, document.body.classList.contains('dark-mode'));
}

export function drawScene() {
    if (!room) return;
    const { ctx } = dom, ratio = dom.canvas.width / state.width;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(room, 0, 0);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    const shown = state.phase === 'reveal' || state.phase === 'card' ? clamp((REVEAL_MS - state.revealLeft) / 250, 0, 1) : 0;
    for (const obj of state.gameObjects) if (!(shown && obj.isTarget)) drawObject(obj, obj.opacity * (1 - shown * 0.75), 1);
    if (shown) {
        const { x, y } = state.targetItem, wide = widthOf(state.targetItem);
        ctx.globalAlpha = 1;
        ctx.fillStyle = state.targetItem.found ? '#6ff5d0' : '#ff8570';
        ctx.beginPath(); ctx.arc(x * state.width, y * state.height, wide * 0.85 * shown, 0, 7); ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#3a1030'; ctx.stroke();
        drawObject(state.targetItem, 1, 1 + shown * 0.2);
    }
    for (const { x, y, age, right } of state.ripples) {
        ctx.globalAlpha = 1 - age / 450;
        ctx.strokeStyle = right ? '#6ff5d0' : '#ff5570';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(x, y, 12 + age / 12, 0, 7); ctx.stroke();
    }
    ctx.globalAlpha = 1;
}

function drawObject(obj, opacity, grow) {
    if (opacity <= 0.01) return;
    const { ctx } = dom, wide = widthOf(obj), ratio = dom.canvas.width / state.width;
    ctx.save();
    const hop = 1 - obj.spin / SPIN_MS;   // a somersault: up, once round, and down
    ctx.translate(obj.x * state.width + Math.sin(obj.shake / 22) * obj.shake / 45, obj.y * state.height - Math.sin(hop * Math.PI) * wide * 0.7);
    ctx.rotate(obj.angle + (obj.spin ? hop * hop * (3 - 2 * hop) * 2 * Math.PI : 0));
    ctx.scale(grow, grow);
    ctx.globalAlpha = opacity;
    ctx.drawImage(sprite(obj.name, wide * ratio), -wide / 2, -wide / 2, wide, wide);
    ctx.restore();
}

// --- Taps ---
export function handleTap(event) {
    event.preventDefault();
    if (state.phase !== 'playing' || state.paused) return;
    const rect = dom.canvas.getBoundingClientRect(), x = event.clientX - rect.left, y = event.clientY - rect.top;
    // The nearest object within reach, so a tap between two goes to the closer one.
    let nearest = null, distance = Infinity;
    for (const obj of state.gameObjects) {
        const away = Math.hypot(obj.x * state.width - x, obj.y * state.height - y);
        if (away < Math.max(widthOf(obj) / 2, TAP_REACH) && away < distance) { nearest = obj; distance = away; }
    }
    const right = nearest === state.targetItem;
    state.ripples.push({ x, y, age: 0, right });
    if (right) return endRound(true);
    if (!nearest) return;
    if (++nearest.pokes % TICKLISH === 0) {
        nearest.spin = SPIN_MS;
        sfx.giggle();
        globalThis.KamekoFinds?.found('hidden-somersault');
        return;
    }
    nearest.shake = 320;
    sfx.wrong();
}
