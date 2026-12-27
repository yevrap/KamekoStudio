// What floats in VR: a row of buttons below your view, and a help board.
// Point at a button and pull the trigger or pinch, or touch it with a finger.
// By a game's door, a wide Play button appears above the row.
import * as THREE from '../vendor/three-r185/three.module.min.js';

const PIXELS = 1000;          // per meter
const FOLLOW_ANGLE = 0.9;     // radians you can look away before the buttons come along

export function board(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w * PIXELS;
    canvas.height = h * PIXELS;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: texture, transparent: true, fog: false }));
    mesh.userData = { w, h, g: canvas.getContext('2d'), texture };
    return mesh;
}

export function rounded(g, x, y, w, h, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
}

export const FONT = 'Inter, system-ui, sans-serif';

// How far along a board, from its left edge, a fingertip went through it this frame; or 0.
const tipOnBoard = new THREE.Vector3();
export function pushedThrough(mesh, tip, finger) {
    const before = finger.get(mesh);
    finger.delete(mesh);
    if (!mesh.visible) return 0;
    mesh.updateWorldMatrix(true, false);
    const p = mesh.worldToLocal(tipOnBoard.copy(tip));
    const { w, h } = mesh.userData;
    if (Math.abs(p.y) > h / 2 || Math.abs(p.x) > w / 2 || Math.abs(p.z) > 0.08) return 0;
    finger.set(mesh, p.z);
    return before > 0 && p.z <= 0 ? p.x + w / 2 : 0;
}

const HELP = {
    controller: [
        ['Move', 'Push a thumbstick forward and aim at the ground. Let go to hop there.'],
        ['Turn', 'Push a thumbstick left or right. Pull it back to step back.'],
        ['Games', 'In the arcade, point at a game and pull the trigger to go to it. Then press Play the same way.']
    ],
    hand: [
        ['Move', 'Point at the ground and pinch. Let go to hop there.'],
        ['Turn', 'Touch a Turn button below, or slide your thumb sideways along your curled index finger.'],
        ['Games', 'In the arcade, point at a game and pinch to go to it. Then touch Play, or point at it and pinch.']
    ]
};

const CLOSE = 0.15;           // the help board's X: a square this wide in its top right corner

export function createPanel(rig, actions) {
    const buttons = [
        { id: 'turnLeft', text: () => '↶ Turn', w: 0.15 },
        { id: 'help', text: () => 'Help', w: 0.12 },
        { id: 'music', text: () => actions.musicOn() ? 'Music on' : 'Music off', w: 0.17 },
        { id: 'leave', text: () => 'Leave VR', w: 0.17 },
        { id: 'turnRight', text: () => 'Turn ↷', w: 0.15 }
    ];
    const GAP = 0.012, HEIGHT = 0.08;
    const width = buttons.reduce((sum, b) => sum + b.w + GAP, GAP);
    let left = GAP;
    for (const b of buttons) {
        b.x = left;
        left += b.w + GAP;
    }

    const row = board(width, HEIGHT + GAP * 2);
    const help = board(1.1, 0.82);
    const play = board(0.52, 0.12);
    row.renderOrder = help.renderOrder = play.renderOrder = 10;
    row.visible = help.visible = play.visible = false;
    rig.add(row, help, play);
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

    function drawHelp() {
        const { g, texture } = help.userData;
        const W = g.canvas.width;
        g.clearRect(0, 0, W, g.canvas.height);
        rounded(g, 0, 0, W, g.canvas.height, 36, '#180f38ee');
        const lit = hovered.split(' ').includes('closeHelp'), middle = CLOSE * PIXELS / 2 + 8;
        rounded(g, W - middle - 48, middle - 48, 96, 96, 48, lit ? '#ffffff' : '#ff9a4d');
        g.strokeStyle = '#2a1238';
        g.lineWidth = 10;
        g.lineCap = 'round';
        g.beginPath();
        for (const slope of [-1, 1]) {
            g.moveTo(W - middle - 20, middle - 20 * slope);
            g.lineTo(W - middle + 20, middle + 20 * slope);
        }
        g.stroke();
        g.fillStyle = '#f1edff';
        g.textAlign = 'left';
        g.textBaseline = 'alphabetic';
        let y = 86;
        for (const [title, text] of HELP[kind]) {
            g.font = `600 54px ${FONT}`;
            g.fillText(title, 56, y);
            g.font = `400 46px ${FONT}`;
            let line = '';
            for (const word of text.split(' ')) {
                if (g.measureText(line + word).width > W - 112) {
                    y += 58;
                    g.fillText(line, 56, y);
                    line = '';
                }
                line += word + ' ';
            }
            y += 58;
            g.fillText(line, 56, y);
            y += 76;
        }
        texture.needsUpdate = true;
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

    return {
        helpShown: () => help.visible,
        open() {
            settled = stowed = false;
            row.visible = help.visible = true;
            drawRow();
            drawHelp();
        },
        close() { row.visible = help.visible = play.visible = false; },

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
            help.visible = false;
            play.visible = offered && !away;
        },
        hideHelp() { help.visible = false; },

        // head: position and yaw inside the rig.
        update(dt, position, headYaw, usingHands) {
            const now = usingHands ? 'hand' : 'controller';
            if (now !== kind) {
                kind = now;
                drawHelp();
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
            place(help, -0.62, 1.6, -0.02, 0);
        },

        // What the ray points at: { id, distance }, or null. The help board only blocks it, except for its X.
        point(origin, direction) {
            const onPlay = meets(play, origin, direction);
            if (onPlay) return { id: 'play', distance: onPlay.distance };
            const at = meets(row, origin, direction);
            if (at) {
                const b = buttons.find(b => at.x >= b.x - GAP / 2 && at.x <= b.x + b.w + GAP / 2);
                return { id: b ? b.id : null, distance: at.distance };
            }
            const onHelp = meets(help, origin, direction);
            const onX = onHelp && onHelp.x > help.userData.w - CLOSE - 0.02 && onHelp.y < CLOSE + 0.02;
            return onHelp && { id: onX ? 'closeHelp' : null, distance: onHelp.distance };
        },

        // A fingertip pushed through a button presses it. Returns the button pushed this frame.
        poke(tip, finger) {
            if (!row.visible) return null;
            if (pushedThrough(play, tip, finger)) return 'play';
            const x = pushedThrough(row, tip, finger);
            const b = x && buttons.find(b => x >= b.x && x <= b.x + b.w);
            return b ? b.id : null;
        },

        hover(ids) {
            if (ids.join(' ') === hovered) return;
            hovered = ids.join(' ');
            drawRow();
            if (play.visible) drawPlay();
            if (help.visible) drawHelp();
        },

        press(id) {
            if (id === 'closeHelp') help.visible = false;
            else if (id === 'help') {
                help.visible = !help.visible;
                drawHelp();
            }
            else if (id && actions[id]) actions[id]();
            drawRow();
        },

        // For tests: a button's middle, in the world.
        center(id) {
            if (id === 'closeHelp') return help.localToWorld(new THREE.Vector3((help.userData.w - CLOSE) / 2, (help.userData.h - CLOSE) / 2, 0));
            if (id === 'play') return play.localToWorld(new THREE.Vector3());
            const b = buttons.find(b => b.id === id);
            return row.localToWorld(new THREE.Vector3(b.x + b.w / 2 - width / 2, 0, 0));
        }
    };
}
