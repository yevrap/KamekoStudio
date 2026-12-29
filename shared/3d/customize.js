// The Customize panel: a sheet at the bottom of a phone, a side panel on a wide screen.
// It shows the choices it is given and reports each one as it is picked.
// Clothes, one of its groups, shows things instead: bag-panel.js.
import { isHere, ticketText } from '../prizes.js';
import { createBag } from './bag-panel.js';

function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
}

// trying: what costs tickets and is only tried on so far; see main.js.
// tabs: [{ id, title, groups, get, set(values, key), shuffle(group), reset(group),
// offers(key, value): whether that is a choice now, where that can change }]
// around: where the bag's places go. onGroup(tab, group) says what is on show, onSlot(slot) which
// place of the bag; onMore() opens the Prizes page; onClose() when the panel asks to be closed.
export function createCustomize(root, around, tabs, trying, { onGroup, onSlot, onMore, onClose }) {
    let tab = tabs[0], group = tab.groups[0], shown = [];

    const header = el('header');
    const title = el('h2');
    const close = el('button', 'x');
    close.setAttribute('aria-label', 'Close');
    close.type = 'button';
    close.addEventListener('click', onClose);
    header.append(title, close);
    const groups = el('div', 'groups');
    const body = el('div', 'fields');
    const footer = el('footer');
    const surprise = el('button', '', 'Surprise me'), reset = el('button', '', 'Start over');
    surprise.type = reset.type = 'button';
    surprise.addEventListener('click', () => { tab.shuffle(group.id); sync(); });
    reset.addEventListener('click', () => { tab.reset(group.id); sync(); });
    // Takes their place while you try something on.
    const offer = el('footer', 'offer'), words = el('p'), get = el('button', 'get', 'Get it'), no = el('button', '', 'No thanks');
    words.setAttribute('role', 'status');
    get.type = no.type = 'button';
    get.addEventListener('click', () => { trying.get(); draw(); });
    no.addEventListener('click', () => { trying.stop(); sync(); });
    offer.append(words, get, no);
    footer.append(surprise, reset);
    root.append(header, groups, body, footer, offer);

    const chooser = (title, on, act) => {
        const button = el('button', '', title);
        button.type = 'button';
        button.setAttribute('aria-pressed', String(on));
        button.addEventListener('click', act);
        return button;
    };

    // Native radio buttons, so arrow keys and screen readers work by themselves.
    function radio(name, value, checked, label, act) {
        const holder = el('label', 'choice');
        const input = el('input');
        Object.assign(input, { type: 'radio', name, value, checked });
        input.setAttribute('aria-label', label);
        input.addEventListener('change', act);
        holder.append(input);
        return holder;
    }

    // Each field: a row of choices, and sync(), which makes it show what is chosen now.
    function drawField(field) {
        const set = el('fieldset', field.colors ? 'colors' : 'chips');
        set.append(el('legend', '', field.label));
        const row = el('div', 'row');
        set.append(row);
        const choose = value => {
            trying.choose(tab, field, value);
            sync();
        };
        const radios = (field.options?.filter(o => !o[2] || isHere(o[2])) || field.colors.slice(0, field.few).map((color, i) => [color, `${field.label} ${i + 1}`])).map(([value, name, prize]) => {
            const price = prize && trying.price(prize);
            const holder = radio(field.key, value, false, price ? `${name}, ${ticketText(price)}` : name, () => choose(value));
            if (field.colors) holder.style.setProperty('--color', value);
            else holder.append(el('span', '', name));
            if (price) holder.append(el('b', 'price', String(price)));
            row.append(holder);
            return holder.firstChild;
        });
        // Any other color, from the device's own picker.
        const any = el('input'), holder = el('label', 'choice any');
        if (field.colors) {
            any.type = 'color';
            any.setAttribute('aria-label', field.label + ': any color');
            any.addEventListener('input', () => choose(any.value));
            holder.append(any);
            row.append(holder);
        }
        const show = values => {
            const now = values[field.key];
            for (const input of radios) {
                input.checked = input.value === now;
                if (tab.offers) input.parentNode.hidden = !tab.offers(field.key, input.value);
            }
            // A color is only offered while the thing it paints is there.
            set.hidden = Boolean(field.when) && !field.when(values);
            if (!field.colors) return;
            any.value = now;
            holder.classList.toggle('own', !radios.some(input => input.checked));
            holder.style.setProperty('--color', now);
        };
        return { set, show };
    }

    const you = tabs.find(t => t.id === 'you');
    const bag = createBag({ sheet: root, around, get: you.get, trying, drawField, onSlot, onMore, outfits: you.outfits, wings: you.wings,
        choose(key, value) {
            trying.choose(you, group.fields.find(f => f.key === key), value);
            sync();
        } });
    const inBag = () => group.id === 'bag';

    function sync() {
        const values = tab.get();
        if (inBag()) bag.sync();
        for (const { show } of shown) show(values);
        const prize = trying.now();
        offer.hidden = !prize;
        footer.hidden = Boolean(prize);
        if (!prize) return;
        words.textContent = `${prize.name}. ${trying.words()}`;
        get.hidden = !trying.canGet();
    }

    function draw() {
        title.textContent = tab.title;
        groups.replaceChildren(...tab.groups.map(g => chooser(g.title, g === group, () => show(tab.id, g.id))));
        around.hidden = !inBag();
        shown = inBag() ? [] : group.fields.map(drawField);
        if (inBag()) bag.draw(body);
        else body.replaceChildren(...shown.map(f => f.set));
        sync();
    }

    function show(tabId, groupId) {
        trying.stop();
        tab = tabs.find(t => t.id === tabId);
        group = tab.groups.find(g => g.id === groupId) || tab.groups[0];
        bag.start();
        draw();
        body.scrollTop = 0;
        onGroup(tab.id, group.id);
    }

    return {
        open(tabId, groupId) {
            root.hidden = false;
            show(tabId, groupId);
            close.focus({ preventScroll: true });
        },
        redraw: draw,
        close() {
            root.hidden = around.hidden = true;
            bag.close();
        }
    };
}
