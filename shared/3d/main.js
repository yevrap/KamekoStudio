// Arcade Town: walk around to your own music, and open every game of the arcade from its
// door. In a browser or in VR. Still gray boxes: the art is made by hand later.
// Design: docs/games/music-town/README.md
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { START, SONG, walk, placeAt, doorOf, doorNear, nearestOpen } from './town.js';
import { GAMES } from './games.js';
import { buildWorld, makePerson, makeGameSign, fadeHouses } from './world.js';
import { createMusic } from './music.js';
import { createVR } from './vr.js';
import { createDurakTable } from './durak-table.js';
import { vrSupported } from '../vr/actions.js';

const SPEED = 4.5;             // meters a second
const STICK_REACH = 50;       // pixels
const TAP = 10;               // pixels a tap may drift
const SAVED_SPOT = 'arcadeTown_spot';
const CAMERA = new THREE.Vector3(0, 9.5, 11);

const $ = id => document.getElementById(id);
const canvas = $('town');

function fail(text) {
    $('problem').textContent = text;
    $('problem').hidden = false;
    if (!$('start').hidden) return;
    $('place').textContent = text;
    $('place').classList.add('show');
}

let renderer;
try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch {
    $('enter').disabled = true;
    fail('This browser can’t show 3D pages.');
}
if (renderer) run();

function run() {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;   // nothing that casts a shadow moves
    renderer.shadowMap.needsUpdate = true;

    const { scene, houses } = buildWorld();
    const rig = new THREE.Group();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);
    rig.add(camera);
    scene.add(rig);

    const me = makePerson();
    me.traverse(o => { o.castShadow = false; });
    const shade = new THREE.Mesh(
        new THREE.CircleGeometry(0.34, 24).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.3 }));
    shade.position.y = 0.03;
    me.add(shade);
    scene.add(me);

    const doors = GAMES.map(game => {
        const door = doorOf(game.at);
        const sign = makeGameSign(game, door.sign);
        scene.add(sign);
        return { ...door, game, sign };
    });
    const signs = doors.map(d => d.sign);

    // Coming back from a game, you stand where you left the town.
    const saved = savedSpot();
    const spot = saved ? nearestOpen(saved) : { x: START.x, z: START.z };
    let heading = saved ? saved.heading : 0;          // 0 faces north
    let door = null;          // the door you stand at
    let leaving = null;       // the game to open once VR has ended
    let playing = null;       // the game open over the town
    let entered = false;
    let inVR = false;
    let bob = 0;
    let place = null;

    const music = createMusic(() => fail('Lava Music couldn’t load. Check the connection and reload.'));
    let durakTable = null;    // made when you first sit down at it
    const vr = createVR({ renderer, scene, camera, rig, music, signs, onPlay: () => door && openGame(door.game),
        onSign(sign) {
            const pointed = doors.find(d => d.sign === sign);
            if (pointed === door) openGame(door.game);
            else vr.hopTo(nearestOpen(pointed));
        }
    });

    // ─── Screen ────────────────────────────────────────────────────────────

    function resize() {
        if (inVR || !innerWidth || !innerHeight) return;
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        renderer.setSize(innerWidth, innerHeight, false);
        camera.aspect = innerWidth / innerHeight;
        camera.fov = camera.aspect < 1 ? 50 : 40;
        camera.updateProjectionMatrix();
    }
    addEventListener('resize', resize);
    resize();

    function showPlace(x, z) {
        const now = placeAt(x, z);
        if (now === place) return;
        place = now;
        if (now) {
            $('place').textContent = now.name + (Math.hypot(now.x - SONG.x, now.z - SONG.z) < now.reach ? ' · ' + SONG.title : '');
        }
        $('place').classList.toggle('show', Boolean(now));
        clearTimeout(showPlace.timer);
        showPlace.timer = setTimeout(() => $('place').classList.remove('show'), 3500);
    }

    // ─── Opening a game ────────────────────────────────────────────────────

    function savedSpot() {
        try {
            const s = JSON.parse(sessionStorage.getItem(SAVED_SPOT));
            return s && [s.x, s.z, s.heading].every(Number.isFinite) ? s : null;
        } catch {
            return null;
        }
    }

    // The drawer offers the way back to the town while this is there: see settings.js.
    function openGame(game) {
        sessionStorage.setItem(SAVED_SPOT, JSON.stringify({ x: spot.x, z: spot.z, heading }));
        if (inVR && game.slug === 'durak') {
            sitDown();
        } else if (inVR) {
            leaving = game;
            vr.leave();
        } else if (game.over) {
            openOver(game);
        } else {
            location.href = game.url;
        }
    }

    function sitDown() {
        if (!durakTable) {
            const at = doors.find(d => d.game.slug === 'durak');
            durakTable = createDurakTable(scene, at, () => {
                music.atTable(false);
                vr.stand(nearestOpen(at));
            });
        }
        music.atTable(true);
        vr.sit(durakTable);
    }

    // A card game over the town: the music goes on, and you never leave the table.
    function openOver(game) {
        if (playing) return;
        const frame = document.createElement('iframe');
        frame.title = game.name;
        frame.src = game.url;
        frame.allow = 'autoplay';
        frame.addEventListener('load', () => frame.focus());
        playing = { game, frame };
        keys.clear();
        $('game-title').textContent = game.name;
        $('game-layer').append(frame);
        $('game-layer').hidden = false;
        music.atTable(true);
        music.unlock();
        history.pushState({ over: game.slug }, '');      // the phone's back gesture closes the game
    }

    function closeOver() {
        if (!playing) return;
        playing.frame.remove();
        playing = null;
        $('game-layer').hidden = true;
        music.atTable(false);
        door = null;                                     // shows the new best score
    }

    $('game-close').addEventListener('click', () => history.back());
    addEventListener('popstate', closeOver);

    function showDoor() {
        const now = doorNear(doors, spot.x, spot.z);
        if (now === door) return;
        door = now;
        vr.panel.offer(door && `▶ ${door.game.verb} ${door.game.name}`,
            door && door.game.slug === 'durak' ? 'Sit down at the table' : 'Leaves VR and opens on the screen');
        $('play').hidden = !door;
        if (!door) return;
        $('play').href = door.game.url;
        $('play-name').textContent = `▶ ${door.game.verb} ${door.game.name}`;
        $('play-best').textContent = door.game.best();
    }

    $('play').addEventListener('click', e => {
        e.preventDefault();
        openGame(door.game);
    });

    const ray = new THREE.Raycaster();
    function signAt(x, y) {
        ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera);
        const hit = ray.intersectObjects(signs, false)[0];
        return hit && doors.find(d => d.sign === hit.object);
    }

    // ─── Walking: drag anywhere, or arrow keys / WASD ──────────────────────

    const stick = { id: null, x0: 0, y0: 0, x: 0, y: 0, tap: false };
    let menuOpen = false;
    const keys = new Set();
    const KEYS = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };

    canvas.addEventListener('pointerdown', e => {
        if (!entered || inVR || stick.id !== null) return;
        music.unlock();
        canvas.setPointerCapture(e.pointerId);
        Object.assign(stick, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0, tap: true });
        $('stick').style.left = e.clientX + 'px';
        $('stick').style.top = e.clientY + 'px';
        $('stick-knob').style.transform = '';
        $('stick').hidden = false;
    });
    canvas.addEventListener('pointermove', e => {
        if (e.pointerId !== stick.id) return;
        const dx = e.clientX - stick.x0, dy = e.clientY - stick.y0;
        if (Math.hypot(dx, dy) > TAP) stick.tap = false;
        const pull = Math.max(1, Math.hypot(dx, dy) / STICK_REACH);
        stick.x = dx / pull / STICK_REACH;
        stick.y = dy / pull / STICK_REACH;
        $('stick-knob').style.transform = `translate(${stick.x * STICK_REACH}px, ${stick.y * STICK_REACH}px)`;
    });
    function dropStick(e) {
        if (e && e.pointerId !== stick.id) return;
        Object.assign(stick, { id: null, x: 0, y: 0 });
        $('stick').hidden = true;
    }
    canvas.addEventListener('pointerup', e => {
        const tapped = e.pointerId === stick.id && stick.tap && signAt(e.clientX, e.clientY);
        dropStick(e);
        if (tapped) openGame(tapped.game);
    });
    canvas.addEventListener('pointercancel', dropStick);

    addEventListener('keydown', e => {
        const key = e.key.toLowerCase();
        if (playing) return;
        if (entered && !inVR && !menuOpen && door && (key === 'e' || (key === 'enter' && e.target === document.body))) {
            openGame(door.game);
            return;
        }
        if (!entered || menuOpen || !KEYS[key] || e.metaKey || e.ctrlKey || e.altKey) return;
        e.preventDefault();
        music.unlock();
        keys.add(key);
    });
    addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => { keys.clear(); dropStick(); });

    addEventListener('settingsOpened', () => {
        menuOpen = true;
        keys.clear();
        dropStick();
    });
    addEventListener('settingsClosed', () => { menuOpen = false; });

    function step(dt) {
        let { x, y } = stick;
        for (const key of keys) {
            x += KEYS[key][0];
            y += KEYS[key][1];
        }
        const push = Math.hypot(x, y);
        if (push < 0.15) {
            me.position.y = 0;
            return;
        }
        const pace = SPEED * Math.min(1, push) * dt;
        const next = walk(spot, x / push * pace, y / push * pace);
        const moved = Math.hypot(next.x - spot.x, next.z - spot.z);
        Object.assign(spot, next);
        const goal = Math.atan2(-x, -y);
        heading += Math.atan2(Math.sin(goal - heading), Math.cos(goal - heading)) * Math.min(1, dt * 12);
        bob += moved * 3.5;
        me.position.y = Math.abs(Math.sin(bob)) * 0.06;
    }

    // ─── Frame rate: whether the web is fast enough is what this build must show ──

    const rate = { frames: 0, time: 0, late: 0, all: 0, total: 0 };
    function countFrame(gap) {
        if (gap <= 0 || gap > 1) return;      // put away and picked up again
        rate.frames++;
        rate.time += gap;
        if (inVR) {
            rate.all++;
            rate.total += gap;
            if (gap > 1.5 / 72) rate.late++;
        }
        if (rate.time < 1) return;
        if (!inVR) $('rate').textContent = Math.round(rate.frames / rate.time) + ' fps';
        rate.frames = rate.time = 0;
    }

    // ─── Every frame ───────────────────────────────────────────────────────

    const eye = new THREE.Vector3(), aim = new THREE.Vector3(), chest = new THREE.Vector3();
    const north = new THREE.Vector3(0, 0, -1), up = new THREE.Vector3(0, 1, 0);
    const ear = new THREE.Vector3();
    let last = 0;

    function follow(dt) {
        aim.set(spot.x, 1, spot.z - 1.5);
        eye.set(spot.x, 0, spot.z).add(CAMERA);
        camera.position.lerp(eye, dt ? 1 - Math.exp(-dt * 6) : 1);
        camera.lookAt(aim.x + (camera.position.x - eye.x), aim.y, aim.z + (camera.position.z - eye.z));
    }

    function frame(now, xrFrame) {
        const gap = (now - last) / 1000;
        last = now;
        const dt = Math.min(0.05, Math.max(0, gap));
        if (playing) {
            music.update(dt, ear.set(spot.x, 1.6, spot.z), north, up);
            return;
        }
        countFrame(gap);

        if (inVR) {
            if (vr.update(dt, xrFrame)) {
                const { position, forward, up: crown } = vr.head;
                spot.x = position.x;
                spot.z = position.z;
                heading = Math.atan2(-forward.x, -forward.z);
                music.update(dt, position, forward, crown);
                showDoor();
            }
        } else {
            if (entered) step(dt);
            me.position.x = spot.x;
            me.position.z = spot.z;
            me.rotation.y = heading;
            follow(dt);
            fadeHouses(houses, camera.position, chest.set(spot.x, 1, spot.z), dt);
            music.update(dt, ear.set(spot.x, 1.6, spot.z), north, up);
            if (entered) {
                showPlace(spot.x, spot.z);
                showDoor();
            }
        }
        // Signs turn to face you, so they read from every side.
        const viewer = inVR ? vr.head.position : camera.position;
        for (const sign of signs) {
            sign.rotation.y = Math.atan2(viewer.x - sign.position.x, viewer.z - sign.position.z);
        }
        renderer.render(scene, camera);
    }
    follow(0);
    renderer.setAnimationLoop(frame);

    // ─── Buttons ───────────────────────────────────────────────────────────

    function enterTown() {
        music.unlock();
        entered = true;
        $('start').hidden = true;
        $('hud').hidden = false;
    }
    $('enter').addEventListener('click', enterTown);

    const soundButtons = [$('sound'), $('game-sound')];
    soundButtons.forEach(button => button.addEventListener('click', () => {
        music.setOn(!music.isOn());
        music.unlock();
        showSound();
    }));
    function showSound() {
        for (const button of soundButtons) {
            button.setAttribute('aria-pressed', String(music.isOn()));
            button.textContent = music.isOn() ? '🔊' : '🔇';
        }
    }

    async function enterVR() {
        music.unlock();
        try {
            await vr.enter(spot.x, spot.z, heading, leaveVR, music.hold);
        } catch (err) {
            fail('VR didn’t start: ' + err.message);
            return;
        }
        Object.assign(rate, { frames: 0, time: 0, late: 0, all: 0, total: 0 });
        inVR = true;
        me.visible = false;
        fadeHouses(houses, null, null, 1);
    }

    function leaveVR() {
        inVR = false;
        if (leaving) {
            const game = leaving;
            leaving = null;
            openGame(game);
        }
        me.visible = true;
        // A real step can end up inside a wall; go back to the nearest open ground.
        Object.assign(spot, nearestOpen(spot));
        camera.quaternion.identity();
        camera.zoom = 1;
        resize();
        follow(0);
        music.hold(false);
        if (!playing) music.atTable(false);
        showSound();
        $('start').hidden = false;
        $('hud').hidden = true;
        entered = false;
        if (rate.total > 5) {
            $('vr-result').textContent = `Your VR visit ran at ${(rate.all / rate.total).toFixed(1)} frames a second, ` +
                `with ${(100 * rate.late / rate.all).toFixed(1)}% of them late. The goal is a steady 72.`;
            $('vr-result').hidden = false;
        }
    }

    // Putting the page away stops the song. A headset reports that on its own session.
    document.addEventListener('visibilitychange', () => { if (!inVR) music.hold(document.hidden); });

    const touch = matchMedia('(pointer: coarse)').matches;
    $('how').textContent = touch ? 'Drag anywhere to walk.' : 'Walk with the arrow keys or WASD, or drag with the mouse.';
    vrSupported().then(yes => {
        if (yes) {
            document.querySelectorAll('.vr-button').forEach(button => {
                button.hidden = false;
                button.addEventListener('click', enterVR);
            });
            document.body.classList.add('has-vr');
            $('enter').textContent = 'Walk on this flat screen';
            $('how').textContent = 'Use controllers or your bare hands. A board inside shows you how to move, and Leave VR is on the buttons below your view.';
        } else if (location.protocol === 'https:') {
            // Meta's Web Launch: opens the page in the headset's browser.
            $('send').href = 'https://www.oculus.com/open_url/?url=' + encodeURIComponent(location.origin + location.pathname);
            $('send').hidden = false;
        }
        // Back from a game: straight on. A headset gets its big Enter VR button first.
        if (saved && !yes) enterTown();
    });

    // For tests.
    window.arcadeTown = { spot, doors, table: () => durakTable, music, vr, rig, camera, renderer, state: () => ({ entered, inVR, door: door && door.game.slug, heading, ...rate }) };
}
