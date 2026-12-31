// Maze Warden — boot, DOM wiring, input listeners, shared-infrastructure integration.

import { state, dom, initMeta, initSpeedIndex, payMissedEssence } from './state.js';
import {
  resetGame, resizeCanvas, updateSpeedBtn, renderTray, loop, setLook,
  boardDown, boardMove, boardUp, boardCancel, closeTower, upgradeSelected, powerSelected, askSell, sellSelected, showToast, starWord,
  handleSpeedBtnClick, pauseGame, resumeGame, openHelp, closeHelp,
  openMirror, closeMirror, tryStartWave, setBestWave
} from './gameplay.js';
import { picture } from './art.js';
import { isMuted, setMuted } from './sfx.js';
import { cards as howToCards } from './how.js';

var LS_LAST_PLAYED = 'lastPlayed_mazeWarden';
var LS_BEST_WAVE = 'mazeWarden_bestWave';

function bestWave() {
  var v = localStorage.getItem(LS_BEST_WAVE);
  return parseInt(v, 10) || 0;
}
setBestWave({
  best: bestWave,
  reached: function (wave) {
    if (wave <= bestWave()) return;
    localStorage.setItem(LS_BEST_WAVE, String(wave));
    // Nothing to count, but the medal is for reaching a wave, so it comes now and not when the wave is cleared.
    globalThis.KamekoSeason?.report('mazeWarden', {});
  }
});

// ------------------------------------------------------------------
// DOM element grabbing
// ------------------------------------------------------------------
Object.entries({
  canvas: 'board', boardWrap: 'boardWrap', goldVal: 'goldVal', hpVal: 'hpVal', hpStat: 'hpStat', waveVal: 'waveVal',
  startWaveBtn: 'startWaveBtn', waveProgress: 'waveProgress', waveProgressInner: 'waveProgressInner',
  waveStatusText: 'waveStatusText', speedBtn: 'speedBtn', toastEl: 'toast', hint: 'hint',
  cards: 'cards', cardsRow: 'cardsRow', towerPanel: 'towerPanel', towerInfo: 'towerInfo',
  upgradeBtn: 'upgradeBtn', sellBtn: 'sellBtn', sellYesBtn: 'sellYesBtn', sellNoBtn: 'sellNoBtn', mirrorBtn: 'mirrorBtn',
  pauseOverlay: 'pauseOverlay', howtoOverlay: 'howtoOverlay', gameoverOverlay: 'gameoverOverlay',
  mirrorOverlay: 'mirrorOverlay', mirrorNodesEl: 'mirrorNodes', mirrorEssenceEl: 'mirrorEssence',
  goWave: 'goWave', goBest: 'goBest', goStats: 'goStats', goEssence: 'goEssence'
}).forEach(function (pair) { dom[pair[0]] = document.getElementById(pair[1]); });
dom.powerBtns = [document.getElementById('powerA'), document.getElementById('powerB')];
dom.ctx = dom.canvas.getContext('2d');
document.querySelector('#howtoOverlay .steps').innerHTML = howToCards();
document.querySelectorAll('[data-pic]').forEach(function (el) { el.innerHTML = picture(el.dataset.pic); });

// ------------------------------------------------------------------
// Input
// ------------------------------------------------------------------
dom.canvas.addEventListener('pointerdown', function (ev) {
  dom.canvas.setPointerCapture(ev.pointerId);
  boardDown(ev.pointerId, ev.clientX, ev.clientY);
});
dom.canvas.addEventListener('pointermove', function (ev) { boardMove(ev.pointerId, ev.clientX, ev.clientY); });
dom.canvas.addEventListener('pointerup', function (ev) { boardUp(ev.pointerId, ev.clientX, ev.clientY); });
dom.canvas.addEventListener('pointercancel', function (ev) { boardCancel(ev.pointerId); });
dom.startWaveBtn.addEventListener('click', tryStartWave);
dom.upgradeBtn.addEventListener('click', upgradeSelected);
dom.powerBtns.forEach(function (btn, i) { btn.addEventListener('click', function () { powerSelected(i); }); });
dom.sellBtn.addEventListener('click', function () { askSell(true); });
dom.sellNoBtn.addEventListener('click', function () { askSell(false); });
dom.sellYesBtn.addEventListener('click', sellSelected);
document.getElementById('closeTowerBtn').addEventListener('click', closeTower);

document.getElementById('pauseBtn').addEventListener('click', pauseGame);
document.getElementById('resumeBtn').addEventListener('click', resumeGame);
document.getElementById('helpBtn').addEventListener('click', openHelp);
let begun = false;
// Stars that older runs earned but were never given, told once the start card is gone.
let missed = 0;
function begin() {
  begun = true;
  closeHelp();
  if (missed) showToast(starWord(missed) + ' were waiting for you. Pause to spend them.', 7000);
  missed = 0;
}
document.getElementById('howtoCloseBtn').addEventListener('click', begin);
dom.howtoOverlay.addEventListener('click', function (ev) {
  if (ev.target === dom.howtoOverlay) begin();
});
dom.speedBtn.addEventListener('click', handleSpeedBtnClick);
document.getElementById('mirrorBtn').addEventListener('click', function () { openMirror(false); });
document.getElementById('mirrorCloseBtn').addEventListener('click', closeMirror);
document.getElementById('goMirrorBtn').addEventListener('click', function () { openMirror(true); });
document.getElementById('restartBtn').addEventListener('click', function () {
  dom.gameoverOverlay.classList.remove('show');
  resetGame();
});

window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', function () { setTimeout(resizeCanvas, 60); });

// ------------------------------------------------------------------
// Settings integration — mirrors black-hole-in-one's approach (state.paused is
// already the loop's single pause gate; the RAF loop keeps running and drawing
// regardless, per this game's own pause/resume design). Only auto-resumes if
// settings is what caused the pause, so a manual ⏸ before opening settings
// stays paused after closing it.
// ------------------------------------------------------------------
var pausedBySettings = false;
window.addEventListener('settingsOpened', function () {
  if (state.phase !== 'gameover' && !state.paused) {
    pausedBySettings = true;
    state.paused = true;
  }
});
window.addEventListener('settingsClosed', function () {
  if (pausedBySettings) {
    state.paused = false;
    pausedBySettings = false;
  }
});

if (window.KamekoSettings) {
  window.KamekoSettings.registerGame({
    playing: function () { return state.phase !== 'gameover' && !dom.howtoOverlay.classList.contains('show'); },
    restart: function () { resumeGame(); resetGame(); },
    // The help is also the start card. Once you have played, Back only closes it.
    back: { steps: ['#mirrorCloseBtn', function () { return begun && dom.howtoOverlay.classList.contains('show') && closeHelp; }, '#resumeBtn'] },
    restartHint: 'From wave 1, with an empty board',
    help: openHelp,
    more: function () { return [state.phase !== 'gameover' && { id: 'upgrades', icon: 'list', label: 'Upgrades', hint: 'Spend stars, and keep what you buy', act: function () { openMirror(false); } }]; }
  });

  window.KamekoSettings.registerSection('mw-sound', {
    render: function (container) {
      container.appendChild(window.KamekoSettings.ui.toggle({
        id: 'mw-sound-toggle',
        label: 'Sound effects',
        checked: !isMuted(),
        onChange: function (on) { setMuted(!on); }
      }));
    }
  });
}

// ------------------------------------------------------------------
// Boot
// ------------------------------------------------------------------
localStorage.setItem(LS_LAST_PLAYED, String(Date.now()));
initMeta();
missed = payMissedEssence(bestWave());
initSpeedIndex();
resetGame();
renderTray();
resizeCanvas();
updateSpeedBtn();
function matchTheme() { setLook(document.body.classList.contains('dark-mode')); }
new MutationObserver(matchTheme).observe(document.body, { attributes: true, attributeFilter: ['class'] });
matchTheme();
requestAnimationFrame(loop);
openHelp();
