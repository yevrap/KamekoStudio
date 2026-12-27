// ─── Art — the outline style and the tower pictures ──────────────────────────

import { TR } from './constants.js';

export const LINE = '#3a1030';

export function outlined(ctx, fill, width = 2.5) {
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = width; ctx.stroke();
}

export function dot(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }

// What tells the towers apart besides color, drawn on the key's top, about 14 across.
const TOWER_SIGNS = {
  Basic(c)  { dot(c, 0, 0, 4.5); c.fill(); },
  Rapid(c)  { for (const x of [-5, 0, 5]) c.fillRect(x - 1.5, -5, 3, 10); },
  Sniper(c) { dot(c, 0, 0, 5); c.stroke(); dot(c, 0, 0, 1.6); c.fill(); },
  Splash(c) { for (let i = 0; i < 6; i++) { dot(c, Math.cos(i * Math.PI / 3) * 5, Math.sin(i * Math.PI / 3) * 5, 1.9); c.fill(); } }
};

// A tower is a phone key standing on the grass.
export function drawTowerKey(ctx, type, x, y) {
  const r = TR - 1;
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.roundRect(-r, -r + 5, r * 2, r * 2, 7); outlined(ctx, type.side);
  ctx.beginPath(); ctx.roundRect(-r, -r - 1, r * 2, r * 2, 7); outlined(ctx, type.color);
  ctx.translate(0, -1);
  ctx.fillStyle = ctx.strokeStyle = LINE; ctx.lineWidth = 2.2;
  TOWER_SIGNS[type.name](ctx);
  ctx.restore();
}

// The tower as it stands on the island, for the strip and the help.
export function towerPicture(type) {
  const pic = document.createElement('canvas'), ctx = pic.getContext('2d');
  pic.className = 'tower-pic'; pic.width = pic.height = 108;
  ctx.scale(3, 3);
  drawTowerKey(ctx, type, 18, 15);
  return pic;
}
