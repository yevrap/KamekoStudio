// hand-fit.js — a hand of cards on a phone held upright: every card in view,
// nothing to scroll to. Durak and Tysiacha use it. handLayout is pure (no DOM).

/** The strip of a card its rank and suit need (shared/deck.js), in card widths. */
export const MIN_STEP = 0.42;

/**
 * Cards overlap down to MIN_STEP, and a second row starts once one row would
 * shrink them by more than 15%. Two rows give a little height back to the table.
 * Returns the card width, the distance between cards, and the rows.
 */
export function handLayout(n, avail, maxW) {
  const fit = (rows, max) => {
    const perRow = Math.max(1, Math.ceil(n / rows));
    const cardW = Math.floor(Math.min(max, avail / (1 + (perRow - 1) * MIN_STEP)));
    const step = perRow > 1 ? Math.min(cardW * 0.8, (avail - cardW) / (perRow - 1)) : cardW;
    return { cardW, step: Math.floor(step * 10) / 10, perRow, rows };
  };
  const one = fit(1, maxW);
  return one.cardW >= maxW * 0.85 ? one : fit(2, maxW * 0.9);
}

/** The same screens as the "phone held upright" block in each game's style.css. */
const upright = typeof matchMedia === 'function' && matchMedia('(orientation: portrait) and (max-width: 599px)');

/**
 * Fits the cards drawn in `hand`: sets --hand-card-w and --hand-step, adds the
 * class `fitted`, and puts a .hand-break where the second row starts. On other
 * screens it takes all of that away and leaves the size to the game's CSS.
 * Returns the number of rows.
 */
export function fitHand(hand, cardSelector, maxW) {
  hand.querySelector('.hand-break')?.remove();
  const cards = hand.querySelectorAll(cardSelector);
  const fitted = Boolean(cards.length && upright && upright.matches);
  hand.classList.toggle('fitted', fitted);
  if (!fitted) {
    hand.style.removeProperty('--hand-card-w');
    hand.style.removeProperty('--hand-step');
    return 1;
  }
  const cs = getComputedStyle(hand);
  // One pixel spare, so rounding never wraps a row early.
  const avail = hand.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 1;
  const { cardW, step, perRow, rows } = handLayout(cards.length, avail, maxW);
  hand.style.setProperty('--hand-card-w', cardW + 'px');
  hand.style.setProperty('--hand-step', step + 'px');
  if (rows > 1) {
    const br = document.createElement('div');
    br.className = 'hand-break';
    hand.insertBefore(br, cards[perRow]);
  }
  return rows;
}
