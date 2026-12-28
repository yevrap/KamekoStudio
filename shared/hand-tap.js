// hand-tap.js — taps on a hand of cards, for a finger, a mouse, or a headset's
// controller or pinch.
//
// A hand in the air drifts while the trigger goes down or the fingers close, often on to the next card. The card that was pressed is the card
// that counts, however the pointer wanders within TAP_SLOP, and wherever the
// hand has been redrawn to in the meantime. Go further than that and let go to
// change your mind.

/** How far a press may wander and still be a tap, in CSS pixels. */
export const TAP_SLOP = 24;

/** How far below a raised card a press still means that card. */
const LIFT = 20;

/**
 * The card under a pointer event. A selected card (`.sel`, `.selected`) rides
 * up, and a press on the strip it left at its lower edge still means it,
 * unless a card in the row below lies there.
 */
export function cardUnder(e, hand, cardSelector) {
  if (!hand.contains(e.target)) return null;
  const pressed = e.target.closest(cardSelector);
  for (const card of hand.querySelectorAll('.sel, .selected')) {
    const r = card.getBoundingClientRect();
    if (pressed && pressed.getBoundingClientRect().top > r.top + r.height * 0.4) continue;
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.bottom && e.clientY <= r.bottom + LIFT) return card;
  }
  return pressed;
}

/**
 * Lets the browser pan the hand only when there is something to scroll to.
 * Otherwise it can take a drifting pinch for a pan and cancel the tap.
 * Call it after drawing the hand.
 */
export function fitTouchAction(hand) {
  hand.style.touchAction = hand.scrollWidth > hand.clientWidth ? 'pan-x' : 'none';
}

/**
 * Calls onTap(data) with a copy of the pressed card's dataset. The copy matters:
 * a computer's move can redraw the hand between the press and the release.
 */
export function wireHandTap(hand, cardSelector, onTap) {
  let press = null;

  hand.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    const card = cardUnder(e, hand, cardSelector);
    press = card && { id: e.pointerId, x: e.clientX, y: e.clientY, scroll: hand.scrollLeft, data: { ...card.dataset } };
  });

  // On the window, because a press near the top of a card can end above the hand.
  window.addEventListener('pointerup', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const { x, y, scroll, data } = press;
    press = null;
    if (Math.hypot(e.clientX - x, e.clientY - y) > TAP_SLOP) return;
    if (Math.abs(hand.scrollLeft - scroll) > 4) return;   // that was a scroll
    onTap(data);
  });
  window.addEventListener('pointercancel', (e) => { if (press && e.pointerId === press.id) press = null; });
}
