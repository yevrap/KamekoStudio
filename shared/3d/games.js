// The games you can open from the town. `at` says where each one is: a house or a card
// table in town.js.
// `over` games open in a layer over the town; the others are a page of their own. Colors are the ones on the arcade's home page.

const number = key => Number(localStorage.getItem(key)) || 0;
const best = (key, before, after = '') => () => number(key) > 0 ? before + number(key) + after : '';

export const GAMES = [
    { slug: 'river-run', at: 'lane house', name: 'River Run', emoji: '🌊', color: '#2979ff', best: best('riverRunHighScore', 'Best: ', ' points') },
    { slug: 'hidden-object', at: 'porch neighbor', name: 'Hidden Object', emoji: '🔍', color: '#9c27b0' },
    { slug: 'astro-salon', at: 'corner house', name: 'Astro Salon', emoji: '🔮', color: '#6d5bd0', best: best('astroSalon_bestStars', 'Best: ', ' ⭐') },
    { slug: 'keypad-quest', at: 'square west', name: 'Keypad Quest', emoji: '⌨️', color: '#00c853', best: best('keypadQuestHighWave', 'Best: wave ') },
    { slug: 'maze-warden', at: 'square north west', name: 'Maze Warden', emoji: '🗼', color: '#2fe6ff', best: best('mazeWarden_bestWave', 'Best: wave ') },
    { slug: 'pachinko-bazaar', at: 'square north', name: 'Pachinko Bazaar', emoji: '🧿', color: '#e040fb', best: best('bestScore_pachinkoBazaar', 'Best: ', ' points') },
    { slug: 'materials-run', at: 'square east', name: 'Materials Run', emoji: '🏃', color: '#f44336', best: best('gridGameTopScoreScore', 'Best: ') },
    { slug: 'black-hole-in-one', at: 'hill west', name: 'Black Hole in One', emoji: '⚫', color: '#ff9a5c', best: bestRound },
    { slug: 'durak', at: 'left table', name: 'Durak', emoji: '🃏', color: '#e53935', best: best('durak_wins', 'Wins: '), over: true },
    { slug: 'tysiacha', at: 'right table', name: '1000', emoji: '🎴', color: '#ffd54f', best: best('tysiachaHighScore', 'Best: ', ' points'), over: true },
    { slug: 'lab', at: 'hill east', name: 'The Lab', emoji: '🧪', color: '#ffffff', url: 'drafts/', verb: 'Open' }
].map(game => ({ url: `games/${game.slug}/`, verb: 'Play', best: () => '', ...game }));

// A golf round against par: 0 and below count, and are better.
function bestRound() {
    const saved = localStorage.getItem('blackHoleInOne_bestRound');
    if (saved === null) return '';
    const n = Number(saved);
    return 'Best round: ' + (n === 0 ? 'even par' : n > 0 ? `${n} over par` : `${-n} under par`);
}
