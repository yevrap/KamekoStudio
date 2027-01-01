// synth.js — sound effects made in code, so the repo needs no audio files.
//
//   const synth = createSynth('durak_muted');
//   export const snap = () => synth.play(({ tone, burst }) => { burst({ freq: 2200 }); });
//
// Each game has its own mute key; sound is on until the player turns it off, or with
// { quiet: true } off until they turn it on.
// Everything no-ops without a window (unit tests) or without Web Audio.

const LATE_MS = 300;   // a sound held up longer than this by the browser is dropped

export function createSynth(muteKey, { quiet = false } = {}) {
    const hasLS = typeof localStorage !== 'undefined';
    const kept = hasLS ? localStorage.getItem(muteKey) : null;
    let muted = kept === null ? quiet : kept === 'true';
    let ctx = null;

    function context() {
        if (ctx || typeof window === 'undefined') return ctx;
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) ctx = new AC();
        return ctx;
    }

    // Phones let a page make sound only after a finger has lifted, and some games
    // start on the press, so the first lift opens the sound.
    if (typeof document !== 'undefined') {
        const unlock = () => {
            if (!muted && context() && ctx.state !== 'running') ctx.resume().catch(() => {});
        };
        for (const type of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(type, unlock, true);
    }

    // One decaying oscillator note.
    function tone({ freq, sweepTo = null, type = 'sine', vol = 0.2, at = 0, dur = 0.3 }) {
        const t0 = ctx.currentTime + at;
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.setValueAtTime(freq, t0);
        if (sweepTo) o.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        o.connect(g).connect(ctx.destination);
        o.start(t0);
        o.stop(t0 + dur + 0.05);
    }

    // One decaying noise burst through a bandpass.
    function burst({ freq = 1800, q = 1.2, vol = 0.4, at = 0, dur = 0.06 }) {
        const t0 = ctx.currentTime + at;
        const len = Math.floor(dur * ctx.sampleRate);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = freq;
        bp.Q.value = q;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, t0);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        src.connect(bp).connect(g).connect(ctx.destination);
        src.start(t0);
    }

    return {
        isMuted: () => muted,
        setMuted(m) {
            muted = m;
            if (hasLS) localStorage.setItem(muteKey, String(m));
        },
        play(sound) {
            if (muted || !context()) return;
            const parts = { tone, burst };
            if (ctx.state === 'running') { sound(parts); return; }
            // A sleeping context's clock stands still, so sounds queued on it would
            // all go off together when it wakes.
            const asked = Date.now();
            ctx.resume().then(() => { if (Date.now() - asked < LATE_MS && !muted) sound(parts); }).catch(() => {});
        }
    };
}
