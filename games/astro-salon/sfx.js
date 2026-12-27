// SFX: the salon's sounds, made in code by shared/synth.js, which stays silent
// headless and when muted.

import { createSynth } from '../../shared/synth.js';

const synth = createSynth('astroSalon_muted');
export const { isMuted, setMuted } = synth;

// a small bell: the note and a quieter one above it
const bell = (tone, freq, at = 0, vol = 0.14, dur = 0.7) => {
    tone({ freq, vol, at, dur });
    tone({ freq: freq * 2.76, vol: vol * 0.3, at, dur: dur * 0.4 });
};

export const arrive = () => synth.play(({ tone }) => { bell(tone, 988); bell(tone, 784, 0.16); });
export const look = () => synth.play(({ tone }) => tone({ freq: 620, sweepTo: 700, vol: 0.07, dur: 0.07 }));
export const right = first => synth.play(({ tone }) => {
    (first ? [659, 831, 988, 1319] : [659, 831]).forEach((f, i) => bell(tone, f, i * 0.075, 0.11, 0.55));
});
export const again = () => synth.play(({ tone }) => { tone({ freq: 440, vol: 0.1, dur: 0.14 }); tone({ freq: 392, vol: 0.1, at: 0.12, dur: 0.2 }); });
export const wrong = () => synth.play(({ tone }) => { tone({ freq: 220, sweepTo: 150, type: 'triangle', vol: 0.18, dur: 0.35 }); });
export const close = () => synth.play(({ tone }) => { [523, 659, 784, 1047].forEach((f, i) => bell(tone, f, i * 0.13, 0.12, 0.9)); });
