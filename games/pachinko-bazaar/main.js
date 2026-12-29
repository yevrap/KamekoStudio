import { state } from './state.js';
import { BW, BH, ORB_R, PEG_R, WALL, BASE_DROPS, START_COINS, quotaFor, ITEMS, STEP } from './constants.js';
import { buildPegs, assignSpecials, stepPhysics, stepEffects, setSoundCallback } from './gameplay.js';
import { paintStall, drawTrays, drawPeg, drawOrb, drawClaw, picture, pegPicture } from './art.js';

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
const MUTED = 'pachinkoBazaar_muted';
const isMuted = () => localStorage.getItem(MUTED) === 'true';
function playSynth(freq, type, duration, vol) {
    if (isMuted()) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

setSoundCallback((id) => {
    if (id === 'hit') playSynth(440 + Math.random()*50, 'sine', 0.1, 0.1);
    else if (id === 'gold') playSynth(880, 'sine', 0.15, 0.15);
    else if (id === 'mult') playSynth(300, 'square', 0.2, 0.15);
    else if (id === 'coin') playSynth(1200, 'sine', 0.1, 0.1);
    else if (id === 'land') playSynth(150, 'sawtooth', 0.3, 0.2);
});

const $ = id => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d');
const hudRound = $('hud-round'), hudOrbs = $('hud-orbs'), hudCoins = $('hud-coins');
const quotaFill = $('quota-fill'), quotaLabel = $('quota-label');
const banner = $('banner'), stage = $('stage');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const stall = document.createElement('canvas'); // the parts that never move, painted once per size

let scale = 1;

function fitCanvas() {
    const availW = stage.clientWidth - 20, availH = stage.clientHeight - 20;
    scale = Math.min(availW / BW, availH / BH);
    const cssW = Math.max(1, Math.floor(BW * scale)), cssH = Math.max(1, Math.floor(BH * scale));
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(canvas.width / BW, 0, 0, canvas.height / BH, 0, 0);
    stall.width = canvas.width;
    stall.height = canvas.height;
    const sctx = stall.getContext('2d');
    sctx.setTransform(canvas.width / BW, 0, 0, canvas.height / BH, 0, 0);
    paintStall(sctx);
}
new ResizeObserver(fitCanvas).observe(stage);

const fmt = n => n.toLocaleString('en-US');

function updateHud() {
    const left = state.drops - (state.mode === 'drop' ? 1 : 0); // the falling orb is already gone
    hudRound.textContent = 'Round ' + state.round;
    hudOrbs.innerHTML = picture('orb') + left;
    hudOrbs.classList.toggle('last', state.mode === 'aim' && left === 1);
    hudCoins.innerHTML = picture('coin') + state.coins;
    quotaFill.style.width = Math.min(100, state.roundScore / state.quota * 100) + '%';
    quotaLabel.textContent = fmt(state.roundScore) + ' / ' + fmt(state.quota);
}

function renderBag() {
    const bag = $('bag');
    bag.innerHTML = '';
    for (const it of ITEMS.filter(i => state.owned[i.id])) {
        const btn = document.createElement('button');
        btn.innerHTML = picture(it.id);
        btn.setAttribute('aria-label', it.name + ': ' + it.desc);
        btn.addEventListener('click', () => showBanner(it.name, it.desc));
        bag.appendChild(btn);
    }
    bag.hidden = !bag.children.length;
}

function showBanner(text, small) {
    banner.textContent = text;
    if (small) banner.appendChild(document.createElement('small')).textContent = small;
    banner.classList.remove('show');
    void banner.offsetWidth; // restart animation
    banner.classList.add('show');
}

function startRound(r) {
    state.round = r;
    state.quota = quotaFor(r);
    state.roundScore = 0;
    state.drops = BASE_DROPS + (state.owned.extra ? 1 : 0);
    state.orbs = []; state.particles = []; state.floats = [];
    assignSpecials();
    state.mode = 'aim';
    showBanner('Round ' + r, 'Score ' + fmt(state.quota) + ' with ' + state.drops + ' orbs');
    updateHud();
    renderBag();
    canvas.focus({ preventScroll: true }); // so the arrows and space work at once
}

function dropOrb() {
    if (state.mode !== 'aim' || state.drops <= 0) return;
    state.dropMult = 1;
    state.dropSplitUsed = false;
    state.pegs.forEach(p => p.hit = false);
    state.orbs = [{ x: state.launchX, y: 26, vx: (Math.random() - 0.5) * 16, vy: 0, pts: 0, trail: [], still: 0, ghostUsed: false, upgradeUsed: false }];
    state.mode = 'drop';
    state.slowMo = 0;
    state.shake = 0;
    updateHud();
}

function openShop(bonus) {
    const pool = ITEMS.filter(it => !state.owned[it.id]);
    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    state.shopStock = pool.slice(0, 3);
    $('shop-bonus').textContent = '+' + bonus + ' coins for clearing the round' + (bonus > 3 ? ' with orbs to spare' : '') + '.';
    renderShop();
    $('btn-continue').textContent = 'Go to round ' + (state.round + 1);
    $('shop').classList.remove('hidden');
    updateHud();
}

function renderShop() {
    const box = $('shop-items');
    box.innerHTML = '';
    $('shop-coins').innerHTML = picture('coin') + state.coins;
    if (state.shopStock.length === 0) {
        box.innerHTML = '<p class="muted">Sold out. You own the whole bazaar.</p>';
        return;
    }
    state.shopStock.forEach(it => {
        const owned = state.owned[it.id];
        const card = document.createElement('button');
        card.className = 'shop-item' + (owned ? ' owned' : '');
        card.disabled = owned || state.coins < it.price;
        card.innerHTML = picture(it.id) +
            '<span class="s-body"><span class="s-name">' + it.name + '</span>' +
            '<span class="s-desc">' + it.desc + '</span></span>' +
            '<span class="s-price">' + (owned ? 'Yours' : picture('coin') + it.price) + '</span>';
        card.addEventListener('click', () => {
            if (state.coins < it.price || state.owned[it.id]) return;
            state.coins -= it.price;
            state.owned[it.id] = true;
            playSynth(1200, 'sine', 0.1, 0.1);
            renderShop();
            renderBag();
            updateHud();
        });
        box.appendChild(card);
    });
}

function gameOver() {
    let best = parseInt(localStorage.getItem('bestScore_pachinkoBazaar') || '0', 10);
    const isBest = state.runScore > best;
    if (isBest) {
        best = state.runScore;
        try { localStorage.setItem('bestScore_pachinkoBazaar', best.toString()); } catch(e){}
    }
    globalThis.KamekoSeason?.report('pachinkoBazaar', { run: 1, score: state.runScore });

    $('go-short').textContent = 'You were ' + fmt(state.quota - state.roundScore) + ' short of ' + fmt(state.quota) + '.';
    const row = (name, value) => '<div class="stat-row"><span>' + name + '</span><b>' + value + '</b></div>';
    $('go-stats').innerHTML = row('Reached', 'Round ' + state.round) +
        row('Run total', fmt(state.runScore)) +
        row('Best run', isBest ? 'New best!' : fmt(best));
    $('gameover').classList.remove('hidden');
}

function restart() {
    state.owned = {};
    state.coins = START_COINS;
    state.runScore = 0;
    ['shop', 'gameover', 'paused', 'confirm'].forEach(id => $(id).classList.add('hidden'));
    state.paused = false;
    startRound(1);
}

function render() {
    ctx.save();
    if (state.shake > 0 && !calm.matches) {
        const amt = state.shake * 15;
        ctx.translate((Math.random()-0.5)*amt, (Math.random()-0.5)*amt);
    }

    ctx.drawImage(stall, 0, 0, BW, BH);
    drawTrays(ctx, state.owned.heavy ? 1 : 0, state.trayGlow);
    for (const p of state.pegs) drawPeg(ctx, p, p.hit && state.mode === 'drop');

    // where the next orb falls, down to the first peg it meets
    if (state.mode === 'aim') {
        let hitY = BH - 74;
        for (const p of state.pegs) {
            if (Math.abs(p.x - state.launchX) < ORB_R + PEG_R) {
                if (p.y - PEG_R - ORB_R < hitY) hitY = p.y - PEG_R - ORB_R;
            }
        }
        ctx.fillStyle = '#ffe3b8';
        for (let y = 46; y < hitY; y += 11) {
            ctx.beginPath();
            ctx.arc(state.launchX, y, 1.8, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.strokeStyle = '#ffe3b8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(state.launchX, hitY, ORB_R, 0, Math.PI * 2);
        ctx.stroke();
        drawClaw(ctx, state.launchX, 26);
        drawOrb(ctx, state.launchX, 26);
    }

    // orbs
    for (const o of state.orbs) {
        ctx.fillStyle = '#ffb074';
        for (let i = 0; i < o.trail.length; i++) {
            ctx.globalAlpha = (i / o.trail.length) * 0.4;
            ctx.beginPath();
            ctx.arc(o.trail[i].x, o.trail[i].y, ORB_R * (0.3 + 0.6 * i / o.trail.length), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        drawOrb(ctx, o.x, o.y);
    }

    // sparks
    for (const p of state.particles) {
        ctx.globalAlpha = 1 - p.t / 0.6;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    // floating scores
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#180f38';
    for (const f of state.floats) {
        ctx.globalAlpha = Math.min(1, 2 - 2 * f.t);
        const x = Math.max(54, Math.min(BW - 54, f.x)), y = f.y - f.t * 30;
        ctx.strokeText(f.txt, x, y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.txt, x, y);
    }
    ctx.globalAlpha = 1;

    // what this drop is worth so far
    if (state.mode === 'drop' && state.orbs.length) {
        const pts = state.orbs.reduce((s, o) => s + o.pts, 0);
        const text = pts + (state.dropMult > 1 ? ' × ' + state.dropMult : '');
        ctx.font = '800 17px system-ui, sans-serif';
        const w = ctx.measureText(text).width + 24;
        ctx.fillStyle = 'rgba(24, 15, 56, 0.88)';
        ctx.beginPath();
        ctx.roundRect(BW / 2 - w / 2, 38, w, 28, 12);
        ctx.fill();
        ctx.fillStyle = state.dropMult > 1 ? '#ffd166' : '#f1edff';
        ctx.fillText(text, BW / 2, 58);
    }
    ctx.restore();
}

let lastT = 0, acc = 0;
function loop(t) {
    requestAnimationFrame(loop);
    if (!lastT) lastT = t;
    let dt = (t - lastT) / 1000;
    lastT = t;
    if (dt > 0.05) dt = 0.05;

    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    if (state.slowMo > 0) {
        dt *= 0.3; // 30% speed
        state.slowMo = Math.max(0, state.slowMo - dt);
    }

    if (state.mode === 'drop' && !state.paused) {
        acc += dt;
        while (acc >= STEP) {
            stepPhysics(STEP);
            acc -= STEP;
        }

        if (state.orbs.length === 0) {
            state.drops--;
            if (state.roundScore >= state.quota) {
                const bonus = 3 + state.drops;
                state.coins += bonus;
                state.runScore += state.roundScore;
                state.mode = 'shop';
                globalThis.KamekoSeason?.report('pachinkoBazaar', { round: 1, cleared: state.round });
                showBanner('Round cleared!');
                setTimeout(() => { if (state.mode === 'shop') openShop(bonus); }, 900);
            } else if (state.drops <= 0) {
                state.runScore += state.roundScore;
                state.mode = 'over';
                setTimeout(() => { if (state.mode === 'over') gameOver(); }, 700);
            } else {
                state.mode = 'aim';
                if (state.drops === 1) showBanner('Last orb', fmt(state.quota - state.roundScore) + ' to go');
            }
            updateHud();
        }
    }
    if (!state.paused) stepEffects(dt);
    if (state.mode === 'drop') hudCoins.lastChild.data = String(state.coins);
    if (state.mode === 'aim' && steer) aimAt(state.launchX + steer * 260 * dt);
    render();
}

function pointerX(e) {
    const rect = canvas.getBoundingClientRect();
    return (e.clientX - rect.left) / rect.width * BW;
}
function aimAt(x) {
    state.launchX = Math.max(WALL + ORB_R + 4, Math.min(BW - WALL - ORB_R - 4, x));
}
// The whole street aims, so a thumb doesn't have to stay on the board.
stage.addEventListener('pointerdown', e => {
    if (state.mode !== 'aim') return;
    state.aiming = true;
    stage.setPointerCapture(e.pointerId);
    aimAt(pointerX(e));
});
stage.addEventListener('pointermove', e => {
    // a mouse shows the aim before the button is down
    if (state.mode === 'aim' && (state.aiming || e.pointerType === 'mouse')) aimAt(pointerX(e));
});
stage.addEventListener('pointerup', () => {
    if (state.aiming && state.mode === 'aim') dropOrb();
    state.aiming = false;
});
stage.addEventListener('pointercancel', () => { state.aiming = false; });

// Keyboard: arrows aim, space or enter drops.
let steer = 0;
const isOpen = () => document.querySelector('.overlay:not(.hidden)');
document.addEventListener('keydown', e => {
    if (isOpen() || (e.target !== document.body && e.target !== canvas)) return;
    if (e.key === 'ArrowLeft') steer = -1;
    else if (e.key === 'ArrowRight') steer = 1;
    else if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) dropOrb();
    else return;
    e.preventDefault();
});
document.addEventListener('keyup', e => { if (e.key.startsWith('Arrow')) steer = 0; });
window.addEventListener('blur', () => { steer = 0; });

$('btn-start').addEventListener('click', () => {
    $('howto').classList.add('hidden');
    if (state.mode === 'howto') startRound(1);
    else state.paused = false;
});
$('btn-continue').addEventListener('click', () => {
    $('shop').classList.add('hidden');
    startRound(state.round + 1);
});
$('btn-again').addEventListener('click', restart);
$('btn-restart').addEventListener('click', () => {
    if (state.mode === 'howto') return;
    if (state.round === 1 && state.roundScore === 0 && state.mode === 'aim') return restart();
    state.paused = true;
    $('confirm').classList.remove('hidden');
});
$('btn-restart-yes').addEventListener('click', restart);
$('btn-keep').addEventListener('click', () => {
    $('confirm').classList.add('hidden');
    state.paused = false;
});
function openHelp() {
    if (state.mode !== 'howto') {
        state.paused = true;
        $('btn-start').textContent = 'Back to the game';
    }
    $('howto').classList.remove('hidden');
}
$('btn-help').addEventListener('click', openHelp);
$('btn-resume').addEventListener('click', () => {
    state.paused = false;
    $('paused').classList.add('hidden');
});

document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.mode === 'drop') {
        state.paused = true;
        $('paused').classList.remove('hidden');
    }
});

let menuPaused = false;
window.addEventListener('settingsOpened', () => {
    menuPaused = !state.paused;
    state.paused = true;
});
window.addEventListener('settingsClosed', () => {
    if (menuPaused) state.paused = false;
    menuPaused = false;
});

window.KamekoSettings?.registerGame({
    playing: () => state.mode !== 'howto' && state.mode !== 'over',
    // The help is the start card too, and Back leaves from there.
    back: { steps: [() => state.mode !== 'howto' && !$('howto').classList.contains('hidden') && (() => $('btn-start').click()), '#btn-keep', '#btn-resume'] },
    restart,
    restartHint: 'From round 1, with an empty bag',
    help: openHelp
});
window.KamekoSettings?.registerSection('pb-sound', {
    render: container => container.appendChild(window.KamekoSettings.ui.toggle({
        id: 'pb-sound-toggle',
        label: 'Sound effects',
        checked: !isMuted(),
        onChange: on => localStorage.setItem(MUTED, String(!on))
    }))
});

function init() {
    if (document.body.clientWidth === 0) {
        requestAnimationFrame(init);
        return;
    }
    for (const [type, text] of [['blue', '10 points'], ['gold', '40 points'], ['mult', '+1 to the multiplier'], ['coin', 'a coin to spend']]) {
        const item = $('legend').appendChild(document.createElement('span'));
        item.append(pegPicture(type), text);
    }
    buildPegs();
    assignSpecials();
    fitCanvas();
    updateHud();
    requestAnimationFrame(loop);
    
    try {
        localStorage.setItem('lastPlayed_pachinkoBazaar', Date.now().toString());
    } catch(e) {}
}

init();
