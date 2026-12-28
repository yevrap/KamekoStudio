// ═══════════════════════════════════════════════════════════════════════════
// SFX — card snap, marriage chime, bid gavel. Made in code by shared/synth.js,
//       which stays silent headless and when muted.
// ═══════════════════════════════════════════════════════════════════════════

import { createSynth } from '../../shared/synth.js';

const synth = createSynth('tysiacha_muted');
export const { isMuted, setMuted } = synth;

// Card hitting the felt: bright noise tick + a soft low thump.
export function snap() {
    synth.play(({ tone, burst }) => {
        burst({ freq: 2200, vol: 0.35, dur: 0.045 });
        tone({ freq: 130, sweepTo: 70, vol: 0.12, dur: 0.08 });
    });
}

// Somebody running a thumb over their cards.
export function riffle() {
    synth.play(({ burst }) => { for (let i = 0; i < 6; i++) burst({ freq: 2600 - i * 120, vol: 0.16, at: i * 0.055, dur: 0.035 }); });
}

// Marriage declared: two rising bell notes with a quiet overtone each.
export function chime() {
    synth.play(({ tone }) => {
        tone({ freq: 880, vol: 0.16, dur: 0.5 });
        tone({ freq: 1760, vol: 0.05, dur: 0.4 });
        tone({ freq: 1174.7, vol: 0.16, at: 0.13, dur: 0.7 });
        tone({ freq: 2349.3, vol: 0.05, at: 0.13, dur: 0.5 });
    });
}

// Bidding won: one gavel knock — low pitch drop plus woody click.
export function gavel() {
    synth.play(({ tone, burst }) => {
        tone({ freq: 160, sweepTo: 55, type: 'triangle', vol: 0.35, dur: 0.13 });
        burst({ freq: 900, q: 2, vol: 0.25, dur: 0.03 });
    });
}
