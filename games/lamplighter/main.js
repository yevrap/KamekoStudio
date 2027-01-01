// The page: the camera, the two buttons, the cards, and when a game starts and ends.
import * as THREE from '../../shared/vendor/three-r185/three.module.min.js';
import { PLACES } from './places.js';
import { createTable, STEP, BALLS, H } from './table.js';
import { createPicture } from './scene.js';
import { best, record, nextPlace } from './saves.js';
import { play, isMuted, setMuted } from './sfx.js';
import { cards } from './how.js';
import { inHeadset, vrSupported } from '../../shared/vr/actions.js';

const $ = id => document.getElementById(id);
const stage = $('stage');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HANDS = 'lamplighter_hands';

const renderer = new THREE.WebGLRenderer({ canvas: $('table'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 1, 120), home = new THREE.Vector3();

// mode: 'start' (the first card), 'play', 'paused', 'end' or 'vr' (vr.js plays and draws)
let mode = 'start', at = nextPlace(best()), table, picture;
let last = 0, owed = 0, slow = 1, shake = 0, endIn = 0, hintFor = 0;
let oneHand = localStorage.getItem(HANDS) === 'one';

// ─── The picture ────────────────────────────────────────────────────────────────

// The whole table always shows: nothing scrolls, and the camera never leaves.
function fit() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) { requestAnimationFrame(fit); return; }
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const corners = [[-5.25, 0.2, 0], [5.25, 0.2, 0], [-5.25, H + 0.4, 0.6], [5.25, H + 0.4, 0.6]].map(p => new THREE.Vector3(...p));
    const tilt = 0.42;
    let look = H / 2, near = 10, far = 110;
    const place = d => { camera.position.set(0, look - Math.sin(tilt) * d, Math.cos(tilt) * d); camera.lookAt(0, look, 0); camera.updateMatrixWorld(); };
    for (let i = 0; i < 30; i++) {
        const d = (near + far) / 2;
        place(d);
        const seen = corners.map(c => c.clone().project(camera)), ys = seen.map(s => s.y), top = Math.max(...ys), low = Math.min(...ys);
        look += (top + low) * d * 0.1;
        if (seen.every(s => Math.abs(s.x) < 0.99) && top - low < 1.96) far = d; else near = d;
    }
    place(far);
    home.copy(camera.position);
}
new ResizeObserver(fit).observe(stage);
fit();

function draw(dt) {
    picture.draw(dt);
    scene.background = picture.sky;
    shake = Math.max(0, shake - dt * 5);
    camera.position.copy(home);
    if (!calm) camera.position.x += Math.sin(table.time * 90) * shake * 0.07;
    renderer.render(scene, camera);
}

// ─── What the table reports ─────────────────────────────────────────────────────

const BUZZ = { flip: 8, strike: 10, light: 18, spring: 25, won: [30, 60, 30] };   // phones that can; an iPhone can't

function tell(what, d) {
    play(what, d);
    picture.tell(what, d);
    if (BUZZ[what]) try { navigator.vibrate?.(BUZZ[what]); } catch { /* not allowed */ }
    if (what === 'kick') shake = Math.min(1, shake + 0.5);
    if (what === 'light' && d.thing.kind === 'tent') hint('Three lanterns!', 1.6);
    if (what === 'again') hint('That one was free', 1.6);
    if (what === 'won') {
        hint('');
        if (!calm) slow = 0.15;
        endIn = 2.6;
    }
    if (what === 'over') endIn = 1;
    record(what, table);
    if (['light', 'again', 'lost', 'won'].includes(what)) showTop();
}

function hint(words, seconds = 0) {
    if (words) $('hint').textContent = words;
    $('hint').classList.toggle('on', Boolean(words));
    hintFor = seconds;
}
const pips = left => Array.from({ length: BALLS }, (_, i) => `<i${i < left ? '' : ' class="gone"'}></i>`).join('');
function showTop() {
    const n = table.lit(), of = table.things.length;
    $('fill').style.width = n / of * 100 + '%';
    $('bar').setAttribute('aria-valuetext', `${n} of ${of}`);
    $('count').textContent = `${n} / ${of}`;
    $('balls').innerHTML = pips(table.left);
}

// ─── Cards ──────────────────────────────────────────────────────────────────────

const only = id => { for (const card of ['start', 'how', 'end', 'paused']) $(card).hidden = card !== id; };

function lay(i) {
    at = i;
    picture?.dispose();
    table = createTable(PLACES[i], tell);
    picture = createPicture(table);
    scene.add(picture.group);
    slow = 1; owed = 0; endIn = 0;
    showTop();
}
function begin(i) {
    const first = !localStorage.getItem('lastPlayed_lamplighter');
    localStorage.setItem('lastPlayed_lamplighter', String(Date.now()));
    lay(i);
    mode = 'play';
    only();
    hint(PLACES[i].says || PLACES[i].name, 1.8);
    if (first) { mode = 'paused'; openHow(); }
}
function showStart() {
    mode = 'start';
    letGo();
    hint('');
    const all = best();
    at = nextPlace(all);
    lay(at);
    $('play').textContent = Object.keys(all).length ? 'Play ' + PLACES[at].name : 'Play';
    $('places').replaceChildren(...PLACES.map((p, i) => {
        const b = document.createElement('button');
        b.innerHTML = `${p.name.replace('The ', '')}<span class="pips">${pips(all[p.id] || 0)}</span>`;
        b.setAttribute('aria-label', `${p.name}, ${all[p.id] ? all[p.id] + ' of 3 lanterns left' : 'still dark'}`);
        b.onclick = () => begin(i);
        return b;
    }));
    only('start');
}
function showEnd() {
    mode = 'end';
    letGo();
    const won = table.state === 'won', { name } = PLACES[at], next = (at + 1) % PLACES.length;
    $('end').classList.toggle('won', won);
    $('end-title').textContent = won ? 'Good morning!' : 'Lights out';
    $('end-words').textContent = won ? (table.left === BALLS ? 'With every lantern left' : `${name} is lit`) : `${table.lit()} of ${table.things.length} lit`;
    $('end-pips').hidden = !won;
    $('end-pips').innerHTML = pips(table.left);
    $('go').textContent = won ? 'Next: ' + PLACES[next].name : 'Try again';
    $('go').onclick = () => begin(won ? next : at);
    $('again').hidden = !won;
    only('end');
}
function openHow() { $('cards').innerHTML = cards(oneHand); $('how').hidden = false; }
function closeHow() { $('how').hidden = true; if (mode === 'paused' && $('paused').hidden) resume(); }
function pause() {
    if (mode !== 'play' || table.state === 'won' || table.state === 'over') return;
    mode = 'paused';
    letGo();
    only('paused');
}
function resume() { mode = 'play'; only(); last = performance.now(); }

$('play').onclick = () => begin(at);
$('again').onclick = () => begin(at);
$('to-places').onclick = showStart;
$('resume').onclick = resume;
$('open-how').onclick = openHow;
$('close-how').onclick = closeHow;

// ─── Hands ──────────────────────────────────────────────────────────────────────

// Two hands: left half and right half, two keys, or two triggers. One hand: a press anywhere
// moves the flipper the lantern is coming to. A mouse or a trackpad is always one hand, and so
// is the pointer in a headset's browser. The first press lets go of the lantern.
const LEFT = ['ArrowLeft', 'KeyA', 'KeyZ', 'ShiftLeft'], RIGHT = ['ArrowRight', 'KeyD', 'Slash', 'ShiftRight'], NEAR = ['Space', 'ArrowDown', 'ArrowUp'];
const fingers = new Map(), keys = new Map();
let pad = [];

function hold() {
    const held = new Set([...fingers.values(), ...keys.values(), ...pad]);
    for (const side of [-1, 1]) table.flip(side, mode === 'play' && held.has(side));
}
function press() { if (table.state === 'hang') { table.drop(); hint(''); } hold(); }
function letGo() { fingers.clear(); keys.clear(); pad = []; if (table) hold(); }
function setHands(one) {
    oneHand = one;
    localStorage.setItem(HANDS, one ? 'one' : 'two');
    showHands();
}
function showHands() { for (const b of $('hands').children) b.setAttribute('aria-pressed', String((b.dataset.hands === 'one') === oneHand)); }
for (const b of $('hands').children) b.onclick = () => setHands(b.dataset.hands === 'one');

stage.addEventListener('pointerdown', e => {
    if (mode !== 'play') return;
    const box = stage.getBoundingClientRect();
    fingers.set(e.pointerId, oneHand || e.pointerType === 'mouse' ? table.nearest() : e.clientX < box.left + box.width / 2 ? -1 : 1);
    press();
});
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { if (fingers.delete(e.pointerId)) hold(); });
stage.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
    const code = e.code || e.key, side = LEFT.includes(code) ? -1 : RIGHT.includes(code) ? 1 : NEAR.includes(code) ? table.nearest() : 0;
    if (mode !== 'play' || !side || e.target.closest?.('button, a, input, #settings-overlay')) return;
    e.preventDefault();
    if (e.repeat) return;
    keys.set(code, side);
    press();
});
addEventListener('keyup', e => { if (keys.delete(e.code || e.key)) hold(); });
function readPads() {
    const now = [];
    for (const p of navigator.getGamepads?.() || []) {
        const down = i => p?.buttons[i]?.pressed;
        if (down(6) || down(4) || down(14)) now.push(-1);
        if (down(7) || down(5) || down(15)) now.push(1);
        if (down(0)) now.push(pad.length ? pad[0] : table.nearest());      // one button, for one hand
    }
    if (now.join() === pad.join()) return;
    const more = now.length > pad.length;
    pad = now;
    if (more) press(); else hold();
}

// ─── VR ─────────────────────────────────────────────────────────────────────────

// A headset's own browser gets a big button, a phone or computer that can show VR a small one. The
// 3D town lends its headset instead (shared/3d/lend.js).
let inVR = null;
async function enterVR(session, back) {
    if (mode === 'vr') return;
    const from = at;
    letGo();
    hint('');
    only();
    mode = 'vr';
    localStorage.setItem('lastPlayed_lamplighter', String(Date.now()));
    const { enterVR: enter } = await import('./vr.js');
    inVR = await enter({ renderer, session, back, at: from, hands: { one: () => oneHand, choose: setHands },
        left() {
            inVR = null;
            renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
            fit();
            showSound();
            showStart();
        } });
}
window.kamekoVR = { enter: enterVR };
vrSupported().then(yes => {
    $('vr').hidden = !yes;
    $('vr').className = inHeadset() ? 'big' : 'quiet';
    if (yes) import('./vr.js');                 // ready, so that the press itself may open VR
});
$('vr').onclick = async () => {
    let session = null;
    try {
        session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['hand-tracking'] });
        await enterVR(session);
    } catch (err) {
        console.error('Lamplighter could not start VR', err);
        session?.end().catch(() => {});
        showStart();
        $('vr').textContent = 'VR didn’t start. Try again';
    }
};

// ─── Sound, the menu and pausing ────────────────────────────────────────────────

const SPEAKER = '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>';
function showSound() {
    $('sound').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">${SPEAKER}${isMuted() ? '<path d="m17 9 5 6m0-6-5 6"/>' : '<path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>'}</svg>`;
    $('sound').setAttribute('aria-label', isMuted() ? 'Turn sound on' : 'Turn sound off');
}
function setSound(on) { setMuted(!on); showSound(); if (on) play('light', { n: 3 }); }
$('sound').onclick = e => { setSound(isMuted()); e.currentTarget.blur(); };

addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('settingsOpened', pause);

const menu = window.KamekoSettings;
menu?.registerGame({
    playing: () => mode === 'play' || mode === 'paused',
    restart: () => begin(at),
    setup: showStart,
    setupLabel: 'All places',
    help: openHow,
    back: { steps: ['#close-how', '#resume'], pages: [() => mode === 'end' && showStart] }
});
menu?.registerSection('lamplighter', {
    render: box => box.appendChild(menu.ui.group([
        menu.ui.toggle({ id: 'lamplighter-sound', label: 'Sound effects', checked: !isMuted(), onChange: setSound }),
        menu.ui.segmented({ label: 'On a touch screen', hint: 'One thumb: press anywhere', options: [{ value: 'two', label: 'Two thumbs' }, { value: 'one', label: 'One thumb' }], value: oneHand ? 'one' : 'two', onChange: v => setHands(v === 'one') })
    ]))
});

function frame(ms) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (ms - last) / 1000) || 0);
    last = ms;
    if (mode === 'vr') return;
    if (mode === 'play') {
        readPads();
        slow += (1 - slow) * Math.min(1, dt * 1.2);
        owed += dt * slow;
        while (owed >= STEP) { owed -= STEP; table.step(); }
        if (hintFor > 0 && (hintFor -= dt) <= 0) hint('');
        if (table.state === 'hang' && hintFor <= 0) hint('Press to drop the lantern');
        if (endIn > 0 && (endIn -= dt) <= 0) showEnd();
    }
    draw(dt);
}

showSound();
showHands();
showStart();
requestAnimationFrame(frame);
export const now = () => table, vr = () => inVR;             // for the browser tests
