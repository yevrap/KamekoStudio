import {
    ROUND_DURATION, BASE_SPEED_MULTIPLIER, SPEED_INCREMENT_PER_ROUND, INITIAL_SPEED_FACTOR,
    MIN_SPEED_AFTER_COLLISION, BLINK_INTERVAL_VISIBLE_BASE, BLINK_INTERVAL_INVISIBLE_BASE, BLINK_INTERVAL_INVISIBLE_LONG,
    allPossibleItems, numItemsToDisplay, minRelativeSize, maxRelativeSize, MIN_ROOM, MAX_ROOM,
    TAP_REACH, REVEAL_MS, TAKEN_MS, HINT_MS, TICKLISH, SPIN_MS, FASTER_FROM, BLINK_FROM, BEST_KEY, HOUSE_KEY,
} from './constants.js';
import { state, dom } from './state.js';
import { sprite, forgetSprites, pictureUrl, paintRoom, PERK_ICONS } from './art.js';
import * as houses from './house.js';
import * as sfx from './sfx.js';

const pick = list => list[Math.floor(Math.random() * list.length)];
const clamp = (value, low, high) => Math.max(low, Math.min(value, high));

/** An object's width on the screen, in CSS pixels. */
const widthOf = obj => obj.size * clamp(Math.min(state.width, state.height), MIN_ROOM, MAX_ROOM);

// --- Screens ---
function showCard(card) {
    for (const each of [dom.startCard, dom.foundCard, dom.doorCard, dom.houseCard, dom.overCard]) each.classList.toggle('show', each === card);
    dom.app.inert = !!card;
    if (card) card.querySelector('.panel').focus({ preventScroll: true });
}

export function goToMenu() {
    state.phase = 'menu';
    cancelAnimationFrame(state.animationFrameId);
    state.house = null;
    dom.bestLine.textContent = [state.houseNumber > 1 && `House ${state.houseNumber} is open`, state.best && `Endless best: round ${state.best}`].filter(Boolean).join(' · ');
    showCard(dom.startCard);
}

function keepBest() {
    state.newBest = state.currentRoundNumber > state.best;
    if (!state.newBest) return;
    state.best = state.currentRoundNumber;
    localStorage.setItem(BEST_KEY, state.best);
}

export function startNewGameSession() {
    if (state.mode === 'house') return startHouse();
    document.body.classList.remove('house');
    state.house = null;
    state.currentRoundNumber = 0;
    startNextRound();
}

// --- Clearing the house (house.js holds its rules) ---
function startHouse() {
    document.body.classList.add('house');
    state.house = houses.newHouse(state.houseNumber, allPossibleItems.map(item => item.name));
    state.won = false;
    enterRoom();
}

function enterRoom() {
    const { house } = state, room = houses.roomOf(house), list = houses.listOf(house);
    state.phase = 'playing';
    state.ripples = [];
    state.hinted = null;
    state.targetItem = null;
    const speed = speedOf(room.round) * houses.housePace(house.number);
    state.rules = { speed, bounce: room.bounce, fade: room.fade, draft: room.draft ? speed * 1.5 : 0, anyWay: room.round >= FASTER_FROM };
    dom.roomName.querySelector('b').textContent = room.name;
    dom.roomName.querySelector('small').textContent = `Room ${house.at + 1} of ${houses.ROOMS.length}`;
    dom.list.replaceChildren(...list.map((name, i) => {
        const item = document.createElement('li');
        item.style.setProperty('--i', i);
        item.append(Object.assign(new Image(), { src: pictureUrl(name), alt: name }));
        return item;
    }));
    dom.list.classList.remove('new');
    void dom.list.offsetWidth;   // restarts the animation
    dom.list.classList.add('new');
    showCard(null);
    measure();
    paint();
    scatterObjects(list, houses.crowdOf(house));
    showHouse();
    showTime();
    sfx.start();
    run();
}

/** Fills a bar: one part for each room, as full as its list is done. */
function showRooms(bar) {
    const parts = houses.progress(state.house);
    while (bar.children.length < parts.length) bar.append(document.createElement('i'));
    parts.forEach((full, i) => {
        bar.children[i].style.setProperty('--full', full);
        bar.children[i].classList.toggle('now', i === state.house.at);
    });
    const done = parts.filter(full => full === 1).length;
    bar.setAttribute('aria-label', `${done} of ${parts.length} rooms done`);
}

function showHouse() {
    const { house } = state;
    showRooms(dom.rooms);
    houses.listOf(house).forEach((name, i) => {
        const found = house.found.includes(name);
        dom.list.children[i].classList.toggle('found', found);
        dom.list.children[i].firstChild.alt = found ? `${name}, found` : name;
    });
    dom.hintCount.textContent = house.hints;
    dom.hintButton.disabled = house.hints < 1;
    dom.hintButton.setAttribute('aria-label', `Hint, ${house.hints} left`);
}

function findThing(obj) {
    const { house } = state, next = houses.find(house, obj.name);
    obj.found = true;
    obj.taken = TAKEN_MS;
    if (state.hinted === obj) state.hinted = null;
    showHouse();
    sfx.found();
    if (next === 'more') return;
    state.won = next === 'house';
    if (state.won && house.number === state.houseNumber) localStorage.setItem(HOUSE_KEY, ++state.houseNumber);
    state.phase = 'reveal';
    state.revealLeft = REVEAL_MS;
}

export function hint() {
    if (state.phase !== 'playing' || state.paused || !state.house || state.hinted || !houses.useHint(state.house)) return;
    const things = state.gameObjects.filter(obj => obj.isTarget && !obj.found);
    state.hinted = pick(things);
    state.hintLeft = HINT_MS;
    sfx.start();
    showHouse();
}

// Told at the end of a room, because the note it can bring up would cover the list.
function reportRoom(over) {
    const { house } = state, found = houses.listOf(house).length - houses.leftOf(house).length;
    globalThis.KamekoSeason?.report('hiddenObject', { found, round: house.found.length, game: over ? 1 : 0, house: state.won ? 1 : 0 });
}

const thingsLeft = count => `${count} ${count === 1 ? 'thing' : 'things'}`;

function showDoor() {
    const { house } = state, next = houses.ROOMS[house.at + 1];
    reportRoom(false);
    dom.doorTitle.textContent = `${houses.roomOf(house).name} done!`;
    showRooms(dom.doorRooms);
    dom.doorNext.textContent = `Next, room ${house.at + 2} of ${houses.ROOMS.length}: the ${next.name}`;
    dom.doorHint.textContent = `${next.hint} ${thingsLeft(next.things)} to find.`;
    state.offered = houses.offer(house);
    dom.perks.replaceChildren(...state.offered.map(id => {
        const button = document.createElement('button');
        button.innerHTML = PERK_ICONS[id];
        button.append(houses.PERKS[id].name, Object.assign(document.createElement('small'), { textContent: houses.PERKS[id].hint }));
        button.addEventListener('click', () => {
            if (state.phase !== 'card' || !state.house) return;
            houses.enterNext(state.house, id);
            enterRoom();
        });
        return button;
    }));
    showCard(dom.doorCard);
}

function showHouseEnd() {
    const { house, won } = state, left = houses.leftOf(house), pictures = won ? house.found : left;
    reportRoom(true);
    dom.houseTitle.textContent = won ? 'The house is clear!' : 'Time’s up';
    showRooms(dom.houseRooms);
    dom.houseLine.textContent = won ? `Out in the garden with ${Math.ceil(house.msLeft / 1000)} seconds to spare`
        : `You got to the ${houses.roomOf(house).name}, room ${house.at + 1} of ${houses.ROOMS.length}`;
    dom.houseLine.classList.toggle('new-best', won);
    dom.houseThings.replaceChildren(...pictures.map(name => Object.assign(new Image(), { src: pictureUrl(name), alt: name })));
    dom.houseMore.textContent = won ? `House ${house.number + 1} is a little faster.` : `Still on the list: ${thingsLeft(left.length)}`;
    dom.houseAgain.textContent = won ? `Start House ${state.houseNumber}` : `Try House ${house.number} again`;
    showCard(dom.houseCard);
}

// --- Rounds, in Endless ---

export function startNextRound() {
    state.currentRoundNumber++;
    state.phase = 'playing';
    state.timeLeft = ROUND_DURATION;
    state.ripples = [];
    showCard(null);
    measure();
    paint();
    const round = state.currentRoundNumber, bounce = round >= FASTER_FROM;
    state.rules = { speed: speedOf(round), bounce, anyWay: bounce, draft: 0,
        fade: round < BLINK_FROM ? 0 : round >= 15 ? BLINK_INTERVAL_INVISIBLE_LONG : BLINK_INTERVAL_INVISIBLE_BASE };
    scatterObjects([pick(allPossibleItems).name], numItemsToDisplay);
    state.targetItem = state.gameObjects[0];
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
    const seconds = Math.ceil((state.house ? state.house.msLeft : state.timeLeft) / 1000), text = `${seconds}s`;
    dom.timeFill.style.transform = `scaleX(${state.timeLeft / ROUND_DURATION})`;
    if (dom.timeText.textContent === text) return;
    dom.timeText.textContent = text;
    dom.time.classList.toggle('low', seconds <= (state.house ? 10 : 5));
    if (seconds <= 5 && seconds > 0 && state.phase === 'playing') sfx.tick();
}

/** The round is over: the object lights up where it was, and then its card comes. */
function endRound(wasFound) {
    state.phase = 'reveal';
    state.revealLeft = REVEAL_MS;
    if (!state.house) state.targetItem.found = wasFound;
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
    if (state.house) return !state.won && !houses.leftOf(state.house).length ? showDoor() : showHouseEnd();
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
    if (!state.house && (state.phase === 'playing' || state.phase === 'card')) keepBest();
    goToMenu();
}

// --- Objects ---
const speedOf = round => (BASE_SPEED_MULTIPLIER + SPEED_INCREMENT_PER_ROUND * (round - 1)) * INITIAL_SPEED_FACTOR;

function makeObject(item, isTarget) {
    const { speed, anyWay, fade } = state.rules;
    const turn = Math.random() * 2 * Math.PI;
    return {
        name: item.name,
        isTarget,
        found: false,
        x: Math.random() * 0.92 + 0.04,
        y: Math.random() * 0.92 + 0.04,
        size: minRelativeSize + Math.random() * (maxRelativeSize - minRelativeSize),
        angle: (Math.random() - 0.5) * Math.PI * 0.6,
        vx: anyWay ? Math.cos(turn) * speed : (Math.random() - 0.5) * speed,
        vy: anyWay ? Math.sin(turn) * speed : (Math.random() - 0.5) * speed,
        isVisible: true,
        opacity: 1,
        shake: 0,
        pokes: 0,
        spin: 0,
        taken: 0,
        blinkTimer: BLINK_INTERVAL_VISIBLE_BASE + Math.random() * 500,
        timeVisible: BLINK_INTERVAL_VISIBLE_BASE,
        timeInvisible: fade,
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

/** The things to find, once each, and enough others to make `count`. */
function scatterObjects(names, count) {
    const others = allPossibleItems.filter(item => !names.includes(item.name));
    state.gameObjects = [];
    for (const name of names) place(makeObject({ name }, true));
    while (state.gameObjects.length < count) place(makeObject(pick(others), false));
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
        if (state.rules.draft) {
            // In at one side and out at the other.
            obj.x += state.rules.draft * step;
            if (obj.x > 1 + x) { obj.x = -x; obj.y = Math.random() * (1 - 2 * y) + y; }
            obj.y = clamp(obj.y + obj.vy * step, y, 1 - y);
            if (nextY < y || nextY > 1 - y) obj.vy *= -1;
            continue;
        }
        if (nextX < x || nextX > 1 - x) obj.vx *= -1;
        if (nextY < y || nextY > 1 - y) obj.vy *= -1;
        obj.x += obj.vx * step;
        obj.y += obj.vy * step;
        keepInside(obj);
    }
    if (!state.rules.bounce) return;
    const notTooSlow = v => Math.abs(v) < MIN_SPEED_AFTER_COLLISION ? (v < 0 ? -1 : 1) * MIN_SPEED_AFTER_COLLISION : v;
    const loose = state.gameObjects.filter(obj => !obj.found);
    loose.forEach((a, i) => loose.slice(i + 1).forEach(b => {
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
        if (state.rules.fade && (obj.blinkTimer -= ms) <= 0) {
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
        const over = state.house ? houses.pass(state.house, ms) : (state.timeLeft = Math.max(0, state.timeLeft - ms)) === 0;
        showTime();
        moveObjects(ms * 60 / 1000);
        blinkObjects(ms);
        if (over) endRound(false);
        if (state.hinted && (state.hintLeft -= ms) <= 0) state.hinted = null;
    } else {
        state.revealLeft -= ms;
    }
    for (const obj of state.gameObjects) { obj.shake = Math.max(0, obj.shake - ms); obj.spin = Math.max(0, obj.spin - ms); obj.taken = Math.max(0, obj.taken - ms); }
    for (const ripple of state.ripples) ripple.age += ms;
    state.ripples = state.ripples.filter(ripple => ripple.age < (ripple.cost ? 900 : 450));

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
    paintRoom(room.getContext('2d'), room.width, room.height, document.body.classList.contains('dark-mode'), state.house ? houses.roomOf(state.house).id : 'attic');
}

export function drawScene() {
    if (!room) return;
    const { ctx } = dom, ratio = dom.canvas.width / state.width;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(room, 0, 0);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    const shown = state.phase === 'reveal' || state.phase === 'card' ? clamp((REVEAL_MS - state.revealLeft) / 250, 0, 1) : 0;
    // In a house, what was found leaps out; what wasn't lights up when the time is up.
    const lit = shown ? state.gameObjects.filter(obj => obj.isTarget && !(state.house && obj.found)) : [];
    for (const obj of state.gameObjects) {
        if (lit.includes(obj)) continue;
        if (state.house && obj.found) drawObject(obj, obj.taken / TAKEN_MS, 1.7 - 0.7 * obj.taken / TAKEN_MS);
        else drawObject(obj, obj.opacity * (1 - shown * 0.75), 1);
    }
    if (state.hinted) {
        const { x, y } = state.hinted, beat = Math.sin((HINT_MS - state.hintLeft) / 110) * 4;
        ctx.globalAlpha = Math.min(1, state.hintLeft / 300);
        for (const [width, color] of [[13, '#3a1030'], [7, '#6ff5d0']]) {
            ctx.lineWidth = width; ctx.strokeStyle = color;
            ctx.beginPath(); ctx.arc(x * state.width, y * state.height, widthOf(state.hinted) * 0.8 + beat, 0, 7); ctx.stroke();
        }
        drawObject(state.hinted, 1, 1);
    }
    for (const thing of lit) {
        const { x, y } = thing, wide = widthOf(thing);
        ctx.globalAlpha = 1;
        ctx.fillStyle = thing.found ? '#6ff5d0' : '#ff8570';
        ctx.beginPath(); ctx.arc(x * state.width, y * state.height, wide * 0.85 * shown, 0, 7); ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#3a1030'; ctx.stroke();
        drawObject(thing, 1, 1 + shown * 0.2);
    }
    for (const { x, y, age, right, cost } of state.ripples) {
        ctx.globalAlpha = Math.max(0, 1 - age / 450);
        ctx.strokeStyle = right ? '#6ff5d0' : '#ff5570';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(x, y, 12 + age / 12, 0, 7); ctx.stroke();
        if (!cost) continue;
        ctx.globalAlpha = 1 - age / 900;
        ctx.font = '800 24px system-ui, sans-serif'; ctx.textAlign = 'center';
        const at = [`−${cost / 1000}s`, clamp(x, 30, state.width - 30), Math.max(26, y - 26 - age / 30)];
        ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.strokeStyle = '#3a1030'; ctx.strokeText(...at);
        ctx.fillStyle = '#ffb3bf'; ctx.fillText(...at);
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
        if (obj.found || (state.house && !obj.isTarget && obj.opacity < 0.3)) continue;   // gone, or too faint to mean it
        const away = Math.hypot(obj.x * state.width - x, obj.y * state.height - y);
        if (away < Math.max(widthOf(obj) / 2, TAP_REACH) && away < distance) { nearest = obj; distance = away; }
    }
    const right = !!nearest?.isTarget;
    const cost = state.house && nearest && !right ? houses.wrongTap(state.house) : 0;
    state.ripples.push({ x, y, age: 0, right, cost });
    if (right) return state.house ? findThing(nearest) : endRound(true);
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
