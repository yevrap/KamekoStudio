// ═══════════════════════════════════════════════════════════════════════════
// MAIN — event wiring, start/restart, settings integration, init.
// ═══════════════════════════════════════════════════════════════════════════

import { SIGNS } from './constants.js';
import { t, getLang } from './i18n.js';
import { G, setPaused, getBestStars } from './state.js';
import { isMuted, setMuted } from './sfx.js';
import { newSession, onWheelTap, onChipTap, onContinue } from './gameplay.js';
import {
    $, renderStatic, buildWheel, buildLearnTable, hubCrystal, renderDaily, changeDailySign, applyLanguage,
} from './ui.js';

function startNewSession(mode = 'salon') {
    localStorage.setItem('lastPlayed_astroSalon', String(Date.now()));
    newSession(mode);
}
// ↻ and "open again" restart whichever room the player is in
const currentMode = () => (G && G.mode) || 'salon';

/* ---------------- boot ---------------- */

// Keep iOS PWA status-bar / Android theme-color in sync with the in-game
// light/dark toggle (settings.js mutates body.dark-mode without firing an event).
(function syncThemeColor() {
  var meta = document.querySelector('meta[name="theme-color"]:not([media])');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    document.head.appendChild(meta);
  }
  function apply() {
    meta.setAttribute('content', document.body.classList.contains('dark-mode') ? '#180f38' : '#a5d9fa');
  }
  apply();
  new MutationObserver(apply).observe(document.body, { attributes: true, attributeFilter: ['class'] });
})();

renderStatic();
buildWheel();
buildLearnTable();
hubCrystal();
document.documentElement.lang = getLang();

/* ---------------- static button wiring ---------------- */

const on = (id, fn) => $(id).addEventListener('click', fn);
const show = id => $(id).classList.add('show');
const hide = id => $(id).classList.remove('show');
const play = mode => () => { hide('ov-start'); hide('ov-end'); startNewSession(mode); };
const home = () => { hide('ov-end'); renderStatic(); show('ov-start'); };

on('btn-resume', () => hide('ov-start'));
on('btn-start', play('salon'));
on('btn-start-chart', play('chart'));
on('btn-again', () => play(currentMode())());
on('btn-end-home', home);
on('btn-leave', home);
for (const id of ['btn-learn', 'btn-start-learn']) on(id, () => show('ov-learn'));
on('btn-learn-close', () => hide('ov-learn'));
on('btn-start-daily', () => { renderDaily(); show('ov-daily'); });
on('btn-daily-change', changeDailySign);
on('btn-daily-close', () => hide('ov-daily'));
on('btn-continue', onContinue);
document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => applyLanguage(b.dataset.lang)));

/* ---------------- delegated gameplay taps ---------------- */
// The wheel svg and chips container persist across re-renders (their children
// are rebuilt each time), so one listener on each parent covers every render.

$('wheel').addEventListener('pointerdown', e => {
    const wedge = e.target.closest('.wedge');
    if (!wedge) return;
    e.preventDefault();
    onWheelTap(SIGNS[+wedge.dataset.sign]);
});

$('wheel').addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const wedge = e.target.closest('.wedge');
    if (!wedge) return;
    e.preventDefault();
    onWheelTap(SIGNS[+wedge.dataset.sign]);
});

$('chips').addEventListener('click', e => {
    const chip = e.target.closest('.chip');
    if (!chip || chip.disabled) return;
    onChipTap(chip.dataset.key);
});

/* ---------------- settings integration ---------------- */
// Turn-based question flow, nothing to animate — "pause" means "ignore taps"
// while the drawer is open; state.js's isPaused() guards gameplay's handlers.

window.addEventListener('settingsOpened', () => setPaused(true));
window.addEventListener('settingsClosed', () => setPaused(false));

function registerSettingsSection() {
    if (!window.KamekoSettings) return;
    window.KamekoSettings.registerSection('astro-salon-info', {
        title: () => getLang() === 'ru' ? 'Астро Салон' : 'Astro Salon',
        render(container) {
            const bests = [];
            if (getBestStars('salon') > 0) bests.push(t('bestStars')(getBestStars('salon')));
            if (getBestStars('chart') > 0) bests.push(t('bestStarsChart')(getBestStars('chart')));
            if (!bests.length) bests.push(getLang() === 'ru' ? 'Лучший результат пока не установлен.' : 'No best score yet.');
            const { ui } = window.KamekoSettings;
            container.appendChild(ui.group([
                ui.toggle({ id: 'as-sound-toggle', label: t('soundLabel'), checked: !isMuted(), onChange: v => setMuted(!v) }),
                ui.segmented({ label: t('langLabel'), options: [{ value: 'en', label: 'English' }, { value: 'ru', label: 'Русский' }], value: getLang(), onChange: applyLanguage }),
                ...bests.map(label => ui.value({ label: label.replace('⭐ ', ''), value: '' })),
            ]));
        },
    });
}
registerSettingsSection();

// iOS PWA bfcache — DOMContentLoaded doesn't re-fire on back-navigation
window.addEventListener('pageshow', e => {
    if (e.persisted) {
        renderStatic();
        buildWheel();
    }
});
