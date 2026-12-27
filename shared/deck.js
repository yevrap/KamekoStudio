// ═══════════════════════════════════════════════════════════════════════════
// DECK — the arcade's playing cards, drawn as SVG text. No page code, so the
// 3D town can draw its cards from it too. Durak, Tysiacha and the town share it.
//
// AI-made stand-ins until Yevster draws the deck (docs/planning/art-direction.md).
// Suit pips and ranks take the card's text color; the pictures bring their own.
// ═══════════════════════════════════════════════════════════════════════════

const LINE = '#3a1030';
const OUTLINE = `stroke="${LINE}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;

// Each pip is about 40 across, centered on 0,0.
export const PIPS = {
  spades:   'M0,-20 C8,-11 20,-3 20,7 C20,16 9,18 4,11 L8,21 L-8,21 L-4,11 C-9,18 -20,16 -20,7 C-20,-3 -8,-11 0,-20Z',
  clubs:    'M-4,9 C-9,17 -21,14 -21,4 C-21,-4 -14,-7 -9,-5 C-14,-12 -8,-21 0,-21 C8,-21 14,-12 9,-5 C14,-7 21,-4 21,4 C21,14 9,17 4,9 L8,21 L-8,21Z',
  diamonds: 'M0,-21 L15,0 L0,21 L-15,0Z',
  hearts:   'M0,19 C-8,10 -20,2 -20,-8 C-20,-17 -8,-21 0,-11 C8,-21 20,-17 20,-8 C20,2 8,10 0,19Z',
};

// Where the pips of a number card sit, on a 100 × 140 card.
const L = 37, M = 50, R = 63;
const LAYOUT = {
  6:  [[L, 39], [R, 39], [L, 70], [R, 70], [L, 101], [R, 101]],
  7:  [[L, 39], [R, 39], [M, 54.5], [L, 70], [R, 70], [L, 101], [R, 101]],
  8:  [[L, 39], [R, 39], [M, 54.5], [L, 70], [R, 70], [M, 85.5], [L, 101], [R, 101]],
  9:  [[L, 38], [R, 38], [L, 59.3], [R, 59.3], [M, 70], [L, 80.7], [R, 80.7], [L, 102], [R, 102]],
  10: [[L, 38], [R, 38], [M, 48.7], [L, 59.3], [R, 59.3], [L, 80.7], [R, 80.7], [M, 91.3], [L, 102], [R, 102]],
};

// What the jack, queen and king of each suit wear: robe, trim, hair, skin, backdrop.
const DRESS = {
  hearts:   ['#ff5570', '#ffd166', '#9c4a2e', '#ffd2ad', '#ffd9cf'],
  diamonds: ['#ff9a4d', '#2a9d9a', '#e8b04c', '#ffdcbd', '#ffe6bf'],
  clubs:    ['#2a9d9a', '#ffb074', '#4a2a3a', '#d99a6c', '#cdeee6'],
  spades:   ['#5b3fa8', '#6ff5d0', '#2b1a59', '#f3c29a', '#ddd2f7'],
};

function pip(suit, x, y, size) {
  const flip = y > 70 ? ' rotate(180)' : '';
  return `<path transform="translate(${x} ${y})${flip} scale(${size})" d="${PIPS[suit]}" fill="currentColor"/>`;
}

function corner(suit, label) {
  return `<text x="${label.length > 1 ? 4 : 7}" y="27" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="26" letter-spacing="-2" fill="currentColor">${label}</text>` +
    `<path transform="translate(16 43) scale(.4)" d="${PIPS[suit]}" fill="currentColor"/>`;
}

const path = (d, fill, more = OUTLINE) => `<path d="${d}" fill="${fill}" ${more}/>`;

// The panel keeps the pips apart from the ones in the corners.
function numbers(suit, rank) {
  return '<rect x="26" y="26" width="48" height="88" rx="9" fill="#ffe3b8" opacity=".55"/>' +
    LAYOUT[rank].map(([x, y]) => pip(suit, x, y, rank > 8 ? 0.37 : 0.43)).join('');
}

// Someone from the chest up, filling the lower part of the card.
function portrait(rank, suit) {
  const [robe, trim, hair, skin, wall] = DRESS[suit];
  const eyes = `<circle cx="47" cy="65" r="2.1" fill="${LINE}"/><circle cx="62" cy="65" r="2.1" fill="${LINE}"/>`;
  const smile = `<path d="M50.5,74 Q54.5,77.5 58.5,74" fill="none" stroke="${LINE}" stroke-width="2" stroke-linecap="round"/>`;
  const crown = path('M35,48 L31,22 L43,33 L54.5,16 L66,33 L78,22 L74,48Z', trim) +
    `<circle cx="54.5" cy="39" r="3.2" fill="${robe}"/><circle cx="43" cy="41" r="2" fill="${robe}"/><circle cx="66" cy="41" r="2" fill="${robe}"/>`;
  const body = path('M9,142 C9,106 28,95 54.5,95 C81,95 96,106 96,142Z', robe) +
    path('M41,95 L54.5,114 L68,95 L63,86 L46,86Z', skin) +
    path('M37,96 L54.5,121 L72,96 L79,101 L54.5,136 L30,101Z', trim);
  const face = path('M36,58 C36,40 73,40 73,58 C73,76 65,87 54.5,87 C44,87 36,76 36,58Z', skin);
  let figure;
  if (rank === 'queen') {
    figure = path('M30,60 C27,34 82,34 79,60 C80,84 88,92 86,110 C74,116 35,116 23,110 C21,92 29,84 30,60Z', hair) + body + face +
      path('M35,60 C37,46 48,44 56,46 C52,54 44,58 35,60Z M74,60 C73,50 66,46 56,46 C60,54 66,58 74,60Z', hair) +
      eyes + smile + `<circle cx="42.5" cy="71" r="3" fill="#ff5570" opacity=".45"/><circle cx="66.5" cy="71" r="3" fill="#ff5570" opacity=".45"/>` + crown;
  } else if (rank === 'king') {
    figure = body + face + path('M35,62 C39,68 45,68 54.5,69 C64,68 70,68 74,62 C76,86 68,103 54.5,103 C41,103 33,86 35,62Z', hair) +
      `<path d="M49,76 Q54.5,80 60,76" fill="none" stroke="${skin}" stroke-width="2.6" stroke-linecap="round"/>` +
      eyes + path('M42,59 L50,58 M59,58 L67,59', 'none', `stroke="${LINE}" stroke-width="2.2" stroke-linecap="round"`) + crown;
  } else {
    figure = path('M33,58 C30,38 79,38 76,58 C78,70 77,78 75,82 L34,82 C32,78 31,70 33,58Z', hair) + body + face + eyes + smile +
      path('M35,57 C40,51 48,51 54,53 C62,51 70,52 74,57 L74,48 L35,48Z', hair) +
      path('M29,50 C28,32 42,25 58,27 C74,29 82,38 81,50 C66,44 44,44 29,50Z', robe) +
      path('M70,34 C78,16 90,12 95,15 C95,27 86,38 74,41Z', trim);
  }
  return `<path d="M9,142 L9,72 C9,34 30,10 54.5,10 C80,10 96,34 96,72 L96,142Z" fill="${wall}"/>` + figure;
}

function ace(suit) {
  const rays = Array.from({ length: 12 }, (_, i) =>
    `<path transform="translate(50 74) rotate(${i * 30})" d="M0,-42 L3.5,-34 L0,-30 L-3.5,-34Z" fill="#ffb074"/>`).join('');
  return rays + `<circle cx="50" cy="74" r="28" fill="#ffe3b8"/>` +
    `<path transform="translate(50 74) scale(1.05)" d="${PIPS[suit]}" fill="currentColor"/>`;
}

// suit: a key of PIPS. rank: 6 to 10, 'jack', 'queen', 'king' or 'ace'. label: what the corner says.
export function faceSvg(suit, rank, label) {
  const picture = rank === 'ace' ? ace(suit)
    : LAYOUT[rank] ? numbers(suit, rank)
    : portrait(rank, suit);
  const portraitCard = rank !== 'ace' && !LAYOUT[rank];
  // A portrait runs off the bottom edge, so only the top corner is marked.
  const other = portraitCard ? '' : `<g transform="rotate(180 50 70)">${corner(suit, label)}</g>`;
  const halo = portraitCard ? `<path d="M0,0 H34 C36,20 30,56 0,56Z" fill="#fff6e6"/>` : '';
  return `<svg width="100%" height="100%" viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg">${picture}${halo}${corner(suit, label)}${other}</svg>`;
}

const BACKS = {
  rose: ['#ff5570', '#9c2850', '#ffd166'],
  teal: ['#2a9d9a', '#17616a', '#ffb074'],
};

export function backSvg(color = 'rose') {
  const [main, dark, star] = BACKS[color];
  let shapes = '';
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 5; col++) {
      const x = 18 + col * 16, y = 19 + row * 17;
      shapes += `<path d="M${x},${y - 7} l5.5,7 l-5.5,7 l-5.5,-7Z" fill="${dark}"/>`;
    }
  }
  const points = Array.from({ length: 16 }, (_, i) => {
    const r = i % 2 ? 12 : 20, a = i * Math.PI / 8;
    return `${(50 + r * Math.sin(a)).toFixed(1)},${(70 - r * Math.cos(a)).toFixed(1)}`;
  }).join(' ');
  return `<svg width="100%" height="100%" viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg">` +
    `<rect width="100" height="140" fill="#ffe3b8"/><rect x="7" y="7" width="86" height="126" rx="6" fill="${main}" ${OUTLINE}/>${shapes}` +
    `<circle cx="50" cy="70" r="25" fill="${main}"/><polygon points="${points}" fill="${star}" ${OUTLINE}/><circle cx="50" cy="70" r="5" fill="${LINE}"/></svg>`;
}
