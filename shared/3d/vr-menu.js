// What is on the town's handheld menu: places to go, settings and help. handheld.js draws it.
import { REMINDERS, REMINDER_KEY } from '../stats.js';
import { MOVING, DEFAULT_MOVING, isLowMotion, lowMotion, canJump } from './moving.js';

const GAMES_HELP = {
    controller: ['Games', 'Point at a game, pull the trigger, then press Play.'],
    hand: ['Games', 'Hop to a game. Then touch Play, or point and pinch.']
};
const HOP_HELP = {
    controller: ['Hop', 'Point at the ground and pull the trigger.'],
    hand: ['Hop', 'Point at a place and pinch quickly to land on the ring.']
};
// With the jump on, and without.
const UP_HELP = {
    controller: [['Fly', 'With the golden wings on, hold A or X.'], ['Jump and fly', 'Press A or X. With the golden wings on, hold it to fly.']],
    hand: [['Fly', 'With the golden wings on, touch Up below you.'], ['Jump and fly', 'Touch Jump below you. With the golden wings on, touch Up.']]
};
const TURN_HELP = {
    controller: 'Push a thumbstick left or right.',
    stick: 'While you hold the pinch, push sideways.',
    hand: 'Touch a Turn button, or slide your thumb sideways along your curled index finger.'
};
// How to move, for each way of moving. {stick} is left or right.
const MOVE_HELP = {
    controller: {
        walk: ['Walk', 'Push the {stick} thumbstick. Press it in to run.'],
        point: ['Move', 'Point at the ground. A ring shows where you would go: pull the trigger to walk there.'],
        hop: ['Hop', 'Push a thumbstick forward and aim at the ground. Let go to hop there. Pull it back to step back.']
    },
    hand: {
        walk: ['Walk', 'Pinch, hold, and push forward. Let go to stop.'],
        point: ['Move', 'Point at a game, a door or the ground. A ring shows where you would go: pinch to walk there.'],
        hop: ['Hop', 'Point at a game, a door or the ground. A ring shows where you would go: pinch to hop there.']
    }
};
const MENU_HELP = {
    controller: ['Menu and buttons', 'Press B or Y. Look at a controller to see its buttons.'],
    hand: ['This menu', 'Touch Menu below you. Pinch an empty part to carry it.']
};

// places: [{ id, text, group, here }]. go(id) takes you to one. moving: { get, set }.
// music: { isOn, toggle }. effects: { isOn, set }. kind(): 'hand' or 'controller'. seated(): a game's tabs are there too,
// and one of them is called Settings. wings: { has, isOn, set }: the golden ones. arranged: { isUsual, reset }: where the games stand. stats: { text, open }: your numbers, and the page with all of them.
// bag(): the fields of your bag, from main.js.
export function townTabs({ stats, arranged, wings, bag, places, go, moving, music, effects, kind, seated = () => false }) {
    const onOff = (key, label, isOn, set) => ({ key, label, options: [['off', 'Off', false], ['on', 'On', true]]
        .map(([value, text, on]) => ({ value, text, on: isOn() === on, act: () => { if (isOn() !== on) set(on); } })) });

    // A number of minutes nobody offers counts as off.
    const minutes = () => (REMINDERS.find(r => r[0] === Number(localStorage.getItem(REMINDER_KEY))) || REMINDERS[0])[0];

    return () => [
        { id: 'go', text: 'Go to', make() {
            const all = places();
            return { fields: [...new Set(all.map(p => p.group))].map(group => ({ key: 'go', label: group,
                options: all.filter(p => p.group === group).map(p => ({ value: p.id, text: p.text, on: p.here, act: () => go(p.id) })) })) };
        } },
        ...seated() ? [] : [{ id: 'bag', text: 'Wardrobe', make: () => ({ fields: bag() }) }],
        { id: 'settings', text: seated() ? 'Town' : 'Settings', make() {
            const now = moving.get();
            return {
                fields: [
                    ...wings.has() ? [onOff('wings', 'Golden wings', wings.isOn, wings.set)] : [],
                    onOff('music', 'Music', music.isOn, music.toggle),
                    onOff('effects', 'Sounds', effects.isOn, effects.set),
                    onOff('lowMotion', 'Low motion', () => isLowMotion(moving.get()), on => moving.set(lowMotion(moving.get(), on))),
                    ...MOVING.filter(f => !f.when || f.when(now)).map(f => ({
                        ...f, options: f.options.map(([value, text]) => ({ value, text, on: now[f.key] === value, act: () => moving.set({ ...moving.get(), [f.key]: value }) }))
                    }))
                ],
                buttons: [{ id: 'defaults', text: 'Start over', act: () => moving.set({ ...DEFAULT_MOVING }) },
                    ...arranged.isUsual() ? [] : [{ id: 'gamesBack', text: 'Put all games back', act: arranged.reset }]]
            };
        } },
        { id: 'stats', text: 'Stats', make: () => ({
            text: stats.text(),
            buttons: [
                ...seated() ? [] : [{ id: 'allStats', text: 'See everything', act: stats.open }],
                { id: 'reminder', text: 'Remind me: ' + (minutes() ? 'after ' + REMINDERS.find(r => r[0] === minutes())[1] : 'off'), act() {
                    const at = REMINDERS.findIndex(r => r[0] === minutes());
                    localStorage.setItem(REMINDER_KEY, REMINDERS[(at + 1) % REMINDERS.length][0]);
                } }
            ]
        }) },
        { id: 'help', text: 'Help', make() {
            const now = moving.get(), hand = kind() === 'hand', walks = now.move === 'walk';
            const [title, text] = MOVE_HELP[kind()][now.move];
            return { text: [
                [title, text.replace('{stick}', now.stick)],
                ...walks ? [HOP_HELP[kind()]] : [],
                ['Turn', TURN_HELP[hand && walks ? 'stick' : kind()]],
                UP_HELP[kind()][Number(canJump(now))],
                GAMES_HELP[kind()],
                MENU_HELP[kind()]
            ] };
        } }
    ];
}
