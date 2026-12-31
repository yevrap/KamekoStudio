// ═══════════════════════════════════════════════════════════════════════════
// UI — renders the N-player table. The "local viewer" is seat 0 in vs-Computer
// mode; in Hot-seat mode it rotates to whichever human currently has priority.
// All gameplay mutations live in gameplay.js.
// ═══════════════════════════════════════════════════════════════════════════

import { TAP_SLOP, fitTouchAction } from '../../shared/hand-tap.js';
import { state, isTrump, adjacentContributors } from './state.js';
import { suitName, cardStrength } from './constants.js';
import { riffle } from './sfx.js';
import { buildCardFaceSvg, buildCardBackSvg, suitSvgForWatermark } from './cards.js';
import { getHardAiMove } from './ai.js';
import { cardPlayable, forcedAction, shutOutOfThrowIn } from './gameplay.js';
import { logEvent, leadText, yourTurnText } from './log.js';
import { t, cardText } from './i18n.js';
import { fieldLayout } from './layout.js';
import { fitHand } from '../../shared/hand-fit.js';
import { cards as howToCards } from './how.js';

var $app, $opponents, $field, $humanHand, $humanOptions,
    $statusDisplay, $trumpDisplay, $deckCount, $discardZone, $discardStack, $discardCount,
    $startOverlay, $gameoverOverlay, $winnerText, $gameoverStats,
    $passDeviceOverlay, $passDeviceName,
    $btnTake, $btnPass, $btnDone, $waitSpinner,
    $choiceBar, $btnChoiceTransfer, $btnChoiceBeat, $choiceHint,
    $deckStack, $trumpSlot, $deckLabel, $discardLabel,
    $tableCenter, $fieldWatermark;

var cardPool = {};

export function cacheDom() {
  $app               = document.getElementById('app');
  $opponents         = document.getElementById('opponents');
  $field             = document.getElementById('field');
  $humanHand         = document.getElementById('human-hand');
  $humanOptions      = document.getElementById('human-options');
  $statusDisplay     = document.getElementById('status-display');
  $trumpDisplay      = document.getElementById('trump-display');
  $deckCount         = document.getElementById('deck-count');
  $startOverlay      = document.getElementById('start-overlay');
  $gameoverOverlay   = document.getElementById('gameover-overlay');
  $winnerText        = document.getElementById('winner-text');
  $gameoverStats     = document.getElementById('gameover-stats');
  $passDeviceOverlay = document.getElementById('pass-device-overlay');
  $passDeviceName    = document.getElementById('pass-device-name');
  $btnTake           = document.getElementById('btn-take');
  $btnPass           = document.getElementById('btn-pass');
  $btnDone           = document.getElementById('btn-done');
  $waitSpinner       = document.getElementById('wait-spinner');
  $choiceBar         = document.getElementById('choice-bar');
  $btnChoiceTransfer = document.getElementById('btn-choice-transfer');
  $btnChoiceBeat     = document.getElementById('btn-choice-beat');
  $choiceHint        = document.getElementById('choice-hint');
  $deckStack         = document.getElementById('deck-stack');
  $trumpSlot         = document.getElementById('trump-slot');
  $tableCenter       = document.getElementById('table-center');
  $fieldWatermark    = document.getElementById('field-watermark');
  $discardZone       = document.getElementById('discard-zone');
  $discardStack      = document.getElementById('discard-stack');
  $discardCount      = document.getElementById('discard-count');
  $deckLabel         = document.getElementById('deck-label');
  $discardLabel      = document.getElementById('discard-label');

  window.$logOverlay = document.getElementById('log-overlay');
  window.$logBody    = document.getElementById('log-body');
  window.$btnLog     = document.getElementById('btn-log');
  window.$btnCloseLog = document.getElementById('btn-close-log');
  window.$rulesOverlay = document.getElementById('rules-overlay');
  window.$btnRules    = document.getElementById('btn-rules');
  window.$btnCloseRules = document.getElementById('btn-close-rules');
  window.$coachBanner = document.getElementById('coach-banner');

  wireHandScroll($humanHand);
  // Turning the phone or resizing the window re-fits the cards on the table.
  window.addEventListener('resize', function () { layHand(); fitField(); });
}

function wireHandScroll(el) {
  if (!el) return;

  el.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });

  var start = null;
  var dragging = false;
  var THRESHOLD = TAP_SLOP;   // any less is a tap that drifted

  el.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch' || el.scrollWidth <= el.clientWidth) return;
    start = { x: e.clientX, scrollLeft: el.scrollLeft, id: e.pointerId };
    dragging = false;
  });

  el.addEventListener('pointermove', function (e) {
    if (!start || e.pointerId !== start.id) return;
    var dx = e.clientX - start.x;
    if (!dragging && Math.abs(dx) > THRESHOLD) {
      dragging = true;
      try { el.setPointerCapture(start.id); } catch (_) {}
      el.classList.add('dragging');
    }
    if (dragging) {
      el.scrollLeft = start.scrollLeft - dx;
      e.preventDefault();
    }
  });

  function end(e) {
    if (!start || e.pointerId !== start.id) return;
    if (dragging) { try { el.releasePointerCapture(start.id); } catch (_) {} }
    start = null;
    dragging = false;
    el.classList.remove('dragging');
  }
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

// ── Local viewer seat ──────────────────────────────────────────────────────

// In vs-Computer mode the viewer is always seat 0. In Hot-seat mode it is
// whichever human seat currently has priority (or seat 0 when no one does,
// e.g. during game-over / paused).
export function currentViewerSeat() {
  if (state.mode !== 'hotseat') return 0;
  
  // Lock perspective to the sender while the device is in transit.
  if (state.phase === 'passDevice' && state.passDeviceSender !== undefined && state.passDeviceSender !== null) {
    return state.passDeviceSender;
  }
  
  var p = state.players[state.prioritySeat];
  if (p && p.isHuman) return state.prioritySeat;
  return 0;
}

// ── Card elements ──────────────────────────────────────────────────────────

export function createCardEl(card, ownerTag) {
  if (!cardPool[card.id]) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.cardId = card.id;
    btn.innerHTML = buildCardFaceSvg(card.suit, card.value);
    cardPool[card.id] = btn;
  }
  var btn = cardPool[card.id];
  btn.className = 'card-btn suit-' + suitName(card.suit) + ' ' + ownerTag;
  if (isTrump(card.suit)) btn.classList.add('trump-card');
  btn.dataset.owner  = ownerTag;
  btn.style.position = '';
  btn.style.top      = '';
  btn.style.left     = '';
  return btn;
}

export function createCardBackEl(keyId) {
  var id = keyId || 'generic_back';
  if (!cardPool[id]) {
    var el = document.createElement('div');
    el.className = 'card-btn card-back';
    el.innerHTML = buildCardBackSvg();
    cardPool[id] = el;
  }
  var el = cardPool[id];
  el.className = 'card-btn card-back';
  el.style.top = ''; el.style.left = '';
  return el;
}

// ── Role chips ─────────────────────────────────────────────────────────────

// Returns the language-neutral role key (used for the CSS class); the
// display label is localized separately via t('role.' + key) so the chip's
// color-coding doesn't depend on which language is active.
function roleFor(seat) {
  var p = state.players[seat];
  if (!p) return '';
  if (p.isOut) return 'out';
  if (seat === state.attackerSeat) return 'attacker';
  if (seat === state.defenderSeat) return 'defender';
  if (adjacentContributors().indexOf(seat) !== -1) return 'thrower';
  return '';
}

// ── Opponent tiles ─────────────────────────────────────────────────────────

function renderOpponents() {
  $opponents.innerHTML = '';
  var viewer = currentViewerSeat();
  var n = state.players.length;
  // A name too long to sit beside its cards goes under them, as at a full table.
  var longName = state.players.some(function (p) { return p.name.length > 7; });
  $opponents.classList.toggle('many', n > 4 || (n > 3 && longName));
  for (var step = 1; step < n; step++) {
    var seat = (viewer + step) % n;
    $opponents.appendChild(buildOpponentTile(seat));
  }
}

// A surprise nobody is told about: tap an opponent's cards and they fan them out for a
// moment. Only backs, so nothing is given away.
function fidget(cardWrap, cards) {
  if (cards < 2 || cardWrap.querySelector('.fidget')) return;
  riffle();
  globalThis.KamekoFinds?.found('durak-fan');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var front = cardWrap.querySelector('svg');
  for (var i = 0; i < Math.min(cards, 5) - 1; i++) {
    var side = (i % 2 ? 1 : -1) * Math.ceil((i + 1) / 2);
    var back = front.cloneNode(true);
    back.classList.add('fidget');
    cardWrap.insertBefore(back, front);
    back.animate({ transform: ['none', 'rotate(' + side * 17 + 'deg)', 'rotate(' + side * 13 + 'deg)', 'rotate(' + side * 17 + 'deg)', 'none'] },
      { duration: 900, easing: 'ease-in-out' }).finished.then(function () { this.remove(); }.bind(back), function () {});
  }
}

function buildOpponentTile(seat) {
  var p = state.players[seat];
  var tile = document.createElement('div');
  tile.className = 'seat-tile';
  if (p.isOut) tile.classList.add('is-out');
  if (state.prioritySeat === seat && (state.phase === 'playing' || state.phase === 'pileOn')) {
    tile.classList.add('is-priority');
  }

  var cardWrap = document.createElement('div');
  cardWrap.className = 'seat-card';

  cardWrap.innerHTML = buildCardBackSvg();
  var countBadge = document.createElement('span');
  countBadge.className = 'seat-count';
  countBadge.textContent = p.hand.length;
  cardWrap.appendChild(countBadge);

  cardWrap.addEventListener('click', function () { fidget(cardWrap, p.hand.length); });
  tile.appendChild(cardWrap);

  var nameEl = document.createElement('div');
  nameEl.className = 'seat-name';
  var tight = state.players.length >= 5 && window.innerWidth < 420;
  nameEl.textContent = tight ? p.name.replace(/^Компьютер /, 'Комп ') : p.name;
  tile.appendChild(nameEl);

  var roleKey = roleFor(seat);
  if (roleKey) {
    tile.classList.add('is-' + roleKey);
    var chip = document.createElement('div');
    chip.className = 'seat-role role-' + roleKey;
    var roleLabel = t('role.' + roleKey);
    chip.textContent = tight ? roleLabel.slice(0, 3).toUpperCase() : roleLabel;
    tile.appendChild(chip);
  }
  return tile;
}

// ── Discard pile ───────────────────────────────────────────────────────────

function renderDiscard() {
  if (!$discardZone || !$discardStack || !$discardCount) return;
  var n = state.discard.length;
  
  if (n > 0) {
    $discardCount.textContent = n;
    $discardCount.style.display = '';
  } else {
    $discardCount.textContent = '';
    $discardCount.style.display = 'none';
  }
  if ($discardLabel) $discardLabel.classList.toggle('hidden', n === 0);
  
  $discardStack.innerHTML = '';
  if (n === 0) return;
  // Face cards at z-index:1 (beneath card backs) so FLIP can animate them
  // flying from the field. The flip-animating class raises z-index:100 during
  // flight so they're visible in transit; card backs cover them on arrival.
  var show = Math.min(n, 5);
  for (var i = n - show; i < n; i++) {
    var el = createCardEl(state.discard[i], 'discard');
    var offset = n - 1 - i;
    var centeredY = (offset - (show - 1) / 2) * -2;
    var centeredX = (offset - (show - 1) / 2) * -1.5;
    el.style.position = 'absolute';
    el.style.top  = centeredY + 'px';
    el.style.left = centeredX + 'px';
    el.style.zIndex = '1';
    $discardStack.appendChild(el);
  }
  // Card backs at z-index:2 on top — pile looks face-down at rest.
  for (var j = 0; j < show; j++) {
    var back = createCardBackEl('discard_back_' + j);
    var boffset = show - 1 - j;
    var centeredY = (boffset - (show - 1) / 2) * -2;
    var centeredX = (boffset - (show - 1) / 2) * -1.5;
    back.style.position = 'absolute';
    back.style.top  = centeredY + 'px';
    back.style.left = centeredX + 'px';
    back.style.zIndex = '2';
    $discardStack.appendChild(back);
  }
}

// ── Field ──────────────────────────────────────────────────────────────────

function renderField() {
  $field.innerHTML = '';
  var attacks = state.field.attacks;
  var defenses = state.field.defenses;
  var n = attacks.length;
  if ($tableCenter) $tableCenter.classList.toggle('field-empty', n === 0);
  if ($fieldWatermark) {
    if (n === 0 && state.trumpSuit) {
      $fieldWatermark.innerHTML = suitSvgForWatermark(state.trumpSuit);
    } else {
      $fieldWatermark.innerHTML = '';
    }
  }
  var sel = activeSelection();
  var viewer = currentViewerSeat();
  // On your defense, what still needs beating stands out from what's done.
  $field.classList.toggle('defending', state.phase === 'playing' &&
    state.prioritySeat === viewer && state.defenderSeat === viewer);
  for (var i = 0; i < n; i++) {
    var pair = document.createElement('div');
    pair.className = 'field-pair' + (defenses[i] ? ' is-beaten' : '');
    var atkEl = createCardEl(attacks[i], 'field');
    atkEl.classList.add('field-card');
    if (sel && sel.targets.length > 1 && sel.targets.indexOf(i) !== -1) {
      pair.classList.add('is-target');
      pair.dataset.attackIndex = i;
      atkEl.classList.add('target');
    }
    atkEl.style.removeProperty('--fan-angle');
    atkEl.style.removeProperty('--fan-lift');
    pair.appendChild(atkEl);
    if (defenses[i]) {
      var defEl = createCardEl(defenses[i], 'field');
      defEl.classList.add('field-card', 'defense');
      defEl.style.removeProperty('--fan-angle');
      defEl.style.removeProperty('--fan-lift');
      pair.appendChild(defEl);
    } else {
      var ph = document.createElement('div');
      ph.className = 'card-placeholder';
      pair.appendChild(ph);
    }
    $field.appendChild(pair);
  }
}

// Size the field cards so every pair fits the table with no overlap: the
// geometry is layout.js's, the room and gaps are read from the live CSS.
function fitField() {
  if (!$field || state.field.attacks.length === 0) return;
  var cs = getComputedStyle($field);
  var availW = $field.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  var availH = $field.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  if (availW <= 0 || availH <= 0) return;
  var fit = fieldLayout(state.field.attacks.length, availW, availH, {
    maxW: parseFloat(cs.getPropertyValue('--fc-max')) || 76,
    minW: 34,
    gapX: parseFloat(cs.columnGap) || 0,
    gapY: parseFloat(cs.rowGap) || 0
  });
  $field.style.setProperty('--fc-w', fit.cardW + 'px');
  $field.style.setProperty('--field-cols', fit.perRow);
}

// ── Human hand ─────────────────────────────────────────────────────────────

// Display-order sort for the viewer's hand; the underlying hand array is
// never reordered. Persisted preference: durak_sort = 'none'|'suit'|'strength'.
function sortedHandForDisplay(hand) {
  var mode = (typeof localStorage !== 'undefined') ? localStorage.getItem('durak_sort') : null;
  if (mode !== 'suit' && mode !== 'strength') return hand;
  var copy = hand.slice();
  if (mode === 'suit') {
    copy.sort(function (a, b) {
      var sa = parseInt(a.suit), sb = parseInt(b.suit);
      if (sa !== sb) return sa - sb;
      return parseInt(a.value) - parseInt(b.value);
    });
  } else {
    copy.sort(function (a, b) {
      return cardStrength(a, state.trumpSuit) - cardStrength(b, state.trumpSuit);
    });
  }
  return copy;
}

function renderHumanHand() {
  $humanHand.innerHTML = '';
  if (state.phase === 'passDevice') return;
  var viewer = currentViewerSeat();
  var p = state.players[viewer];
  if (!p) return;
  var hand = sortedHandForDisplay(p.hand);
  var yourTurn = state.prioritySeat === viewer &&
                 (state.phase === 'playing' || state.phase === 'pileOn');
  // ☰ → Play Aids → Show playable cards; on unless switched off.
  var dimUnplayable = yourTurn && localStorage.getItem('durak_showPlayable') !== 'false';
  var sel = activeSelection();
  for (var i = 0; i < hand.length; i++) {
    var el = createCardEl(hand[i], 'hand');
    el.dataset.seat = viewer;
    if (dimUnplayable && !cardPlayable(viewer, hand[i])) el.classList.add('unplayable');
    if (sel && hand[i].id === sel.cardId) el.classList.add('selected');
    $humanHand.appendChild(el);
  }
  layHand();
}

// Size and fan the hand. On a phone held upright every card stays in view
// (shared/hand-fit.js); elsewhere style.css sets the size and a long hand scrolls.
function layHand() {
  if (!$humanHand) return;
  var maxW = Math.min(108, window.innerWidth * 0.26, $app.clientHeight * 0.14);
  var rows = fitHand($humanHand, '.card-btn', maxW);
  var cards = $humanHand.querySelectorAll('.card-btn');
  var N = cards.length;
  for (var j = 0; j < N; j++) {
    var offset = j - (N - 1) / 2;
    var spread = rows > 1 ? 0 : 6 / Math.max(N, 1);
    var angle = offset * spread;
    var lift = -Math.abs(offset) * spread;
    cards[j].style.setProperty('--fan-angle', angle.toFixed(2) + 'deg');
    cards[j].style.setProperty('--fan-lift', lift.toFixed(2) + 'px');
  }
  fitTouchAction($humanHand);
}

// ── Defense choice (selected card) ─────────────────────────────────────────

// The selection main.js set for a dual-purpose or multi-target defense card,
// while it still belongs to the seat on screen and that seat's turn.
function activeSelection() {
  var sel = state.selection;
  if (!sel || state.phase !== 'playing') return null;
  var viewer = currentViewerSeat();
  if (sel.seat !== viewer || state.prioritySeat !== viewer) return null;
  return sel;
}

function renderChoiceBar() {
  var sel = activeSelection();
  $choiceBar.classList.toggle('hidden', !sel);
  if (!sel) return;
  $btnChoiceTransfer.classList.toggle('hidden', !sel.transfer);
  $btnChoiceBeat.classList.toggle('hidden', sel.targets.length !== 1);
  $choiceHint.classList.toggle('hidden', sel.targets.length < 2);
}

// ── Action buttons ─────────────────────────────────────────────────────────

function updateActionButtons() {
  var viewer = currentViewerSeat();
  var hasPriority = state.prioritySeat === viewer &&
                    (state.phase === 'playing' || state.phase === 'pileOn');

  var fullyDefended = state.field.attacks.length > 0 &&
                      state.field.defenses.every(function (d) { return d !== null; });

  var canTake = hasPriority && state.phase === 'playing'
                && viewer === state.defenderSeat
                && state.field.attacks.length > 0;

  var canPass = hasPriority && state.phase === 'playing'
                && viewer !== state.defenderSeat
                && fullyDefended;

  var canDone = hasPriority && state.phase === 'pileOn';

  // A forced move plays itself (main.js), so its button would only be noise.
  if (hasPriority && forcedAction(viewer)) canTake = canPass = canDone = false;

  $btnTake.dataset.seat = viewer;
  $btnPass.dataset.seat = viewer;
  $btnDone.dataset.seat = viewer;

  $btnTake.classList.toggle('hidden', !canTake);
  $btnPass.classList.toggle('hidden', !canPass);
  $btnDone.classList.toggle('hidden', !canDone);

  if ($waitSpinner) {
    // Only while someone else is up — on your own turn it read as "wait".
    var waiting = !hasPriority && (state.phase === 'playing' || state.phase === 'pileOn');
    $waitSpinner.classList.toggle('hidden', !waiting);
  }

  if (window.$coachBanner) {
    var isCoach = localStorage.getItem('durak_coach') === 'true';
    if (isCoach && hasPriority && state.phase !== 'start' && state.phase !== 'gameover') {
      var move = getHardAiMove(viewer);
      if (move) {
        var text = t('coach.prefix') + ' ';
        var logText = '';
        if (move.action === 'pass') {
          text += t('coach.pass');
          logText = t('coach.pass');
        } else if (move.action === 'take') {
          text += t('coach.take');
          logText = t('coach.take');
        } else if (move.card) {
          var actName = move.action === 'transfer' ? t('coach.transfer') : (move.action === 'defend' ? t('coach.defend') : t('coach.play'));
          var isRed = (move.card.suit === 3 || move.card.suit === 4);
          var cText = cardText(move.card);
          var cSpan = `<span class="${isRed ? 'suit-red' : 'suit-black'}">${cText}</span>`;
          text += actName + ' ' + cSpan;
          logText = actName + ' ' + cText;
        }
        window.$coachBanner.innerHTML = text;
        window.$coachBanner.classList.remove('hidden');

        var lastLog = state.log[state.log.length - 1];
        if (!lastLog || lastLog.type !== 'coach_hint' || lastLog.text !== logText) {
          logEvent('coach_hint', { text: logText, seat: viewer });
        }
      } else {
        window.$coachBanner.classList.add('hidden');
      }
    } else {
      window.$coachBanner.classList.add('hidden');
    }
  }
}

// ── Status text ────────────────────────────────────────────────────────────

function getStatusText() {
  if (state.phase === 'start' || state.phase === 'gameover') return '';
  if (state.phase === 'paused') return t('status.paused');
  if (state.phase === 'passDevice') return t('status.passDevice');

  var viewer = currentViewerSeat();
  var priorityP = state.players[state.prioritySeat];
  var pName = priorityP ? priorityP.name : '';

  var forced = forcedAction(viewer);
  if (forced === 'take') return t('status.forcedTake');
  if (forced) return t('status.forcedPass');

  // Until the first card lands, say who leads and why (p1-57).
  var lead = state.openingLead;
  if (lead && state.phase === 'playing' && state.attacksThisGame === 0) {
    return leadText(lead.seat, lead.card, lead.seat === viewer);
  }

  var shutOut = shutOutOfThrowIn(viewer);
  var neighbours = shutOut && shutOut.map(function (s) { return state.players[s].name; });
  var defenderP = state.players[state.defenderSeat];
  var defenderName = defenderP ? defenderP.name : '';

  // Pile-on says who is taking — it used to need a second banner on the table.
  if (state.phase === 'pileOn') {
    if (state.prioritySeat === viewer) return t('status.pileOnSelf', defenderName);
    if (state.defenderSeat === viewer) return t('status.pileOnYouTake', pName);
    if (neighbours) return t('status.pileOnShutOut', defenderName, neighbours[0], neighbours[1]);
    return t('status.pileOnOther', pName, defenderName);
  }

  // 'playing'
  if (state.prioritySeat === viewer) {
    return yourTurnText(viewer);
  }
  if (!priorityP) return '';
  if (state.prioritySeat === state.defenderSeat) return t('status.defending', pName);
  if (neighbours && state.field.attacks.length > 0) {
    return t('status.throwInShutOut', defenderName, neighbours[0], neighbours[1]);
  }
  return t('status.attacking', pName);
}

// ── Main render ────────────────────────────────────────────────────────────

function updateHeader() {
  $statusDisplay.textContent = getStatusText();
  var thinking = state.phase === 'playing' || state.phase === 'pileOn';
  var priorityPlayer = state.players[state.prioritySeat];
  $statusDisplay.classList.toggle(
    'status-thinking',
    thinking && priorityPlayer && !priorityPlayer.isHuman
  );

  var viewer = currentViewerSeat();
  $statusDisplay.classList.remove('is-attack', 'is-defend', 'is-pile-on', 'is-wait');
  if (state.phase === 'pileOn') {
    $statusDisplay.classList.add('is-pile-on');
  } else if (state.phase === 'playing' && state.prioritySeat === viewer) {
    if (viewer === state.defenderSeat) {
      $statusDisplay.classList.add('is-defend');
    } else {
      $statusDisplay.classList.add('is-attack');
    }
  } else if (state.phase === 'playing') {
    $statusDisplay.classList.add('is-wait');
  }

  // Trump suit in header
  if ($trumpDisplay) {
    if (state.phase !== 'start' && state.trumpSuit) {
      var isRed = (state.trumpSuit === 3 || state.trumpSuit === 4);
      $trumpDisplay.className = 'trump-chip ' + (isRed ? 'suit-red' : 'suit-black');
      // Suit only (p1-24): the actual trump card is already face-up under the
      // deck in #trump-slot, so the header chip needn't repeat its value.
      $trumpDisplay.innerHTML = '<span class="trump-label"></span><span class="trump-suit"></span>';
      $trumpDisplay.firstChild.textContent = t('hud.trump');
      $trumpDisplay.lastChild.innerHTML = suitSvgForWatermark(state.trumpSuit);
      $trumpDisplay.lastChild.setAttribute('role', 'img');
      $trumpDisplay.lastChild.setAttribute('aria-label', suitName(state.trumpSuit));
    } else {
      $trumpDisplay.textContent = '';
      $trumpDisplay.className = '';
    }
  }

  if ($deckCount) {
    if (state.deck.length > 0) {
      $deckCount.textContent = state.deck.length;
      $deckCount.style.display = '';
    } else {
      $deckCount.textContent = '';
      $deckCount.style.display = 'none';
    }
  }
  if ($deckLabel) $deckLabel.classList.toggle('hidden', state.deck.length === 0 || state.phase === 'start');
}

function renderDeckZone() {
  if (!$deckStack || !$trumpSlot) return;
  $deckStack.innerHTML = '';
  $trumpSlot.innerHTML = '';

  if (state.deck.length > 0 && state.trumpCard) {
    var tEl = createCardEl(state.trumpCard, 'trump');
    tEl.style.removeProperty('--fan-angle');
    tEl.style.removeProperty('--fan-lift');
    $trumpSlot.appendChild(tEl);
  }

  // The trump card is already visually rendered separately. Subtract 1 to determine hidden cards.
  var hiddenCount = Math.max(0, state.deck.length - 1);
  var stackSize = Math.min(hiddenCount, 4);
  for (var i = 0; i < stackSize; i++) {
    var b = createCardBackEl('deck_back_' + i);
    var centeredY = (i - (stackSize - 1) / 2) * -2;
    var centeredX = (i - (stackSize - 1) / 2) * -1.5;
    b.style.top = centeredY + 'px';
    b.style.left = centeredX + 'px';
    b.style.removeProperty('--fan-angle');
    b.style.removeProperty('--fan-lift');
    $deckStack.appendChild(b);
  }
}

export function renderAll() {
  // FLIP First
  var flippedEls = [];
  var keys = Object.keys(cardPool);
  for (var i = 0; i < keys.length; i++) {
    var el = cardPool[keys[i]];
    if (el.parentElement) {
      el._flipRect = el.getBoundingClientRect();
      flippedEls.push(el);
    } else {
      el._flipRect = null;
    }
  }

  // Update State DOM
  updateHeader();
  renderOpponents();
  renderDeckZone();
  renderDiscard();
  renderField();
  renderHumanHand();
  renderChoiceBar();
  updateActionButtons();
  fitField();   // last: a taller hand leaves the table less room

  // FLIP Last & Invert — write delta to CSS vars so it composes with fan + scale
  for (var i = 0; i < flippedEls.length; i++) {
    var el = flippedEls[i];
    if (!el.parentElement) continue;
    var newRect = el.getBoundingClientRect();
    var oldRect = el._flipRect;
    if (oldRect && newRect) {
      var dx = oldRect.left - newRect.left;
      var dy = oldRect.top - newRect.top;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        el.style.transition = 'none';
        el.style.setProperty('--flip-dx', dx + 'px');
        el.style.setProperty('--flip-dy', dy + 'px');
        el._flipNeedsPlay = true;
      }
    }
  }

  // Force reflow
  document.body.offsetHeight;

  // FLIP Play — clear delta vars, let the transition animate back to 0
  for (var i = 0; i < flippedEls.length; i++) {
    var el = flippedEls[i];
    if (el._flipNeedsPlay) {
      el._flipNeedsPlay = false;
      el.classList.add('flip-animating');
      el.style.transition = '';
      el.style.setProperty('--flip-dx', '0px');
      el.style.setProperty('--flip-dy', '0px');

      (function(animEl) {
        // Declared, not inlined as a named expression: the fallback timer
        // below needs the name too (it threw "cleanup is not defined").
        function cleanup(e) {
          if (e.propertyName === 'transform') {
            animEl.classList.remove('flip-animating');
            animEl.style.removeProperty('--flip-dx');
            animEl.style.removeProperty('--flip-dy');
            animEl.removeEventListener('transitionend', cleanup);
          }
        }
        animEl.addEventListener('transitionend', cleanup);

        setTimeout(function() {
          animEl.classList.remove('flip-animating');
          animEl.style.removeProperty('--flip-dx');
          animEl.style.removeProperty('--flip-dy');
          animEl.removeEventListener('transitionend', cleanup);
        }, 350);
      })(el);
    }
  }
}

// ── Static chrome ───────────────────────────────────────────────────────────
// Re-labels everything that lives in index.html rather than in renderAll().
// Called at boot and whenever the language changes. Must never abort on a
// missing element (mirrors games/tysiacha/ui.js's localizeStatic).

const setText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
const setHTML = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };

export function localizeStatic() {
  if (typeof document === 'undefined') return;
  document.title = t('title');
  setText('game-title', t('title'));
  setText('start-title', t('title'));
  setText('start-subtitle', t('subtitle'));
  setText('start-rules-blurb', t('rulesBlurb'));
  setText('setup-mode-label', t('setup.modeLabel'));
  setText('setup-players-label', t('setup.playersLabel'));
  setText('setup-rules-label', t('setup.rulesLabel'));
  setText('mode-btn-ai', t('setup.mode.ai'));
  setText('mode-btn-hotseat', t('setup.mode.hotseat'));
  setText('btn-edit-names', t('setup.editNames'));
  setText('setup-perevodnoy-label', t('setup.perevodnoy'));
  setText('setup-first-transfer-label', t('setup.firstTransferAllow'));
  setText('btn-play', t('setup.play'));
  setText('btn-vr', t('setup.vr'));

  setText('btn-take', t('coach.take'));
  setText('btn-pass', t('coach.pass'));
  setText('btn-done', t('names.done'));

  setText('pass-device-title', t('passDevice.title'));
  setText('pass-device-hint', t('passDevice.hint'));

  setText('btn-choice-transfer', t('choice.transfer'));
  setText('btn-choice-beat', t('choice.beat'));
  setText('choice-hint', t('choice.pickTarget'));

  setText('btn-replay', t('gameover.playAgain'));
  setText('btn-change-setup', t('act.setup'));

  setText('names-title', t('names.title'));
  setText('btn-names-done', t('names.done'));
  setText('btn-names-reset', t('names.reset'));

  setText('log-title', t('act.log'));
  setText('rules-title', t('act.rules'));
  setHTML('rules-body', howToCards(t('howto.cards'), t('howto.faces')) + `<details class="all-rules"><summary>${t('howto.all')}</summary>${t('howto').map(([title, body]) => `<h3>${title}</h3>${body}`).join('')}</details>`);

  setText('deck-label', t('hud.deck'));
  setText('discard-label', t('hud.discard'));
}

// ── Overlays ───────────────────────────────────────────────────────────────

export function hideOverlays() {
  $startOverlay.classList.add('hidden');
  $gameoverOverlay.classList.add('hidden');
  if ($passDeviceOverlay) $passDeviceOverlay.classList.add('hidden');
  var namesOverlay = document.getElementById('names-overlay');
  if (namesOverlay) namesOverlay.classList.add('hidden');
}

function renderPlacements() {
  var $box = document.getElementById('gameover-placements');
  if (!$box) return;
  $box.innerHTML = '';
  var order = state.finishOrder || [];
  // Only render when every seat has a recorded finish (normal game end).
  if (state.players.length < 2 || order.length !== state.players.length) {
    $box.classList.add('hidden');
    return;
  }
  for (var i = 0; i < order.length; i++) {
    var p = state.players[order[i]];
    if (!p) continue;
    var row = document.createElement('div');
    row.className = 'placement-row';
    if (p.seat === 0) row.classList.add('is-you');
    // The durak is the one still holding cards; in a draw nobody is.
    var isDurak = !p.isOut;
    if (isDurak) row.classList.add('is-durak');

    var nameEl = document.createElement('span');
    var tight = state.players.length >= 5 && window.innerWidth < 420;
  nameEl.textContent = tight ? p.name.replace(/^Компьютер /, 'Комп ') : p.name;
    var rankEl = document.createElement('span');
    rankEl.className = 'placement-rank';
    rankEl.textContent = isDurak ? t('gameover.durak') : t('gameover.place', i + 1);

    row.appendChild(nameEl);
    row.appendChild(rankEl);
    $box.appendChild(row);
  }
  $box.classList.remove('hidden');
}

export function showGameOver(outcome, stats) {
  $winnerText.textContent = t('gameover.msg', outcome);
  if ($gameoverStats && stats) {
    $gameoverStats.textContent = t('gameover.record', stats.wins, stats.losses, stats.draws);
  }
  renderPlacements();
  $gameoverOverlay.classList.remove('hidden');
}

export function showPassDevice(name) {
  if (!$passDeviceOverlay) return;
  $passDeviceName.textContent = name;
  $passDeviceOverlay.classList.remove('hidden');
}

export function hidePassDevice() {
  if ($passDeviceOverlay) $passDeviceOverlay.classList.add('hidden');
}

