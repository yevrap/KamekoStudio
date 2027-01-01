// The sounds, made in code. Off until the player turns them on (Yev, 2027-01-01).
import { createSynth } from '../../shared/synth.js';

const synth = createSynth('lamplighter_muted', { quiet: true });
export const isMuted = synth.isMuted, setMuted = synth.setMuted;

const NOTES = [0, 2, 4, 7, 9];
const note = n => 262 * 2 ** ((NOTES[n % 5] + 12 * Math.floor(n / 5)) / 12);

// By what the table reports. Each new light is the next note up.
const SOUNDS = {
    flip: ({ burst }) => burst({ freq: 420, q: 1.5, vol: 0.5, dur: 0.05 }),
    knock: ({ burst }, d) => burst({ freq: 900, q: 2, vol: Math.min(0.4, d.hard * 0.018), dur: 0.04 }),
    kick: ({ tone, burst }) => { tone({ freq: 190, sweepTo: 90, type: 'triangle', vol: 0.28, dur: 0.14 }); burst({ freq: 1300, vol: 0.25, dur: 0.04 }); },
    strike: ({ burst }) => burst({ freq: 2600, q: 0.8, vol: 0.22, dur: 0.18 }),
    light: ({ tone }, d) => { tone({ freq: note(d.n - 1), vol: 0.22, dur: 0.9 }); tone({ freq: note(d.n - 1) * 2, vol: 0.09, dur: 1.2, at: 0.05 }); },
    spring: ({ tone }) => tone({ freq: 180, sweepTo: 720, type: 'triangle', vol: 0.25, dur: 0.3 }),
    hiss: ({ burst }) => burst({ freq: 5200, q: 0.5, vol: 0.25, dur: 0.4 }),
    well: ({ tone }) => { tone({ freq: 700, sweepTo: 160, vol: 0.2, dur: 0.16 }); tone({ freq: 160, sweepTo: 700, vol: 0.2, dur: 0.16, at: 0.14 }); },
    ring: ({ tone }) => { for (const [freq, vol] of [[523, 0.25], [1250, 0.12], [1880, 0.07]]) tone({ freq, vol, dur: 1.8 }); },
    lost: ({ tone }) => tone({ freq: 330, sweepTo: 110, vol: 0.2, dur: 0.7 }),
    won: ({ tone }) => [0, 2, 3, 5, 7, 8, 10].forEach((n, i) => tone({ freq: note(n), vol: 0.17, dur: 1.5, at: i * 0.13 }))
};
export function play(what, detail) { const make = SOUNDS[what]; if (make) synth.play(parts => make(parts, detail)); }
