// ═══════════════════════════════════════════════════════════════════════════
// UI — all rendering and DOM manipulation. Never imports gameplay.js (that
//      import runs the other way) — event wiring lives in main.js, which
//      reads data-* attributes off the elements this module builds.
// ═══════════════════════════════════════════════════════════════════════════

import {
    SIGNS, ELEMENT_COLOR, PLANETS, SEASONS, SEASON_HINTS, HAPPY, HOROSCOPE, FORTUNES, ELEMENTS,
    HOUSES, CHART_GUESTS, YEAR_THEME, dailyReadIndices, todayYMD,
    nameOf, fmtShort, fmtFull, rangeShort,
} from './constants.js';
import { t, getLang, setLang as i18nSetLang } from './i18n.js';
import { G, TOTAL_GUESTS, getMySign, setMySign, clearMySign, getBestStars } from './state.js';
import { chipLabel, ruleText, hintText } from './content.js';
import { glyph, glyphPath, guest, icon, iconInner, planetIcon, dress } from './art.js';

export const $ = id => document.getElementById(id);
const put = (id, html) => { $(id).innerHTML = dress(html); };

/* ---------------- wheel geometry ---------------- */

const CX = 200, CY = 200, R0 = 72, R1 = 196;

function polar(r, deg) {
    const rad = deg * Math.PI / 180;
    return [CX + r * Math.cos(rad), CY + r * Math.sin(rad)];
}
function wedgePath(a0, a1) {
    const [x0, y0] = polar(R0, a0), [x1, y1] = polar(R1, a0);
    const [x2, y2] = polar(R1, a1), [x3, y3] = polar(R0, a1);
    return `M ${x0} ${y0} L ${x1} ${y1} A ${R1} ${R1} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${R0} ${R0} 0 0 0 ${x0} ${y0} Z`;
}
function svgText(NS, x, y, cls, content, fill) {
    const el = document.createElementNS(NS, 'text');
    el.setAttribute('x', x); el.setAttribute('y', y);
    el.setAttribute('text-anchor', 'middle');
    if (fill) el.setAttribute('fill', fill);
    el.classList.add(cls);
    el.textContent = content;
    return el;
}

export function buildWheel() {
    const lang = getLang();
    const svg = $('wheel');
    const NS = 'http://www.w3.org/2000/svg';
    svg.innerHTML = '';
    SIGNS.forEach(sign => {
        // Aries centered at 12 o'clock (-90°), clockwise
        const mid = -90 + sign.id * 30;
        const path = document.createElementNS(NS, 'path');
        path.setAttribute('d', wedgePath(mid - 15, mid + 15));
        path.classList.add('wedge', 'w-' + sign.el);
        path.dataset.sign = sign.id;
        path.setAttribute('role', 'button');
        path.setAttribute('tabindex', '0');
        path.setAttribute('aria-label', `${nameOf(sign, lang)}, ${rangeShort(lang, sign)}`);
        svg.appendChild(path);

        // one anchor per wedge, symbol + name stacked vertically from it — radial
        // stacking overlaps on the 3/9-o'clock wedges and flips order in the
        // bottom hemisphere. Date ranges no longer render on the wedge at all
        // (round-3 playtest: "no need for text on each slice") — the hub shows
        // the full range big on first tap (read-then-confirm).
        const [ax, ay] = polar(140, mid);
        const mark = document.createElementNS(NS, 'path');
        mark.setAttribute('d', glyphPath(sign.id));
        mark.setAttribute('transform', `translate(${ax - 17} ${ay - 31}) scale(1.42)`);
        mark.classList.add('wedge-sym');
        svg.appendChild(mark);
        const name = svgText(NS, ax, ay + 19, 'wedge-name', nameOf(sign, lang));
        if (name.textContent.length > 9) name.classList.add('long');
        svg.appendChild(name);
    });
    // season markers pinned to the corners, outside the rim
    SEASONS.forEach(se => {
        const right = se.deg === -45 || se.deg === 45;
        const y = (se.deg === -45 || se.deg === 225) ? 34 : 378;
        const label = svgText(NS, right ? 396 : 4, y, 'season-label', t('seasons')[se.key]);
        label.setAttribute('text-anchor', right ? 'end' : 'start');
        svg.appendChild(label);
        const pic = document.createElementNS(NS, 'g');
        pic.setAttribute('transform', `translate(${right ? 370 : 4} ${y - 40})`);
        pic.innerHTML = iconInner(se.key);
        svg.appendChild(pic);
    });
    const hub = document.createElementNS(NS, 'g');
    hub.id = 'hub-pic';
    svg.appendChild(hub);
    // hub: three lines — big symbol/date, name, date range
    [['hub-a', -12], ['hub-b', 12], ['hub-c', 30]].forEach(([id, dy]) => {
        const el = svgText(NS, CX, CY + dy, id, '');
        el.id = id;
        svg.appendChild(el);
    });
}

// Up to three lines in the middle of the wheel, with a picture above two of them.
export function setHub(a, b, c, pic = '') {
    $('hub-a').textContent = a;
    $('hub-b').textContent = b || '';
    $('hub-c').textContent = c || '';
    $('hub-pic').innerHTML = pic;
}
export const hubCrystal = () => setHub('', '', '', `<g transform="translate(152 150) scale(4)">${iconInner('crystal')}</g>`);
// the hub doubles as the readable "sign card": big mark, name, dates
function setHubSign(sign) {
    setHub('', nameOf(sign, getLang()), rangeShort(getLang(), sign),
        `<path class="hub-sym" style="stroke:${ELEMENT_COLOR[sign.el]}" transform="translate(174 144) scale(2.2)" d="${glyphPath(sign.id)}"/>`);
}
export function wedgeEl(signId) {
    return document.querySelector(`.wedge[data-sign="${signId}"]`);
}
function clearWedgeMarks() {
    document.querySelectorAll('.wedge').forEach(w => w.classList.remove('correct', 'wrong', 'preview', 'self'));
}
// `resting`: the question isn't about the wheel, so it steps back.
export function setWheelActive(on, resting = false) {
    $('wheel').classList.toggle('still', !on);
    $('wheel').classList.toggle('dimmed', resting);
}

export function updateHud(popped) {
    const s = $('stars');
    s.innerHTML = icon('star') + (G ? G.stars : 0);
    if (popped) { s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop'); }
    const st = $('streak');
    st.innerHTML = G && G.streak >= 2 ? icon('flame') + G.streak : '';
}

/* ---------------- question card ---------------- */

// full re-render of the current question from state (also used on language switch)
export function renderCard() {
    if (!G) return;
    const lang = getLang();
    const c = G.client;

    $('c-emoji').innerHTML = guest(c.sign.id, !G.revealed);
    put('c-name', G.revealed ? `${nameOf(c.sign, lang)} ${c.sign.sym}` : t('unknown'));
    $('app-title').textContent = t('guestN')(G.idx + 1, G.mode === 'chart' ? CHART_GUESTS : TOTAL_GUESTS);

    const bday = $('bday');
    const previewSign = !G.answered && G.preview !== null ? SIGNS[G.preview] : null;
    if (G.phase === 'rising') {
        put('speech', t('qRising'));
        put('bday', t('bornChart')(c.hours));
        bday.classList.add('show');
        put('prompt', previewSign ? t('promptConfirm')(previewSign) : t('promptRising'));
        if (previewSign) setHubSign(previewSign);
        else if (G.answered) setHubSign(SIGNS[c.rising]);
        else setHub('', c.hours === 0 ? '' : `+ ${c.hours} ${lang === 'ru' ? 'ч' : 'h'}`, t('hubRising'), `<g transform="translate(174 142) scale(2.2)">${iconInner('sunrise')}</g>`);
    } else if (G.phase === 'house') {
        put('speech', HOUSES[G.houseN - 1].q[lang]);
        put('bday', t('risingAnchor')(SIGNS[c.rising]));
        bday.classList.add('show');
        put('prompt', previewSign ? t('promptConfirm')(previewSign) : t('promptHouse')(G.houseN));
        // idle hub anchors the rising sign — "count from here"
        if (previewSign) setHubSign(previewSign);
        else if (G.answered) setHubSign(SIGNS[G.answer]);
        else setHubSign(SIGNS[c.rising]);
    } else if (G.phase === 'sign') {
        put('speech', c.sign.intro[lang]);
        put('bday', t('born')(fmtFull(lang, c.bm, c.bd)));
        bday.classList.add('show');
        if (previewSign) {
            setHubSign(previewSign);
            put('prompt', t('promptConfirm')(previewSign));
        } else if (G.answered) {
            put('prompt', t('promptSign'));
            setHubSign(c.sign);
        } else {
            put('prompt', t('promptSign'));
            setHub(fmtShort(lang, c.bm, c.bd), t('hubFind'));
        }
    } else {
        bday.classList.remove('show');
        if (G.phase === 'opposite' && previewSign) setHubSign(previewSign);
        else setHubSign(c.sign);
        if (G.phase === 'element') {
            put('speech', t('qElement'));
            put('prompt', t('promptElement'));
        } else if (G.phase === 'modality') {
            put('speech', t('qModality'));
            put('prompt', t('promptModality'));
        } else if (G.phase === 'planet') {
            put('speech', t('qPlanet'));
            put('prompt', t('promptPlanet'));
        } else if (G.phase === 'opposite') {
            put('speech', t('qOpposite'));
            if (previewSign) put('prompt', t('promptConfirm')(previewSign));
            else put('prompt', t('promptOpposite'));
        } else if (G.phase === 'compat') {
            put('speech', t('qCompat')(nameOf(G.partner, lang), G.partner.sym));
            put('prompt', t('promptCompat'));
        }
    }

    // chips
    const box = $('chips');
    box.innerHTML = '';
    box.className = 'chips' + (G.phase === 'modality' ? ' single' : '');
    if (G.chipKeys) {
        // once it's answered, only the right one and your misses stay, so the reason fits
        G.chipKeys.filter(key => !G.answered || key === G.answer || G.wrongKeys.includes(key)).forEach(key => {
            const b = document.createElement('button');
            b.className = 'chip';
            b.innerHTML = `${G.phase === 'planet' ? planetIcon(key) : icon(key)}<span>${dress(chipLabel(G.phase, key))}</span>`;
            b.dataset.key = key;
            if (G.wrongKeys.includes(key)) { b.classList.add('wrong'); b.disabled = true; }
            if (G.answered) {
                b.disabled = true;
                if (key === G.answer) b.classList.add('correct');
            }
            box.appendChild(b);
        });
    }

    // wheel activity + marks
    if (['sign', 'opposite', 'rising', 'house'].includes(G.phase)) {
        setWheelActive(!G.answered);
        clearWedgeMarks();
        // where to start counting from
        const from = { opposite: c.sign.id, rising: c.sign.id, house: c.rising }[G.phase];
        if (from !== undefined) wedgeEl(from).classList.add('self');
        if (G.answered) {
            wedgeEl(G.answer).classList.add('correct');
            if (G.lastWrongWedge !== null) wedgeEl(G.lastWrongWedge).classList.add('wrong');
        } else if (G.preview !== null) {
            wedgeEl(G.preview).classList.add('preview');
        }
    } else {
        setWheelActive(false, true);
        clearWedgeMarks();
    }

    // feedback; it takes the place of the question it answers
    $('prompt').hidden = G.answered || G.chipHint || (G.wheelHint && !previewSign);
    if (G.answered) bday.classList.remove('show');
    const f = $('feedback');
    if (G.answered) {
        const rule = ruleText(G.phase, c, G.partner, G.houseN);
        if (G.lastCorrect) {
            const quip = G.phase === 'sign' ? t('revealYes')(c.sign) : HAPPY[lang][G.happyIdx];
            const bonus = G.lastBonus ? ` · 🔥 +${G.lastBonus}⭐ ${t('streakBonus')}` : '';
            f.className = 'feedback good';
            f.innerHTML = dress(`<b>${quip} +${G.lastEarned}⭐${bonus}</b><br>${rule}`);
        } else {
            const head = G.phase === 'sign' ? t('revealNo')(c.sign) : t('wrongHead');
            f.className = 'feedback bad';
            f.innerHTML = dress(`<b>${head}</b><br>${rule}`);
        }
    } else if (G.chipHint) {
        f.className = 'feedback hint';
        f.innerHTML = t('chipHint');
    } else if (G.wheelHint) {
        f.className = 'feedback hint';
        f.innerHTML = dress(hintText(G.phase, c, SEASON_HINTS[lang][c.sign.id], G.houseN));
    } else {
        f.className = 'feedback';
        f.innerHTML = '';
    }

    $('btn-continue').textContent = previewSign ? t('confirmBtn')(nameOf(previewSign, lang)) : t('continueBtn');
    $('btn-continue').classList.toggle('show', !!G.answered || !!previewSign);
}

/* ---------------- session end ---------------- */

export function renderEnd() {
    if (!G || !G.done) return;
    const lang = getLang();
    const max = G.questions * 2; // 2⭐ per question, both session types
    const pct = G.stars / max;
    $('end-title').textContent = t(G.mode === 'chart' ? 'endTitleChart' : 'endTitle');
    put('end-stars', `⭐${G.stars}`);
    $('end-detail').textContent = t('endDetail')(G.firstTries, G.questions, G.bestStreak);
    $('end-line').textContent =
        t('endLines')[pct >= 0.9 ? 0 : pct >= 0.7 ? 1 : pct >= 0.4 ? 2 : 3];
    // quotes today's read (deterministic, agrees with the ✨ daily panel)
    $('end-fortune').textContent =
        `${t('fortunePrefix')} “${HOROSCOPE[lang].themes[G.daily.themeIdx]} ${FORTUNES[lang][G.daily.fortuneIdx]}”`;
    $('btn-again').textContent = t('againBtn');
    $('btn-end-home').textContent = t('leave');
    $('ov-end').classList.add('show');
}

/* ---------------- daily horoscope ---------------- */

export function renderDaily() {
    const lang = getLang();
    $('daily-title').textContent = t('dailyTitle');
    $('btn-daily-close').textContent = t('dailyClose');
    const body = $('daily-body');
    const changeBtn = $('btn-daily-change');
    changeBtn.textContent = t('dailyChange');

    const mySign = getMySign();
    if (mySign === null) {
        changeBtn.style.display = 'none';
        body.innerHTML = `<p>${t('dailyPick')}</p><div class="sign-grid">` + SIGNS.map(s =>
            `<button class="chip" data-sign="${s.id}">${guest(s.id)}<span>${nameOf(s, lang)}<small>${rangeShort(lang, s)}</small></span></button>`
        ).join('') + '</div>';
        body.querySelectorAll('.chip').forEach(b => b.addEventListener('click', () => {
            setMySign(+b.dataset.sign);
            renderDaily();
        }));
        return;
    }

    changeBtn.style.display = '';
    const s = SIGNS[mySign];
    const now = new Date();
    const d = dailyReadIndices(todayYMD(), mySign);
    const H = HOROSCOPE[lang];
    const theme = H.themes[d.themeIdx];
    const advice = H.advice[d.adviceIdx];
    const sod = SIGNS[d.sodId];
    const pair = ELEMENTS[s.el].pair;
    const elLine = lang === 'en'
        ? `Your element is <span class="${ELEMENTS[s.el].cls}">${ELEMENTS[s.el].label.en}</span> — today pairs well with <span class="${ELEMENTS[pair].cls}">${ELEMENTS[pair].label.en}</span> company (${ELEMENTS[pair].signs}).`
        : `Ваша стихия — <span class="${ELEMENTS[s.el].cls}">${ELEMENTS[s.el].label.ru}</span>. Сегодня легко в компании <span class="${ELEMENTS[pair].cls}">${ELEMENTS[pair].gen}</span> (${ELEMENTS[pair].signs}).`;
    body.innerHTML = dress(`
        ${guest(s.id)}
        <div class="daily-head">${nameOf(s, lang)}</div>
        <div class="daily-date">${fmtFull(lang, now.getMonth() + 1, now.getDate())}</div>
        <div class="daily-year">${YEAR_THEME.title[lang]}<br><small>${YEAR_THEME.line[lang]}</small></div>
        <div class="daily-read">
            <p>${theme}</p>
            <p>${elLine}</p>
            <p><b>${t('dailyDo')}:</b> ${advice}</p>
            <p><b>${t('dailySignOfDay')}:</b> <span style="color:${ELEMENT_COLOR[sod.el]}">${sod.sym}</span> ${nameOf(sod, lang)}</p>
        </div>`);
}
export function changeDailySign() {
    clearMySign();
    renderDaily();
}

/* ---------------- static UI + learn overlay ---------------- */

export function buildLearnTable() {
    const lang = getLang();
    $('learn-table').innerHTML = SIGNS.map(s => `
        <tr>
            <td class="sym" style="color:${ELEMENT_COLOR[s.el]}">${glyph(s.id)}</td>
            <td><b>${nameOf(s, lang)}</b></td>
            <td class="dt">${rangeShort(lang, s)}</td>
            <td class="${ELEMENTS[s.el].cls}">${ELEMENTS[s.el].label[lang]}</td>
            <td class="dt">${PLANETS[s.planet][lang]}</td>
        </tr>`).join('');
}

export function renderStatic() {
    const lang = getLang();
    if (!G) $('app-title').textContent = t('title');
    $('start-title').textContent = t('title');
    put('start-p1', t('startP1'));
    put('start-p2', t('startP2'));
    const playing = !!G && !G.done;
    $('btn-resume').textContent = t('keepGoing');
    $('btn-resume').hidden = !playing;
    $('btn-start').textContent = t('startBtn');
    $('btn-start').classList.toggle('main', !playing);
    const row = (id, pic, label, sub) => { $(id).innerHTML = `${icon(pic)}<span>${label}<small>${sub}</small></span>`; };
    row('btn-start-chart', 'sunrise', t('chartBtn'), t('chartSub'));
    row('btn-start-daily', 'sparkle', t('dailyBtn'), t('dailySub'));
    row('btn-start-learn', 'book', t('learnBtn'), t('learnSub'));
    document.querySelectorAll('.lang button').forEach(b => {
        b.classList.toggle('on', b.dataset.lang === lang);
        b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    });
    $('btn-learn').innerHTML = icon('book');
    $('btn-learn').setAttribute('aria-label', t('learnBtn'));
    $('btn-leave').setAttribute('aria-label', t('leave'));
    $('learn-title').textContent = t('learnTitle');
    put('rule-year', t('ruleYear'));
    put('rule-elements', t('ruleElements'));
    put('rule-mods', t('ruleMods'));
    put('rule-opps', t('ruleOpps'));
    $('btn-learn-close').textContent = t('learnClose');
    $('btn-continue').textContent = t('continueBtn');
    $('btn-end-home').textContent = t('leave');
    updateHud();
    const bests = [];
    if (getBestStars('salon') > 0) bests.push(t('bestStars')(getBestStars('salon')));
    if (getBestStars('chart') > 0) bests.push(t('bestStarsChart')(getBestStars('chart')));
    put('best-line', bests.join(' · '));
}

export function applyLanguage(l) {
    i18nSetLang(l);
    document.documentElement.lang = l;
    renderStatic();
    buildWheel();
    buildLearnTable();
    if ($('ov-daily').classList.contains('show')) renderDaily();
    if (G && G.done) renderEnd();
    else if (G) renderCard();
    else hubCrystal();
}
