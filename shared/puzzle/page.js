// The page around the three calm puzzles: sizes the canvas, runs the clock, passes on taps
// and keys, saves, and fills the ☰ menu. The games know nothing about the screen:
//
//   layout(w, h)      where the board goes: { size, x, y }, in pixels per board unit
//   press, move, lift, cancel({ x, y, touch })   a finger, in board units; one at a time
//   key(name)         true when it used the key
//   update(dt), busy()   nothing is drawn while busy is false
//   save(), load(data), restart()
//   status(), hint(), next()   the words around the board; next is a button's words, or ''
//   picture(ctx, palette, week, n, done)   a weekly level, drawn small (weeks.js)
//   records()         { key: value } kept in localStorage besides the save
//
// A game calls its onChange() after anything worth saving or saying.

import { paletteFor, colorOf } from './palette.js';
import { keep } from './saving.js';
import { drawWeek, weekWidth, listWeeks, inAll } from './weeks.js';
import { inHeadset, vrSupported } from '../vr/actions.js';

export function openPuzzle({ id, title, game, fx, draw, rules }) {
    const canvas = document.getElementById('board');
    const ctx = canvas.getContext('2d');
    const statusEl = document.getElementById('status');
    const hintEl = document.getElementById('hint');
    const nextEl = document.getElementById('next');
    let stripKey = '', view = null, dirty = true, paused = false, last = 0, finger = null;

    const isDark = () => document.body.classList.contains('dark-mode');
    let palette = paletteFor(isDark());

    // This week's levels, under the count. A tap opens every week you played.
    const weekEl = document.createElement('button');
    weekEl.id = 'week';
    weekEl.type = 'button';
    weekEl.setAttribute('aria-label', 'Your weeks');
    document.querySelector('header').append(weekEl);
    statusEl.before(weekEl);
    const strip = document.createElement('canvas');
    weekEl.append(statusEl, strip);
    function drawStrip(on, week, box) {
        const dpr = Math.min(window.devicePixelRatio || 1, 3), w = weekWidth(game, week, box);
        on.width = Math.round(w * dpr);
        on.height = Math.round(box * dpr);
        on.style.width = w + 'px';
        on.style.height = box + 'px';
        const c = on.getContext('2d');
        c.scale(dpr, dpr);
        drawWeek(c, game, palette, week, box);
    }

    // A headset's own browser can play it in VR, in the town: see shared/3d/puzzle-room.js.
    if (inHeadset()) vrSupported().then(yes => {
        if (!yes) return;
        const way = document.createElement('a');
        way.id = 'vr';
        way.href = `../../3d.html?table=${location.pathname.match(/games\/([^/]+)/)[1]}`;
        way.target = '_top';
        way.textContent = 'Play in VR';
        document.querySelector('header').append(way);
    });

    function resize() {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (w <= 0 || h <= 0) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 3);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        // Whole pixels keep the straight edges sharp.
        const whole = n => Math.round(n * dpr) / dpr;
        const { size, x, y } = game.layout(w, h);
        view = { w, h, dpr, size, x: whole(x), y: whole(y) };
        dirty = true;
    }

    function show() {
        statusEl.textContent = game.status();
        nextEl.textContent = game.next();
        nextEl.hidden = !game.next();
        hintEl.textContent = game.next() ? '' : game.hint();
        const key = [game.week, game.doneIn(game.week), isDark(), window.innerWidth < 360].join();
        if (key !== stripKey) { stripKey = key; drawStrip(strip, game.week, window.innerWidth < 360 ? 28 : 32); }
        dirty = true;
    }
    const saves = keep(id, game);
    game.onChange = () => { show(); saves.store(); };
    function touched() {
        dirty = true;
        saves.touched();
    }

    function frame(now) {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        if (!paused) { game.update(dt); fx.update(dt); }
        // Nothing moving means nothing to draw: this sits open for a whole audiobook.
        const busy = !paused && (game.busy() || fx.list.length > 0);
        if (view && (busy || dirty)) { dirty = false; paint(); }
        requestAnimationFrame(frame);
    }
    function paint() {
        const { size, x, y, dpr } = view;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, view.w, view.h);
        // From here on, one step is one unit of the board.
        ctx.transform(size, 0, 0, size, x, y);
        draw(ctx, game, palette, size);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const b of fx.list) {
            ctx.globalAlpha = Math.min(1, b.left / b.life * 1.6);
            if (b.text) word(b);
            else { ctx.fillStyle = colorOf(palette, b.tone); ctx.beginPath(); ctx.arc(b.x, b.y, b.size, 0, 7); ctx.fill(); }
        }
        ctx.globalAlpha = 1;
    }
    function word(b) {
        // Type is set in pixels: a browser may round a font smaller than that.
        const { size } = view;
        ctx.save();
        ctx.scale(1 / size, 1 / size);
        ctx.font = `800 ${b.size * size}px system-ui, sans-serif`;
        const half = ctx.measureText(b.text).width / 2 + 8;
        const at = Math.max(half - view.x, Math.min(view.w - half - view.x, b.x * size));
        ctx.lineWidth = b.size * size * 0.24;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = palette.halo;
        ctx.strokeText(b.text, at, b.y * size);
        ctx.fillStyle = palette.text;
        ctx.fillText(b.text, at, b.y * size);
        ctx.restore();
    }

    const at = e => {
        const box = canvas.getBoundingClientRect();
        return { x: (e.clientX - box.left - view.x) / view.size, y: (e.clientY - box.top - view.y) / view.size, touch: e.pointerType !== 'mouse' };
    };
    canvas.addEventListener('pointerdown', e => {
        if (finger !== null || e.button || paused || !view) return;
        finger = e.pointerId;
        try { canvas.setPointerCapture(finger); } catch { /* already lifted */ }
        touched();
        game.press(at(e));
    });
    canvas.addEventListener('pointermove', e => {
        if (!view || paused || (finger !== null && e.pointerId !== finger)) return;
        if (finger === null && e.pointerType === 'touch') return;
        dirty = true;
        game.move(at(e), finger !== null);
    });
    canvas.addEventListener('pointerup', e => {
        if (e.pointerId !== finger) return;
        finger = null;
        dirty = true;
        game.lift(at(e));
    });
    canvas.addEventListener('pointercancel', e => {
        if (e.pointerId !== finger) return;
        finger = null;
        dirty = true;
        game.cancel();
    });
    window.addEventListener('keydown', e => {
        if (paused || e.ctrlKey || e.metaKey || e.altKey || finger !== null || rulesEl.isConnected || weeksEl.isConnected || e.target.closest?.('button, a, input')) return;
        if (!game.key(e.key.length === 1 ? e.key.toLowerCase() : e.key)) return;
        e.preventDefault();
        touched();
    });
    nextEl.addEventListener('click', () => { touched(); nextEl.blur(); game.goNext(); });

    const rulesEl = document.createElement('div');
    rulesEl.className = 'over';
    rulesEl.innerHTML = `<div role="dialog" aria-modal="true" aria-label="How to play"><h1>${title}</h1><ul>${rules.map(r => `<li>${r}</li>`).join('')}</ul><button class="main" type="button">Play</button></div>`;
    rulesEl.addEventListener('click', e => { if (e.target === rulesEl || e.target.closest('button')) rulesEl.remove(); });
    window.addEventListener('keydown', e => { if (e.key === 'Escape') { rulesEl.remove(); weeksEl.remove(); } });

    const weeksEl = document.createElement('div');
    weeksEl.className = 'over';
    weeksEl.addEventListener('click', e => { if (e.target === weeksEl || e.target.closest('button')) { weeksEl.remove(); weekEl.focus({ preventScroll: true }); } });
    function openWeeks() {
        const total = inAll(game);
        weeksEl.innerHTML = `<div role="dialog" aria-modal="true" aria-label="Your weeks"><h1>Your weeks</h1>
            <p>${total ? total + '. They stay here.' : 'Finish a level and it stays here.'} Seven new ones every Monday.</p>
            <ol>${listWeeks(game).map(w => `<li><span>${w.name}</span><small>${w.week === game.week ? 'This week · ' : ''}${Math.min(w.done, 7)} of 7</small><canvas data-week="${w.week}"></canvas></li>`).join('')}</ol>
            <button class="main" type="button">Play</button><a href="../../season.html" target="_top">This season’s levels in every game</a></div>`;
        weeksEl.querySelectorAll('canvas').forEach(c => drawStrip(c, Number(c.dataset.week), 38));
        document.body.append(weeksEl);
        weeksEl.querySelector('button').focus({ preventScroll: true });
    }
    weekEl.addEventListener('click', openWeeks);

    window.addEventListener('settingsOpened', () => { paused = true; if (finger !== null) { finger = null; game.cancel(); } });
    window.addEventListener('settingsClosed', () => { paused = false; dirty = true; });
    new MutationObserver(() => { palette = paletteFor(isDark()); weeksEl.remove(); show(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    new ResizeObserver(resize).observe(canvas);

    window.KamekoSettings?.registerGame({
        playing: () => true,
        // Always there: the board is saved as you go, so leaving costs nothing.
        back: { when: () => true, steps: ['.over button'] },
        restart: () => { finger = null; game.restart(); },
        restartHint: game.restartHint,
        help: () => { document.body.append(rulesEl); rulesEl.querySelector('button').focus(); }
    });

    saves.load();
    show();
    resize();
    requestAnimationFrame(now => { last = now; frame(now); });
}
