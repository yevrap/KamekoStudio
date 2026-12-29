// SFX — Materials Run's sounds, made in code by shared/synth.js, which stays
// silent headless and when muted.

import { createSynth } from '../../shared/synth.js';

const synth = createSynth('materialsRun_muted');
export const { isMuted, setMuted } = synth;

export function targetHit() {
    synth.play(({ tone, burst }) => {
        burst({ freq: 2400, vol: 0.2, dur: 0.05 });
        tone({ freq: 659.3, vol: 0.14, dur: 0.1 });
        tone({ freq: 987.8, vol: 0.14, at: 0.06, dur: 0.22 });
    });
}

export function crash() {
    synth.play(({ tone, burst }) => {
        burst({ freq: 500, q: 0.6, vol: 0.5, dur: 0.3 });
        tone({ freq: 160, sweepTo: 45, type: 'triangle', vol: 0.35, dur: 0.45 });
    });
}

// The danger zone has just appeared.
export function dangerAppears() {
    synth.play(({ tone }) => {
        for (const at of [0, 0.16]) tone({ freq: 440, type: 'square', vol: 0.05, at, dur: 0.12 });
    });
}

// The player is standing in it, with half a second to get out.
export function dangerInside() {
    synth.play(({ tone }) => {
        for (const at of [0, 0.1, 0.2, 0.3]) tone({ freq: 880, type: 'square', vol: 0.07, at, dur: 0.07 });
    });
}

// The board's targets are all hit.
export function wayOut() {
    synth.play(({ tone }) => [523.3, 784].forEach((freq, i) => tone({ freq, vol: 0.12, at: 0.12 + i * 0.1, dur: 0.25 })));
}

// Through it, to the next board.
export function boardDone() {
    synth.play(({ tone }) => [523.3, 659.3, 784].forEach((freq, i) => tone({ freq, vol: 0.13, at: i * 0.09, dur: i === 2 ? 0.4 : 0.16 })));
}

export function survived() {
    synth.play(({ tone }) => [523.3, 659.3, 784, 1046.5].forEach((freq, i) =>
        tone({ freq, vol: 0.14, at: i * 0.13, dur: i === 3 ? 0.7 : 0.22 })));
}

const CROSSINGS = {
    grass: ({ burst }) => burst({ freq: 3200, q: 0.7, vol: 0.09, dur: 0.07 }),
    water: ({ tone }) => tone({ freq: 380, sweepTo: 760, vol: 0.07, dur: 0.12 }),
    ice: ({ tone }) => tone({ freq: 1760, vol: 0.05, dur: 0.18 }),
    sand: ({ burst }) => burst({ freq: 900, q: 0.5, vol: 0.12, dur: 0.14 }),
};

export function crossInto(material) {
    if (CROSSINGS[material]) synth.play(CROSSINGS[material]);
}
