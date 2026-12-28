// The page around the three calm puzzles: sizes the canvas, runs the clock, passes on taps
// and keys, saves, and fills the ☰ menu. The games know nothing about the screen:
//
//   layout(w, h)      where the board goes: { size, x, y }, in pixels per board unit
//   press, move, lift, cancel({ x, y, touch })   a finger, in board units; one at a time
//   key(name)         true when it used the key
//   update(dt), busy()   nothing is drawn while busy is false
//   save(), load(data), restart()
//   status(), hint(), next()   the words around the board; next is a button's words, or ''
//   records()         { key: value } kept in localStorage besides the save
//
// A game calls its onChange() after anything worth saving or saying.

import { paletteFor, colorOf } from './palette.js';

export function openPuzzle({ id, title, game, fx, draw, rules }) {
    const canvas = document.getElementById('board');
    const ctx = canvas.getContext('2d');
    const statusEl = document.getElementById('status');
    const hintEl = document.getElementById('hint');
    const nextEl = document.getElementById('next');
    let view = null, dirty = true, paused = false, last = 0, finger = null, played = false;

    const isDark = () => document.body.classList.contains('dark-mode');
    let palette = paletteFor(isDark());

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
        dirty = true;
    }
    function store() {
        try {
            localStorage.setItem(id + '_save', JSON.stringify(game.save()));
            for (const [key, value] of Object.entries(game.records())) localStorage.setItem(key, value);
        } catch { /* no room or private mode: play on without it */ }
    }
    game.onChange = () => { show(); store(); };

    // The arcade lists a game as played once you do something in it, not when it opens.
    function touched() {
        dirty = true;
        if (played) return;
        played = true;
        localStorage.setItem('lastPlayed_' + id, Date.now());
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
        if (paused || e.ctrlKey || e.metaKey || e.altKey || finger !== null || rulesEl.isConnected || e.target.closest?.('button, a, input')) return;
        if (!game.key(e.key.length === 1 ? e.key.toLowerCase() : e.key)) return;
        e.preventDefault();
        touched();
    });
    nextEl.addEventListener('click', () => { touched(); nextEl.blur(); game.goNext(); });

    const rulesEl = document.createElement('div');
    rulesEl.id = 'rules';
    rulesEl.innerHTML = `<div role="dialog" aria-modal="true" aria-label="How to play"><h1>${title}</h1><ul>${rules.map(r => `<li>${r}</li>`).join('')}</ul><button class="main" type="button">Play</button></div>`;
    rulesEl.addEventListener('click', e => { if (e.target === rulesEl || e.target.closest('button')) rulesEl.remove(); });
    window.addEventListener('keydown', e => { if (e.key === 'Escape') rulesEl.remove(); });

    window.addEventListener('settingsOpened', () => { paused = true; if (finger !== null) { finger = null; game.cancel(); } });
    window.addEventListener('settingsClosed', () => { paused = false; dirty = true; });
    new MutationObserver(() => { palette = paletteFor(isDark()); dirty = true; }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    new ResizeObserver(resize).observe(canvas);

    window.KamekoSettings?.registerGame({
        playing: () => true,
        restart: () => { finger = null; game.restart(); },
        restartHint: game.restartHint,
        help: () => { document.body.append(rulesEl); rulesEl.querySelector('button').focus(); }
    });

    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(id + '_save')); } catch { /* a broken save: start fresh */ }
    // A save brought over from another device can be behind the record, or the other way round.
    const records = {};
    for (const key of Object.keys(game.records())) records[key] = Math.floor(Number(localStorage.getItem(key))) || 0;
    try { game.load(saved, records); } catch { game.load(null, records); }
    show();
    resize();
    requestAnimationFrame(now => { last = now; frame(now); });
}
