// The handheld menu of every VR game in the arcade: tabs, options and buttons on a small board.
// It opens by the hand that asked for it and then stays put, so that one hand is enough, as
// Meta advises (developers.meta.com/horizon/design/hands-ui-best-practices). Take hold of it
// with a grip, a fist or a pinch on an empty part, and you carry it.
//
//   const menu = createHandheld({ THREE, rig, tabs, footer });
//   tabs()    [{ id, text, make }], where make() gives the text, fields and buttons of menu.js
//   footer()  the buttons on every tab: [{ id, text, act }]
//
// Open it with action.menu (actions.js) or a Menu button of the game's own. Every frame, call
// update() and ask point() and poke() before anything else in the game sees the hand.
import { createMenu, meets, pushedThrough } from './menu.js';

const NEAR = 0.46, FAR = 0.7;       // meters from your eyes: within reach, clear of the hand that opened it
const DROP = 0.12;                  // how far below your eyes
const SIZE = 0.86;                  // it looks as large from any distance
const MARGIN = 0.08;                // a near miss, in the board's own meters, does nothing at all
const LOST = { away: 1.2, turn: 1.3 };      // walk or look away further than this, and it comes along

export function createHandheld({ THREE, rig, tabs, footer = () => [] }) {
    const menu = createMenu(THREE), { mesh } = menu;
    mesh.renderOrder = 14;
    mesh.material.depthTest = false;        // never behind a wall or a table
    rig.add(mesh);
    const head = { position: new THREE.Vector3(0, 1.6, 0), yaw: 0 };
    let current = null;                     // the tab, kept for the next time
    let held = null;                        // { object, offset }
    const grip = new THREE.Matrix4();

    const around = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

    function make() {
        const all = tabs(), now = all.find(t => t.id === current) || all[0];
        return {
            close,
            tabs: all.map(t => ({ id: t.id, text: t.text, on: t === now, act: () => { current = t.id; } })),
            ...now.make(),
            footer: footer()
        };
    }

    // turn: to the left of where you look, in radians.
    function place(turn, distance) {
        const yaw = head.yaw + turn;
        mesh.position.set(-Math.sin(yaw) * distance, -DROP, -Math.cos(yaw) * distance).add(head.position);
        mesh.rotation.set(-Math.atan2(DROP, distance), yaw, 0, 'YXZ');
        mesh.scale.setScalar(distance * SIZE);
        mesh.updateMatrixWorld(true);
    }

    function close() {
        held = null;
        menu.hide();
    }

    return {
        mesh,
        close,
        isOpen: () => menu.shown(),
        // Which tab is up, or ''.
        showing: () => menu.shown() ? (tabs().find(t => t.id === current) || tabs()[0]).id : '',

        // from: the object of the hand that opens it, inside the rig, or none. tab: the one to show.
        open(from = null, tab = current) {
            current = tab;
            let turn = 0, distance = NEAR;
            if (from) {
                const dx = from.position.x - head.position.x, dz = from.position.z - head.position.z;
                turn = Math.max(-0.35, Math.min(0.35, around(Math.atan2(-dx, -dz) - head.yaw)));
                distance = Math.min(FAR, Math.max(NEAR, Math.hypot(dx, dz) + 0.12));
            }
            place(turn, distance);
            held = null;
            menu.show(make);
        },
        toggle(from, tab) {
            if (menu.shown()) close();
            else this.open(from, tab);
        },
        redraw: () => menu.redraw(),

        // position and yaw: your head, inside the rig.
        update(position, yaw) {
            head.position.copy(position);
            head.yaw = yaw;
            if (!menu.shown()) return;
            if (held) {
                held.object.updateWorldMatrix(true, false);
                grip.copy(rig.matrixWorld).invert().multiply(held.object.matrixWorld).multiply(held.offset);
                grip.decompose(mesh.position, mesh.quaternion, mesh.scale);
                return;
            }
            const dx = mesh.position.x - position.x, dz = mesh.position.z - position.z;
            const away = Math.hypot(dx, dz);
            if (away > LOST.away || away > 0.1 && Math.abs(around(Math.atan2(-dx, -dz) - yaw)) > LOST.turn) place(0, NEAR);
        },

        // What a ray points at: { menu: true, id, distance }, or null. id is null between the buttons.
        point(origin, direction) {
            const at = meets(THREE, mesh, origin, direction, MARGIN);
            return at && { menu: true, id: menu.at(at.x, at.y), distance: at.distance };
        },
        // The button a fingertip was pushed through this frame, or null. finger: a Map kept for that hand.
        poke(tip, finger) {
            const at = pushedThrough(THREE, mesh, tip, finger);
            return at && menu.at(at.x, at.y);
        },
        hover: ids => menu.light(ids),
        press: id => menu.press(id),

        // Take hold of it with a hand's object, and let go.
        grab(object) {
            object.updateWorldMatrix(true, false);
            mesh.updateWorldMatrix(true, false);
            held = { object, offset: new THREE.Matrix4().copy(object.matrixWorld).invert().multiply(mesh.matrixWorld) };
        },
        drop(object) { if (held && held.object === object) held = null; },
        holds: object => Boolean(held && held.object === object),

        // For tests.
        center: id => menu.center(id)
    };
}
