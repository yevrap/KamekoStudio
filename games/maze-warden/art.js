// Maze Warden — every picture in the game, drawn in code. Everything is drawn
// around 0,0 with one cell as the unit; the board stamps them, the tray and the
// menus show the same ones. Colors: docs/planning/art-direction.md

import { TOWER_DEFS } from './constants.js';

const LINE = '#3a1030', CREAM = '#fff6e6', ROSE = '#ff5570', GOLD = '#ffd166';

function inked(c, fill, width) {
  c.fillStyle = fill; c.fill();
  c.strokeStyle = LINE; c.lineWidth = width || 0.045; c.lineJoin = 'round'; c.stroke();
}
function poly(c, points) {
  c.beginPath();
  points.forEach(function (p) { c.lineTo(p[0], p[1]); });
  c.closePath();
}
function disc(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); }

function mix(a, b, t) {
  const n = i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t);
  return 'rgb(' + n(1) + ',' + n(3) + ',' + n(5) + ')';
}

export const DAY = { floor: '#cfe9fb', floor2: '#bfe0f7', dot: '#c22a48', ring: '#24304f', bad: '#c22a48' };
export const NIGHT = { floor: '#2b1a59', floor2: '#33206a', dot: '#ff8570', ring: '#fff6e6', bad: '#ff5570' };

// ---- Towers: a block the size of its square, because towers are the walls ----
const EMBLEMS = {
  // a crystal
  spire(c) {
    poly(c, [[0, -0.27], [0.15, -0.02], [0, 0.23], [-0.15, -0.02]]); inked(c, CREAM);
    poly(c, [[0, -0.2], [0, 0.16], [-0.1, -0.02]]); c.fillStyle = '#ffd9b8'; c.fill();
  },
  // a snowflake
  prism(c) {
    c.lineCap = 'round';
    [[LINE, 0.15], [CREAM, 0.07]].forEach(function (pass) {
      c.strokeStyle = pass[0]; c.lineWidth = pass[1];
      for (let i = 0; i < 3; i++) {
        c.save(); c.rotate(i * Math.PI / 3);
        c.beginPath(); c.moveTo(0, -0.23); c.lineTo(0, 0.23);
        c.moveTo(-0.08, -0.2); c.lineTo(0, -0.12); c.lineTo(0.08, -0.2);
        c.moveTo(-0.08, 0.2); c.lineTo(0, 0.12); c.lineTo(0.08, 0.2);
        c.stroke(); c.restore();
      }
    });
    c.lineCap = 'butt';
  },
  // a lightning bolt
  volt(c) {
    poly(c, [[0.07, -0.27], [-0.17, 0.04], [-0.02, 0.04], [-0.07, 0.26], [0.17, -0.06], [0.02, -0.06]]); inked(c, CREAM);
  }
};

// What each power looks like on its tower.
const POWERS = {
  twin(c) { [-0.13, 0.13].forEach(x => { c.save(); c.translate(x, 0); c.scale(0.72, 0.9); EMBLEMS.spire(c); c.restore(); }); },
  far(c) { disc(c, 0, 0, 0.27); c.strokeStyle = LINE; c.lineWidth = 0.13; c.stroke(); c.strokeStyle = CREAM; c.lineWidth = 0.05; c.stroke(); c.save(); c.scale(0.7, 0.7); EMBLEMS.spire(c); c.restore(); },
  deep(c) { disc(c, 0, 0, 0.29); inked(c, '#58b1f0'); c.save(); c.scale(0.85, 0.85); EMBLEMS.prism(c); c.restore(); },
  sharp(c) { for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * Math.PI / 3); poly(c, [[0, -0.31], [0.075, -0.09], [0, 0], [-0.075, -0.09]]); inked(c, CREAM, 0.035); c.restore(); } },
  chain(c) { [-0.26, 0.26].forEach(x => { disc(c, x, x * 0.5, 0.075); inked(c, CREAM, 0.035); }); c.save(); c.scale(0.9, 0.9); EMBLEMS.volt(c); c.restore(); },
  boom(c) { disc(c, 0, 0, 0.28); inked(c, '#5b3fa8'); c.save(); c.scale(0.75, 0.75); EMBLEMS.volt(c); c.restore(); }
};

// `worn` is how damaged it is, 0 to 1.
export function drawTower(c, key, level, worn, power) {
  const def = TOWER_DEFS[key];
  const tint = color => worn ? mix(color, '#3a1030', worn * 0.55) : color;
  c.beginPath(); c.roundRect(-0.45, -0.45, 0.9, 0.9, 0.1); inked(c, tint(def.dark));
  c.beginPath(); c.roundRect(-0.45, -0.45, 0.9, 0.7, 0.1); inked(c, tint(def.color));
  c.save();
  c.translate(0, -0.1);
  const s = 0.95 + level * 0.09;
  c.scale(s, s);
  (power ? POWERS[power] : EMBLEMS[key])(c);
  c.restore();
  // its level, in lights along the front, or one gold bar once it has a power
  if (power) { c.beginPath(); c.roundRect(-0.3, 0.29, 0.6, 0.11, 0.05); c.fillStyle = GOLD; c.fill(); }
  for (let i = 0; !power && i <= level; i++) {
    disc(c, (i - level / 2) * 0.2, 0.345, 0.055);
    c.fillStyle = CREAM; c.fill();
  }
  if (worn) {
    c.strokeStyle = LINE; c.lineWidth = 0.04;
    c.beginPath(); c.moveTo(-0.45, -0.2); c.lineTo(-0.28, -0.1); c.lineTo(-0.32, 0.06);
    if (worn > 0.5) { c.moveTo(0.45, -0.3); c.lineTo(0.26, -0.22); c.lineTo(0.3, 0.02); c.lineTo(0.2, 0.12); }
    c.stroke();
  }
}

// ---- Who comes down the path ----
const SKINS = ['#ff8570', '#ff9a4d', '#c4a6ff', '#ff5570'];
export const skinOf = tier => SKINS[Math.min(tier, SKINS.length - 1)];

export function drawGrunt(c, tier) {
  const r = 0.27 + Math.min(tier, 3) * 0.02;
  // feet
  [-0.12, 0.12].forEach(function (x) { c.beginPath(); c.ellipse(x, r * 0.95, 0.09, 0.06, 0, 0, Math.PI * 2); inked(c, LINE, 0.02); });
  if (tier > 0) { // horns come with rank
    [-1, 1].forEach(function (s) { poly(c, [[s * 0.08, -r * 0.8], [s * 0.24, -r * 1.35], [s * 0.24, -r * 0.55]]); inked(c, CREAM, 0.035); });
  }
  disc(c, 0, 0, r); inked(c, skinOf(tier));
  [-0.095, 0.095].forEach(function (x) {
    c.beginPath(); c.ellipse(x, 0, 0.075, 0.09, 0, 0, Math.PI * 2); c.fillStyle = CREAM; c.fill();
    disc(c, x * 0.9, 0.035, 0.04); c.fillStyle = LINE; c.fill();
  });
}

export function drawBomber(c) {
  c.strokeStyle = LINE; c.lineWidth = 0.1; c.lineCap = 'round';
  c.beginPath(); c.moveTo(0.1, -0.22); c.quadraticCurveTo(0.14, -0.38, 0.27, -0.35); c.stroke();
  c.strokeStyle = '#ffe3b8'; c.lineWidth = 0.045; c.stroke();
  c.lineCap = 'butt';
  disc(c, 0.28, -0.35, 0.075); inked(c, GOLD, 0.03);
  disc(c, 0, 0.03, 0.27); inked(c, '#5b3fa8');
  [-0.09, 0.09].forEach(function (x) {
    c.beginPath(); c.ellipse(x, 0.04, 0.07, 0.085, 0, 0, Math.PI * 2); c.fillStyle = CREAM; c.fill();
    disc(c, x * 0.8, 0.075, 0.04); c.fillStyle = LINE; c.fill();
  });
  c.strokeStyle = LINE; c.lineWidth = 0.045;
  c.beginPath(); c.moveTo(-0.17, -0.1); c.lineTo(-0.03, -0.04); c.moveTo(0.17, -0.1); c.lineTo(0.03, -0.04); c.stroke();
}

// ---- The two ends of the path ----
export function drawGate(c) {
  c.beginPath(); c.moveTo(-0.43, 0.46); c.lineTo(-0.43, -0.05); c.arc(0, -0.05, 0.43, Math.PI, 0); c.lineTo(0.43, 0.46); c.closePath();
  inked(c, '#8f7fc4');
  c.beginPath(); c.moveTo(-0.26, 0.46); c.lineTo(-0.26, -0.03); c.arc(0, -0.03, 0.26, Math.PI, 0); c.lineTo(0.26, 0.46); c.closePath();
  inked(c, '#0e0b2b');
  c.strokeStyle = '#ff8570'; c.lineWidth = 0.08; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.moveTo(0, -0.05); c.lineTo(0, 0.28); c.moveTo(-0.12, 0.16); c.lineTo(0, 0.29); c.lineTo(0.12, 0.16); c.stroke();
  c.lineCap = 'butt';
}

function hexagon(c, r) {
  c.beginPath();
  for (let i = 0; i < 6; i++) c.lineTo(Math.sin(i * Math.PI / 3) * r, -Math.cos(i * Math.PI / 3) * r);
  c.closePath();
}
export function drawCore(c, weak) {
  hexagon(c, 0.47); inked(c, weak ? '#9c2850' : ROSE, 0.06);
  hexagon(c, 0.34); c.fillStyle = weak ? ROSE : '#ff8ea0'; c.fill();
  heart(c, 0, 0.02, 0.2); inked(c, CREAM);
  if (weak) {
    c.strokeStyle = LINE; c.lineWidth = 0.045;
    c.beginPath(); c.moveTo(-0.3, -0.3); c.lineTo(-0.14, -0.16); c.lineTo(-0.22, -0.02); c.moveTo(0.32, 0.2); c.lineTo(0.18, 0.14); c.lineTo(0.16, 0.28); c.stroke();
  }
}
function heart(c, x, y, s) {
  c.beginPath();
  c.moveTo(x, y + s);
  c.bezierCurveTo(x - s * 1.7, y - s * 0.1, x - s * 0.9, y - s * 1.3, x, y - s * 0.45);
  c.bezierCurveTo(x + s * 0.9, y - s * 1.3, x + s * 1.7, y - s * 0.1, x, y + s);
  c.closePath();
}

// ---- Pictures for the bar, the tray and the menus ----
const PICTURES = {
  spire: c => drawTower(c, 'spire', 0, 0),
  prism: c => drawTower(c, 'prism', 0, 0),
  volt: c => drawTower(c, 'volt', 0, 0),
  grunt: c => { c.scale(1.45, 1.45); drawGrunt(c, 0); },
  bomber: c => { c.scale(1.3, 1.3); c.translate(-0.04, 0.05); drawBomber(c); },
  core: c => drawCore(c, false),
  coin(c) {
    disc(c, 0, 0, 0.4); inked(c, GOLD, 0.07);
    disc(c, 0, 0, 0.25); c.strokeStyle = '#d98f3a'; c.lineWidth = 0.07; c.stroke();
  },
  heart(c) { heart(c, 0, 0.06, 0.36); inked(c, ROSE, 0.07); },
  flag(c) {
    c.strokeStyle = LINE; c.lineWidth = 0.16; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-0.24, -0.38); c.lineTo(-0.24, 0.4); c.stroke();
    c.strokeStyle = CREAM; c.lineWidth = 0.06; c.stroke(); c.lineCap = 'butt';
    poly(c, [[-0.18, -0.4], [0.4, -0.18], [-0.18, 0.08]]); inked(c, '#6ff5d0', 0.06);
  },
  essence(c) {
    poly(c, [[0, -0.44], [0.13, -0.13], [0.44, 0], [0.13, 0.13], [0, 0.44], [-0.13, 0.13], [-0.44, 0], [-0.13, -0.13]]); inked(c, '#c4a6ff', 0.06);
    disc(c, 0, 0, 0.09); c.fillStyle = CREAM; c.fill();
  },
  hammer(c) {
    c.rotate(0.6);
    c.beginPath(); c.roundRect(-0.07, -0.15, 0.14, 0.6, 0.05); inked(c, '#ffb074');
    c.beginPath(); c.roundRect(-0.3, -0.42, 0.6, 0.3, 0.07); inked(c, '#8f7fc4');
  },
  power(c) { c.scale(1.6, 1.6); poly(c, [[0.07, -0.27], [-0.17, 0.04], [-0.02, 0.04], [-0.07, 0.26], [0.17, -0.06], [0.02, -0.06]]); inked(c, GOLD, 0.04); },
  shield(c) {
    c.beginPath(); c.moveTo(0, -0.42); c.quadraticCurveTo(0.2, -0.3, 0.36, -0.3); c.quadraticCurveTo(0.4, 0.2, 0, 0.44); c.quadraticCurveTo(-0.4, 0.2, -0.36, -0.3); c.quadraticCurveTo(-0.2, -0.3, 0, -0.42);
    inked(c, '#58b1f0', 0.06);
    c.beginPath(); c.moveTo(0, -0.32); c.lineTo(0, 0.33); c.quadraticCurveTo(-0.3, 0.12, -0.28, -0.22); c.quadraticCurveTo(-0.14, -0.22, 0, -0.32); c.fillStyle = '#a5d9fa'; c.fill();
  },
  lock(c) {
    c.strokeStyle = LINE; c.lineWidth = 0.2; c.beginPath(); c.arc(0, -0.08, 0.19, Math.PI, 0); c.stroke();
    c.strokeStyle = CREAM; c.lineWidth = 0.09; c.stroke();
    c.beginPath(); c.roundRect(-0.32, -0.08, 0.64, 0.48, 0.08); inked(c, '#8f7fc4', 0.06);
    disc(c, 0, 0.14, 0.07); c.fillStyle = LINE; c.fill();
  }
};

const made = {};
// As <img> markup. The words beside it name it, so it has no alt text.
export function picture(key) {
  if (!made[key]) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 132;
    const c = cv.getContext('2d');
    c.setTransform(132, 0, 0, 132, 66, 66);
    PICTURES[key](c);
    made[key] = cv.toDataURL();
  }
  return '<img class="pic" src="' + made[key] + '" alt="" draggable="false">';
}
