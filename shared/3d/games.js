// The games you can open from the town. `at` says where each one is: a cabinet or a
// card table in town.js.
// `over` games open in a layer over the town; the others are a page of their own. Colors are the ones on the arcade's home page.

const number = key => Number(localStorage.getItem(key)) || 0;
const best = (key, before, after = '') => () => number(key) > 0 ? before + number(key) + after : '';

export const GAMES = [
    { slug: 'river-run', at: 'front 3', name: 'River Run', emoji: '🌊', color: '#2979ff', best: best('riverRunHighScore', 'Best: ', ' points') },
    { slug: 'hidden-object', at: 'front 6', name: 'Hidden Object', emoji: '🔍', color: '#9c27b0' },
    { slug: 'astro-salon', at: 'back 6', name: 'Astro Salon', emoji: '🔮', color: '#6d5bd0', best: best('astroSalon_bestStars', 'Best: ', ' ⭐') },
    { slug: 'keypad-quest', at: 'front 1', name: 'Keypad Quest', emoji: '⌨️', color: '#00c853', best: best('keypadQuestHighWave', 'Best: wave ') },
    { slug: 'maze-warden', at: 'back 2', name: 'Maze Warden', emoji: '🗼', color: '#2fe6ff', best: best('mazeWarden_bestWave', 'Best: wave ') },
    { slug: 'pachinko-bazaar', at: 'back 5', name: 'Pachinko Bazaar', emoji: '🧿', color: '#e040fb', best: best('bestScore_pachinkoBazaar', 'Best: ', ' points') },
    { slug: 'materials-run', at: 'front 4', name: 'Materials Run', emoji: '🏃', color: '#f44336', best: best('gridGameTopScoreScore', 'Best: ') },
    { slug: 'black-hole-in-one', at: 'back 1', name: 'Black Hole in One', emoji: '⚫', color: '#ff9a5c', best: bestRound },
    { slug: 'line-up', at: 'front 2', name: 'Line Up', emoji: '🔷', color: '#7a63c9', best: best('lineUp_level', 'Level ') },
    { slug: 'drop-merge', at: 'front 5', name: 'Drop & Merge', emoji: '🟡', color: '#ffb347', best: best('dropMerge_made', 'Biggest made: ') },
    { slug: 'block-fall', at: 'back 3', name: 'Block Fall', emoji: '🧱', color: '#6fd6a8', best: best('blockFall_rows', 'Cleared: ') },
    { slug: 'lamplighter', at: 'back 7', name: 'Lamplighter', emoji: '🏮', color: '#ff9a4d', best: placesLit },
    { slug: 'durak', at: 'left table', name: 'Durak', emoji: '🃏', color: '#e53935', best: best('durak_wins', 'Wins: '), over: true },
    { slug: 'tysiacha', at: 'right table', name: '1000', emoji: '🎴', color: '#ffd54f', best: best('tysiachaHighScore', 'Best: ', ' points'), over: true },
    { slug: 'lab', at: 'back 4', name: 'The Lab', emoji: '🧪', color: '#ffffff', url: 'drafts/', cover: null, verb: 'Go to', lab: true }
].map(game => ({ url: `games/${game.slug}/`, cover: `shared/covers/${game.slug}.svg`, verb: 'Play', best: () => '', ...game }));

function placesLit() {
    try {
        const n = Object.keys(JSON.parse(localStorage.getItem('lamplighter_best')) || {}).length;
        return n ? `Places lit: ${n} of 6` : '';
    } catch { return ''; }
}

// A golf round against par: 0 and below count, and are better.
function bestRound() {
    const saved = localStorage.getItem('blackHoleInOne_bestRound');
    if (saved === null) return '';
    const n = Number(saved);
    return 'Best round: ' + (n === 0 ? 'even par' : n > 0 ? `${n} over par` : `${-n} under par`);
}
