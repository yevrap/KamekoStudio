// The Customize panel: a sheet at the bottom of a phone, a side panel on a wide screen.
// It shows the choices it is given and reports each one as it is picked.

function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
}

// tabs: [{ id, title, groups, presets?, get, set(values, key), shuffle, reset }]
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
    surprise.addEventListener('click', () => { tab.shuffle(); draw(); });
    reset.addEventListener('click', () => { tab.reset(); draw(); });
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

    function drawField(field) {
        const values = tab.get();
        const set = el('fieldset', field.colors ? 'colors' : 'chips');
        set.append(el('legend', '', field.label));
        const row = el('div', 'row');
        const choose = value => {
            tab.set({ ...tab.get(), [field.key]: value }, field.key);
            showWanted();
        };
        if (field.colors) {
            field.colors.forEach((color, i) => {
                const holder = radio(field.key, color, values[field.key] === color, `${field.label} ${i + 1}`, () => choose(color));
                holder.style.setProperty('--color', color);
                row.append(holder);
            });
            // Any other color, from the device's own picker.
            const own = !field.colors.includes(values[field.key]);
            const holder = el('label', 'choice any' + (own ? ' own' : ''));
            const input = el('input');
            Object.assign(input, { type: 'color', value: values[field.key] });
            input.setAttribute('aria-label', field.label + ': any color');
            holder.style.setProperty('--color', values[field.key]);
            input.addEventListener('input', () => {
                for (const other of row.querySelectorAll('input[type=radio]')) other.checked = false;
                holder.classList.add('own');
                holder.style.setProperty('--color', input.value);
                choose(input.value);
            });
            row.addEventListener('change', e => { if (e.target.type === 'radio') holder.classList.remove('own'); });
            holder.append(input);
            row.append(holder);
        } else {
            for (const [value, name] of field.options) {
                const holder = radio(field.key, value, values[field.key] === value, name, () => choose(value));
                holder.append(el('span', '', name));
                row.append(holder);
            }
        }
        set.append(row);
        return set;
    }

    // A color is only offered while the thing it paints is worn.
    function showWanted() {
        const values = tab.get();
        [...body.children].forEach((set, i) => {
            const { when } = group.fields[i];
            set.hidden = Boolean(when) && !when(values);
        });
    }

    function draw() {
        switcher.replaceChildren(...tabs.map(t => chooser(t.title, t === tab, () => show(t.id))));
        groups.replaceChildren(...tab.groups.map(g => chooser(g.title, g === group, () => show(tab.id, g.id))));
        const at = body.scrollTop;
        body.replaceChildren(...group.fields.map(drawField));
        body.scrollTop = at;
        showWanted();
    }

    function show(tabId, groupId) {
        tab = tabs.find(t => t.id === tabId) || tabs[0];
        group = tab.groups.find(g => g.id === groupId) || tab.groups[0];
        body.scrollTop = 0;
        draw();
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
