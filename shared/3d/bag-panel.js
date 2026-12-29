// Your clothes on the screen: six places on both sides of you, and whole outfits in the sheet below
// or beside. Press a place to see what you have for it, its colors, and what the Prizes page has.
// Press a thing to put it on and again to take it off, or drag it to you and back.
import { SLOTS, thingsFor, nameOf, canBeEmpty, colorOf } from './bag.js';
import { createStudio } from './portrait.js';
import { ticketText } from '../prizes.js';

const HOLD = 280;              // milliseconds a finger rests on a thing before it comes along; sooner, the list scrolls
const DRIFT = 8;               // pixels a press may move and still be a press
const SIZE = 144;              // pixels of a picture

function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
}
function button(cls, text, act) {
    const node = el('button', cls, text);
    node.type = 'button';
    if (act) node.addEventListener('click', act);
    return node;
}

// sheet: the panel. around: where the places go. choose(key, value) puts something on, 'none' for
// nothing. drawField(field): the row of colors in customize.js. onSlot(slot) when a place is
// chosen, or null for the outfits. outfits: { all(), isOn(outfit), put(outfit) }. wings: { has(), isOn(), set(on) }. onMore() opens the Prizes page.
export function createBag({ sheet, around, get, trying, choose, drawField, onSlot, onMore, outfits, wings }) {
    let slot = null, tiles = [], worn = [], fields = [], home = null;

    // Pictures of the things, each drawn once.
    let studio = null;
    const pictures = new Map();
    function paint(canvas, key, value) {
        const look = get(), now = { ...look };
        if (key === 'legs') value = '';
        else Object.assign(now, { [key]: value, [SLOTS.find(s => s.key === key).colors[0].key]: colorOf(look, key, value) });
        const name = [key, value, now.body, key === 'legs' ? now.legs + now.shoes : colorOf(look, key, value), key === 'top' ? now.trim + now.legs : ''].join(' ');
        if (canvas.dataset.of === name) return;
        canvas.dataset.of = name;
        if (!pictures.has(name)) {
            studio ||= createStudio();
            if (!studio) return;
            const picture = el('canvas');
            picture.width = picture.height = SIZE;
            studio.thing(picture, now, key);
            pictures.set(name, picture);
        }
        const g = canvas.getContext('2d');
        g.clearRect(0, 0, SIZE, SIZE);
        g.drawImage(pictures.get(name), 0, 0);
    }
    // You in an outfit.
    function paintOutfit(canvas, { wear }) {
        const now = { ...get(), ...wear, wings: 'none' }, name = JSON.stringify(now);
        if (canvas.dataset.of === name) return;
        canvas.dataset.of = name;
        studio ||= createStudio();
        if (studio) studio.person(canvas, now, { turn: -0.35 });
    }
    function picture() {
        const canvas = el('canvas');
        canvas.width = canvas.height = SIZE;
        canvas.setAttribute('aria-hidden', 'true');
        return canvas;
    }

    // ─── The places round you ──────────────────────────────────────────────

    const places = SLOTS.map(at => {
        const node = button('place', '', () => show(slot === at ? null : at));
        const canvas = picture(), name = el('span', '', at.name);
        node.dataset.slot = at.id;
        node.append(canvas, name);
        around.append(node);
        return { at, node, canvas };
    });

    // ─── What is in the bag ────────────────────────────────────────────────

    function tile(thing) {
        const { key } = thing.slot, { value, name, prize, mine } = thing;
        const node = button('thing', '', () => choose(key, get()[key] !== value ? value : canBeEmpty(thing.slot) ? 'none' : value));
        const canvas = picture();
        node.dataset.thing = `${key} ${value}`;
        node.append(canvas, el('span', '', name));
        if (!mine) {
            node.append(el('b', 'price', String(prize.price)));
            node.setAttribute('aria-label', `${name}, ${ticketText(prize.price)}`);
        }
        tiles.push({ node, canvas, key, value });
        return node;
    }
    const grid = things => {
        const node = el('div', 'things');
        node.append(...things.map(tile));
        return node;
    };

    function draw(body) {
        home = body;
        tiles = [];
        fields = [];
        worn = [];
        const parts = [];
        if (slot) {
            const head = el('div', 'bag-head'), off = button('off', 'Take it off', () => choose(slot.key, 'none'));
            head.append(button('all', '‹ Outfits', () => show(null)), el('h3', '', slot.name), off);
            off.hidden = true;
            parts.push(head);
            const things = thingsFor(slot), more = things.filter(t => !t.mine);
            if (things.length) parts.push(grid(things.filter(t => t.mine)));
            fields = slot.colors.map(drawField);
            parts.push(...fields.map(f => f.set));
            if (more.length) parts.push(el('h3', 'more-title', 'You can get'), grid(more));
        } else {
            const all = el('div', 'things outfits');
            worn = outfits.all().map(outfit => {
                const node = button('thing', '', () => { outfits.put(outfit); sync(); }), canvas = picture();
                node.dataset.outfit = outfit.name;
                node.append(canvas, el('span', '', outfit.name));
                all.append(node);
                return { node, canvas, outfit };
            });
            parts.push(el('p', 'bag-tip', 'Press a place beside you to change one thing, or start from an outfit.'), all);
            if (wings.has()) {
                const row = button('wings', '', () => { wings.set(!wings.isOn()); sync(); }), words = el('span', '', 'Golden wings');
                row.setAttribute('role', 'switch');
                words.append(el('small', '', 'Jump twice outside to fly'));
                row.append(words, el('b'));
                parts.push(row);
            }
        }
        const more = el('div', 'bag-more');
        more.append(button('', 'See all prizes', onMore));
        parts.push(more);
        body.replaceChildren(...parts);
        sync();
    }

    function sync() {
        const look = get();
        for (const { at, node, canvas } of places) {
            const empty = Boolean(at.key) && look[at.key] === 'none';
            node.setAttribute('aria-pressed', String(at === slot));
            node.setAttribute('aria-label', `${at.name}: ${empty ? 'nothing' : nameOf(at, look)}`);
            node.classList.toggle('empty', empty);
            if (!empty) paint(canvas, at.key || 'legs', look[at.key]);
            else if (canvas.dataset.of) {
                canvas.dataset.of = '';
                canvas.getContext('2d').clearRect(0, 0, SIZE, SIZE);
            }
        }
        for (const { node, canvas, key, value } of tiles) {
            node.setAttribute('aria-pressed', String(look[key] === value));
            paint(canvas, key, value);
        }
        for (const { node, canvas, outfit } of worn) {
            node.setAttribute('aria-pressed', String(outfits.isOn(outfit)));
            paintOutfit(canvas, outfit);
        }
        const row = home.querySelector('.wings');
        if (row) {
            row.setAttribute('aria-checked', String(wings.isOn()));
            row.lastChild.textContent = wings.isOn() ? 'On' : 'Off';
        }
        for (const field of fields) field.show(look);
        const off = home.querySelector('.off');
        if (off) off.hidden = !canBeEmpty(slot) || look[slot.key] === 'none' || Boolean(trying.now());
    }

    function show(next) {
        trying.stop();
        slot = next;
        onSlot(slot);
        draw(home);
        home.scrollTop = 0;
    }

    // ─── Dragging ──────────────────────────────────────────────────────────

    let drag = null;           // { id, node, key, value, x, y, timer, ghost }
    let justDragged = false;
    const inSheet = (x, y) => {
        const box = sheet.getBoundingClientRect();
        return x > box.left && x < box.right && y > box.top && y < box.bottom;
    };
    function lift() {
        clearTimeout(drag.timer);
        const ghost = drag.ghost = picture();
        ghost.className = 'carried';
        ghost.getContext('2d').drawImage(drag.node.querySelector('canvas'), 0, 0);
        document.body.append(ghost);
        places.find(p => p.at.key === drag.key).node.classList.add('fits');
        move(drag.x, drag.y);
    }
    const move = (x, y) => { drag.ghost.style.transform = `translate(${x}px, ${y}px)`; };
    function drop() {
        if (!drag) return;
        clearTimeout(drag.timer);
        if (drag.ghost) {
            drag.ghost.remove();
            for (const { node } of places) node.classList.remove('fits');
            // The click that follows is not a press.
            justDragged = true;
            setTimeout(() => { justDragged = false; }, 50);
        }
        drag = null;
    }
    for (const root of [sheet, around]) {
        root.addEventListener('pointerdown', e => {
            const node = e.target.closest('[data-thing], .place');
            if (!node || drag || e.button) return;
            const place = places.find(p => p.node === node), look = get();
            const [key, value] = place ? [place.at.key, look[place.at.key]] : node.dataset.thing.split(' ');
            if (!key || value === 'none' || place && !canBeEmpty(place.at)) return;
            drag = { id: e.pointerId, node, key, value, x: e.clientX, y: e.clientY, from: place ? 'you' : 'bag' };
            // In the list a finger may be scrolling.
            if (e.pointerType === 'touch' && !place) drag.timer = setTimeout(lift, HOLD);
            else drag.ready = true;
        });
        root.addEventListener('contextmenu', e => e.preventDefault());
        root.addEventListener('click', e => {
            if (!justDragged) return;
            e.stopPropagation();
            e.preventDefault();
        }, true);
    }
    addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        if (!drag.ghost) {
            if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRIFT) return;
            if (!drag.ready) return drop();
            lift();
        }
        move(e.clientX, e.clientY);
    });
    addEventListener('pointerup', e => {
        if (!drag || e.pointerId !== drag.id) return;
        const { ghost, key, value, from } = drag;
        drop();
        if (!ghost) return;
        const back = inSheet(e.clientX, e.clientY);
        if (from === 'you' && back) choose(key, 'none');
        else if (from === 'bag' && !back && get()[key] !== value) choose(key, value);
    });
    addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) drop(); });
    // Keeps the list from scrolling away under what you carry.
    sheet.addEventListener('touchmove', e => { if (drag && drag.ghost) e.preventDefault(); }, { passive: false });

    return {
        draw, sync,
        // Back to the outfits, as it opens.
        start() { slot = null; },
        close() {
            drop();
            if (studio) studio.close();
            studio = null;
        }
    };
}
