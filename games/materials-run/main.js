import { state, dom } from './state.js';
import { handlePointerDown, handleResize, fitBoard, goToStartScreen, startGame, gameLoop, showTopScores, hideTopScores, askToLeave, keepPlaying, unpause, drawGround } from './gameplay.js';
import { PLAYER, ICONS } from './art.js';
import { isMuted, setMuted } from './sfx.js';
import { cards as howToCards } from './how.js';

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    // Assign DOM Elements
    dom.gridElement = document.getElementById('game-grid');
    dom.gameContainer = document.getElementById('game-container');
    dom.playerElement = document.getElementById('player');
    for (const [name, id] of Object.entries({
        trailText: 'trailText', trailParts: 'trailParts', spares: 'spares', spareCount: 'spareCount', trailNumber: 'trail-number', trailsCrossed: 'trails-crossed',
        boardOverlay: 'board-overlay', boardTitle: 'board-title', boardParts: 'boardParts', boardNext: 'board-next', boardHint: 'board-hint', perks: 'perks', endParts: 'endParts',
        leaveOverlay: 'leave-overlay', leaveNote: 'leave-note', keepPlayingButton: 'keep-playing-button',
    })) dom[name] = document.getElementById(id);
    document.getElementById('spareIcon').innerHTML = PLAYER;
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
    document.getElementById('start-trail-button').addEventListener('click', () => {
        localStorage.setItem('lastPlayed_materialsRun', Date.now());
        startGame('trail');
    });
    dom.startScoreButton.addEventListener('click', () => {
        localStorage.setItem('lastPlayed_materialsRun', Date.now());
        startGame('score');
    });
    dom.startSurvivalButton.addEventListener('click', () => {
        localStorage.setItem('lastPlayed_materialsRun', Date.now());
        startGame('survival');
    });
    dom.menuButton.addEventListener('click', askToLeave);
    dom.keepPlayingButton.addEventListener('click', keepPlaying);
    document.getElementById('leave-button').addEventListener('click', goToStartScreen);
    dom.topScoresButton.addEventListener('click', showTopScores);
    dom.closeTopScoresButton.addEventListener('click', hideTopScores);

    const howto = document.getElementById('howto-overlay');
    document.getElementById('howto-cards').innerHTML = howToCards();
    const openHowto = () => {
        howto.style.display = 'flex';
        state.paused = state.gameState === 'playing';
    };
    document.getElementById('howto-button').addEventListener('click', openHowto);
    document.getElementById('close-howto-button').addEventListener('click', () => {
        howto.style.display = 'none';
        unpause();
    });

    new MutationObserver(drawGround).observe(document.body, { attributes: true, attributeFilter: ['class'] });

    fitBoard({ reshape: true });
    goToStartScreen(); // Show the initial menu

    window.KamekoSettings?.registerGame({
        playing: () => state.gameState === 'playing',
        restart: () => startGame(state.currentGameMode),
        back: { steps: ['#close-howto-button', '#close-top-scores-button', '#keep-playing-button'] },
        setup: goToStartScreen,
        help: openHowto,
        more: () => [{ id: 'scores', icon: 'list', label: 'Best scores', act: showTopScores }]
    });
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
    window.KamekoSettings.registerSection('mr-sound', {
        render: container => container.appendChild(window.KamekoSettings.ui.toggle({
            id: 'mr-sound-toggle',
            label: 'Sound effects',
            checked: !isMuted(),
            onChange: on => setMuted(!on)
        }))
    });
}
