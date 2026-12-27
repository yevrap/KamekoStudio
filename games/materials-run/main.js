import { state, dom } from './state.js';
import { handlePointerDown, handleResize, fitBoard, goToStartScreen, startGame, gameLoop, showTopScores, hideTopScores, drawGround } from './gameplay.js';
import { PLAYER, ICONS } from './art.js';
import { isMuted, setMuted } from './sfx.js';

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    // Assign DOM Elements
    dom.gridElement = document.getElementById('game-grid');
    dom.gameContainer = document.getElementById('game-container');
    dom.playerElement = document.getElementById('player');
    dom.bodyElement = document.body;
    dom.scoreDisplay = document.getElementById('score-display');
    dom.timerDisplay = document.getElementById('timer-display');
    dom.timerBox = document.getElementById('timer');
    dom.startScreenOverlay = document.getElementById('start-screen-overlay');
    dom.startScoreButton = document.getElementById('start-score-button');
    dom.startSurvivalButton = document.getElementById('start-survival-button');
    dom.gameOverOverlay = document.getElementById('game-over-overlay');
    dom.endTitle = document.getElementById('end-title');
    dom.finalScoreElement = document.getElementById('final-score');
    dom.endBest = document.getElementById('end-best');
    dom.bestScore = document.querySelectorAll('.best-score');
    dom.bestSurvival = document.querySelectorAll('.best-survival');
    dom.ground = document.getElementById('ground');
    dom.pull = document.getElementById('pull');
    dom.playAgainButtonLose = document.getElementById('play-again-button-lose');
    dom.startSpectateButton = document.getElementById('start-spectate-button');
    dom.menuButton = document.getElementById('menu-button');
    dom.topScoresButton = document.getElementById('top-scores-button');
    dom.topScoresOverlay = document.getElementById('top-scores-overlay');
    dom.closeTopScoresButton = document.getElementById('close-top-scores-button');
    document.querySelector('.spin-arcs-container').innerHTML = PLAYER;
    dom.menuButton.innerHTML = ICONS.leave;
    dom.topScoresButton.innerHTML = ICONS.cup;

    // Add Event Listeners
    dom.gridElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('resize', handleResize);
    dom.playAgainButtonLose.addEventListener('click', () => {
        localStorage.setItem('lastPlayed_materialsRun', Date.now());
        startGame(state.currentGameMode);
    });
    document.getElementById('back-button').addEventListener('click', goToStartScreen);
    dom.startScoreButton.addEventListener('click', () => {
        localStorage.setItem('lastPlayed_materialsRun', Date.now());
        localStorage.setItem('materialsRun_autoPlay', 'false');
        startGame('score');
    });
    dom.startSurvivalButton.addEventListener('click', () => {
        localStorage.setItem('lastPlayed_materialsRun', Date.now());
        localStorage.setItem('materialsRun_autoPlay', 'false');
        startGame('survival');
    });
    if (dom.startSpectateButton) {
        dom.startSpectateButton.addEventListener('click', () => {
            localStorage.setItem('lastPlayed_materialsRun', Date.now());
            localStorage.setItem('materialsRun_autoPlay', 'true');
            startGame('score'); // Spectate defaults to Score Attack
        });
    }
    dom.menuButton.addEventListener('click', goToStartScreen);
    dom.topScoresButton.addEventListener('click', showTopScores);
    dom.closeTopScoresButton.addEventListener('click', hideTopScores);

    const howto = document.getElementById('howto-overlay');
    document.getElementById('howto-button').addEventListener('click', () => { howto.style.display = 'flex'; });
    document.getElementById('close-howto-button').addEventListener('click', () => { howto.style.display = 'none'; });

    new MutationObserver(drawGround).observe(document.body, { attributes: true, attributeFilter: ['class'] });

    fitBoard({ reshape: true });
    goToStartScreen(); // Show the initial menu
});

// --- Settings pause/resume ---
window.addEventListener('settingsOpened', () => {
    if (state.animationFrameId) cancelAnimationFrame(state.animationFrameId);
});
window.addEventListener('settingsClosed', () => {
    state.lastTimestamp = 0;
    if (state.gameState === 'playing') state.animationFrameId = requestAnimationFrame(gameLoop);
});

// --- Register Settings Drawer Section ---
if (window.KamekoSettings) {
    window.KamekoSettings.registerWatchSection('materialsRun', {
        hasRevealHands: false
    });
    window.KamekoSettings.registerSection('mr-sound', {
        title: 'Sound',
        render: container => container.appendChild(window.KamekoSettings.ui.toggle({
            id: 'mr-sound-toggle',
            label: 'Sound effects',
            checked: !isMuted(),
            onChange: on => setMuted(!on)
        }))
    });
}
