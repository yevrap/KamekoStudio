// SFX: made in code by shared/synth.js, which stays silent headless and when muted.
// Stand-ins until Yev's own (docs/planning/readiness.md).

import { createSynth } from '../../shared/synth.js';

const synth = createSynth('hiddenObject_muted');
export const { isMuted, setMuted } = synth;

export const start = () => synth.play(({ tone }) => { tone({ freq: 392, vol: 0.12, dur: 0.16 }); tone({ freq: 587, vol: 0.12, at: 0.09, dur: 0.22 }); });
export const found = () => synth.play(({ tone }) => { [659, 880, 1109, 1319].forEach((freq, i) => tone({ freq, vol: 0.13, at: i * 0.07, dur: 0.35 })); });
export const wrong = () => synth.play(({ tone }) => tone({ freq: 210, sweepTo: 150, type: 'triangle', vol: 0.16, dur: 0.16 }));
export const tick = () => synth.play(({ burst }) => burst({ freq: 2600, q: 4, vol: 0.3, dur: 0.04 }));
export const timeUp = () => synth.play(({ tone }) => { [440, 370, 294].forEach((freq, i) => tone({ freq, type: 'triangle', vol: 0.15, at: i * 0.16, dur: 0.35 })); });
export const giggle = () => synth.play(({ tone }) => { [784, 988, 880, 1175].forEach((freq, i) => tone({ freq, vol: 0.1, at: i * 0.075, dur: 0.09 })); });
