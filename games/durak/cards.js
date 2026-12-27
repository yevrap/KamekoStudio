// ═══════════════════════════════════════════════════════════════════════════
// CARDS — Durak's suits and ranks on the arcade's shared deck (shared/deck.js)
// ═══════════════════════════════════════════════════════════════════════════

import { rankText } from './i18n.js';
import { suitName } from './constants.js';
import { faceSvg, backSvg, PIPS } from '../../shared/deck.js';

const PICTURES = { 11: 'jack', 12: 'queen', 13: 'king', 14: 'ace' };

export function buildCardFaceSvg(suitId, rank) {
  return faceSvg(suitName(suitId), PICTURES[rank] || Number(rank), rankText(rank));
}

export function buildCardBackSvg() { return backSvg('rose'); }

export function suitSvgForWatermark(suitId) {
  const path = PIPS[suitName(suitId)];
  if (!path) return '';
  return `<svg viewBox="-24 -24 48 48" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet"><path d="${path}"/></svg>`;
}
