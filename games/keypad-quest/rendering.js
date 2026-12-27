// ─── Rendering — canvas setup, draw functions, game loop ─────────────────────
// Look: docs/planning/art-direction.md. The scenery is painted once per size.

import { state } from './state.js';
import { TR, ER_X, ER_Y, PR, RING_ANGLES, RINGS } from './constants.js';
import { updateFX } from './fx.js';
import { updateWave, updateEnemies, updateTowers, updateProjs } from './gameplay.js';
import { updateAutoPlay } from './input.js';
import { LINE, outlined, dot, drawTowerKey } from './art.js';

const FONT = 'system-ui, -apple-system, sans-serif';
const scenery = document.createElement('canvas');

// ─── Canvas / Slots ───────────────────────────────────────────────────────────

export function resizeCanvas() {
  const rect = state.canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  // Everything is placed in page pixels; the canvas holds more of them on a sharp screen.
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  state.W = Math.floor(rect.width); state.H = Math.floor(rect.height);
  state.canvas.width = state.W * dpr; state.canvas.height = state.H * dpr;
  state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const outerScale = Math.max(...RINGS);
  const slotMarginX = 26, slotMarginY = 34;
  state.pathCX = state.W * 0.5; state.pathCY = state.H * 0.5;
  state.pathRX = (state.W / 2 - slotMarginX) / outerScale;
  const topRoom = state.pathCY - slotMarginY;
  const botRoom = (state.H - state.pathCY) - slotMarginY;
  state.pathRY = Math.min(Math.min(topRoom, botRoom) / outerScale, state.pathRX * 0.68);
  // Towers already standing keep their spot on the new size.
  const spots = state.towers.map(t => state.slots.indexOf(t.slot));
  buildSlots();
  state.towers.forEach((t, i) => {
    const slot = state.slots[spots[i]];
    if (slot) { slot.occupied = true; slot.tower = t; t.slot = slot; }
  });
  paintScenery(dpr);
}

export function buildSlots() {
  state.slots = [];
  for (const scale of RINGS) {
    for (let i = 0; i < RING_ANGLES; i++) {
      const ang = (i / RING_ANGLES) * Math.PI * 2;
      state.slots.push({
        x: state.pathCX + Math.cos(ang) * state.pathRX * scale,
        y: state.pathCY + Math.sin(ang) * state.pathRY * scale,
        occupied: false, tower: null
      });
    }
  }
}

// ─── Scenery: night sky, an island, the road around it ────────────────────────

function paintScenery(dpr) {
  scenery.width = state.canvas.width; scenery.height = state.canvas.height;
  const c = scenery.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const { W, H, pathCX: x, pathCY: y, pathRX: rx, pathRY: ry } = state;
  const oval = (dx, dy, kx, ky, fill) => {
    c.beginPath(); c.ellipse(x + dx, y + dy, kx, ky, 0, 0, Math.PI * 2);
    c.fillStyle = fill; c.fill();
  };

  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#150e38'); sky.addColorStop(1, '#4a3390');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  // The same stars every time: a cheap spread that never looks like a grid.
  for (let i = 1; i < 60; i++) {
    c.globalAlpha = 0.3 + (i * 7 % 10) / 16;
    c.fillStyle = '#ffe3b8';
    c.beginPath(); c.arc(i * 0.618 % 1 * W, i * 0.414 % 1 * H, i % 5 ? 0.8 : 1.5, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1;

  // The island: a dark side below, then grass. Every tower spot is on the grass.
  const outer = Math.max(...RINGS), landX = rx * outer + 24, landY = ry * outer + 24;
  oval(0, 13, landX, landY, LINE);
  oval(0, 9, landX - 3, landY - 3, '#17616a');
  oval(0, 0, landX, landY, LINE);
  oval(0, 0, landX - 3, landY - 3, '#2a9d9a');
  oval(-landX * 0.03, -landY * 0.04, landX * 0.93, landY * 0.92, '#33ada6');

  // The road the enemies walk.
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.strokeStyle = LINE; c.lineWidth = 28; c.stroke();
  c.strokeStyle = '#e8a878'; c.lineWidth = 23; c.stroke();
  c.strokeStyle = '#ffc99a'; c.lineWidth = 15; c.stroke();

  // Inside the ring: a pond and a few trees.
  const size = Math.min(rx, ry);
  if (size > 34) {
    oval(0, size * 0.1, rx * 0.44, ry * 0.36, LINE);
    oval(0, size * 0.1, rx * 0.44 - 3, ry * 0.36 - 3, '#4aa8ee');
    c.strokeStyle = '#bfe6ff'; c.lineWidth = 2.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - rx * 0.2, y + size * 0.04); c.lineTo(x - rx * 0.05, y + size * 0.04);
    c.moveTo(x + rx * 0.05, y + size * 0.2); c.lineTo(x + rx * 0.18, y + size * 0.2); c.stroke();
    for (const [tx, ty, s] of [[-0.56, -0.1, 1], [-0.42, -0.36, 0.8], [0.5, -0.3, 1], [0.6, 0.02, 0.8], [0.02, -0.52, 0.75]]) {
      const px = x + tx * rx, py = y + ty * ry, r = 9 * s;
      c.fillStyle = LINE; c.fillRect(px - 2, py, 4, 11 * s);
      c.beginPath(); c.arc(px, py - 3, r, 0, Math.PI * 2); c.fillStyle = '#1f7a62'; c.fill();
      c.strokeStyle = LINE; c.lineWidth = 2.5; c.stroke();
      c.beginPath(); c.arc(px - r * 0.3, py - 3 - r * 0.3, r * 0.35, 0, Math.PI * 2); c.fillStyle = '#6fc08a'; c.fill();
    }
  }
}

// ─── Draw functions ───────────────────────────────────────────────────────────

function drawSlots() {
  const ctx = state.ctx, picking = !!state.selectedTower;
  for (const s of state.slots) {
    if (s.occupied) continue;
    dot(ctx, s.x, s.y, picking ? 9 : 5);
    ctx.fillStyle = picking ? '#6ff5d0' : 'rgba(23,97,106,0.55)';
    ctx.fill();
    if (picking) { ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.stroke(); }
  }
}

function drawTowers() {
  const ctx = state.ctx;
  const nearFirst = [...state.towers].sort((a, b) => a.slot.y - b.slot.y);
  for (const t of nearFirst) {
    const { x, y } = t.slot, chosen = state.selectedTower === t;
    if (chosen) {
      dot(ctx, x, y, t.type.range);
      ctx.fillStyle = 'rgba(255,154,77,0.16)'; ctx.fill();
      ctx.strokeStyle = '#ff9a4d'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    // A shot pushes the key down for a moment.
    const press = Math.max(0, 1 - (t.type.rate - t.cd) / 0.14) * 3;
    drawTowerKey(ctx, t.type, x, y - 2 + (t.cd > 0 ? press : 0));
    if (chosen) {
      ctx.beginPath(); ctx.roundRect(x - TR - 4, y - TR - 7, TR * 2 + 8, TR * 2 + 13, 10);
      ctx.strokeStyle = '#ff9a4d'; ctx.lineWidth = 3; ctx.stroke();
    }
    if (t.lv > 1) {
      dot(ctx, x + TR - 2, y - TR, 7.5); outlined(ctx, '#ffe3b8', 2);
      ctx.fillStyle = LINE; ctx.font = '800 10px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(t.lv, x + TR - 2, y - TR + 0.5);
    }
  }
}

function drawEnemies() {
  const ctx = state.ctx;
  for (const e of state.enemies) {
    if (e.dead) continue;
    const x = e.ex, y = e.ey, hp = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = 'rgba(58,16,48,0.28)';
    ctx.beginPath(); ctx.ellipse(x, y + ER_Y + 2, ER_X, 4, 0, 0, Math.PI * 2); ctx.fill();
    // A little ghost whose hem sways with each step; it looks where it is going.
    const sway = Math.sin(e.angle * 26) * 1.6, top = y - 12, hem = y + 8;
    ctx.beginPath();
    ctx.moveTo(x - 10, hem); ctx.lineTo(x - 10, y - 2);
    ctx.arc(x, y - 2, 10, Math.PI, 0);
    ctx.lineTo(x + 10, hem); ctx.lineTo(x + 5 + sway, hem - 4); ctx.lineTo(x + sway, hem); ctx.lineTo(x - 5 + sway, hem - 4);
    ctx.closePath(); ctx.lineJoin = 'round';
    outlined(ctx, '#ff5570');
    const lookX = -Math.sin(e.angle) * 1.6, lookY = Math.cos(e.angle) * 1.4;
    ctx.fillStyle = '#fff6e6';
    dot(ctx, x - 4, y - 3, 3.2); ctx.fill(); dot(ctx, x + 4, y - 3, 3.2); ctx.fill();
    ctx.fillStyle = LINE;
    dot(ctx, x - 4 + lookX, y - 3 + lookY, 1.6); ctx.fill(); dot(ctx, x + 4 + lookX, y - 3 + lookY, 1.6); ctx.fill();
    if (hp < 1) {
      ctx.fillStyle = LINE; ctx.beginPath(); ctx.roundRect(x - 12, top - 8, 24, 6, 3); ctx.fill();
      ctx.fillStyle = hp > 0.4 ? '#6ff5d0' : '#ffd166';
      ctx.beginPath(); ctx.roundRect(x - 10.5, top - 6.5, 21 * hp, 3, 1.5); ctx.fill();
    }
  }
}

function drawProjs() {
  const ctx = state.ctx;
  for (const p of state.projs) {
    ctx.fillStyle = p.color;
    for (let i = 0; i < p.trail.length; i++) {
      ctx.globalAlpha = (1 - i / p.trail.length) * 0.5;
      dot(ctx, p.trail[i].x, p.trail[i].y, PR * (1 - i / p.trail.length)); ctx.fill();
    }
    ctx.globalAlpha = 1;
    dot(ctx, p.x, p.y, PR); outlined(ctx, p.color, 1.8);
  }
}

function drawFX() {
  const ctx = state.ctx;
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.a); ctx.fillStyle = p.color;
    dot(ctx, p.x, p.y, p.r); ctx.fill();
  }
  ctx.lineWidth = 2.5;
  for (const r of state.ripples) {
    ctx.globalAlpha = Math.max(0, r.a); ctx.strokeStyle = r.color;
    dot(ctx, r.x, r.y, r.r); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawWords() {
  const ctx = state.ctx;
  ctx.font = '800 15px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = LINE;
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.a * 1.6)); ctx.fillStyle = f.color;
    ctx.strokeText(f.text, f.x, Math.max(12, f.y)); ctx.fillText(f.text, f.x, Math.max(12, f.y));
  }
  ctx.globalAlpha = 1;
}

function drawFrame() {
  if (!state.W) return;
  state.ctx.drawImage(scenery, 0, 0, state.W, state.H);
  drawSlots(); drawEnemies(); drawTowers(); drawProjs(); drawFX(); drawWords();
}

// ─── Game loop ────────────────────────────────────────────────────────────────

function loop(ts) {
  const dt = Math.min((ts - state.lastTs)/1000, 0.1); state.lastTs = ts;
  if (state.gameState === 'playing') {
    if (state.autoPlay) updateAutoPlay(ts);
    updateWave(dt); updateEnemies(dt); updateTowers(dt); updateProjs(dt);
  }
  updateFX();
  drawFrame();
  state.rafId = requestAnimationFrame(loop);
}

export function startLoop() {
  if (state.rafId) cancelAnimationFrame(state.rafId);
  state.lastTs = performance.now(); state.rafId = requestAnimationFrame(loop);
}
