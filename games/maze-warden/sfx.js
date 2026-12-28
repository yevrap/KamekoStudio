// SFX — Maze Warden's sounds, made in code by shared/synth.js, which stays
// silent headless and when muted.

import { createSynth } from '../../shared/synth.js';

const synth = createSynth('mazeWarden_muted');
export const { isMuted, setMuted } = synth;

// A full board fires dozens of times a second, so each kind of sound waits
// this long before it plays again.
const GAP_MS = 60;
const lastPlayed = {};

function blip(name, ...notes) {
  return () => {
    const now = Date.now();
    if (now - (lastPlayed[name] || 0) < GAP_MS) return;
    lastPlayed[name] = now;
    synth.play(({ tone }) => {
      for (const [freq, dur, type, vol, sweepTo] of notes) tone({ freq, dur, type, vol, sweepTo });
    });
  };
}

export const audio = {
  build: blip('build', [520, 0.09, 'square', 0.12, 720]),
  upgrade: blip('upgrade', [440, 0.14, 'triangle', 0.14, 880]),
  sell: blip('sell', [340, 0.1, 'sine', 0.1, 200]),
  shootSpire: blip('shootSpire', [900, 0.05, 'square', 0.05, 700]),
  shootVolt: blip('shootVolt', [1700, 0.035, 'sawtooth', 0.03, 2600]),
  shootPrism: blip('shootPrism', [260, 0.12, 'sawtooth', 0.06, 160]),
  hit: blip('hit', [180, 0.05, 'square', 0.04, 90]),
  death: blip('death', [300, 0.12, 'sine', 0.09, 60]),
  leak: blip('leak', [150, 0.2, 'sawtooth', 0.12, 60]),
  towerBreak: blip('towerBreak', [140, 0.28, 'sawtooth', 0.17, 35]),
  explosion: blip('explosion', [70, 0.5, 'sine', 0.24, 28], [280, 0.24, 'sawtooth', 0.18, 35]),
  waveStart: blip('waveStart', [500, 0.18, 'triangle', 0.13, 900]),
  waveClear: blip('waveClear', [660, 0.22, 'triangle', 0.14, 1100]),
  reject: blip('reject', [180, 0.12, 'square', 0.08, 120]),
  hum: [392, 494, 587, 784, 659].map((freq, i) => blip('hum' + i, [freq, 0.35, 'sine', 0.13], [freq / 2, 0.45, 'triangle', 0.06])),
  gameover: blip('gameover', [220, 0.5, 'sawtooth', 0.14, 40])
};
