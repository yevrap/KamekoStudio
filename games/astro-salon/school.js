// ═══════════════════════════════════════════════════════════════════════════
// SCHOOL — the list of lessons, and a lesson from its first card to its last
// question. A missed question comes back at the end until it's right, so every
// lesson can be finished. The words are in lessons.js.
// ═══════════════════════════════════════════════════════════════════════════

import { SIGNS, nameOf, shuffle } from './constants.js';
import { t, getLang } from './i18n.js';
import { getLessons, lessonDone } from './state.js';
import { guest, icon, dress } from './art.js';
import { moonPic, lessonWheel } from './sky-art.js';
import { LESSONS, nextLesson } from './lessons.js';
import * as sfx from './sfx.js';

const $ = id => document.getElementById(id);
let L = null; // the lesson being read

export const lessonLine = () => {
    const next = nextLesson(getLessons());
    return next ? t('lessonLine')(LESSONS.indexOf(next) + 1, LESSONS.length, next.name[getLang()]) : t('lessonsAll');
};

export function renderLessons() {
    const done = getLessons(), next = nextLesson(done), lang = getLang();
    $('lessons-title').textContent = t('lessonsTitle');
    $('lessons-list').innerHTML = LESSONS.map((l, i) => `
        <button data-lesson="${l.id}" class="${l === next ? 'next' : ''}">${icon(l.icon)}
            <span>${i + 1}. ${l.name[lang]}</span>${done.includes(l.id) ? `<i class="tick" role="img" aria-label="${t('lessonTick')}"></i>` : ''}</button>`).join('');
    $('btn-lessons-close').textContent = t('back');
}

export function startLesson(id) {
    const lesson = LESSONS.find(l => l.id === id);
    const quiz = lesson.quiz().map(q => ({ ...q, order: shuffle(q.options.map((_, i) => i)) }));
    L = { lesson, quiz, left: [...quiz], step: 0, right: 0, first: 0, picked: null, done: false };
    renderLesson();
}

const optionFace = (o, lang) => {
    if (typeof o === 'number') return `${guest(o)}<span>${nameOf(SIGNS[o], lang)}</span>`;
    const pic = o.icon ? icon(o.icon) : o.moon !== undefined ? moonPic(o.moon) : '';
    return `${pic}<span>${dress(o[lang])}</span>`;
};
const picture = c => c.signs ? c.signs.map(id => guest(id)).join('')
    : c.icons ? c.icons.map(icon).join('')
    : c.moons ? c.moons.map(moonPic).join('')
    : lessonWheel(c.wheel, getLang());

export function renderLesson() {
    if (!L) return;
    const lang = getLang(), { cards, name } = L.lesson, body = $('lesson-body'), go = $('btn-lesson-next');
    const reading = L.step < cards.length;
    const all = cards.length + L.quiz.length;
    $('lesson-title').textContent = name[lang];
    $('lesson-bar').style.width = `${100 * (L.done ? all : L.step + (reading ? 0 : L.right)) / all}%`;
    $('btn-lesson-close').textContent = t(L.done ? 'lessonsTitle' : 'lessonLeave');
    go.hidden = false;
    if (L.done) {
        body.innerHTML = `<div class="lesson-pic">${icon('star')}</div><h2>${t('lessonDone')}</h2><p>${t('lessonScore')(L.first, L.quiz.length)}</p>`;
        const next = nextLesson(getLessons());
        go.textContent = L.lesson.then ? t('then')[L.lesson.then] : next ? t('lessonNext')(next.name[lang]) : t('startBtn');
        go.dataset.go = L.lesson.then || (next ? next.id : 'salon');
        return;
    }
    if (reading) {
        const c = cards[L.step];
        body.innerHTML = `<div class="lesson-pic${c.wheel ? ' wide' : ''}">${picture(c)}</div><h2>${dress(c.h[lang])}</h2><p>${dress(c.t[lang])}</p>`;
        go.textContent = t(L.step === cards.length - 1 ? 'lessonQuiz' : 'continueBtn');
        go.dataset.go = 'next';
        return;
    }
    const q = L.left[0], answered = L.picked !== null, ok = L.picked === 0;
    body.innerHTML = `<h2>${dress(q.q[lang])}</h2><div class="chips${q.options.every(o => typeof o === 'number') ? '' : ' single'}">`
        + q.order.map(i => `<button class="chip${answered && i === 0 ? ' correct' : answered && i === L.picked ? ' wrong' : ''}" data-pick="${i}"${answered ? ' disabled' : ''}>${optionFace(q.options[i], lang)}</button>`).join('')
        + `</div>${answered ? `<div class="feedback ${ok ? 'good' : 'bad'}" role="status"><b>${t(ok ? 'lessonRight' : 'lessonWrong')}</b> ${dress(q.why[lang])}</div>` : ''}`;
    go.hidden = !answered;
    go.textContent = t('continueBtn');
    go.dataset.go = 'next';
}

export function pickOption(i) {
    if (!L || L.done || L.picked !== null) return;
    L.picked = i;
    const q = L.left[0];
    if (i === 0) {
        if (!q.missed) L.first++;
        sfx.right(!q.missed);
    } else { q.missed = true; sfx.again(); }
    renderLesson();
}

/** The next card or question. */
export function lessonForward() {
    if (L.step < L.lesson.cards.length) {
        L.step++;
        sfx.look();
    } else {
        const q = L.left.shift();
        if (L.picked === 0) L.right++; else L.left.push(q);
        L.picked = null;
        if (!L.left.length) {
            L.done = true;
            lessonDone(L.lesson.id);
            globalThis.KamekoSeason?.report('astroSalon', { stars: L.first });
            sfx.close();
        }
    }
    renderLesson();
}
