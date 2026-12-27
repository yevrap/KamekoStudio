// ─── Main — startGame, event wiring, settings integration, init ───────────────

import { state } from './state.js';
import { TR, TTYPES } from './constants.js';
import { loadDecks, buildActiveDeck, updateMenuPlayBtn, showDeckSelector, hideDeckSelector, showDeckManager, hideDeckManager, showNewDeckForm, showImportTextarea, doImport, showImportPrompt, hideImportPrompt, renderDeckSelector } from './deck-manager.js';
import { resizeCanvas, startLoop } from './rendering.js';
import { startWave, showMenu, clearCP, loadCP, makeTower, getBT } from './gameplay.js';
import { isMuted, setMuted } from './sfx.js';
import { buildT9Pad, buildTowerStrip, setInputMode, updateInputDisplay, updateStreakDisplay, showNextPrompt, handleT9, submitAnswer, buildKeyboardAnswer, showHint, abortKeypadQuestAutoPlay } from './input.js';

// ─── Start / continue game ────────────────────────────────────────────────────

function startGame(mode, fromCP) {
  localStorage.setItem('lastPlayed_keypadQuest', Date.now());
  state.chillMode = (mode === 'chill');

  const activePairs = buildActiveDeck();
  if (activePairs.length === 0) {
    alert('No pairs selected! Choose at least one deck from "Choose Decks".');
    return;
  }
  state.deck = shuffle(activePairs.slice()); // shuffle: global from shared/utils.js

  state.deckIdx = 0; state.answerCount = 0; state.streak = 0; state.score = 0; state.currentPair = null;
  document.getElementById('menu-overlay').classList.add('hidden');
  for (const s of state.slots) { s.occupied = false; s.tower = null; }
  state.towers = [];

  if (fromCP) {
    const cp = loadCP();
    if (cp) {
      state.score = cp.score || 0;
      if (cp.towers) {
        for (const td of cp.towers) {
          if (td.si >= 0 && td.si < state.slots.length) {
            const s = state.slots[td.si]; s.occupied = true;
            const t = makeTower(s, td.ti); t.lv = td.lv;
            s.tower = t; state.towers.push(t);
          }
        }
      }
      startWave(cp.wave + 1);
      if (!state.currentPair) showNextPrompt();
      state.gameState = 'playing';
      updateStreakDisplay(); updateInputDisplay(); return;
    }
  }
  clearCP();
  startWave(1);
  if (!state.currentPair) showNextPrompt();
  state.gameState = 'playing';
  updateStreakDisplay(); updateInputDisplay();
}

// ─── Event handlers ───────────────────────────────────────────────────────────

// Canvas — tower selection & move
state.canvas.addEventListener('pointerdown', e => {
  if (state.gameState !== 'playing' && state.gameState !== 'paused') return;
  const rect = state.canvas.getBoundingClientRect();
  const cx = (e.clientX - rect.left) * (state.W / rect.width);
  const cy = (e.clientY - rect.top) * (state.H / rect.height);
  for (const t of state.towers) {
    if (Math.hypot(cx - t.slot.x, cy - t.slot.y) < TR + 8) {
      state.selectedTower = (state.selectedTower === t) ? null : t; return;
    }
  }
  if (state.selectedTower) {
    for (const s of state.slots) {
      if (s.occupied) continue;
      if (Math.hypot(cx - s.x, cy - s.y) < TR + 10) {
        state.selectedTower.slot.occupied = false; state.selectedTower.slot.tower = null;
        s.occupied = true; s.tower = state.selectedTower; state.selectedTower.slot = s; state.selectedTower = null; return;
      }
    }
    state.selectedTower = null;
  }
});

// Keyboard shortcuts (physical keyboard → T9)
window.addEventListener('keydown', e => {
  if (state.gameState !== 'playing' || state.inputMode === 'keyboard') return;
  if (e.key === 'Backspace') { abortKeypadQuestAutoPlay(); handleT9('back'); e.preventDefault(); return; }
  if (e.key === 'Enter' || e.key === ' ') { abortKeypadQuestAutoPlay(); handleT9('ok'); e.preventDefault(); return; }
  if (/^[0-9]$/.test(e.key)) { abortKeypadQuestAutoPlay(); handleT9(e.key); e.preventDefault(); }
});

// Keyboard mode submit
document.getElementById('keyboard-submit').addEventListener('click', (e) => {
  // Auto-typist submits via a synthetic click — only a real tap takes over.
  if (e.isTrusted) abortKeypadQuestAutoPlay();
  const ki = document.getElementById('keyboard-input');
  const typed = ki.value; ki.value = '';
  submitAnswer(buildKeyboardAnswer(typed)); updateInputDisplay(); ki.focus();
});

document.getElementById('keyboard-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    abortKeypadQuestAutoPlay();
    const typed = e.target.value; e.target.value = '';
    submitAnswer(buildKeyboardAnswer(typed)); updateInputDisplay(); e.target.focus();
  }
});

document.getElementById('keyboard-input').addEventListener('input', (e) => {
  // Only real user typing takes over — the auto-typist dispatches synthetic
  // (isTrusted=false) input events and must not cancel itself.
  if (e.isTrusted) abortKeypadQuestAutoPlay();
  const ki = document.getElementById('keyboard-input');
  const filtered = ki.value.replace(/[^a-z0-9]/gi, '');
  if (ki.value !== filtered) ki.value = filtered;
  updateInputDisplay();
});

document.getElementById('keyboard-focus-btn').addEventListener('pointerdown', e => {
  e.preventDefault();
  document.getElementById('keyboard-input').focus();
});

document.getElementById('input-area').addEventListener('pointerdown', () => {
  if (state.inputMode === 'keyboard') document.getElementById('keyboard-input').focus();
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state.inputMode === 'keyboard' && state.gameState === 'playing') {
    setTimeout(() => document.getElementById('keyboard-input').focus(), 100);
  }
});

// Mode button clicks (delegated)
document.addEventListener('click', e => { const btn = e.target.closest('.mode-btn'); if (btn && btn.dataset.mode) setInputMode(btn.dataset.mode); });

// Menu buttons
document.getElementById('btn-play').addEventListener('click',          () => {
  state.autoPlay = false; localStorage.setItem('keypadQuest_autoPlay', false);
  startGame('play', false);
});
document.getElementById('btn-chill').addEventListener('click',         () => {
  state.autoPlay = false; localStorage.setItem('keypadQuest_autoPlay', false);
  startGame('chill', false);
});
document.getElementById('btn-spectate').addEventListener('click',      () => {
  state.autoPlay = true; localStorage.setItem('keypadQuest_autoPlay', true);
  // Auto-play might look better in fast 'play' mode instead of 'chill'
  startGame('play', false);
});
document.getElementById('continue-btn').addEventListener('click',      () => startGame('play', true));
document.getElementById('btn-choose-decks').addEventListener('click',  showDeckSelector);
document.getElementById('btn-deck-mgr').addEventListener('click',      () => showDeckManager(null));

// Deck selector
document.getElementById('deck-selector-back').addEventListener('click', hideDeckSelector);
document.getElementById('btn-play-selected').addEventListener('click',  () => { hideDeckSelector(); startGame('play', false); });

// Deck manager
document.getElementById('deck-back').addEventListener('click', hideDeckManager);
document.getElementById('btn-new-deck').addEventListener('click',    showNewDeckForm);
document.getElementById('btn-import-deck').addEventListener('click', showImportTextarea);

// Import confirm/cancel
document.getElementById('btn-import-confirm').addEventListener('click', () => {
  doImport(state.pendingImport);
  hideImportPrompt();
  if (!document.getElementById('deck-overlay').classList.contains('hidden')) {
    // re-render deck manager list if it's open
    import('./deck-manager.js').then(m => m.renderDeckManagerList(null));
  }
});
document.getElementById('btn-import-cancel').addEventListener('click', hideImportPrompt);

// In-game buttons
document.getElementById('btn-hint').addEventListener('click', showHint);
document.getElementById('btn-skip').addEventListener('click', () => {
  if (state.gameState !== 'playing' || !state.currentPair) return;
  if (!state.chillMode) { state.streak = 0; updateStreakDisplay(); }
  state.floats.push({ x: state.pathCX, y: state.pathCY - 8, text: 'skipped', color: 'rgba(255,255,255,0.45)', a: 1, vy: -0.75 });
  showNextPrompt();
});

// ─── Pause and help ───────────────────────────────────────────────────────────

const helpOverlay = document.getElementById('help-overlay');
let pausedAt = 0;

function pause() {
  if (state.rafId) { cancelAnimationFrame(state.rafId); state.rafId = null; }
  if (state.gameState !== 'playing') return;
  state.gameState = 'paused';
  pausedAt = performance.now();
}

function resume() {
  if (state.gameState === 'paused') {
    state.gameState = 'playing';
    state.waveStartTime += performance.now() - pausedAt; // reading isn't part of the wave's time
  }
  startLoop();
}

function openHelp() {
  pause();
  helpOverlay.classList.remove('hidden');
  helpOverlay.scrollTop = 0;
  document.getElementById('keyboard-input').blur();
}

function closeHelp() {
  helpOverlay.classList.add('hidden');
  resume();
  if (state.inputMode === 'keyboard' && state.gameState === 'playing') document.getElementById('keyboard-input').focus();
}

for (const type of TTYPES) {
  const li = document.createElement('li'), dot = document.createElement('i');
  dot.style.background = type.color;
  li.append(dot, type.name + (type.streak ? ': ' + type.streak + ' in a row' : ': from the start'));
  document.getElementById('help-towers').appendChild(li);
}
document.getElementById('btn-help').addEventListener('click', openHelp);
document.getElementById('btn-menu-help').addEventListener('click', openHelp);
document.getElementById('btn-help-close').addEventListener('click', closeHelp);
window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !helpOverlay.classList.contains('hidden')) closeHelp();
});

// ─── Settings integration ─────────────────────────────────────────────────────

function injectKeypadSettings() {
  if (!window.KamekoSettings) return;

  window.KamekoSettings.registerSection('kq-input-mode', {
    title: 'Input Mode',
    render: function(container) {
      const row = document.createElement('div');
      row.className = 'mode-toggle';
      [['scroll','Tap to Spell'],['predict','T9 Smart'],['keyboard','Keyboard']].forEach(([mode, name]) => {
        const btn = document.createElement('button');
        btn.className = 'mode-btn' + (mode === state.inputMode ? ' active' : '');
        btn.dataset.mode = mode;
        btn.textContent = name;
        row.appendChild(btn);
      });
      container.appendChild(row);
    }
  });

  window.KamekoSettings.registerSection('kq-sound', {
    title: 'Sound',
    render: function(container) {
      container.appendChild(window.KamekoSettings.ui.toggle({
        id: 'kq-sound-toggle',
        label: 'Sound effects',
        checked: !isMuted(),
        onChange: on => setMuted(!on)
      }));
    }
  });

  window.KamekoSettings.registerWatchSection('keypadQuest', {
    hasRevealHands: false,
    hasAutoRestart: false,
    onStart: () => {
      state.autoPlay = true;
      if (state.gameState === 'menu') startGame('play', false);
    },
    onStop: () => { state.autoPlay = false; }
  });

  window.KamekoSettings.registerSection('kq-game-stats', {
    title: 'Current Run',
    when: () => state.gameState === 'paused' || state.gameState === 'playing',
    render: function(container) {
        const acc = state.correctW + state.wrongW > 0 ? Math.round(state.correctW / (state.correctW + state.wrongW) * 100) : 100;
        const bms = getBT(state.wave);
        const data = [
          ['Wave', state.wave],
          ['Score', state.score],
          ['Accuracy', acc + '%'],
          ['Towers', state.towers.length + '/' + state.slots.length],
          ['Best time W' + state.wave, bms > 0 ? (bms / 1000).toFixed(1) + 's' : '—']
        ];
        
        data.forEach(([label, val]) => {
          const r = document.createElement('div');
          r.className = 'settings-row';
          r.style.background = 'transparent';
          r.style.border = 'none';
          r.style.padding = '0';
          r.innerHTML = '<span style="color:var(--text-muted)">' + label + '</span><span>' + val + '</span>';
          container.appendChild(r);
        });

        const quitBtn = document.createElement('button');
        quitBtn.className = 'settings-danger-btn';
        quitBtn.style.marginTop = '12px';
        quitBtn.textContent = 'End round & back to menu';
        quitBtn.addEventListener('click', () => {
          window.KamekoSettings.closeDrawer();
          showMenu();
        });
        container.appendChild(quitBtn);
      }
    });
}

// Sections are registered once at init; the drawer re-renders them on every
// open (the stats section's `when` hides it outside a run), so the listeners
// below only handle pause/resume.
window.addEventListener('settingsOpened', pause);
window.addEventListener('settingsClosed', () => {
  if (helpOverlay.classList.contains('hidden')) resume();
});

// ─── Init ─────────────────────────────────────────────────────────────────────

function init() {
  loadDecks();

  const raw = new URLSearchParams(location.search).get('import');
  if (raw) {
    try {
      const data = JSON.parse(atob(raw));
      if (data.name && Array.isArray(data.pairs) && data.pairs.length > 0) {
        state.pendingImport = data;
      }
    } catch(e) {}
    history.replaceState(null, '', location.pathname);
  }

  resizeCanvas();
  // Guard: if layout hasn't completed yet (canvas 0×0 on fast local servers),
  // retry once after the first paint so getBoundingClientRect returns real values.
  if (state.W === 0) requestAnimationFrame(() => resizeCanvas());
  buildT9Pad(); buildTowerStrip(); setInputMode(state.inputMode);
  showMenu(); startLoop();
  injectKeypadSettings();
  if (state.pendingImport) showImportPrompt(state.pendingImport);
}

window.addEventListener('resize', resizeCanvas);
window.addEventListener('pageshow', e => { if (e.persisted && state.gameState === 'menu') showMenu(); });

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
