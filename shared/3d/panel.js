// What floats in VR: a row of buttons below your view, and a board for help and settings.
// Point at a button and pull the trigger or pinch, or touch it with a finger.
// By a game's door, a wide Play button appears above the row.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { PIXELS, FONT, board, rounded, createMenu } from './menu.js';
import { MOVING, isLowMotion, lowMotion } from './moving.js';

const FOLLOW_ANGLE = 0.9;     // radians you can look away before the buttons come along

// Where a fingertip went through a board this frame, in meters from its top left corner; or null.
const tipOnBoard = new THREE.Vector3();
export function pushedThrough(mesh, tip, finger) {
    const before = finger.get(mesh);
    finger.delete(mesh);
    if (!mesh.visible) return null;
    mesh.updateWorldMatrix(true, false);
    const p = mesh.worldToLocal(tipOnBoard.copy(tip));
    const { w, h } = mesh.userData;
    if (Math.abs(p.y) > h / 2 || Math.abs(p.x) > w / 2 || Math.abs(p.z) > 0.08) return null;
    finger.set(mesh, p.z);
    return before > 0 && p.z <= 0 ? { x: p.x + w / 2, y: h / 2 - p.y } : null;
}

const GAMES_HELP = {
    controller: ['Games', 'Point at a game and pull the trigger. Then press Play the same way.'],
    hand: ['Games', 'Hop to a game. Then touch Play, or point at it and pinch.']
};
const HOP_HELP = {
    controller: ['Hop', 'Point at the ground and pull the trigger.'],
    hand: ['Hop', 'Point at a place and pinch quickly. The ring shows where you land.']
};
const TURN_HELP = {
    controller: 'Push a thumbstick left or right.',
    stick: 'Push the stick sideways, or touch a Turn button below.',
    hand: 'Touch a Turn button below, or slide your thumb sideways along your curled index finger.'
};
// How to move, for each way of moving. {stick} and {other} are left and right.
const MOVE_HELP = {
    controller: {
        walk: ['Walk', 'Push the {stick} thumbstick. Press it in to run.'],
        point: ['Move', 'Point at the ground. A ring shows where you would go: pull the trigger to walk there.'],
        hop: ['Hop', 'Push a thumbstick forward and aim at the ground. Let go to hop there. Pull it back to step back.']
    },
    hand: {
        walk: ['Walk', 'Pinch and hold: a stick is in your hand. Push it forward to walk. Let go to stop.'],
        point: ['Move', 'Point at a game, a door or the ground. A ring shows where you would go: pinch to walk there.'],
        hop: ['Hop', 'Point at a game, a door or the ground. A ring shows where you would go: pinch to hop there.']
    }
};

// actions: what the buttons do. moving: { get, set } for how you move.
export function createPanel(rig, actions, moving) {
    const buttons = [
        { id: 'turnLeft', text: () => '↶ Turn', w: 0.13 },
        { id: 'help', text: () => 'Help', w: 0.1 },
        { id: 'moving', text: () => 'Moving', w: 0.13 },
        { id: 'music', text: () => actions.musicOn() ? 'Music on' : 'Music off', w: 0.15 },
        { id: 'leave', text: () => 'Leave VR', w: 0.15 },
        { id: 'turnRight', text: () => 'Turn ↷', w: 0.13 }
    ];
    const GAP = 0.012, HEIGHT = 0.08;
    const width = buttons.reduce((sum, b) => sum + b.w + GAP, GAP);
    let left = GAP;
    for (const b of buttons) {
        b.x = left;
        left += b.w + GAP;
    }

    const row = board(width, HEIGHT + GAP * 2);
    const menu = createMenu();
    let showing = '';          // what the menu shows: 'help', 'moving', or something of the caller's
    const play = board(0.52, 0.12);
    row.renderOrder = menu.mesh.renderOrder = play.renderOrder = 10;
    row.visible = play.visible = false;
    rig.add(row, menu.mesh, play);
    let playText = '', playHint = '', offered = false, stowed = false;

    let hovered = '';          // ids, joined
    let kind = 'controller';
    let settled = false;
    const goal = new THREE.Vector3();
    let yaw = 0, goalYaw = 0;

    function drawRow() {
        const { g, texture } = row.userData;
        g.clearRect(0, 0, g.canvas.width, g.canvas.height);
        rounded(g, 0, 0, g.canvas.width, g.canvas.height, 24, '#180f38cc');
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `600 29px ${FONT}`;
        for (const b of buttons) {
            rounded(g, b.x * PIXELS, GAP * PIXELS, b.w * PIXELS, HEIGHT * PIXELS, 14, hovered.split(' ').includes(b.id) ? '#ffffff' : '#4a3390');
            g.fillStyle = hovered.split(' ').includes(b.id) ? '#24304f' : '#f1edff';
            g.fillText(b.text(), (b.x + b.w / 2) * PIXELS, (GAP + HEIGHT / 2) * PIXELS);
        }
        texture.needsUpdate = true;
    }

    function drawPlay() {
        const { g, texture } = play.userData;
        const { width: w, height: h } = g.canvas;
        const lit = hovered.split(' ').includes('play');
        g.clearRect(0, 0, w, h);
        rounded(g, 0, 0, w, h, 28, lit ? '#ffffff' : '#ff9a4d');
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#2a1238';
        g.font = `600 44px ${FONT}`;
        g.font = `600 ${Math.min(44, 44 * (w - 40) / g.measureText(playText).width)}px ${FONT}`;
        g.fillText(playText, w / 2, 46);
        g.font = `400 26px ${FONT}`;
        g.fillText(playHint, w / 2, 90);
        texture.needsUpdate = true;
    }

    let home = null;           // { name, make }: a shop's board, which help and settings give way to
    const hide = () => {
        if (home && showing !== home.name) return open(home.name, home.make);
        menu.hide();
        showing = '';
    };
    const lowMotionButton = () => ({
        id: 'lowMotion', text: isLowMotion(moving.get()) ? 'Low motion: on' : 'Low motion: off', on: isLowMotion(moving.get()),
        act: () => moving.set(lowMotion(moving.get(), !isLowMotion(moving.get())))
    });
    const BOARDS = {
        help() {
            const now = moving.get();
            const stick = kind === 'hand' && now.move === 'walk';
            const [title, text] = MOVE_HELP[kind][now.move], [hop, how] = HOP_HELP[kind];
            return {
                title: 'How to play', close: hide,
                text: [[title, text.replace('{stick}', now.stick)], ...now.move === 'walk' ? [[hop, how]] : [], ['Turn', TURN_HELP[stick ? 'stick' : kind]], GAMES_HELP[kind]],
                buttons: [lowMotionButton(), { id: 'toMoving', text: 'Moving', act: () => open('moving') }]
            };
        },
        moving() {
            const now = moving.get();
            return {
                title: 'Moving', close: hide,
                fields: MOVING.filter(f => !f.when || f.when(now)).map(f => ({
                    ...f, options: f.options.map(([value, text]) => ({ value, text, on: now[f.key] === value, act: () => moving.set({ ...moving.get(), [f.key]: value }) }))
                })),
                buttons: [lowMotionButton(), { id: 'toHelp', text: 'Help', act: () => open('help') }]
            };
        }
    };
    function open(name, make = BOARDS[name]) {
        showing = name;
        menu.show(make);
    }

    // Where a pointing ray meets a board, in meters from its top left corner.
    const inverse = new THREE.Matrix4(), from = new THREE.Vector3(), along = new THREE.Vector3();
    function meets(mesh, origin, direction) {
        if (!mesh.visible) return null;
        mesh.updateWorldMatrix(true, false);
        inverse.copy(mesh.matrixWorld).invert();
        from.copy(origin).applyMatrix4(inverse);
        along.copy(direction).transformDirection(inverse);
        const t = -from.z / along.z;
        if (!(t > 0)) return null;
        const x = from.x + along.x * t + mesh.userData.w / 2;
        const y = mesh.userData.h / 2 - (from.y + along.y * t);
        if (x < 0 || y < 0 || x > mesh.userData.w || y > mesh.userData.h) return null;
        return { x, y, distance: t };
    }

    const followers = [];
    return {
        // Keeps something else floating where the buttons are: turn is to the left, in radians.
        follow(mesh, turn, distance, y, tilt) { followers.push({ mesh, turn, distance, y, tilt }); },
        showing: () => showing,
        // Another board, open until it is taken away with null. make() says what is on it, as in menu.js.
        setHome(name, make) {
            home = name ? { name, make } : null;
            if (home) return open(name, make);
            menu.hide();
            showing = '';
        },
        open() {
            settled = stowed = false;
            row.visible = true;
            drawRow();
            open('help');
        },
        close() {
            row.visible = play.visible = false;
            home = null;
            hide();
        },

        // The Play button, or null to put it away.
        offer(text, hint) {
            offered = Boolean(text);
            play.visible = offered && !stowed;
            if (!text || text + hint === playText + playHint) return;
            playText = text;
            playHint = hint;
            drawPlay();
        },
        // Put away while you sit at a table, which has its own buttons.
        stow(away) {
            stowed = away;
            row.visible = !away;
            hide();
            play.visible = offered && !away;
        },
        hideHelp() { if (showing === 'help') hide(); },

        // head: position and yaw inside the rig.
        update(dt, position, headYaw, usingHands) {
            const now = usingHands ? 'hand' : 'controller';
            if (now !== kind) {
                kind = now;
                menu.redraw();
            }
            const away = Math.abs(Math.atan2(Math.sin(headYaw - goalYaw), Math.cos(headYaw - goalYaw)));
            const drifted = Math.hypot(goal.x - position.x, goal.z - position.z) > 0.4 || Math.abs(goal.y - position.y) > 0.25;
            if (!settled || away > FOLLOW_ANGLE || drifted) {
                goalYaw = headYaw;
                goal.copy(position);
            }
            const ease = settled ? 1 - Math.exp(-dt * 6) : 1;
            settled = true;
            yaw += Math.atan2(Math.sin(goalYaw - yaw), Math.cos(goalYaw - yaw)) * ease;
            const place = (mesh, turn, distance, y, tilt) => {
                const a = yaw + turn;
                from.set(goal.x - Math.sin(a) * distance, goal.y + y, goal.z - Math.cos(a) * distance);
                mesh.position.lerp(from, ease);
                mesh.rotation.set(tilt, a, 0, 'YXZ');
            };
            place(row, 0, 0.55, -0.42, -0.6);     // within arm's reach, to touch
            place(play, 0, 0.6, -0.27, -0.45);
            place(menu.mesh, 0.66, 1.3, -0.02, 0);
            for (const f of followers) place(f.mesh, f.turn, f.distance, f.y, f.tilt);
        },

        // What the ray points at: { id, distance }, or null. A bare part of a board only blocks it.
        // A bare hand's ray goes past the row, which it touches instead: hands hang low, and the
        // row would catch pinches that are meant for the ground.
        point(origin, direction, bare = false) {
            const onPlay = meets(play, origin, direction);
            if (onPlay) return { id: 'play', distance: onPlay.distance };
            const at = !bare && meets(row, origin, direction);
            if (at) {
                const off = b => Math.abs(at.x - b.x - b.w / 2) - b.w / 2;
                return { id: buttons.reduce((a, b) => off(b) < off(a) ? b : a).id, distance: at.distance };
            }
            const onMenu = meets(menu.mesh, origin, direction);
            return onMenu && { id: menu.at(onMenu.x, onMenu.y), distance: onMenu.distance };
        },

        // A fingertip pushed through a button presses it. Returns the button pushed this frame.
        poke(tip, finger) {
            if (!row.visible) return null;
            if (pushedThrough(play, tip, finger)) return 'play';
            const onMenu = pushedThrough(menu.mesh, tip, finger);
            if (onMenu) return menu.at(onMenu.x, onMenu.y);
            const at = pushedThrough(row, tip, finger);
            const b = at && buttons.find(b => at.x >= b.x && at.x <= b.x + b.w);
            return b ? b.id : null;
        },

        hover(ids) {
            if (ids.join(' ') === hovered) return;
            hovered = ids.join(' ');
            drawRow();
            if (play.visible) drawPlay();
            menu.light(ids);
        },

        press(id) {
            if (menu.press(id)) return;
            if (id === 'help' || id === 'moving') showing === id ? hide() : open(id);
            else if (id && actions[id]) actions[id]();
            drawRow();
        },

        // For tests: a button's middle, in the world.
        center(id) {
            const inMenu = menu.shown() && menu.center(id);
            if (inMenu) return inMenu;
            if (id === 'play') return play.localToWorld(new THREE.Vector3());
            const b = buttons.find(b => b.id === id);
            return row.localToWorld(new THREE.Vector3(b.x + b.w / 2 - width / 2, 0, 0));
        }
    };
}
