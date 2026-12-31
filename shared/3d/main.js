// Arcade Town: walk around a small town and into its arcade, where every game has a
// cabinet or a table. In a browser or in VR.
// Design: docs/games/music-town/README.md
import * as THREE from '../vendor/three-r185/three.module.min.js';
import { START, PLACES, HALL, TABLES, CABINETS, walk, canStand, findPath, placeAt, inHall, doorOf, doorNear, nearestOpen, landing, SHOPS, ROOMS, STATIONS, areaAt, insideOf, outsideOf, throughDoor, doorway, stationOf, floorUnder, TOUCHABLE, LAMPS, TREES, STANDS, PLATFORMS, ROOF } from './town.js';
import { ARRIVE, CELLAR_ROOMS, CELLAR_SPOTS, inCellar, roomAt } from './cellar-plan.js';
import { cellarSave, keepRun, clock, HEARTS } from './cellar-rules.js';
import { GAMES } from './games.js';
import { makeMedalStand } from './medal-stand.js';
import { makeStall } from './pieces.js';
import { keepPortrait } from './portrait.js';
import { WEATHERS, tickets, ticketText, shortBy, owns, isHere, get, findPrize, prizeOptions, findBoost, boostsOf, picksOf, pickBoost, beginRun, endRun } from '../prizes.js';
import { buildWorld, fadeHouses } from './world.js';
import { makeCabinet, makeGameSign, makePointer } from './hall.js';
import { makePerson, dress, stride, flap } from './people.js';
import { LOOK_GROUPS, DEFAULT_LOOK, OUTFITS, WINGS, wears, loadLook, saveLook, shuffled } from './look.js';
import { TOWN_GROUPS, THEMES, PARTS, DEFAULT_STYLE, loadStyle, saveStyle, themeOf, partOf, fromTheme, mixed, FREE_PIECES } from './style.js';
import { ownClothes, keepClothes, ownPart, keepParts } from './own.js';
import { createCustomize } from './customize.js';
import { SLOTS, equip, thingsFor, canBeEmpty } from './bag.js';
import { ROOM, mirrored } from './shops.js';
import { LAB } from '../lab.js';
import { makeWonders } from './wonders.js';
import { makeWeather, LASTS } from './weather.js';
import { isMuted, setMuted, golden, twinkle, jump as jumpSound, bounce as bounceSound } from './sfx.js';
import { found, finds } from '../finds.js';
import { fly, GRAVITY, JUMP, BOUNCE } from './flight.js';
import { canMove, usual, isUsual, swapped, loadSpots, saveSpots } from './arrange.js';
import { isLowMotion } from './moving.js';
import { pullOf, STICK_REACH, RUN_FROM, RUN_UNTIL } from './thumb.js';
import { createMaps, makeBoard } from './map.js';
import { createVR } from './vr.js';
import { createDurakTable } from './durak-table.js';
import { createGameScreen } from './game-screen.js';
import { createPuzzleRoom, PUZZLES } from './puzzle-room.js';
import { playedAt } from '../stats.js';
import { vrSupported, inHeadset } from '../vr/actions.js';

const SPEED = 4.5;             // meters a second
const LATE = 0.12;             // seconds a jump may come too early, or after you left the edge
const LEAPS = 450;             // milliseconds after a thumb lets go in which Jump still leaps the way you walked
const STUCK_AFTER = 1.5, STUCK_WITHIN = 0.6, STUCK_OFFER = 6;     // seconds you push without getting this many meters away, and how long help stays
const RUNS = 1.7;             // times as fast while you run
const TAP = inHeadset() ? 30 : 10;       // pixels a tap may drift; a pointing hand shakes more
const SLIDE = 14;              // pixels from a button, which a thumb may lean on
const PAD_REACH = 70;         // pixels, on the stick a headset's window has
const SCROLL_WALKS = 200;     // milliseconds a step from a headset's thumbstick lasts, until the next one
const SAVED_SPOT = 'arcadeTown_spot';
const TAP_NEAR = 2.5;          // how far from open ground a tap may land and still walk you there

const WHITE = new THREE.Color(1, 1, 1);

// Where the camera hangs, seen from you, and the point it looks at.
const VIEWS = {
    town: { from: [0, 6.2, 11.5], at: [0, 2.2, -4] },
    arcade: { from: [0, 5.8, 8.3], at: [0, 1.1, -1.8] },
    room: { from: [0, 4.3, 6.6], at: [0, 1.2, -1.6] },
    cellar: { from: [0, 8.4, 6.6], at: [0, 0.3, -1.1] },
    welcome: { from: [4.5, 2.4, 9], at: [0, 4.4, -9] },
    // While you change how you look: in front of you, from head to toe or close to the face.
    whole: { from: [0, 1.35, 4], at: [0, 0.95, 0] },
    face: { from: [0, 1.5, 2.3], at: [0, 1.32, 0] }
};

// While you change the town: the part you are changing, wherever you stand yourself.
const SIGHTS = {
    theme: { from: [0.3, 8, 17.5], at: [0, 1.5, -6] },
    stands: { from: [0, 3.2, 4.5], at: [0, 1.7, -6.7] },
    houses: { from: [-9.8, 6, 28.5], at: [-10.2, 2.4, 12] },
    outdoors: { from: [15, 5, -16.5], at: [17, 1.3, -29] },
    arcade: { from: [0, 4, 5.5], at: [0, 3.4, -8] },
    inside: { from: [0, 6, -3.4], at: [0, 0.8, -14.5] }
};

// The two by the arcade's door are seen together, any other from in front of it.
function sightOf(key) {
    const { x, z } = STANDS.find(s => s.key === key);
    return key === 'standLeft' || key === 'standRight' ? SIGHTS.stands : { from: [x, 3, z + 5.6], at: [x, 1.1, z] };
}

const $ = id => document.getElementById(id);
const canvas = $('town');

function fail(text) {
    $('problem').textContent = text;
    $('problem').hidden = false;
    if (!$('start').hidden || !renderer) {
        $('start').hidden = false;
        return;
    }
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

    const world = buildWorld();
    const { scene, houses, hallLight, air } = world;
    const rig = new THREE.Group();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);
    rig.add(camera);
    scene.add(rig);

    // The map: beside you, on the whole screen, and on a board on the square.
    const board = makeBoard();
    scene.add(board.board);
    const maps = createMaps({ mini: $('mini'), full: $('map'), onClose: () => history.back(),
        go(to) {
            const there = landing(to);
            if (!there) return;
            Object.assign(spot, there);
            heading = 0;
            showArea();
            history.back();
        }
    });
    let reading = false;      // a card is open over the town: the map, or how to play in VR
    function openCard(show) {
        if (reading || changing || playing || !entered || inVR) return;
        keys.clear();
        dropStick();
        route = null;
        reading = true;
        show();
        history.pushState({ card: true }, '');
    }
    const openMap = () => openCard(() => maps.open(spot, heading));
    function closeCard() {
        if (!reading) return;
        reading = false;
        const opener = !$('done').hidden ? null : $('map').hidden ? 'vr-open' : 'mini';
        maps.close();
        $('vr-info').hidden = $('done').hidden = true;
        if (opener) $(opener).focus({ preventScroll: true });
        const act = afterCard;
        afterCard = null;
        if (act) act();
    }
    $('vr-open').addEventListener('click', () => openCard(() => {
        $('vr-info').hidden = false;
        $('vr-close').focus({ preventScroll: true });
    }));
    $('vr-close').addEventListener('click', () => history.back());
    $('vr-info').addEventListener('click', e => { if (e.target === $('vr-info')) history.back(); });
    $('mini').addEventListener('click', openMap);

    // Day and night follow the arcade's light or dark mode, unless you chose a time of day.
    let style = loadStyle();
    let dark = null;
    const weather = makeWeather();
    function decorate(next = style) {
        style = next;
        dark = document.body.classList.contains('dark-mode');
        if (world.setStyle(style, dark, weather.now())) renderer.shadowMap.needsUpdate = true;
        board.setStyle(style);
        maps.setStyle(style);
    }
    new MutationObserver(() => {
        if (dark !== document.body.classList.contains('dark-mode')) decorate();
    }).observe(document.body, { attributeFilter: ['class'] });
    decorate();

    let look = loadLook();
    const me = makePerson();
    const twin = makePerson();       // you in the Wardrobe's mirror
    let fitting = false;             // you choose what is on your back: your wings are off, to show it
    function wear(next) {
        look = next;
        for (const person of [me, twin]) dress(person, fitting ? { ...look, wings: 'none' } : look).traverse(o => { o.castShadow = o.receiveShadow = false; });
    }
    function fit(on) {
        if (fitting === on) return;
        fitting = on;
        wear(look);
    }
    wear(look);
    keepClothes(look);
    keepParts(style);
    const shade = new THREE.Mesh(
        new THREE.CircleGeometry(0.34, 24).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x180f38, transparent: true, opacity: 0.3 }));
    scene.add(me, twin, shade);
    // Indoors you take the light of the lamps.
    const light = inside => {
        me.userData.paint.color.copy(inside || (changing && changing.view) ? hallLight : WHITE);
        twin.userData.paint.color.copy(hallLight);
    };
    const pointer = makePointer();
    scene.add(pointer);

    // Each game: where it stands, its sign, and what you can tap or point at to choose it.
    const shops = SHOPS.map(shop => ({ ...shop, at: shop.slug, shop: true, best: () => '' }));
    const mapBoard = { slug: 'map', at: 'map', name: 'Map', verb: 'Open the map', color: '#4a8df0', map: true, best: () => '' };
    const medalStand = makeMedalStand();
    scene.add(medalStand.stand);
    const medals = { slug: 'medals', at: 'medals', name: 'Medals', says: 'See your medals', color: '#ffd166', url: 'medals.html', over: true, best: medalStand.count };
    const stall = makeStall();
    scene.add(stall);
    const prizes = { slug: 'prizes', at: 'prizes', name: 'Prizes', says: 'See the prizes', color: '#ff5570', url: 'prizes.html', over: true, best: () => `You have ${ticketText(tickets())}` };
    // In a shop's room, what each thing does: an outfit or a theme is on you, or on the town, at
    // once; the mirror and the bench have every choice there is.
    const stationGame = ({ name: at, room }) => {
        const [kind, n] = at.split(' '), color = (SHOPS.find(s => s.slug === room) || { color: '#6ff5d0' }).color;
        const use = { slug: at.replace(' ', '-'), at, color, room, best: () => '' };
        if (kind === 'outfit') {
            const { name, wear: parts } = OUTFITS[n - 1];
            return { ...use, name, verb: 'Put it on', done: 'You’re wearing it', hint: 'Look at yourself in the mirror', isOn: () => wears(look, parts), act() { wear({ ...look, ...parts }); saveLook(look); } };
        }
        if (kind === 'theme') {
            const id = Object.keys(THEMES)[n - 1];
            const name = TOWN_GROUPS[0].fields[0].options.find(o => o[0] === id)[1];
            return { ...use, name, verb: 'Use this theme', done: 'The town looks like this', hint: 'Go outside to see it', isOn: () => themeOf(style) === id, act() { decorate({ ...style, ...THEMES[id] }); saveStyle(style); } };
        }
        if (n === 'out') return { ...use, name: 'Way out', verb: 'Go outside', hint: 'Or walk over the mat', act: () => goThrough({ slug: room, into: false }) };
        if (kind === 'draft') {
            const { slug, name, emoji, url, color, shelved } = LAB[n - 1];
            return { ...use, slug, name, emoji, url, color, verb: `▶ Play ${name}`, hint: shelved ? 'Once in the arcade' : 'A prototype, rough on purpose', best: () => shelved ? 'Once in the arcade' : 'A prototype, rough on purpose' };
        }
        if (kind === 'globe') return weatherUse(use, WEATHERS[n - 1]);
        if (kind === 'cellar') return { ...use, name: 'Cellar', verb: 'Go down to the cellar', hint: 'Something moves down there', best: fastest, act: goDown };
        if (room === 'cellar') return cellarUse(use, at);
        const shop = SHOPS.find(s => s.slug === room);
        return { ...use, name: kind === 'mirror' ? 'Mirror' : 'Your town', verb: shop.verb, hint: 'Your choices are on a board', act: () => inVR ? visitInVR(shop) : visit(shop) };
    };
    // A globe with special weather. You pay when you walk out into it, so until then it can go back.
    function weatherUse(use, { id, name, start, stop, price }) {
        const about = () => {
            const minutes = weather.minutes(id), time = minutes === 1 ? '1 minute' : minutes + ' minutes';
            if (weather.now() !== id) return minutes ? `${time} left` : `${ticketText(price)} for ${LASTS / 60} minutes outside`;
            return minutes ? `${time} left. It only counts outside` : `Go outside to see it, for ${ticketText(price)}`;
        };
        return { ...use, name, done: `${name}: not enough tickets`, isOn: () => !weather.canHave(id), get hint() { return about(); }, best: about,
            get verb() { return weather.now() !== id ? start : weather.minutes(id) ? stop : 'Put it back'; },
            act() {
                if (this.isOn()) return;
                weather.toggle(id);
                if (weather.now()) twinkle();
                decorate();
                showPrompt();
            } };
    }
    function runWeather(dt) {
        const { began, over } = WEATHERS.find(w => w.id === weather.now()) || {};
        const news = weather.tick(dt);
        if (!news) return;
        if (news !== 'began') decorate();
        say(news === 'began' ? began : news === 'over' ? over : 'Not enough tickets for that weather now.');
    }
    // Where a falling star comes down: somewhere near, in the open.
    function starFalls() {
        const a = Math.random() * Math.PI * 2, far = 3 + Math.random() * 7;
        const at = nearestOpen({ x: spot.x + Math.sin(a) * far, z: spot.z + Math.cos(a) * far });
        return areaAt(at.x, at.z) === 'town' ? at : null;
    }
    // The little surprises. Those you can walk up to have the button too.
    const stillPlease = matchMedia('(prefers-reduced-motion: reduce)');
    const wonders = makeWonders(scene, { sitter: world.sitter, pieceAt: world.pieceAt, style: () => style,
        calm: () => stillPlease.matches || inVR && isLowMotion(vr.moving()) });
    const wonderful = TOUCHABLE.map(at => ({ slug: at, at, wonder: true, best: () => '', ...{
        fountain: { name: 'Fountain', verb: 'Toss a coin', hint: 'Make a wish' },
        pond: { name: 'Pond', verb: 'Wake the fish', hint: 'Or put your hand in the water' },
        neighbor: { name: 'Neighbor', verb: 'Say hello', hint: 'They like visitors' }
    }[at], act: () => wonders.play(at, new THREE.Vector3(spot.x, inVR ? vr.head.position.y - 0.4 : 1.1, spot.z)) }));
    // Every spot for a decoration: you choose what stands on it right there.
    const decorations = STANDS.map(({ key, name }) => ({ slug: key, at: key, wonder: true, name, best: () => '',
        get verb() { return world.pieceAt(key) ? 'Change the decoration' : 'Decorate this spot'; }, hint: 'Your choices are on a board',
        act() {
            decorating = key;
            const shop = { slug: 'town', tab: 'town', group: 'stands' };
            if (inVR) visitInVR(shop);
            else visit(shop);
        } }));
    // A lamp or a tree is there to be found: a thumb taps it. With a keyboard or
    // a controller it has the button too, when you stand by it.
    const little = [
        ...LAMPS.map((at, i) => ({ ...at, slug: `lamp ${i + 1}`, name: 'Lamp', verb: 'Tap the lamp' })),
        ...TREES.map((at, i) => ({ ...at, slug: `tree ${i + 1}`, name: 'Tree', verb: 'Shake the tree' }))
    ].map(({ x, z, r = 0.2, ...game }) => {
        const sign = new THREE.Object3D();
        sign.position.set(x, 1, z);
        return { x, z, reach: r + 1.6, sign, targets: [], game: { ...game, wonder: true, best: () => '', act: () => wonders.play(game.slug, spot) } };
    });
    let spots = loadSpots();         // which cabinet spot each game is on
    const makeDoor = game => {
        const at = spots[game.slug] || game.at, place = doorOf(at);
        if (game.wonder) {
            const sign = new THREE.Object3D();         // nothing to read, only where to look
            sign.position.set(place.sign.x, place.sign.y, place.sign.z);
            return { ...place, game, sign, targets: [] };
        }
        const sign = makeGameSign(game, place.sign);
        scene.add(sign);
        if (game.map) return { ...place, game, sign, targets: [sign, ...board.targets] };
        if (game === medals) return { ...place, game, sign, targets: [sign, ...medalStand.stand.children] };
        if (game === prizes) return { ...place, game, sign, targets: [sign, ...stall.children] };
        if (game.shop) {
            const front = new THREE.Mesh(new THREE.BoxGeometry(1, 3.4, 3));
            front.position.set(game.x, 1.7, game.z);
            front.visible = false;         // only there to be pointed at
            scene.add(front);
            return { ...place, game, sign, targets: [sign, front] };
        }
        if (game.room) {
            const s = stationOf(game.at);
            sign.scale.setScalar(sign.userData.size = s.name.startsWith('globe') ? 0.42 : 0.62);      // they stand close together
            const box = new THREE.Mesh(new THREE.BoxGeometry(...{ mirror: [2, 3, 0.6], outfit: [1.1, 2, 1.1], theme: [1.3, 1.3, 1.3], bench: [1.8, 1.4, 1.8], globe: [1.1, 1.7, 1.1], draft: [1.3, 2.5, 1.3], stairs: [1.9, 1.8, 1.6], ...Object.fromEntries(['weapon', 'hammer', 'yoyo', 'friend', 'jar'].map(name => [name, [0.8, 1.6, 0.8]])), chest: [1.4, 1.2, 1.1] }[s.name.split(' ')[0]] || [1.9, 2.4, 0.3]));
            box.position.set(s.x, box.geometry.parameters.height / 2, s.z);
            box.visible = false;           // only there to be pointed at
            scene.add(box);
            return { ...place, game, sign, targets: [sign, box] };
        }
        const cabinet = CABINETS.find(c => c.name === at);
        if (cabinet) {
            const made = makeCabinet(game, cabinet);
            scene.add(made);
            return { ...place, game, sign, cabinet: made, home: cabinet, screen: made.userData.screen, targets: [sign, ...made.children] };
        }
        const table = TABLES.find(t => t.name === game.at);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.9, 16));
        top.position.set(table.x, 0.45, table.z);
        top.visible = false;               // only there to be pointed at
        scene.add(top);
        return { ...place, game, sign, targets: [sign, top] };
    };
    const doors = [...GAMES, medals, prizes, ...shops, mapBoard, ...STATIONS.filter(s => s.room !== 'labroom').map(stationGame), ...wonderful, ...decorations].map(makeDoor);
    // What you can point at or tap from here: only what is on your side of the walls.
    const inAreas = { labroom: [], cellar: [] };
    for (const d of doors) (inAreas[areaAt(d.x, d.z)] ||= []).push(...d.targets);
    inAreas.town.push(...wonders.targets);
    const areaNow = () => areaAt(spot.x, spot.z, spot.up);
    // The cabinet you carry would be in the way of what is behind it.
    const inView = () => carrying ? inAreas[areaNow()].filter(o => o.parent !== carrying.cabinet) : inAreas[areaNow()];
    // The Lab loads when you first go in, so that the town doesn't wait for it.
    let lab = null, labComing = null, waiting = false;
    function addDoors(stations, area) {
        for (const d of stations.map(stationGame).map(makeDoor)) {
            lightUp(d, false);
            doors.push(d);
            stops.push(stopAt(d));
            inAreas[area].push(...d.targets);
        }
    }
    function openLab() {
        return labComing ||= import('./lab-room.js').then(({ buildLab }) => {
            const made = buildLab(world.lampPaint);
            scene.add(made.room);
            world.rooms.labroom = made;
            addDoors(STATIONS.filter(s => s.room === 'labroom'), 'labroom');
            lab = made;
        }).catch(problem => {
            labComing = null;          // the next try may find the network again
            throw problem;
        });
    }
    // Does this once the Lab is there: at once, or a moment later.
    function withLab(act) {
        if (lab) return act();
        if (waiting) return;
        waiting = true;
        say('Opening the Lab…');
        openLab().then(act, () => {
            backToSquare();
            say('The Lab didn’t load. Check your connection and try again.');
        }).finally(() => { waiting = false; });
    }
    const say = words => inVR ? vr.tell(words) : tell(words);

    // ─── The cellar under the Lab: cellar.js draws it, cellar-rules.js has the fighting ──

    let cellar = null, below = false;         // below: you are down there
    const push = { x: 0, z: 0 };              // what hit you shoves you back, on a screen
    const fastest = () => {
        const had = cellarSave();
        return had ? `Your fastest: ${clock(had.best)}` : 'Something moves down there';
    };
    function cellarUse(use, at) {
        if (at === 'stairs') return { ...use, name: 'Stairs', verb: 'Go back up', hint: 'Your place down here is kept', act: () => goUp() };
        if (at === 'weapon') return { ...use, off: () => cellar.run().begun, name: 'Joystick', verb: 'Take the giant joystick', done: 'It’s in your hand', hint: 'For whatever is through that door', isOn: () => cellar.run().armed && cellar.run().kit === 'joystick', act() {
            if (this.isOn()) return;
            cellar.arm('joystick');
            pickBoost('cellar', 'hand');
            say(howToHit());
            $('hint').hidden = true;
            showPrompt();
        } };
        const boost = findBoost('cellar', at);
        if (boost) return boostUse(use, boost);
        const { run } = cellar;
        return { ...use, name: 'Chest', off: () => !run().opened && !run().canOpen(),
            get verb() { return run().opened ? 'Go up to the Lab' : 'Open the chest'; },
            get hint() { return run().opened ? 'You cleared the dungeon' : 'You made it to the end'; },
            best() { return this.hint; }, act: () => run().opened ? goUp() : openChest() };
    }
    const howToHit = () => inVR ? 'Swing your hand to hit.' : using === 'key' ? 'Space hits. Hold it to keep hitting.' : 'Hit with the round button.';
    // What you hold down there that costs tickets: at most one for your hand and one for your side.
    const taken = () => [cellar.run().armed && cellar.run().kit, cellar.run().side].map(id => findBoost('cellar', id)).filter(Boolean);
    // A stand with one of them. Nothing is paid until the first fight begins, so it can go back.
    function boostUse(use, boost) {
        const { id, name, place, price } = boost, inHand = place === 'hand', run = () => cellar.run();
        const holds = () => taken().includes(boost);
        const enough = () => tickets() >= price + taken().filter(b => b.place !== place).reduce((sum, b) => sum + b.price, 0);
        const about = `${boost.gives}, but ${boost.takes}. ${ticketText(price)} a run`;
        return { ...use, name, color: inHand ? '#ffd166' : '#6ff5d0', hint: about, best: () => about,
            off: () => run().begun, isOn: () => holds() && inHand || !holds() && !enough(),
            get done() { return holds() ? 'It’s in your hand' : `${name}: not enough tickets`; },
            get verb() { return holds() ? 'Put it back' : `Take the ${name.toLowerCase()}`; },
            act() {
                if (this.isOn()) return;
                if (inHand) cellar.arm(id);
                else cellar.beside(holds() ? null : id);
                pickBoost('cellar', place, holds() ? id : '');
                if (holds()) say(inHand ? `${name}! ${howToHit()}` : run().armed ? `${name} at your side.` : `${name} at your side. Now something for your hand.`);
                $('hint').hidden = true;
                showPrompt();
            } };
    }
    function openChest() {
        const used = taken(), seconds = cellar.run().openChest();
        if (seconds === null) return;
        endRun('cellar');
        const { first, fastest } = keepRun(seconds), best = cellarSave().best;
        golden();
        wonders.glitter(spot.x, 1, spot.z - 1, 40);
        found('town-cellar');
        const time = first ? `Your time: ${clock(seconds)}.` : fastest ? `${clock(seconds)}, your fastest yet!` : `Your time: ${clock(seconds)}. Your fastest: ${clock(best)}.`;
        if (inVR) return say(`Dungeon cleared! ${time} Go up, or walk back to the first room to play again.`);
        // The end, on a card: what you did, what you got, and what you can do now.
        $('done-time').textContent = time;
        $('done-got').textContent = [first && 'You found a little goo to wear. It’s in your Wardrobe.', used.length && `Used up: ${used.map(b => b.name.toLowerCase()).join(' and ')}.`].filter(Boolean).join(' ');
        $('done-got').hidden = !$('done-got').textContent;
        showPrompt();
        openCard(() => {
            $('done').hidden = false;
            $('done-again').focus({ preventScroll: true });
        });
    }
    // The card closes the way every card does, and then this happens.
    let afterCard = null;
    const leaveCard = act => () => {
        afterCard = act;
        history.back();
    };
    $('done-close').addEventListener('click', leaveCard(null));
    $('done').addEventListener('click', e => { if (e.target === $('done')) history.back(); });
    $('done-again').addEventListener('click', leaveCard(() => {
        arrive(ARRIVE);
        startAgain();
    }));
    $('done-up').addEventListener('click', leaveCard(() => goUp()));
    // After the chest, the first room is where the next run begins.
    function startAgain() {
        cellar.begin();
        if (!inVR) place = placeAt(spot.x, spot.z);
        say('A new run: the cellar has filled up again.');
        showPrompt();
    }
    function openCellar() {
        return import('./cellar.js').then(({ buildCellar }) => {
            if (cellar) return;
            cellar = buildCellar(scene, hallLight, {
                say, glitter: wonders.glitter, changed: showPrompt,
                hurt(dx, dz, hearts) {
                    const far = Math.hypot(dx, dz) || 1;
                    if (inVR) {
                        const hand = vr.weapon();
                        if (hand) hand.buzz(1, 150);
                        if (hearts) vr.tell(`Ouch! ${hearts === 1 ? 'One heart' : hearts + ' hearts'} left.`);
                    } else Object.assign(push, { x: dx / far * 5, z: dz / far * 5 });
                },
                began() {
                    const boosts = taken();
                    beginRun('cellar', boosts);
                    if (boosts.length) say(`${ticketText(boosts.reduce((sum, b) => sum + b.price, 0))} for this run. Good luck!`);
                },
                kept() {
                    const had = boostsOf('cellar'), at = place => had.find(b => b.place === place)?.id;
                    return had.length ? { hand: at('hand') || 'joystick', side: at('side') || null } : null;
                },
                picked() {
                    const picks = picksOf('cellar'), cost = Object.values(picks).reduce((sum, id) => sum + findBoost('cellar', id).price, 0);
                    return tickets() < cost ? {} : picks;
                },
                out() {
                    endRun('cellar');
                    goUp('Out of hearts! You wake up in the Lab, and the cellar has filled up again.');
                }
            });
            cellar.begin();
            addDoors(CELLAR_SPOTS, 'cellar');
        });
    }
    function goDown() {
        if (waiting) return;
        waiting = true;
        if (!cellar) say('Opening the cellar…');
        openCellar().then(() => {
            cellar.begin();
            arrive(ARRIVE);
            if (taken().length) {
                const { begun, armed } = cellar.run();
                if (!inVR) place = placeAt(spot.x, spot.z);      // or its name would take their place
                say(`You ${begun ? 'still ' : ''}have your ${taken().map(b => b.name.toLowerCase()).join(' and ')}.${armed ? '' : ' Now something for your hand.'}`);
            } else if (inVR) say(cellar.run().armed ? 'Back in the cellar.' : 'Take something for your hand from a stand.');
        }, () => say('The cellar didn’t load. Check your connection and try again.')).finally(() => { waiting = false; });
    }
    const cellarDoor = { ...stationOf('cellar').stand, aim: { x: stationOf('cellar').x, z: -5 } };
    function goUp(words = '') {
        withLab(() => {
            arrive(cellarDoor);
            if (!words) return;
            if (!inVR) place = placeAt(spot.x, spot.z);      // or its name would take their place
            say(words);
        });
    }
    // One swing with the joystick: Space, the round button or a controller's right one.
    function hit() {
        if (!cellar.run().armed) return;
        const facing = cellar.swing(spot, heading);
        if (facing === null) return;
        hitWaits = 0;
        heading = facing;
    }
    let hitWaits = 0;            // a press that came too soon counts until then
    let heartsShown = -1;
    function showHearts() {
        const now = below && cellar.run().armed && !inVR && !changing ? cellar.run().hearts : -1;
        if (now === heartsShown) return;
        const lost = now >= 0 && now < heartsShown && cellar.run().begun;
        heartsShown = now;
        const row = $('hearts');
        row.hidden = now < 0;
        if (now < 0) return;
        row.setAttribute('aria-label', `${now} of ${cellar.run().most} hearts`);
        [...row.children].forEach((heart, i) => {
            heart.classList.toggle('lost', i >= now);
            heart.style.display = i < cellar.run().most ? '' : 'none';
        });
        if (lost && !stillPlease.matches) row.animate([{ transform: 'translateX(-50%) scale(1.25)' }, { transform: 'translateX(-50%)' }], 300);
    }
    // Every frame, wherever you are.
    function runCellar(dt) {
        if (!cellar) return;
        const now = areaNow() === 'cellar';
        if (below && !now) cellar.leave();
        if (below !== now) {
            below = now;
            push.x = push.z = 0;
            $('jump').textContent = now ? 'Hit' : 'Jump';
            document.body.classList.toggle('below', now);
        }
        showHearts();
        if (!now) return;
        if (cellar.run().opened && !reading && roomAt(spot.x, spot.z, 0.7) === 0) startAgain();
        const paused = Boolean(changing || reading || menuOpen || gameScreen || inVR && vr.menu.showing());
        if (!inVR && !paused) {
            if (jumpHeld.size || hitWaits > performance.now()) hit();
            else hitWaits = 0;
            if (push.x || push.z) {
                Object.assign(spot, walk(spot, push.x * dt, push.z * dt));
                const slow = Math.exp(-dt * 9);
                Object.assign(push, Math.hypot(push.x, push.z) < 0.3 ? { x: 0, z: 0 } : { x: push.x * slow, z: push.z * slow });
            }
            cellar.hold(me, dt);
        }
        // Nothing can hurt you for a moment after it did: you flicker.
        me.visible = !inVR && !(cellar.run().isSafe() && !stillPlease.matches && Math.floor(performance.now() / 90) % 2);
        for (const { game, sign } of doors) if (game.room === 'cellar') sign.visible = cellar.shows(sign.position) && !(game.off && game.off());
        cellar.update(dt, spot, { eye: camera.position, inVR, paused, calm: stillPlease.matches || inVR && isLowMotion(vr.moving()), hand: inVR ? vr.weapon() : null, rig });
    }
    const doorAt = object => doors.find(d => d.targets.includes(object));

    // Coming back from a game, you stand where you left the town.
    const stood = savedSpot(), saved = stood && inCellar(stood.x) ? { ...cellarDoor, heading: 0 } : stood;
    // Durak's own page sends a headset here, and so do the puzzles': ?table=durak.
    const wanted = new URLSearchParams(location.search).get('table');
    const straightTo = inHeadset() && doors.find(d => d.game.slug === wanted && (wanted === 'durak' || PUZZLES[wanted]));
    let sitNext = false;
    const spot = straightTo ? nearestOpen(straightTo.stand) : saved ? nearestOpen(saved) : { x: START.x, z: START.z };
    spot.up = 0;              // how far your feet are above the ground
    let heading = saved ? saved.heading : 0;          // 0 faces north
    let door = null;          // the door you stand at
    let playing = null;       // the game open over the town
    let entered = false;
    let inVR = false;
    let route = null;         // { points, door }: walking to a spot you tapped
    let stepping = 0;         // from standing, 0, to walking, 1, and a little more when you run
    let gait = 1;             // times your walking speed, now
    let phase = 0;
    let indoors = 0;          // from the town's view, 0, to the arcade's, 1
    let arriving = saved ? 0 : 1.6;   // seconds the first camera move takes its time
    let place = null;

    // The arcade's player, loaded by settings.js. Music only plays once you start it there.
    const music = {
        isOn: () => Boolean(window.KamekoMusic && window.KamekoMusic.isPlaying()),
        toggle: () => window.KamekoMusic && window.KamekoMusic.toggle(),
        hold: away => window.KamekoMusic && window.KamekoMusic.hold(away),
        setVR: value => window.KamekoMusic && window.KamekoMusic.setVR(value)
    };
    // Where a bare hand in VR can go with one pinch: every game or shop on your side of the
    // arcade's walls, and the way in or out.
    const stopAt = d => {
        const table = TABLES.find(t => t.name === d.game.at);
        return { ...nearestOpen(d.stand), game: d.game, targets: d.targets, area: areaAt(d.x, d.z), aim: { x: d.sign.position.x, y: table ? 1 : d.game.room ? 1.1 : 1.35, z: d.sign.position.z } };
    };
    const stops = doors.filter(d => !d.game.wonder).map(stopAt);
    const front = HALL.z + HALL.d / 2;
    const wayIn = { x: HALL.x, z: HALL.z + 3.6, aim: { x: HALL.x, y: 1.6, z: HALL.z }, area: 'town' };
    const wayOut = { x: HALL.x, z: front + 3, aim: { x: HALL.x, y: 1.4, z: front + 8 }, area: 'arcade' };
    // In reach of where you stand, a bare hand in VR finds the next step up or down.
    const steps = PLATFORMS.filter(p => p.step || p.roof).map(p => ({ x: p.x, z: p.z, up: p.top, aim: { x: p.x, y: p.top, z: p.z }, step: true }));
    steps.push({ x: 8.2, z: -16.1, up: ROOF, aim: { x: 9, y: ROOF, z: -16.1 }, step: true });
    // ─── Moving a game: pick its cabinet up, take it to another, and they swap ──

    let carrying = null;      // the door of the game you carry
    function pickUpGame() {
        if (carrying || !door || !door.cabinet) return;
        carrying = door;
        golden();
        if (inVR) vr.tell('Take it to another game, then press Swap.');
        showPrompt();
    }
    function putDown() {
        carrying = null;
        showPrompt();
    }
    // Where each game stands from now on. The cabinets glide there by themselves.
    function arrange(next) {
        carrying = null;
        spots = next;
        saveSpots(spots);
        for (const d of doors.filter(d => d.cabinet)) {
            const place = doorOf(spots[d.game.slug]);
            Object.assign(d, place, { sign: d.sign, home: CABINETS.find(c => c.name === spots[d.game.slug]) });
            d.sign.position.set(place.sign.x, place.sign.y, place.sign.z);
            const stop = stops.find(s => s.game === d.game);
            Object.assign(stop, nearestOpen(d.stand));
            Object.assign(stop.aim, { x: place.sign.x, z: place.sign.z });
        }
        route = null;
        lightUp(door, false);
        door = null;
        showPrompt();
    }
    const swapWith = other => {
        const a = carrying.game, b = other.game;
        arrange(swapped(spots, a.slug, b.slug));
        bounceSound();
        const text = `Swapped with ${b.name}`;
        if (inVR) vr.tell(text + '.');
        else tell(text);
    };
    const putAllBack = () => arrange(usual());
    // What you carry is small and floats over your head. In a headset it floats beside you.
    const carriedTo = new THREE.Vector3();
    function moveCabinets(dt, now) {
        if (carrying && areaNow() !== 'arcade') putDown();
        const still = stillPlease.matches || inVR && isLowMotion(vr.moving());
        const ease = still ? 1 : 1 - Math.exp(-dt * 7);
        for (const { cabinet, home, game } of doors) {
            if (!cabinet) continue;
            const carried = carrying && carrying.game === game;
            if (!carried) carriedTo.set(home.x, 0, home.z);
            else if (inVR) {
                const { position, forward } = vr.head, flat = Math.hypot(forward.x, forward.z) || 1;
                const x = forward.x / flat, z = forward.z / flat;
                carriedTo.set(position.x + x * 0.9 + z * 0.5, position.y - 0.45, position.z + z * 0.9 - x * 0.5);
            } else carriedTo.set(spot.x, 2.15 + (still ? 0 : Math.sin(now / 350) * 0.05), spot.z);
            cabinet.position.lerp(carriedTo, carried && !inVR ? Math.max(ease, 0.3) : ease);
            const size = cabinet.scale.x + ((carried ? inVR ? 0.13 : 0.32 : 1) - cabinet.scale.x) * ease;
            cabinet.scale.setScalar(size);
        }
    }

    function places({ x, z }) {
        const near = steps.filter(p => Math.abs(p.up - spot.up) < 1.2 && Math.hypot(p.x - x, p.z - z) < 4.5 && Math.hypot(p.x - x, p.z - z) > 0.8);
        if (spot.up > 1 && !vr.flying()) return near;
        const area = areaAt(x, z);
        for (const stop of stops) stop.here = Boolean(door && door.game === stop.game);
        return [...near, ...[...stops, wayIn, wayOut].filter(p => p.area === area && Math.hypot(p.x - x, p.z - z) < 22)];
    }
    let durakTable = null;    // made when you first sit down at it
    // Where the handheld menu in VR can take you: the places of the town, then the games.
    const notGames = stops.filter(s => s.game.shop || s.game.map || s.game === medals || s.game === prizes);
    const square = { ...START, aim: HALL };
    const shortcuts = [
        { id: 'square', text: 'The square', group: 'Places', to: square },
        { id: 'arcade', text: 'The arcade', group: 'Places', to: { x: HALL.x, z: HALL.z + 3.6, aim: { x: HALL.x, z: HALL.z - 5 } } },
        ...notGames.map(s => ({ id: s.game.slug, text: s.game.name, group: 'Places', to: s.game.shop ? insideOf(s.game.slug) : s })),
        ...['The porch', 'The garden'].map(name => {
            const place = PLACES.find(p => p.name === name);
            return { id: name.split(' ')[1], text: name, group: 'Places', to: { ...nearestOpen({ x: place.x, z: place.z }) } };
        }),
        ...stops.filter(s => !notGames.includes(s) && !s.game.room && !s.game.lab).map(s => ({ id: s.game.slug, text: s.game.name, group: 'Games', to: s }))
    ];
    function travel(id) {
        const { to } = shortcuts.find(s => s.id === id);
        if (id === 'labroom') withLab(() => vr.hopTo(to));
        else vr.hopTo(to);
    }

    // Out of the building you are in, to the square. False when you are outside already.
    function goOutside() {
        const area = areaNow();
        if (area === 'cellar') goUp();
        else if (area in ROOMS) goThrough({ slug: area, into: false });
        else if (area !== 'town') {
            if (inVR) vr.hopTo(wayOut);
            else {
                route = null;
                Object.assign(spot, { x: wayOut.x, z: wayOut.z });
                heading = Math.PI;
                indoors = 0;
                showArea();
                cut();
            }
        } else return false;
        return true;
    }

    // In at a shop's door, or out of it.
    // on: you walked there. Then you go on the way you were going, also if that was backwards.
    let through = null;       // where you came out of a door that you walked through, on a screen
    function goThrough({ slug, into, on = false }) {
        if (into && slug === 'labroom' && !lab) return withLab(() => goThrough({ slug, into, on }));
        const to = into ? insideOf(slug) : outsideOf(slug);
        if (inVR && on) to.turned = heading - doorway({ slug, into });
        arrive(to);
        through = on && !inVR ? { x: to.x, z: to.z } : null;
        if (!into && !inVR) keepPortrait(look);
    }

    // At once in another place, facing what it aims at.
    function arrive(to) {
        if (inVR) return vr.hopTo(to);
        route = null;
        Object.assign(spot, { x: to.x, z: to.z });
        heading = Math.atan2(to.x - to.aim.x, to.z - to.aim.z);
        showArea();
        cut();
    }

    // The view of where you are now, at once.
    function showArea(up = 0) {
        spot.up = up;
        rise = flying = null;
        indoors = areaNow() === 'town' ? 0 : 1;
        moveCamera(0);
    }

    // Stuck, or lost: back where the town starts.
    function backToSquare() {
        if (inVR) return vr.hopTo(square);
        route = null;
        Object.assign(spot, { x: START.x, z: START.z });
        heading = 0;
        $('unstuck').hidden = true;
        showArea();
        cut();
    }
    // You push, and get nowhere: a button offers the way out for a while.
    const pushing = { time: 0, x: 0, z: 0, offer: 0 };
    function watchStuck(dt, pushes) {
        if (Math.hypot(spot.x - pushing.x, spot.z - pushing.z) > STUCK_WITHIN) Object.assign(pushing, { time: 0, x: spot.x, z: spot.z, offer: 0 });
        else if (pushes && !below) pushing.time += dt;
        if (pushing.time > STUCK_AFTER) Object.assign(pushing, { time: 0, offer: STUCK_OFFER });
        pushing.offer = Math.max(0, pushing.offer - dt);
        $('unstuck').hidden = !pushing.offer;
    }
    $('unstuck').addEventListener('click', backToSquare);

    // Your stats, over the town or on the big screen. What time counts for: shared/stats.js.
    const stats = window.KamekoStats;
    const statsPage = { slug: 'stats', name: 'Your stats', url: 'stats.html', over: true };
    stats.follow(() => {
        if (playing) return null;                        // the page over the town counts its own
        if (gameScreen) return gameScreen.plays;
        return vr.isSeated() ? durakTable.plays : 'town';
    }, () => openGame(statsPage));
    let nextLook = 0;
    function countTime(now) {
        stats.beat();
        if (now < nextLook) return;
        nextLook = now + 5000;
        const words = stats.reminder();
        if (words) vr.tell(words);
    }

    const vr = createVR({ renderer, scene, camera, rig, music, inView, places, travel,
        shortcuts: () => shortcuts.map(s => ({ ...s, here: areaNow() === s.id && s.id !== 'arcade' || Boolean(door && !vr.isSeated() && door.game.slug === s.id) })),
        standUp: () => gameScreen ? closeGame() : vr.hopTo(nearestOpen(doorOf('left table').stand)),
        stats: {
            text: () => stats.shortStats(gameScreen ? gameScreen.plays || playedAt(`/games/${gameScreen.at}/`) : vr.isSeated() ? 'durak' : null),
            open: () => openGame(statsPage)
        },
        onPlay: () => door && openGame(door.game),
        winged: () => winged(),
        fights: () => below && (cellar.run().armed ? 'armed' : 'unarmed'),
        onMove: () => carrying ? putDown() : door && door.cabinet && pickUpGame(),
        arranged: { isUsual: () => isUsual(spots), reset: putAllBack },
        onOutside: goOutside,
        placeOf: object => stops.find(s => s.targets.includes(object)),
        exact: object => board.targets.includes(object) || Boolean(wonders.nameOf(object)),
        onTouch: (hand, tip) => wonders.touch(hand, tip),
        onPlace: at => openGame(at.game),
        onSign(sign, point, from) {
            const wonder = wonders.nameOf(sign);
            if (wonder) return wonders.play(wonder, from, point);
            if (board.targets.includes(sign)) {
                // On the board, the place you point at is where you go.
                const there = landing(board.spotAt(point));
                if (there) vr.hopTo(there);
                return;
            }
            const pointed = doorAt(sign);
            if (pointed === door) openGame(door.game);
            else vr.goTo(nearestOpen(pointed.stand));
        }
    });

    // ─── Screen ────────────────────────────────────────────────────────────

    // The canvas's own size on the page. innerWidth can be the old one while a phone turns, and on
    // an iPhone it shrinks when the page is zoomed; either stretched the picture.
    const size = { w: innerWidth || 1, h: innerHeight || 1 };
    function resize() {
        const { clientWidth: w, clientHeight: h } = canvas;
        if (inVR || !w || !h) return;
        Object.assign(size, { w, h });
        renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.fov = camera.aspect < 1 ? 58 : 42;
        camera.near = 0.3;          // further than in VR: tells surfaces close together apart
        camera.updateProjectionMatrix();
    }
    addEventListener('resize', resize);
    new ResizeObserver(resize).observe(canvas);
    // An iPhone zooms the page for two quick taps or two fingers, whatever it was told.
    for (const kind of ['gesturestart', 'gesturechange']) document.addEventListener(kind, e => e.preventDefault(), { passive: false });
    resize();

    function showPlace(x, z) {
        if (flying) return;            // you are over it, not in it
        const now = placeAt(x, z, spot.up);
        if (now === place) return;
        place = now;
        tell(now && now.name);
        if (now && now.secret) foundYard();
        if (now && spot.up >= ROOF) found('town-roof');
    }

    // The yard behind the arcade is on the map once you have been there.
    function foundYard() {
        if (finds().some(f => f.id === 'town-yard')) return;
        found('town-yard');
        board.setStyle(style);
        wonders.glitter(spot.x, spot.up + 1.6, spot.z, 40);
        golden();
        say('You found the back yard!');
    }
    // You stepped on a stone. all: the last of them.
    function playedStone({ x, z }, all) {
        wonders.glitter(x, 0.3, z, all ? 30 : 6);
        if (!all) return;
        found('town-stones');
        wonders.fireworks(spot);
        say('Every stone sang!');
    }

    // A line at the top for a moment, or nothing.
    function tell(text) {
        if (text) $('place').textContent = text;
        $('place').classList.toggle('show', Boolean(text));
        clearTimeout(tell.timer);
        tell.timer = setTimeout(() => $('place').classList.remove('show'), 3500);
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
        if (carrying && canMove(game.slug)) return game === carrying.game ? putDown() : swapWith(doors.find(d => d.game === game));
        if (carrying) putDown();
        if (game.shop || game.lab) return goThrough({ slug: game.shop ? game.slug : 'labroom', into: true });
        if (game.act) {
            game.act();
            return vr.panel.showing() || showPrompt();
        }
        if (game.map) return inVR ? vr.goTo(nearestOpen(doorOf('map').stand)) : openMap();
        sessionStorage.setItem(SAVED_SPOT, JSON.stringify({ x: spot.x, z: spot.z, heading }));
        if (inVR && game.slug === 'durak') {
            sitDown();
        } else if (inVR) {
            if (PUZZLES[game.slug]) playPuzzle(game);
            else playOnScreen(game);
        } else if (game.over) {
            openOver(game);
        } else {
            location.href = game.url;
        }
    }

    // Every other game: its page on a big screen, or its own VR mode if it has one.
    let gameScreen = null, puzzleOpening = false;
    function playOnScreen(game) {
        if (gameScreen) return;
        const here = nearestOpen(spot);
        gameScreen = createGameScreen(scene, game, here, {
            back: closeGame,
            menu: () => vr.toggleMenu(),
            left() {
                gameScreen = null;
                refresh();
            },
            lend: async guest => {
                await vr.lend(guest);
                closeGame();
            }
        });
        vr.sit(gameScreen);
    }

    // The calm puzzles have a board of their own in front of you.
    async function playPuzzle(game) {
        if (gameScreen || puzzleOpening) return;
        puzzleOpening = true;
        try {
            const puzzle = await PUZZLES[game.slug]();
            if (!inVR) return;
            gameScreen = createPuzzleRoom(scene, puzzle, nearestOpen(spot), {
                back: closeGame,
                menu: () => vr.toggleMenu(),
                left() {
                    gameScreen = null;
                    door = null;
                }
            });
            vr.sit(gameScreen);
        } catch (err) {
            console.warn(`${game.name} could not open its board, so it plays on the screen`, err);
            if (inVR) playOnScreen(game);
        } finally {
            puzzleOpening = false;
        }
    }

    // Back to where you stood in the town.
    function closeGame() {
        if (gameScreen) vr.hopTo(gameScreen.head);
    }

    function sitDown() {
        if (!durakTable) {
            const at = doors.find(d => d.game.slug === 'durak');
            durakTable = createDurakTable(scene, at, {
                stand: () => vr.hopTo(nearestOpen(at.stand)), menu: () => vr.toggleMenu(), height: vr.fitTable
            });
        }
        vr.sit(durakTable);
    }

    // A card game over the town: your music goes on, and you never leave the table.
    function openOver(game) {
        if (playing) return;
        const frame = document.createElement('iframe');
        frame.title = game.name;
        frame.src = game.url;
        frame.allow = 'autoplay';
        frame.addEventListener('load', () => frame.focus());
        playing = { game, frame };
        keys.clear();
        route = null;
        $('game-title').textContent = game.name;
        $('game-layer').append(frame);
        $('game-layer').hidden = false;
        $('game-sound').hidden = !music.isOn();
        showSound();
        history.pushState({ over: game.slug }, '');      // the phone's back gesture closes the game
    }

    function closeOver() {
        if (!playing) return;
        const { KamekoStats } = playing.frame.contentWindow || {};
        if (KamekoStats) KamekoStats.save();
        playing.frame.remove();
        playing = null;
        $('game-layer').hidden = true;
        refresh();
    }

    // What a page over the town may have changed: scores, medals, what you wear, the decorations.
    function refresh() {
        door = null;
        medalStand.draw();
        wear(loadLook());
        keepClothes(look);
        weather.load();
        decorate(loadStyle());
        if (changing) customize.redraw();
    }

    $('game-close').addEventListener('click', () => history.back());
    addEventListener('popstate', () => {
        if (playing) return closeOver();       // the bag may be open under it
        stopChanging();
        closeCard();
    });

    function showDoor() {
        const now = spot.up > 0.5 ? null : doorNear(doors.filter(d => !(d.game.off && d.game.off())), spot.x, spot.z)
            || (using && !inVR ? doorNear(little, spot.x, spot.z) : null);
        if (now === door) return;
        lightUp(door, false);
        door = now;
        lightUp(door, true);
        showPrompt();
    }

    // What you can do here, on the one button there is for it.
    function showPrompt() {
        const { game } = door || {};
        const swaps = carrying && door && door.cabinet;
        const words = swaps ? door === carrying ? 'Put it back here' : `Swap with ${game.name}` : game && (game.isOn && game.isOn() ? game.done : game.shop ? `Go into the ${game.name}` : game.map || game.room || game.wonder ? game.verb : game.says ? game.says : `▶ ${game.verb} ${game.name}`);
        vr.panel.offer(game && game.map ? 'Stand at the map' : words,
            game && (swaps ? `You carry ${carrying.game.name}` : game.hint || { durak: 'Sit down at the table', map: 'Then point at a place to go there',
                wardrobe: 'Or walk through the door', workshop: 'Or walk through the door', labroom: 'Or walk through the door' }[game.slug] || ''),
            carrying ? 'Cancel' : door && door.cabinet ? 'Grab and move' : '');
        $('shift').hidden = !(carrying || door && door.cabinet);
        $('shift-text').textContent = carrying ? `Take ${carrying.game.name} to another game` : '';
        $('shift-move').lastChild.innerHTML = carrying ? 'Cancel' : '<u>G</u>rab and move';
        $('shift-move').firstChild.dataset.key = carrying ? 'G' : '';
        label();
        $('shift-reset').hidden = isUsual(spots);
        $('play').hidden = !door;
        if (!door) return;
        $('play').href = door.game.url || '#';
        $('play-name').textContent = words;
        $('play-best').textContent = swaps ? '' : door.game.best();
    }
    const moveGame = () => carrying ? putDown() : pickUpGame();
    $('shift-move').addEventListener('click', moveGame);

    // Each button says which key or controller button does the same, for what you used last.
    let using = '';           // 'key', 'pad', 'shapes' for a PlayStation's, or '' for a thumb or a headset
    function use(what) {
        if (what === using) return;
        using = what;
        document.body.classList.toggle('with-pad', Boolean(what) && what !== 'key');
        document.body.classList.toggle('with-keys', what === 'key');
        label();
    }
    function label() {
        for (const key of document.querySelectorAll('#hud kbd')) {
            key.dataset.now = !using ? '' : using === 'key' ? key.dataset.key : (using === 'shapes' ? '✕○□△' : 'ABXY')[key.dataset.pad] || '';
        }
    }
    addEventListener('pointerdown', e => { if (e.pointerType === 'touch') use(''); }, true);
    if (!inHeadset() && !matchMedia('(pointer: coarse)').matches) use('key');
    $('shift-reset').addEventListener('click', putAllBack);

    // The game you stand at has a lit screen and a larger sign.
    function lightUp(at, on) {
        if (!at) return;
        at.sign.scale.setScalar((at.sign.userData.size || 1) * (on ? 1.18 : 1));
        if (at.screen) at.screen.material.color.setScalar(on ? 1 : 0.72);
    }
    for (const at of doors) lightUp(at, false);

    $('play').addEventListener('click', e => {
        e.preventDefault();
        openGame(door.game);
    });

    // ─── Tapping: walk to that spot, or to that game; tap a game you stand at to open it ──

    const ray = new THREE.Raycaster();
    const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hall = houses.find(h => h.hides);
    const point = new THREE.Vector3();

    function gameAt(x, y) {
        ray.setFromCamera(new THREE.Vector2(x / size.w * 2 - 1, 1 - y / size.h * 2), camera);
        const hit = ray.intersectObjects(inView(spot), false)[0];
        if (!hit) return null;
        const wonder = wonders.nameOf(hit.object);
        return wonder ? { wonder, point: hit.point } : doorAt(hit.object) || null;
    }

    function tap(x, y) {
        const chosen = gameAt(x, y);
        // A creature: hit it, or walk up to it.
        const foe = below && cellar.under(ray.ray);
        if (foe) return Math.hypot(foe.x - spot.x, foe.z - spot.z) - foe.r < cellar.reach() ? hit() : walkTo(foe);
        if (chosen && chosen.wonder) return wonders.play(chosen.wonder, new THREE.Vector3(spot.x, 1.1, spot.z), chosen.point);
        if (chosen && (chosen === door || chosen.game.map)) return openGame(chosen.game);     // the map opens from afar too
        if (chosen && chosen.game.shop) return walkTo({ x: chosen.game.x, z: chosen.game.z }, chosen);     // in at the door
        if (chosen) return walkTo(chosen.stand, chosen);
        // The arcade, tapped from outside: go in.
        if (indoors < 0.5 && hall.opacity > 0.5 && ray.ray.intersectBox(hall.bounds, point)) return walkTo({ x: HALL.x, z: HALL.z + 3.6 });
        ground.constant = -spot.up;
        if (!ray.ray.intersectPlane(ground, point)) return;
        if (spot.up > 0.1) {
            // Up high you walk straight there, as far as it goes.
            route = { points: [{ x: point.x, z: point.z }], door: null, straight: true };
            return;
        }
        const open = nearestOpen(point);
        if (Math.hypot(open.x - point.x, open.z - point.z) < TAP_NEAR) walkTo(open);
    }

    function walkTo(to, at = null) {
        if (flying) {
            route = { points: [{ x: to.x, z: to.z }], door: null, straight: true };
            return;
        }
        const points = findPath(spot, nearestOpen(to));
        route = points && { points, door: at };
    }

    // ─── Looking round: a second finger, the other thumb, the right mouse button, a trackpad's scroll, Q and R,
    //     or a controller's right stick. Never needed: the view starts right for walking. ──

    // tap: the finger hasn't moved yet, so it may still be a tap.
    const gaze = { turn: 0, tilt: 0, id: null, x: 0, y: 0, tap: false };
    // On a touch screen one thumb does it all, anywhere. With two, one half walks and the half with Jump looks round.
    const THUMB = 'arcadeTown_thumb', SIDE = 'arcadeTown_jumpSide';
    let thumbLooks = localStorage.getItem(THUMB) === 'on', jumpsLeft = localStorage.getItem(SIDE) === 'left';
    const placeJump = () => $('jump').classList.toggle('left', jumpsLeft && !inHeadset());
    placeJump();
    const looksHere = e => thumbLooks && e.pointerType === 'touch' && !inHeadset() && entered && !inVR && !changing && e.clientX > size.w / 2 !== jumpsLeft;
    // In the arcade only so far round, or its walls would be in the way.
    const facing = () => gaze.turn + (Math.min(0.9, Math.max(-0.9, gaze.turn)) - gaze.turn) * indoors;
    function turnView(turn, tilt) {
        if (!entered || inVR || changing || reading) return;
        gaze.turn = Math.atan2(Math.sin(gaze.turn + turn), Math.cos(gaze.turn + turn));
        if (indoors > 0.5) gaze.turn = Math.min(0.9, Math.max(-0.9, gaze.turn));
        gaze.tilt = Math.min(1, Math.max(-0.7, gaze.tilt + tilt));
        $('north').hidden = Math.abs(gaze.turn) + Math.abs(gaze.tilt) < 0.15;
    }
    $('north').addEventListener('click', () => {
        gaze.turn = gaze.tilt = 0;
        $('north').hidden = true;
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    const scrolled = { x: 0, y: 0, until: 0 };
    const onWheel = e => {
        e.preventDefault();
        // A headset's browser passes on a thumbstick as scrolling. There it walks you.
        if (inHeadset()) {
            const push = Math.hypot(e.deltaX, e.deltaY);
            if (push) Object.assign(scrolled, { x: e.deltaX / push, y: e.deltaY / push, until: performance.now() + SCROLL_WALKS });
            return;
        }
        const line = e.deltaMode ? 20 : 1;
        turnView(e.deltaX * line * 0.003, e.deltaY * line * 0.0015);
    };
    for (const at of [canvas, $('pad')]) at.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('pointerdown', e => {
        const second = e.pointerType !== 'mouse' && stick.id !== null && stick.id !== e.pointerId && !resting();
        if (gaze.id !== null || !(second || e.button === 2 || looksHere(e))) return;
        canvas.setPointerCapture(e.pointerId);
        Object.assign(gaze, { id: e.pointerId, x: e.clientX, y: e.clientY, tap: !second && looksHere(e) });
        if (gaze.tap) return;
        stick.tap = false;
    });
    canvas.addEventListener('pointermove', e => {
        if (e.pointerId !== gaze.id) return;
        if (gaze.tap) {
            if (Math.hypot(e.clientX - gaze.x, e.clientY - gaze.y) <= TAP) return;
            gaze.tap = false;
        }
        turnView((gaze.x - e.clientX) * 0.008, (e.clientY - gaze.y) * 0.005);
        Object.assign(gaze, { x: e.clientX, y: e.clientY });
    });
    for (const end of ['pointerup', 'pointercancel']) {
        canvas.addEventListener(end, e => {
            if (e.pointerId !== gaze.id) return;
            gaze.id = null;
            if (gaze.tap && end === 'pointerup') tap(e.clientX, e.clientY);
        });
    }

    // ─── Walking: drag anywhere, or arrow keys / WASD ──────────────────────

    const stick = { id: null, x0: 0, y0: 0, x: 0, y: 0, tap: false, run: false, button: false };
    // A thumb that only presses a button leaves walking to the next one.
    const resting = () => stick.button && stick.tap;
    // The way you walked when your thumb let go, and the way a jump takes you until you land or steer.
    const letGo = { x: 0, y: 0, run: false, at: -Infinity };
    let leap = null;
    // A thumb pulled well past the ring runs. pull: 1 is on the ring.
    function pullStick(ring, pull) {
        stick.run = pull > (stick.run ? RUN_UNTIL : RUN_FROM);
        ring.classList.toggle('run', stick.run);
    }
    let menuOpen = false;
    // Jumping. rise: how fast you go up, while you are off the ground.
    let rise = null, jumpAsked = 0, grounded = 0, standsOn = null;
    // Flying, with the wings on: jump again in the air, hold on to rise, and let go to glide down.
    // flying: { to }, as fly() in flight.js hands it back. Taken off in the air, they still set you down.
    let flying = null, spread = 0, beats = 0;     // spread: how far your wings are out
    const winged = () => look.wings === 'on';
    // They go on and off in the Wardrobe, like everything you wear.
    const GOLDEN = findPrize('back', WINGS);
    function putWings(on) {
        if (on === winged() || on && !owns(GOLDEN)) return;
        wear({ ...look, wings: on ? 'on' : 'none' });
        saveLook(look);
        golden();
    }
    const jumpHeld = new Set();      // what is holding Jump: a key, the button, a controller
    const canTakeOff = () => winged() && areaNow() === 'town';
    // Where a step takes you, on foot or in the air.
    const moveBy = (dx, dz) => flying ? Object.assign(flying.by, { x: flying.by.x + dx, z: flying.by.z + dz }) && spot : walk(spot, dx, dz);
    function glide(dt) {
        const by = flying.by, now = fly({ ...spot, to: flying.to }, by.x, by.z, dt, { rises: jumpHeld.size > 0 && winged() });
        Object.assign(spot, { x: now.x, z: now.z, up: now.up });
        flying = now.landed ? null : { to: now.to, by: { x: 0, z: 0 } };
        if (now.landed) wonders.dust(spot.x, spot.up, spot.z);
    }
    function jump() {
        if (!entered || inVR || changing || reading || playing || menuOpen) return;
        if (below) {                   // and goes on while you hold it: runCellar()
            hitWaits = performance.now() + 700;      // too soon after the last one, it comes as soon as it can
            hit();
        }
        else jumpAsked = LATE;
    }
    $('jump').addEventListener('pointerdown', e => {
        e.preventDefault();
        jumpHeld.add('button');
        jump();
        if (!thumbLooks && !below && performance.now() - letGo.at < LEAPS) leap = { ...letGo };
        letGo.at = -Infinity;
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture']) $('jump').addEventListener(end, e => {
        if (stick.id !== e.pointerId || resting()) jumpHeld.delete('button');       // still held by the thumb that steers
    });
    $('jump').addEventListener('click', e => { if (!e.detail) jump(); });        // from a keyboard or a screen reader
    // Up and down: what is under you, and how you got off it.
    function fall(dt) {
        jumpAsked = Math.max(0, jumpAsked - dt);
        grounded = rise === null ? LATE : Math.max(0, grounded - dt);
        standsOn = null;
        if (flying) {
            jumpAsked = 0;
            return glide(dt);
        }
        if (jumpAsked && !grounded && canTakeOff()) {
            flying = { to: null, by: { x: 0, z: 0 } };
            rise = route = null;
            jumpAsked = 0;
            jumpSound();
            return;
        }
        if (jumpAsked && grounded) {
            rise = JUMP;
            jumpAsked = grounded = 0;
            jumpSound();
        }
        const under = floorUnder(spot.x, spot.z, spot.up) || { up: 0, on: null };
        if (rise === null && under.up < spot.up - 0.01) rise = 0;          // walked off the edge
        if (rise === null) spot.up = under.up;
        else {
            rise -= GRAVITY * dt;
            spot.up += rise * dt;
            if (rise <= 0 && spot.up <= under.up) {
                spot.up = under.up;
                if (rise < -4) wonders.dust(spot.x, spot.up, spot.z);
                rise = null;
                if (under.on && under.on.bouncy) {
                    rise = BOUNCE;
                    grounded = 0;
                    bounceSound();
                }
            }
        }
        standsOn = rise === null ? under.on : null;
        // Down among the things on the ground, you slide off them.
        if (!canStand(spot.x, spot.z, spot.up)) {
            const open = nearestOpen(spot, spot.up), left = Math.hypot(open.x - spot.x, open.z - spot.z), go = Math.min(1, dt * 7 / (left || 1));
            Object.assign(spot, { x: spot.x + (open.x - spot.x) * go, z: spot.z + (open.z - spot.z) * go });
        }
    }

    // The golden picks, wherever you are.
    function pickUp(dt, hands = null) {
        const { climb } = world;
        for (const { x, y, z } of climb.update(dt, spot, standsOn, { hands, calm: stillPlease.matches || inVR && isLowMotion(vr.moving()), indoors: areaNow() !== 'town' })) {
            const n = climb.count(), text = n === climb.total ? `All ${n} golden picks!` : `Golden pick: ${n} of ${climb.total}`;
            wonders.glitter(x, y, z);
            golden();
            if (inVR) vr.tell(text);
            else tell(text);
            if (n < climb.total) continue;
            found('town-picks');
            // You have earned them, so they go on at once.
            if (!winged()) {
                putWings(true);
                const got = `The golden wings are yours! ${inVR ? 'Hold A to rise, or touch Up.' : 'Jump twice to fly.'}`;
                if (inVR) vr.tell(got);
                else tell(got);
            }
            wonders.fireworks(spot);
        }
    }

    const keys = new Set();
    const KEYS = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
    const TURNS = { q: 1, r: -1 };

    canvas.addEventListener('pointerdown', e => {
        if (!entered || inVR || stick.id !== null && !resting() || e.button || looksHere(e)) return;
        if (changing) route = null;
        canvas.setPointerCapture(e.pointerId);
        startStick(e, false);
    });
    function startStick(e, button) {
        Object.assign(stick, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0, tap: true, button });
    }
    // With one thumb the buttons it reaches are no walls: slide off one and you walk, or steer a jump.
    for (const id of ['jump', 'play', 'shift']) {
        let slid = false;
        $(id).addEventListener('pointerdown', e => {
            slid = false;
            if (!entered || inVR || changing || thumbLooks || e.pointerType !== 'touch' || inHeadset() || stick.id !== null) return;
            startStick(e, true);
        });
        $(id).addEventListener('pointermove', e => {
            if (e.pointerId !== stick.id || !stick.tap || Math.hypot(e.clientX - stick.x0, e.clientY - stick.y0) <= SLIDE) return;
            slid = true;
            moveStick(e);
            canvas.setPointerCapture(e.pointerId);       // the button may go away under your thumb
        });
        for (const end of ['pointerup', 'pointercancel']) $(id).addEventListener(end, e => { if (resting()) dropStick(e); });
        $(id).addEventListener('click', e => {
            if (!slid || !e.detail) return;
            e.preventDefault();
            e.stopImmediatePropagation();
        }, true);
    }
    canvas.addEventListener('pointermove', e => {
        if (e.pointerId !== stick.id) {
            if (e.pointerType === 'mouse' && gaze.id === null && entered && !inVR && !changing) canvas.style.cursor = gameAt(e.clientX, e.clientY) ? 'pointer' : '';
            return;
        }
        moveStick(e);
    });
    function moveStick(e) {
        const dx = e.clientX - stick.x0, dy = e.clientY - stick.y0;
        if (Math.hypot(dx, dy) > TAP) stick.tap = false;
        if (stick.tap) return;
        if (changing) {
            changing.turn += e.movementX * 0.012;     // turn round to see your back
            return;
        }
        route = null;
        const pull = pullOf({ x: stick.x0, y: stick.y0 }, { x: e.clientX, y: e.clientY }, size);
        Object.assign(stick, { x: pull.x, y: pull.y, x0: pull.from.x, y0: pull.from.y });
        $('stick').style.left = stick.x0 + 'px';
        $('stick').style.top = stick.y0 + 'px';
        $('stick').hidden = false;
        pullStick($('stick'), pull.far);
        $('stick-knob').style.transform = `translate(${stick.x * STICK_REACH}px, ${stick.y * STICK_REACH}px)`;
    }
    function dropStick(e) {
        if (e && e.pointerId !== stick.id) return;
        if (e && e.type === 'pointerup' && Math.hypot(stick.x, stick.y) > 0.3) Object.assign(letGo, { x: stick.x, y: stick.y, run: stick.run, at: performance.now() });
        if (stick.button) jumpHeld.delete('button');
        Object.assign(stick, { id: null, x: 0, y: 0, button: false });
        pullStick($('stick'), 0);
        $('stick').hidden = true;
        if (!e) dropPad();
    }
    canvas.addEventListener('pointerup', e => {
        const tapped = e.pointerId === stick.id && stick.tap;
        dropStick(e);
        if (!tapped) return;
        if (changing) closePanel();                  // dragging turns you round; a tap beside the choices closes them
        else tap(e.clientX, e.clientY);
    });
    canvas.addEventListener('pointercancel', dropStick);
    // A phone follows a tap with a click, which would press whatever the tap has just opened.
    canvas.addEventListener('touchend', e => e.preventDefault(), { passive: false });

    // The stick that is always there in a headset's window. Press anywhere on it and hold.
    const padStick = $('pad-stick'), padKnob = padStick.querySelector('b');
    let padId = null;
    function pushPad(e) {
        if (e.pointerId !== padId) return;
        const box = padStick.getBoundingClientRect();
        const dx = e.clientX - box.left - box.width / 2, dy = e.clientY - box.top - box.height / 2;
        const far = Math.max(PAD_REACH, Math.hypot(dx, dy));
        pullStick(padStick, Math.hypot(dx, dy) / PAD_REACH);
        stick.x = dx / far;
        stick.y = dy / far;
        padKnob.style.transform = `translate(${stick.x * PAD_REACH}px, ${stick.y * PAD_REACH}px)`;
    }
    function dropPad() {
        padId = null;
        stick.x = stick.y = 0;
        pullStick(padStick, 0);
        padKnob.style.transform = '';
    }
    padStick.addEventListener('pointerdown', e => {
        if (padId !== null || stick.id !== null || e.button) return;
        padStick.setPointerCapture(e.pointerId);
        padId = e.pointerId;
        pushPad(e);
    });
    padStick.addEventListener('pointermove', pushPad);
    for (const end of ['pointerup', 'pointercancel']) padStick.addEventListener(end, e => { if (e.pointerId === padId) dropPad(); });
    $('pad-left').addEventListener('click', () => turnView(Math.PI / 6, 0));
    $('pad-right').addEventListener('click', () => turnView(-Math.PI / 6, 0));
    $('pad').hidden = !inHeadset();

    addEventListener('keydown', e => {
        const key = e.key.toLowerCase();
        if (playing) return;
        if (!e.metaKey && !e.ctrlKey && !e.altKey) use('key');
        if (changing || reading) return;             // settings.js has Esc
        if (key === ' ' && (e.target === document.body || e.target === canvas) && entered && !menuOpen) {
            e.preventDefault();
            jumpHeld.add('key');
            if (!e.repeat) jump();
            return;
        }
        if (entered && !inVR && !menuOpen && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && door && (key === 'e' || (key === 'enter' && e.target === document.body))) {
            openGame(door.game);
            return;
        }
        if (key === 'g' && !e.repeat && entered && !menuOpen && !inVR && !e.metaKey && !e.ctrlKey && !e.altKey) return moveGame();
        if (key === 'shift') return void keys.add(key);
        if (key === 'm' && !menuOpen && !e.metaKey && !e.ctrlKey && !e.altKey) return openMap();
        if (!entered || menuOpen || !(KEYS[key] || TURNS[key]) || e.metaKey || e.ctrlKey || e.altKey) return;
        e.preventDefault();
        keys.add(key);
    });
    addEventListener('keyup', e => {
        keys.delete(e.key.toLowerCase());
        if (e.key === ' ') jumpHeld.delete('key');
    });
    addEventListener('blur', () => { keys.clear(); jumpHeld.clear(); dropStick(); });

    addEventListener('settingsOpened', () => {
        menuOpen = true;
        keys.clear();
        dropStick();
    });
    addEventListener('settingsClosed', () => { menuOpen = false; });

    // A game controller works too: stick or cross to walk, the lower button to play what you
    // stand at and to jump anywhere else. The right one always jumps.
    // The walking stick pressed in runs until you let go of it, and so does holding the right trigger.
    // The left one moves a game.
    let padHeld = false, padJumps = false, padRuns = false, padMoves = false;
    function readPad() {
        const pad = navigator.getGamepads && [...navigator.getGamepads()].find(p => p && p.mapping === 'standard');
        if (!pad) {
            padRuns = false;
            return { x: 0, y: 0 };
        }
        const held = button => pad.buttons[button].pressed ? 1 : 0;
        if (pad.buttons.some(b => b.pressed) || pad.axes.some(a => Math.abs(a) > 0.3)) use(/054c|dualsense|dualshock|playstation/i.test(pad.id) ? 'shapes' : 'pad');
        if (held(2) && !padMoves && !menuOpen) moveGame();
        padMoves = Boolean(held(2));
        if (held(0) && !padHeld && door && !menuOpen) openGame(door.game);
        else if (held(0) && !padHeld || held(1) && !padJumps) jump();
        padHeld = Boolean(held(0));
        padJumps = Boolean(held(1));
        if (padHeld || padJumps) jumpHeld.add('pad');
        else jumpHeld.delete('pad');
        if (pad.axes.some(a => Math.abs(a) > 0.2)) stats.touched();
        turnView(Math.abs(pad.axes[2]) > 0.2 ? -pad.axes[2] * 0.035 : 0, Math.abs(pad.axes[3]) > 0.2 ? pad.axes[3] * 0.02 : 0);
        const x = pad.axes[0] + held(15) - held(14), y = pad.axes[1] + held(13) - held(12);
        if (Math.hypot(x, y) < 0.2) {
            padRuns = false;
            return { x: 0, y: 0 };
        }
        if (held(10)) padRuns = true;
        return { x, y, run: padRuns || Boolean(held(7)) };
    }

    // ─── Customize ─────────────────────────────────────────────────────────

    let decorating = STANDS[0].key;      // which spot the Decorations are for
    let changing = null;      // { view, turn }: the panel is open and you face the camera
    let room = 0;             // how far the picture has moved aside for the panel, 0 to 1
    const sheet = $('customize');
    const tabs = [{
        id: 'you', title: 'Wardrobe', groups: LOOK_GROUPS,
        get: () => look,
        set(next, key) {
            wear(next);
            if (!trial) {
                saveLook(next);
                if (key !== 'all') keepClothes(next);
            }
            if (!changing) return;
            if (key.startsWith('back')) changing.turn = 2.5;       // it is behind you
            else if (key !== 'all' && changing.turn === 2.5) changing.turn = 0;
        },
        // Yours comes first, then the ones on the stands in the Wardrobe.
        outfits: {
            all: () => [...ownClothes() ? [{ name: 'Yours', wear: ownClothes() }] : [], ...OUTFITS],
            isOn: ({ name }) => tabs[0].outfits.all().find(o => wears(look, o.wear))?.name === name,
            put({ wear: parts }) { tabs[0].set({ ...look, ...parts }, 'all'); }
        },
        // Not clothes: they lie over what is on your back, and let you fly.
        wings: { has: () => owns(GOLDEN), isOn: () => winged(), set(on) {
            putWings(on);
            if (changing) changing.turn = on ? 2.5 : 0;
        } },
        // In Clothes, what you wear; anywhere else, who you are.
        some(from, group) {
            const keys = LOOK_GROUPS.filter(g => (g.id === 'bag') === (group === 'bag')).flatMap(g => g.fields.map(f => f.key));
            this.set({ ...look, ...Object.fromEntries(keys.map(key => [key, from[key]])) }, 'all');
        },
        shuffle(group) { this.some(shuffled(LOOK_GROUPS, Math.random, p => owns(p)), group); },
        reset(group) { this.some(DEFAULT_LOOK, group); }
    }, {
        id: 'town', title: 'Workshop', groups: TOWN_GROUPS,
        get: () => ({ ...style, theme: themeOf(style), where: decorating, ...Object.fromEntries(PARTS.map(p => [p.id, partOf(style, p)])) }),
        offers: (key, value) => value !== 'own' || Boolean(ownPart(key)),
        set({ theme, where = decorating, houses, outdoors, arcade, inside, ...next }, key) {
            decorating = where;
            const part = PARTS.find(p => p.id === key);
            if (part) {
                const from = { houses, outdoors, arcade, inside }[key];
                Object.assign(next, from === 'own' ? ownPart(key) : fromTheme(from, part));
                if (changing) changing.sight = SIGHTS[key];
            }
            if (changing && key === 'where') changing.sight = sightOf(where);
            decorate(key === 'theme' ? { ...next, ...THEMES[theme] } : next);
            if (world.pieceAt(key)) wonders.play(key, spot);         // it is glad to be there
            if (!trial) saveStyle(style);
        },
        // At a decoration's spot, only that spot changes.
        shuffle(group) {
            if (group !== 'stands') return this.set({ ...style, ...mixed() }, 'all');
            const mine = [...FREE_PIECES, ...prizeOptions('stand').filter(o => owns(o[2]))].map(o => o[0]).filter(id => id !== style[decorating]);
            const { colors } = TOWN_GROUPS.find(g => g.id === 'stands').fields.find(f => f.key === decorating + 'Color');
            const any = list => list[Math.floor(Math.random() * list.length)];
            this.set({ ...style, [decorating]: any(mine), [decorating + 'Color']: any(colors) }, decorating);
        },
        reset(group) {
            if (group !== 'stands') return this.set({ ...DEFAULT_STYLE }, 'all');
            this.set({ ...style, [decorating]: 'none' }, decorating);
        }
    }];
    // Something that costs tickets is only tried on until you get it: shown, but not saved.
    let trial = null;         // { tab, prize, key, before }
    const trying = {
        now: () => trial && trial.prize,
        words: () => shortBy(trial.prize) || `Yours for ${ticketText(trial.prize.price)}. You have ${tickets()}.`,
        canGet: () => !shortBy(trial.prize),
        price: prize => owns(prize) ? 0 : prize.price,
        choose(tab, field, value) {
            // Its own color can be tried with it.
            if (trial && field.key === trial.key + 'Color') return tab.set({ ...tab.get(), [field.key]: value }, field.key);
            trying.stop();
            const [, , prize] = (field.options || []).find(o => o[0] === value) || [];
            const worn = SLOTS.some(s => s.key === field.key);
            const next = worn ? equip(tab.get(), field.key, value) : { ...tab.get(), [field.key]: value };
            if (prize && !owns(prize)) {
                trial = { tab, prize, key: field.key, before: tab.get() };
                if (prize.color && !worn) next[field.key + 'Color'] = prize.color;
            }
            tab.set(next, field.key);
        },
        get() {
            const { tab, prize } = trial;
            if (!get(prize)) return;
            trial = null;
            tab.set(tab.get(), 'all');
            golden();
        },
        stop() {
            if (!trial) return;
            const { tab, before } = trial;
            tab.set(before, 'all');
            trial = null;
        }
    };
    const customize = createCustomize(sheet, $('places'), tabs, trying, {
        onGroup(tab, group) {
            changing.sight = tab !== 'town' ? null : group === 'stands' ? sightOf(decorating) : SIGHTS.theme;
            changing.view = tab === 'town' ? null : group === 'hair' || group === 'face' ? 'face' : 'whole';
            changing.turn = 0;
            fit(false);
        },
        onSlot(slot) {
            fit(Boolean(slot) && slot.id === 'back');
            changing.turn = slot && slot.id === 'back' ? 2.5 : 0;
        },
        onMore() {
            trying.stop();
            openGame(prizes);
        },
        onClose: () => closePanel()
    });

    const closePanel = () => history.back();

    // What the mirror and the bench open. Only there: Yev wants nothing about looks in the way outside.
    function visit(shop) {
        if (changing || playing || reading || !entered || inVR) return;
        keys.clear();
        dropStick();
        route = null;
        changing = { view: 'whole', turn: 0 };
        document.body.classList.add('changing');
        customize.open(shop.tab, shop.group);
        cut();
        history.pushState({ customize: true }, '');       // the phone's back gesture closes it
    }

    if (window.KamekoSettings) window.KamekoSettings.registerSection('town-changes', {
        title: 'Town',
        tab: 'game',
        when: () => entered && !changing && !playing && !reading,
        render(container) {
            const { ui, closeDrawer } = window.KamekoSettings;
            const row = (id, label, icon, act) => ui.action({ id: 'town-' + id, label, icon, onClick() {
                closeDrawer();
                act();
            } });
            const onPhone = matchMedia('(pointer: coarse)').matches && !inHeadset();
            // One group, so that the arcade's own settings below still show on a small phone.
            container.append(ui.group([
                row('unstuck', 'Stuck? Back to the square', 'restart', backToSquare),
                ...isUsual(spots) ? [] : [row('games-back', 'Put all games back', 'restart', putAllBack)],
                ...onPhone ? [
                    ui.segmented({ label: 'Play with', hint: 'One walks from anywhere. With two, the thumb by Jump looks around.', value: thumbLooks ? 'on' : 'off',
                        options: [{ value: 'off', label: 'One thumb' }, { value: 'on', label: 'Two thumbs' }], onChange(value) {
                            thumbLooks = value === 'on';
                            localStorage.setItem(THUMB, value);
                        } }),
                    ui.segmented({ label: 'Jump button', value: jumpsLeft ? 'left' : 'right',
                        options: [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }], onChange(value) {
                            jumpsLeft = value === 'left';
                            localStorage.setItem(SIDE, value);
                            placeJump();
                        } })
                ] : [],
                ui.toggle({ id: 'town-sounds', label: 'Sound effects', checked: !isMuted(), onChange: on => setMuted(!on) })
            ]));
        }
    });

    // ‹ Back closes what is open, then takes you out to the square, then leaves the town.
    window.KamekoSettings.registerBack({
        when: () => !playing,
        steps: [() => !inVR && (changing ? closePanel : reading && (() => history.back())), () => !inVR && carrying && putDown],
        up() {
            if (entered) return goOutside();
            if (straightTo) location.href = straightTo.game.url;
            return Boolean(straightTo);
        },
        inner: () => playing && playing.frame.contentWindow      // Esc is for the game over the town
    });
    // Esc on a page over the town that has nothing open and no run to lose: see settings.js.
    window.townClose = () => { if (playing) history.back(); };

    // Going through a door: the picture changes at once and fades in.
    function cut() {
        moveCamera(0);
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) canvas.animate([{ opacity: 0 }, { opacity: 1 }], 300);
    }

    function stopChanging() {
        if (!changing || inVR) return;
        trying.stop();
        changing = null;
        customize.close();
        fit(false);
        keepPortrait(look);
        document.body.classList.remove('changing');
        door = null;               // its words may have changed
        cut();
    }

    // Your clothes on a board in VR: outfits, or the places and what goes in the one you chose.
    let vrSlot = null;
    function bagFields() {
        const you = tabs[0], now = you.get();
        const where = { key: 'place', label: 'Change', options: [{ value: 'outfit', text: 'Outfit', on: !vrSlot, act() { trying.stop(); vrSlot = null; fit(false); } },
            ...SLOTS.map(s => ({ value: s.id, text: s.name, on: s === vrSlot, act() { trying.stop(); vrSlot = s; fit(s.id === 'back'); } }))] };
        if (!vrSlot) return [where, { key: 'outfit', label: 'Outfit', options: you.outfits.all().map(o => ({ value: o.name, text: o.name, on: you.outfits.isOn(o), act: () => you.outfits.put(o) })) },
            ...you.wings.has() ? [{ key: 'wings', label: 'Golden wings, to fly', options: [['none', 'Off'], ['on', 'On']].map(([value, text]) => ({ value, text, on: look.wings === value, act: () => you.wings.set(value === 'on') })) }] : []];
        const { key } = vrSlot;
        const pick = (field, value, looks) => ({ value, ...looks, on: now[field.key] === value, act: () => trying.choose(you, field, value) });
        const things = thingsFor(vrSlot);
        return [
            where,
            ...key ? [{ key, label: 'Wear', options: [...canBeEmpty(vrSlot) ? [pick(vrSlot.field, 'none', { text: 'Nothing' })] : [],
                ...things.map(t => pick(vrSlot.field, t.value, { text: t.mine ? t.name : `${t.name} · ${t.prize.price}` }))] }] : [],
            ...vrSlot.colors.filter(f => !f.when || f.when(now)).map(f => ({ key: f.key, label: f.label, options: f.colors.map(color => pick(f, color, { color })) }))
        ];
    }

    // The same choices in VR, on a board beside the mirror or the bench, or where you decorate.
    let decoratingFrom = spot;
    function visitInVR(shop) {
        const tab = tabs.find(t => t.id === shop.tab);
        let group = tab.groups.find(g => g.id === shop.group) || tab.groups[0];
        const make = () => {
            const now = tab.get();
            const option = (field, value, looks) => ({ value, ...looks, on: now[field.key] === value, act: () => trying.choose(tab, field, value) });
            return {
                title: tab.title,
                close() {
                    trying.stop();
                    fit(false);
                    vr.panel.setHome(null);
                    showPrompt();
                },
                tabs: tab.groups.map(g => ({ id: g.id, text: g.title, on: g === group, act: () => { trying.stop(); group = g; fit(g.id === 'bag' && vrSlot?.id === 'back'); } })),
                fields: group.id === 'bag' ? bagFields() : group.fields.filter(f => !f.when || f.when(now)).map(f => ({ ...f, options: f.options
                    ? f.options.filter(o => (!o[2] || isHere(o[2])) && (!tab.offers || tab.offers(f.key, o[0]))).map(([value, text, prize]) => option(f, value, { text: prize && trying.price(prize) ? `${text} · ${prize.price}` : text }))
                    : f.colors.map(color => option(f, color, { color })) })),
                buttons: trying.now() ? [
                    { id: 'get', text: trying.canGet() ? `Get it for ${ticketText(trying.now().price)}` : shortBy(trying.now()).split('.')[0], on: trying.canGet(), act: () => trying.get() },
                    { id: 'noThanks', text: 'No thanks', act: () => trying.stop() }
                ] : [
                    { id: 'surprise', text: 'Surprise me', act: () => tab.shuffle(group.id) },
                    { id: 'startOver', text: 'Start over', act: () => tab.reset(group.id) }
                ]
            };
        };
        decoratingFrom = { ...spot };
        vr.panel.setHome(shop.slug, make);
        vr.panel.offer(null);              // it would hang before the mirror
    }

    // Your picture in the mirror, and which rooms there are to see at all.
    function showTwin({ x, z }, turn) {
        const { rooms } = world, seen = changing && changing.view ? 'wardrobe' : areaNow();
        for (const slug of Object.keys(rooms).filter(slug => slug in ROOMS)) {
            rooms[slug].room.visible = seen === slug;
            rooms[slug].closed(inVR);
            // Over the door in a headset; on the screen, down by the mat, out of the camera's way.
            doors.find(d => d.game.at === slug + ' out').sign.position.y = inVR ? 2.65 : 0.4;
        }
        twin.visible = seen === 'wardrobe';
        if (!twin.visible) return;
        twin.position.set(x, 0, mirrored(z));
        twin.rotation.y = Math.PI - turn;
        stride(twin, phase, stepping);
    }

    function pose(dt) {
        turnTo(Math.PI + changing.turn, dt);
        stepping = 0;
        stride(me, 0, 0);
        me.position.y = ROOM.y;
    }

    // Shows you in the part of the screen the panel leaves free.
    function makeRoom(dt) {
        const goal = changing ? 1 : 0;
        if (room === goal && !changing) return;
        room += (goal - room) * Math.min(1, dt * 9);
        if (Math.abs(goal - room) < 0.004) room = goal;
        if (!room) return camera.clearViewOffset();
        const box = sheet.getBoundingClientRect();
        if (box.width) makeRoom.last = box.width > size.w * 0.8 ? [0, box.height / 2] : [box.width / 2, 0];
        const [x, y] = makeRoom.last;
        camera.setViewOffset(size.w, size.h, x * room, y * room, size.w, size.h);
    }

    const turnTo = (goal, dt) => {
        heading += Math.atan2(Math.sin(goal - heading), Math.cos(goal - heading)) * Math.min(1, dt * 12);
    };

    function step(dt) {
        const pad = readPad();
        let x = stick.x + pad.x, y = stick.y + pad.y;
        if (leap && (x || y || flying || rise === null && !jumpAsked)) leap = null;
        if (leap) {
            x = leap.x;
            y = leap.y;
        }
        if (performance.now() < scrolled.until) {
            x += scrolled.x;
            y += scrolled.y;
        }
        for (const key of keys) {
            if (TURNS[key]) turnView(TURNS[key] * dt * 2, 0);
            else if (KEYS[key]) {
                x += KEYS[key][0];
                y += KEYS[key][1];
            }
        }
        // Up is always away from the camera.
        const turn = facing(), sin = Math.sin(turn), cos = Math.cos(turn);
        [x, y] = [x * cos + y * sin, y * cos - x * sin];
        const push = Math.hypot(x, y);
        if (push < 0.15) through = null;
        const before = { ...spot };
        const run = stick.run || leap && leap.run || pad.run || keys.has('shift');
        gait += ((run ? RUNS : 1) - gait) * Math.min(1, dt * 8);
        if (push >= 0.15) {
            route = null;
            // In two halves, so that running never skips over something thin.
            const pace = SPEED * gait * Math.min(1, push) * dt / 2;
            for (let half = 0; half < 2; half++) Object.assign(spot, moveBy(x / push * pace, y / push * pace));
            turnTo(Math.atan2(-x, -y), dt);
        } else if (route) {
            follow(route, SPEED * gait * dt, dt);
        } else if (door && !stepping) {
            turnTo(Math.atan2(spot.x - door.sign.position.x, spot.z - door.sign.position.z), dt);   // look at the game
        }
        const moved = Math.hypot(spot.x - before.x, spot.z - before.z);
        watchStuck(dt, push >= 0.15);
        if ((moved || flying) && !$('hint').hidden) $('hint').hidden = true;
        const pace = Math.min(1.35, moved / dt / SPEED || 0);
        stepping += (pace - stepping) * Math.min(1, dt * 12);
        if (stepping < 0.01) stepping = 0;
        phase = stepping ? phase + moved * 3.6 / Math.sqrt(gait) : 0;
        stride(me, phase, stepping);
        fall(dt);
        me.position.y = spot.up + (rise === null && !flying ? Math.abs(Math.sin(phase)) * 0.05 * stepping : 0);
        const beating = flying ? jumpHeld.size ? 1 : 0.55 : 0;
        spread += (beating - spread) * Math.min(1, dt * 8);
        beats += dt * (stillPlease.matches ? 0 : 0.35 + spread * 0.9);
        flap(me, beats, spread);
        if (flying) {
            // Leaning into it, arms and legs trailing.
            const { limbs } = me.userData;
            limbs.leftArm.rotation.set(0.5, 0, -1);
            limbs.rightArm.rotation.set(0.5, 0, 1);
            limbs.left.rotation.x = 0.35 + 0.3 * stepping;
            limbs.right.rotation.x = 0.2 + 0.3 * stepping;
        } else if (rise !== null) {
            const { limbs } = me.userData;
            limbs.leftArm.rotation.z = -1.5;
            limbs.rightArm.rotation.z = 1.5;
            limbs.left.rotation.x = 0.5;
            limbs.right.rotation.x = -0.35;
        }
    }

    // Goes this far along the way to a tapped spot.
    function follow(way, distance, dt) {
        while (distance > 0 && way.points.length) {
            const next = way.points[0];
            const dx = next.x - spot.x, dz = next.z - spot.z, left = Math.hypot(dx, dz);
            if (left > 0.01) turnTo(Math.atan2(-dx, -dz), dt);
            const go = Math.min(left, distance);
            if (way.straight) {
                const to = moveBy(dx / left * go, dz / left * go);
                if (!flying && Math.hypot(to.x - spot.x, to.z - spot.z) < go * 0.4) way.points.length = 0;     // as far as it goes
                Object.assign(spot, to);
            } else if (left > 0) Object.assign(spot, { x: spot.x + dx / left * go, z: spot.z + dz / left * go });
            distance -= go;
            if (go === left) way.points.shift();
            else break;
        }
        if (!way.points.length) route = null;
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

    const touch = matchMedia('(pointer: coarse)').matches, thumbs = touch || inHeadset();
    const eye = new THREE.Vector3(), aim = new THREE.Vector3(), chest = new THREE.Vector3();
    const lookAt = new THREE.Vector3(), other = new THREE.Vector3();
    let last = 0, lift = 0, under = CELLAR_ROOMS[0];      // under: the cellar's room you are in

    // Turned by hand: the camera goes round you, and up or down a little.
    const UP = new THREE.Vector3(0, 1, 0);
    function lookRound() {
        const turn = facing();
        eye.applyAxisAngle(UP, turn);
        aim.applyAxisAngle(UP, turn);
        eye.y *= 1 + gaze.tilt * 0.6;
        aim.y -= gaze.tilt * 1.5;
    }

    // The camera hangs behind you, closer in the arcade, and follows softly.
    function moveCamera(dt) {
        const deep = areaNow() === 'cellar', at = deep ? roomAt(spot.x, spot.z) : -1;
        if (at >= 0) under = CELLAR_ROOMS[at];
        const hall = deep ? under : ROOMS[areaNow()] || HALL;
        // It goes up with you, but not with every jump.
        lift = rise === null || spot.up < lift ? spot.up : Math.max(lift, spot.up - 1.6);
        const blend = (key, out) => out.fromArray(VIEWS.town[key]).lerp(other.fromArray((deep ? VIEWS.cellar : hall === HALL ? VIEWS.arcade : VIEWS.room)[key]), indoors);
        blend('from', eye);
        blend('at', aim);
        if (camera.aspect < 0.8) eye.multiplyScalar(1.12);      // a tall screen sees less to the sides
        if (!entered) {
            eye.fromArray(VIEWS.welcome.from);
            aim.fromArray(VIEWS.welcome.at);
        }
        if (changing) {
            const view = changing.sight || VIEWS[changing.view];
            eye.fromArray(view.from);
            aim.fromArray(view.at);
        }
        if (changing && changing.view) {
            eye.add(ROOM);
            aim.add(ROOM);
        } else if (!changing) {
            if (entered) lookRound();
            eye.x += spot.x; eye.y += lift; eye.z += spot.z;
            aim.x += spot.x; aim.y += lift; aim.z += spot.z;
            // Indoors the camera stays between the walls.
            const wide = hall.w / 2 - 0.6, far = hall.z - hall.d / 2 + 0.6;
            const held = deep ? 0 : indoors;           // in the cellar the walls in the way go down instead
            eye.x += (Math.min(hall.x + wide, Math.max(hall.x - wide, eye.x)) - eye.x) * held;
            eye.z += (Math.max(far, eye.z) - eye.z) * held;
        }
        arriving = Math.max(0, arriving - (entered ? dt : 0));
        const ease = dt ? 1 - Math.exp(-dt * (arriving ? 2.4 : 7)) : 1;
        camera.position.lerp(eye, ease);
        lookAt.lerp(aim, ease);
        camera.lookAt(lookAt);
        makeRoom(dt);
    }

    // While the shadow is drawn, once, everything that casts one has to be there.
    let arcadeShown = true;
    function showArcade(on) {
        if (on === arcadeShown) return;
        arcadeShown = on;
        hall.inside.visible = medalStand.stand.visible = on;
        for (const { game, cabinet, sign } of doors) {
            if (!cabinet && game !== medals && game.slug !== 'durak' && game.slug !== 'tysiacha') continue;
            sign.visible = on;
            if (cabinet) cabinet.visible = on;
        }
    }

    function frame(now, xrFrame) {
        const gap = (now - last) / 1000;
        last = now;
        const dt = Math.min(0.05, Math.max(0, gap));
        if (playing) return;
        countFrame(gap);

        if (inVR) {
            showArcade(true);
            if (vr.update(dt, xrFrame)) {
                countTime(now);
                if (sitNext) {
                    sitNext = false;
                    openGame(straightTo.game);
                }
                const { position, forward } = vr.head;
                spot.x = position.x;
                spot.z = position.z;
                spot.up = vr.floor();
                standsOn = (floorUnder(spot.x, spot.z, spot.up) || {}).on;
                pickUp(dt, vr.tips());
                heading = Math.atan2(-forward.x, -forward.z);
                const at = !vr.isSeated() && !spot.up && throughDoor(spot.x, spot.z);
                if (at) goThrough({ ...at, on: true });
                showDoor();
                if (!spot.up && (placeAt(spot.x, spot.z) || {}).secret && !vr.isSeated()) foundYard();
                vr.panel.inside(areaNow() !== 'town');
                const left = vr.panel.showing() === 'town' && Math.hypot(spot.x - decoratingFrom.x, spot.z - decoratingFrom.z) > 2.5;
                if (vr.panel.showing() && (left || vr.panel.showing() !== areaNow())) {
                    trying.stop();
                    fit(false);
                    vr.panel.setHome(null);
                }
            }
            light(1);
            showTwin(spot, heading);
            air.update(dt, spot.x, spot.z, 1000, areaNow() !== 'town');
        } else {
            if (changing) changing.view && pose(dt);
            else if (entered && !reading) {
                step(dt);
                pickUp(dt);
                // Still pushing after a door, you don't go straight back through it.
                if (through && Math.hypot(spot.x - through.x, spot.z - through.z) > 2) through = null;
                const at = spot.up < 1 && !through && throughDoor(spot.x, spot.z);
                if (at) goThrough({ ...at, on: true });
            }
            const inRoom = changing && changing.view;
            me.visible = shade.visible = !(changing && changing.sight);      // you would stand before what you decorate
            me.position.x = shade.position.x = inRoom ? ROOM.x : spot.x;
            me.position.z = shade.position.z = inRoom ? ROOM.z : spot.z;
            if (!inRoom && !stepping && rise === null) me.position.y = spot.up;
            const under = inRoom ? null : floorUnder(spot.x, spot.z, spot.up);
            shade.position.y = inRoom ? ROOM.y + 0.05 : (under ? under.up : 0) + 0.055;
            me.rotation.y = heading;
            const area = areaNow(), inside = spot.up < 3 && inHall(spot.x, spot.z + 0.4) || area in ROOMS || area === 'cellar' ? 1 : 0;
            light(inside);
            showTwin(me.position, heading);
            indoors += (inside - indoors) * Math.min(1, dt * 5);
            pointer.visible = Boolean(route);
            if (route) {
                const end = route.points[route.points.length - 1];
                pointer.position.x = end.x;
                pointer.position.z = end.z;
                pointer.position.y = 0.06 + (route.straight ? spot.up : 0);
            }
            moveCamera(dt);
            const sight = changing && changing.sight;
            air.points.material.visible = !inRoom;
            if (sight) chest.fromArray(sight.at);
            else chest.set(spot.x, 1 + spot.up, spot.z);
            fadeHouses(houses, camera.position, chest, dt);
            // Behind the arcade, what is in it would hide you as well as its walls.
            showArcade(renderer.shadowMap.needsUpdate || changing || inside || spot.up > 3 || spot.z > HALL.z || hall.opacity > 0.3);
            air.update(dt, chest.x, chest.z, canvas.height / 2, sight ? sight === SIGHTS.inside : inside);
            maps.update(area === 'cellar' ? outsideOf('labroom') : area in ROOMS ? outsideOf(area) : spot, heading);      // the map shows the house you are in
            if (entered) {
                showPlace(spot.x, spot.z);
                showDoor();
            }
        }
        const outside = areaNow() === 'town';
        $('jump').hidden = !(thumbs && (outside || below && cellar.run().armed) && entered && !inVR && !changing && !reading);
        moveCabinets(dt, now);
        runCellar(dt);
        world.yard.show(renderer.shadowMap.needsUpdate || Boolean(changing) || outside && (spot.z < HALL.z || spot.up > 3));
        world.yard.update(dt, outside && entered && !changing && !flying ? spot : null, playedStone);
        if (lab) lab.update(dt, stillPlease.matches || inVR && isLowMotion(vr.moving()));
        if (outside && entered && !(changing || reading || menuOpen || gameScreen || inVR && vr.menu.showing())) runWeather(dt);
        world.rooms.workshop.stir(weather.now(), dt);
        world.weatherSky.update(dt, inVR ? vr.head.position : camera.position, stillPlease.matches || inVR && isLowMotion(vr.moving()),
            () => outside ? starFalls() : null, (x, z) => wonders.glitter(x, 0.3, z, 16));
        wonders.update(dt, spot, inVR ? 1000 : canvas.height / 2, { inVR, outside: outside && entered && !vr.isSeated() });
        // Signs turn to face you, so they read from every side.
        const viewer = inVR ? vr.head.position : camera.position;
        for (const { sign } of doors) {
            sign.rotation.y = Math.atan2(viewer.x - sign.position.x, viewer.z - sign.position.z);
        }
        renderer.render(scene, camera);
    }
    showArea();
    renderer.setAnimationLoop(frame);

    // ─── Buttons ───────────────────────────────────────────────────────────

    function enterTown() {
        entered = true;
        $('start').hidden = true;
        $('hud').hidden = false;
    }
    $('enter').addEventListener('click', enterTown);

    // While a card game covers the menu, a song that was playing can be paused here.
    $('game-sound').addEventListener('click', () => {
        music.toggle();
        showSound();
    });
    function showSound() {
        $('game-sound').setAttribute('aria-pressed', String(music.isOn()));
        $('game-sound').textContent = music.isOn() ? '🔊' : '🔇';
    }

    async function enterVR() {
        music.setVR(true);
        try {
            await vr.enter(spot.x, spot.z, heading, leaveVR, music.hold, spot.up);
        } catch (err) {
            music.setVR(false);
            fail('VR didn’t start: ' + err.message);
            return;
        }
        Object.assign(rate, { frames: 0, time: 0, late: 0, all: 0, total: 0 });
        if (reading) history.back();
        inVR = true;
        sitNext = Boolean(straightTo);
        camera.clearViewOffset();
        camera.near = 0.05;
        camera.updateProjectionMatrix();
        me.visible = shade.visible = pointer.visible = false;
        fadeHouses(houses, null, null, 1);
    }

    function leaveVR() {
        fit(false);
        inVR = false;
        door = null;
        showArea(spot.up);
        me.visible = shade.visible = true;
        // A real step can end up inside a wall; go back to the nearest open ground.
        if (!canStand(spot.x, spot.z, spot.up)) Object.assign(spot, nearestOpen(spot), { up: 0 });
        camera.zoom = 1;
        resize();
        music.setVR(false);
        music.hold(false);
        if (inHeadset()) {
            $('start').hidden = false;
            $('hud').hidden = true;
            entered = false;
        }
        moveCamera(0);
        if (rate.total > 5) {
            $('vr-result').textContent = `Your VR visit ran at ${(rate.all / rate.total).toFixed(1)} frames a second, ` +
                `with ${(100 * rate.late / rate.all).toFixed(1)}% of them late. The goal is a steady 72.`;
            $('vr-result').hidden = false;
        }
    }

    $('hint-close').addEventListener('click', () => { $('hint').hidden = true; });
    $('hint-text').textContent = inHeadset() ? 'Point where you want to go and pull the trigger or pinch. Or hold the stick, or use a thumbstick.'
        : touch ? thumbLooks ? `${jumpsLeft ? 'Right thumb walks, and further runs. Left' : 'Left thumb walks, and further runs. Right'} thumb looks around. Or tap where to go.` : 'Drag anywhere to walk, and further to run. Or tap where to go. A second finger turns the view.'
        : 'Walk with the arrow keys or WASD. Shift runs, Space jumps, Q and R turn the view.';
    // In a headset you choose between VR and the flat page. Anywhere else you are in the town
    // at once, and VR is a small button that says how.
    const headset = inHeadset();
    if (straightTo) {
        const [title, text] = document.querySelectorAll('#start h1, #start p');
        const { name, slug } = straightTo.game;
        title.textContent = name + ' in VR';
        text.textContent = slug === 'durak' ? 'You sit down at the card table, ready to play. ← Town on the table takes you to the rest of the town.'
            : 'The board is right in front of you. Pick things up with your hands or controllers, close by or by pointing.';
        $('start').querySelector('.vr-button').textContent = `Play ${name} in VR`;
        const back = $('start').querySelector('nav a');
        back.href = straightTo.game.url;
        back.textContent = 'Back to ' + name;
    }
    if (!headset) {
        enterTown();
        $('vr-open').hidden = false;
        // Meta's Web Launch: opens the page in the headset's browser.
        $('vr-send').href = 'https://www.oculus.com/open_url/?url=' + encodeURIComponent(location.origin + location.pathname);
        $('vr-how').textContent = 'Open this page in the browser of a VR headset, such as a Quest, and press Enter VR.';
    }
    vrSupported().then(yes => {
        if (!yes) {
            if (headset) enterTown();
            return;
        }
        for (const button of document.querySelectorAll(headset ? '#start .vr-button, #hud .vr-button' : '#vr-info .vr-button')) {
            button.hidden = false;
            button.addEventListener('click', enterVR);
        }
        if (headset) $('start').hidden = false;
        else $('vr-how').textContent = 'With a headset connected to this device, press Enter VR. Or open this page in the headset’s own browser.';
    });

    setTimeout(() => inVR || keepPortrait(look), 2500);

    if (areaNow() === 'labroom') withLab(() => {});       // back from one of its games

    // For tests.
    window.arcadeTown = { spot, me, wonders, board, doors, walkTo, tap, table: () => durakTable, screen: () => gameScreen, cellar: () => cellar, weather, openGame, closeGame, vr, rig, camera, renderer, state: () => ({ entered, inVR, door: door && door.game.slug, heading, ...rate }) };
}
