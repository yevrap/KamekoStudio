// Black Hole in One — all rendering (canvas) and DOM chrome.
// Owns the letterbox transform: the fixed 100×170 course is scaled to fit the
// canvas and centered; view.ox/oy are the world-unit margins around it.
'use strict';

import {
    WORLD_W as W, COURSE_H, COMET_R, CAPTURE_R, DT, MAX_DRAG, MAX_LAUNCH, MIN_SHOT,
    LIFTOFF_T, LIFTOFF_MIN, ZOOM_LERP, fitZoom, rand, fmtDiff,
    upgradeCost, tankMaxFuel, siphonGain, sensorChunkRadius, ITEMS, STICK_R_PX,
    moonPosition, ORBIT_MIN_GAP, ORBIT_MAX_GAP, LS_KEYS, hitTestMapTargets, mapBounds,
    overviewAvailable, overviewTransform, overviewToWorld, worldToOverview,
    GLOSSARY_OBJECTS, GLOSSARY_MECHANICS, PLANET_R_MIN, PLANET_R_MAX,
} from './constants.js';
import { S, world, comet, markGlossarySeen } from './state.js';
import * as art from './art.js';
import { picture, powerColor } from './art.js';
import { stepBody } from './physics.js';
import * as explore from './explore.js';
import * as editor from './editor.js';
import { setMuted, isMuted, sfx } from './sfx.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export const view = { scale: 1, dpr: 1, ox: 0, oy: 0, vw: W, vh: COURSE_H, zoom: 1 };
export const camera = { x: 50, y: 85 };

/* ============================== ZOOM (STAB-2) ============================== */

// The world-span the view should try to frame right now: the orbit diameter while
// orbiting, or a large planet you're resting/aiming on. 0 = nothing special → no
// zoom. Golf's bodies are small enough that fitZoom() always returns 1 here.
function focusSpan() {
    if (world.orbit) return 2 * world.orbit.radius + 2 * COMET_R;
    const b = comet.rest && comet.rest.b;
    if (b && b.type === 'planet' && (S.phase === 'rest' || S.phase === 'aiming')) {
        return 2 * (b.r + COMET_R) * 1.4;
    }
    return 0;
}

// Golf framing: keep the comet and the hole in view together, so there's always
// something to aim at. When they're too far apart, zoom out a little, then let the
// hole leave first (updateCompass() points at it from the edge).
const GOLF_ZOOM_MIN = 0.72;
const GOLF_ROOM = { x: 0.8, y: 0.66 };   // share of the view the pair may fill; the bar takes the top

function golfZoom() {
    const hole = world.blackHole;
    if (!hole) return 1;
    const fit = Math.min(
        view.vw * GOLF_ROOM.x / Math.max(1, Math.abs(hole.x - comet.x)),
        view.vh * GOLF_ROOM.y / Math.max(1, Math.abs(hole.y - comet.y)));
    return Math.max(GOLF_ZOOM_MIN, Math.min(1, fit));
}

function golfTarget() {
    const hole = world.blackHole;
    if (!hole) return comet;
    const near = (from, to, room) => from + Math.max(-room, Math.min(room, (to - from) / 2));
    return {
        x: near(comet.x, hole.x, view.vw / view.zoom * GOLF_ROOM.x / 2),
        y: near(comet.y, hole.y, view.vh / view.zoom * GOLF_ROOM.y / 2),
    };
}

// The Map Maker on a small map shows the whole course above its toolbar.
const editing = () => S.mode === 'editor' && S.phase === 'edit';
const editorFitsAll = () => editing() && !overviewAvailable(world.mapSizeKey);
function editorView() {
    const { w, h } = mapBounds(world.mapSizeKey);
    const bar = document.getElementById('editorBar').offsetHeight / view.scale;
    const top = 60 / view.scale;
    const zoom = Math.min(1, view.vw / w, (view.vh - bar - top) / h);
    return { zoom, x: w / 2, y: h / 2 + (bar - top) / 2 / zoom };
}

export function updateCamera(dt) {
    if (S.phase === 'aiming') return;   // the view holds still under the finger
    const k = Math.min(1, dt * 4);
    const to = editorFitsAll() ? editorView() : editing() ? comet : golfTarget();
    camera.x += (to.x - camera.x) * k;
    camera.y += (to.y - camera.y) * k;
}

export function snapCamera() {
    view.zoom = golfZoom();
    Object.assign(camera, { x: golfTarget().x, y: golfTarget().y });
}

function zoomTarget() {
    if (S.mode === 'explore') return fitZoom(focusSpan(), Math.min(view.vw, view.vh));
    if (editorFitsAll()) return editorView().zoom;
    return editing() ? 1 : golfZoom();
}

// Smoothly ease view.zoom toward the current target each frame (call from the loop).
export function updateZoom(dt) {
    if (S.phase === 'aiming') return;
    const target = zoomTarget();
    const k = Math.min(1, dt * ZOOM_LERP);
    view.zoom += (target - view.zoom) * k;
    if (Math.abs(view.zoom - target) < 0.001) view.zoom = target;
}

// ---- Thruster floating-stick fade (INV-3b) -----------------------------------
// Eases the ring/nub's opacity in/out over ~0.12s so a quick tap doesn't strobe
// (a tap releases well before alpha reaches 1, so it never even flashes at full
// opacity). lastStickPos is cached so the fade-OUT after release still has a
// point to draw at, even though explore.stick itself goes null immediately.
let stickAlpha = 0;
let lastStickPos = null;

export function stepStick(dt) {
    if (explore.stick) lastStickPos = explore.stick;
    const active = S.mode === 'explore' && !!S.inventory.thruster?.enabled && !!explore.stick;
    const target = active ? 1 : 0;
    stickAlpha += (target - stickAlpha) * Math.min(1, dt / 0.12);
    if (Math.abs(stickAlpha - target) < 0.01) stickAlpha = target;
}

let sky = [];
let particles = [];

/* ============================== VIEW / RESIZE ============================== */

export function resize() {
    const cw = canvas.clientWidth, chh = canvas.clientHeight;
    if (cw <= 0 || chh <= 0) return;
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cw * view.dpr);
    canvas.height = Math.round(chh * view.dpr);
    // Base scale on physical inches approx, or fixed relative to mobile height.
    // 170 units is a good height. Let's fix scale so 170 units = mobile screen height.
    // Or just pick a fixed scale: e.g. 100 units = 375px wide.
    view.scale = Math.min(cw / 100, chh / 170); // this keeps the same size as before but expands the viewport
    if (cw > 500) { view.scale = chh / 170; } // on wide screens, lock vertical scale
    
    view.vw = cw / view.scale;
    view.vh = chh / view.scale;
    view.ox = 0; // No letterbox
    view.oy = 0;
    sky = art.paintSky(canvas.width, canvas.height);
    explore.setViewScale(view.scale);
}

export function toWorld(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    // Invert the render transform, including the STAB-2 zoom about the screen centre,
    // so aiming stays accurate while zoomed out.
    const cx = view.vw / 2, cy = view.vh / 2;
    const vx = cx + (sx / view.scale - cx) / view.zoom;
    const vy = cy + (sy / view.scale - cy) / view.zoom;
    if (S.mode === 'explore') {
        return [vx - (view.vw / 2 - explore.camera.x), vy - (view.vh / 2 - explore.camera.y)];
    }
    return [vx - (view.vw / 2 - camera.x), vy - (view.vh / 2 - camera.y)];
}

// View units (screen-anchored: canvas-relative CSS px ÷ view.scale) — stops short
// of toWorld()'s camera translate and STAB-2 zoom, which is exactly why the
// Thruster's floating stick (INV-3b) uses this instead: a stick anchored in world
// coordinates would slide out from under the player's thumb as the camera follows
// the comet and the zoom eases.
export function toView(e) {
    const rect = canvas.getBoundingClientRect();
    return [(e.clientX - rect.left) / view.scale, (e.clientY - rect.top) / view.scale];
}

/* ============================== PARTICLES ============================== */

export function burst(x, y, n, color, speed) {
    for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2), sp = rand(0.2, 1) * speed;
        particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                         life: rand(0.4, 0.9), max: 0.9, color, size: rand(0.3, 0.8) });
    }
}

export function stepParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.985; p.vy *= 0.985;
    }
    const bh = world.blackHole;
    if (!bh && particles.some(p => p.spiral)) particles = particles.filter(p => !p.spiral); // their black hole is gone (TD-009)
    if (bh && Math.random() < 0.09) {
        const a = rand(0, Math.PI * 2), r = bh.r * rand(2.4, 3.4);
        particles.push({ x: bh.x + Math.cos(a) * r, y: bh.y + Math.sin(a) * r,
                         spiral: { a, r, w: rand(2.5, 4) }, life: 1.1, max: 1.1,
                         color: '#ffd166', size: rand(0.25, 0.45) });
    }
    for (const p of particles) {
        if (!p.spiral) continue;
        const t = 1 - p.life / p.max;
        p.spiral.a += p.spiral.w * dt / (0.3 + p.spiral.r * 0.02);
        const r = p.spiral.r * (1 - t);
        p.x = bh.x + Math.cos(p.spiral.a) * r;
        p.y = bh.y + Math.sin(p.spiral.a) * r;
    }
}

// A surprise nobody is told about: now and then a star falls across the sky, and a tap near
// it catches it. Placed on the screen (view units), behind everything in the game.
const STAR_FALLS = 2.8, STAR_REACH = 11;
let star = null, nextStar = rand(25, 50);
export function fallingStar() { star = { t: 0, x: rand(0.05, 0.35) * view.vw, y: rand(0.12, 0.3) * view.vh, vx: view.vw * 0.2, vy: view.vh * 0.055 }; }
export function stepStar(dt) {
    if (star && (star.t += dt) > STAR_FALLS) star = null;
    if (star || editing() || (nextStar -= dt) > 0) return;
    nextStar = rand(45, 90);
    fallingStar();
}
export const starAt = () => star && [star.x + star.vx * star.t, star.y + star.vy * star.t];
/** True when a press at this event caught it. That press aims nothing. */
export function catchStar(e) {
    const at = starAt(), [x, y] = toView(e);
    if (!at || Math.hypot(at[0] - x, at[1] - y) > STAR_REACH) return false;
    star = null;
    const [wx, wy] = toWorld(e);
    burst(wx, wy, 26, '#ffd166', 26);
    burst(wx, wy, 12, '#ffffff', 16);
    sfx.wish();
    globalThis.KamekoFinds?.found('blackHole-star');
    return true;
}
function drawStar() {
    const [x, y] = starAt(), show = Math.min(1, star.t * 4, (STAR_FALLS - star.t) * 2), long = Math.hypot(star.vx, star.vy);
    const tx = x - star.vx / long * 15, ty = y - star.vy / long * 15;
    const tail = ctx.createLinearGradient(x, y, tx, ty);
    tail.addColorStop(0, 'rgba(255, 233, 168, 0.9)');
    tail.addColorStop(1, 'rgba(255, 233, 168, 0)');
    ctx.save();
    ctx.globalAlpha = show;
    ctx.strokeStyle = tail; ctx.lineWidth = 0.9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, 0.9, 0, 7); ctx.fill();
    ctx.restore();
}

export function clearParticles() { particles = []; }

/* ============================== RENDER ============================== */

export function render(drag) {
    updateCompass();
    updateTownShop();
    ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, 0, 0);
    const cam = S.mode === 'explore' ? explore.camera : camera;
    art.drawSky(ctx, sky, view.vw, view.vh, cam.x, cam.y);

    if (star) drawStar();

    // World layer — apply the STAB-2 temporary zoom-out about the screen centre.
    ctx.save();
    ctx.translate(view.vw / 2, view.vh / 2);
    ctx.scale(view.zoom, view.zoom);
    ctx.translate(-view.vw / 2, -view.vh / 2);
    ctx.translate(view.vw / 2 - cam.x, view.vh / 2 - cam.y);

    // GOLF-8 (2026-07-20): the dashed course-edge line (Golf Mode Catch-Up,
    // 2026-07-19) is gone — Yev's follow-up explicitly didn't want a visible
    // marker, just the felt experience of gravity reasserting itself past
    // OB_MARGIN (see gameplay.js's applyReturnPull()).

    // ORB-1: while flying with Orbit Magnet ON, every planet/black hole gets a
    // faint dashed capture-band ring — "these will catch you." Gated on mode +
    // phase + item so golf and item-OFF Explore never draw it.
    const showCaptureRings = S.mode === 'explore' && S.phase === 'flight' && S.inventory.orbitMagnet?.enabled;
    const halfW = view.vw / 2 / view.zoom, halfH = view.vh / 2 / view.zoom;
    const seen = (b, reach) => Math.abs(b.x - cam.x) < halfW + reach && Math.abs(b.y - cam.y) < halfH + reach;
    for (const b of world.bodies) {
        if (!seen(b, b.r * 5 + 20)) continue;
        if (S.mode === 'explore' && b.stardustRing) drawGuideRing(b, b.stardustRing.radius, '#ffd166');
        if (S.mode === 'explore' && b.fuelRing) drawGuideRing(b, b.fuelRing.radius, '#6ff5d0');
        if (b.type === 'planet') art.drawPlanet(ctx, b, b.moon && moonPosition(b.x, b.y, b.moon, S.time));
        else if (b.type === 'pulsar') art.drawPulsar(ctx, b, S.time);
        else if (b.type === 'mine') art.drawMine(ctx, b);
        else if (b.type === 'trap') art.drawTrap(ctx, b, S.time);
        else if (b.type === 'blackhole') art.drawBlackHole(ctx, b, b.r * 0.3, S.time, false);
        else art.drawTee(ctx, b, S.mode === 'explore');
        if (showCaptureRings && (b.type === 'planet' || b.type === 'blackhole' || b.type === 'tee')) drawCaptureRing(b);
        if (b === editor.getSelected() && editing()) drawGuideRing(b, b.r + 2.5, '#ff9a4d', 1);
    }
    if (world.blackHole) art.drawBlackHole(ctx, world.blackHole, CAPTURE_R, S.time, true);
    if (world.orbit) drawOrbitRing();

    for (const p of world.pickups || []) if (seen(p, 6)) art.drawPickup(ctx, p, S.time);
    for (const a of world.asteroids || []) art.drawAsteroid(ctx, a);

    if (S.phase === 'aiming' && drag) drawAim(drag);
    art.drawTail(ctx, world.trail);

    for (const p of particles) {
        ctx.globalAlpha = Math.min(1, Math.max(p.life / p.max, 0) * 1.6);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (S.phase !== 'result' && !editing()) drawComet();
    if (S.phase !== 'aiming') world.tapLabel = null;   // a finger is down: keep it, the press may be on the label
    for (const b of world.bodies) if (b.type === 'planet' || b.type === 'tee' || b.type === 'blackhole') drawPlanetLabel(b);

    ctx.restore();

    // Drawn AFTER the world restore above: transform is back to setTransform(dpr·scale)
    // with no camera translate and no STAB-2 zoom — exactly the screen-anchored view-unit
    // space the floating stick wants (INV-3b), so the ring stays glued under the thumb.
    drawThrusterStick();
}

function drawPlanetLabel(b) {
    const isOrbited = S.phase === 'orbit' && world.orbit && world.orbit.b === b;
    if (S.mode !== 'explore' || !S.inventory.orbitMagnet?.enabled || (!b.tapped && !isOrbited)) return;
    
    // Persistent on-planet label (Q5): MAP-2 style two-tap confirm chrome
    let txt = '';
    let yOffset = 0;
    if (S.phase === 'rest' && comet.rest && comet.rest.b === b) {
        txt = 'Tap to orbit';
        yOffset = -b.r - COMET_R - 10;
    } else if (S.phase === 'orbit' && world.orbit && world.orbit.b === b) {
        txt = b.type === 'blackhole' ? 'Tap to go to Town' : 'Tap to land';
        yOffset = -world.orbit.radius - 15;
    } else {
        return;
    }

    ctx.save();
    ctx.translate(b.x, b.y + yOffset); // positioned just above the comet/orbit
    
    ctx.scale(1 / view.zoom, 1 / view.zoom);   // stays readable when the view pulls back
    ctx.font = `700 ${15 / view.scale}px system-ui, sans-serif`;
    const w = ctx.measureText(txt).width + 24 / view.scale, h = 34 / view.scale;
    // It looks like a button, so explore.handleTap() takes a tap on it: at least 44px high.
    world.tapLabel = { b, x: b.x, y: b.y + yOffset, w: w / view.zoom, h: 48 / view.scale / view.zoom };
    ctx.fillStyle = '#211650';
    ctx.strokeStyle = '#6ff5d0';
    ctx.lineWidth = 2 / view.scale;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 12 / view.scale);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f1edff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, 0, 0.3);
    ctx.restore();
}

// ORB-4: a guide line through a ring of pickups, so it reads as a ring from afar.
function drawGuideRing(b, radius, color, alpha = 0.4) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.45;
    ctx.beginPath(); ctx.arc(b.x, b.y, radius, 0, 7); ctx.stroke();
    ctx.globalAlpha = 1;
}

// The orbit the comet is riding (BH-4): flick to break away.
function drawOrbitRing() {
    const o = world.orbit;
    ctx.setLineDash([1.6, 1.6]);
    drawGuideRing(o.b, o.radius, '#6ff5d0', 0.75);
    ctx.setLineDash([]);
}

// ORB-1: while flying with the Orbit Magnet on, "these will catch you".
function drawCaptureRing(b) {
    ctx.setLineDash([1.2, 2.2]);
    drawGuideRing(b, b.r + COMET_R + (ORBIT_MIN_GAP + ORBIT_MAX_GAP) / 2, '#6ff5d0', 0.35);
    ctx.setLineDash([]);
}

// A mint ring closes in on the comet when it's yours to flick.
function drawComet() {
    if (S.phase === 'rest' || S.phase === 'orbit') {
        const p = (S.time * 0.8) % 1;
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.8;
        ctx.strokeStyle = '#6ff5d0';
        ctx.lineWidth = 0.5;
        ctx.beginPath(); ctx.arc(comet.x, comet.y, COMET_R + 4.2 - p * 2.6, 0, 7); ctx.stroke();
        ctx.globalAlpha = 1;
    }
    art.drawComet(ctx, comet.x, comet.y);
}

function drawAim(drag) {
    const dx = drag.sx - drag.cx, dy = drag.sy - drag.cy;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const pow = Math.min(len / MAX_DRAG, 1);
    const speed = pow * MAX_LAUNCH;

    // short honest preview — same integrator, ~0.55s ahead (questionnaire Q2: right as is).
    // The flick is an impulse ADDED to current velocity: 0 at rest (unchanged tee
    // preview), the orbital velocity when flicking out of an orbit (BH-4).
    if (speed >= MIN_SHOT) {
        const ghost = { x: comet.x, y: comet.y,
                        vx: comet.vx + dx / len * speed, vy: comet.vy + dy / len * speed };
        // Honest preview of the STAB-1 liftoff grace: if this flick will take off
        // from a planet surface, damp that planet's pull the same way stepFlight will.
        const liftBody = (!world.orbit && comet.rest && comet.rest.b && comet.rest.b.type === 'planet')
            ? comet.rest.b : null;
        let liftT = liftBody ? LIFTOFF_T : 0;
        ctx.fillStyle = '#ffe3b8';
        let alive = true;
        for (let i = 0; i < 132 && alive; i++) {
            let damp = null;
            if (liftT > 0) {
                liftT = Math.max(0, liftT - DT);
                const k = 1 - liftT / LIFTOFF_T;
                damp = { body: liftBody, factor: LIFTOFF_MIN + (1 - LIFTOFF_MIN) * k };
            }
            const r = stepBody(ghost, DT, world.bodies, world.blackHole, damp);
            if (r) alive = false;
            if (i % 11 === 5) {
                ctx.globalAlpha = 1 - i / 170;
                ctx.beginPath(); ctx.arc(ghost.x, ghost.y, 0.75 - i / 400, 0, 7); ctx.fill();
            }
        }
        ctx.globalAlpha = 1;
    }

    // the pull behind the comet and the arrow ahead of it, one color for the power
    const ux = dx / len, uy = dy / len;
    const reach = 5 + pow * 13, color = powerColor(pow);
    const tx = comet.x + ux * reach, ty = comet.y + uy * reach;
    const a = Math.atan2(uy, ux), wing = 3.4;
    const arrow = () => {
        ctx.beginPath();
        ctx.moveTo(comet.x + ux * (COMET_R + 1), comet.y + uy * (COMET_R + 1));
        ctx.lineTo(tx, ty);
        for (const s of [-0.6, 0.6]) {
            ctx.moveTo(tx, ty);
            ctx.lineTo(tx - Math.cos(a + s) * wing, ty - Math.sin(a + s) * wing);
        }
        ctx.stroke();
    };
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#3a1030'; ctx.lineWidth = 2.1; arrow();
    ctx.strokeStyle = color; ctx.lineWidth = 1.2; arrow();
    ctx.setLineDash([0.1, 1.8]);
    ctx.beginPath();
    ctx.moveTo(comet.x - ux * (COMET_R + 1.4), comet.y - uy * (COMET_R + 1.4));
    ctx.lineTo(comet.x - ux * (COMET_R + 1.4 + pow * 14), comet.y - uy * (COMET_R + 1.4 + pow * 14));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineCap = 'butt';
}

// Floating thrust stick (INV-3b, T5/T9/T10): a translucent ring at the touch origin
// plus a nub at the current point, tinted green→gold→red by throttle like drawAim()'s
// power ramp above. No aim arrow or trajectory preview here — T10 says the trail is
// enough, and drawAim() itself never runs while the Thruster replaces the flick (see
// main.js's canAim gating).
function drawThrusterStick() {
    if (stickAlpha <= 0.01 || !lastStickPos) return;
    const { ox, oy, cx, cy } = lastStickPos;
    const dx = cx - ox, dy = cy - oy;
    const d = Math.hypot(dx, dy);
    const throttle = d > 0 ? explore.stickThrottle(d * view.scale) : 0;
    const ringR = STICK_R_PX / view.scale; // fixed CSS-px radius regardless of view.scale
    const clamped = Math.min(d, ringR);
    const ang = Math.atan2(dy, dx);
    const nubX = d > 0 ? ox + Math.cos(ang) * clamped : ox;
    const nubY = d > 0 ? oy + Math.sin(ang) * clamped : oy;
    const color = powerColor(throttle);

    ctx.save();
    ctx.globalAlpha = stickAlpha * 0.6;
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.arc(ox, oy, ringR, 0, 7); ctx.stroke();

    ctx.globalAlpha = stickAlpha * 0.9;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(nubX, nubY, ringR * 0.32, 0, 7); ctx.fill();
    ctx.restore();
}

/* ============================== DOM CHROME ============================== */

let toastTimer = null;
export function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1700);
}

// chip(null) hides; chip(labelObj, subText) shows.
export function chip(lab, sub) {
    const el = document.getElementById('chip');
    if (!lab) { el.classList.remove('show'); return; }
    const big = el.querySelector('.big');
    big.textContent = lab.label;
    big.classList.toggle('ace', lab.ace);
    el.querySelector('.sub').textContent = sub;
    el.classList.add('show');
}

function setFuelBar(id, f) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.width = Math.max(0, f) + '%';
    el.classList.toggle('low', f <= 40 && f > 15);
    el.classList.toggle('critical', f <= 15);
}

function getRegionName(x, y) {
    const d = Math.hypot(x - 50, y - 85);
    if (d < 300) return 'The Shallows';
    if (d < 1000) return 'Asteroid Belt';
    if (d < 2500) return 'Outer Rim';
    return 'Deep Space';
}

export function updateBar() {
    if (S.mode === 'editor') {
        // MM-16: the Overview control only has something to offer on a large map —
        // on golf-scale the 1:1 view already shows the whole course, so hide rather
        // than show a no-op button.
        const btn = document.getElementById('ed-overview');
        if (btn) btn.classList.toggle('hidden', !overviewAvailable(world.mapSizeKey));

        // MM-15: the selected-planet property panel (size stepper + refuel toggle).
        // 1:1 edit view only — sizing is a fine-adjustment op, not an overview one.
        const sel = editor.getSelected();
        const panel = document.getElementById('ed-selected');
        if (panel) {
            const show = !!(sel && sel.type === 'planet' && S.phase === 'edit' && !overviewOpen);
            panel.classList.toggle('hidden', !show);
            if (show) {
                document.getElementById('ed-size-val').textContent = (Math.round(sel.r * 10) / 10) + '';
                document.getElementById('ed-size-dec').disabled = sel.r <= PLANET_R_MIN;
                document.getElementById('ed-size-inc').disabled = sel.r >= PLANET_R_MAX;
                const refuelBtn = document.getElementById('ed-refuel-toggle');
                refuelBtn.classList.toggle('active', !!sel.refuelStation);
                refuelBtn.textContent = sel.refuelStation ? 'Refuels ✓' : 'Refuels';
            }
        }
        return;
    }
    if (S.mode === 'explore') {
        setFuelBar('exploreFuelBar', explore.fuel);
        document.getElementById('exploreStardust').textContent = S.stardust;
        document.getElementById('exploreCoords').textContent = `${Math.round(comet.x)}, ${Math.round(comet.y)}`;
        document.getElementById('exploreRegion').textContent = getRegionName(comet.x, comet.y);
        return;
    }
    if (S.mode === 'endless' || S.mode === 'custom') {
        // FUEL-7: custom play unhides the same #endlessFuelBar but was never
        // told to move it — the stardust HUD stays endless-only, unchanged.
        setFuelBar('endlessFuelBar', S.fuel);
    }
    document.getElementById('endlessStardust').textContent = S.stardust;
    // MM-13: a custom or shared map says so where the hole number goes.
    document.getElementById('holeNo').textContent = S.mode === 'endless' ? 'Hole ' + S.hole : S.mode === 'custom' ? 'Custom map' : '';
    document.getElementById('parLbl').textContent = 'Par ' + S.par;
    document.getElementById('parLbl').classList.toggle('hidden', S.mode !== 'endless');
    document.getElementById('total').parentElement.classList.toggle('hidden', S.mode !== 'endless');
    document.getElementById('strokes').textContent = S.strokes;
    const tot = document.getElementById('total');
    tot.textContent = fmtDiff(S.totalDiff);
    tot.classList.toggle('under', S.totalDiff < 0);
    tot.classList.toggle('over', S.totalDiff > 0);
}

export function showScorecard(result, best, isNewBest) {
    const el = document.getElementById('scorecard');
    document.getElementById('sc-total').textContent = fmtDiff(result.total);
    document.getElementById('sc-total').className = result.total < 0 ? 'under' : (result.total > 0 ? 'over' : '');
    document.getElementById('sc-best').textContent = isNewBest
        ? 'New best round!'
        : (best === null ? '' : `Best round: ${fmtDiff(best)}`);
    const hops = result.card.filter(h => h.hopped).length;
    document.getElementById('sc-hops').textContent = hops > 0 ? `${hops} planet-hop hole${hops === 1 ? '' : 's'}` : '';
    const grid = document.getElementById('sc-grid');
    grid.innerHTML = result.card.map(h => {
        const d = h.strokes - h.par;
        const cls = d < 0 ? 'under' : (d > 0 ? 'over' : '');
        return `<div class="sc-cell"><div class="sc-h">${h.hole}</div>` +
               `<div class="sc-s ${cls}">${h.strokes}</div>` +
               `<div class="sc-p">par ${h.par}${h.hopped ? ' · hop' : ''}</div></div>`;
    }).join('');
    el.classList.remove('hidden');
}

// FUEL-9/GOLF-7: non-blocking replacement for the old modal survival game-over —
// a small dismissible card, Golf/Endless only (Explore/Custom have no round to
// summarize, so they get only the glow-pulse restart button + toast, wired in
// main.js's frame loop).
export function showRoundOverSummary(level) {
    document.getElementById('roundOverPanel').classList.remove('hidden');
    document.getElementById('ro-hole').textContent = 'Hole ' + level;
}

export function hideRoundOverSummary() {
    document.getElementById('roundOverPanel').classList.add('hidden');
}

export function hideScorecard() {
    document.getElementById('scorecard').classList.add('hidden');
}

/* ============================== OW-9: zoom-out star map (fog-of-war) ============================== */
// A snapshot overlay, not a per-frame render loop: showStarMap() pauses the run
// (reusing the settingsOpened/settingsClosed contract shared/settings.js documents
// as generic "game should pause"/"game should resume" events, already wired in
// main.js) so nothing moves while the map is open — one renderStarMap() call at
// open time stays accurate for as long as it's up.

let starMapOpen = false;

// MAP-2: fast travel. `mapTargets` is the screen-space hit list the last
// renderStarMap() call produced (Town + discovered black holes only — stations are
// informational, not travel targets); `selectedTarget` drives the two-tap confirm
// (first tap selects, second tap or the Go button travels).
let mapTargets = [];
let selectedTarget = null;

export function showStarMap() {
    if (starMapOpen) return;
    starMapOpen = true;
    selectedTarget = null;
    document.getElementById('starMap').classList.remove('hidden');
    window.dispatchEvent(new Event('settingsOpened'));
    renderStarMap();
}

export function hideStarMap() {
    if (!starMapOpen) return;
    starMapOpen = false;
    selectedTarget = null;
    document.getElementById('starMap').classList.add('hidden');
    window.dispatchEvent(new Event('settingsClosed'));
}

export function toggleStarMap() {
    if (starMapOpen) hideStarMap(); else showStarMap();
}

function travelToTarget(t) {
    hideStarMap();
    if (t.kind === 'town') explore.arriveAtTown();
    else explore.travelToBlackHole(t.id, t.wx, t.wy);
}

// Canvas tap handler (screen-space CSS px, same coordinate system renderStarMap()
// draws in). A tap that misses every target deselects. A tap on the currently
// selected target travels; any other tap (including a different target) selects it —
// this is the "no accidental warps" guard the build plan calls for.
export function handleStarMapTap(mx, my) {
    const hit = hitTestMapTargets(mx, my, mapTargets);
    if (!hit) {
        selectedTarget = null;
        renderStarMap();
        return;
    }
    if (selectedTarget && selectedTarget.id === hit.id) {
        travelToTarget(hit);
        return;
    }
    selectedTarget = hit;
    renderStarMap();
}

// Wired to the #sm-travel-go button — same action as a confirming second tap.
export function confirmStarMapTravel() {
    if (selectedTarget) travelToTarget(selectedTarget);
}

function updateStarMapPrompt() {
    const el = document.getElementById('sm-travel');
    if (!el) return;
    if (!selectedTarget) { el.classList.add('hidden'); return; }
    el.querySelector('.sm-travel-label').textContent = `Travel to ${selectedTarget.kind === 'town' ? 'Town' : 'this black hole'}?`;
    el.classList.remove('hidden');
}

function renderStarMap() {
    const cv = document.getElementById('starMapCanvas');
    if (!cv) return;
    const cw = cv.clientWidth, ch = cv.clientHeight;
    if (cw <= 0 || ch <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
    const sctx = cv.getContext('2d');
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.fillStyle = '#180f38';
    sctx.fillRect(0, 0, cw, ch);

    // MAP-2: rebuilt fresh on every render — this IS the render, so any target
    // whose position moved or discovery state changed (e.g. a chunk loaded between
    // opens) is never stale by construction.
    mapTargets = [];
    const MIN_HIT_R = 22; // CSS px — minimum touch target, per the build plan

    // Grid spans the full bounded sector (OW-2's SECTOR_LIMIT) plus a chunk of
    // margin, in chunk units — same floor(x/CHUNK_SIZE) math as explore.js.
    const radius = Math.ceil(explore.SECTOR_LIMIT / explore.CHUNK_SIZE) + 1;
    const cells = radius * 2 + 1;
    const cell = Math.min(cw, ch) / cells;
    const ox = (cw - cell * cells) / 2;
    const oy = (ch - cell * cells) / 2;

    for (let gx = -radius; gx <= radius; gx++) {
        for (let gy = -radius; gy <= radius; gy++) {
            const discovered = explore.discoveredChunks.has(gx + '_' + gy);
            sctx.fillStyle = discovered ? '#4a3390' : '#211650';
            sctx.fillRect(ox + (gx + radius) * cell, oy + (gy + radius) * cell, Math.max(1, cell - 1), Math.max(1, cell - 1));
        }
    }

    // MAP-1: landmarks (black holes + refuel stations) on every discovered chunk.
    // Cached per-open in a plain Map, keyed by chunk, so a future interactive
    // re-render (MAP-3's pan/zoom) doesn't re-derive the same seeded body list on
    // every frame — this call site is still snapshot/once-per-open today, the
    // cache just makes that guarantee cheap to keep once re-renders exist.
    const landmarkCache = new Map();
    for (const key of explore.discoveredChunks) {
        const [gx, gy] = key.split('_').map(Number);
        if (Math.abs(gx) > radius || Math.abs(gy) > radius) continue;
        let landmarks = landmarkCache.get(key);
        if (!landmarks) {
            landmarks = explore.chunkLandmarks(gx, gy, explore.worldSeed);
            landmarkCache.set(key, landmarks);
        }
        for (const lm of landmarks) {
            // Sub-cell position from the landmark's actual world coords (not just
            // the cell center) so a chunk with both kinds doesn't draw them stacked.
            const fx = (lm.x - gx * explore.CHUNK_SIZE) / explore.CHUNK_SIZE;
            const fy = (lm.y - gy * explore.CHUNK_SIZE) / explore.CHUNK_SIZE;
            const px = ox + (gx + radius) * cell + fx * cell;
            const py = oy + (gy + radius) * cell + fy * cell;
            if (lm.kind === 'blackhole') {
                const r = Math.max(3.4, cell * 0.3);
                sctx.save();
                sctx.translate(px, py);
                sctx.scale(r / 4, r / 4);
                art.drawBlackHole(sctx, { x: 0, y: 0, r: 4 }, 0.01, 0.6, false);
                sctx.restore();
                // MAP-2: only discovered black holes reach here (this loop only runs
                // over explore.discoveredChunks) — stations stay informational-only,
                // never pushed as a travel target.
                mapTargets.push({ kind: 'blackhole', id: lm.id, x: px, y: py, r: Math.max(MIN_HIT_R, r * 2.4), wx: lm.x, wy: lm.y });
            } else {
                sctx.fillStyle = '#6ff5d0';
                sctx.beginPath(); sctx.arc(px, py, Math.max(2.2, cell * 0.16), 0, 7); sctx.fill();
            }
        }
    }

    // Town — a fixed landmark, always shown regardless of fog (distinct from the
    // "chunks flown through" discovery rule below it).
    const townGX = Math.floor(50 / explore.CHUNK_SIZE);
    const townGY = Math.floor(85 / explore.CHUNK_SIZE);
    const townPX = ox + (townGX + radius) * cell + cell / 2;
    const townPY = oy + (townGY + radius) * cell + cell / 2;
    const townR = Math.max(6, cell * 0.4);
    sctx.save();
    sctx.translate(townPX, townPY);
    sctx.scale(townR * 0.42, townR * 0.42);
    art.drawTee(sctx, { x: 0, y: 0, r: 3.4 }, true);
    sctx.restore();
    mapTargets.push({ kind: 'town', id: 'town', x: townPX, y: townPY, r: Math.max(MIN_HIT_R, townR) });

    // Comet — a snapshot of where you were the moment the map was opened (the run
    // is paused for as long as it stays up, so this never goes stale).
    const cometGX = Math.floor(comet.x / explore.CHUNK_SIZE);
    const cometGY = Math.floor(comet.y / explore.CHUNK_SIZE);
    if (Math.abs(cometGX) <= radius && Math.abs(cometGY) <= radius) {
        sctx.fillStyle = '#fff6e6';
        sctx.strokeStyle = '#ff9a4d';
        sctx.lineWidth = 3;
        sctx.beginPath();
        sctx.arc(ox + (cometGX + radius) * cell + cell / 2, oy + (cometGY + radius) * cell + cell / 2, Math.max(4, cell * 0.22), 0, 7);
        sctx.stroke();
        sctx.fill();
    }

    // MAP-2: selection highlight — re-find the freshly-rebuilt target matching the
    // previously selected id/kind (not the stale object itself, in case its screen
    // position moved between renders) so re-selecting after a redraw still rings
    // the right spot.
    if (selectedTarget) {
        const current = mapTargets.find(t => t.kind === selectedTarget.kind && t.id === selectedTarget.id);
        if (current) {
            selectedTarget = current;
            sctx.strokeStyle = '#6ff5d0';
            sctx.lineWidth = 2;
            sctx.setLineDash([5, 4]);
            sctx.beginPath();
            sctx.arc(current.x, current.y, current.r, 0, 7);
            sctx.stroke();
            sctx.setLineDash([]);
        } else {
            selectedTarget = null; // target vanished (shouldn't happen mid-open, but don't point at nothing)
        }
    }
    updateStarMapPrompt();
}

/* ============================== MM-16: editor overview mode ============================== */
// Full-canvas coarse-placement view for the map editor. Visually similar to
// renderStarMap() (dark bg, fitted-to-container, simplified glyphs) but its own
// function — the data source is world.bodies/world.teeRock/world.blackHole, not
// explore's fog-of-war chunk discovery, and there's no travel/selection state.
// Snapshot-refreshed on open and on every drag tick (not a continuous animation
// loop) — editor 'edit' phase has nothing else moving, same rationale as the star
// map's once-per-open render.

let overviewOpen = false;
// Cached on every render; overviewEventToWorld() uses it to convert the next
// pointer event back to world coords, so a drag always maps through the exact
// transform its own frame was drawn with.
let overviewT = { scale: 1, ox: 0, oy: 0 };


export function showEditorOverview() {
    if (overviewOpen) return;
    if (S.mode !== 'editor' || S.phase !== 'edit' || !overviewAvailable(world.mapSizeKey)) return;
    overviewOpen = true;
    document.getElementById('editorOverview').classList.remove('hidden');
    window.dispatchEvent(new Event('settingsOpened'));
    renderEditorOverview();
}

export function hideEditorOverview() {
    if (!overviewOpen) return;
    overviewOpen = false;
    document.getElementById('editorOverview').classList.add('hidden');
    window.dispatchEvent(new Event('settingsClosed'));
    // MM-15: a planet tapped/moved in overview stays selected — surface its
    // size/refuel panel the instant the 1:1 view is back, no re-tap needed.
    updateBar();
}

// Canvas-relative CSS px → world coords, same contract as toWorld() for the main
// canvas — used by main.js's pointer handlers on #editorOverviewCanvas so they can
// feed editor.js's existing (world-coordinate) pointerDown/Move/Up unchanged.
export function overviewEventToWorld(e) {
    const cv = document.getElementById('editorOverviewCanvas');
    const rect = cv.getBoundingClientRect();
    const p = overviewToWorld(e.clientX - rect.left, e.clientY - rect.top, overviewT);
    return [p.x, p.y];
}

export function renderEditorOverview() {
    const cv = document.getElementById('editorOverviewCanvas');
    if (!cv) return;
    const cw = cv.clientWidth, ch = cv.clientHeight;
    if (cw <= 0 || ch <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
    const octx = cv.getContext('2d');
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.fillStyle = '#180f38';
    octx.fillRect(0, 0, cw, ch);

    const { w, h } = mapBounds(world.mapSizeKey);
    overviewT = overviewTransform(w, h, cw, ch);
    const t = overviewT;

    // Fitted grid, legibility over fidelity — same call as the star map's fog grid.
    const GRID = 20; // world units per line
    octx.strokeStyle = 'rgba(255,255,255,0.07)';
    octx.lineWidth = 1;
    octx.beginPath();
    for (let gx = 0; gx <= w; gx += GRID) {
        const p0 = worldToOverview(gx, 0, t);
        octx.moveTo(p0.x, t.oy); octx.lineTo(p0.x, t.oy + h * t.scale);
    }
    for (let gy = 0; gy <= h; gy += GRID) {
        const p0 = worldToOverview(0, gy, t);
        octx.moveTo(t.ox, p0.y); octx.lineTo(t.ox + w * t.scale, p0.y);
    }
    octx.stroke();
    octx.strokeStyle = 'rgba(255,255,255,0.2)';
    octx.strokeRect(t.ox, t.oy, w * t.scale, h * t.scale);

    // The same pictures as the game, at map scale; small things are drawn larger so
    // they can still be told apart.
    const place = (b, min, draw) => {
        const p = worldToOverview(b.x, b.y, t), k = Math.max(t.scale, min / b.r);
        octx.save();
        octx.translate(p.x, p.y);
        octx.scale(k, k);
        draw({ ...b, x: 0, y: 0 });
        octx.restore();
    };
    for (const b of world.bodies) {
        if (b.type === 'planet') place(b, 5, o => art.drawPlanet(octx, o));
        else if (b.type === 'pulsar') place(b, 5, o => art.drawPulsar(octx, o, 0));
        else if (b.type === 'tee') place(b, 7, o => art.drawTee(octx, o, false));
        else if (b.type === 'trap') place(b, 6, o => art.drawTrap(octx, o, 0));
        else if (b.type === 'mine') place(b, 5, o => art.drawMine(octx, o));
    }
    for (const pk of world.pickups) place(pk, 5, o => art.drawPickup(octx, o, 0));
    if (world.blackHole) place(world.blackHole, 6, o => art.drawBlackHole(octx, o, 0.01, 0.6, true));
}

/* ============================== ☰ MENU TABS (HUD-1/HUD-2) ============================== */
// Settings + Inventory used to be sections in the shared arcade-settings drawer
// (gear icon, cross-game chrome); HUD-1 folded them into this game's own #howto
// overlay as tabs alongside Play. HUD-2 merged the separate Settings/Inventory
// tabs into a single Settings tab — inventory rows still gate on S.mode ===
// 'explore', just as a section within Settings rather than their own tab — and
// gave #howto a fixed-position header (see style.css) so switching tabs never
// visibly moves the tab bar or close button.

let howtoTab = 'play';

function renderHowtoTabs() {
    document.querySelectorAll('#howtoTabs .howto-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === howtoTab);
    });
    document.getElementById('howtoPanelPlay').classList.toggle('hidden', howtoTab !== 'play');
    document.getElementById('howtoPanelSettings').classList.toggle('hidden', howtoTab !== 'settings');
    document.getElementById('howtoPanelGlossary').classList.toggle('hidden', howtoTab !== 'glossary');

    if (howtoTab === 'settings') renderHowtoSettingsPanel();
    else if (howtoTab === 'glossary') renderHowtoGlossaryPanel();
}

export function showHowtoTab(tab) {
    howtoTab = tab;
    renderHowtoTabs();
}

export function isHowtoPlayTab() { return howtoTab === 'play'; }

function renderHowtoSettingsPanel() {
    const panel = document.getElementById('howtoPanelSettings');
    // Inventory is Explore-only, matching the old drawer section's `when` gate —
    // EXCEPT ♾️ Endless Flight (FUEL-9/GOLF-7): it's the one item Golf/Custom's
    // fuel system already gates on (FUEL-10), and the stranded-state rescue this
    // spec asks for ("toggle it on via the ☰ menu, reachable from any mode")
    // has nothing to reach without this. Thruster/Orbit Magnet stay Explore-only
    // per Yev's narrower item-parity answer — they have no Golf/Custom control
    // surface yet (Thruster split out; Orbit Magnet is the separate PARITY-1).
    const items = S.mode === 'explore' ? ITEMS
        : (S.mode === 'endless' || S.mode === 'custom') ? ITEMS.filter(i => i.key === 'endlessFlight')
        : [];
    const row = (label, desc, attrs, on, pic = '') => `
        <label class="row">
            ${pic}
            <span class="row-text">${label}${desc ? `<small>${desc}</small>` : ''}</span>
            <input class="switch" type="checkbox" ${attrs} ${on ? 'checked' : ''}>
        </label>`;
    panel.innerHTML = `
        <div class="card">
            ${row('Sound effects', '', 'id="bhSoundToggle"', !isMuted())}
            ${S.mode === 'explore' ? row('Hold still while aiming', 'The comet waits in mid-air while you line up a push.', 'id="bhFreezeToggle"', S.freezeAim) : ''}
        </div>
        ${items.length ? `<h2>Gear</h2>
        <div class="card">
            ${items.map(i => row(i.label, i.desc, `data-item="${i.key}"`, S.inventory[i.key]?.enabled, picture(i.key))).join('')}
        </div>` : ''}`;
    panel.querySelector('#bhSoundToggle').addEventListener('change', e => {
        setMuted(!e.target.checked);
        localStorage.setItem(LS_KEYS.muted, String(!e.target.checked));
    });
    panel.querySelector('#bhFreezeToggle')?.addEventListener('change', e => {
        S.freezeAim = e.target.checked;
        localStorage.setItem(LS_KEYS.freezeAim, String(e.target.checked));
    });
    panel.querySelectorAll('input[data-item]').forEach(cb => {
        cb.addEventListener('change', e => {
            const key = e.target.dataset.item;
            S.inventory[key].enabled = e.target.checked;
            localStorage.setItem(LS_KEYS.inventory, JSON.stringify(S.inventory));
            // Endless Flight (INV-1) is a fuel-lock — switching it on tops the tank
            // off immediately rather than waiting for the next drain/pickup event.
            // FUEL-9/GOLF-7: tops off both fuel systems (Explore's own `fuel` var
            // and Golf/Custom's S.fuel) so toggling it back off later never leaves
            // a mid-strand rescue instantly re-stranded.
            if (key === 'endlessFlight' && e.target.checked) {
                explore.refuelFull();
                S.fuel = 100;
                updateBar();
            }
            // MM-18: a modifier counts as "encountered" once actually turned on.
            if (e.target.checked && markGlossarySeen(key)) {
                localStorage.setItem(LS_KEYS.glossarySeen, JSON.stringify(S.glossarySeen));
            }
        });
    });
}

/* ============================== GLOSSARY (MM-18) ============================== */

function glossaryRow(entry) {
    const seen = !!S.glossarySeen[entry.key];
    return `
        <div class="row${seen ? '' : ' unseen'}">
            ${picture(entry.key)}
            <span class="row-text">${entry.label}${seen ? '' : ' <span class="new">Not met yet</span>'}<small>${entry.desc}</small></span>
        </div>`;
}

function renderHowtoGlossaryPanel() {
    const panel = document.getElementById('howtoPanelGlossary');
    const all = [...GLOSSARY_OBJECTS, ...GLOSSARY_MECHANICS, ...ITEMS];
    const seen = all.filter(e => S.glossarySeen[e.key]).length;
    const group = (title, entries) => `<h2>${title}</h2><div class="card">${entries.map(glossaryRow).join('')}</div>`;
    panel.innerHTML = `
        <p>You've met ${seen} of ${all.length}. The rest fill in as you play.</p>
        ${group('Out there', GLOSSARY_OBJECTS)}
        ${group('How things work', GLOSSARY_MECHANICS)}
        ${group('Gear', ITEMS)}`;
}

export function showHowto() {
    document.getElementById('howto').classList.remove('hidden');
    document.getElementById('bar').classList.add('hidden');
    document.getElementById('exploreBar').classList.add('hidden');
    document.getElementById('editorBar').classList.add('hidden');
    document.getElementById('customBar').classList.add('hidden');
    menuOpen = true;
    S.menuOpen = S.phase !== 'menu';   // the game waits behind the menu
    document.getElementById('townShop').classList.add('hidden');
    shopVisible = false;
    howtoTab = 'play'; // the menu always opens on Play
    renderHowtoTabs();
}
export function hideHowto() {
    document.getElementById('howto').classList.add('hidden');
    menuOpen = false;
    S.menuOpen = false;
    if (S.mode === 'explore') document.getElementById('exploreBar').classList.remove('hidden');
    else if (S.mode === 'editor') document.getElementById('editorBar').classList.remove('hidden');
    else if (S.mode === 'custom') {
        document.getElementById('customBar').classList.remove('hidden');
        document.getElementById('bar').classList.remove('hidden');
    }
    else {
        document.getElementById('bar').classList.remove('hidden');
    }
}

// Points from the edge of the screen at the place you're heading for when it's out
// of view: the hole in golf, Town in Explore.
let compassAt = '';
export function updateCompass() {
    const el = document.getElementById('compass');
    const explorer = S.mode === 'explore';
    const goal = explorer ? { x: 50, y: 85 } : world.blackHole;
    const idle = !goal || menuOpen || editing() || S.phase === 'menu' || S.phase === 'result' || S.phase === 'sink' || shopVisible;
    const cam = explorer ? explore.camera : camera;
    const k = view.scale * view.zoom;
    const cw = view.vw * view.scale, ch = view.vh * view.scale;
    const dx = idle ? 0 : (goal.x - cam.x) * k, dy = idle ? 0 : (goal.y - cam.y) * k;
    const x0 = 34, x1 = cw - 34, y0 = 138, y1 = ch - 48;   // clear of the bar and the screen edge
    const gx = cw / 2 + dx, gy = ch / 2 + dy;
    const show = !idle && (gx < 0 || gx > cw || gy < 60 || gy > ch);
    el.classList.toggle('hidden', !show);
    if (!show) return;
    const x = Math.max(x0, Math.min(x1, gx)), y = Math.max(y0, Math.min(y1, gy));
    el.style.transform = `translate(${x}px, ${y}px)`;
    el.querySelector('.compass-pip').style.transform = `rotate(${Math.atan2(gy - y, gx - x)}rad)`;
    const at = explorer ? 'town' : 'hole';
    if (at !== compassAt) {
        compassAt = at;
        el.querySelector('.compass-face').innerHTML = picture(at);
    }
}

/* ============================== TOWN SHOP (EXP-1b) ============================== */
// Only re-rendered on show/hide and right after a purchase — not every frame — so a
// button never gets swapped out from under an in-progress tap.

let shopVisible = false;
// True while the ☰ menu (howto overlay) is open — the shop must stay hidden
// underneath it regardless of atTown(), which only tracks physical location.
let menuOpen = false;
// HUD-3b: true after the player taps #ts-close while still physically at Town —
// atTown() alone can't drive visibility anymore once there's an explicit close
// action. Reset the moment you leave Town so the shop greets you again next visit.
let shopClosedByUser = false;

// One entry per purchasable upgrade. `desc(level, maxed)` renders the current-tier
// (and next-tier, pre-max) blurb — the only part that varies per upgrade's gameplay
// effect. renderTownShop() below maps over this with no per-upgrade markup.
const UPGRADES = [
    {
        key: 'tank',
        label: 'Fuel Tank',
        desc(level, maxed) {
            return maxed
                ? `Max fuel ${tankMaxFuel(level)}`
                : `Max fuel ${tankMaxFuel(level)} → ${tankMaxFuel(level + 1)}`;
        },
    },
    {
        key: 'siphon',
        label: 'Fuel Siphon',
        desc(level, maxed) {
            return maxed
                ? `+${siphonGain(level)} fuel per pickup`
                : `+${siphonGain(level)} → +${siphonGain(level + 1)} fuel per pickup`;
        },
    },
    {
        key: 'sensor',
        label: 'Long-Range Sensor',
        desc(level, maxed) {
            const span = r => r * 2 + 1;
            return maxed
                ? `${span(sensorChunkRadius(level))}×${span(sensorChunkRadius(level))} chunk range`
                : `${span(sensorChunkRadius(level))}×${span(sensorChunkRadius(level))} → ${span(sensorChunkRadius(level + 1))}×${span(sensorChunkRadius(level + 1))} chunk range`;
        },
    },
];

export function updateTownShop() {
    const el = document.getElementById('townShop');
    if (!el) return;
    const atTown = explore.atTown();
    if (!atTown) shopClosedByUser = false; // leaving Town clears the manual close
    const show = atTown && !menuOpen && !shopClosedByUser;
    if (show === shopVisible) return;
    shopVisible = show;
    el.classList.toggle('hidden', !show);
    if (show) {
        renderTownShop();
        if (markGlossarySeen('town')) localStorage.setItem(LS_KEYS.glossarySeen, JSON.stringify(S.glossarySeen));
    }
}

// HUD-3b: explicit ✕ exit, alongside the existing "🛫 Launch" CTA (which leaves by
// physically flying away, so atTown() naturally goes false rather than needing this flag).
export function closeTownShop() {
    shopClosedByUser = true;
    updateTownShop();
}

function renderTownShop() {
    const balEl = document.getElementById('ts-balance');
    if (balEl) balEl.textContent = S.stardust;

    const itemsEl = document.getElementById('ts-items');
    if (!itemsEl) return;

    // OW-3: Return Portal — only shown once a black-hole warp has left a bookmark.
    // Separate id/handler from the generic .ts-buy loop below (data-upgrade-less,
    // so that loop's forEach skips it) rather than routing it through buyUpgrade().
    const row = (pic, name, desc, side) => `
        <div class="row">
            ${picture(pic)}
            <span class="row-text">${name}<small>${desc}</small></span>
            ${side}
        </div>`;
    const returnRow = explore.exploreHome
        ? `<div class="card">${row('warp', 'Return portal', 'Warp back to the black hole you came from', '<button id="ts-return" class="btn main">Go</button>')}</div>` : '';

    const upgradeRows = UPGRADES.map(u => {
        const level = S.upgrades[u.key] || 0;
        const cost = upgradeCost(level);
        const maxed = cost === null;
        return row(u.key, `${u.label} <span class="level">Level ${level}</span>`, u.desc(level, maxed), maxed
            ? '<span class="badge">Full</span>'
            : `<button data-upgrade="${u.key}" class="btn main ts-buy" ${S.stardust < cost ? 'disabled' : ''} aria-label="Buy ${u.label} for ${cost} stardust">${picture('stardust')}${cost}</button>`);
    }).join('');

    // Inventory items (INV-2) are always owned: a read-only list until there's a way to buy them.
    const inventoryRows = ITEMS.map(i => row(i.key, i.label, i.desc, '<span class="badge">Yours</span>')).join('');

    itemsEl.innerHTML = `${returnRow}<h2>Upgrades</h2><div class="card">${upgradeRows}</div>
        <h2>Yours already</h2><div class="card">${inventoryRows}</div>`;

    const returnBtn = itemsEl.querySelector('#ts-return');
    if (returnBtn) returnBtn.addEventListener('click', () => explore.useReturnPortal());

    itemsEl.querySelectorAll('.ts-buy[data-upgrade]').forEach(btn => {
        btn.addEventListener('click', () => {
            if (explore.buyUpgrade(btn.dataset.upgrade)) renderTownShop();
        });
    });
}
