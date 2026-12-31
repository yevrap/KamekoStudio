// ═══════════════════════════════════════════════════════════════════════════
// YOU — the horoscope, the birth chart and two signs together. The sky is
// worked out in sky.js; what it means is in readings.js.
//
// A birthday stays on this device: shared/saves.js keeps it out of exports, and
// nothing here sends it anywhere.
// ═══════════════════════════════════════════════════════════════════════════

import { SIGNS, ELEMENTS, HOROSCOPE, HOUSES, MONTHS_F, PLANETS, dailyReadIndices, todayYMD, nameOf, fmtFull, rangeShort, elSpan } from './constants.js';
import { t, getLang } from './i18n.js';
import { getMySign, setMySign, clearMySign, getBirth, setBirth } from './state.js';
import { guest, icon, planetIcon, dress } from './art.js';
import { moonPic, chartWheel } from './sky-art.js';
import { longitude, signAt, moonAge, phaseAt, isRetrograde, nextChange, chartOf } from './sky.js';
import { CITIES, cityNamed, cityHere } from './cities.js';
import { IN_SIGN, ROLES, MEANINGS, MOON_DAY, JUPITER_YEAR, PHASE_NAMES, PHASE_ADVICE, SKIP, ASPECTS, stepsApart } from './readings.js';

const $ = id => document.getElementById(id);

const signGrid = lang => `<div class="sign-grid">${SIGNS.map(s =>
    `<button class="chip" data-sign="${s.id}">${guest(s.id)}<span>${nameOf(s, lang)}<small>${rangeShort(lang, s)}</small></span></button>`).join('')}</div>`;
const row = (pic, head, text) => `<div class="sky-row">${pic}<div><b>${head}</b><small>${text}</small></div></div>`;
const dayOf = (ms, lang) => { const d = new Date(ms); return fmtFull(lang, d.getMonth() + 1, d.getDate()); };
const withYear = (day, year, lang) => `${day}${lang === 'en' ? ',' : ''} ${year}`;
const houseFrom = (mine, sign) => (sign - mine + 12) % 12; // 0 for the 1st

/* ---------------- today's horoscope ---------------- */

export function renderDaily(now = new Date()) {
    const lang = getLang(), mine = getMySign(), body = $('daily-body');
    $('daily-title').textContent = t('dailyTitle');
    $('btn-daily-close').textContent = t('back');
    $('btn-daily-change').textContent = t('dailyChange');
    $('btn-daily-change').hidden = mine === null;
    if (mine === null) {
        body.innerHTML = `<p>${t('dailyPick')}</p>${signGrid(lang)}`;
        return;
    }
    const s = SIGNS[mine], ms = now.getTime(), H = HOROSCOPE[lang];
    const read = dailyReadIndices(todayYMD(now), mine);
    const age = moonAge(ms), phase = phaseAt(age);
    const moon = signAt(longitude('moon', ms)), room = houseFrom(mine, moon);
    const back = isRetrograde('mercury', ms);
    const turnsAt = nextChange(x => isRetrograde('mercury', x), ms, 130);
    const lucky = signAt(longitude('jupiter', ms)), luckyRoom = houseFrom(mine, lucky);
    const until = nextChange(x => signAt(longitude('jupiter', x)), ms, 500);
    const when = until && withYear(dayOf(until, lang), new Date(until).getFullYear(), lang);
    body.innerHTML = dress(`
        <div class="daily-who">${guest(mine)}<div><div class="daily-head">${nameOf(s, lang)}</div><div class="daily-date">${dayOf(ms, lang)}</div></div></div>
        <div class="daily-read">
            <p>${MOON_DAY[lang][room]}</p>
            <p>${H.themes[read.themeIdx]}</p>
            <p><b>${t('dailyDo')}</b> ${H.advice[read.adviceIdx]}<br><b>${t('dailySkip')}</b> ${SKIP[lang][read.skipIdx]}</p>
        </div>
        <h2>${t('skyTitle')}</h2>
        <div class="daily-read">
            ${row(moonPic(age), `${PHASE_NAMES[lang][phase]}, ${IN_SIGN[lang][moon]} ${SIGNS[moon].sym}`, `${PHASE_ADVICE[lang][phase]} ${t('skyMoonHouse')(room + 1, HOUSES[room].label[lang])}`)}
            ${row(planetIcon('mercury'), t(back ? 'mercuryBack' : 'mercuryOn'), turnsAt ? t(back ? 'mercuryBackUntil' : 'mercuryOnUntil')(dayOf(turnsAt, lang)) : '')}
            ${row(planetIcon('jupiter'), `${PLANETS.jupiter[lang]} ${IN_SIGN[lang][lucky]} ${SIGNS[lucky].sym}`, t('jupiterYear')(nameOf(s, lang), JUPITER_YEAR[lang][luckyRoom], when))}
        </div>
        <p class="fine">${t('fine')}</p>`);
}

/* ---------------- my chart ---------------- */

let editing = false;
export const editBirth = on => { editing = on; };

const options = (list, chosen, first) => (first === undefined ? '' : `<option value="">${first}</option>`)
    + list.map(([value, label]) => `<option value="${value}"${String(value) === String(chosen) ? ' selected' : ''}>${label}</option>`).join('');
const count = (from, to, step = 1) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const pad = n => String(n).padStart(2, '0');

function birthForm(birth, lang) {
    const [y, m, d] = birth ? birth.date.split('-').map(Number) : [];
    const [h, min] = birth?.time ? birth.time.split(':') : [];
    const city = birth ? birth.city : cityHere()?.en;
    const year = new Date().getFullYear();
    const cities = CITIES.map(c => [c.en, c[lang]]).sort((a, b) => a[1].localeCompare(b[1], lang));
    const pick = (id, label, html) => `<select id="${id}" aria-label="${label}">${html}</select>`;
    const D = t('dateParts');
    const day = pick('b-day', D[0], options(count(1, 31).map(n => [n, n]), d, D[0]));
    const month = pick('b-month', D[1], options(MONTHS_F[lang].map((n, i) => [i + 1, n]), m, D[1]));
    return `<p>${t('chartAsk')}</p>
        <div class="birth">
            <b>${t('birthDate')}</b><div>${lang === 'en' ? month + day : day + month}${pick('b-year', D[2], options(count(1900, year).reverse().map(n => [n, n]), y, D[2]))}</div>
            <b>${t('birthPlace')}</b><div>${pick('b-city', t('birthPlace'), options(cities, city, t('birthCity')))}</div>
            <b>${t('birthTime')}</b><div>${pick('b-hour', D[3], options(count(0, 23).map(n => [pad(n), pad(n)]), h, t('birthNoTime')))}${pick('b-min', D[4], options(count(0, 59).map(n => [pad(n), ':' + pad(n)]), min ?? '00'))}</div>
        </div>
        <p id="birth-problem" class="problem" role="alert"></p>
        <p class="fine">${t('birthPrivate')}</p>`;
}

/** Reads the form. Returns the birthday, or null after saying what is missing. */
function readForm() {
    const [d, m, y] = ['b-day', 'b-month', 'b-year'].map(id => +$(id).value);
    const real = new Date(Date.UTC(y, m - 1, d));
    let problem = '';
    if (!d || !m || !y) problem = t('needDate');
    else if (real.getUTCDate() !== d || real.getTime() > Date.now()) problem = t('badDate');
    else if (!$('b-city').value) problem = t('needCity');
    $('birth-problem').textContent = problem;
    if (problem) return null;
    return { date: `${y}-${pad(m)}-${pad(d)}`, time: $('b-hour').value && `${$('b-hour').value}:${$('b-min').value}`, city: $('b-city').value };
}

export function saveBirth() {
    const birth = readForm();
    if (!birth) return;
    setBirth(birth);
    setMySign(signAt(chartOf(birth, cityNamed(birth.city)).at.sun)); // the horoscope follows
    editing = false;
    renderChart();
}
export function forgetBirth() {
    setBirth(null);
    editing = false;
    renderChart();
}

const placed = (body, signs, lang) => {
    const names = signs.map(id => IN_SIGN[lang][id] + ' ' + SIGNS[id].sym).join(t('or'));
    const what = body === 'rising' ? t('risingName') : lang === 'en' ? PLANETS[body].en.replace(/^the /, '') : PLANETS[body].ru;
    const pic = body === 'rising' ? icon('sunrise') : planetIcon(body);
    const text = signs.length > 1 ? t('moonUnsure') : MEANINGS[body][lang][signs[0]];
    return `<div class="sky-row">${pic}<div><b>${what} ${names}</b><small class="role">${ROLES[body][lang]}</small>${text}</div></div>`;
};

export function renderChart() {
    const lang = getLang(), birth = getBirth(), form = editing || !birth, body = $('chart-body');
    $('chart-title').textContent = t('myChart');
    $('btn-chart-close').textContent = t('back');
    $('btn-chart-main').textContent = t(form ? 'chartShow' : 'dailyBtn');
    $('btn-chart-main').dataset.go = form ? 'save' : 'daily';
    $('btn-chart-edit').textContent = t(form ? 'birthForget' : 'chartEdit');
    $('btn-chart-edit').dataset.go = form ? 'forget' : 'edit';
    $('btn-chart-edit').hidden = !birth;
    if (form) {
        body.innerHTML = birthForm(birth, lang);
        return;
    }
    const [y, m, d] = birth.date.split('-').map(Number), city = cityNamed(birth.city);
    const chart = chartOf(birth, city);
    const one = b => placed(b, [signAt(chart.at[b])], lang);
    // on the first and last days of a sign the tables and the sky can disagree
    const s = SIGNS[signAt(chart.at.sun)], inside = (m === s.from[0] && d >= s.from[1]) || (m === s.to[0] && d <= s.to[1]);
    body.innerHTML = dress(`
        <div class="daily-date">${withYear(fmtFull(lang, m, d), y, lang)}${birth.time ? `, ${birth.time}` : ''} · ${city[lang]}</div>
        <div class="daily-read">
            ${placed('sun', chart.sunSigns.length > 1 ? chart.sunSigns : [s.id], lang)}
            ${placed('moon', chart.moonSigns, lang)}
            ${chart.rising === null ? `<div class="sky-row">${icon('sunrise')}<div><b>${t('risingUnknown')}</b><small>${t('risingNeeds')}</small></div></div>` : placed('rising', [signAt(chart.rising)], lang)}
        </div>
        ${inside || chart.sunSigns.length > 1 ? '' : `<p class="fine">${t('cuspNote')(nameOf(s, lang))}</p>`}
        ${chartWheel(chart)}
        <p class="fine">${t(chart.rising === null ? 'wheelNote' : 'wheelNoteHouses')}</p>
        <div class="daily-read">${['mercury', 'venus', 'mars'].map(one).join('')}</div>
        <p class="fine">${t('fine')}</p>`);
}

/* ---------------- two signs together ---------------- */

let pair = [null, null];
export function openMatch() { pair = [getMySign(), null]; renderMatch(); }
export function pickMatch(id) {
    pair[pair[0] === null ? 0 : 1] = id;
    renderMatch();
    $('ov-match').scrollTop = 0;
}
export function matchAgain() { pair[1] = null; renderMatch(); }
export function matchOther() { pair = [null, null]; renderMatch(); }

export function renderMatch() {
    const lang = getLang(), [a, b] = pair, body = $('match-body');
    $('match-title').textContent = t('matchTitle');
    $('btn-match-close').textContent = t('back');
    $('btn-match-again').textContent = t('matchAgain');
    $('btn-match-first').textContent = t('matchFirst');
    $('btn-match-again').hidden = b === null;
    $('btn-match-first').hidden = a === null;
    if (a === null || b === null) {
        body.innerHTML = dress(`<p>${a === null ? t('matchPickOne') : t('matchPickTwo')(nameOf(SIGNS[a], lang) + ' ' + SIGNS[a].sym)}</p>`) + signGrid(lang);
        return;
    }
    const steps = stepsApart(a, b), aspect = ASPECTS[steps], A = SIGNS[a], B = SIGNS[b];
    const elements = ELEMENTS[A.el].pair === B.el ? 'matchPair' : 'matchClash';
    body.innerHTML = dress(`
        <div class="pair">${[a, b].map(id => `<div>${guest(id)}<b>${nameOf(SIGNS[id], lang)}</b></div>`).join('')}</div>
        <div class="daily-head">${aspect.short[lang]}</div>
        <div class="daily-read">
            <p>${aspect.text[lang]}</p>
            <p><b>${aspect.name[lang]}</b>: ${aspect.why[lang]}.</p>
            ${A.el === B.el ? '' : `<p>${elSpan(A.el, lang)} + ${elSpan(B.el, lang)}: ${t(elements)}</p>`}
        </div>
        <p class="fine">${t('matchFine')}</p>`);
}
