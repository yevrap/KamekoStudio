// SFX — Durak's sounds, made in code by shared/synth.js, which stays silent
// headless and when muted. The game log drives them (log.js), so every move
// sounds the same whoever makes it.

import { createSynth } from '../../shared/synth.js';

const synth = createSynth('durak_muted');
export const { isMuted, setMuted } = synth;

const card = ({ tone, burst }) => {
  burst({ freq: 2200, vol: 0.35, dur: 0.045 });
  tone({ freq: 130, sweepTo: 70, vol: 0.12, dur: 0.08 });
};

const EVENTS = {
  // The deal: a short riffle.
  lead: ({ burst }) => {
    for (let i = 0; i < 6; i++) burst({ freq: 2600 - i * 120, vol: 0.16, at: i * 0.055, dur: 0.035 });
  },
  attack: card,
  // A beaten card lands harder than an attack.
  defend: ({ tone, burst }) => {
    burst({ freq: 1500, vol: 0.4, dur: 0.05 });
    tone({ freq: 170, sweepTo: 60, type: 'triangle', vol: 0.22, dur: 0.11 });
  },
  // Pushed along to the next player: a slide, then the card.
  transfer: ({ tone, burst }) => {
    burst({ freq: 1200, q: 0.8, vol: 0.18, dur: 0.14 });
    burst({ freq: 2200, vol: 0.3, at: 0.13, dur: 0.045 });
    tone({ freq: 130, sweepTo: 70, vol: 0.12, at: 0.13, dur: 0.08 });
  },
  // Scooping the table up.
  take: ({ tone, burst }) => {
    for (let i = 0; i < 4; i++) burst({ freq: 900 + i * 150, q: 0.9, vol: 0.2, at: i * 0.06, dur: 0.06 });
    tone({ freq: 220, sweepTo: 130, vol: 0.12, at: 0.05, dur: 0.28 });
  },
  // Beaten cards swept off the table.
  bout_defended: ({ burst }) => {
    burst({ freq: 700, q: 0.6, vol: 0.22, dur: 0.22 });
  }
};

export function playEvent(type) {
  if (EVENTS[type]) synth.play(EVENTS[type]);
}

// Someone's cards, fanned and closed again.
export function riffle() { synth.play(EVENTS.lead); }

export function yourTurn() {
  synth.play(({ tone }) => tone({ freq: 660, vol: 0.07, dur: 0.22 }));
}

const run = (notes, type) => ({ tone }) =>
  notes.forEach((freq, i) => tone({ freq, type, vol: 0.14, at: i * 0.14, dur: i === notes.length - 1 ? 0.7 : 0.25 }));

// `lost`: the one at this screen is the durak.
export function matchOver(lost) {
  synth.play(lost ? run([392, 349.2, 311.1, 261.6], 'triangle') : run([523.3, 659.3, 784, 1046.5]));
}
