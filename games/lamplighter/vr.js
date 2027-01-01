// Lamplighter in a headset: the table stands in front of you, in a small wood at night. Your two
// triggers, or two pinches, are the two flippers. With one hand, every press moves the flipper
// the lantern is coming to. You never move, so nothing can make you dizzy.
import * as THREE from '../../shared/vendor/three-r185/three.module.min.js';
import { createActions } from '../../shared/vr/actions.js';
import { createHandheld } from '../../shared/vr/handheld.js';
import { board, rounded, writeOn, meets, FONT } from '../../shared/vr/menu.js';
import { createHandModel, createControllerModel } from '../../shared/3d/hands.js';
import { PLACES } from './places.js';
import { createTable, STEP, BALLS } from './table.js';
import { createPicture } from './scene.js';
import { best, nextPlace, record } from './saves.js';
import { play, isMuted, setMuted } from './sfx.js';

const UNIT = 0.065;                              // meters in one unit of the table: 65 cm wide
const SLOPE = 0.56;                              // steeper than a real one, so you don't bend your neck
const NEAR = { y: -0.46, z: -0.42 };             // its near end, from your eyes
const BUTTON = 0.02;                             // meters a ray may miss the menu button by
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// A ring of dark trees and a few stars: something that stays still while the lights move.
function buildWood() {
    const group = new THREE.Group(), spot = new THREE.Object3D(), at = [];
    const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(0.8, 3, 7), new THREE.MeshLambertMaterial({ color: 0x2c5d6b }), 70);
    for (let i = 0; i < 70; i++) {
        const a = i * 2.39996, far = 5 + (i * 0.618 % 1) * 7;
        spot.position.set(Math.cos(a) * far, -0.3, Math.sin(a) * far);
        spot.scale.setScalar(0.7 + (i * 0.27 % 1) * 0.8);
        spot.updateMatrix();
        trees.setMatrixAt(i, spot.matrix);
    }
    trees.frustumCulled = false;
    const ground = new THREE.Mesh(new THREE.RingGeometry(0.01, 16, 40, 16).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x2b2560 }));
    ground.position.y = -1.5;
    for (let i = 0; i < 240; i++) {
        const a = i * 2.39996, up = 0.15 + (i % 120) / 120 * 1.3;
        at.push(Math.cos(a) * Math.cos(up) * 30, Math.sin(up) * 30, Math.sin(a) * Math.cos(up) * 30);
    }
    const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)),
        new THREE.PointsMaterial({ color: 0xe4f0ff, size: 0.14, transparent: true }));
    group.add(trees, ground, stars);
    return { group, stars };
}

const pips = left => '●'.repeat(left) + '○'.repeat(BALLS - left);

// one: whether a press anywhere plays the near flipper, and how to change that. back: the town lent
// us its headset and takes it back, or nothing. left(at): you have gone. Resolves once it has drawn.
export async function enterVR({ renderer, session, back, at, hands: wanted, left }) {
    const { xr } = renderer, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.05, 60);
    const rig = new THREE.Group(), wood = buildWood(), readActions = createActions();
    scene.add(rig, wood.group);
    rig.add(camera);

    let table, picture, last = 0, owed = 0, slow = 1, endIn = 0, said = '', sayFor = 0;
    let mode = 'start';                          // 'start', 'play' or 'end': what the menu shows
    let base = null, recentre = true, over = false, drawn = null;
    const firstPicture = new Promise(done => { drawn = done; });

    // ─── The sign over the table ─────────────────────────────────────────────

    const sign = board(THREE, 0.62, 0.15), button = board(THREE, 0.2, 0.08);
    sign.position.set(0, 0.3, -1.48);
    button.position.set(0.46, 0.3, -1.44);
    button.rotation.y = -0.25;
    scene.add(sign, button);
    let signKey = '';
    function drawSign() {
        const lit = table.lit(), of = table.things.length;
        const words = said || (table.state === 'hang' && mode === 'play' ? 'Press to drop the lantern' : `${lit} of ${of}`);
        const key = [words, lit, of, table.left].join();
        if (key === signKey) return;
        signKey = key;
        const { g, texture } = sign.userData, { width, height } = g.canvas;
        g.clearRect(0, 0, width, height);
        rounded(g, 0, 0, width, height, 30, '#180f38cc');
        g.textBaseline = 'middle';
        g.font = `600 42px ${FONT}`;
        g.fillStyle = '#f1edff';
        g.textAlign = 'left';
        g.fillText(words, 28, 52, width - 190);
        g.fillStyle = '#ffe3b8';
        g.textAlign = 'right';
        g.fillText(pips(table.left), width - 28, 52);
        rounded(g, 28, 100, width - 56, 20, 10, '#4a3390');
        if (lit) rounded(g, 28, 100, Math.max(20, (width - 56) * lit / of), 20, 10, '#ffd166');
        texture.needsUpdate = true;
    }
    const say = (words, seconds = 1.8) => { said = words; sayFor = seconds; };

    // ─── Playing ─────────────────────────────────────────────────────────────

    function tell(what, d) {
        play(what, d);
        picture.tell(what, d);
        if (what === 'strike') buzz(d.x < 0 ? -1 : 1, 0.8, 35);
        if (what === 'kick' || what === 'ring') buzz(0, 0.25, 15);
        if (what === 'light') buzz(0, 0.4, 30);
        if (what === 'spring') buzz(d.side, 0.6, 60);
        if (what === 'lost') buzz(0, 0.5, 140);
        if (what === 'light' && d.thing.kind === 'tent') say('Three lanterns!');
        if (what === 'again') say('That one was free');
        if (what === 'won') { if (!calm) slow = 0.15; endIn = 2.6; }
        if (what === 'over') endIn = 1;
        record(what, table);
    }
    function lay(i) {
        at = i;
        picture?.dispose();
        table = createTable(PLACES[i], tell);
        picture = createPicture(table, { unit: UNIT, island: true });
        picture.group.position.set(0, NEAR.y, NEAR.z);
        picture.group.rotation.x = SLOPE - Math.PI / 2;
        scene.add(picture.group);
        slow = 1; owed = endIn = sayFor = 0; said = '';
    }
    function begin(i) {
        lay(i);
        mode = 'play';
        say(PLACES[i].says || PLACES[i].name, 2.4);
        menu.close();
    }
    const won = () => table.state === 'won';
    const following = () => (won() ? (at + 1) % PLACES.length : at);

    // ─── The menu ────────────────────────────────────────────────────────────

    const kept = () => best();
    const choice = (key, label, now, options, pick) => ({ key, label, options: options.map(([value, text]) => ({ value: String(value), text, on: value === now, act: () => pick(value) })) });
    const menu = createHandheld({ THREE, rig, tabs: () => [
        { id: 'game', text: 'Lamplighter', make: () => ({
            text: [mode === 'end' ? [won() ? 'Good morning!' : 'Lights out', won() ? `${PLACES[at].name} is lit. Lanterns left: ${pips(table.left)}` : `${table.lit()} of ${table.things.length} lit`]
                : mode === 'play' ? [PLACES[at].name, `${table.lit()} of ${table.things.length} lit`]
                    : ['Light everything to bring morning', 'Flip the lantern and it burns. Burning, it lights what it touches.']],
            buttons: [
                mode === 'end' ? { id: 'go', text: won() ? 'Next: ' + PLACES[following()].name : 'Try again', on: true, act: () => begin(following()) }
                    : mode === 'play' ? { id: 'go', text: 'Keep playing', on: true, act: () => menu.close() }
                        : { id: 'go', text: 'Play ' + PLACES[at].name, on: true, act: () => begin(at) },
                ...(mode === 'start' ? [] : [{ id: 'restart', text: mode === 'end' && won() ? 'Play it again' : 'Restart', act: () => begin(at) }])]
        }) },
        { id: 'places', text: 'Places', make: () => ({
            labels: 330,
            fields: PLACES.map((p, i) => ({ key: 'place', label: kept()[p.id] ? 'Lit  ' + pips(kept()[p.id]) : 'Still dark', options: [{ value: p.id, text: p.name, on: i === at, act: () => begin(i) }] }))
        }) },
        { id: 'settings', text: 'Settings', make: () => ({
            fields: [
                choice('hands', 'Play with', wanted.one(), [[false, 'Two hands'], [true, 'One hand']], wanted.choose),
                choice('sound', 'Sound', !isMuted(), [[false, 'Off'], [true, 'On']], on => { setMuted(!on); if (on) play('light', { n: 3 }); }),
                { key: 'here', label: 'Table', options: [{ value: 'move', text: 'Put it in front of me', act: () => { recentre = true; } }] }]
        }) }
    ], footer: () => [{ id: 'leave', text: back ? 'Back to town' : 'Leave VR', act: leave }] });

    function openMenu(hand) {
        letGo();
        menu.open(hand ? hand.pointer : null, 'game');
    }

    // ─── Hands ───────────────────────────────────────────────────────────────

    const hands = [0, 1].map(i => {
        const pointer = xr.getController(i), grip = xr.getControllerGrip(i);
        const controller = createControllerModel(), fingers = createHandModel();
        const beam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 }));
        beam.visible = false;
        beam.frustumCulled = false;
        grip.add(controller);
        pointer.add(beam);
        rig.add(pointer, grip, fingers.mesh);
        const hand = { pointer, grip, controller, fingers, beam, input: null, on: null, side: 0, finger: new Map(), origin: new THREE.Vector3(), direction: new THREE.Vector3(), tip: new THREE.Vector3() };
        hand.events = {
            connected(e) { hand.input = e.data; controller.visible = !e.data.hand; },
            disconnected() { hand.input = hand.on = null; hand.side = 0; beam.visible = fingers.mesh.visible = false; menu.drop(pointer); hold(); },
            selectstart() {
                point(hand);
                if (hand.on) {
                    buzzHand(hand, 0.5, 20);
                    if (!hand.on.menu) openMenu(hand);
                    else if (hand.on.id) menu.press(hand.on.id);
                    else menu.grab(pointer);
                } else if (!menu.isOpen()) press(hand);
            },
            selectend() { menu.drop(pointer); hand.side = 0; hold(); }
        };
        for (const [type, act] of Object.entries(hand.events)) pointer.addEventListener(type, act);
        return hand;
    });
    const there = () => hands.filter(h => h.input);

    function point(hand) {
        hand.on = null;
        if (!hand.input) return;
        hand.pointer.updateWorldMatrix(true, false);
        hand.origin.setFromMatrixPosition(hand.pointer.matrixWorld);
        hand.direction.set(0, 0, -1).transformDirection(hand.pointer.matrixWorld);
        hand.on = menu.point(hand.origin, hand.direction) || (menu.isOpen() ? null : meets(THREE, button, hand.origin, hand.direction, BUTTON));
    }
    // Two hands each have their own flipper. One hand alone, or if you chose so, plays both.
    function press(hand) {
        const side = { left: -1, right: 1 }[hand.input.handedness];
        hand.side = wanted.one() || there().length < 2 || !side ? table.nearest() : side;
        if (table.state === 'hang') table.drop();
        hold();
        buzzHand(hand, 0.25, 12);
    }
    function hold() { for (const side of [-1, 1]) table?.flip(side, !menu.isOpen() && hands.some(h => h.side === side)); }
    function letGo() { for (const h of hands) h.side = 0; hold(); }

    function buzzHand(hand, strength, ms) {
        const motor = hand.input?.gamepad?.hapticActuators?.[0];
        try { motor?.pulse?.(strength, ms)?.catch?.(() => {}); } catch { /* a bare hand has no motor */ }
    }
    // In the hand on that side, or in both for 0. One hand alone feels everything.
    function buzz(side, strength, ms) {
        const all = there();
        for (const h of all) if (!side || all.length < 2 || wanted.one() || h.side === side) buzzHand(h, strength, ms);
    }

    // ─── Every frame ─────────────────────────────────────────────────────────

    // Puts the table straight ahead of where you look now, at the height of your eyes.
    const q = new THREE.Quaternion(), forward = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    function putInFront(frame) {
        const pose = frame.getViewerPose(base);
        if (!pose) return;
        const { position: p, orientation: o } = pose.transform;
        forward.set(0, 0, -1).applyQuaternion(q.set(o.x, o.y, o.z, o.w));
        q.setFromAxisAngle(up, Math.atan2(-forward.x, -forward.z));
        xr.setReferenceSpace(base.getOffsetReferenceSpace(new XRRigidTransform({ x: p.x, y: p.y, z: p.z }, { x: q.x, y: q.y, z: q.z, w: q.w })));
        recentre = false;
    }

    const head = new THREE.Vector3();
    function onFrame(ms, frame) {
        if (over || !frame) return;
        if (recentre) { putInFront(frame); return; }
        const pose = frame.getViewerPose(xr.getReferenceSpace());
        if (!pose) return;
        const dt = Math.min(0.05, Math.max(0, (ms - last) / 1000) || 0);
        last = ms;
        q.copy(pose.transform.orientation);
        forward.set(0, 0, -1).applyQuaternion(q);
        menu.update(head.copy(pose.transform.position), Math.atan2(-forward.x, -forward.z));

        for (const action of readActions(session.inputSources)) {
            const hand = hands.find(h => h.input === action.source);
            if (hand && action.menu) { if (menu.isOpen()) menu.close(); else openMenu(hand); }
        }
        for (const hand of hands) {
            hand.fingers.update(hand.input, frame, xr.getReferenceSpace());
            point(hand);
            const joint = hand.input?.hand?.get('index-finger-tip'), tip = joint && frame.getJointPose?.(joint, xr.getReferenceSpace());
            if (tip) {
                const id = menu.poke(hand.tip.copy(tip.transform.position), hand.finger);
                if (id) menu.press(id);
            }
            if (over) return;                    // that was the way out
            hand.beam.visible = Boolean(hand.on);
            if (hand.on) hand.beam.scale.z = hand.on.distance;
        }
        menu.hover(hands.filter(h => h.on?.menu && h.on.id).map(h => h.on.id));
        writeOn(button, 'Menu', { size: 40, lit: hands.some(h => h.on && !h.on.menu) });
        button.visible = !menu.isOpen();

        // Closing the menu is the way on, whatever it showed.
        if (!menu.isOpen()) {
            if (mode === 'start') begin(at);
            else if (mode === 'end') begin(following());
            window.KamekoStats?.beat();
            slow += (1 - slow) * Math.min(1, dt * 1.2);
            owed += dt * slow;
            while (owed >= STEP) { owed -= STEP; table.step(); }
            if (sayFor > 0 && (sayFor -= dt) <= 0) said = '';
            if (endIn > 0 && (endIn -= dt) <= 0) { mode = 'end'; openMenu(null); }
        }
        drawSign();
        picture.draw(menu.isOpen() && mode === 'play' ? 0 : dt);
        scene.background = picture.sky;
        wood.stars.material.opacity = 1 - picture.dawn();
        renderer.render(scene, camera);
        drawn();
    }

    // ─── In and out ──────────────────────────────────────────────────────────

    const hidden = () => { if (session.visibilityState !== 'visible' && !menu.isOpen()) openMenu(null); };
    const moved = () => { recentre = true; };
    function leave() {
        if (!back) return void session.end();
        gone();
        back();
    }
    function gone() {
        if (over) return;
        over = true;
        letGo();
        session.removeEventListener('visibilitychange', hidden);
        session.removeEventListener('end', gone);
        base?.removeEventListener?.('reset', moved);
        renderer.setAnimationLoop(null);
        xr.setReferenceSpace(null);
        xr.enabled = false;
        for (const h of hands) for (const [type, act] of Object.entries(h.events)) h.pointer.removeEventListener(type, act);
        picture.dispose();
        scene.traverse(o => { if (!o.isSprite) o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
        drawn();
        left(at);
    }

    lay(at ?? nextPlace(best()));
    menu.update(head, 0);                        // your eyes are at 0,0,0 once the table is in front of you
    menu.open(null, 'game');
    try {
        xr.enabled = true;
        xr.setReferenceSpaceType('local');
        await xr.setSession(session);
        session.addEventListener('end', gone);       // after three.js's own, so that it has let go
        session.addEventListener('visibilitychange', hidden);
        base = xr.getReferenceSpace();
        base.addEventListener?.('reset', moved);
        renderer.setAnimationLoop(onFrame);
    } catch (err) {
        gone();
        if (!back) session.end().catch(() => {});
        throw err;
    }
    await firstPicture;
    return { now: () => table, menu, hands, sign, stats: () => renderer.info.render, mode: () => mode };       // for the browser tests
}
