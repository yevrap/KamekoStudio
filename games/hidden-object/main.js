import { state, dom } from './state.js';
import { BEST_KEY } from './constants.js';
import { goToMenu, startNewGameSession, startNextRound, quit, handleTap, measure, paint, drawScene, run } from './gameplay.js';
import { ICONS, picturesReady } from './art.js';
import { isMuted, setMuted } from './sfx.js';

for (const [key, id] of Object.entries({
    app: 'app', canvas: 'gameCanvas', target: 'target', targetPicture: 'targetPicture', targetName: 'targetName',
    round: 'round', time: 'time', timeFill: 'timeFill', timeText: 'timeText',
    startCard: 'startCard', bestLine: 'bestLine',
    foundCard: 'foundCard', foundPicture: 'foundPicture', foundTitle: 'foundTitle', foundTime: 'foundTime', foundNext: 'foundNext',
    overCard: 'overCard', overPicture: 'overPicture', overRound: 'overRound', overBest: 'overBest'
})) dom[key] = document.getElementById(id);
dom.ctx = dom.canvas.getContext('2d');

state.best = parseInt(localStorage.getItem(BEST_KEY), 10) || 0;

const start = async () => {
    localStorage.setItem('lastPlayed_hiddenObject', Date.now());
    await picturesReady;
    startNewGameSession();
};
const on = (id, act) => document.getElementById(id).addEventListener('click', act);
on('startGameButton', start);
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
    playing: () => state.phase === 'playing' || state.phase === 'reveal',
    restart: start,
    restartHint: 'From round 1',
    setup: goToMenu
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
