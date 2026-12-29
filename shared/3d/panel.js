// What floats in VR: a few buttons below your view, and a shop's board of choices.
// Point at a button and pull the trigger or pinch, or touch it with a finger. Settings, help
// and fast travel are in the handheld menu (vr-menu.js).
// By a game's door, a wide Play button appears above the row.
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { PIXELS, FONT, board, rounded, meets, pushedThrough, createMenu } from '../vr/menu.js';

const FOLLOW_ANGLE = 0.9;     // radians you can look away before the buttons come along

// actions: what the buttons do.
export function createPanel(rig, actions) {
    const buttons = [
        { id: 'outside', text: () => '← Outside', w: 0.17, when: () => indoors },
        { id: 'turnLeft', text: () => '↶ Turn', w: 0.13 },
        { id: 'down', text: () => '↓ Down', w: 0.13, when: () => aloft },
        { id: 'menu', text: () => 'Menu', w: 0.16 },
        { id: 'jump', text: () => 'Jump', w: 0.13, when: () => jumps && !aloft },
        { id: 'up', text: () => '↑ Up', w: 0.13, when: () => wings },
        { id: 'turnRight', text: () => 'Turn ↷', w: 0.13 }
    ];
    const GAP = 0.012, HEIGHT = 0.08;
    const width = buttons.reduce((sum, b) => sum + b.w + GAP, GAP);
    let indoors = false, jumps = false, wings = false, aloft = false, shown = [], span = [0, 0];      // the buttons there are now, and from where to where
    function layOut() {
        shown = buttons.filter(b => !b.when || b.when());
        const all = shown.reduce((sum, b) => sum + b.w + GAP, GAP);
        let left = (width - all) / 2;
        span = [left, left + all];
        for (const b of shown) {
            b.x = left + GAP;
            left += b.w + GAP;
        }
    }
    layOut();

    const row = board(THREE, width, HEIGHT + GAP * 2);
    const menu = createMenu(THREE);
    let showing = '';          // the name of the shop whose board is up
    const play = board(THREE, 0.52, 0.12);
    const more = board(THREE, 0.3, 0.07);         // a second, smaller button above Play
    row.renderOrder = menu.mesh.renderOrder = play.renderOrder = more.renderOrder = 10;
    row.visible = play.visible = more.visible = false;
    rig.add(row, menu.mesh, play, more);
    let moreText = '';
    let playText = '', playHint = '', playKey = '', offered = false, stowed = false;

    let hovered = '';          // ids, joined
    let settled = false;
    const goal = new THREE.Vector3(), from = new THREE.Vector3();
    let yaw = 0, goalYaw = 0;

    function drawRow() {
        const { g, texture } = row.userData;
        g.clearRect(0, 0, g.canvas.width, g.canvas.height);
        rounded(g, span[0] * PIXELS, 0, (span[1] - span[0]) * PIXELS, g.canvas.height, 24, '#180f38cc');
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `600 29px ${FONT}`;
        for (const b of shown) {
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
        g.font = `600 ${Math.min(44, 44 * (w - (playKey ? 200 : 40)) / g.measureText(playText).width)}px ${FONT}`;
        g.fillText(playText, w / 2, playHint ? 46 : h / 2 + 2);
        g.font = `400 26px ${FONT}`;
        g.fillText(playHint, w / 2, 90);
        if (playKey) {
            g.beginPath();
            g.arc(56, h / 2, 32, 0, 7);
            g.fill();
            g.fillStyle = '#ffffff';
            g.font = `600 38px ${FONT}`;
            g.fillText(playKey, 56, h / 2 + 2);
        }
        texture.needsUpdate = true;
    }

    function drawMore() {
        const { g, texture } = more.userData, { width: w, height: h } = g.canvas;
        const lit = hovered.split(' ').includes('more');
        g.clearRect(0, 0, w, h);
        rounded(g, 0, 0, w, h, 20, lit ? '#ffffff' : '#4a3390');
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = lit ? '#24304f' : '#f1edff';
        g.font = `600 30px ${FONT}`;
        g.fillText(moreText, w / 2, h / 2);
        texture.needsUpdate = true;
    }

    const followers = [];
    return {
        // Keeps something else floating where the buttons are: turn is to the left, in radians.
        follow(mesh, turn, distance, y, tilt) { followers.push({ mesh, turn, distance, y, tilt }); },
        showing: () => showing,
        // A shop's board, up until it is taken away with null. make() says what is on it, as in menu.js.
        setHome(name, make) {
            showing = name || '';
            if (name) menu.show(make);
            else menu.hide();
        },
        open() {
            settled = stowed = false;
            row.visible = true;
            drawRow();
        },
        close() {
            row.visible = play.visible = more.visible = menu.mesh.visible = false;
            showing = '';
        },

        // In a building there is a way out in the row.
        inside(now) {
            if (now === indoors) return;
            indoors = now;
            layOut();
            drawRow();
        },

        // With wings on there is a way up, and in the air a way down.
        wings(on, up) {
            if (on === wings && up === aloft) return;
            wings = on;
            aloft = up;
            layOut();
            drawRow();
        },

        // Bare hands have no button to jump with, so there is one here.
        jumps(on) {
            if (on === jumps) return;
            jumps = on;
            layOut();
            drawRow();
        },

        // The Play button, or null to put it away. second: the words on the smaller one, or none.
        offer(text, hint, second = '') {
            more.visible = Boolean(second) && !stowed;
            if (second && second !== moreText) {
                moreText = second;
                drawMore();
            } else if (!second) moreText = '';
            offered = Boolean(text);
            play.visible = offered && !stowed;
            if (!text || text + hint === playText + playHint) return;
            playText = text;
            playHint = hint;
            drawPlay();
        },
        // The button on a controller that does the same, or '' for bare hands.
        key(name) {
            if (name === playKey) return;
            playKey = name;
            if (playText) drawPlay();
        },
        canPlay: () => play.visible,
        // Put away while you sit at a table, which has its own buttons.
        stow(away) {
            stowed = away;
            row.visible = !away;
            play.visible = offered && !away;
            more.visible = Boolean(moreText) && !away;
        },

        // head: position and yaw inside the rig.
        update(dt, position, headYaw) {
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
            place(more, 0, 0.62, -0.165, -0.35);
            place(menu.mesh, 0.66, 1.3, -0.02, 0);
            for (const f of followers) place(f.mesh, f.turn, f.distance, f.y, f.tilt);
        },

        // What the ray points at: { id, distance }, or null. A bare part of a board only blocks it.
        // A bare hand's ray goes past the row, which it touches instead: hands hang low, and the
        // row would catch pinches that are meant for the ground.
        point(origin, direction, bare = false) {
            const onPlay = meets(THREE, play, origin, direction);
            if (onPlay) return { id: 'play', distance: onPlay.distance };
            const onMore = meets(THREE, more, origin, direction);
            if (onMore) return { id: 'more', distance: onMore.distance };
            const at = !bare && meets(THREE, row, origin, direction);
            if (at && at.x >= span[0] && at.x <= span[1]) {
                const off = b => Math.abs(at.x - b.x - b.w / 2) - b.w / 2;
                return { id: shown.reduce((a, b) => off(b) < off(a) ? b : a).id, distance: at.distance };
            }
            const onMenu = meets(THREE, menu.mesh, origin, direction);
            return onMenu && { id: menu.at(onMenu.x, onMenu.y), distance: onMenu.distance };
        },

        // A fingertip pushed through a button presses it. Returns the button pushed this frame.
        poke(tip, finger) {
            if (!row.visible) return null;
            if (pushedThrough(THREE, play, tip, finger)) return 'play';
            if (pushedThrough(THREE, more, tip, finger)) return 'more';
            const onMenu = pushedThrough(THREE, menu.mesh, tip, finger);
            if (onMenu) return menu.at(onMenu.x, onMenu.y);
            const at = pushedThrough(THREE, row, tip, finger);
            const b = at && shown.find(b => at.x >= b.x && at.x <= b.x + b.w);
            return b ? b.id : null;
        },

        hover(ids) {
            if (ids.join(' ') === hovered) return;
            hovered = ids.join(' ');
            drawRow();
            if (play.visible) drawPlay();
            if (more.visible) drawMore();
            menu.light(ids);
        },

        press(id) {
            if (menu.press(id)) return;
            if (id && actions[id]) actions[id]();
        },

        // For tests: a button's middle, in the world.
        center(id) {
            const inMenu = menu.shown() && menu.center(id);
            if (inMenu) return inMenu;
            if (id === 'more') return more.localToWorld(new THREE.Vector3());
            if (id === 'play') return play.localToWorld(new THREE.Vector3());
            const b = shown.find(b => b.id === id);
            return row.localToWorld(new THREE.Vector3(b.x + b.w / 2 - width / 2, 0, 0));
        }
    };
}
