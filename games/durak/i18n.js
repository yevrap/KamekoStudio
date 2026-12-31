// ═══════════════════════════════════════════════════════════════════════════
// I18N — full string table (en/ru) + language state. DOM-free.
//        Every user-facing string routes through t(); entries are plain
//        strings or functions of the event/context. Log entries are typed
//        and formatted at render time, so switching language re-renders the
//        whole match history in the new language — nothing is stored as text.
//        Mirrors games/tysiacha/i18n.js.
// ═══════════════════════════════════════════════════════════════════════════

import { FACE_MAP, suitEmoji } from './constants.js';

const hasLS = typeof localStorage !== 'undefined';

let lang = (hasLS && localStorage.getItem('durak_lang')) || 'en';

export function getLang() { return lang; }
export function setLang(l) {
  lang = l === 'ru' ? 'ru' : 'en';
  if (hasLS) localStorage.setItem('durak_lang', lang);
}

export function t(key, ...args) {
  const v = (TABLE[lang][key] !== undefined) ? TABLE[lang][key] : TABLE.en[key];
  return typeof v === 'function' ? v(...args) : v;
}

// Rank letters on cards and in text: Russian decks use Т В Д К (6–10 unchanged).
const RU_FACE_MAP = { 11: 'В', 12: 'Д', 13: 'К', 14: 'Т' };
export function rankText(v) {
  return lang === 'ru' ? (RU_FACE_MAP[v] || String(v)) : (FACE_MAP[v] || String(v));
}
export function cardText(card) { return rankText(card.value) + suitEmoji(card.suit); }

// Default player name for a seat that hasn't been given a custom name.
// mode: 'ai' | 'hotseat'.
export function defaultPlayerName(mode, seat) {
  if (mode === 'hotseat') return t('name.player', seat + 1);
  return seat === 0 ? t('name.you') : t('name.cpu', seat);
}

// Russian "игрок" declines 2–4 → игрока, 5–6 → игроков (durak's player
// count only ranges 2–6, so this simplified 2-branch form is sufficient).
const ruPlayerWord = n => (n >= 2 && n <= 4) ? 'игрока' : 'игроков';

const modeStr = mode => mode === 'hotseat' ? t('setup.mode.hotseat') : t('setup.mode.ai');

// English ordinal irregularity (1st/2nd/3rd/4th…) — Russian has none.
function ordinalEN(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return n + 'th';
}

// ── English ──────────────────────────────────────────────────────────────

const EN = {
  'name.you': 'You',
  'name.cpu': n => `CPU ${n}`,
  'name.player': n => `Player ${n}`,

  'role.attacker': 'Attacker', 'role.defender': 'Defender', 'role.thrower': 'Thrower', 'role.out': 'Out',

  'log.attack': e => `${e.name} attacks with ${e.cardText}`,
  'log.defend': e => `${e.name} defends with ${e.cardText}`,
  'log.transfer': e => `${e.name} transfers the attack with ${e.cardText}`,
  'log.take': e => `${e.name} takes the cards`,
  'log.pass': e => `${e.name} passes`,
  'log.boutDefended': 'Bout defended, cards discarded',
  'log.boutTaken': e => `Bout taken by ${e.name}`,
  'log.coachHint': e => `Coach suggests: ${e.text}`,
  'log.bout': n => `Bout ${n}`,

  'lead.trump': (name, card) => `${name} has the lowest trump, ${card}, and attacks first`,
  'lead.trumpYou': card => `You have the lowest trump, ${card}, and attack first`,
  'lead.noTrump': name => `Nobody holds a trump — ${name} attacks first`,
  'lead.noTrumpYou': 'Nobody holds a trump — you attack first',

  'status.paused': 'Paused',
  'status.passDevice': 'Pass device',
  'status.pileOnSelf': taker => `${taker} is taking — pile on more or tap Done`,
  'status.pileOnOther': (name, taker) => `${taker} is taking — ${name} may pile on`,
  'status.pileOnYouTake': name => `You’re taking — ${name} may pile on`,
  'status.pileOnShutOut': (taker, a, b) => `${taker} is taking — only ${a} and ${b} (next to them) may pile on`,
  'status.throwInShutOut': (defender, a, b) => `Only ${a} and ${b} (next to ${defender}) may throw in`,
  'status.defend': cards => cards.length === 1 ? `Defend — beat ${cards[0]} or Take` : `Defend — beat ${cards.length} cards or Take`,
  'status.yourAttack': name => name ? `Your attack on ${name} — play any card` : 'Your attack — play any card',
  'status.throwOrPass': ranks => `Add another ${ranks.length > 1 ? ranks.slice(0, -1).join(', ') + ' or ' : ''}${ranks[ranks.length - 1]}, or Pass`,
  'status.forcedPass': 'Nothing to throw — passing…',
  'status.forcedTake': 'Nothing beats it — taking…',
  'status.defending': name => `${name} defending…`,
  'status.attacking': name => `${name} attacking…`,


  'coach.prefix': 'Coach:',
  'coach.pass': 'Pass', 'coach.take': 'Take', 'coach.transfer': 'Transfer',
  'coach.defend': 'Defend', 'coach.play': 'Play',

  'gameover.record': (w, l, d) => `Record: ${w}W · ${l}L · ${d}D`,
  'gameover.place': n => ordinalEN(n),
  'gameover.durak': 'Durak',
  'gameover.playAgain': '▶ Play Again',
  'gameover.msg': o => o.kind === 'draw' ? 'Draw!'
    : o.kind === 'durak' ? (o.isYou ? 'You are the Durak!' : `${o.name} is the Durak!`)
    : 'Game over',

  'setup.mode.ai': 'vs Computer', 'setup.mode.hotseat': 'Hot-seat',
  'setup.perevodnoy': 'Perevodnoy (Transfers)',
  'setup.firstTransferAllow': 'Allow First-Turn Transfer',
  'setup.modeLabel': 'Mode', 'setup.playersLabel': 'Players', 'setup.rulesLabel': 'Rules',
  'setup.play': '▶ Play', 'setup.vr': 'Play in VR',
  'setup.editNames': '✎ Edit Names',

  'title': 'DURAK',
  'subtitle': 'Classic Russian card game, 2–6 players',
  'rulesBlurb': 'Whoever holds the lowest trump attacks first. Attack with any card; the defender’s two neighbours may throw in cards of a rank already on the table. Beat each one with a higher card of its suit or a trump — or take them all. The last player still holding cards is the Durak!',

  'hud.trump': 'Trump', 'hud.deck': 'Deck', 'hud.discard': 'Discard',

  'passDevice.title': 'Pass device to',
  'passDevice.hint': 'Tap anywhere when ready.',

  'choice.transfer': '⇄ Transfer', 'choice.beat': '🛡️ Beat',
  'choice.pickTarget': 'Tap a glowing attack to cover it',

  'names.title': 'PLAYER NAMES', 'names.done': 'Done', 'names.reset': 'Reset Defaults',
  'names.seat': n => `Seat ${n}`,
  'names.subtitle': (mode, n) => `${modeStr(mode)} — ${n} players`,

  'act.rules': 'Rules of Durak', 'act.log': 'Game log', 'act.rulesShort': 'Rules',
  'act.setup': 'Change players and rules',
  'act.restartHint': 'Same players and rules, new cards',

  'set.showPlayable': 'Show playable cards',
  'set.showPlayableHint': 'On your turn, cards you can’t play are dimmed',
  'set.sound': 'Sound effects',
  'set.coach': 'Coach hints',
  'set.coachHint': 'A banner suggests a move on your turn',
  'set.aiDifficulty': 'Opponents',
  'set.diffEasy': 'Easy', 'set.diffNormal': 'Normal', 'set.diffHard': 'Hard',
  'set.handSort': 'Sort my hand',
  'set.sortOff': 'Off', 'set.sortSuit': 'Suit', 'set.sortStrength': 'Strength',

  'howto': () => HOWTO_EN, 'howto.all': 'All the rules',
  'howto.faces': () => ({ jack: 'J', queen: 'Q', king: 'K', ace: 'A' }),
  'howto.cards': () => ['Get rid of all your cards', 'Beat it: same suit, higher', 'A trump beats any other suit', 'Add cards that match', 'Can’t beat them? Take them all', 'Transfers on: match it, pass it on'],
};

// ── Russian ──────────────────────────────────────────────────────────────

const RU = {
  'name.you': 'Вы',
  'name.cpu': n => `Компьютер ${n}`,
  'name.player': n => `Игрок ${n}`,

  'role.attacker': 'Атакует',
  'role.defender': 'Отбивается',
  'role.thrower': 'Подкидывает',
  'role.out': 'Выбыл',

  'log.attack': e => `${e.name} атакует картой ${e.cardText}`,
  'log.defend': e => `${e.name} отбивается картой ${e.cardText}`,
  'log.transfer': e => `${e.name} переводит атаку картой ${e.cardText}`,
  'log.take': e => `${e.name} забирает карты`,
  'log.pass': e => `${e.name} пасует`,
  'log.boutDefended': 'Атака отбита — карты в отбой',
  'log.boutTaken': e => `Карты достаются ${e.name}`,
  'log.coachHint': e => `Совет: ${e.text}`,
  'log.bout': n => `Раунд ${n}`,

  'lead.trump': (name, card) => `Первый ход — ${name}: младший козырь ${card}`,
  'lead.trumpYou': card => `Первый ход ваш: у вас младший козырь ${card}`,
  'lead.noTrump': name => `Козырей ни у кого нет — первый ход: ${name}`,
  'lead.noTrumpYou': 'Козырей ни у кого нет — первый ход ваш',

  'status.paused': 'Пауза',
  'status.passDevice': 'Передайте устройство',
  'status.pileOnSelf': taker => `${taker} берёт — подкиньте ещё или нажмите «Готово»`,
  'status.pileOnOther': (name, taker) => `${taker} берёт — ${name} может подкинуть`,
  'status.pileOnYouTake': name => `Вы берёте — ${name} может подкинуть`,
  'status.pileOnShutOut': (taker, a, b) => `${taker} берёт — подкинуть могут только соседи: ${a} и ${b}`,
  'status.throwInShutOut': (defender, a, b) => `Подкидывать могут только соседи защищающегося: ${a} и ${b}`,
  'status.defend': cards => cards.length === 1 ? `Защита — побейте ${cards[0]} или возьмите` : `Защита — побейте карты (${cards.length}) или возьмите`,
  'status.yourAttack': name => name ? `Ваша атака, отбивается ${name}` : 'Ваша атака — любая карта',
  'status.throwOrPass': ranks => `Подкиньте ${ranks.length > 1 ? ranks.slice(0, -1).join(', ') + ' или ' : ''}${ranks[ranks.length - 1]} — или пас`,
  'status.forcedPass': 'Нечего подкинуть — пас…',
  'status.forcedTake': 'Нечем отбиться — беру…',
  'status.defending': name => `${name} защищается…`,
  'status.attacking': name => `${name} атакует…`,


  'coach.prefix': 'Совет:',
  'coach.pass': 'Пас', 'coach.take': 'Взять', 'coach.transfer': 'Перевести',
  'coach.defend': 'Отбить', 'coach.play': 'Сыграть',

  'gameover.record': (w, l, d) => `Побед: ${w} · Поражений: ${l} · Ничьих: ${d}`,
  'gameover.place': n => `${n}-е место`,
  'gameover.durak': 'Дурак',
  'gameover.playAgain': '▶ Играть снова',
  'gameover.msg': o => o.kind === 'draw' ? 'Ничья!'
    : o.kind === 'durak' ? (o.isYou ? 'Вы — Дурак!' : `${o.name} — Дурак!`)
    : 'Игра окончена',

  'setup.mode.ai': 'Против компьютера', 'setup.mode.hotseat': 'По очереди',
  'setup.perevodnoy': 'Перевод (переводной)',
  'setup.firstTransferAllow': 'Разрешить перевод на первом ходу',
  'setup.modeLabel': 'Режим', 'setup.playersLabel': 'Игроки', 'setup.rulesLabel': 'Правила',
  'setup.play': '▶ Играть', 'setup.vr': 'Играть в VR',
  'setup.editNames': '✎ Изменить имена',

  'title': 'ДУРАК',
  'subtitle': 'Классическая русская карточная игра, 2–6 игроков',
  'rulesBlurb': 'Первым ходит тот, у кого младший козырь. Атакуйте любой картой; два соседа защищающегося могут подкидывать карты того же достоинства, что уже на столе. Бейте каждую старшей картой той же масти или козырем — или заберите все. Последний игрок с картами на руках — Дурак!',

  'hud.trump': 'Козырь', 'hud.deck': 'Колода', 'hud.discard': 'Бито',

  'passDevice.title': 'Передайте устройство игроку',
  'passDevice.hint': 'Нажмите в любом месте, когда будете готовы.',

  'choice.transfer': '⇄ Перевести', 'choice.beat': '🛡️ Отбить',
  'choice.pickTarget': 'Нажмите на подсвеченную атаку, чтобы её отбить',

  'names.title': 'ИМЕНА ИГРОКОВ', 'names.done': 'Готово', 'names.reset': 'Сбросить',
  'names.seat': n => `Место ${n}`,
  'names.subtitle': (mode, n) => `${modeStr(mode)} — ${n} ${ruPlayerWord(n)}`,

  'act.rules': 'Правила Дурака', 'act.log': 'Журнал игры', 'act.rulesShort': 'Правила',
  'act.setup': 'Сменить игроков и правила',
  'act.restartHint': 'Те же игроки и правила, новые карты',

  'set.showPlayable': 'Показывать доступные карты',
  'set.showPlayableHint': 'В ваш ход карты, которыми нельзя сыграть, затемнены',
  'set.sound': 'Звуковые эффекты',
  'set.coach': 'Подсказки тренера',
  'set.coachHint': 'Подсказывает ход, когда ваша очередь',
  'set.aiDifficulty': 'Сила соперников',
  'set.diffEasy': 'Легко', 'set.diffNormal': 'Нормально', 'set.diffHard': 'Сложно',
  'set.handSort': 'Сортировка руки',
  'set.sortOff': 'Выкл.', 'set.sortSuit': 'Масть', 'set.sortStrength': 'Сила',

  'howto': () => HOWTO_RU, 'howto.all': 'Все правила',
  'howto.faces': () => ({ jack: 'В', queen: 'Д', king: 'К', ace: 'Т' }),
  'howto.cards': () => ['Избавьтесь от всех карт', 'Бейте старшей той же масти', 'Козырь бьёт любую масть', 'Подкидывайте такие же', 'Не отбились? Берите всё', 'Переводной: переведите такой же'],
};

const TABLE = { en: EN, ru: RU };

// Exposed only for the key-parity test — not part of the game's public API.
export const _EN = EN;
export const _RU = RU;

// ── How-to content ───────────────────────────────────────────────────────

const HOWTO_EN = [
  ['The Goal', `<p>Get rid of all your cards. The last player left holding cards is the Durak (Fool).</p><p>The bottom card of the deck sets the trump suit, which beats every other suit.</p>`],
  ['Who Goes First', `<p>The player holding the lowest trump attacks first. The face-up trump under the deck doesn’t count until someone draws it (at 6 players it’s dealt, so it does). If nobody holds a trump, the first seat leads. After that, whoever beats off an attack leads the next bout; whoever takes is skipped.</p>`],
  ['Attacking', `<p>Play a card to attack the player to your left. Only the defender’s two neighbours — the attacker and the player on the defender’s other side — can pile on, with cards of a rank already in the bout; everyone else sits the bout out. Up to 6 attacks, and never more unbeaten cards than the defender holds, even after they take.</p>`],
  ['Defending', `<p>Beat attacks with a higher card of the same suit, or any trump card.</p>`],
  ['Transfer (Perevodnoy)', `<p>If enabled, you can transfer an attack to the next player by playing a card of the same rank — provided you haven't defended yet and they have enough cards. The bout moves with it: now the new defender’s neighbours are the ones who may pile on.</p>`],
  ['Resolution', `<p>If you beat all attacks, the bout is discarded. If you can't or won't defend, you take all the cards on the table. The attacker draws first, then the others, to refill hands back to 6 cards.</p>`],
];

const HOWTO_RU = [
  ['Цель игры', `<p>Избавьтесь от всех карт. Последний игрок, у которого остались карты на руках, — Дурак.</p><p>Нижняя карта колоды задаёт козырь — он бьёт карту любой другой масти.</p>`],
  ['Кто ходит первым', `<p>Первым атакует игрок с младшим козырем. Открытый козырь под колодой не считается, пока его не возьмут (при 6 игроках он раздаётся, поэтому считается). Если козырей ни у кого нет, первым ходит первое место. Дальше следующий раунд начинает тот, кто отбился; кто взял карты — пропускает ход.</p>`],
  ['Атака', `<p>Сыграйте карту, чтобы атаковать игрока слева от вас. Подкидывать карты того же достоинства, что уже лежат в раунде, могут только два соседа защищающегося — атакующий и игрок с другой стороны от него; остальные пропускают этот раунд. Не больше 6 атак, и неотбитых карт не больше, чем карт у защищающегося, даже когда он берёт.</p>`],
  ['Защита', `<p>Отбивайте атаки более старшей картой той же масти или любым козырем.</p>`],
  ['Перевод (переводной)', `<p>Если правило включено, вы можете перевести атаку следующему игроку картой того же достоинства — если вы ещё не отбивались и у него хватает карт. Раунд переходит вместе с атакой: теперь подкидывать могут соседи нового защищающегося.</p>`],
  ['Итог раунда', `<p>Если вы отбили все атаки, раунд уходит в отбой. Если вы не можете или не хотите защищаться, вы забираете все карты со стола. Атакующий добирает первым, затем остальные — до 6 карт в руке.</p>`],
];
