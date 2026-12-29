// The town's few sounds, for what you touch there. Made in code by shared/synth.js, and off
// when you switch them off. Music is not here: that only plays in the player.
import { createSynth } from '../synth.js';

const synth = createSynth('arcadeTown_muted');
export const { isMuted, setMuted } = synth;

const chime = (notes, gap, vol, dur = 0.5) => synth.play(({ tone }) => notes.forEach((freq, i) => {
    tone({ freq, at: i * gap, vol, dur });
    tone({ freq: freq * 2, at: i * gap, vol: vol * 0.3, dur: dur * 0.6 });
}));

export const toss = () => chime([1568, 2093], 0.06, 0.05, 0.25);
export const wish = () => chime([659, 784, 988, 1319], 0.11, 0.07, 0.8);
export const twinkle = () => chime([1047, 1319, 1568, 2093, 2637], 0.07, 0.035, 0.45);
export const stone = freq => chime([freq], 0, 0.11, 0.9);
export const hello = () => chime([523, 659], 0.16, 0.09, 0.35);
export const golden = () => chime([784, 988, 1175, 1568], 0.08, 0.08, 0.6);
export const jump = () => synth.play(({ tone }) => tone({ freq: 260, sweepTo: 520, vol: 0.05, dur: 0.14 }));
export const bounce = () => synth.play(({ tone }) => tone({ freq: 180, sweepTo: 720, type: 'triangle', vol: 0.13, dur: 0.28 }));
export const plop = () => synth.play(({ tone, burst }) => {
    tone({ freq: 320, sweepTo: 780, vol: 0.12, dur: 0.12 });
    burst({ freq: 1300, q: 0.7, vol: 0.18, dur: 0.28 });
});
export const rustle = () => synth.play(({ burst }) => [0, 0.09, 0.2].forEach((at, i) => burst({ freq: 3200 + i * 600, q: 0.6, vol: 0.1, at, dur: 0.16 })));
export const chirp = () => synth.play(({ tone }) => [0.15, 0.3, 0.38].forEach(at => tone({ freq: 2300, sweepTo: 3300, vol: 0.05, at, dur: 0.09 })));
export const boing = () => synth.play(({ tone }) => [0, 0.5].forEach((at, i) => tone({ freq: 220, sweepTo: 560, type: 'triangle', vol: 0.14 - i * 0.06, at, dur: 0.22 })));
export const pop = () => synth.play(({ tone, burst }) => {
    tone({ freq: 170, sweepTo: 55, vol: 0.2, dur: 0.3 });
    for (let i = 0; i < 6; i++) burst({ freq: 4200, q: 1, vol: 0.05, at: 0.12 + i * 0.07, dur: 0.05 });
});
// ─── The cellar ────────────────────────────────────────────────────────────

export const swish = () => synth.play(({ burst }) => burst({ freq: 900, q: 0.8, vol: 0.12, dur: 0.13 }));
export const whack = () => synth.play(({ tone, burst }) => {
    tone({ freq: 210, sweepTo: 90, type: 'triangle', vol: 0.22, dur: 0.13 });
    burst({ freq: 700, q: 0.8, vol: 0.2, dur: 0.08 });
});
export const slam = () => synth.play(({ tone, burst }) => {
    tone({ freq: 130, sweepTo: 42, type: 'triangle', vol: 0.3, dur: 0.3 });
    burst({ freq: 260, q: 0.6, vol: 0.28, dur: 0.18 });
});
export const splat = () => synth.play(({ tone, burst }) => {
    tone({ freq: 420, sweepTo: 80, vol: 0.18, dur: 0.24 });
    burst({ freq: 500, q: 0.6, vol: 0.24, dur: 0.2 });
});
export const ouch = () => synth.play(({ tone }) => tone({ freq: 300, sweepTo: 110, type: 'square', vol: 0.07, dur: 0.26 }));
export const blow = () => synth.play(({ tone }) => tone({ freq: 240, sweepTo: 620, vol: 0.09, dur: 0.24 }));
export const gate = () => synth.play(({ tone, burst }) => {
    burst({ freq: 380, q: 0.7, vol: 0.2, dur: 0.3 });
    tone({ freq: 95, sweepTo: 52, type: 'triangle', vol: 0.2, at: 0.12, dur: 0.3 });
});
export const heal = () => chime([523, 659, 784], 0.07, 0.07, 0.4);
