// ═══════════════════════════════════════════════════════════════════════════
// LESSONS — ten short ones, from nothing to reading a chart. DOM-free.
//
// A lesson is a few cards, then five questions about them and nothing else.
// Text is { en, ru }. A card shows one kind of picture: signs, icons, moons or
// the wheel. A question's options are texts, or sign ids; the right one is first,
// and school.js shuffles them.
// ═══════════════════════════════════════════════════════════════════════════

import { SIGNS, ELEMENTS, MODS, PLANETS, HOUSES, oppOf, birthdayFor, fmtFull, rangeShort, shuffle, pick } from './constants.js';
import { TRAITS, ROLES } from './readings.js';

const two = (en, ru) => ({ en, ru });
const both = f => ({ en: f('en'), ru: f('ru') });
const card = (pic, h, t) => ({ ...pic, h, t });
const ask = (q, options, why) => ({ q, options, why });
const others = (id, from = SIGNS) => shuffle(from.filter(s => s.id !== id)).slice(0, 3).map(s => s.id);
const cap = s => s[0].toUpperCase() + s.slice(1);

/* ---------------- questions made from the tables ---------------- */

const birthdayQuestion = sign => {
    const [m, d] = birthdayFor(sign);
    return ask(both(l => l === 'en' ? `Born ${fmtFull(l, m, d)}. Which sign?` : `День рождения ${fmtFull(l, m, d)}. Какой это знак?`),
        [sign.id, (sign.id + 1) % 12, (sign.id + 11) % 12, (sign.id + 6) % 12],
        both(l => `${sign.name[l]} ${sign.sym}: ${rangeShort(l, sign)}.`));
};
const traitQuestion = (sign, among) => ask(both(l => l === 'en' ? `Who is this? “${cap(TRAITS.en[sign.id])}.”` : `Кто это? «${cap(TRAITS.ru[sign.id])}.»`),
    [sign.id, ...others(sign.id, among)], both(l => `${sign.name[l]} ${sign.sym}: ${TRAITS[l][sign.id]}.`));
const elementQuestion = sign => ask(both(l => l === 'en' ? `Which element is ${sign.name.en} ${sign.sym}?` : `Какая стихия у знака ${sign.name.ru} ${sign.sym}?`),
    [sign.el, ...Object.keys(ELEMENTS).filter(e => e !== sign.el)].map(e => ({ icon: e, ...ELEMENTS[e].label })),
    both(l => `${ELEMENTS[sign.el].label[l]}: ${ELEMENTS[sign.el].signs}`));
const whichIsElement = el => ask(both(l => l === 'en' ? `Which of these is ${el === 'fire' || el === 'water' ? 'a' : 'an'} ${ELEMENTS[el].label.en} sign?` : `Какой из этих знаков относится к стихии ${ELEMENTS[el].gen}?`),
    [pick(SIGNS.filter(s => s.el === el)).id, ...shuffle(Object.keys(ELEMENTS).filter(e => e !== el)).map(e => pick(SIGNS.filter(s => s.el === e)).id)],
    both(l => `${ELEMENTS[el].label[l]}: ${ELEMENTS[el].signs}`));
const modeQuestion = sign => ask(both(l => l === 'en' ? `What does ${sign.name.en} ${sign.sym} do with its season?` : `Что ${sign.name.ru} ${sign.sym} делает со своим сезоном?`),
    [sign.mod, ...Object.keys(MODS).filter(m => m !== sign.mod)].map(m => ({ icon: m, ...both(l => cap(DOES[m][l])) })),
    both(l => l === 'en' ? `${MODS[sign.mod].pl.en} signs: ${MODS[sign.mod].signs}` : `${MODS[sign.mod].pl.ru} знаки: ${MODS[sign.mod].signs}`));
const DOES = { cardinal: two('starts it', 'начинает'), fixed: two('holds it', 'держит'), mutable: two('lets it go', 'отпускает') };
const plain = (p, l) => l === 'en' ? cap(PLANETS[p].en.replace(/^the /, '')) : PLANETS[p].ru;
const planetQuestion = (p, among) => ask(both(l => l === 'en' ? `Which one stands for this? “${cap(ROLES[p].en)}.”` : `Что за это отвечает? «${cap(ROLES[p].ru)}.»`),
    [p, ...shuffle(among.filter(x => x !== p)).slice(0, 3)].map(x => ({ icon: x === 'moon' ? 'moonface' : x, ...both(l => plain(x, l)) })),
    both(l => `${plain(p, l)}: ${ROLES[p][l]}.`));
const houseQuestion = n => ask(both(l => l === 'en' ? `Which house is about ${HOUSES[n - 1].label.en}?` : `Какой дом отвечает за это: ${HOUSES[n - 1].label.ru}?`),
    [n, ...shuffle([1, 2, 4, 5, 7, 10].filter(x => x !== n)).slice(0, 3)].map(x => both(l => houseName(x, l))),
    both(l => `${houseName(n, l)}: ${HOUSES[n - 1].label[l]}.`));
const houseName = (n, l) => l === 'en' ? `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'} house` : `${n}-й дом`;

const range = (a, b) => SIGNS.slice(a, b);
const some = (list, n) => shuffle(list).slice(0, n);
const lines = ids => both(l => ids.map(i => `<b>${SIGNS[i].name[l]}</b> · ${TRAITS[l][i]}`).join('<br>'));

/* ---------------- the lessons ---------------- */

const INNER = ['sun', 'moon', 'mercury', 'venus', 'mars'], OUTER = ['jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];

export const LESSONS = [
    { id: 'year', icon: 'summer', name: two('The wheel of the year', 'Колесо года'),
      cards: [
        card({ wheel: 'signs' }, two('One year, twelve signs', 'Один год, двенадцать знаков'),
            two('Seen from here, the Sun goes around the whole sky once a year. The zodiac cuts that circle into twelve equal parts, called signs.',
                'Если смотреть с Земли, Солнце за год обходит всё небо. Зодиак делит этот круг на двенадцать равных частей, это и есть знаки.')),
        card({ icons: ['sun', 'cake'] }, two('Your sign', 'Ваш знак'),
            two('“I’m a Leo” means that the Sun was in the part called Leo on the day you were born. That’s why it’s also called your <b>Sun sign</b>.',
                '«Я Лев» значит, что в день вашего рождения Солнце было в части неба под названием Лев. Поэтому говорят «<b>солнечный знак</b>».')),
        card({ icons: ['spring', 'summer', 'autumn', 'winter'] }, two('It starts in spring', 'Начало весной'),
            two('The circle begins with ♈ Aries around <b>March 21</b>, when day and night are the same length. A new sign starts around the <b>20th</b> of every month.',
                'Круг начинается с ♈ Овна около <b>21 марта</b>, когда день равен ночи. Новый знак начинается примерно <b>20-го числа</b> каждого месяца.')),
      ],
      quiz: () => [
        ask(two('What does “I’m a Leo” mean?', 'Что значит «я Лев»?'),
            [two('The Sun was in Leo when I was born', 'В мой день рождения Солнце было во Льве'), two('I was born in a hot country', 'Я из жаркой страны'), two('The Moon was full that night', 'В ту ночь было полнолуние')],
            two('Your sign is where the Sun was on your birthday.', 'Знак показывает, где было Солнце в ваш день рождения.')),
        ask(two('Which sign opens the zodiac year?', 'Какой знак открывает зодиакальный год?'), [0, 9, 4, 6],
            two('♈ Aries, around March 21, the first day of spring.', '♈ Овен, около 21 марта, в первый день астрономической весны.')),
        ask(two('When does one sign usually give way to the next?', 'Когда один знак обычно сменяется другим?'),
            [two('Around the 20th of the month', 'Около 20-го числа'), two('On the 1st of the month', '1-го числа'), two('At every full moon', 'В каждое полнолуние')],
            two('Around the 20th, give or take three days.', 'Около 20-го числа, плюс-минус три дня.')),
        ...some(SIGNS, 2).map(birthdayQuestion),
      ] },
    { id: 'warm', icon: 'spring', name: two('Spring and summer signs', 'Знаки весны и лета'),
      cards: [
        card({ signs: [0, 1] }, two('Aries and Taurus', 'Овен и Телец'), lines([0, 1])),
        card({ signs: [2, 3] }, two('Gemini and Cancer', 'Близнецы и Рак'), lines([2, 3])),
        card({ signs: [4, 5] }, two('Leo and Virgo', 'Лев и Дева'), lines([4, 5])),
      ],
      quiz: () => some(range(0, 6), 5).map(s => traitQuestion(s, range(0, 6))) },
    { id: 'cold', icon: 'winter', name: two('Autumn and winter signs', 'Знаки осени и зимы'),
      cards: [
        card({ signs: [6, 7] }, two('Libra and Scorpio', 'Весы и Скорпион'), lines([6, 7])),
        card({ signs: [8, 9] }, two('Sagittarius and Capricorn', 'Стрелец и Козерог'), lines([8, 9])),
        card({ signs: [10, 11] }, two('Aquarius and Pisces', 'Водолей и Рыбы'), lines([10, 11])),
      ],
      quiz: () => some(range(6, 12), 5).map(s => traitQuestion(s, range(6, 12))) },
    { id: 'elements', icon: 'fire', name: two('The four elements', 'Четыре стихии'),
      cards: [
        card({ icons: ['fire', 'earth'] }, two('Fire and Earth', 'Огонь и Земля'),
            two('<b>Fire</b> ♈♌♐ runs on excitement.<br><b>Earth</b> ♉♍♑ trusts what it can touch.', '<b>Огонь</b> ♈♌♐ живёт азартом.<br><b>Земля</b> ♉♍♑ верит тому, что можно потрогать.')),
        card({ icons: ['air', 'water'] }, two('Air and Water', 'Воздух и Вода'),
            two('<b>Air</b> ♊♎♒ runs on ideas and talk.<br><b>Water</b> ♋♏♓ runs on feelings.', '<b>Воздух</b> ♊♎♒ живёт идеями и разговорами.<br><b>Вода</b> ♋♏♓ живёт чувствами.')),
        card({ icons: ['fire', 'air', 'earth', 'water'] }, two('Who gets along', 'Кто с кем ладит'),
            two('Air feeds fire, and water feeds earth. So <b>Fire and Air</b> get along easily, and so do <b>Earth and Water</b>.', 'Воздух раздувает огонь, вода питает землю. Поэтому легко ладят <b>Огонь и Воздух</b>, а ещё <b>Земля и Вода</b>.')),
      ],
      quiz: () => [
        ask(two('Which element runs on feelings?', 'Какая стихия живёт чувствами?'), ['water', 'air', 'earth', 'fire'].map(e => ({ icon: e, ...ELEMENTS[e].label })),
            two('Water ♋♏♓ feels first.', 'Вода ♋♏♓ сначала чувствует.')),
        ask(two('Who gets along easily with Fire?', 'С кем легко ладит Огонь?'), ['air', 'water', 'earth'].map(e => ({ icon: e, ...ELEMENTS[e].label })),
            two('Air feeds fire.', 'Воздух раздувает огонь.')),
        elementQuestion(pick(SIGNS)),
        ...some(Object.keys(ELEMENTS), 2).map(whichIsElement),
      ] },
    { id: 'modes', icon: 'cardinal', name: two('Starters, keepers, changers', 'Кто начинает, держит, отпускает'),
      cards: [
        card({ icons: ['cardinal', 'fixed', 'mutable'] }, two('Three parts of a season', 'Три части сезона'),
            two('Every season has three signs. The first one starts it, the second one holds it, and the third one lets it go.', 'В каждом сезоне три знака. Первый его начинает, второй держит, третий отпускает.')),
        card({ icons: ['cardinal', 'fixed'] }, two('Cardinal and Fixed', 'Кардинальные и фиксированные'),
            two('<b>Cardinal</b> signs start things: ♈♋♎♑<br><b>Fixed</b> signs keep them going: ♉♌♏♒', '<b>Кардинальные</b> начинают: ♈♋♎♑<br><b>Фиксированные</b> держат: ♉♌♏♒')),
        card({ icons: ['mutable'] }, two('Mutable', 'Мутабельные'),
            two('<b>Mutable</b> signs adapt and move on: ♊♍♐♓<br>Four elements, three ways of moving: every sign is its own mix.', '<b>Мутабельные</b> меняются и идут дальше: ♊♍♐♓<br>Четыре стихии и три характера: у каждого знака своё сочетание.')),
      ],
      quiz: () => [
        ask(two('What are the signs that start a season called?', 'Как называются знаки, которые начинают сезон?'),
            ['cardinal', 'fixed', 'mutable'].map(m => ({ icon: m, ...MODS[m].pl })), two('Cardinal: ♈♋♎♑', 'Кардинальные: ♈♋♎♑')),
        ask(two('Who is most likely to change the plan and be happy about it?', 'Кто скорее всего поменяет план и обрадуется?'),
            ['mutable', 'fixed', 'cardinal'].map(m => ({ icon: m, ...both(l => l === 'en' ? `A ${MODS[m].pl.en} sign` : `${MODS[m].label.ru} знак`) })), two('Mutable signs adapt: ♊♍♐♓', 'Мутабельные меняются: ♊♍♐♓')),
        ...['cardinal', 'fixed', 'mutable'].map(m => modeQuestion(pick(SIGNS.filter(s => s.mod === m)))),
      ] },
    { id: 'planets', icon: 'saturn', name: two('What the planets stand for', 'За что отвечают планеты'),
      cards: [
        card({ icons: INNER.map(p => p === 'moon' ? 'moonface' : p) }, two('Planet: what. Sign: how.', 'Планета: что. Знак: как.'),
            two('Each planet is one part of you, and its sign says how that part behaves. Astrology counts the Sun and the Moon as planets too.', 'Каждая планета отвечает за что-то своё в вас, а знак говорит, как это проявляется. Солнце и Луну астрологи тоже зовут планетами.')),
        card({ icons: ['mercury', 'venus', 'mars'] }, two('The quick ones', 'Быстрые'),
            both(l => ['mercury', 'venus', 'mars'].map(p => `<b>${plain(p, l)}</b> · ${ROLES[p][l]}`).join('<br>'))),
        card({ icons: ['jupiter', 'saturn'] }, two('The slow ones', 'Медленные'),
            both(l => ['jupiter', 'saturn'].map(p => `<b>${plain(p, l)}</b> · ${ROLES[p][l]}`).join('<br>') + (l === 'en'
                ? '<br>Uranus, Neptune and Pluto take years over one sign, so everyone your age shares them.' : '<br>Уран, Нептун и Плутон проводят в знаке годы, поэтому у ровесников они общие.'))),
      ],
      quiz: () => [
        ...['mercury', 'venus', 'mars'].map(p => planetQuestion(p, [...INNER, 'jupiter', 'saturn'])),
        planetQuestion(pick(['jupiter', 'saturn']), [...INNER, 'jupiter', 'saturn']),
        ask(two('Venus in Gemini. What does the “Gemini” part tell you?', 'Венера в Близнецах. О чём говорит слово «Близнецы»?'),
            [two('How this person loves', 'О том, как человек любит'), two('Who this person will marry', 'О том, с кем будет свадьба'), two('When this person was born', 'О том, когда человек родился')],
            two('The planet is what, the sign is how.', 'Планета говорит что, знак говорит как.')),
      ] },
    { id: 'three', icon: 'sunrise', then: 'chart', name: two('Sun, Moon and rising', 'Солнце, Луна и асцендент'),
      cards: [
        card({ icons: ['sun'] }, two('Sun: who you are', 'Солнце: кто вы'),
            two('It’s the sign everyone knows. The Sun stays about a month in each, so the birthday is enough.', 'Это тот самый знак, который все знают. Солнце проводит в каждом около месяца, поэтому хватает дня рождения.')),
        card({ icons: ['moonface'] }, two('Moon: how you feel', 'Луна: как вы чувствуете'),
            two('Your private side. The Moon changes sign every two or three days, so two people with the same Sun can feel very differently.', 'Ваша личная сторона. Луна меняет знак каждые два-три дня, поэтому люди с одним солнечным знаком чувствуют по-разному.')),
        card({ icons: ['sunrise'] }, two('Rising: how you come across', 'Асцендент: каким вас видят'),
            two('The sign that was coming up in the east at the minute you were born. It changes about every two hours, so you need the time of birth.', 'Знак, который поднимался на востоке в минуту вашего рождения. Он меняется примерно раз в два часа, поэтому нужно время рождения.')),
      ],
      quiz: () => [
        planetQuestionOf('moonface', two('Which one is about your private feelings?', 'Что отвечает за личные чувства?'), two('The Moon is how you feel.', 'Луна говорит о том, как вы чувствуете.')),
        planetQuestionOf('sunrise', two('Which one is the first impression you make?', 'Что отвечает за первое впечатление?'), two('The rising sign is how you come across.', 'Асцендент говорит о том, каким вас видят.')),
        planetQuestionOf('sun', two('A horoscope in a magazine uses only one of them. Which?', 'Гороскоп в журнале смотрит только на одно. На что?'), two('Magazines go by the Sun sign, because everyone knows their birthday.', 'Журналы берут солнечный знак: день рождения знает каждый.')),
        ask(two('What do you need to know to find a rising sign?', 'Что нужно знать, чтобы найти асцендент?'),
            [two('The time and place of birth', 'Время и место рождения'), two('Only the birthday', 'Только день рождения'), two('The parents’ signs', 'Знаки родителей')],
            two('It changes about every two hours, and depends on where you stand.', 'Он меняется примерно раз в два часа и зависит от места.')),
        ask(two('How long does the Moon stay in one sign?', 'Сколько Луна проводит в одном знаке?'),
            [two('Two or three days', 'Два-три дня'), two('A month', 'Месяц'), two('A year', 'Год')], two('It goes around all twelve in about four weeks.', 'Все двенадцать она обходит примерно за четыре недели.')),
      ] },
    { id: 'houses', icon: 'book', name: two('The twelve houses', 'Двенадцать домов'),
      cards: [
        card({ wheel: 'houses' }, two('Twelve rooms of a life', 'Двенадцать комнат жизни'),
            two('Houses are areas of life. The rising sign is always the <b>1st house</b>, and you count around the wheel from there.', 'Дома отвечают за области жизни. Восходящий знак всегда <b>1-й дом</b>, от него и считают по кругу.')),
        card({ icons: ['yes'] }, two('Three to start with', 'Для начала три'), both(l => [1, 2, 4].map(n => `<b>${houseName(n, l)}</b> · ${HOUSES[n - 1].label[l]}`).join('<br>'))),
        card({ icons: ['star'] }, two('And three more', 'И ещё три'), both(l => [5, 7, 10].map(n => `<b>${houseName(n, l)}</b> · ${HOUSES[n - 1].label[l]}`).join('<br>'))),
      ],
      quiz: () => {
        const r = pick(SIGNS), n = pick([2, 4, 7]), id = (r.id + n - 1) % 12;
        return [
            ask(two('Which sign is the 1st house?', 'Какой знак становится 1-м домом?'),
                [two('The rising sign', 'Восходящий'), two('Always Aries', 'Всегда Овен'), two('The Sun sign', 'Солнечный')], two('Count from the rising sign.', 'Считайте от асцендента.')),
            ...some([1, 2, 4, 5, 7, 10], 3).map(houseQuestion),
            ask(both(l => l === 'en' ? `${r.name.en} ${r.sym} is rising. Which sign is the ${houseName(n, l)}?` : `Асцендент: ${r.name.ru} ${r.sym}. Какой знак занимает ${houseName(n, l)}?`),
                [id, (id + 1) % 12, (id + 11) % 12, (id + 5) % 12],
                both(l => l === 'en' ? `Count ${n}, with ${r.name.en} ${r.sym} as one: ${SIGNS[id].name.en} ${SIGNS[id].sym}.` : `Отсчитайте ${n}, начиная с самого знака ${r.name.ru} ${r.sym}: ${SIGNS[id].name.ru} ${SIGNS[id].sym}.`)),
        ];
      } },
    { id: 'aspects', icon: 'yes', then: 'match', name: two('How signs get along', 'Как знаки ладят'),
      cards: [
        card({ wheel: 'trine' }, two('Same element: easy', 'Одна стихия: легко'),
            two('Four signs apart, a third of the wheel, is a <b>trine</b>. The two signs always share an element, and things simply work.', 'Четыре знака, треть колеса, это <b>трин</b>. Стихия у таких знаков всегда общая, и всё просто получается.')),
        card({ wheel: 'square' }, two('A quarter apart: sparks', 'Четверть колеса: искры'),
            two('Three signs apart is a <b>square</b>. It rubs, and rubbing makes heat. Astrologers call it a push to grow.', 'Три знака это <b>квадрат</b>. Он трётся, а от трения становится жарко. Астрологи видят в нём толчок к росту.')),
        card({ wheel: 'opposition' }, two('Straight across: opposites', 'Напротив: противоположности'),
            two('Six signs apart is an <b>opposition</b>. Two ends of one rope: they pull, and they complete each other.', 'Шесть знаков это <b>оппозиция</b>. Два конца одной верёвки: тянут в разные стороны и дополняют друг друга.')),
      ],
      quiz: () => {
        const s = pick(SIGNS), o = oppOf(s), t = pick(SIGNS), tr = (t.id + 4) % 12;
        const aspect = (right, ...rest) => [right, ...rest].map(k => ({ trine: two('Trine', 'Трин'), square: two('Square', 'Квадрат'), opposition: two('Opposition', 'Оппозиция') }[k]));
        return [
            ask(two('Which one is the easy one?', 'Что из этого легко даётся?'), aspect('trine', 'square', 'opposition'), two('A trine: same element, a third of the wheel.', 'Трин: одна стихия, треть колеса.')),
            ask(two('Three signs apart, and sparks fly. What is it?', 'Три знака между ними, летят искры. Что это?'), aspect('square', 'trine', 'opposition'), two('A square, a quarter of the wheel.', 'Квадрат, четверть колеса.')),
            ask(both(l => l === 'en' ? `Who sits straight across from ${s.name.en} ${s.sym}?` : `Кто сидит прямо напротив знака ${s.name.ru} ${s.sym}?`), [o.id, (o.id + 1) % 12, (o.id + 11) % 12, (s.id + 3) % 12],
                both(l => l === 'en' ? `Six signs on: ${o.name.en} ${o.sym}.` : `Шесть знаков дальше: ${o.name.ru} ${o.sym}.`)),
            ask(both(l => l === 'en' ? `Who forms a trine with ${t.name.en} ${t.sym}?` : `Кто образует трин со знаком ${t.name.ru} ${t.sym}?`), [tr, (t.id + 3) % 12, (t.id + 6) % 12, (t.id + 1) % 12],
                both(l => l === 'en' ? `Same element: ${ELEMENTS[t.el].signs}` : `Одна стихия: ${ELEMENTS[t.el].signs}`)),
            ask(two('A square between two people means…', 'Квадрат между двумя людьми значит…'),
                [two('some friction, and a push to grow', 'немного трения и толчок к росту'), two('that they must never meet', 'что им нельзя встречаться'), two('that they are the same sign', 'что у них один знак')],
                two('Many long couples have one. It’s never boring.', 'Он есть у многих крепких пар. Зато не скучно.')),
        ];
      } },
    { id: 'sky', icon: 'moon', then: 'daily', name: two('What the sky is doing now', 'Что на небе сейчас'),
      cards: [
        card({ moons: [2, 90, 180, 270] }, two('The Moon’s month', 'Месяц Луны'),
            two('<b>New Moon</b>: begin. Then it grows, for building. <b>Full Moon</b>: finish and celebrate. Then it shrinks, for letting go.', '<b>Новолуние</b>: начинайте. Луна растёт, и дела тоже. <b>Полнолуние</b>: завершайте и празднуйте. Луна убывает, пора отпускать.')),
        card({ icons: ['mercury'] }, two('Mercury retrograde', 'Ретроградный Меркурий'),
            two('Three or four times a year Mercury seems to go backwards for three weeks. It’s an illusion, like passing a slower train. Traditionally: reread, back up, don’t rush to sign.', 'Три-четыре раза в год Меркурий будто бы три недели идёт назад. Это обман зрения, как при обгоне поезда. По традиции: перечитывайте, сохраняйте копии, не спешите подписывать.')),
        card({ icons: ['crystal'] }, two('How a horoscope is made', 'Как делают гороскоп'),
            two('Find the Moon today. Count from your own sign to the Moon’s sign, starting at one: that’s the house it’s visiting, and the day’s mood. Yours here is made this way.', 'Найдите, где сегодня Луна. Отсчитайте от своего знака до её знака, начиная с единицы: это дом, где она гостит, и настроение дня. Ваш гороскоп здесь делается так же.')),
      ],
      quiz: () => {
        const me = pick(SIGNS), n = pick([4, 5, 7, 10]), at = SIGNS[(me.id + n - 1) % 12];
        return [
            ask(two('Which Moon is the one for beginnings?', 'Какая Луна для начинаний?'), [{ moon: 2, ...two('New Moon', 'Новолуние') }, { moon: 180, ...two('Full Moon', 'Полнолуние') }, { moon: 270, ...two('Shrinking Moon', 'Убывающая') }],
                two('The New Moon starts the month.', 'С новолуния начинается лунный месяц.')),
            ask(two('And which one is for finishing and celebrating?', 'А какая для завершения и праздника?'), [{ moon: 180, ...two('Full Moon', 'Полнолуние') }, { moon: 2, ...two('New Moon', 'Новолуние') }, { moon: 90, ...two('Growing Moon', 'Растущая') }],
                two('The Full Moon is the peak.', 'Полнолуние это вершина месяца.')),
            ask(two('Does Mercury really go backwards?', 'Меркурий правда идёт назад?'), [two('No, it only looks that way from Earth', 'Нет, так кажется с Земли'), two('Yes, for three weeks', 'Да, три недели'), two('Yes, but only at night', 'Да, но только ночью')],
                two('Like a slower train that seems to roll back as you pass it.', 'Как поезд, который будто катится назад, пока вы его обгоняете.')),
            ask(two('What is it traditionally a good time for?', 'Для чего это время хорошо по традиции?'), [two('Rereading and backing things up', 'Перечитывать и сохранять копии'), two('Signing big contracts', 'Подписывать большие договоры'), two('Buying a phone', 'Покупать телефон')],
                two('Anything that starts with “re”.', 'Всё, что начинается с «пере».')),
            ask(both(l => l === 'en' ? `You’re ${me.name.en} ${me.sym}, and the Moon is in ${at.name.en} ${at.sym}. Which house is it visiting?` : `Вы ${me.name.ru} ${me.sym}, Луна в знаке ${at.name.ru} ${at.sym}. В каком доме она гостит?`),
                [n, n + 1, n - 1].map(x => both(l => `${houseName(x, l)}<small>${HOUSES[x - 1].label[l]}</small>`)),
                both(l => l === 'en' ? `Count from ${me.name.en} as one: ${n}. The day is about ${HOUSES[n - 1].label.en}.` : `Считайте от своего знака, он первый: ${n}. Тема дня: ${HOUSES[n - 1].label.ru}.`)),
        ];
      } },
];

function planetQuestionOf(key, q, why) {
    const all = { sun: two('Sun sign', 'Солнце'), moonface: two('Moon sign', 'Луна'), sunrise: two('Rising sign', 'Асцендент') };
    return ask(q, [key, ...Object.keys(all).filter(k => k !== key)].map(k => ({ icon: k, ...all[k] })), why);
}

export const isLesson = id => LESSONS.some(l => l.id === id);
export const nextLesson = done => LESSONS.find(l => !done.includes(l.id)) || null;
