// A game's own two tabs on the handheld menu: what you can do, and its settings, in the words
// its ☰ menu has on the page. describe() is what KamekoSettings.describe() gives, or a table's
// own: { actions: [{ id, label, hint, armed, act }], settings: [{ label, value, options, onChange }] }.
// An action that ends the game in play asks first: its act() gives false, and the menu stays.
const ASKED = 5100;      // milliseconds until a question that nobody answered is taken back

export function gameTabs({ describe, close, redraw }) {
    const { actions, settings } = describe();
    const act = action => {
        if (action.act() === false) setTimeout(redraw, ASKED);
        else close();
    };
    return [
        { id: 'game', text: 'Game', make: () => ({
            fields: describe().actions.map(a => ({
                key: 'do', hint: a.hint || ' ', options: [{ value: a.id, text: a.label, on: Boolean(a.armed), act: () => act(a) }]
            }))
        }) },
        { id: 'options', text: 'Settings', make: () => ({
            labels: 400,
            fields: describe().settings.map((s, i) => ({
                key: 'set' + i, label: s.label,
                options: s.options.map(o => ({ value: String(o.value), text: o.label, on: o.value === s.value, act: () => { if (o.value !== s.value) s.onChange(o.value); } }))
            }))
        }) }
    ].filter(tab => (tab.id === 'game' ? actions : settings).length);
}
