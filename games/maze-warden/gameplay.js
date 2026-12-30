// Maze Warden — game logic, canvas rendering, and UI wiring. Canvas rendering
// reads directly from live state on every frame (draw() walks state.towers/
// enemies/particles each tick), so — per the durak-tactics/materials-run/
// blob-zapper precedent for tightly-coupled canvas games — presentation lives
// here rather than in a separate ui.js. DOM elements are read through the
// shared `dom` object (populated by main.js after DOMContentLoaded) rather than
// grabbed at module load, so this file can be imported under `node --test` with
// no document/window present — as long as tests only call the pure logic below
// (BFS, formulas) and never the rendering/DOM-touching functions.

import {
  COLS, ROWS, SPAWN, CORE, LEAK_DAMAGE, SELL_REFUND_RATIO, TOWER_DEFS,
  bomberChance, bomberFuseSeconds, BOMBER_EXPLOSION_RADIUS, BOMBER_EXPLOSION_DMG, BOMBER_COLOR,
  META_NODES, essenceReward, towerStats, powerOf, JUMP_RADIUS, MAX_PARTICLES, MAX_BLASTS,
  waveEnemyCount, waveEnemyHp, waveEnemySpeed, waveSpawnInterval, killReward, waveClearBonus, waveHeld,
  cellKey, inBounds, isSpecialCell
} from './constants.js';
import {
  state, resetState, meta, saveMeta, metaStartCoreHp,
  effectiveCost, effectiveDmg, effectiveHp, powerCost, canBuyUpgrade, essenceSpent,
  currentSpeed, cycleSpeedIndex, dom
} from './state.js';
import { audio } from './sfx.js';
import { DAY, NIGHT, skinOf, drawTower as paintTower, drawGrunt, drawBomber, drawGate, drawCore as paintCore, picture } from './art.js';

// ------------------------------------------------------------------
// Canvas / sizing
// ------------------------------------------------------------------
export var cellSize = 40;
var dpr = 1;

export function resizeCanvas() {
  var canvas = dom.canvas, boardWrap = dom.boardWrap, ctx = dom.ctx;
  var w = boardWrap.clientWidth, h = boardWrap.clientHeight;
  if (w <= 0 || h <= 0) { requestAnimationFrame(resizeCanvas); return; }
  var padding = 8;
  w -= padding; h -= padding;
  var before = cellSize;
  cellSize = Math.max(10, Math.floor(Math.min(w / COLS, h / ROWS)));
  if (state && cellSize !== before) rescaleBoard(cellSize / before);
  var cw = cellSize * COLS, ch = cellSize * ROWS;
  dpr = Math.max(1, window.devicePixelRatio || 1);
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  sprites = {};
}

// Everything in flight is placed in pixels, so a new cell size (turning the
// phone, the browser bar sliding away) has to move it along with the grid.
export function rescaleBoard(k) {
  state.enemies.forEach(function (e) { e.pos.x *= k; e.pos.y *= k; e.baseSpeed *= k; });
  state.projectiles.forEach(function (p) {
    p.x *= k; p.y *= k;
    if (p.kind === 'prism') { p.tx *= k; p.ty *= k; p.radius *= k; }
  });
  state.particles.forEach(function (p) { p.x *= k; p.y *= k; });
  state.blasts.forEach(function (b) { b.x *= k; b.y *= k; b.radius *= k; });
  state.frost.forEach(function (f) { f.x *= k; f.y *= k; f.radius *= k; });
}

// ------------------------------------------------------------------
// Board geometry — BFS distance field + the "never fully seal the core" guarantee
// ------------------------------------------------------------------

// BFS distance field from core through open (non-tower) cells.
export function computeDistField(towersMap) {
  var field = [];
  for (var r = 0; r < ROWS; r++) { field.push(new Array(COLS).fill(Infinity)); }
  var qCol = [CORE.col], qRow = [CORE.row];
  field[CORE.row][CORE.col] = 0;
  var head = 0;
  while (head < qCol.length) {
    var c = qCol[head], r = qRow[head]; head++;
    var d = field[r][c];
    var neighbors = [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]];
    for (var i = 0; i < 4; i++) {
      var nc = neighbors[i][0], nr = neighbors[i][1];
      if (!inBounds(nc, nr)) continue;
      if (field[nr][nc] !== Infinity) continue;
      if (towersMap[cellKey(nc, nr)] && !(nc === SPAWN.col && nr === SPAWN.row)) continue;
      field[nr][nc] = d + 1;
      qCol.push(nc); qRow.push(nr);
    }
  }
  return field;
}

export function cellOccupiedActiveEnemies() {
  var cells = [];
  for (var i = 0; i < state.enemies.length; i++) {
    var e = state.enemies[i];
    cells.push({ col: Math.round(e.pos.x / cellSize - 0.5), row: Math.round(e.pos.y / cellSize - 0.5) });
  }
  return cells;
}

// Would placing a tower at (col,row) seal off spawn or any active enemy from the
// core? Every active enemy — Bombers included (iteration 5 revision reverted their
// old seal exemption) — always keeps an open path; a Bomber's threat comes from its
// fuse, not from being trapped.
export function wouldSeal(col, row) {
  var testMap = {};
  for (var k in state.towers) testMap[k] = true;
  testMap[cellKey(col, row)] = true;
  var field = computeDistField(testMap);
  if (field[SPAWN.row][SPAWN.col] === Infinity) return true;
  var enemyCells = cellOccupiedActiveEnemies();
  for (var i = 0; i < enemyCells.length; i++) {
    var ec = enemyCells[i];
    if (!inBounds(ec.col, ec.row)) continue;
    if (field[ec.row][ec.col] === Infinity) return true;
  }
  return false;
}

export function rebuildDistField() {
  state.distField = computeDistField(state.towers);
}

// ------------------------------------------------------------------
// Enemies
// ------------------------------------------------------------------
export function cellCenterPx(col, row) { return { x: col * cellSize + cellSize / 2, y: row * cellSize + cellSize / 2 }; }

export function spawnEnemy() {
  var hp = waveEnemyHp(state.wave);
  var tier = Math.floor((state.wave - 1) / 5);
  var pos = cellCenterPx(SPAWN.col, SPAWN.row);
  // Same wall/pathing rules and same HP/speed profile as the grunt (Q5=C picked the
  // Bomber for its new *interaction*, not a reskinned stat profile) — the only
  // difference is the fuse-driven self-destruct handled in updateBombers().
  var kind = Math.random() < bomberChance(state.wave) ? 'bomber' : 'grunt';
  var enemy = {
    kind: kind,
    col: SPAWN.col, row: SPAWN.row,
    pos: { x: pos.x, y: pos.y },
    hp: hp, maxHp: hp,
    baseSpeed: waveEnemySpeed(state.wave) * cellSize,
    // Where it is drawn, off the middle of the path, so a crowd in a narrow
    // corridor doesn't look like one enemy. Pathing and hits use pos.
    offX: (Math.random() - 0.5) * 0.36, offY: (Math.random() - 0.5) * 0.36,
    slowUntil: 0, slowFactor: 1,
    tier: tier,
    targetCol: SPAWN.col, targetRow: SPAWN.row,
    alive: true
  };
  if (kind === 'bomber') {
    var fuseMax = bomberFuseSeconds(state.wave);
    enemy.fuse = fuseMax;
    enemy.fuseMax = fuseMax;
  }
  state.enemies.push(enemy);
  pickNextTarget(state.enemies[state.enemies.length - 1]);
}

function drawnAt(e) { return { x: e.pos.x + e.offX * cellSize, y: e.pos.y + e.offY * cellSize }; }

export function pickNextTarget(e) {
  var col = Math.round(e.pos.x / cellSize - 0.5);
  var row = Math.round(e.pos.y / cellSize - 0.5);
  var field = state.distField;
  var curD = (field[row] && field[row][col] !== undefined) ? field[row][col] : Infinity;
  if (curD === 0) { e.targetCol = col; e.targetRow = row; e.arrived = true; return; }
  var best = null, bestD = curD;
  var cands = [[col + 1, row], [col - 1, row], [col, row + 1], [col, row - 1]];
  for (var i = 0; i < cands.length; i++) {
    var nc = cands[i][0], nr = cands[i][1];
    if (!inBounds(nc, nr)) continue;
    var d = field[nr][nc];
    if (d < bestD) { bestD = d; best = { col: nc, row: nr }; }
  }
  if (best) { e.targetCol = best.col; e.targetRow = best.row; }
  else { e.targetCol = col; e.targetRow = row; }
}

// The squares an enemy leaving the gate would cross, in order, for a set of towers.
export function pathFrom(field) {
  var at = { col: SPAWN.col, row: SPAWN.row }, path = [at];
  while (field[at.row][at.col] > 0 && field[at.row][at.col] !== Infinity) {
    var here = at, d = field[at.row][at.col];
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (s) { // the order pickNextTarget() tries them in
      var c = here.col + s[0], r = here.row + s[1];
      if (at === here && inBounds(c, r) && field[r][c] < d) at = { col: c, row: r };
    });
    if (at === here) break;
    path.push(at);
  }
  return path;
}

export function updateEnemies(dt) {
  for (var i = state.enemies.length - 1; i >= 0; i--) {
    var e = state.enemies[i];
    var speed = e.baseSpeed * (state.time < e.slowUntil ? e.slowFactor : 1);
    var target = cellCenterPx(e.targetCol, e.targetRow);
    var dx = target.x - e.pos.x, dy = target.y - e.pos.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var step = speed * dt;
    if (dist <= step || dist < 0.5) {
      e.pos.x = target.x; e.pos.y = target.y;
      var col = e.targetCol, row = e.targetRow;
      if (col === CORE.col && row === CORE.row) {
        state.coreHp = Math.max(0, state.coreHp - LEAK_DAMAGE);
        state.leaked += 1;
        spawnBurst(e.pos.x, e.pos.y, '#ff5570', 10);
        audio.leak();
        state.enemies.splice(i, 1);
        updateHud();
        if (state.coreHp <= 0) { triggerGameOver(); return; }
        continue;
      }
      pickNextTarget(e);
    } else {
      e.pos.x += (dx / dist) * step;
      e.pos.y += (dy / dist) * step;
    }
  }
}

// Bomber fuse countdown + detonation (iteration 5 revision). Unlike the abandoned
// blocked-detection design, this doesn't care about maze topology at all — a Bomber
// ticks down from spawn and detonates on a fixed timer regardless of whether it ever
// gets stuck.
export function updateBombers(dt) {
  for (var i = state.enemies.length - 1; i >= 0; i--) {
    var e = state.enemies[i];
    if (e.kind !== 'bomber') continue;
    e.fuse -= dt;
    if (e.fuse <= 0) detonateBomber(e, i);
  }
}

// Collects every tower within BOMBER_EXPLOSION_RADIUS before damaging/destroying any
// of them, so destroyTower() removing entries from state.towers mid-scan can't skip a
// neighbor. Only towers take damage — enemies and the core are untouched, and a
// Bomber with nothing nearby just fizzles.
export function detonateBomber(e, index) {
  var hitList = [];
  for (var key in state.towers) {
    var t = state.towers[key];
    var tp = cellCenterPx(t.col, t.row);
    var dx = tp.x - e.pos.x, dy = tp.y - e.pos.y;
    if (Math.sqrt(dx * dx + dy * dy) <= BOMBER_EXPLOSION_RADIUS * cellSize) hitList.push(t);
  }
  audio.explosion();
  spawnBurst(e.pos.x, e.pos.y, BOMBER_COLOR, 30);
  spawnBlast(e.pos.x, e.pos.y, BOMBER_EXPLOSION_RADIUS * cellSize);
  state.enemies.splice(index, 1);
  for (var i = 0; i < hitList.length; i++) {
    var target = hitList[i];
    if (!state.towers[cellKey(target.col, target.row)]) continue; // already destroyed by an earlier hit this same blast
    target.hp -= BOMBER_EXPLOSION_DMG;
    if (target.hp <= 0) destroyTower(target.col, target.row);
  }
}

// ------------------------------------------------------------------
// Towers / combat
// ------------------------------------------------------------------
export function towerAt(col, row) { return state.towers[cellKey(col, row)]; }

export function placeTower(col, row, key) {
  var def = TOWER_DEFS[key];
  var lvl = def.levels[0];
  var cost = effectiveCost(lvl.cost, true);
  if (state.gold < cost) return false;
  if (wouldSeal(col, row)) return false;
  state.gold -= cost;
  state.towersBuiltThisRun += 1;
  var startHp = effectiveHp(lvl.hp);
  state.towers[cellKey(col, row)] = { defKey: key, level: 0, col: col, row: row, cooldown: 0, spent: cost, hp: startHp, maxHp: startHp };
  rebuildDistField();
  for (var i = 0; i < state.enemies.length; i++) pickNextTarget(state.enemies[i]);
  audio.build();
  updateHud();
  return true;
}

export function upgradeTower(col, row) {
  var t = towerAt(col, row);
  if (!t) return false;
  var def = TOWER_DEFS[t.defKey];
  if (t.level >= def.levels.length - 1) return false;
  var nextLvl = def.levels[t.level + 1];
  var cost = effectiveCost(nextLvl.cost);
  if (state.gold < cost) return false;
  state.gold -= cost;
  t.spent += cost;
  t.level += 1;
  var newHp = effectiveHp(nextLvl.hp);
  t.hp = newHp;
  t.maxHp = newHp;
  audio.upgrade();
  updateHud();
  return true;
}

export function givePower(col, row, key) {
  var t = towerAt(col, row);
  if (!t || t.power || t.level < TOWER_DEFS[t.defKey].levels.length - 1) return false;
  if (!TOWER_DEFS[t.defKey].powers.some(function (p) { return p.key === key; })) return false;
  var cost = powerCost();
  if (state.gold < cost) return false;
  state.gold -= cost;
  state.powersThisRun += 1;
  t.spent += cost;
  t.power = key;
  t.hp = t.maxHp;
  audio.upgrade();
  updateHud();
  return true;
}

export function sellTower(col, row) {
  var t = towerAt(col, row);
  if (!t) return false;
  var refund = Math.round(t.spent * SELL_REFUND_RATIO);
  state.gold += refund;
  delete state.towers[cellKey(col, row)];
  rebuildDistField();
  for (var i = 0; i < state.enemies.length; i++) pickNextTarget(state.enemies[i]);
  audio.sell();
  updateHud();
  return true;
}

// A tower reduced to 0 hp by a Bomber's blast (iteration 5 revision) — no gold refund
// (that's sellTower's deal, a deliberate player choice), just gone, forcing a
// rebuild/reroute.
export function destroyTower(col, row) {
  var key = cellKey(col, row);
  var t = state.towers[key];
  if (!t) return;
  var p = cellCenterPx(col, row);
  spawnBurst(p.x, p.y, '#ff5570', 20);
  audio.towerBreak();
  delete state.towers[key];
  if (state.selectedCell && state.selectedCell.col === col && state.selectedCell.row === row) closeTower();
  rebuildDistField();
  for (var i = 0; i < state.enemies.length; i++) pickNextTarget(state.enemies[i]);
  updateHud();
}

export function updateTowers(dt) {
  for (var key in state.towers) {
    var t = state.towers[key];
    t.cooldown -= dt;
    if (t.cooldown > 0) continue;
    var lvl = towerStats(t);
    var center = cellCenterPx(t.col, t.row);
    var rangePx = lvl.range * cellSize;
    var target = null, bestD = Infinity, second = null, secondD = Infinity;
    for (var i = 0; i < state.enemies.length; i++) {
      var e = state.enemies[i];
      var dx = e.pos.x - center.x, dy = e.pos.y - center.y;
      var d2 = dx * dx + dy * dy;
      if (d2 <= rangePx * rangePx) {
        var progress = state.distField[Math.max(0, Math.min(ROWS - 1, e.targetRow))][Math.max(0, Math.min(COLS - 1, e.targetCol))];
        if (progress < bestD) { second = target; secondD = bestD; bestD = progress; target = e; }
        else if (progress < secondD) { secondD = progress; second = e; }
      }
    }
    if (!target) continue;
    t.cooldown = 1 / lvl.rate;
    t.firedAt = state.time;
    if (t.defKey === 'spire') {
      fireSpire(t, target, lvl, center);
      if (lvl.targets > 1 && second) fireSpire(t, second, lvl, center);
    } else if (t.defKey === 'volt') {
      fireVolt(t, target, lvl, center);
    } else {
      firePrism(t, target, lvl, center);
    }
  }
}

function fireSpire(t, target, lvl, center) {
  audio.shootSpire();
  state.projectiles.push({
    kind: 'spire', x: center.x, y: center.y, target: target,
    speed: 900, color: TOWER_DEFS.spire.color, dmg: effectiveDmg(lvl.dmg)
  });
}

function fireVolt(t, target, lvl, center) {
  audio.shootVolt();
  state.projectiles.push({
    kind: 'volt', x: center.x, y: center.y, target: target,
    speed: 1100, color: TOWER_DEFS.volt.color, dmg: effectiveDmg(lvl.dmg), jumps: lvl.jumps, boom: lvl.boom
  });
}

function firePrism(t, target, lvl, center) {
  audio.shootPrism();
  state.projectiles.push({
    kind: 'prism', x: center.x, y: center.y,
    tx: target.pos.x, ty: target.pos.y,
    progress: 0, dur: 0.28,
    color: TOWER_DEFS.prism.color, dmg: effectiveDmg(lvl.dmg), radius: lvl.radius * cellSize,
    slow: lvl.slow, slowDur: lvl.slowDur
  });
}

export function damageEnemy(e, dmg) {
  e.hp -= dmg;
  audio.hit();
  if (e.hp <= 0) {
    killEnemy(e);
  }
}

// Jump spark: the same hit on the enemies nearest to the one it struck.
function jumpSpark(from, x, y, p) {
  var near = state.enemies.filter(function (e) { return e !== from; })
    .map(function (e) { return { e: e, d: Math.hypot(e.pos.x - x, e.pos.y - y) }; })
    .filter(function (n) { return n.d <= JUMP_RADIUS * cellSize; })
    .sort(function (a, b) { return a.d - b.d; }).slice(0, p.jumps);
  near.forEach(function (n) {
    var at = drawnAt(n.e);
    spawnBurst(at.x, at.y, p.color, 2);
    damageEnemy(n.e, p.dmg);
  });
}

// Bomb spark: a Bomber it stops goes off among its own, and leaves the towers alone.
function turnBomb(bomber) {
  var x = bomber.pos.x, y = bomber.pos.y, r = BOMBER_EXPLOSION_RADIUS * cellSize;
  audio.explosion();
  spawnBlast(x, y, r);
  state.enemies.filter(function (e) { return Math.hypot(e.pos.x - x, e.pos.y - y) <= r; })
    .forEach(function (e) { damageEnemy(e, bomber.maxHp * 0.6); });
}

export function killEnemy(e) {
  var idx = state.enemies.indexOf(e);
  if (idx === -1) return;
  state.enemies.splice(idx, 1);
  state.gold += killReward(state.wave);
  state.killedThisRun += 1;
  var at = drawnAt(e);
  spawnBurst(at.x, at.y, skinOf(e.tier), 10);
  audio.death();
  updateHud();
}

// A weaker frost never thaws a deeper one that is still working.
function slowEnemy(e, p) {
  var factor = 1 - p.slow;
  if (state.time < e.slowUntil && e.slowFactor < factor) return;
  e.slowUntil = state.time + p.slowDur;
  e.slowFactor = factor;
}

export function updateProjectiles(dt) {
  for (var i = state.projectiles.length - 1; i >= 0; i--) {
    var p = state.projectiles[i];
    if (p.kind !== 'prism') {
      if (!p.target || state.enemies.indexOf(p.target) === -1) { state.projectiles.splice(i, 1); continue; }
      var aim = drawnAt(p.target);
      var dx = aim.x - p.x, dy = aim.y - p.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      var step = p.speed * dt;
      if (dist <= step) {
        var struck = p.target, sx = struck.pos.x, sy = struck.pos.y;
        state.projectiles.splice(i, 1);
        damageEnemy(struck, p.dmg);
        if (p.jumps) jumpSpark(struck, sx, sy, p);
        if (p.boom && struck.kind === 'bomber' && struck.hp <= 0) turnBomb(struck);
      } else {
        p.x += (dx / dist) * step; p.y += (dy / dist) * step;
      }
    } else {
      p.progress += dt / p.dur;
      if (p.progress >= 1) {
        spawnFrost(p.tx, p.ty, p.radius);
        for (var j = state.enemies.length - 1; j >= 0; j--) {
          var e = state.enemies[j];
          var edx = e.pos.x - p.tx, edy = e.pos.y - p.ty;
          if (edx * edx + edy * edy <= p.radius * p.radius) {
            damageEnemy(e, p.dmg);
            if (state.enemies.indexOf(e) !== -1) slowEnemy(e, p);
          }
        }
        state.projectiles.splice(i, 1);
      } else {
        p.x = p.x + (p.tx - p.x) * dt / (p.dur * (1 - p.progress + 0.0001));
        p.y = p.y + (p.ty - p.y) * dt / (p.dur * (1 - p.progress + 0.0001));
      }
    }
  }
}

// ------------------------------------------------------------------
// Particles
// ------------------------------------------------------------------
export function spawnBurst(x, y, color, count) {
  for (var i = 0; i < count; i++) {
    var ang = Math.random() * Math.PI * 2;
    var spd = 40 + Math.random() * 90;
    state.particles.push({
      x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
      life: 0.4 + Math.random() * 0.3, age: 0, color: color, size: 2 + Math.random() * 2.5
    });
  }
  dropOldest(state.particles, MAX_PARTICLES);
}
// The oldest effects are the most faded, so they are the ones to go.
function dropOldest(list, max) { if (list.length > max) list.splice(0, list.length - max); }
export function updateParticles(dt) {
  for (var i = state.particles.length - 1; i >= 0; i--) {
    var p = state.particles[i];
    p.age += dt;
    if (p.age >= p.life) { state.particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.94; p.vy *= 0.94;
  }
}

// Brief radius-flash on a Bomber detonation — a fast-expanding, fading ring showing
// which towers were in range of the blast.
export function spawnBlast(x, y, radiusPx) {
  state.blasts.push({ x: x, y: y, radius: radiusPx, life: 0.35, age: 0 });
  dropOldest(state.blasts, MAX_BLASTS);
}

// Where a Frost Prism's shot lands, the floor turns faintly violet. A Prism
// fires about once a second, so a patch outlasts the gap and the next shot
// nearby renews it: steady ground under fire, instead of a circle that blinks.
var FROST_LIFE = 1.8, FROST_FADE = 0.6, FROST_IN = 0.25;
export function spawnFrost(x, y, radiusPx) {
  for (var i = 0; i < state.frost.length; i++) {
    var f = state.frost[i];
    if (Math.hypot(f.x - x, f.y - y) > cellSize) continue;
    f.left = FROST_LIFE;
    f.radius = Math.max(f.radius, radiusPx);
    return;
  }
  state.frost.push({ x: x, y: y, radius: radiusPx, age: 0, left: FROST_LIFE });
  dropOldest(state.frost, MAX_BLASTS);
}
export function updateFrost(dt) {
  for (var i = state.frost.length - 1; i >= 0; i--) {
    var f = state.frost[i];
    f.age += dt;
    f.left -= dt;
    if (f.left <= 0) state.frost.splice(i, 1);
  }
}
export function updateBlasts(dt) {
  for (var i = state.blasts.length - 1; i >= 0; i--) {
    var b = state.blasts[i];
    b.age += dt;
    if (b.age >= b.life) state.blasts.splice(i, 1);
  }
}

// ------------------------------------------------------------------
// Waves
// ------------------------------------------------------------------
export function startWave() {
  if (state.phase !== 'build') return;
  state.phase = 'wave';
  state.enemiesToSpawn = waveEnemyCount(state.wave);
  state.leaked = 0;
  state.spawnTimer = 0;
  audio.waveStart();
  if (waveReachedHook) waveReachedHook(state.wave);
  updateHud();
}

export function updateSpawning(dt) {
  if (state.phase !== 'wave') return;
  if (state.enemiesToSpawn > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy();
      state.enemiesToSpawn -= 1;
      state.spawnTimer = waveSpawnInterval(state.wave);
    }
  } else if (state.enemies.length === 0) {
    endWave();
    updateHud();
  }
}

export function starWord(n) { return n + (n === 1 ? ' star' : ' stars'); }

// Stars are kept from the moment they are earned, so leaving a run never loses them.
function payStars(wave) {
  var due = essenceReward(wave, state.killedThisRun) - state.starsPaid;
  if (due <= 0) return 0;
  state.starsPaid += due;
  meta.essence += due;
  saveMeta();
  return due;
}

// Too many through and the wave doesn't count: no gold, and it comes again.
function endWave() {
  state.phase = 'build';
  var total = waveEnemyCount(state.wave);
  if (!waveHeld(state.leaked, total)) {
    showToast((state.leaked === total ? 'They all' : state.leaked + ' of ' + total) + ' got through. Stop at least half to pass wave ' + state.wave + '.', 5000);
    audio.reject();
    return;
  }
  var bonus = waveClearBonus(state.wave);
  state.gold += bonus;
  var stars = payStars(state.wave + 1);
  // Until something has been bought, say where the stars go.
  var tell = canBuyUpgrade() && !essenceSpent();
  showToast('Wave ' + state.wave + (state.leaked ? ' passed, ' + state.leaked + ' got through. ' : ' cleared! ') + bonus + ' gold' +
    (stars ? ', ' + starWord(stars) : '') + (tell ? '. Pause to spend your stars.' : ''), tell ? 5000 : 2600);
  audio.waveClear();
  globalThis.KamekoSeason?.report('mazeWarden', { wave: 1, cleared: state.wave });
  state.wave += 1;
}

// ------------------------------------------------------------------
// Rendering
// ------------------------------------------------------------------
export var look = NIGHT;
export function setLook(night) {
  look = night ? NIGHT : DAY;
  sprites = {};
}

export function draw() {
  var ctx = dom.ctx;
  var w = cellSize * COLS, h = cellSize * ROWS;
  ctx.fillStyle = look.floor;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = look.floor2;
  for (var r = 0; r < ROWS; r++) {
    for (var c = r % 2; c < COLS; c += 2) ctx.fillRect(c * cellSize, r * cellSize, cellSize, cellSize);
  }
  for (var fi = 0; fi < state.frost.length; fi++) drawFrost(state.frost[fi]);
  drawPath();
  stampAt('gate', SPAWN, 1.1, drawGate);
  var weak = state.coreHp / metaStartCoreHp() <= 0.4;
  stampAt(weak ? 'core-weak' : 'core', CORE, 1.1, function (c) { paintCore(c, weak); });
  drawHum();
  for (var key in state.towers) drawTower(state.towers[key]);
  drawSelected();
  drawGhost();
  // projectiles
  for (var pi = 0; pi < state.projectiles.length; pi++) drawProjectile(state.projectiles[pi]);
  // enemies
  for (var ei = 0; ei < state.enemies.length; ei++) drawEnemy(state.enemies[ei]);
  // particles
  for (var qi = 0; qi < state.particles.length; qi++) drawParticle(state.particles[qi]);
  // bomber detonation flashes
  for (var bi = 0; bi < state.blasts.length; bi++) drawBlast(state.blasts[bi]);
}

// Nothing on the board moves or glows by itself: motion means something just
// happened. Glows are the dearest thing a canvas draws, so each look is drawn
// once, kept, and stamped from then on.
var sprites = {};
function stamp(key, x, y, cells, scale, paint) { // cells: how wide, glow included
  var size = cellSize * cells;
  var img = sprites[key];
  if (!img) {
    img = sprites[key] = document.createElement('canvas');
    img.width = img.height = Math.ceil(size * dpr);
    var c = img.getContext('2d');
    c.scale(dpr, dpr);
    c.translate(img.width / dpr / 2, img.height / dpr / 2);
    c.scale(cellSize, cellSize);
    paint(c);
  }
  // On whole pixels it is copied as it is, which is quicker than resampling.
  var s = img.width / dpr * scale;
  var left = Math.round((x - s / 2) * dpr) / dpr, top = Math.round((y - s / 2) * dpr) / dpr;
  dom.ctx.drawImage(img, left, top, s, s);
}

// A surprise nobody is told about: between waves the core answers a tap with a note of a
// little tune and a ring. All five notes are the find.
var HUM_MS = 700, hum = { at: -Infinity, note: 0 };
function humBack() {
  hum = { at: performance.now(), note: performance.now() - hum.at < 3000 ? hum.note + 1 : 0 };
  audio.hum[hum.note % audio.hum.length]();
  if (hum.note === audio.hum.length - 1) globalThis.KamekoFinds?.found('maze-hum');
}
function drawHum() {
  var t = (performance.now() - hum.at) / HUM_MS;
  if (t >= 1) return;
  var ctx = dom.ctx, p = cellCenterPx(CORE.col, CORE.row);
  ctx.save();
  ctx.globalAlpha = 1 - t;
  ctx.strokeStyle = look === NIGHT ? '#6ff5d0' : '#0b7a68';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, cellSize * (0.5 + t * 0.9), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function stampAt(key, cell, cells, paint) {
  var p = cellCenterPx(cell.col, cell.row);
  stamp(key, p.x, p.y, cells, 1, paint);
}

// Where the enemies will walk: always in view while you build, and under the
// finger as it would be with the tower you're about to place.
function drawPath() {
  var ghost = state.ghost;
  if (state.phase !== 'build' && !ghost) return;
  var field = state.distField;
  if (ghost && ghost.ok) field = ghost.field;
  var path = pathFrom(field), ctx = dom.ctx;
  ctx.fillStyle = look.dot;
  for (var i = 1; i < path.length; i++) {
    var a = cellCenterPx(path[i - 1].col, path[i - 1].row), b = cellCenterPx(path[i].col, path[i].row);
    [0.25, 0.75].forEach(function (t) {
      ctx.beginPath();
      ctx.arc(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, cellSize * 0.065, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

function drawRange(cell, range, color) {
  var ctx = dom.ctx, p = cellCenterPx(cell.col, cell.row);
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, range * cellSize, 0, Math.PI * 2);
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.stroke();
  ctx.restore();
}

function drawSelected() {
  var cell = state.selectedCell, t = cell && towerAt(cell.col, cell.row);
  if (!t) return;
  drawRange(cell, towerStats(t).range, look.ring);
  dom.ctx.strokeStyle = '#ff9a4d';
  dom.ctx.lineWidth = 3;
  dom.ctx.strokeRect(cell.col * cellSize + 1.5, cell.row * cellSize + 1.5, cellSize - 3, cellSize - 3);
}

// The tower you're about to place.
function drawGhost() {
  var g = state.ghost;
  if (!g) return;
  var p = cellCenterPx(g.col, g.row), ctx = dom.ctx;
  drawRange(g, TOWER_DEFS[state.pick].levels[0].range, g.ok ? look.ring : look.bad);
  ctx.save();
  ctx.globalAlpha = g.ok ? 0.8 : 0.45;
  stamp(state.pick + '0-0', p.x, p.y, 1.1, 1, function (c) { paintTower(c, state.pick, 0, 0); });
  ctx.restore();
  if (!g.ok) {
    ctx.strokeStyle = look.bad;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    var s = cellSize * 0.3;
    ctx.beginPath(); ctx.moveTo(p.x - s, p.y - s); ctx.lineTo(p.x + s, p.y + s); ctx.moveTo(p.x + s, p.y - s); ctx.lineTo(p.x - s, p.y + s); ctx.stroke();
    ctx.lineCap = 'butt';
  }
}

function drawFrost(f) {
  var ctx = dom.ctx;
  ctx.fillStyle = 'rgba(111,245,208,' + 0.2 * Math.min(1, f.age / FROST_IN, f.left / FROST_FADE) + ')';
  ctx.beginPath(); ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2); ctx.fill();
}

// How much bigger a tower is drawn right now: it jumps when it fires and
// settles at once. Volt Coil fires over four times a second, so it barely moves.
var KICK_S = 0.16;
function towerKick(t) {
  var since = t.firedAt === undefined ? KICK_S : state.time - t.firedAt;
  return 1 + (t.defKey === 'volt' ? 0.05 : 0.16) * Math.max(0, 1 - since / KICK_S);
}

function drawTower(t) {
  var p = cellCenterPx(t.col, t.row);
  // Damage shows in four steps, darker and cracked, with a bar.
  var hurt = t.maxHp ? 1 - Math.max(0, t.hp) / t.maxHp : 0;
  var worn = Math.ceil(hurt * 4) / 4;
  stamp(t.defKey + t.level + (t.power || '') + '-' + worn, p.x, p.y, 1.1, towerKick(t), function (c) { paintTower(c, t.defKey, t.level, worn, t.power); });
  if (hurt > 0) drawBar(p.x, p.y - cellSize * 0.42, cellSize * 0.7, 1 - hurt);
}

function drawBar(x, y, w, frac) {
  var ctx = dom.ctx, h = Math.max(5, cellSize * 0.12);
  ctx.fillStyle = '#3a1030';
  ctx.beginPath(); ctx.roundRect(x - w / 2 - 1.5, y - h / 2 - 1.5, w + 3, h + 3, h); ctx.fill();
  ctx.fillStyle = frac > 0.4 ? '#6ff5d0' : '#ff8570';
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, Math.max(h, w * frac), h, h); ctx.fill();
}

function drawProjectile(p) {
  var ctx = dom.ctx;
  ctx.save();
  ctx.fillStyle = ctx.strokeStyle = p.kind === 'prism' ? '#a5d9fa' : p.kind === 'volt' ? '#ffd166' : '#fff6e6';
  if (p.kind === 'volt') {
    // A short crooked spark pointing at its target.
    var aim = drawnAt(p.target);
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(aim.y - p.y, aim.x - p.x));
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, 0); ctx.lineTo(-6, -4); ctx.lineTo(-4, 4); ctx.lineTo(4, 0);
    ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(p.x, p.y, cellSize * (p.kind === 'prism' ? 0.12 : 0.085), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a1030'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.restore();
}

function drawEnemy(e) {
  var ctx = dom.ctx;
  var isBomber = e.kind === 'bomber';
  var at = drawnAt(e);
  var tier = Math.min(e.tier, 3);
  var r = cellSize * 0.34;
  stamp(e.kind + tier, at.x, at.y, 1.1, 1, function (c) { if (isBomber) drawBomber(c); else drawGrunt(c, tier); });
  if (state.time < e.slowUntil) { // frozen feet
    ctx.strokeStyle = '#58b1f0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(at.x, at.y, r, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  }
  if (isBomber) {
    // The fuse: a ring that fills until it goes off.
    var burnt = 1 - Math.max(0, e.fuse) / e.fuseMax;
    ctx.strokeStyle = '#ff5570';
    ctx.lineWidth = 3 + burnt * 2;
    ctx.beginPath(); ctx.arc(at.x, at.y, r + 3, -Math.PI / 2, -Math.PI / 2 + burnt * Math.PI * 2); ctx.stroke();
  }
  var frac = Math.max(0, e.hp / e.maxHp);
  if (frac < 1) drawBar(at.x, at.y - cellSize * 0.42, cellSize * 0.56, frac);
}

function drawParticle(p) {
  var ctx = dom.ctx;
  var frac = 1 - p.age / p.life;
  ctx.save();
  ctx.globalAlpha = Math.max(0, frac);
  ctx.fillStyle = p.color;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBlast(b) {
  var ctx = dom.ctx;
  var frac = b.age / b.life;
  var rad = b.radius * (0.4 + frac * 0.6);
  ctx.save();
  ctx.globalAlpha = Math.max(0, 0.6 * (1 - frac));
  ctx.strokeStyle = '#ff5570';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(b.x, b.y, rad, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,154,77,' + (0.25 * (1 - frac)) + ')';
  ctx.beginPath(); ctx.arc(b.x, b.y, rad, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------
// HUD
// ------------------------------------------------------------------
// Markup is only written when it changes, so nothing is swapped under a finger.
function put(el, html) { if (el.shown !== html) { el.shown = html; el.innerHTML = html; } }

export function updateSpeedBtn() {
  dom.speedBtn.textContent = currentSpeed() + '×';
  dom.speedBtn.setAttribute('aria-label', 'Speed ' + currentSpeed() + ' times');
}

export function updateHud() {
  var best = bestWave(), building = state.phase === 'build';
  dom.goldVal.textContent = state.gold;
  dom.hpVal.textContent = state.coreHp;
  dom.hpStat.classList.toggle('low', state.coreHp / metaStartCoreHp() <= 0.4);
  dom.waveVal.textContent = state.wave;
  dom.startWaveBtn.hidden = !building;
  dom.waveProgress.hidden = building;
  if (building) {
    put(dom.startWaveBtn, '<b>Start wave ' + state.wave + '</b>' + (best > 0 ? '<small>Best ' + best + '</small>' : ''));
  } else {
    var total = waveEnemyCount(state.wave);
    var remaining = state.enemies.length + state.enemiesToSpawn;
    dom.waveProgressInner.style.width = Math.min(100, Math.max(0, total - remaining) / total * 100) + '%';
    dom.waveStatusText.textContent = remaining + ' left';
  }
  // Until the first tower stands, say how to build one.
  var none = !Object.keys(state.towers).length;
  dom.startWaveBtn.classList.toggle('main', !none);
  dom.hint.hidden = !none || state.phase === 'gameover';
  updateTray();
}

// ------------------------------------------------------------------
// Toast
// ------------------------------------------------------------------
var toastTimer = null;
export function showToast(msg, ms) {
  dom.toastEl.textContent = msg;
  dom.toastEl.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { dom.toastEl.classList.remove('show'); }, ms || 1600);
}

// ------------------------------------------------------------------
// Tray: the towers to pick from, or the one you tapped
// ------------------------------------------------------------------
export function renderTray() {
  dom.cards.innerHTML = '';
  ['spire', 'prism', 'volt'].forEach(function (key) {
    var def = TOWER_DEFS[key], card = document.createElement('button');
    card.className = 'tcard';
    card.dataset.tower = key;
    card.innerHTML = picture(key) + '<span class="tname">' + def.name.split(' ')[0] + '</span><span class="tcost"></span>';
    card.addEventListener('click', function () { pickTower(key); });
    dom.cards.appendChild(card);
  });
  updateTray();
}

function locked(key) { return key === 'volt' && meta.thirdTower <= 0; }
export function towerCost(key) { return effectiveCost(TOWER_DEFS[key].levels[0].cost, true); }

function pickTower(key) {
  if (locked(key)) { openMirror(false); return; }
  state.pick = key;
  showToast(TOWER_DEFS[key].desc);
  updateTray();
}

function updateTray() {
  Array.prototype.forEach.call(dom.cards.children, function (card) {
    var key = card.dataset.tower, shut = locked(key), cost = towerCost(key);
    card.classList.toggle('picked', state.pick === key);
    card.setAttribute('aria-pressed', String(state.pick === key));
    card.classList.toggle('dim', shut || state.gold < cost);
    put(card.lastElementChild, shut ? picture('lock') + 'Unlock' : picture('coin') + cost);
  });
  var cell = state.selectedCell, t = cell && towerAt(cell.col, cell.row);
  dom.towerPanel.hidden = !t;
  dom.cards.hidden = !!t;
  if (!t) return;
  var def = TOWER_DEFS[t.defKey], next = def.levels[t.level + 1], power = powerOf(t);
  var choosing = !next && !power && !selling;
  var hit = function (lvl) { return Math.round(effectiveDmg(lvl.dmg) * 10) / 10; };
  put(dom.towerInfo, choosing ? '<b>Pick a power</b><small>' + picture('coin') + powerCost() + '</small>' :
    '<b>' + def.name + '</b><small>' + (power ? power.name : 'Level ' + (t.level + 1)) + '</small>');
  dom.sellBtn.hidden = selling;
  dom.sellYesBtn.hidden = dom.sellNoBtn.hidden = !selling;
  dom.upgradeBtn.hidden = selling || choosing;
  dom.powerBtns.forEach(function (btn, i) {
    var p = def.powers[i];
    btn.hidden = !choosing;
    btn.disabled = state.gold < powerCost();
    put(btn, '<b>' + p.name + '</b><small>' + p.desc + '</small>');
  });
  if (selling) put(dom.sellYesBtn, 'Sell ' + picture('coin') + '+' + Math.round(t.spent * SELL_REFUND_RATIO));
  dom.upgradeBtn.disabled = !next || state.gold < effectiveCost(next.cost);
  put(dom.upgradeBtn, next ? '<b>Upgrade ' + picture('coin') + effectiveCost(next.cost) + '</b><small>Hits for ' + hit(def.levels[t.level]) + ' → ' + hit(next) + '</small>' :
    power ? '<b>Top level</b><small>' + power.desc + '</small>' : '');
}

// Selling takes two taps, the second in another place: Yev kept selling by accident.
var selling = false;
export function askSell(on) { selling = on; updateTray(); }

export function closeTower() {
  state.selectedCell = null;
  askSell(false);
}
// The powers appear where Upgrade was, so a quick second tap must not buy one.
var upgradedAt = -Infinity;
export function upgradeSelected() {
  var cell = state.selectedCell;
  if (cell && upgradeTower(cell.col, cell.row)) upgradedAt = performance.now();
}
export function powerSelected(i) {
  var cell = state.selectedCell, t = cell && towerAt(cell.col, cell.row);
  if (t && performance.now() - upgradedAt > 500) givePower(cell.col, cell.row, TOWER_DEFS[t.defKey].powers[i].key);
}
export function sellSelected() {
  var cell = state.selectedCell;
  if (!cell || !selling) return;
  closeTower();
  sellTower(cell.col, cell.row);
}

// ------------------------------------------------------------------
// Input
// ------------------------------------------------------------------
// Press a square to see the tower, its reach and the new path; slide to move it;
// let go to build, or let go off the board to change your mind.
function cellAt(clientX, clientY) {
  var rect = dom.canvas.getBoundingClientRect();
  var col = Math.floor((clientX - rect.left) / cellSize), row = Math.floor((clientY - rect.top) / cellSize);
  return inBounds(col, row) ? { col: col, row: row } : null;
}

function ghostAt(cell) {
  if (!cell || isSpecialCell(cell.col, cell.row) || towerAt(cell.col, cell.row)) return null;
  var ghost = { col: cell.col, row: cell.row, why: '' };
  if (state.gold < towerCost(state.pick)) ghost.why = 'You need ' + towerCost(state.pick) + ' gold for this one';
  else if (wouldSeal(cell.col, cell.row)) ghost.why = 'Leave them a way through';
  ghost.ok = !ghost.why;
  if (ghost.ok) {
    var towers = Object.assign({}, state.towers);
    towers[cellKey(cell.col, cell.row)] = true;
    ghost.field = computeDistField(towers);
  }
  return ghost;
}

var pressing = null;
export function boardDown(id, x, y) {
  if (state.paused || state.phase === 'gameover' || pressing !== null) return;
  pressing = id;
  boardMove(id, x, y);
}
export function boardMove(id, x, y) {
  if (id !== pressing) return;
  var cell = cellAt(x, y), g = state.ghost;
  if (g && cell && g.col === cell.col && g.row === cell.row) return;
  state.ghost = ghostAt(cell);
}
export function boardCancel(id) {
  if (id !== pressing) return;
  pressing = null;
  state.ghost = null;
}
export function boardUp(id, x, y) {
  if (id !== pressing) return;
  boardCancel(id);
  if (state.paused || state.phase === 'gameover') return;
  var cell = cellAt(x, y);
  if (cell && cell.col === CORE.col && cell.row === CORE.row && state.phase === 'build') humBack();
  if (!cell || isSpecialCell(cell.col, cell.row)) { closeTower(); return; }
  if (towerAt(cell.col, cell.row)) { state.selectedCell = cell; askSell(false); return; }
  // With a tower open, a tap on the floor only puts it away.
  if (state.selectedCell) { closeTower(); return; }
  var ghost = ghostAt(cell); // the wave moves on while you hold, so look again
  if (ghost.ok) { placeTower(cell.col, cell.row, state.pick); return; }
  showToast(ghost.why);
  audio.reject();
}

export function tryStartWave() {
  if (!Object.keys(state.towers).length) { showToast('Build a tower first: tap any square'); audio.reject(); return; }
  startWave();
}

// ------------------------------------------------------------------
// Pause / overlays
// ------------------------------------------------------------------
var mirrorOpenedFromGameOver = false, mirrorWasPaused = false;

export function pauseGame() {
  if (state.phase === 'gameover' || state.paused) return;
  state.paused = true;
  showStarsToSpend();
  dom.pauseOverlay.classList.add('show');
}
function showStarsToSpend() { put(dom.mirrorBtn, 'Upgrades' + (meta.essence ? ' ' + picture('essence') + meta.essence : '')); }
export function resumeGame() {
  state.paused = false;
  dom.pauseOverlay.classList.remove('show');
}

// Help opens the card directly — no intermediate pauseOverlay screen underneath it.
// Tracks whether the run was actually live so closing only resumes if it was.
var helpWasRunning = false;
export function openHelp() {
  helpWasRunning = state.phase !== 'gameover' && !state.paused;
  if (helpWasRunning) state.paused = true;
  dom.howtoOverlay.classList.add('show');
}
export function closeHelp() {
  dom.howtoOverlay.classList.remove('show');
  if (helpWasRunning) state.paused = false;
  helpWasRunning = false;
}
// Iteration 1 auto-paused on blur/hidden/pagehide (Flow Glider precedent). Q8 feedback:
// the run should keep going in the background — pause only via the explicit ⏸ button
// or opening a menu (help/Mirror), never implicitly on focus loss.

export function handleSpeedBtnClick() {
  cycleSpeedIndex();
  updateSpeedBtn();
}

export function renderMirrorNodes() {
  dom.mirrorEssenceEl.textContent = meta.essence + '';
  dom.mirrorNodesEl.innerHTML = '';
  for (var key in META_NODES) {
    var node = META_NODES[key];
    var rank = meta[key];
    var row = document.createElement('div');
    row.className = 'mirrorNode';
    var pips = '';
    for (var i = 0; i < node.maxRank; i++) pips += '<span class="mnPip' + (i < rank ? ' filled' : '') + '"></span>';
    var maxed = rank >= node.maxRank;
    var cost = maxed ? null : node.cost[rank];
    var afford = !maxed && meta.essence >= cost;
    var whenLabel = node.when === 'now' ? 'Works now' : 'From your next run';
    row.innerHTML = picture(node.icon) +
      '<span class="mnBody"><span class="mnName">' + node.name +
            (node.maxRank > 1 ? '<span class="mnPips">' + pips + '</span>' : '') + '</span>' +
      '<span class="mnDesc">' + node.desc + '. ' + whenLabel + '.</span></span>' +
      '<button class="btn main mnBuy" ' + (maxed || !afford ? 'disabled' : '') + '>' + (maxed ? 'Full' : picture('essence') + cost) + '</button>';
    if (!maxed) {
      row.querySelector('.mnBuy').addEventListener('click', function (k, c) {
        return function () {
          if (meta.essence < c || meta[k] >= META_NODES[k].maxRank) return;
          meta.essence -= c;
          meta[k] += 1;
          saveMeta();
          renderMirrorNodes();
          updateTray();
        };
      }(key, cost));
    }
    dom.mirrorNodesEl.appendChild(row);
  }
}
export function openMirror(fromGameOver) {
  mirrorOpenedFromGameOver = !!fromGameOver;
  mirrorWasPaused = state.paused;
  if (fromGameOver) { dom.gameoverOverlay.classList.remove('show'); } else { state.paused = true; }
  renderMirrorNodes();
  dom.mirrorOverlay.classList.add('show');
}
export function closeMirror() {
  dom.mirrorOverlay.classList.remove('show');
  showStarsToSpend();
  if (mirrorOpenedFromGameOver) { dom.gameoverOverlay.classList.add('show'); } else { state.paused = mirrorWasPaused; }
}

// main.js keeps the best wave in localStorage. It is saved as each wave starts,
// so a run that is left unfinished still counts.
var waveReachedHook = null, bestWave = function () { return 0; };
export function setBestWave(hooks) { waveReachedHook = hooks.reached; bestWave = hooks.best; }
var bestBeforeRun = 0;

export function triggerGameOver() {
  state.phase = 'gameover';
  globalThis.KamekoSeason?.report('mazeWarden', { run: 1 });
  audio.gameover();
  payStars(state.wave);
  dom.goWave.textContent = state.wave;
  var record = bestBeforeRun > 0 && state.wave > bestBeforeRun;
  dom.goBest.textContent = record ? 'New best! It was wave ' + bestBeforeRun : 'Your best: wave ' + bestWave();
  dom.goStats.textContent = 'You stopped ' + state.killedThisRun + (state.killedThisRun === 1 ? ' enemy' : ' enemies');
  dom.goEssence.innerHTML = picture('essence') + '<span>' + starWord(state.starsPaid) + ' this run, ' + meta.essence + ' to spend</span>';
  dom.gameoverOverlay.classList.add('show');
}

// ------------------------------------------------------------------
// Main loop
// ------------------------------------------------------------------
var lastT = null;
export function loop(ts) {
  requestAnimationFrame(loop);
  if (lastT === null) lastT = ts;
  var dt = Math.min((ts - lastT) / 1000, 0.05) * currentSpeed();
  lastT = ts;
  if (state.paused || state.phase === 'gameover') { draw(); return; }
  state.time += dt;
  updateSpawning(dt);
  updateEnemies(dt);
  if (state.phase === 'gameover') { draw(); return; }
  updateBombers(dt);
  updateTowers(dt);
  updateProjectiles(dt);
  updateParticles(dt);
  updateBlasts(dt);
  updateFrost(dt);
  draw();
}

export function resetGame() {
  resetState();
  selling = false;
  bestBeforeRun = bestWave();
  rebuildDistField();
  updateHud();
  lastT = null;
}
