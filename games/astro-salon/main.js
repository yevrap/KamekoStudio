// ═══════════════════════════════════════════════════════════════════════════
// MAIN — event wiring, start/restart, settings integration, init.
// ═══════════════════════════════════════════════════════════════════════════

import { SIGNS } from './constants.js';
import { t, getLang } from './i18n.js';
import { G, setPaused, setMySign, clearMySign } from './state.js';
import { isMuted, setMuted } from './sfx.js';
import { newSession, onWheelTap, onChipTap, onContinue } from './gameplay.js';
import {
    $, renderStatic, buildWheel, buildLearnTable, hubCrystal, applyLanguage as setLanguage,
} from './ui.js';
import { renderLessons, renderLesson, startLesson, pickOption, lessonForward } from './school.js';
import {
    renderDaily, renderChart, editBirth, saveBirth, forgetBirth, openMatch, renderMatch, pickMatch, matchAgain, matchOther,
} from './you.js';

function startNewSession(mode = 'salon') {
    stamp();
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
const stamp = () => localStorage.setItem('lastPlayed_astroSalon', String(Date.now()));

/* ---------------- lessons, the horoscope, my chart, two signs ---------------- */

const isUp = id => $(id).classList.contains('show');
const PAGES = { daily: renderDaily, chart: () => { editBirth(false); renderChart(); }, match: openMatch, lessons: renderLessons };
const open = page => { PAGES[page](); $('ov-' + page).scrollTop = 0; show('ov-' + page); };
// Going back to the start screen, whose lesson line may have moved on.
const close = page => { hide('ov-' + page); renderStatic(); };
const lesson = id => { stamp(); startLesson(id); $('ov-lesson').scrollTop = 0; show('ov-lesson'); };

function applyLanguage(l) {
    setLanguage(l);
    if (isUp('ov-daily')) renderDaily();
    if (isUp('ov-chart')) renderChart();
    if (isUp('ov-match')) renderMatch();
    if (isUp('ov-lessons')) renderLessons();
    if (isUp('ov-lesson')) renderLesson();
}

on('btn-lessons', () => open('lessons'));
on('btn-lessons-close', () => close('lessons'));
on('lessons-list', e => { const b = e.target.closest('[data-lesson]'); if (b) lesson(b.dataset.lesson); });
on('lesson-body', e => { const b = e.target.closest('[data-pick]'); if (b) pickOption(+b.dataset.pick); });
on('btn-lesson-close', () => { hide('ov-lesson'); renderLessons(); });
on('btn-lesson-next', e => {
    const go = e.currentTarget.dataset.go;
    if (go === 'next') { lessonForward(); $('ov-lesson').scrollTop = 0; return; }
    if (!PAGES[go] && go !== 'salon') return lesson(go);
    hide('ov-lesson');
    renderLessons();
    if (go === 'salon') { hide('ov-lessons'); play('salon')(); } else open(go);
});

on('btn-chart', () => open('chart'));
on('btn-chart-close', () => close('chart'));
on('btn-chart-main', e => {
    if (e.currentTarget.dataset.go === 'daily') { hide('ov-chart'); return open('daily'); }
    saveBirth();
    $('ov-chart').scrollTop = 0;
});
on('btn-chart-edit', e => {
    if (e.currentTarget.dataset.go === 'forget') forgetBirth(); else { editBirth(true); renderChart(); }
    $('ov-chart').scrollTop = 0;
});

on('btn-match', () => open('match'));
on('btn-match-close', () => close('match'));
on('btn-match-again', matchAgain);
on('btn-match-first', matchOther);
on('match-body', e => { const b = e.target.closest('[data-sign]'); if (b) pickMatch(+b.dataset.sign); });

on('btn-start', play('salon'));
on('btn-start-chart', play('chart'));
on('btn-again', () => play(currentMode())());
on('btn-end-home', home);
on('btn-leave', home);
on('btn-learn', () => show('ov-learn'));
on('btn-learn-close', () => hide('ov-learn'));
on('btn-start-daily', () => open('daily'));
on('btn-daily-change', () => { clearMySign(); renderDaily(); });
on('btn-daily-close', () => close('daily'));
on('daily-body', e => { const b = e.target.closest('[data-sign]'); if (b) { setMySign(+b.dataset.sign); renderDaily(); $('ov-daily').scrollTop = 0; } });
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
    window.KamekoSettings.registerGame({
        lang: getLang,
        playing: () => Boolean(G) && !isUp('ov-start') && !isUp('ov-end'),
        restart: () => play(currentMode())(),
        setup: home,
        back: { steps: ['#btn-learn-close', '#btn-daily-close', '#btn-chart-close', '#btn-match-close', '#btn-lesson-close', '#btn-lessons-close'] },
        help: () => show('ov-learn'),
        helpLabel: () => t('learnBtn')
    });
    window.KamekoSettings.registerSection('astro-salon-info', {
        render(container) {
            const { ui } = window.KamekoSettings;
            container.appendChild(ui.group([
                ui.toggle({ id: 'as-sound-toggle', label: t('soundLabel'), checked: !isMuted(), onChange: v => setMuted(!v) }),
                ui.segmented({ label: t('langLabel'), options: [{ value: 'en', label: 'English' }, { value: 'ru', label: 'Русский' }], value: getLang(), onChange: applyLanguage })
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
