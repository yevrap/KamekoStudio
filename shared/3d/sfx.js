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
export const knock = () => synth.play(({ tone }) => {
    for (const at of [0, 0.17]) tone({ freq: 150, sweepTo: 70, type: 'triangle', vol: 0.2, at, dur: 0.14 });
    tone({ freq: 62, sweepTo: 44, vol: 0.18, at: 0.6, dur: 1.4 });
});
