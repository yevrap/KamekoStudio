// The Customize panel: a sheet at the bottom of a phone, a side panel on a wide screen.
// It shows the choices it is given and reports each one as it is picked.

function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
}

// tabs: [{ id, title, groups, get, set(values, key), shuffle, reset }]
// onGroup(tab, group) says what is on show; onClose() when the panel asks to be closed.
export function createCustomize(root, tabs, { onGroup, onClose }) {
    let tab = tabs[0], group = tab.groups[0];

    const header = el('header');
    const switcher = el('div', 'tabs');
    const done = el('button', 'done', 'Done');
    done.type = 'button';
    done.addEventListener('click', onClose);
    header.append(switcher, done);
    const groups = el('div', 'groups');
    const body = el('div', 'fields');
    const footer = el('footer');
    const surprise = el('button', '', 'Surprise me'), reset = el('button', '', 'Start over');
    surprise.type = reset.type = 'button';
    surprise.addEventListener('click', () => { tab.shuffle(); sync(); });
    reset.addEventListener('click', () => { tab.reset(); sync(); });
    footer.append(surprise, reset);
    root.append(header, groups, body, footer);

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
            tab.set({ ...tab.get(), [field.key]: value }, field.key);
            sync();
        };
        const radios = (field.options || field.colors.map((color, i) => [color, `${field.label} ${i + 1}`])).map(([value, name]) => {
            const holder = radio(field.key, value, false, name, () => choose(value));
            if (field.colors) holder.style.setProperty('--color', value);
            else holder.append(el('span', '', name));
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
            for (const input of radios) input.checked = input.value === now;
            // A color is only offered while the thing it paints is there.
            set.hidden = Boolean(field.when) && !field.when(values);
            if (!field.colors) return;
            any.value = now;
            holder.classList.toggle('own', !field.colors.includes(now));
            holder.style.setProperty('--color', now);
        };
        return { set, show };
    }

    let shown = [];
    function sync() {
        const values = tab.get();
        for (const { show } of shown) show(values);
    }

    function draw() {
        switcher.replaceChildren(...tabs.map(t => chooser(t.title, t === tab, () => show(t.id))));
        groups.replaceChildren(...tab.groups.map(g => chooser(g.title, g === group, () => show(tab.id, g.id))));
        shown = group.fields.map(drawField);
        body.replaceChildren(...shown.map(f => f.set));
        sync();
    }

    function show(tabId, groupId) {
        tab = tabs.find(t => t.id === tabId) || tabs[0];
        group = tab.groups.find(g => g.id === groupId) || tab.groups[0];
        draw();
        body.scrollTop = 0;
        onGroup(tab.id, group.id);
    }

    return {
        open(tabId) {
            root.hidden = false;
            show(tabId || tab.id);
            done.focus({ preventScroll: true });
        },
        close() { root.hidden = true; }
    };
}
