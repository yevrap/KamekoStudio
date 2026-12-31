import { state } from './state.js';
import { newMatch, summaryNext, humanBid, confirmExchange, playCard, onCardTap, announce } from './gameplay.js';
import { render, renderLog, localizeStatic, banner, fidget } from './ui.js';
import { t, getLang, setLang, playerName, customName, setCustomName, suitHTML } from './i18n.js';
import { isMuted, setMuted } from './sfx.js';
import { wireHandTap } from '../../shared/hand-tap.js';
import { cards as howToCards } from './how.js';

const $ = id => document.getElementById(id);

// ── App wiring ──────────────────────────────────────────────────────────────

function showHowto() {
    const content = howToCards(t('howto.cards'), t('howto.faces'), state.settings.targetScore)
        + `<details class="setup-more"><summary>${t('howto.all')}</summary>${t('howto').map(([title, body]) => `<h3>${title}</h3>${body}`).join('')}</details>`;
    $('ht-body').innerHTML = content;
    $('howto').classList.remove('hidden');
}

$('btn-log').onclick = () => {
    renderLog();
    $('logbook').classList.remove('hidden');
};
$('sum-log').onclick = () => {   // opens above the deal summary; closing returns to it
    renderLog();
    $('logbook').classList.remove('hidden');
};

// ── Match settings persistence ──────────────────────────────────────────────
// Target score, classic rules, and 1-tap play live in one JSON blob so a
// reload never silently resets the house rules.

function loadMatchSettings() {
    try {
        const saved = JSON.parse(localStorage.getItem('tysiacha_settings') || '{}');
        for (const k of Object.keys(state.settings)) {
            if (k in saved) state.settings[k] = saved[k];
        }
    } catch (e) { /* corrupt blob — keep defaults */ }
}

function saveMatchSettings() {
    localStorage.setItem('tysiacha_settings', JSON.stringify(state.settings));
}

// ── New Match setup overlay ─────────────────────────────────────────────────
// Names, target score, and classic rules apply to the NEXT match, so they
// live here (durak's setup-screen pattern), not in the settings drawer.

function showSetup() {
    for (let p = 0; p < 3; p++) $('set-name-' + p).value = customName(p) || '';
    $('set-target').value = state.settings.targetScore;
    $('set-barrel').checked = state.settings.barrel;
    $('set-bolts').checked = state.settings.bolts;
    $('set-rounding').checked = state.settings.rounding;
    $('set-reraise').checked = state.settings.reraise;
    $('set-raspasy').checked = state.settings.raspasy;
    $('set-hidden').checked = state.settings.hiddenPoints;

    // No match to return to → no close button.
    const isFirstStart = state.phase === 'idle';
    $('setup-close-top').style.display = isFirstStart ? 'none' : '';
    $('setup-play').textContent = isFirstStart ? t('setup.playCost') : t('setup.play');

    $('setup').classList.remove('hidden');
}

function applySetup() {
    for (let p = 0; p < 3; p++) setCustomName(p, $('set-name-' + p).value.trim());
    state.settings.targetScore = parseInt($('set-target').value, 10);
    state.settings.barrel = $('set-barrel').checked;
    state.settings.bolts = $('set-bolts').checked;
    state.settings.rounding = $('set-rounding').checked;
    state.settings.reraise = $('set-reraise').checked;
    state.settings.raspasy = $('set-raspasy').checked;
    state.settings.hiddenPoints = $('set-hidden').checked;
    saveMatchSettings();

    localStorage.setItem('lastPlayed_tysiacha', Date.now());
    $('setup').classList.add('hidden');
    localizeStatic();   // title-sub tracks the chosen target score
}

$('setup-howto').onclick = showHowto;

$('setup-play').onclick = () => {
    applySetup();
    newMatch();
};

// ── Settings drawer ─────────────────────────────────────────────────────────
// Everything here applies at once and is kept; what belongs to a match is on the setup overlay above.

function restartMatch() {
    for (const id of ['setup', 'summary', 'logbook', 'howto']) $(id).classList.add('hidden');
    localStorage.setItem('lastPlayed_tysiacha', Date.now());
    newMatch();
}

function injectTysiachaSettings() {
    if (!window.KamekoSettings) return;

    const inMatch = () => state.phase !== 'idle' && state.phase !== 'matchEnd';
    window.KamekoSettings.registerGame({
        lang: getLang,
        playing: inMatch,
        back: { steps: ['#ht-close-top', '#lg-close-top', '#setup-close-top', '#sum-close-top'] },
        restart: restartMatch,
        restartHint: () => t('act.restartHint'),
        setup: showSetup,
        setupKeeps: true,
        setupLabel: () => t('act.setup'),
        help: showHowto,
        helpLabel: () => t('howto.title'),
        more: () => [inMatch() && { id: 'log', icon: 'list', label: t('log.title').replace('📜 ', ''), act: $('btn-log').onclick }]
    });

    window.KamekoSettings.registerSection('tys-game-settings', {
        render: function(container) {
            const ui = window.KamekoSettings.ui;
            container.appendChild(ui.group([
                ui.toggle({
                    id: 'drawer-coach',
                    label: t('set.coach'), hint: t('set.coachHint'),
                    checked: state.coach,
                    onChange: on => { state.coach = on; render(); }
                }),
                ui.toggle({
                    id: 'set-tap-to-play', label: t('set.tapToPlay'), checked: state.settings.tapToPlay,
                    onChange: on => { state.settings.tapToPlay = on; saveMatchSettings(); }
                }),
                ui.segmented({
                    label: t('set.diff'),
                    options: [
                        { value: 'easy', label: t('set.diffEasy') },
                        { value: 'normal', label: t('set.diffNormal') },
                        { value: 'hard', label: t('set.diffHard') }
                    ],
                    value: state.difficulty,
                    onChange: value => {
                        state.difficulty = value;
                        localStorage.setItem('tysiacha_difficulty', value);
                    }
                }),
                ui.toggle({ id: 'set-sound', label: t('set.sound'), checked: !isMuted(), onChange: on => setMuted(!on) }),
                // Bilingual label so it can be found from either language.
                ui.segmented({
                    label: 'Language / Язык',
                    options: [{ value: 'en', label: 'English' }, { value: 'ru', label: 'Русский' }],
                    value: getLang(),
                    onChange: lang => {
                        setLang(lang);
                        localizeStatic();
                        render();
                        injectTysiachaSettings();
                    }
                })
            ]));
        }
    });

}

// ↺ opens the New Match setup instead of silently restarting — one obvious
// restart path.
$('btn-restart').onclick = () => {
    $('summary').classList.add('hidden');
    showSetup();
};

$('sum-next').onclick = () => {
    $('summary').classList.add('hidden');
    if (state.phase === 'matchEnd') {
        localStorage.setItem('lastPlayed_tysiacha', Date.now());
    }
    summaryNext();
};

document.getElementById('opponents').addEventListener('click', fidget);
document.addEventListener('click', (e) => {
    // Overlay outside click or X button
    if (e.target.classList.contains('overlay') || e.target.classList.contains('close-btn')) {
        const overlay = e.target.closest('.overlay');
        // The setup overlay is the whole UI before the first match — nothing
        // behind it to return to, so it can't be dismissed.
        if (overlay && overlay.id === 'setup' && state.phase === 'idle') return;
        if (overlay) overlay.classList.add('hidden');
        return;
    }

    if (e.target.closest('#act-bid')) return humanBid(false);
    if (e.target.closest('#act-pass')) return humanBid(true);
    if (e.target.closest('#act-give')) return confirmExchange();
    if (e.target.closest('#act-reraise')) {
        state.currentBid += 10;
        announce('reraise', { p: 0, amount: state.currentBid });
        render();
        return;
    }
    
    if (e.target.closest('#act-play-card')) {
        if (state.pendingCard) {
            playCard(0, state.pendingCard, false);
            state.pendingCard = null;
        }
        return;
    }
    if (e.target.closest('#act-declare')) {
        if (state.pendingCard) {
            playCard(0, state.pendingCard, true);
            state.pendingCard = null;
        }
        return;
    }
});

wireHandTap($('hand'), '.card', ({ k }) => {
    const c = state.players[0] && state.players[0].hand.find(x => x.s + x.r === k || x.r + x.s === k);
    if (c) onCardTap(c);
});

// ── End deal handler and high score ──────────────────────────────────────────

state.onDealEnd = (result) => {
    const { rows, champion } = result;
    globalThis.KamekoSeason?.report('tysiacha', {
        bid: state.declarer === 0 && !state.isRaspasy && rows[0].got >= state.currentBid ? 1 : 0,
        match: champion === state.players[0] ? 1 : 0,
        lost: champion && champion !== state.players[0] ? 1 : 0
    });

    const headers = t('sum.headers');
    let html = `<table class="pt-table"><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr>`;
    rows.forEach(({ pl, p, note }) => {
        const mar = pl.marriages.length ? pl.marriages.map(s => suitHTML(s)).join(' ') + ` (${pl.marriagePts})` : '—';
        html += `<tr><td>${playerName(p)}${p === state.declarer ? ' 👑' : ''}</td><td>${pl.trickPts}</td><td>${mar}</td><td>${note}</td><td><strong>${pl.total}</strong></td></tr>`;
    });
    html += `</table>`;

    if (state.coach) {
        const you = rows[0];
        html += `<p style="color:#b8f5dd">🧭 ${state.declarer === 0
            ? (you.delta > 0 ? t('coach.endMade') : t('coach.endFailed'))
            : t('coach.endDefender')}</p>`;
    }

    if (champion) {
        const youWon = champion === state.players[0];
        $('sum-title').textContent = youWon ? t('sum.youWin') : t('sum.winner', playerName(state.players.indexOf(champion)));
        $('sum-next').textContent = t('sum.newMatch');



        // High score logic (best win margin)
        if (youWon) {
            const myScore = state.players[0].total;
            const highScore = parseInt(localStorage.getItem('tysiachaHighScore') || '0', 10);
            if (myScore > highScore) {
                localStorage.setItem('tysiachaHighScore', myScore);
                banner(t('banner.highScore', myScore));
            }
        }
    } else {
        $('sum-title').textContent = t('sum.deal', state.dealNum);
        $('sum-next').textContent = t('sum.nextDeal');
    }
    $('sum-body').innerHTML = html;
    $('summary').classList.remove('hidden');
    render();
};

// ── Pause / Resume ─────────────────────────────────────────────────────────
// Sections are registered once at boot; the drawer re-renders them on every
// open, so the listeners below only handle pause/resume.
let prevPhase = 'idle';
window.addEventListener('settingsOpened', () => {
    prevPhase = state.phase;
    state.phase = 'paused';
    render();
});
window.addEventListener('settingsClosed', () => {
    if (state.phase === 'paused') {
        state.phase = prevPhase;
        render();
        if (state.resumeAction) {
            const fn = state.resumeAction;
            state.resumeAction = null;
            fn();
        }
    }
});

// Initialize app
state.difficulty = localStorage.getItem('tysiacha_difficulty') || 'normal';
loadMatchSettings();
localizeStatic();
injectTysiachaSettings();

// Boot lands on the New Match setup, which has the rules one tap away.
showSetup();
