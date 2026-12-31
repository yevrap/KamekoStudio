import { state, dom } from './state.js';
import { BEST_KEY, HOUSE_KEY } from './constants.js';
import { goToMenu, startNewGameSession, startNextRound, quit, hint, handleTap, measure, paint, drawScene, run } from './gameplay.js';
import { ICONS, picturesReady } from './art.js';
import { readHouse } from './house.js';
import { isMuted, setMuted } from './sfx.js';
import { cards as howToCards } from './how.js';

for (const [key, id] of Object.entries({
    app: 'app', canvas: 'gameCanvas', target: 'target', targetPicture: 'targetPicture', targetName: 'targetName',
    round: 'round', time: 'time', timeFill: 'timeFill', timeText: 'timeText',
    startCard: 'startCard', bestLine: 'bestLine',
    foundCard: 'foundCard', foundPicture: 'foundPicture', foundTitle: 'foundTitle', foundTime: 'foundTime', foundNext: 'foundNext',
    roomName: 'roomName', list: 'list', rooms: 'rooms', hintButton: 'hintButton',
    doorCard: 'doorCard', doorTitle: 'doorTitle', doorRooms: 'doorRooms', doorNext: 'doorNext', doorHint: 'doorHint', perks: 'perks',
    houseCard: 'houseCard', houseTitle: 'houseTitle', houseRooms: 'houseRooms', houseLine: 'houseLine', houseThings: 'houseThings', houseMore: 'houseMore', houseAgain: 'houseAgain',
    overCard: 'overCard', overPicture: 'overPicture', overRound: 'overRound', overBest: 'overBest'
})) dom[key] = document.getElementById(id);
dom.ctx = dom.canvas.getContext('2d');

state.best = parseInt(localStorage.getItem(BEST_KEY), 10) || 0;
state.houseNumber = readHouse(localStorage.getItem(HOUSE_KEY));
dom.hintButton.innerHTML = ICONS.hint;
dom.hintButton.append(dom.hintCount = document.createElement('span'));

document.getElementById('how').innerHTML = howToCards();

const start = async () => {
    localStorage.setItem('lastPlayed_hiddenObject', Date.now());
    await picturesReady;
    startNewGameSession();
};
const on = (id, act) => document.getElementById(id).addEventListener('click', act);
const play = mode => () => { state.mode = mode; return start(); };
on('startGameButton', play('house'));
on('endlessButton', play('endless'));
on('houseAgain', start);
on('houseMenu', goToMenu);
on('hintButton', hint);
on('againButton', start);
on('nextRoundButton', startNextRound);
on('menuButton', goToMenu);
on('quitButton', quit);
dom.canvas.addEventListener('pointerdown', handleTap);
// A touch on the canvas must not turn into a click on the card that comes up.
dom.canvas.addEventListener('touchend', event => event.preventDefault());

const soundButton = document.getElementById('soundButton');
function showSound() {
    soundButton.innerHTML = isMuted() ? ICONS.soundOff : ICONS.soundOn;
    soundButton.setAttribute('aria-label', isMuted() ? 'Turn sound on' : 'Turn sound off');
}
soundButton.addEventListener('click', () => { setMuted(!isMuted()); showSound(); });
document.getElementById('quitButton').innerHTML = ICONS.leave;
showSound();

window.addEventListener('resize', () => { measure(); drawScene(); });
new MutationObserver(() => { if (state.width) { paint(); drawScene(); } })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });

// --- The ☰ menu stops the clock ---
window.addEventListener('settingsOpened', () => { state.paused = true; });
window.addEventListener('settingsClosed', () => {
    state.paused = false;
    if (state.phase === 'playing' || state.phase === 'reveal') run();
});

window.KamekoSettings?.registerGame({
    // The card between two rooms is in the middle of a run.
    playing: () => state.phase === 'playing' || state.phase === 'reveal' || dom.doorCard.classList.contains('show'),
    restart: start,
    restartHint: () => state.mode === 'house' ? `House ${state.houseNumber}, from the attic` : 'Endless, from round 1',
    setup: goToMenu,
    more: () => [{
        id: 'mode', icon: 'list', ends: state.phase !== 'menu',
        label: state.mode === 'house' ? 'Switch to Endless rounds' : 'Switch to clearing the house',
        hint: state.mode === 'house' ? 'One thing at a time: how far can you get?' : 'Six rooms, a list in each, and an end',
        act: play(state.mode === 'house' ? 'endless' : 'house')
    }]
});
window.KamekoSettings?.registerSection('ho-sound', {
    render: container => container.appendChild(window.KamekoSettings.ui.toggle({
        id: 'ho-sound-toggle',
        label: 'Sound effects',
        checked: !isMuted(),
        onChange: on => { setMuted(!on); showSound(); }
    }))
});

goToMenu();
