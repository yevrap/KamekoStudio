// stats-card.js — your profile as a picture to share, drawn here on the device. Nothing is sent
// anywhere: what happens to the picture is up to whoever asked for it.
import { timeText } from './stats.js';
import { collection, faceSvg } from './medals.js';

const W = 1080, H = 1350, EDGE = 72;
const INK = '#f1edff', SOFT = '#b9aee0';

const load = src => new Promise((done, failed) => {
  const img = new Image();
  img.onload = () => done(img);
  img.onerror = failed;
  img.src = src;
});
const drawn = svg => load('data:image/svg+xml,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" ')));
const cover = slug => load(new URL(`covers/${slug}.svg`, import.meta.url).href);

/** what: profile() from stats.js. Resolves to a PNG. */
export async function drawCard(what) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  await document.fonts.load('700 40px Inter').catch(() => {});
  const games = what.games.slice(0, 3);
  const medals = collection().filter(m => m.grade).sort((a, b) => b.when - a.when).slice(0, 6);
  const [covers, coins] = await Promise.all([Promise.all(games.map(x => cover(x.slug))), Promise.all(medals.map(m => drawn(faceSvg(m))))]);

  const write = (text, x, y, size, color = INK, weight = 700, room = W - EDGE - x) => {
    g.font = `${weight} ${size}px Inter, system-ui, sans-serif`;
    while (g.measureText(text).width > room && size > 20) g.font = `${weight} ${size -= 2}px Inter, system-ui, sans-serif`;
    g.fillStyle = color;
    g.fillText(text, x, y);
  };
  const box = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0e0b2b');
  sky.addColorStop(0.55, '#21164f');
  sky.addColorStop(1, '#4a3390');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  write('Vibe Arcade', EDGE, 118, 40, '#6ff5d0');
  write(what.name || 'Player', EDGE, 210, 84);

  const third = (W - EDGE * 2) / 3;
  [[timeText(what.total), 'played'], [`${what.games.length} of ${what.ofGames}`, 'games played'], [String(what.medals), what.medals === 1 ? 'medal' : 'medals']].forEach(([big, small], i) => {
    write(big, EDGE + third * i, 330, 56, INK, 700, third - 24);
    write(small, EDGE + third * i, 376, 32, SOFT, 500);
  });

  games.forEach((game, i) => {
    const y = 440 + i * 212;
    g.fillStyle = '#33246f';
    box(EDGE, y, W - EDGE * 2, 188, 28);
    g.fill();
    g.save();
    box(EDGE, y, 250, 188, 28);
    g.clip();
    g.drawImage(covers[i], EDGE, y, 250.7, 188);
    g.restore();
    write(game.name, EDGE + 284, y + 66, 42);
    const rows = [...game.seconds ? [timeText(game.seconds)] : [], ...game.rows.slice(0, 2).map(([label, text]) => `${label}: ${text}`)];
    write(rows.join('  ·  '), EDGE + 284, y + 124, 32, SOFT, 500, W - EDGE * 2 - 312);
  });

  coins.forEach((coin, i) => g.drawImage(coin, EDGE + i * 160, 1104, 136, 136));
  write('yevrap.github.io/KamekoStudio', EDGE, H - 44, 28, SOFT, 500);
  return new Promise((done, failed) => canvas.toBlob(blob => blob ? done(blob) : failed(new Error('no picture')), 'image/png'));
}
