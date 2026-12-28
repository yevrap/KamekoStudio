// Any game of the arcade in VR, on a big screen. The game is its own page, open in a frame
// nobody sees; page-picture.js draws it, and page-finger.js turns pointing into touches.
// You sit at the screen the way you sit at the card table, so vr.js treats them alike.
//
// A game with a VR mode of its own can offer window.kamekoVR = { enter(session, back) }.
// Then it is lent the headset (lend.js) and the screen is only its waiting room.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { createPagePicture } from './page-picture.js';
import { createPageFinger } from './page-finger.js';
import { COLOR } from './paint.js';

const PAGE = { w: 1100, h: 700, scale: 1.6 };      // pixels, and how many of the picture's to each
const WIDE = 2.7, AWAY = 1.9;                      // meters
const TALL = WIDE * PAGE.h / PAGE.w;
export const DEEP = -70;                           // the screen's own dark room, far under the town
const EYES = DEEP + 1.6;
const FRAMES = 1 / 40;                             // seconds between two pictures on the screen, at least
const FONT = 'Inter, system-ui, sans-serif';

function drawing(w, h, perMeter) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * perMeter);
    canvas.height = Math.round(h * perMeter);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, transparent: true, fog: false }));
    return { canvas, g: canvas.getContext('2d'), texture, mesh };
}

// A quiet night all round, with a floor to sit over.
export function buildDark() {
    const group = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(18, 24, 16), new THREE.MeshBasicMaterial({ color: 0x120b2c, side: THREE.BackSide, fog: false }));
    const spots = [];
    for (let i = 0; i < 260; i++) {
        const a = i * 2.39996, up = Math.asin((i % 130) / 130 * 0.98);
        spots.push(Math.cos(a) * Math.cos(up) * 17, Math.sin(up) * 17, Math.sin(a) * Math.cos(up) * 17);
    }
    const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)),
        new THREE.PointsMaterial({ color: 0x8d7fd6, size: 0.07, fog: false }));
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COLOR.violet, fog: false }));
    floor.position.y = -1.6;
    group.add(dome, stars, floor);
    return group;
}

// What the browser leaves undone for a page while you are in VR: frames, and watching sizes.
function keepAlive(win) {
    if (win.townFrames) return win.townFrames;
    let calls = new Map(), next = 1;
    const sizes = new Map();
    win.requestAnimationFrame = call => { calls.set(next, call); return next++; };
    win.cancelAnimationFrame = id => { calls.delete(id); };
    win.ResizeObserver = class {
        constructor(call) { this.call = call; }
        observe(target) { sizes.set(target, { by: this, w: -1, h: -1 }); }
        unobserve(target) { sizes.delete(target); }
        disconnect() { for (const [target, { by }] of sizes) if (by === this) sizes.delete(target); }
    };
    // These would take you out of VR. A question gets the careful answer, a name its suggestion.
    win.alert = () => {};
    win.confirm = () => false;
    win.prompt = (question, suggestion) => suggestion || null;
    return win.townFrames = {
        run() {
            for (const [target, was] of sizes) {
                const { width, height } = target.getBoundingClientRect();
                if (width === was.w && height === was.h) continue;
                Object.assign(was, { w: width, h: height });
                was.by.call([{ target, contentRect: { width, height } }], was.by);
            }
            const now = win.performance.now(), due = calls;
            calls = new Map();
            for (const call of due.values()) {
                try { call(now); } catch (err) { win.reportError(err); }
            }
        }
    };
}

// Every page over the town calls this from settings.js before its game starts: see there. Only the
// one on the big screen needs it; a page over the flat town gets its frames from the browser.
let onScreen = null;
window.townKeepAlive = win => { if (onScreen && onScreen.contentWindow === win) keepAlive(win); };

// where: { x, z } you stand at in the town. back(): the way out. menu(): opens the handheld
// menu. lend: see lend.js. left(): you have gone, by whatever way.
export function createGameScreen(scene, game, where, { back, menu, lend, left }) {
    const group = buildDark();
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(WIDE + 0.07, TALL + 0.07), new THREE.MeshBasicMaterial({ color: COLOR.lilac, fog: false }));
    edge.position.set(0, 0, -AWAY - 0.01);
    group.add(edge);
    group.position.set(where.x, EYES, where.z);
    group.visible = false;
    scene.add(group);

    const screen = drawing(WIDE, TALL, PAGE.w * PAGE.scale / WIDE);
    screen.mesh.position.set(0, 0, -AWAY);
    const buttons = [
        { text: '← Back to the town', w: 0.62, x: -0.17, act: back },
        { text: 'Menu', w: 0.28, x: 0.33, act: menu }
    ].map(({ text, w, x, act }) => {
        const drawn = drawing(w, 0.13, 1000);
        drawn.mesh.position.set(x, -TALL / 2 - 0.13, -AWAY + 0.05);
        const button = { ...drawn, act, lit: null };
        button.light = on => {
            if (on === button.lit) return;
            button.lit = on;
            const { g, canvas, texture } = drawn;
            g.clearRect(0, 0, canvas.width, canvas.height);
            g.fillStyle = on ? '#ffffff' : act === back ? '#ff9a4d' : '#4a3390';
            g.beginPath();
            g.roundRect(0, 0, canvas.width, canvas.height, 36);
            g.fill();
            g.fillStyle = on || act === back ? '#2a1238' : '#f1edff';
            g.font = `600 56px ${FONT}`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(text, canvas.width / 2, canvas.height / 2 + 3);
            texture.needsUpdate = true;
        };
        button.light(false);
        return button;
    });
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.011, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.011, 0.016, 20), new THREE.MeshBasicMaterial({ color: COLOR.night, fog: false }));
    dot.add(ring);
    dot.visible = false;
    group.add(screen.mesh, ...buttons.map(b => b.mesh), dot);

    function say(text) {
        const { g, canvas, texture } = screen;
        g.fillStyle = '#180f38';
        g.fillRect(0, 0, canvas.width, canvas.height);
        g.fillStyle = '#f1edff';
        g.font = `600 56px ${FONT}`;
        g.textAlign = 'center';
        g.fillText(text, canvas.width / 2, canvas.height / 2);
        texture.needsUpdate = true;
    }

    // ─── The page ──────────────────────────────────────────────────────────

    const frame = document.createElement('iframe');
    let picture = null, finger = null;
    let since = 0;
    const trail = [];              // the pages opened on the screen, the one you see last

    function open(address) {
        close();
        trail.push(address);
        say(`Opening ${game.name} …`);
        frame.src = address;
    }

    function close() {
        if (picture) picture.stop();
        picture = finger = null;
        pressing = null;
    }

    frame.addEventListener('load', () => {
        const win = frame.contentWindow;
        if (!frame.isConnected || win.location.href === 'about:blank') return;
        keepAlive(win);
        // The page's own ‹ Back (shared/settings.js): to the page before on this screen, or the town.
        win.townBack = () => {
            trail.pop();
            if (trail.length) open(trail.pop());
            else back();
        };
        if (win.kamekoVR && lend) {
            lend(win.kamekoVR).catch(err => {
                console.warn(`${game.name} could not take over the headset, so it plays on the screen`, err);
                if (frame.isConnected) show(win);
            });
            return;
        }
        show(win);
    });

    function show(win) {
        picture = createPagePicture(win, PAGE.w, PAGE.h, PAGE.scale, screen.canvas);
        finger = createPageFinger(win, {
            // Games and the Lab open here too; anything else is the way out.
            onLink(address) {
                const to = new URL(address);
                if (to.origin === location.origin && /\/(games|drafts)\//.test(to.pathname)) open(address);
                else back();
            }
        });
    }

    // ─── Hands ─────────────────────────────────────────────────────────────

    const ray = new THREE.Raycaster();
    const local = new THREE.Vector3();
    let pressing = null;           // the hand that holds something on the page
    let lead = null;               // the hand that points, when both do

    return {
        // For tests.
        frame, group, screen: screen.mesh, out: buttons[0].mesh, page: () => picture, finger: () => finger,

        eyes: EYES,
        plays: null,                    // the page counts its own time (shared/stats.js)
        at: game.slug,
        wayOut: 'Back to the town',     // in the handheld menu
        head: where,
        // For the handheld menu: what the game's own ☰ menu offers.
        describe() {
            const { KamekoSettings } = picture && frame.contentWindow || {};
            return KamekoSettings && KamekoSettings.describe ? KamekoSettings.describe() : null;
        },

        sit() {
            group.visible = true;
            frame.title = game.name;
            frame.allow = 'autoplay; xr-spatial-tracking';
            // It must be laid out like any page, but stays behind the town.
            frame.style.cssText = `position:fixed;left:0;top:0;width:${PAGE.w}px;height:${PAGE.h}px;border:0;z-index:-1;pointer-events:none`;
            frame.tabIndex = -1;
            onScreen = frame;
            document.body.append(frame);
            open(game.url);
        },

        leave() {
            close();
            onScreen = null;
            if (frame.contentWindow.KamekoStats) frame.contentWindow.KamekoStats.save();
            frame.remove();
            scene.remove(group);
            left();
            group.traverse(o => {
                if (o.geometry) o.geometry.dispose();
                if (o.material) {
                    if (o.material.map) o.material.map.dispose();
                    o.material.dispose();
                }
            });
        },

        // What a hand points at: { distance, x, y } on the page, the way out, or null.
        point(hand) {
            ray.set(hand.origin, hand.steady && hand.input && hand.input.hand ? hand.steady : hand.direction);
            const hit = ray.intersectObjects([...buttons.map(b => b.mesh), screen.mesh], false)[0];
            if (!hit) return null;
            const button = buttons.find(b => b.mesh === hit.object);
            if (button) return { id: null, button, distance: hit.distance };
            return { id: null, distance: hit.distance, x: hit.uv.x * PAGE.w, y: (1 - hit.uv.y) * PAGE.h, at: hit.point };
        },

        press(hand) {
            const on = hand.on;
            if (!on || pressing) return;
            lead = hand;
            if (on.button) return on.button.act();
            if (!finger) return;
            pressing = hand;
            finger.move(on.x, on.y);
            finger.press();
        },

        release(hand) {
            if (pressing !== hand) return;
            pressing = null;
            if (finger) finger.release();
        },

        drop(hand) {
            if (lead === hand) lead = null;
            if (pressing !== hand) return;
            pressing = null;
            if (finger) finger.cancel();
        },

        poke() {},                 // the screen is out of reach

        update(dt, hands, sticks = []) {
            for (const hand of hands) {
                // A bare hand shakes, so its line is smoothed.
                if (!hand.input) continue;
                if (hand.steady) hand.steady.lerp(hand.direction, 1 - Math.exp(-dt * 14)).normalize();
                else hand.steady = hand.direction.clone();
            }
            for (const b of buttons) b.light(hands.some(h => h.on && h.on.button === b));
            const hand = pressing || [lead, ...hands].find(h => h && h.on && h.on.at);
            const on = hand && hand.on;
            dot.visible = Boolean(on && on.at);
            if (dot.visible) dot.position.copy(group.worldToLocal(local.copy(on.at))).z += 0.004;

            const win = frame.contentWindow;
            if (!win) return;
            keepAlive(win).run();
            if (win.KamekoStats) win.KamekoStats.beat();
            if (!picture || !finger) return;
            if (on && on.at) finger.move(on.x, on.y);
            const stick = sticks.reduce((most, s) => Math.hypot(s.x, s.y) > Math.hypot(most.x, most.y) ? s : most, { x: 0, y: 0 });
            finger.stick(stick, dt);
            if (!finger || !picture) return;     // a press may have closed the page
            picture.mark(finger.over, finger.pressed);
            since += dt;
            if (since < FRAMES) return;
            if (picture.tick(since * 1000)) screen.texture.needsUpdate = true;
            since = 0;
        }
    };
}
