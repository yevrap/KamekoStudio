// SFX — Keypad Quest's sounds, made in code by shared/synth.js, which stays
// silent headless and when muted.

import { createSynth } from '../../shared/synth.js';

const synth = createSynth('keypadQuest_muted');
export const { isMuted, setMuted } = synth;

const run = notes => ({ tone }) =>
  notes.forEach((freq, i) => tone({ freq, vol: 0.13, at: i * 0.1, dur: i === notes.length - 1 ? 0.5 : 0.18 }));

// A full board fires and kills many times a second, so each of these sounds
// at most once per gap.
function spaced(gapMs, sound) {
  let last = -Infinity;
  return () => {
    const now = performance.now();
    if (now - last < gapMs) return;
    last = now;
    synth.play(sound);
  };
}

// Climbs with the streak, up to the last tower's tier.
export function correct(streak) {
  const lift = Math.pow(2, Math.min(streak, 8) / 12);
  synth.play(({ tone }) => {
    tone({ freq: 523.3 * lift, vol: 0.14, dur: 0.14 });
    tone({ freq: 784 * lift, vol: 0.14, at: 0.08, dur: 0.26 });
  });
}

export function wrong() {
  synth.play(({ tone }) => tone({ freq: 196, sweepTo: 130, type: 'triangle', vol: 0.2, dur: 0.2 }));
}

export const towerFire = spaced(110, ({ tone }) => tone({ freq: 880, sweepTo: 420, vol: 0.025, dur: 0.06 }));

export const enemyDown = spaced(70, ({ tone, burst }) => {
  burst({ freq: 1300, vol: 0.14, dur: 0.08 });
  tone({ freq: 300, sweepTo: 90, vol: 0.08, dur: 0.12 });
});

export function waveClear(newBest) {
  synth.play(run(newBest ? [523.3, 659.3, 784, 1046.5] : [523.3, 784]));
}
