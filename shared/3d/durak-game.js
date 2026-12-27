// One game of Durak against one computer player, with no drawing. The rules, the computer's
// play and the words are the arcade game's own (games/durak/), and so are its settings:
// difficulty, transfers, language, and the record of wins.
import { state, newGame } from '../../games/durak/state.js';
import {
    cardPlayable, defenseTargets, legalAttack, legalDefense, legalTransfer, dealInitial, forcedAction,
    playAttack, playDefense, playTransfer, passAttack, declareTake, pileOnPass, playForcedAction, getMatchStats
} from '../../games/durak/gameplay.js';
import { aiThinkMs, AI_OPENING_MS, _test_aiTurn as computerTurn } from '../../games/durak/ai.js';
import { leadText } from '../../games/durak/log.js';
import { t } from '../../games/durak/i18n.js';

export const ME = 0;
const FLIGHT = 0.4;           // seconds for the last card to land before the next move
const FORCED = 1.4;           // your only move is played for you after this long

export { state, defenseTargets };

export function createDurak() {
    let wait = null;

    const inPlay = () => state.phase === 'playing' || state.phase === 'pileOn';
    const myTurn = () => inPlay() && state.prioritySeat === ME;
    const allBeaten = () => state.field.attacks.length > 0 && !state.field.defenses.includes(null);

    // The move without a card: 'take', 'pass', 'done', or null.
    function choice() {
        if (!myTurn() || forcedAction(ME)) return null;
        if (state.phase === 'pileOn') return 'done';
        if (state.defenderSeat === ME) return state.field.attacks.length ? 'take' : null;
        return allBeaten() ? 'pass' : null;
    }

    return {
        inPlay,
        myTurn,
        choice,
        isOver: () => state.phase === 'gameover',

        start() {
            newGame('ai', 2);
            dealInitial();
            wait = null;
            localStorage.setItem('lastPlayed_durak', Date.now().toString());
        },

        // Runs the computer's turns, and yours when only one move is left. True when
        // something changed. busy: you are holding a card.
        update(dt, busy) {
            if (!inPlay()) return false;
            const forced = forcedAction(state.prioritySeat);
            if (myTurn() && (!forced || busy)) {
                wait = null;
                return false;
            }
            if (wait === null) {
                wait = myTurn() ? FORCED : FLIGHT + aiThinkMs(forced !== null, 'normal', Math.random()) / 1000;
                if (state.attacksThisGame === 0) wait += AI_OPENING_MS / 1000;
            }
            wait -= dt;
            if (wait > 0) return false;
            wait = null;
            if (myTurn()) playForcedAction(ME);
            else computerTurn(state.prioritySeat);
            return true;
        },

        canPlay: card => cardPlayable(ME, card),

        // where: the number of the attack the card was put on, 'table' for beside them, or
        // 'tap' when no place was chosen. Beside them a card transfers the attack if it can.
        play(card, where) {
            if (legalAttack(ME, card)) return playAttack(ME, card.id);
            const transfer = legalTransfer(ME, card);
            if (transfer && (where === 'table' || !legalDefense(ME, card))) return playTransfer(ME, card.id);
            if (!legalDefense(ME, card)) return false;
            return playDefense(ME, card.id, defenseTargets(card).includes(where) ? where : undefined);
        },

        choose() {
            const move = choice();
            if (move === 'take') return declareTake(ME);
            if (move === 'pass') return passAttack(ME);
            return move === 'done' && pileOnPass(ME);
        },

        choiceText: () => ({ take: t('coach.take'), pass: t('coach.pass'), done: t('names.done') })[choice()] || '',

        status() {
            const other = state.players[1] && state.players[1].name;
            if (state.phase === 'gameover') {
                const { wins, losses, draws } = getMatchStats();
                return t('gameover.msg', state.winnerOutcome) + '  ' + t('gameover.record', wins, losses, draws);
            }
            const forced = forcedAction(ME);
            if (forced) return t(forced === 'take' ? 'status.forcedTake' : 'status.forcedPass');
            if (state.attacksThisGame === 0 && state.openingLead) {
                const { seat, card } = state.openingLead;
                return leadText(seat, card, seat === ME);
            }
            const defending = state.defenderSeat === ME;
            if (state.phase === 'pileOn') return defending ? t('status.pileOnYouTake', other) : t('status.pileOnSelf', other);
            if (!myTurn()) return t(defending ? 'status.attacking' : 'status.defending', other);
            if (defending) return t('status.defend');
            return t(state.field.attacks.length ? 'status.throwOrPass' : 'status.yourAttack');
        }
    };
}
