// e2e.mjs — browser end-to-end tests for core interactive flows.
//
// Complements smoke.mjs (which only checks page load): drives real clicks in
// headless Chrome and asserts game behavior. Started as the regression suite
// for the July 2026 autoplay fixes; grow it per-flow as bugs teach us where
// coverage is missing.
//
// Run:  npm run e2e        (needs `npm install` once, and Google Chrome)
// Override the browser binary with CHROME_PATH if Chrome lives elsewhere.

import http from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2'
};

function startServer() {
  const server = http.createServer(async (req, res) => {
    try {
      let urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (urlPath.endsWith('/')) urlPath += 'index.html';
      const filePath = path.join(ROOT, urlPath);
      if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      const data = await fs.readFile(filePath);
      const type = MIME[path.extname(filePath)] || 'application/octet-stream';
      // Seeking in a song needs byte ranges, which GitHub Pages serves too.
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
      if (range) {
        const start = Number(range[1]);
        const end = range[2] ? Number(range[2]) : data.length - 1;
        res.writeHead(206, {
          'Content-Type': type, 'Accept-Ranges': 'bytes',
          'Content-Range': `bytes ${start}-${end}/${data.length}`
        });
        res.end(data.subarray(start, end + 1));
        return;
      }
      res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes' });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end('not found');
    }
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

function findChrome() {
  return process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

// A tab of the ☰ menu, by its id: game, settings or music.
// Outside a game it is all one page.
async function menuTab(page, id) {
  if (!await page.$eval('#settings-tabs', t => t.hidden)) await page.click('#settings-tab-' + id);
  await sleep(100);
}

// Click the action button inside a registered watch section, on the Music tab
// ("▶ Watch" when idle, the way to take over while watching).
async function clickWatchSectionButton(page, gamePrefix) {
  await page.click('#settings-hamburger-btn');
  await sleep(400);
  await menuTab(page, 'music');
  const clicked = await page.evaluate(prefix => {
    const section = document.getElementById('game-settings-' + prefix + '-watch');
    if (!section) return 'no-section';
    const btn = [...section.querySelectorAll('button')]
      .find(b => /Watch|Steer it myself/.test(b.textContent));
    if (!btn) return 'no-button';
    const label = btn.textContent.trim();
    btn.click();
    return label;
  }, gamePrefix);
  await sleep(400);
  return clicked;
}

const server = await startServer();
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await puppeteer.launch({ executablePath: findChrome(), headless: 'new' });

let failures = 0;
const results = [];

// `npm run e2e -- keypad` runs only the tests whose name contains "keypad".
const only = process.argv[2];

async function test(name, fn) {
  if (only && !name.includes(only)) return;
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', err => pageErrors.push(String(err && err.message || err)));
  try {
    await fn(page, pageErrors);
    if (pageErrors.length) throw new Error('uncaught page error(s): ' + pageErrors.join(' | '));
    results.push('✓ ' + name);
    console.log('✓ ' + name);
  } catch (err) {
    failures++;
    results.push('✗ ' + name + ' — ' + err.message);
    console.error('✗ ' + name + '\n    ' + err.message);
  } finally {
    await page.close().catch(() => {});
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// ── Shared chrome: the menu button and the way home (p1-37) ─────────────────

// Each page with the step that takes it past its opening card, so the top bar
// is judged where people actually play.
const CHROME_PAGES = {
  '/': null,
  '/3d.html': '#enter',
  '/games/hidden-object/': '#startGameButton',
  '/games/keypad-quest/': '#btn-play',
  '/games/river-run/': '#start-button',
  '/games/materials-run/': '#start-survival-button',
  '/games/durak/': '#btn-play',
  '/games/tysiacha/': null,
  '/games/astro-salon/': '#btn-start',
  '/games/pachinko-bazaar/': '#btn-start',
  '/games/black-hole-in-one/': null,
  '/games/maze-warden/': null,
  '/games/line-up/': null,
  '/games/drop-merge/': null,
  '/games/block-fall/': null,
  '/games/lamplighter/': '#play'
};

// Text and controls under the ☰ button, or under Back while it is there. `bare` also hides the opening cards,
// to reach the top bar behind them.
const underMenuButton = (page, bare) => page.evaluate(hideCards => {
  const style = document.createElement('style');
  if (hideCards) style.textContent = '.overlay, #howto { display: none !important; }';
  document.head.appendChild(style);
  const hits = new Set();
  const buttons = ['settings-hamburger-btn', 'ks-back'].map(id => document.getElementById(id)).filter(b => b && b.checkVisibility());
  const check = (r, el, name) => { for (const b of buttons) checkOne(b, b.getBoundingClientRect(), r, el, name); };
  const checkOne = (menu, m, r, el, name) => {
    const left = Math.max(r.left, m.left), right = Math.min(r.right, m.right);
    const top = Math.max(r.top, m.top), bottom = Math.min(r.bottom, m.bottom);
    if (right - left < 1 || bottom - top < 1) return;
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
    // What shows there without the button? Skip things a card already hides.
    menu.style.display = 'none';
    const front = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
    menu.style.display = '';
    const ignoresTaps = getComputedStyle(el).pointerEvents === 'none';
    if (ignoresTaps || (front && (el.contains(front) || front.contains(el)))) hits.add(name);
  };
  const skip = 'script, style, #settings-overlay, #settings-hamburger-btn, #ks-back';
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.data.trim() || node.parentElement.closest(skip)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) check(r, node.parentElement, node.data.trim());
  }
  for (const el of document.querySelectorAll('button, a, input, select')) {
    if (!el.closest(skip)) check(el.getBoundingClientRect(), el, '#' + el.id + ' ' + el.textContent.trim());
  }
  style.remove();
  return [...hits];
}, bare);

for (const [pagePath, start] of Object.entries(CHROME_PAGES)) {
  await test('chrome at 390px: ' + pagePath + ' — nothing under the menu button, Home in view (p1-37)', async page => {
    await page.setViewport({ width: 390, height: 844 });
    await page.goto(base + pagePath, { waitUntil: 'load' });
    await sleep(400);
    const covered = await underMenuButton(page, false);
    if (start) {
      await page.evaluate(sel => document.querySelector(sel).click(), start);
      await sleep(400);
    }
    covered.push(...await underMenuButton(page, false), ...await underMenuButton(page, true));
    if (pagePath === '/') {
      await page.evaluate(() => window.scrollTo(0, 500));
      covered.push(...await underMenuButton(page, false));
    }
    assert(!covered.length, 'under the menu button: ' + covered.join(' | '));

    await page.evaluate(() => document.getElementById('settings-hamburger-btn').click());
    await sleep(400);
    const home = await page.evaluate(() => {
      const link = document.getElementById('settings-home-link');
      if (!link) return null;
      const r = link.getBoundingClientRect();
      return { path: new URL(link.href).pathname, inView: r.top >= 0 && r.bottom <= innerHeight, height: r.height };
    });
    if (pagePath === '/') {
      assert(home === null, 'the arcade home should not offer Home');
    } else {
      assert(home && home.inView && home.height >= 44 && home.path === '/index.html',
        'Home should be in view when the drawer opens: ' + JSON.stringify(home));
    }
  });
}

await test('no page is wider than a phone, also while you type your name (p1-105)', async page => {
  for (const width of [320, 375, 393]) {
    await page.setViewport({ width, height: 760, isMobile: true, hasTouch: true });
    for (const pagePath of [...Object.keys(CHROME_PAGES), '/stats.html', '/medals.html', '/prizes.html', '/season.html', '/drafts/']) {
      await page.goto(base + pagePath, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#settings-hamburger-btn');
      if (pagePath === '/stats.html') await page.tap('#rename');
      const wide = await page.evaluate(() => document.documentElement.scrollWidth);
      assert(wide <= width, pagePath + ' is ' + wide + ' wide on a ' + width + ' phone');
    }
  }
});

await test('holding a finger on a button or a board cancels the touch, and a text box keeps it (p1-106)', async page => {
  await page.setViewport({ width: 390, height: 780, isMobile: true, hasTouch: true });
  // What an iPhone goes by: was the touch cancelled?
  const hold = async selector => {
    await page.evaluate(() => { window.cancelled = null; addEventListener('touchstart', e => { window.cancelled = e.defaultPrevented; }, { once: true }); });
    const at = await page.$eval(selector, el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const finger = await page.touchscreen.touchStart(...at);
    await sleep(100);
    const seen = await page.evaluate(sel => ({ cancelled: window.cancelled, down: document.querySelector(sel).closest('[data-hold]')?.dataset.hold }), selector);
    await finger.end();
    return { ...seen, after: await page.$eval(selector, el => el.closest('[data-hold]')?.dataset.hold) };
  };
  const boards = {
    '/3d.html': ['#jump', '#town'],
    '/games/line-up/': ['#board'], '/games/drop-merge/': ['#board'], '/games/block-fall/': ['#board'],
    '/games/maze-warden/': ['#board'],
    '/games/river-run/': ['#btn-left', '#btn-fire', '#btn-right', '#game-container canvas'],
    '/games/keypad-quest/': ['.t9-key'],
    '/games/hidden-object/': ['#gameCanvas'],
    '/games/materials-run/': ['#game-grid .cell'],
    '/games/pachinko-bazaar/': ['#board'],
    '/games/lamplighter/': ['#table']
  };
  for (const [pagePath, selectors] of Object.entries(boards)) {
    await page.goto(base + pagePath, { waitUntil: 'load' });
    if (pagePath === '/3d.html') await page.waitForSelector('#jump:not([hidden])');
    else if (pagePath === '/games/maze-warden/') await page.click('#howtoCloseBtn');
    else if (CHROME_PAGES[pagePath]) await page.click(CHROME_PAGES[pagePath]);
    await sleep(500);
    for (const selector of selectors) {
      const seen = await hold(selector);
      assert(seen.cancelled && seen.down === 'down' && seen.after === '', pagePath + ' ' + selector + ': ' + JSON.stringify(seen));
    }
  }
  await page.goto(base + '/stats.html', { waitUntil: 'load' });
  await page.tap('#rename');
  assert((await hold('#newName')).cancelled === false, 'the name box lost its touch');
});

await test('menu: the icon sits in the middle of its button, ✕ takes its place, and Escape closes it (p1-80)', async page => {
  await page.setViewport({ width: 390, height: 844 });
  const middle = sel => page.evaluate(s => {
    const r = document.querySelector(s).getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width };
  }, sel);
  const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // River Run's own font and button styles are the ones that pushed the old ☰ off center.
  for (const pagePath of ['/games/river-run/', '/games/durak/', '/']) {
    await page.goto(base + pagePath, { waitUntil: 'load' });
    await page.waitForSelector('#settings-hamburger-btn');
    await sleep(300);
    const button = await middle('#settings-hamburger-btn');
    const lines = await middle('#settings-hamburger-btn svg');
    assert(button.w >= 44 && apart(button, lines) < 1, pagePath + ' the icon is off center: ' + JSON.stringify([button, lines]));
    await page.click('#settings-hamburger-btn');
    await sleep(400);
    const close = await middle('#settings-close-btn');
    assert(apart(button, close) < 8, pagePath + ' the close button should sit where ☰ was: ' + JSON.stringify([button, close]));
    assert(apart(close, await middle('#settings-close-btn svg')) < 1, pagePath + ' the close icon is off center');
    await page.keyboard.press('Escape');
    await sleep(400);
    assert(await page.evaluate(() => getComputedStyle(document.getElementById('settings-overlay')).display) === 'none',
      pagePath + ' Escape should close the menu');
  }
  const button = await page.goto(base + '/games/river-run/').then(() => middle('#settings-hamburger-btn'));
  const sound = await middle('#mute-toggle');
  assert(Math.abs(button.y - sound.y) < 1 && Math.abs(button.x - (390 - sound.x)) < 1,
    'River Run: ☰ and the sound button should mirror each other: ' + JSON.stringify([button, sound]));
});

// ── Keypad Quest ─────────────────────────────────────────────────────────────

const KQ = base + '/games/keypad-quest/';
const kqState = page => page.evaluate(async () => {
  const { state } = await import('/games/keypad-quest/state.js');
  return {
    gameState: state.gameState, mode: state.inputMode,
    t9buf: state.t9buf, kiLen: (document.getElementById('keyboard-input') || { value: '' }).value.length,
    score: state.score, towers: state.towers.length, wave: state.wave
  };
});

// ── Materials Run ────────────────────────────────────────────────────────────

const MR = base + '/games/materials-run/';
const mrState = page => page.evaluate(async () => {
  const { state } = await import('/games/materials-run/state.js');
  const { gameState, score, clock, cols, rows, playerPos, bullets, activePins } = state;
  return { gameState, score, clock, cols, rows, x: playerPos.x, y: playerPos.y, bullets: bullets.length,
    pin: activePins.length ? { x: activePins[0].x, y: activePins[0].y } : null };
});

await test('maze-warden: a board at rest is still, the best wave shows, and the sound switch works (p1-74, p1-76)', async page => {
  await page.evaluateOnNewDocument(() => {
    window.sounds = 0;
    const start = AudioScheduledSourceNode.prototype.start;
    AudioScheduledSourceNode.prototype.start = function (...args) { window.sounds++; return start.apply(this, args); };
    if (!localStorage.getItem('mazeWarden_bestWave')) localStorage.setItem('mazeWarden_bestWave', '2');
  });
  await page.goto(base + '/games/maze-warden/', { waitUntil: 'load' });
  await page.click('#howtoCloseBtn');
  await page.evaluate(async () => {
    window.mw = await import('/games/maze-warden/gameplay.js');
    window.mwState = (await import('/games/maze-warden/state.js')).state;
    mwState.gold = 1000;
    mw.placeTower(2, 5, 'spire'); mw.placeTower(3, 5, 'prism'); mw.placeTower(5, 5, 'volt');
  });
  await sleep(300);
  const picture = () => page.evaluate(() => document.getElementById('board').toDataURL());
  const a = await picture();
  await sleep(500);
  assert(await picture() === a, 'something moved on a board at rest');
  assert((await page.$eval('#startWaveBtn', b => b.textContent)).includes('Best 2'), 'the best wave is not on the button');

  const boardTop = () => page.$eval('#board', b => b.getBoundingClientRect().top);
  const top = await boardTop();
  await page.evaluate(() => { mwState.wave = 3; window.sounds = 0; });
  await page.click('#startWaveBtn');
  await sleep(200);
  assert(await boardTop() === top, 'the board jumped when the wave started');
  assert(await page.evaluate(() => window.sounds) > 0, 'the wave started without a sound');
  assert(await page.evaluate(() => localStorage.getItem('mazeWarden_bestWave')) === '3', 'the wave reached was not saved');
  await page.evaluate(() => mw.triggerGameOver());
  assert(/New best.*wave 2/.test(await page.$eval('#goBest', p => p.textContent)), 'no new best on the end screen');

  await page.evaluate(() => { document.getElementById('restartBtn').click(); window.KamekoSettings.openDrawer(); });
  await sleep(400);
  await page.evaluate(() => {
    document.getElementById('mw-sound-toggle').click();
    window.KamekoSettings.closeDrawer();
    window.sounds = 0;
    mw.startWave();
  });
  await sleep(200);
  assert(await page.evaluate(() => window.sounds) === 0, 'muted, but still making sounds');
  assert(await page.evaluate(() => localStorage.getItem('mazeWarden_muted')) === 'true', 'the switch was not saved');
});

await test('maze-warden: towers go up where you tap, between waves and during one', async page => {
  await page.setViewport({ width: 402, height: 760, hasTouch: true, isMobile: true });
  await page.goto(base + '/games/maze-warden/', { waitUntil: 'load' });
  await page.tap('#howtoCloseBtn');
  const tapCell = async (col, row) => {
    const board = await page.$eval('#board', b => { const r = b.getBoundingClientRect(); return { x: r.x, y: r.y, cell: r.width / 8 }; });
    await page.touchscreen.tap(board.x + (col + 0.5) * board.cell, board.y + (row + 0.5) * board.cell);
    await sleep(300);
  };
  const towers = () => page.evaluate(async () =>
    Object.keys((await import('/games/maze-warden/state.js')).state.towers).sort().join(' '));
  await page.tap('#startWaveBtn');
  assert(await page.evaluate(async () => (await import('/games/maze-warden/state.js')).state.phase) === 'build', 'the wave started with nothing built');
  await tapCell(3, 4);
  await tapCell(4, 9);
  assert(await towers() === '3,4 4,9', 'towers before the wave: ' + await towers());
  await page.tap('#startWaveBtn');
  await sleep(300);
  await tapCell(5, 6);
  assert(await towers() === '3,4 4,9 5,6', 'towers during the wave: ' + await towers());

  // hold to look, let go off the board to change your mind
  const box = await page.$eval('#board', b => { const r = b.getBoundingClientRect(); return { x: r.left, y: r.top, cell: r.width / 8 }; });
  await page.mouse.move(box.x + box.cell * 6.5, box.y + box.cell * 8.5);
  await page.mouse.down();
  assert(await page.evaluate(async () => !!(await import('/games/maze-warden/state.js')).state.ghost), 'holding a square shows no tower');
  await page.mouse.move(box.x + box.cell * 6.5, 20);
  await page.mouse.up();
  assert(await towers() === '3,4 4,9 5,6', 'letting go off the board still built: ' + await towers());

  // a tower opens in the tray, and sells from there
  await tapCell(3, 4);
  assert(await page.$eval('#towerInfo', i => i.textContent.includes('Pulse Spire')), 'tapping a tower did not open it');
  await page.tap('#sellBtn');
  await sleep(100);
  assert(await towers() === '3,4 4,9 5,6', 'one tap on Sell already sold it');
  await page.tap('#sellNoBtn');
  await page.tap('#sellBtn');
  await page.tap('#sellYesBtn');
  await sleep(100);
  assert(await towers() === '4,9 5,6', 'after selling: ' + await towers());
  assert(!await page.$eval('#cards', r => r.hidden), 'the towers to pick from did not come back');
});

await test('maze-warden: Start stays put beside an open tower, a full tower takes a power, and stars come wave by wave (p2-66)', async page => {
  await page.setViewport({ width: 375, height: 667, hasTouch: true, isMobile: true });
  await page.evaluateOnNewDocument(() => {
    localStorage.removeItem('mazeWarden_meta');
    localStorage.setItem('mazeWarden_bestWave', '10');
  });
  await page.goto(base + '/games/maze-warden/', { waitUntil: 'load' });
  await page.tap('#howtoCloseBtn');
  const meta = () => page.evaluate(() => JSON.parse(localStorage.getItem('mazeWarden_meta')).essence);
  const owed = await meta();
  assert(owed > 10 && (await page.$eval('#toast', t => t.textContent)).includes(owed + ' stars'), 'missed stars: ' + owed);
  await page.evaluate(async () => {
    window.mw = await import('/games/maze-warden/gameplay.js');
    window.mwState = (await import('/games/maze-warden/state.js')).state;
    mwState.gold = 1000;
    mw.placeTower(3, 0, 'spire');
  });
  const start = () => page.$eval('#startWaveBtn', b => { const r = b.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); });
  const before = await start();
  await page.evaluate(() => { const r = document.getElementById('board').getBoundingClientRect(), c = r.width / 8;
    mw.boardDown(1, r.x + 3.5 * c, r.y + 0.5 * c); mw.boardUp(1, r.x + 3.5 * c, r.y + 0.5 * c); });
  assert(await start() === before, 'Start moved when a tower opened: ' + before + ' to ' + await start());
  await page.tap('#upgradeBtn');
  await page.tap('#upgradeBtn');
  await page.evaluate(() => document.getElementById('powerA').click());
  const power = () => page.evaluate(() => mwState.towers['3,0'].power);
  assert(!await power(), 'a quick extra tap on Upgrade bought a power');
  const cut = await page.$$eval('#towerPanel button:not([hidden]), #towerInfo', all => all.filter(b => b.scrollWidth > b.clientWidth + 1).map(b => b.id));
  assert(!cut.length, 'does not fit: ' + cut);
  await sleep(600);
  const gold = await page.evaluate(() => mwState.gold);
  await page.tap('#powerA');
  assert(await power() === 'twin' && await page.evaluate(() => mwState.gold) < gold, 'the power was not bought');
  await page.tap('#startWaveBtn');
  await page.evaluate(async () => {
    while (mwState.phase === 'wave') {
      await new Promise(r => setTimeout(r, 30));
      if (mwState.enemies.length) mw.killEnemy(mwState.enemies[0]);
      mwState.spawnTimer = 0;
    }
  });
  assert(await meta() === owed + 1, 'wave 1 paid ' + (await meta() - owed) + ' stars');
});

await test('maze-warden: a wave nobody stopped is not cleared (p0-19)', async page => {
  await page.evaluateOnNewDocument(() => localStorage.setItem('mazeWarden_speed', '3'));
  await page.goto(base + '/games/maze-warden/', { waitUntil: 'load' });
  await page.click('#howtoCloseBtn');
  const run = (kills) => page.evaluate(async kills => {
    const { state } = await import('/games/maze-warden/state.js');
    const game = await import('/games/maze-warden/gameplay.js');
    const gold = state.gold;
    game.startWave(); // past the button, which wants a tower
    while (state.phase === 'wave') {
      await new Promise(r => setTimeout(r, 30));
      if (kills > 0 && state.enemies.length) { game.killEnemy(state.enemies[0]); kills--; }
    }
    return { wave: state.wave, hearts: state.coreHp, earned: state.gold - gold, says: document.getElementById('toast').textContent };
  }, kills);
  const none = await run(0);
  assert(none.wave === 1 && none.earned === 0 && none.hearts === 13 && !/cleared/.test(none.says), 'with nobody stopped: ' + JSON.stringify(none));
  const all = await run(7);
  assert(all.wave === 2 && all.earned > 0 && all.hearts === 13 && /Wave 1 cleared/.test(all.says), 'with everybody stopped: ' + JSON.stringify(all));
});

await test('materials-run: the board fills a phone, a tap lands where the finger is, and turning the phone keeps the run (p1-47)', async page => {
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(MR, { waitUntil: 'load' });
  await page.click('#start-score-button');
  await sleep(200);
  const board = await page.evaluate(() => { const r = document.getElementById('game-grid').getBoundingClientRect(); return { w: r.width, h: r.height, x: r.x, y: r.y }; });
  assert(board.w > 370 && board.h > 600, 'the board is ' + Math.round(board.w) + ' by ' + Math.round(board.h));
  const cell = await page.evaluate(() => {
    const r = document.querySelector('.cell[data-x="7"][data-y="20"]').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.click(cell.x, cell.y);
  const before = await mrState(page);
  assert(before.cols === 15 && before.rows === 25, 'wrong shape');
  assert(Math.abs(before.pin.x - 7.5 * 24) < 1 && Math.abs(before.pin.y - 20.5 * 24) < 1, 'the pin landed off: ' + JSON.stringify(before.pin));
  await page.setViewport({ width: 844, height: 390 });
  await sleep(200);
  const after = await mrState(page);
  assert(after.gameState === 'playing' && after.clock > before.clock && after.cols === 15, 'the run started over');
  const bottom = await page.evaluate(() => document.getElementById('game-grid').getBoundingClientRect().bottom);
  assert(bottom <= 390, 'the board runs off the screen');
});

await test('materials-run: hits score and spark, a crash shows before the end screen, nothing is left behind (p1-42)', async page => {
  await page.goto(MR, { waitUntil: 'load' });
  await page.click('#start-score-button');
  await page.evaluate(async () => {
    const { state } = await import('/games/materials-run/state.js');
    state.enemies.forEach(e => { e.x = e.targetPixelX = -500; e.y = e.targetPixelY = -500; e.nextMoveTime = Infinity; });
    state.nextDangerZoneAppearTime = 0;
    window.sparks = 0;
    new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => { if (n.className === 'spark') window.sparks++; })))
      .observe(document.getElementById('game-grid'), { childList: true });
    window.shoot = () => state.bullets.push({ id: state.nextBulletId++, x: state.targetTile.x * 24 + 12, y: state.targetTile.y * 24 + 12, vx: 1, vy: 0, element: null });
  });
  for (let i = 0; i < 20; i++) { await page.evaluate(() => window.shoot()); await sleep(40); }
  await sleep(700);
  const s = await mrState(page);
  assert(s.score === 20, 'score is ' + s.score);
  assert(await page.evaluate(() => window.sparks) === 160, 'sparks missing');
  assert(await page.evaluate(() => document.querySelectorAll('.spark, .bullet').length) === 0, 'sparks or bullets left behind');
  await page.evaluate(async () => {
    const { state } = await import('/games/materials-run/state.js');
    Object.assign(state.enemies[0], { x: state.playerPos.x, y: state.playerPos.y });
  });
  await sleep(150);
  const shown = () => page.evaluate(() => getComputedStyle(document.getElementById('game-over-overlay')).display !== 'none');
  assert((await mrState(page)).gameState === 'gameover' && !await shown(), 'no moment to see the crash');
  assert(await page.evaluate(() => localStorage.getItem('gridGameTopScoreScore')) === '20', 'the score was not saved at once');
  await sleep(900);
  assert(await shown(), 'no end screen');
  assert(await page.evaluate(() => document.querySelectorAll('.spark').length) === 0, 'sparks left behind');
});

for (const [width, height] of [[390, 664], [844, 390], [1280, 720]]) {
  await test(`materials-run: cross the Trail at ${width} by ${height}, board by board, to the end (p2-64)`, async page => {
    await page.setViewport({ width, height });
    await page.goto(MR, { waitUntil: 'load' });
    await page.evaluate(() => { localStorage.removeItem('materialsRun_trail'); localStorage.setItem('gridGameTopScoreScore', '1'); });
    await page.click('#start-trail-button');
    await page.evaluate(async () => {
      window.mr = (await import('/games/materials-run/state.js')).state;
      window.hitTarget = () => mr.bullets.push({ id: 9000 + mr.nextBulletId++, x: mr.targetTile.x * 24 + 12, y: mr.targetTile.y * 24 + 12, vx: 1, vy: 0, element: null });
    });
    const parts = place => page.$$eval(`${place} i`, all => all.map(i => Number(i.style.getPropertyValue('--full'))));
    for (let board = 0; board < 6; board++) {
      const targets = [3, 3, 4, 4, 5, 6][board];
      await page.evaluate(() => { mr.safeUntil = Infinity; mr.nextDangerZoneAppearTime = 0; });
      assert(await page.$eval('#trailText', t => t.textContent) === `${targets} targets to go`, 'the bar does not say what is left');
      for (let i = 0; i < targets; i++) {
        const before = await page.evaluate(() => mr.trail.hits);
        await page.evaluate(() => hitTarget());
        await page.waitForFunction(n => mr.trail.hits > n, { timeout: 3000 }, before);
      }
      await page.waitForSelector('.exit', { timeout: 3000 });
      assert(await page.$eval('#trailText', t => t.textContent) === 'Reach the way out' && await page.$('.blinking-target') === null, 'the way out is not the goal');
      const bar = await parts('#trailParts');
      assert(bar.filter(full => full === 1).length === board && bar[board] > 0.7 && bar[board] < 1, 'the bar is off: ' + bar);
      await page.evaluate(() => { mr.playerPos.x = mr.exit.x * 24 + 4; mr.playerPos.y = mr.exit.y * 24 + 4; });
      if (board === 5) break;
      await page.waitForSelector('#board-overlay', { visible: true, timeout: 3000 });
      assert((await page.$$('#perks button')).length === 2, 'not two things to pick from');
      const box = await page.evaluate(() => { const p = document.querySelector('#board-overlay .panel').getBoundingClientRect(); return [p.top, p.bottom, innerHeight]; });
      assert(box[0] >= 0 && box[1] <= box[2], 'the card runs off the screen: ' + box);
      await page.click('#perks button');
      assert(await page.evaluate(() => mr.gameState === 'playing' && !mr.paused && !mr.exit), 'the next board did not begin');
    }
    await page.waitForSelector('#game-over-overlay', { visible: true, timeout: 3000 });
    assert((await parts('#endParts')).every(full => full === 1), 'the bar is not full at the end');
    assert(await page.$eval('#end-title', t => t.textContent) === 'You made it across!', 'no ending');
    assert(await page.evaluate(() => localStorage.getItem('materialsRun_trail') === '2' && localStorage.getItem('gridGameTopScoreScore') === '1'), 'the wrong thing was saved');
    await page.click('#play-again-button-lose');
    assert(await page.evaluate(() => mr.trail.number === 2 && mr.trail.at === 0 && mr.gameState === 'playing'), 'Trail 2 did not start');
  });
}

await test('materials-run: the X asks before it ends a run, and no button shows that a tap cannot reach (p1-109)', async page => {
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(MR, { waitUntil: 'load' });
  const run = () => page.evaluate(async () => {
    const { state } = await import('/games/materials-run/state.js');
    return { id: state.runId, clock: state.clock, paused: state.paused, phase: state.gameState };
  });
  // Buttons of the top bar that show, and whether a tap would reach each.
  const dead = () => page.$$eval('header .icon-btn', all => all.filter(b => b.checkVisibility({ visibilityProperty: true })).filter(b => {
    const r = b.getBoundingClientRect();
    return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }).map(b => b.id));
  assert(!(await dead()).length, 'dead buttons before a run: ' + await dead());
  for (const mode of ['trail', 'score', 'survival']) {
    await page.click(`#start-${mode}-button`);
    await sleep(150);
    const { id } = await run();
    assert(!(await dead()).length, 'dead buttons while playing: ' + await dead());
    await page.click('#menu-button');
    const asked = await run();
    await sleep(300);
    const later = await run();
    assert(later.phase === 'playing' && later.id === id && later.clock === asked.clock, mode + ': the X did not just stop the clock');
    assert(!(await dead()).length, 'dead buttons behind the question: ' + await dead());
    // Help from the menu, over the question: closing it must not set the run going.
    await page.evaluate(() => KamekoSettings.describe().actions.find(a => a.id === 'help').act());
    await page.click('#close-howto-button');
    assert((await run()).paused, 'the run went on behind the question');
    await page.keyboard.press('Escape');
    await sleep(200);
    const on = await run();
    assert(on.id === id && !on.paused && on.clock > later.clock, mode + ': Esc did not carry on with the run');
    await page.click('#menu-button');
    await page.click('#leave-button');
    assert((await run()).phase === 'menu' && await page.$eval('#start-screen-overlay', o => o.checkVisibility()), mode + ': no start screen');
    assert(!(await dead()).length, 'dead buttons after leaving: ' + await dead());
  }
});

await test('materials-run: the menu and the scores stop the clock, and the sound switch works (p1-72)', async page => {
  await page.evaluateOnNewDocument(() => {
    window.sounds = 0;
    const start = AudioScheduledSourceNode.prototype.start;
    AudioScheduledSourceNode.prototype.start = function (...args) { window.sounds++; return start.apply(this, args); };
  });
  await page.goto(MR, { waitUntil: 'load' });
  await page.click('#start-survival-button');
  await sleep(200);
  const hit = () => page.evaluate(async () => {
    const { state } = await import('/games/materials-run/state.js');
    state.enemies.forEach(e => { e.x = e.targetPixelX = -500; e.nextMoveTime = Infinity; });
    state.bullets.push({ id: state.nextBulletId++, x: state.targetTile.x * 24 + 12, y: state.targetTile.y * 24 + 12, vx: 1, vy: 0, element: null });
  });
  await hit();
  await sleep(200);
  assert(await page.evaluate(() => window.sounds) >= 2, 'a hit made no sound');
  await page.click('#top-scores-button');
  await sleep(50);
  const a = await mrState(page);
  await sleep(400);
  assert((await mrState(page)).clock === a.clock, 'the clock ran behind the scores');
  await page.click('#close-top-scores-button');
  await page.evaluate(() => window.KamekoSettings.openDrawer());
  await sleep(300);
  const b = await mrState(page);
  await page.evaluate(() => document.getElementById('mr-sound-toggle').click());
  await sleep(400);
  assert((await mrState(page)).clock === b.clock, 'the clock ran behind the menu');
  assert(await page.evaluate(() => localStorage.getItem('materialsRun_muted')) === 'true', 'the switch was not saved');
  await page.evaluate(() => { window.KamekoSettings.closeDrawer(); window.sounds = 0; });
  await hit();
  await sleep(200);
  const c = await mrState(page);
  assert(c.score === 2 && c.clock > b.clock, 'the run did not go on');
  assert(await page.evaluate(() => window.sounds) === 0, 'muted, but still making sounds');
});

await test('keypad-quest: the help pauses the run and gives it back as it was (p1-52)', async page => {
  await page.goto(KQ, { waitUntil: 'load' });
  await sleep(400);
  await page.click('#btn-play');
  await sleep(1500);
  const look = () => page.evaluate(async () => {
    const { state } = await import('/games/keypad-quest/state.js');
    return { mode: state.gameState, question: state.currentPair.k, spawned: state.totalSpawned,
      waveMs: performance.now() - state.waveStartTime,
      open: !document.getElementById('help-overlay').classList.contains('hidden') };
  });
  await page.click('#btn-help');
  const opened = await look();
  assert(opened.open && opened.mode === 'paused', 'help did not pause the run');
  await sleep(1500);
  await page.evaluate(() => { window.KamekoSettings.openDrawer(); window.KamekoSettings.closeDrawer(); });
  await sleep(400);   // the drawer's fade covers the page
  const later = await look();
  assert(later.mode === 'paused' && later.spawned === opened.spawned, 'the run went on behind the help');
  await page.click('#btn-help-close');
  const closed = await look();
  assert(!closed.open && closed.mode === 'playing', 'the run did not resume');
  assert(closed.question === opened.question, 'the question changed');
  assert(closed.waveMs < opened.waveMs + 1000, 'reading the help counted toward the wave time');
});

await test('keypad-quest: answers and towers make sounds, and the drawer switch turns them off (p2-48)', async page => {
  await page.evaluateOnNewDocument(() => {
    window.sounds = 0;
    const start = AudioScheduledSourceNode.prototype.start;
    AudioScheduledSourceNode.prototype.start = function (...args) { window.sounds++; return start.apply(this, args); };
  });
  await page.goto(KQ, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.setItem('keypadQuest_inputMode', 'keyboard'));
  await page.reload({ waitUntil: 'load' });
  await page.click('#btn-play');
  // Answers the question on the screen, as a player with a keyboard does.
  const answer = async () => {
    const [word, before] = await page.evaluate(async () => {
      const { state } = await import('/games/keypad-quest/state.js');
      return [state.currentPair.v, state.towers.length];
    });
    await page.type('#keyboard-input', word);
    await page.click('#keyboard-submit');
    await page.waitForFunction(n => import('/games/keypad-quest/state.js').then(m => m.state.towers.length > n), { timeout: 5000, polling: 100 }, before);
  };
  await page.waitForFunction(() => import('/games/keypad-quest/state.js').then(m => m.state.currentPair), { polling: 100 });
  await answer();
  await page.waitForFunction(() => window.sounds > 1, { timeout: 15000 });
  await page.evaluate(() => window.KamekoSettings.openDrawer());
  await sleep(300);
  const toggled = await page.evaluate(() => {
    const box = document.getElementById('kq-sound-toggle');
    if (!box || !box.checked) return false;
    box.click();
    return true;
  });
  assert(toggled, 'no sound switch, or it was off to begin with');
  assert(await page.evaluate(() => localStorage.getItem('keypadQuest_muted')) === 'true', 'the switch was not saved');
  await page.evaluate(() => { window.KamekoSettings.closeDrawer(); window.sounds = 0; });
  await sleep(400);   // the drawer's fade covers the page
  await answer();
  assert(await page.evaluate(() => window.sounds) === 0, 'muted, but still making sounds');
});

// ── River Run ────────────────────────────────────────────────────────────────

const RR = base + '/games/river-run/';
// Top-level `let` bindings in the inline classic script are visible from evaluate.
const rrAutoPlay = page => page.evaluate(() => autoPlay);

await test('river-run: watch + settings sections are registered in the drawer', async page => {
  await page.goto(RR, { waitUntil: 'load' });
  await sleep(1000);
  await page.click('#settings-hamburger-btn');
  await sleep(400);
  const sections = await page.evaluate(() => ({
    watch: !!document.getElementById('game-settings-riverRun-watch'),
    settings: !!document.getElementById('game-settings-riverrun-settings-section')
  }));
  assert(sections.watch, 'riverRun watch section missing from drawer');
  assert(sections.settings, 'riverRun settings (invert drag) section missing from drawer');
});

await test('river-run: start-screen Just watch engages autoplay', async page => {
  await page.goto(RR, { waitUntil: 'load' });
  await sleep(1000);
  await page.evaluate(() => localStorage.clear());
  await page.click('#start-watch-button');
  await sleep(1500);
  assert(await rrAutoPlay(page) === true, 'in-memory autoPlay should be true after ▶ Watch');
  const started = await page.evaluate(() => document.getElementById('message-box').style.display !== 'block');
  assert(started, 'game should have started (start screen still visible)');
});

await test('river-run: "Steer it myself" in the menu disengages autoplay', async page => {
  await page.goto(RR, { waitUntil: 'load' });
  await sleep(1000);
  await page.click('#start-watch-button');
  await sleep(1000);
  const label = await clickWatchSectionButton(page, 'riverRun');
  assert(label === 'Steer it myself', 'expected the way to take over while watching, got: ' + label);
  assert(await rrAutoPlay(page) === false, 'in-memory autoPlay should be false after stop');
});

// Restart Game must never freeze the river (arcade 🐞 p0-17, studio SHS-066). The
// music restart used to call `musicSequence.stop()` after game over had stopped the
// Tone Transport; now and then Tone threw, `initGame` aborted before the game loop,
// and since the old sequence was never disposed every later restart froze too.
// A run counts as started when its game loop is scheduled and the Transport plays.
const rrRunStarted = page => page.waitForFunction(
  () => !isGameOver && animationFrameId != null && Tone.Transport.state === 'started',
  { timeout: 5000, polling: 20 });

async function rrRestarts(page, pageErrors, runs) {
  await page.click('#start-button');
  await rrRunStarted(page).catch(() => { throw new Error('run 1 did not start its game loop and music'); });
  for (let run = 2; run <= runs; run++) {
    // A short run, ended the way a rock ends it, then Restart Game. Uneven run
    // lengths, because the natural throw depended on where the Transport stopped.
    await sleep(20 + (run * 37) % 180);
    await page.evaluate(() => gameOver());
    await page.click('#start-button');
    await rrRunStarted(page).catch(() => {
      throw new Error('restart ' + run + ' froze: no game loop or no music' +
        (pageErrors.length ? ' — ' + pageErrors[0] : ''));
    });
    assert(!pageErrors.length, 'restart ' + run + ' threw: ' + pageErrors.join(' | '));
  }
}

await test('river-run: left goes left on screen, by key, button and drag', async page => {
  await page.goto(RR, { waitUntil: 'load' });
  await sleep(600);
  await page.click('#start-button');
  await sleep(300);
  // Where the boat is drawn, from a camera standing still: -1 left edge, 1 right.
  const moved = act => page.evaluate(async act => {
    boat.position.x = 0;
    updateCamera();
    const view = camera.clone();
    view.position.x = 0;
    view.lookAt(0, boat.position.y, 5);
    view.updateMatrixWorld();
    const wait = ms => new Promise(r => setTimeout(r, ms));
    if (act === 'key') { keys.arrowleft = true; await wait(250); keys.arrowleft = false; }
    if (act === 'button') {
      btnRightEl.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      await wait(250);
      btnRightEl.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    }
    if (act === 'drag') {
      const at = (type, x) => renderer.domElement.dispatchEvent(
        new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: 200 }));
      at('pointerdown', 200); at('pointermove', 260); at('pointerup', 260);
    }
    return boat.position.clone().project(view).x;
  }, act);
  assert(await moved('key') < -0.01, 'the left key did not move the boat left');
  assert(await moved('button') > 0.01, 'RIGHT did not move the boat right');
  assert(await moved('drag') > 0.01, 'dragging right did not move the boat right');
});

await test('river-run: moving and shooting work at the same time with a mouse, touch, keys and a gamepad (p1-67)', async page => {
  await page.evaluateOnNewDocument(() => {
    window.pad = null;
    navigator.getGamepads = () => [window.pad];
  });
  await page.goto(RR, { waitUntil: 'load' });
  await sleep(500);
  const run = () => page.evaluate(() => {
    startRun(false);
    spawnObstacle = () => {};   // nothing to crash into
    window.shots = () => PROJECTILE_POOL_SIZE - projectilePool.length;
  }).then(() => sleep(200));
  const look = () => page.evaluate(() => ({ x: boat.position.x, shots: shots() }));
  // The river is steered across a strip in the middle, however wide the window is.
  const river = await page.evaluate(() => ({ x: (innerWidth - steerWidth()) / 2, y: 0, w: steerWidth(), h: innerHeight }));
  const at = across => [river.x + river.w * across, river.y + river.h * 0.6];

  await run();
  await page.mouse.move(...at(0.8));
  await sleep(500);
  let now = await look();
  assert(Math.abs(now.x + 4.5) < 0.3 && now.shots === 0, 'the boat did not follow the mouse: ' + JSON.stringify(now));
  await page.mouse.down();
  await page.mouse.move(...at(0.3));
  await sleep(500);
  now = await look();
  assert(Math.abs(now.x - 3) < 0.3 && now.shots === 1, 'a press should shoot once while the boat keeps following: ' + JSON.stringify(now));
  await page.mouse.up();

  await run();
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.press('Space');
  await sleep(200);
  now = await look();
  await page.keyboard.up('ArrowLeft');
  assert(now.x > 0.5 && now.shots === 1, 'left and Space together: ' + JSON.stringify(now));

  await run();
  await page.evaluate(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false }));
    buttons[0].pressed = true;
    window.pad = { mapping: 'standard', axes: [1, 0, 0, 0], buttons };
  });
  await sleep(300);
  now = await look();
  await page.evaluate(() => { window.pad = null; });
  assert(now.x < -0.5 && now.shots === 1, 'stick and A together: ' + JSON.stringify(now));

  // Two fingers: one drags the boat, the other taps the river to shoot.
  await run();
  const finger = await page.touchscreen.touchStart(...at(0.5));
  await finger.move(...at(0.55));
  const second = await page.touchscreen.touchStart(...at(0.2));
  now = await look();
  assert(now.shots === 1, 'a second finger did not shoot: ' + JSON.stringify(now));
  await second.end();
  await finger.move(...at(0.7));
  await sleep(100);
  now = await look();
  assert(Math.abs(now.x + 3) < 0.3, 'the first finger stopped steering: ' + JSON.stringify(now));
  // One finger only steers (Yev, 2026-12-27), until the player turns auto-fire on.
  await page.evaluate(() => {
    const rock = new THREE.Mesh(new THREE.SphereGeometry(0.6), new THREE.MeshStandardMaterial());
    rock.position.set(boat.position.x, WATER_LEVEL, 15);
    scene.add(rock);
    obstacles.push({ mesh: rock, boundingBox: new THREE.Box3().setFromObject(rock) });
  });
  await sleep(300);
  const { shots } = await look();
  await sleep(500);
  assert((await look()).shots <= shots && await page.evaluate(() => score) === 0, 'dragging alone must not shoot');
  await page.evaluate(() => setAutoFire(true));
  await page.waitForFunction(() => score >= 5, { timeout: 4000 });
  await finger.end();
  await page.evaluate(() => setAutoFire(false));
});

await test('river-run: the controls are in one place, from the start card and the menu, and they are kept', async page => {
  await page.setViewport({ width: 390, height: 664, hasTouch: true, isMobile: true });
  await page.goto(RR, { waitUntil: 'load' });
  await page.waitForSelector('#start-controls', { visible: true });
  assert(await page.$eval('#how-to', h => /Tap to shoot/.test(h.textContent)), 'the card should say how to shoot');
  await page.tap('#start-controls');
  const section = '#game-settings-riverrun-settings-section';
  await page.waitForSelector(section, { visible: true });
  await sleep(400);
  const press = label => page.evaluate((section, label) => {
    const row = [...document.querySelectorAll(section + ' .ks-row')].find(r => r.textContent.startsWith(label[0]));
    (label[1] ? [...row.querySelectorAll('button')].find(b => b.textContent === label[1]) : row.querySelector('input, button')).click();
  }, section, label);
  await press(['Auto-fire']);
  await press(['Fire button', 'Left']);
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#start-controls', { visible: true });
  assert(await page.$eval('#how-to', h => /shoots by itself/.test(h.textContent)), 'auto-fire was not kept');
  await page.tap('#start-button');
  await sleep(300);
  const [fire, left] = await page.evaluate(() => ['btn-fire', 'btn-left'].map(id => document.getElementById(id).getBoundingClientRect().left));
  assert(fire < left, 'Fire should be on the left: ' + [fire, left]);
  await page.evaluate(() => { localStorage.removeItem('riverRun_autoFire'); localStorage.removeItem('riverRun_fireSide'); });
});

await test('river-run: the river fills phone and laptop windows, with nothing on top of anything else (p1-73)', async page => {
  for (const [width, height] of [[390, 844], [844, 390], [1280, 720]]) {
    await page.setViewport({ width, height });
    await page.goto(RR, { waitUntil: 'load' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'load' });
    await sleep(300);
    const card = await page.evaluate(() => {
      const box = document.getElementById('message-box'), r = box.getBoundingClientRect();
      return { fits: r.top >= 0 && r.bottom <= innerHeight && box.scrollHeight <= box.clientHeight + 1, help: document.getElementById('how-to').textContent };
    });
    assert(card.fits && /steer/i.test(card.help), 'the start card at ' + width + ': ' + JSON.stringify(card));
    await page.click('#start-sound');
    assert(await page.evaluate(() => isMuted) === false, 'the sound button on the card did nothing');
    await page.click('#start-button');
    await sleep(300);
    const seen = await page.evaluate(() => {
      scoreElement.textContent = 'Score: 12345';
      const rect = q => { const r = document.querySelector(q).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
      const names = ['#settings-hamburger-btn', '#score', '#mute-toggle', '#controls-bar', '#trip', '#banner'];
      const at = names.map(rect), c = rect('#game-container canvas'), overlaps = [];
      at.forEach((a, i) => at.slice(i + 1).forEach((b, j) => {
        if (a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b) overlaps.push(names[i] + ' and ' + names[i + 1 + j]);
      }));
      return { overlaps, fills: c.l === 0 && c.t === 0 && c.r === innerWidth && c.b === innerHeight };
    });
    assert(seen.fills && !seen.overlaps.length, 'at ' + width + ': ' + JSON.stringify(seen));
    await page.evaluate(() => gameOver());
  }
});

// Puts a rock on the boat's bow, so the next step crashes.
const rrCrash = page => page.evaluate(() => {
  const rock = new THREE.Mesh(new THREE.SphereGeometry(0.6), new THREE.MeshStandardMaterial());
  rock.position.set(boat.position.x, WATER_LEVEL, 1);
  scene.add(rock);
  obstacles.push({ mesh: rock, boundingBox: new THREE.Box3().setFromObject(rock) });
});

await test('river-run: a crash shows the wreck, then the score and whether it is a best (p1-68)', async page => {
  await page.goto(RR, { waitUntil: 'load' });
  await sleep(500);
  const crashAt = async (points, watch) => {
    await page.evaluate((points, watch) => (mode = 'endless', startRun(watch)).then(() => { score = points; }), points, watch);
    await sleep(100);
    await rrCrash(page);
    await page.waitForFunction(() => isGameOver);
    const hidden = await page.evaluate(() => messageBox.style.display === 'none');
    await page.waitForFunction(() => messageBox.style.display === 'block', { timeout: 5000 });
    return { hidden, text: await page.$eval('#message-text', el => el.textContent), saved: await page.evaluate(() => localStorage.getItem('riverRunHighScore')) };
  };
  let end = await crashAt(12, false);
  assert(end.hidden, 'the final score covered the crash');
  assert(/12/.test(end.text) && /New best/.test(end.text) && end.saved === '12', 'first run: ' + JSON.stringify(end));
  end = await crashAt(7, false);
  assert(/Best: 12/.test(end.text) && end.saved === '12', 'a lower run: ' + JSON.stringify(end));
  end = await crashAt(20, true);
  assert(/Best: 12/.test(end.text) && end.saved === '12', 'Watch Mode set a record: ' + JSON.stringify(end));
});

await test('river-run: the river runs at the same speed at 30, 60 and 120 frames a second (p1-68)', async page => {
  await page.goto(RR, { waitUntil: 'load' });
  await sleep(500);
  const travelled = await page.evaluate(async () => {
    const out = [];
    mode = 'endless';   // a trip changes speed on its own
    for (const fps of [30, 60, 120]) {
      await startRun(false);
      cancelAnimationFrame(animationFrameId);
      const realRequest = window.requestAnimationFrame;
      window.requestAnimationFrame = () => 0;
      spawnObstacle = () => { obstacleSpawnTimer = 0; };
      const rock = new THREE.Mesh(new THREE.SphereGeometry(0.6), new THREE.MeshStandardMaterial());
      rock.position.set(6, WATER_LEVEL, 40);
      scene.add(rock);
      obstacles.push({ mesh: rock, boundingBox: new THREE.Box3() });
      lastFrameAt = 0;
      for (let i = 1; i <= fps * 2; i++) gameLoop(i * 1000 / fps);
      out.push(40 - rock.position.z);
      window.requestAnimationFrame = realRequest;
      gameOver();
    }
    return out;
  });
  assert(travelled.every(d => Math.abs(d - 12) < 0.2), 'two seconds of river at 30, 60, 120 fps: ' + travelled.map(d => d.toFixed(2)));
});

// Runs the river by hand from here on: no frames of its own, and nothing to hit.
const rrByHand = page => page.evaluate(() => {
  window.requestAnimationFrame = () => 0;
  cancelAnimationFrame(animationFrameId);
  spawnObstacle = () => { obstacleSpawnTimer = 0; };
  obstacles.forEach(o => scene.remove(o.mesh)); obstacles = [];
  /** Steps until `done`, holding the boat at x. */
  window.sail = (done, x = 0) => {
    for (let i = 0; i < 20000 && !done() && !isGameOver; i++) { if (x !== null) steerTo(x); updateGame(1); }
  };
});

await test('river-run: a trip forks twice, gives what the sign says, and ends at the sea', async page => {
  await page.goto(RR, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await sleep(400);
  assert(await page.$eval('#start-button', el => el.textContent) === 'Start River 1', 'the first river is not on the card');
  await page.click('#start-button');
  await sleep(300);
  await rrByHand(page);
  const seen = await page.evaluate(() => {
    const out = [];
    for (const side of ['left', 'right']) {
      sail(() => gate && gate.fork && !gate.side);
      const want = gate.fork[side], shown = banner.textContent, hold = ammo.hold;
      const offered = ['left', 'right'].map(s => riverTrip.REWARDS[gate.fork[s].reward].name);
      // +x is on the left. Holding toward the middle must not run the boat onto the island.
      sail(() => gate.side, side === 'left' ? 4 : -4);
      let nearest = Infinity;
      const island = gate.group;
      sail(() => { if (Math.abs(island.position.z + 7) < 1) nearest = Math.min(nearest, Math.abs(boat.position.x)); return island.position.z < -14; }, 0);
      out.push({ shown, want: want.stretch, got: riverTrip.stretchOf(trip), reward: want.reward, offered, has: { shield: shieldOn, spread: spreadOn, ammo: ammo.hold > hold && ammo.left === ammo.hold }[want.reward], nearest });
    }
    sail(() => false);
    return { out, won, over: isGameOver, river: localStorage.getItem('riverRun_river'), routes: JSON.parse(localStorage.getItem('riverRun_routes')), best: localStorage.getItem('riverRunHighScore') };
  });
  for (const fork of seen.out) {
    assert(fork.want === fork.got && fork.has, 'the fork gave something else: ' + JSON.stringify(fork));
    assert(fork.offered.every(name => fork.shown.includes(name)), 'the fork was not announced: ' + fork.shown);
    assert(fork.nearest >= 1.8, 'the boat went through the island: ' + fork.nearest);
  }
  assert(seen.won && seen.over && seen.river === '2' && seen.routes.length === 1 && seen.best === null, 'at the sea: ' + JSON.stringify(seen));
  await page.evaluate(() => showFinalScore());
  assert(/sea/.test(await page.$eval('#message-text', el => el.textContent)), 'the card does not say the sea was reached');
  assert(await page.$eval('#start-button', el => el.textContent) === 'Start River 2', 'the next river is not offered');
  await page.reload({ waitUntil: 'load' });
  await sleep(400);
  assert(await page.$eval('#start-button', el => el.textContent) === 'Start River 2', 'the next river was forgotten');
});

await test('river-run: the shield takes one hit, the spread shoots three, and ice slides', async page => {
  await page.goto(RR, { waitUntil: 'load' });
  await sleep(400);
  await page.click('#start-button');
  await sleep(300);
  await rrByHand(page);
  const seen = await page.evaluate(() => {
    const rock = () => { addObstacle('rock', boat.position.x); obstacles[obstacles.length - 1].mesh.position.z = 1; };
    const before = projectilePool.length;
    shootProjectile(); const plain = before - projectilePool.length;
    spreadOn = true; shootProjectile(); const spread = before - projectilePool.length - plain;
    setShield(true); rock(); updateGame(1);
    const survived = !isGameOver && !shieldOn && obstacles.length === 0;
    trip.route.push('ice'); boat.position.x = helmX = 0; slideSpeed = 0;
    steerTo(4); updateGame(1);
    const first = boat.position.x;
    let farthest = 0;
    for (let i = 0; i < 120; i++) { updateGame(1); farthest = Math.max(farthest, boat.position.x); }
    const settled = boat.position.x;
    trip.route.pop(); steerTo(-2);
    const direct = boat.position.x;
    safeSteps = 0; rock(); updateGame(1);
    return { plain, spread, survived, first, farthest, settled, direct, over: isGameOver };
  });
  assert(seen.plain === 1 && seen.spread === 3, 'shots: ' + JSON.stringify(seen));
  assert(seen.survived && seen.over, 'the shield should take the first hit and only that: ' + JSON.stringify(seen));
  assert(seen.first < 1 && seen.farthest > 4.1 && Math.abs(seen.settled - 4) < 0.3 && seen.direct === -2, 'sliding: ' + JSON.stringify(seen));
});

await test('river-run: shots run out, come back slowly, and crates and forks give more', async page => {
  await page.setViewport({ width: 390, height: 664 });
  await page.goto(RR, { waitUntil: 'load' });
  await sleep(400);
  await page.click('#start-button');
  await sleep(300);
  await rrByHand(page);
  const seen = await page.evaluate(() => {
    const full = () => [...document.querySelectorAll('#shots i')].filter(i => !i.hidden && i.style.getPropertyValue('--full') === '100%').length;
    const flying = () => PROJECTILE_POOL_SIZE - projectilePool.length;
    const out = { start: ammo.left, startShown: full() };
    spreadOn = true; shootProjectile(); spreadOn = false;
    out.spread = [ammo.left, flying()];
    for (let i = 0; i < 9; i++) shootProjectile();
    out.fired = flying(); out.left = ammo.left; out.shown = full();
    out.empty = btnFireEl.classList.contains('empty'); out.said = banner.textContent; out.label = btnFireEl.getAttribute('aria-label');
    for (let i = 0; i < 60 * riverAmmo.REFILL_SECONDS + 5; i++) updateGame(1);
    out.back = ammo.left; out.usable = !btnFireEl.classList.contains('empty');
    const crate = () => { addCrate([]); crates[0].mesh.position.set(boat.position.x, WATER_LEVEL, 2); for (let i = 0; i < 200 && crates.length; i++) updateGame(1); };
    crate(); out.crate = ammo.left; out.alive = !isGameOver && score === 0;
    // One that is missed goes by, and a shot does not break one.
    addCrate([]); crates[0].mesh.position.set(6, WATER_LEVEL, 2); const had = ammo.left;
    for (let i = 0; i < 90; i++) updateGame(1);
    out.missed = crates.length === 0 && ammo.left <= had + 1;
    // Endless: the fourth crate is gold.
    gameOver(); mode = 'endless'; return startRun(false).then(() => {
      obstacles.forEach(o => scene.remove(o.mesh)); obstacles = [];
      out.fresh = [ammo.left, crates.length];
      for (let i = 0; i < 4; i++) crate();
      out.gold = ammo.hold; out.marks = [...document.querySelectorAll('#shots i')].filter(i => !i.hidden).length;
      return out;
    });
  });
  const ok = seen.start === 5 && seen.startShown === 5 && seen.spread.join() === '4,3' && seen.fired === 7 && seen.left === 0 && seen.shown === 0
    && seen.empty && /Out of shots/.test(seen.said) && seen.label === 'Fire, 0 of 5 shots left' && seen.back === 1 && seen.usable
    && seen.crate === 4 && seen.alive && seen.missed && seen.fresh.join() === '5,0' && seen.gold === 7 && seen.marks === 7;
  assert(ok, JSON.stringify(seen));
});

await test('river-run: auto-fire keeps its shots for what is in the way', async page => {
  await page.goto(RR, { waitUntil: 'load' });
  await sleep(400);
  await page.click('#start-button');
  await sleep(300);
  await rrByHand(page);
  const seen = await page.evaluate(() => {
    autoFire = true;
    const rock = (x, z) => { addObstacle('rock', x); obstacles.at(-1).mesh.position.z = z; };
    const run = () => { for (let i = 0; i < 25; i++) updateGame(1); return ammo.left; };
    rock(5, 15); const aside = run();
    rock(0, 36); const far = run();
    rock(0, 15); const near = run();
    for (let i = 0; i < 40; i++) updateGame(1);
    autoFire = false;
    return { aside, far, near, score };
  });
  assert(seen.aside === 5 && seen.far === 5 && seen.near === 4 && seen.score === 5, JSON.stringify(seen));
});

await test('river-run: bubbles are counted, a visitor comes, leaves and is remembered, and a watched run keeps nothing', async page => {
  const run = async button => {
    await page.click(button);
    await sleep(300);
    await rrByHand(page);
    return page.evaluate(() => {
      const plain = scene.children.length;
      ride.count = riverBubbles.VISIT_EVERY - 1;
      sail(() => visitors.length);
      const came = visitors.length, first = ride.last;
      sail(() => !visitors.length);
      const left = scene.children.length - plain;
      // Each kind comes and goes without touching the boat or the score.
      const others = Object.keys(visits).map(id => { visits[id](); for (let i = 0; i < 1500 && visitors.length; i++) updateGame(1); return visitors.length + scene.children.length - plain; });
      const count = ride.count, points = score, over = isGameOver;
      gameOver();
      return { came, first, left, others, count, points, over, card: messageText.textContent, kept: localStorage.getItem('medal_saves'), finds: localStorage.getItem('small_finds') };
    });
  };
  await page.goto(RR, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await sleep(400);
  const watched = await run('#start-watch-button');
  assert(watched.came && !/bubbles/.test(watched.kept + watched.card) && watched.finds === null, 'a watched run: ' + JSON.stringify(watched));
  await page.reload({ waitUntil: 'load' });
  await sleep(400);
  const mine = await run('#start-button');
  assert(mine.came && mine.first === 'fish' && !mine.left && mine.others.every(n => n === 0) && !mine.points && !mine.over, 'the visit: ' + JSON.stringify(mine));
  assert(JSON.parse(mine.kept).totals.riverRun.bubbles[0] === mine.count && /river-fish/.test(mine.finds) && /bubbles/.test(mine.card), 'kept: ' + JSON.stringify(mine));
  await page.goto(base + '/stats.html', { waitUntil: 'load' });
  assert(/Leaping fish/.test(await page.$eval('#finds', el => el.textContent)), 'Your stats does not list it');
});

await test('small surprises: poking a wrong object three times, and tapping an opponent’s cards', async page => {
  await page.goto(base + '/games/hidden-object/', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.click('#startGameButton');
  await page.waitForFunction(async () => (await import('/games/hidden-object/state.js')).state.phase === 'playing');
  const spin = await page.evaluate(async () => {
    const { state, dom } = await import('/games/hidden-object/state.js');
    const wrong = state.gameObjects.find(o => !o.isTarget), box = dom.canvas.getBoundingClientRect();
    state.gameObjects.forEach(o => { if (o !== wrong) o.x = o.y = 0.05; });
    const seen = [];
    for (let i = 0; i < 3; i++) {
      wrong.x = wrong.y = 0.6;
      dom.canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: box.left + 0.6 * box.width, clientY: box.top + 0.6 * box.height, cancelable: true }));
      seen.push(wrong.spin > 0);
    }
    return { seen: seen.join(), phase: state.phase, finds: localStorage.getItem('small_finds') };
  });
  assert(spin.seen === 'false,false,true' && spin.phase === 'playing' && /somersault/.test(spin.finds), JSON.stringify(spin));

  await page.goto(base + '/games/durak/', { waitUntil: 'load' });
  await page.click('#btn-play');
  await page.waitForSelector('.seat-card');
  await sleep(600);
  await page.click('.seat-card');
  assert(await page.$$eval('.fidget', all => all.length) > 0, 'the cards should fan out');
  assert(/durak-fan/.test(await page.evaluate(() => localStorage.getItem('small_finds'))), 'not remembered');
  await page.waitForFunction(() => !document.querySelector('.fidget'), { timeout: 5000 });
});

await test('small surprises: 1000 fans its cards, the maze hums between waves only, and a falling star can be caught', async page => {
  const kept = () => page.evaluate(() => localStorage.getItem('small_finds') || '');
  await page.goto(base + '/games/tysiacha/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.KamekoFinds);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => (await import('/games/tysiacha/gameplay.js')).newMatch());
  await page.waitForSelector('.opp');
  await page.evaluate(() => document.querySelector('.opp').click());
  assert(await page.$$eval('.fidget svg', all => all.length) === 5, 'five backs should fan out');
  assert(/tysiacha-fan/.test(await kept()), 'not remembered');

  await page.goto(base + '/games/maze-warden/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.KamekoFinds);
  const hums = await page.evaluate(async () => {
    const [game, { state, dom }, { CORE, COLS, ROWS }] = await Promise.all(['gameplay', 'state', 'constants'].map(n => import(`/games/maze-warden/${n}.js`)));
    const box = dom.canvas.getBoundingClientRect(), x = box.left + (CORE.col + 0.5) / COLS * box.width, y = box.top + (CORE.row + 0.5) / ROWS * box.height;
    const tap = n => { for (let i = 0; i < n; i++) { game.boardDown(1, x, y); game.boardUp(1, x, y); } return /maze-hum/.test(localStorage.getItem('small_finds')); };
    state.paused = false;
    state.phase = 'wave';
    const during = tap(5);
    state.phase = 'build';
    return { during, four: tap(4), five: tap(1), towers: Object.keys(state.towers).length };
  });
  assert(!hums.during && !hums.four && hums.five && !hums.towers, JSON.stringify(hums));

  await page.goto(base + '/games/black-hole-in-one/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.KamekoFinds);
  await page.click('#modeEndless');
  await sleep(300);
  const star = await page.evaluate(async () => {
    const [ui, { S }] = await Promise.all(['ui', 'state'].map(n => import(`/games/black-hole-in-one/${n}.js`)));
    const canvas = document.querySelector('canvas'), box = canvas.getBoundingClientRect(), phase = S.phase;
    ui.fallingStar();
    const press = (x, y) => canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: box.left + x * ui.view.scale, clientY: box.top + y * ui.view.scale, pointerId: 1, bubbles: true }));
    const [x, y] = ui.starAt();
    press(x, y);
    return { gone: !ui.starAt(), same: S.phase === phase };
  });
  assert(star.gone && star.same && /blackHole-star/.test(await kept()), JSON.stringify(star));
});

await test('river-run: a new drawing never changes what counts as a hit (p1-79)', async page => {
  await page.goto(RR, { waitUntil: 'load' });
  await sleep(400);
  const wrong = await page.evaluate(() => {
    const plain = {
      boat: () => new THREE.BoxGeometry(1, 0.5, 2),
      rock: size => new THREE.SphereGeometry(0.6 * size, 8, 6),
      log: size => new THREE.BoxGeometry(0.5 * size, 0.5 * size, 2.5 * size),
      floe: size => new THREE.CylinderGeometry(1.1 * size, 1.25 * size, 0.5, 7),
      snapper: size => new THREE.ConeGeometry(0.55 * size, 2.4 * size, 5).rotateX(-Math.PI / 2)
    };
    const out = [];
    for (const kind of Object.keys(plain)) for (const size of [0.8, 1.3]) for (const turn of [0, Math.PI / 2]) {
      const drawn = kind === 'boat' ? riverArt.buildBoat() : riverArt.buildObstacle(kind, size), simple = new THREE.Mesh(plain[kind](size));
      for (const mesh of [drawn, simple]) { mesh.position.set(2, WATER_LEVEL, 9); mesh.rotation.y = turn; }
      const a = riverArt.hitBox(new THREE.Box3(), drawn), b = new THREE.Box3().setFromObject(simple);
      if (a.min.distanceTo(b.min) > 1e-4 || a.max.distanceTo(b.max) > 1e-4) out.push([kind, size, turn, a, b]);
    }
    return out;
  });
  assert(!wrong.length, 'the hit box moved: ' + JSON.stringify(wrong));
});

await test('river-run: Watch Mode opens no rivers, and Endless is one press away', async page => {
  await page.goto(RR, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await sleep(400);
  await page.click('#start-watch-button');
  await sleep(300);
  await rrByHand(page);
  const watched = await page.evaluate(() => { sail(() => false, null); return { won, forks: trip.route.length, river: localStorage.getItem('riverRun_river') }; });
  assert(watched.won && watched.forks === 3 && watched.river === null, 'a watched trip: ' + JSON.stringify(watched));
  await page.reload({ waitUntil: 'load' });
  await sleep(400);
  await page.click('#start-mode');
  await sleep(300);
  const endless = await page.evaluate(() => ({ playing: !isGameOver, trip, shown: getComputedStyle(document.getElementById('trip')).display }));
  assert(endless.playing && endless.trip === null && endless.shown === 'none', 'Endless: ' + JSON.stringify(endless));
});

// Yev (2026-12-27): "i don't like how i have to scroll to start a game of durak".
// The button that starts each game, on short phones, a laptop, a headset's browser and the town's frame.
const START_BUTTONS = {
  'durak': '#btn-play', 'tysiacha': '#setup-play', 'keypad-quest': '#btn-play', 'pachinko-bazaar': '#btn-start',
  'maze-warden': '#howtoCloseBtn', 'black-hole-in-one': '#modeEndless', 'astro-salon': '#btn-start', 'river-run': '#start-button',
  'hidden-object': '#startGameButton', 'materials-run': '#start-score-button',
};
await test('every game: its start button is in view without scrolling', async page => {
  for (const [game, button] of Object.entries(START_BUTTONS)) {
    for (const lang of ['en', 'ru']) {
      for (const [width, height] of [[390, 664], [375, 553], [1280, 640], [1024, 560], [900, 480], [844, 340]]) {
        await page.setViewport({ width, height });
        await page.evaluateOnNewDocument(l => { localStorage.setItem('durak_lang', l); localStorage.setItem('tysiacha_lang', l); localStorage.setItem('astroSalon_lang', l); }, lang);
        await page.goto(`${base}/games/${game}/`, { waitUntil: 'load' });
        await page.waitForSelector(button, { visible: true });
        const at = await page.$eval(button, b => { const r = b.getBoundingClientRect(); return [r.top, r.bottom, b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))]; });
        assert(at[0] >= 0 && at[1] <= height && at[2], `${game} ${lang} at ${width}x${height}: ${at}`);
      }
    }
  }
});
// Yev's Pixel (2026-12-28): Chrome said 100dvh was 54px more than the installed app had, and Pass was off the bottom.
await test('durak: installed on Android, Pass stays on the screen when Chrome reports too tall a height', async page => {
  const height = 969;
  await page.setViewport({ width: 484, height });
  // Headless Chrome can't pretend to be installed, so the served styles stand in for it.
  const installed = '(display-mode: standalone), (display-mode: fullscreen)';
  const file = await fs.readFile(path.join(ROOT, 'games/durak/style.css'), 'utf8');
  assert(file.includes(installed), 'Durak has no styles for the installed app');
  const css = file.replace(installed, 'all').replaceAll('100dvh', `${height + 54}px`);
  await page.setRequestInterception(true);
  page.on('request', r => r.url().endsWith('/games/durak/style.css')
    ? r.respond({ contentType: 'text/css', body: css }) : r.continue());
  await page.goto(base + '/games/durak/', { waitUntil: 'load' });
  await page.click('#btn-play');
  const bottom = await page.evaluate(async () => {
    const { state } = await import('/games/durak/state.js');
    const { renderAll } = await import('/games/durak/ui.js');
    const { clearAiTimeout } = await import('/games/durak/ai.js');
    clearAiTimeout();
    const card = (id, value, suit) => ({ id, value, suit });
    Object.assign(state, { attackerSeat: 0, defenderSeat: 1, prioritySeat: 0, phase: 'playing', trumpSuit: 4, attacksThisGame: 1 });
    state.field = { attacks: [card('a', 9, 3)], defenses: [card('b', 13, 3)] };
    state.players[0].hand = [card('c', 13, 4), card('d', 11, 3)];
    renderAll();
    return document.getElementById('btn-pass').getBoundingClientRect().bottom;
  });
  assert(bottom > 0 && bottom <= height, `Pass ends at ${bottom} on a ${height}px screen`);
});
// The same mistake in the other games: the part that fills the screen has to end where the screen does.
const FILLS_SCREEN = {
  'astro-salon': 'body', 'black-hole-in-one': '#game', 'durak-alchemist': '#game-container', 'durak-dungeon': '#app',
  'durak-tactics': 'body', 'hidden-object': 'body', 'keypad-quest': '#app', 'materials-run': 'body', 'maze-warden': '#app',
  'pachinko-bazaar': 'body', 'river-run': 'body', 'tysiacha': '#app',
  'line-up': 'body', 'drop-merge': 'body', 'block-fall': 'body', 'lamplighter': 'body',
};
await test('every game: installed on Android, it ends where the screen does when Chrome reports too tall a height', async page => {
  const installed = '(display-mode: standalone), (display-mode: fullscreen)';
  let height;
  await page.setRequestInterception(true);
  page.on('request', async r => {
    const { pathname } = new URL(r.url());
    const file = pathname.endsWith('/') ? pathname + 'index.html' : pathname;
    if (!/^\/(games\/[^/]+\/(style\.css|index\.html)|shared\/puzzle\/page\.css)$/.test(file)) return r.continue();
    const text = await fs.readFile(path.join(ROOT, file), 'utf8');
    r.respond({ contentType: MIME[path.extname(file)], body: text.replace(installed, 'all').replaceAll('100dvh', `${height + 54}px`) });
  });
  for (const [game, box] of Object.entries(FILLS_SCREEN)) {
    for (const [width, tall] of [[484, 969], [844, 340]]) {
      height = tall;
      await page.setViewport({ width, height });
      await page.goto(`${base}/games/${game}/`, { waitUntil: 'load' });
      const bottom = await page.$eval(box, b => b.getBoundingClientRect().bottom);
      assert(Math.abs(bottom - height) < 1, `${game} ends at ${bottom} on a ${width}x${height} screen`);
    }
  }
});
await test('keypad-quest: every key is on the screen, on short phones and wide windows', async page => {
  for (const [width, height] of [[390, 664], [375, 553], [1280, 640], [1024, 560], [844, 340]]) {
    await page.setViewport({ width, height });
    await page.goto(KQ, { waitUntil: 'load' });
    await page.click('#btn-play');
    const off = await page.$$eval('.t9-key', (keys, h) => keys.filter(k => k.getBoundingClientRect().bottom > h).length, height);
    assert(off === 0, `${off} keys below the screen at ${width}x${height}`);
  }
});

await test('river-run: the VR button is big in a headset and small on a phone or computer', async (page) => {
  await page.evaluateOnNewDocument(() => Object.defineProperty(navigator, 'xr', { value: { isSessionSupported: async () => true, addEventListener() {} } }));
  const share = async (agent) => {
    if (agent) await page.setUserAgent(agent);
    await page.goto(RR, { waitUntil: 'load' });
    await page.waitForFunction(() => document.getElementById('start-vr-button').style.display === '');
    return page.evaluate(() => { const b = document.getElementById('start-vr-button'); return [b.offsetWidth / b.parentElement.offsetWidth, b.offsetHeight]; });
  };
  const [small, height] = await share();
  assert(small < 0.5 && height >= 44, 'outside a headset it is small, and still 44px high: ' + [small, height]);
  const [big] = await share('Mozilla/5.0 (X11; Linux x86_64; Quest 3) AppleWebKit/537.36 Chrome/130.0 OculusBrowser/35.0 VR Safari/537.36');
  assert(big > 0.95, 'in a headset it is as wide as Start: ' + big);
});

// A pretend Quest 3 (Meta's WebXR emulator) for the VR tests.
// Meta's Quest 3 emulator, as window.quest, on every page opened from now on.
async function wearHeadset(page) {
  await page.evaluateOnNewDocument(await fs.readFile(path.join(ROOT, 'node_modules/iwer/build/iwer.min.js'), 'utf8') + `
    ;window.quest = new IWER.XRDevice(IWER.metaQuest3);
    if (parent === window) window.quest.installRuntime({ forceInstall: true });
    else {
      // A game in the town's frame draws for the town's headset, not one of its own. As on a
      // Quest, its page gets no frames from the browser while VR is on.
      window.XRWebGLLayer = parent.XRWebGLLayer;
      window.XRWebGLBinding = parent.XRWebGLBinding;
      for (const type of [WebGLRenderingContext, WebGL2RenderingContext]) type.prototype.makeXRCompatible = async () => {};
      if (parent.arcadeTown) {
        window.requestAnimationFrame = () => 0;
        window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
      }
    }`);
}
async function openInHeadset(page) {
  await wearHeadset(page);
  await page.goto(RR, { waitUntil: 'load' });
  await page.waitForFunction(() => document.getElementById('start-vr-button').style.display === '');
  await page.evaluate(() => {
    quest.position.set(0, 1.6, 0);
    // Puts a hand or controller at `from`, pointing at `to` (metres, player's view).
    window.point = (input, from, to) => {
      const m = new THREE.Matrix4().lookAt(new THREE.Vector3(...from), new THREE.Vector3(...to), new THREE.Vector3(0, 1, 0));
      const q = new THREE.Quaternion().setFromRotationMatrix(m);
      input.position.set(...from);
      input.quaternion.set(q.x, q.y, q.z, q.w);
    };
  });
  await page.click('#start-vr-button');
  await page.waitForFunction(() => inVR && renderer.xr.isPresenting);
  await sleep(400);
}
const START = [0, 1.39, -0.58];   // where Start hangs in front of the player
const boatX = page => page.evaluate(() => boat.position.x);

await test('river-run: VR with controllers — point and pull to start, steer, shoot, leave', async page => {
  await openInHeadset(page);
  await page.evaluate(() => { riverRunGame.mode = 'endless'; });   // the one that keeps a best score
  const button = (id, value) => page.evaluate((id, value) => quest.controllers.right.updateButtonValue(id, value), id, value).then(() => sleep(200));
  await page.evaluate(to => point(quest.controllers.right, [0.2, 1.3, -0.2], to), START);
  await sleep(200);
  await button('trigger', 1);
  await button('trigger', 0);
  assert(await page.evaluate(() => !isGameOver), 'pulling the trigger on Start did not start a run');

  await page.evaluate(() => quest.controllers.right.updateAxes('thumbstick', 1, 0));
  await sleep(300);
  await page.evaluate(() => quest.controllers.right.updateAxes('thumbstick', 0, 0));
  await sleep(100);
  const x = await boatX(page);
  assert(x < -0.3, 'thumbstick right did not steer right (river -x), got ' + x);

  await button('squeeze', 1);
  await page.evaluate(() => { quest.controllers.right.position.x -= 0.1; });
  await sleep(200);
  await button('squeeze', 0);
  const dragged = await boatX(page);
  assert(Math.abs(dragged - x - 2.6) < 0.2, `a 10 cm grip drag moved the boat ${dragged - x}, not 2.6`);

  // Point well to the side of the boat: the shot must go where the hand points.
  await page.evaluate(() => {
    spawnObstacle();
    const o = obstacles[obstacles.length - 1].mesh.position;
    o.x = -6; o.z = 22;
    point(quest.controllers.right, [0.2, 1.3, -0.2], [6 / 4.5, 1.6 - 4.5 / 4.5, -(22 + 8.1) / 4.5]);
  });
  await sleep(100);
  assert(await page.evaluate(() => scene.children.some(o => o.visible && o.userData.cross)) && await page.evaluate(() => localStorage.getItem('riverRun_sawAim') === 'true'), 'nothing marks what the shot will hit');
  await button('trigger', 1);
  await button('trigger', 0);
  await page.waitForFunction(() => score >= 5, { timeout: 5000 });

  // One controller: hold the stick and shoot with A in the same moment.
  await page.evaluate(() => quest.controllers.right.updateAxes('thumbstick', -1, 0));
  const from = await boatX(page);
  const before = await page.evaluate(() => projectilePool.length);
  await button('a-button', 1);
  assert(await page.evaluate(() => projectilePool.length) < before, 'A did not shoot');
  assert(await boatX(page) > from + 0.3, 'the boat did not keep moving while A was pressed');
  await button('a-button', 0);
  await page.evaluate(() => quest.controllers.right.updateAxes('thumbstick', 0, 0));

  await page.evaluate(() => renderer.xr.getSession().end());
  await page.waitForFunction(() => !inVR);
  const after = await page.evaluate(() => ({
    over: isGameOver, best: Number(localStorage.getItem('riverRunHighScore')),
    scale: camera.scale.x, points: waterParticles.material.size, fog: scene.fog
  }));
  assert(after.over && after.best >= 5, 'leaving VR did not end the run and save the score');
  assert(after.scale === 1 && after.points === 0.6 && !after.fog, 'the flat game was not put back: ' + JSON.stringify(after));
});

await test('river-run: VR with hands — touch to start, one hand steers and shoots, the other can shoot too, pause', async page => {
  await openInHeadset(page);
  await page.evaluate(() => { quest.primaryInputMode = 'hand'; });
  await sleep(300);
  // Push the right index fingertip through Start, from 10 cm in front of it.
  await page.evaluate(async to => {
    const hand = quest.hands.right;
    point(hand, [0, 1.4, -0.1], [0, 1.4, -1]);
    const tip = hand.anchorOffset('index-tip');
    for (let z = 0.1; z >= -0.02; z -= 0.01) {
      hand.position.set(to[0] - tip[0], to[1] - tip[1], to[2] + z - tip[2]);
      await new Promise(r => setTimeout(r, 40));
    }
  }, START);
  await sleep(200);
  assert(await page.evaluate(() => !isGameOver), 'touching Start did not start a run');

  // The right hand pressed Start, so the boat goes where it points: 1 m right, then 0.6 m left.
  const WATER = 1.6 - 4.5 / 4.5;
  const pointAtRiver = (side, x) => page.evaluate((side, x, y) =>
    point(quest.hands[side], [side === 'right' ? 0.2 : -0.2, 1.35, -0.3], [x, y, -2.2]), side, x, WATER);
  await pointAtRiver('left', -1.2);
  await pointAtRiver('right', 1);
  await sleep(700);
  assert(Math.abs(await boatX(page) + 4.5) < 0.3, 'the boat did not follow the right hand: ' + await boatX(page));
  await pointAtRiver('right', -0.6);
  await sleep(700);
  assert(Math.abs(await boatX(page) - 2.7) < 0.3, 'the boat did not follow the right hand left: ' + await boatX(page));

  // Either hand's pinch shoots, and the boat keeps following while it does.
  for (const side of ['right', 'left']) {
    const shots = await page.evaluate(() => { window.shotCount = 0; projectilePool.pop = function () { window.shotCount++; return Array.prototype.pop.call(this); }; return 0; });
    await page.evaluate(side => quest.hands[side].updatePinchValue(1), side);
    await sleep(200);
    await pointAtRiver('right', side === 'right' ? 0.4 : -0.4);
    await sleep(700);
    assert(await page.evaluate(() => window.shotCount) === shots + 1, `a ${side} pinch should shoot once`);
    assert(Math.abs(await boatX(page) - (side === 'right' ? -1.8 : 1.8)) < 0.3, `the boat stopped following during a ${side} pinch`);
    await page.evaluate(side => quest.hands[side].updatePinchValue(0), side);
    await sleep(150);
  }

  await page.evaluate(() => point(quest.hands.left, [-0.2, 1.35, -0.2], [-0.42, 1.54, -0.5]));   // at Pause
  await sleep(200);
  await page.evaluate(() => quest.hands.left.updatePinchValue(1));
  await sleep(200);
  await page.evaluate(() => quest.hands.left.updatePinchValue(0));
  await sleep(200);
  const timer = () => page.evaluate(() => obstacleSpawnTimer + obstacles.reduce((sum, o) => sum + o.mesh.position.z, 0));
  const before = await timer();
  await sleep(300);
  assert(await timer() === before, 'pinching Pause did not pause the river');

  // Resume hangs where Start does. A crash brings the menu back, and Play again starts over.
  const pinchStart = async () => {
    await page.evaluate(to => point(quest.hands.right, [0.2, 1.3, -0.1], to), START);
    await sleep(200);
    await page.evaluate(() => quest.hands.right.updatePinchValue(1));
    await sleep(200);
    await page.evaluate(() => quest.hands.right.updatePinchValue(0));
    await sleep(200);
  };
  await sleep(700);
  await pinchStart();
  assert(await timer() !== before, 'Resume did not set the river moving');
  await page.evaluate(() => {
    const rock = (spawnObstacle(), obstacles[obstacles.length - 1].mesh);
    rock.position.set(boat.position.x, boat.position.y, 2);
  });
  await page.waitForFunction(() => isGameOver, { timeout: 5000 });
  await sleep(900);
  await pinchStart();
  assert(await page.evaluate(() => !isGameOver && score === 0), 'Play again did not start a new run');
});

await test('river-run: a trip in VR shows the fork, and the sea brings the menu back', async page => {
  await openInHeadset(page);
  await page.evaluate(() => { riverRunGame.start(false); spawnObstacle = () => { obstacleSpawnTimer = 0; }; });
  await sleep(300);
  const ends = await page.evaluate(async () => {
    const wait = () => new Promise(r => setTimeout(r, 200));
    const seen = [];
    for (let i = 0; i < 2; i++) {
      trip.secondsLeft = 0.01;
      await wait();
      seen.push(!!riverRunGame.fork);
      for (let n = 0; n < 2000 && !gate.side; n++) updateGame(1);
      await wait();
      for (let n = 0; n < 700; n++) updateGame(1);
    }
    trip.secondsLeft = 0.01;
    for (let n = 0; n < 2000 && !isGameOver; n++) updateGame(1);
    await wait();
    return { seen, won, title: riverRunGame.outcome.title, inVR };
  });
  assert(ends.seen.every(Boolean) && ends.won && ends.inVR && /sea/.test(ends.title), 'VR trip: ' + JSON.stringify(ends));
});

await test('river-run: twenty restarts in a row each start the game loop and the music (SHS-066, p0-17)', async (page, pageErrors) => {
  await page.goto(RR, { waitUntil: 'load' });
  await sleep(1000);
  await rrRestarts(page, pageErrors, 20);
  // The music is the restarted sequence alone: 90 bpm quarter notes are two or
  // three in 1.5 s, and old sequences left on the Transport would add to them.
  const notes = await page.evaluate(() => new Promise(resolve => {
    let n = 0;
    const play = musicSynth.triggerAttackRelease.bind(musicSynth);
    musicSynth.triggerAttackRelease = (...args) => { n++; return play(...args); };
    setTimeout(() => resolve(n), 1500);
  }));
  assert(notes > 0, 'no music note played after the twentieth restart');
  assert(notes <= 4, notes + ' notes in 1.5 s: earlier runs\' sequences are still playing');
});

await test('river-run: restarts run even when Sequence.stop throws on a stopped Transport (SHS-066)', async (page, pageErrors) => {
  await page.goto(RR, { waitUntil: 'load' });
  await sleep(1000);
  // The fault made certain: what Tone did now and then, it now does every time.
  await page.evaluate(() => {
    const stop = Tone.Sequence.prototype.stop;
    Tone.Sequence.prototype.stop = function (...args) {
      if (Tone.Transport.state !== 'started') throw new RangeError('SHS-066 test: stop on a stopped Transport');
      return stop.apply(this, args);
    };
  });
  await rrRestarts(page, pageErrors, 5);
});

await test('river-run: a music restart that fails still starts the run (SHS-066)', async (page, pageErrors) => {
  await page.goto(RR, { waitUntil: 'load' });
  await sleep(1000);
  await page.click('#start-button');
  await rrRunStarted(page);
  await page.evaluate(() => gameOver());
  // Every music call the restart makes fails; the run must start without music.
  await page.evaluate(() => {
    Tone.Transport.start = () => { throw new Error('SHS-066 test: the Transport will not start'); };
  });
  await page.click('#start-button');
  await page.waitForFunction(() => !isGameOver && animationFrameId != null, { timeout: 5000, polling: 20 })
    .catch(() => { throw new Error('a failed music restart kept the run from starting' +
      (pageErrors.length ? ' — ' + pageErrors[0] : '')); });
});

// ── Arcade Town: the 3D page, where every game has a cabinet or a table ───────────────────

const TOWN = base + '/3d.html';
const standAt = (page, slug) => page.evaluate(async slug => {
  const { nearestOpen } = await import('/shared/3d/town.js');
  Object.assign(arcadeTown.spot, nearestOpen(arcadeTown.doors.find(d => d.game.slug === slug)));
}, slug);

await test('town: walk to a cabinet, play that game, and come back to the same spot', async page => {
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await page.evaluate(() => localStorage.setItem('mazeWarden_bestWave', '12'));
  assert(await page.evaluate(() => document.getElementById('play').hidden), 'Play shows with no game near');
  const x = await page.evaluate(() => arcadeTown.spot.x);
  await page.keyboard.down('d');
  await page.waitForFunction(x => arcadeTown.spot.x > x + 1, { timeout: 5000 }, x);
  await page.keyboard.up('d');

  await standAt(page, 'maze-warden');
  await page.waitForFunction(() => !document.getElementById('play').hidden, { timeout: 5000 });
  const label = await page.$eval('#play', a => a.textContent);
  assert(/Play Maze Warden.*wave 12/.test(label), 'the button says ' + label);
  const spot = await page.evaluate(() => ({ ...arcadeTown.spot }));
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#play')]);
  assert(new URL(page.url()).pathname === '/games/maze-warden/', 'opened ' + page.url());

  await page.click('#settings-hamburger-btn');
  await sleep(500);
  const header = await page.evaluate(() => {
    const box = id => document.getElementById(id).getBoundingClientRect();
    return { fits: box('settings-close-btn').right <= box('settings-panel').right, height: box('settings-town-link').height };
  });
  assert(header.fits && header.height >= 44, 'the drawer header is crowded: ' + JSON.stringify(header));
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#settings-town-link')]);
  await page.waitForFunction(() => window.arcadeTown && arcadeTown.state().door === 'maze-warden', { timeout: 5000 });
  const back = await page.evaluate(() => ({ ...arcadeTown.spot, start: document.getElementById('start').hidden }));
  assert(back.start && Math.hypot(back.x - spot.x, back.z - spot.z) < 0.5, 'did not come back to the door: ' + JSON.stringify(back));

  // Going home ends the visit: games opened from there have no way "back" to the town.
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.goto(base + '/games/durak/', { waitUntil: 'load' });
  assert(await page.$('#settings-town-link') === null, 'Town is offered to someone who came from the home page');
});

await test('town: tap the arcade to walk in, a cabinet to walk up to it, and again to play', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await page.waitForFunction(() => !document.getElementById('hint').hidden && document.getElementById('hint').textContent.includes('tap'), { timeout: 5000 });
  await sleep(3000);
  const onScreen = (what, slug) => page.evaluate((what, slug) => {
    const at = arcadeTown.doors.find(d => d.game.slug === slug);
    const p = (what === 'arcade' ? at.sign.position.clone().set(0, 5, -9) : at[what].getWorldPosition(at.sign.position.clone())).project(arcadeTown.camera);
    return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight];
  }, what, slug);
  await page.touchscreen.tap(...await onScreen('arcade', 'lab'));
  await page.waitForFunction(() => arcadeTown.spot.z < -11, { timeout: 15000 });
  assert(await page.evaluate(() => document.getElementById('hint').hidden), 'the hint stays after you have walked');
  await sleep(2500);

  await page.touchscreen.tap(...await onScreen('screen', 'river-run'));
  await page.waitForFunction(() => arcadeTown.state().door === 'river-run' && !document.getElementById('play').hidden, { timeout: 15000 });
  assert(new URL(page.url()).pathname === '/3d.html', 'the first tap opened the game from across the room');
  await sleep(2500);
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), onScreen('sign', 'river-run').then(at => page.touchscreen.tap(...at))]);
  assert(new URL(page.url()).pathname === '/games/river-run/', 'opened ' + page.url());
});

await test('town: dragging past a game does not choose it, and arrow keys stop a tapped walk', async page => {
  await page.setViewport({ width: 1024, height: 768 });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await standAt(page, 'durak');
  await sleep(2500);
  const at = await page.evaluate(() => {
    const p = arcadeTown.doors.find(d => d.game.slug === 'durak').sign.position.clone().project(arcadeTown.camera);
    return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight];
  });
  await page.mouse.move(...at);
  await page.mouse.down();
  await page.mouse.move(at[0] + 40, at[1]);
  await page.mouse.move(...at);
  await page.mouse.up();
  await sleep(300);
  assert(await page.evaluate(() => document.getElementById('game-layer').hidden), 'a drag opened the game');

  await page.evaluate(() => arcadeTown.walkTo({ x: 14, z: -24 }));
  await sleep(600);
  await page.keyboard.down('ArrowLeft');
  await sleep(200);
  await page.keyboard.up('ArrowLeft');
  const stopped = await page.evaluate(() => ({ ...arcadeTown.spot }));
  await sleep(800);
  const later = await page.evaluate(() => ({ ...arcadeTown.spot }));
  assert(Math.hypot(later.x - stopped.x, later.z - stopped.z) < 0.6, 'the walk went on after a key press');
});

// Goes to the mirror in the Wardrobe or the bench in the Workshop, and opens all the choices.
const goInto = async (page, slug) => {
  await standAt(page, { wardrobe: 'mirror', workshop: 'bench' }[slug]);
  await page.waitForFunction(at => arcadeTown.state().door === at, { timeout: 5000 }, { wardrobe: 'mirror', workshop: 'bench' }[slug]);
  await page.waitForFunction(() => !document.getElementById('play').hidden, { timeout: 5000 });
  await page.click('#play');
  await page.waitForSelector('#customize', { visible: true });
};

await test('town: the Wardrobe changes your look, saves it, and Back closes it', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  const pickIn = async (group, value) => {
    await page.evaluate(g => [...document.querySelectorAll('.groups button')].find(b => b.textContent === g).click(), group);
    await page.evaluate(v => document.querySelector(`#customize input[value="${v}"]`).click(), value);
  };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('arcadeTown_look')));
  await goInto(page, 'wardrobe');
  await pickIn('Hair', 'curls');
  await page.evaluate(() => [...document.querySelectorAll('.groups button')].find(b => b.textContent === 'Clothes').click());
  await page.click('[data-slot=back]');
  await page.click('[data-thing="back guitar"]');
  assert(await page.evaluate(() => [...document.querySelectorAll('#customize .row')].every(r => r.scrollWidth <= r.clientWidth + 1)), 'choices run off the side');
  const small = await page.evaluate(() => [...document.querySelectorAll('#customize button, #customize .choice')].filter(b => b.offsetHeight && (b.offsetHeight < 44 || b.offsetWidth < 44)).length);
  assert(small === 0, small + ' controls are smaller than a thumb');
  const look = await saved();
  assert(look.hair === 'curls' && look.back === 'guitar', 'saved ' + JSON.stringify(look));

  const spot = await page.evaluate(() => ({ ...arcadeTown.spot }));
  await page.keyboard.press('d');
  await sleep(500);
  assert(JSON.stringify(await page.evaluate(() => arcadeTown.spot)) === JSON.stringify(spot), 'you walk away while changing');
  await page.goBack();
  await page.waitForSelector('#customize', { hidden: true });
  assert(new URL(page.url()).pathname === '/3d.html', 'Back left the town');

  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await goInto(page, 'wardrobe');
  await page.evaluate(() => [...document.querySelectorAll('.groups button')].find(b => b.textContent === 'Hair').click());
  assert(await page.$eval('#customize input[value=curls]', i => i.checked), 'the look is gone after a reload');
  await page.evaluate(() => [...document.querySelectorAll('footer button')].find(b => b.textContent === 'Start over').click());
  assert((await saved()).hair === 'tuft', 'Start over kept the hair');
  await page.evaluate(() => document.querySelector('#customize .x').click());
  await page.waitForSelector('#customize', { hidden: true });
});

await test('town: you walk into the Wardrobe and the Workshop, put an outfit and a theme on, and walk out', async page => {
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  const inside = (x, what) => page.waitForFunction(x => Math.abs(arcadeTown.spot.x - x) < 7, { timeout: 8000 }, x).catch(() => { throw new Error(what); });
  const hold = async (key, until, what) => {
    await page.keyboard.down(key);
    try { await inside(until, what); } finally { await page.keyboard.up(key); }
  };
  const use = async slug => {
    await standAt(page, slug);
    await page.waitForFunction(slug => arcadeTown.state().door === slug, { timeout: 5000 }, slug);
    await page.click('#play');
  };
  await standAt(page, 'wardrobe');
  await hold('ArrowLeft', 300, 'walking at the Wardrobe’s door did not take you in');
  await use('outfit-3');
  assert(await page.evaluate(() => JSON.parse(localStorage.getItem('arcadeTown_look')).hat) === 'wizard', 'the outfit was not put on');
  assert(await page.$eval('#play-name', p => p.textContent) === 'You’re wearing it', 'nothing says that you wear it');
  await standAt(page, 'wardrobe-out');
  await hold('ArrowDown', -9, 'walking over the mat did not take you out');
  assert(await page.evaluate(() => arcadeTown.state().door) === 'wardrobe' || await page.evaluate(() => arcadeTown.spot.x) < -7, 'you did not come out at the Wardrobe');

  await use('workshop');
  await inside(340, 'the button at the Workshop’s door did not take you in');
  await use('theme-6');
  assert(await page.evaluate(() => JSON.parse(localStorage.getItem('arcadeTown_style')).trees) === 'lollipop', 'the candy theme was not used');
  await use('workshop-out');
  await inside(9, 'the way out of the Workshop did not work');

  // Only in there: outside, no button, key or menu row changes your look or the town's.
  await page.keyboard.press('b');
  await page.click('#settings-hamburger-btn');
  await page.waitForSelector('#town-unstuck', { visible: true });
  assert(await page.evaluate(() => document.getElementById('customize').hidden && !/wardrobe|workshop|your bag/i.test([...document.querySelectorAll('#hud button, #settings-panel button')].map(b => b.textContent + b.ariaLabel).join())), 'you can change clothes outside');
  await page.evaluate(() => { localStorage.removeItem('arcadeTown_look'); localStorage.removeItem('arcadeTown_style'); });
});

await test('town: in the Workshop a theme sets the whole town, one part can be changed, and it is saved', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  const press = text => page.evaluate(t => [...document.querySelectorAll('#customize button')].find(b => b.textContent === t).click(), text);
  const pick = value => page.evaluate(v => document.querySelector(`#customize input[value="${v}"]`).click(), value);
  const chosen = () => page.evaluate(() => [...document.querySelectorAll('#customize :checked')].map(i => i.value));
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('arcadeTown_style')));
  await goInto(page, 'workshop');
  assert((await chosen()).includes('sunny'), 'the town does not start sunny');
  await pick('snow');
  assert((await saved()).trees === 'pine', 'the snow theme has no pines');
  await press('Mix');
  await page.evaluate(() => document.querySelector('#customize input[name$="outdoors"][value="seaside"]').click());
  await press('Theme');
  assert(!await page.$('#customize input[name=theme]:checked') && (await saved()).trees === 'palm' && (await saved()).roofB === '#4a8df0', 'one change lost the theme');
  await sleep(500);
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  assert((await saved()).trees === 'palm', 'the town is gone after a reload');
  await goInto(page, 'workshop');
  await press('Surprise me');
  await press('Start over');
  assert((await chosen()).includes('sunny'), 'Start over did not bring the sunny town back');
});

await test('town: a globe in the Workshop brings special weather, paid when you walk out, and it can stop and go on', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.evaluate(() => { localStorage.removeItem('prize_saves'); localStorage.setItem('durak_wins', '10'); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  const press = async (slug, words) => {
    await standAt(page, slug);
    await page.waitForFunction(words => document.getElementById('play-name').textContent === words, { timeout: 5000 }, words).catch(() => { throw new Error('no button: ' + words); });
    await page.click('#play');
  };
  const saved = key => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  const outside = () => page.evaluate(async () => { const { START } = await import('/shared/3d/town.js'); Object.assign(arcadeTown.spot, { x: START.x, z: START.z }); });
  await press('globe-1', 'Let it snow');
  await press('globe-1', 'Put it back');
  await press('globe-2', 'Let it rain');
  assert(await saved('prize_saves') === null, 'it is paid for indoors');
  await outside();
  await page.waitForFunction(() => (JSON.parse(localStorage.getItem('prize_saves')) || {}).spent === 2, { timeout: 5000 }).catch(() => { throw new Error('it did not begin outside'); });
  assert(await page.$eval('#place', p => p.textContent) === 'Rain, and a rainbow!', 'nothing says so');
  assert(await page.$$eval('#hud button', all => !all.some(b => b.offsetHeight && /rain|weather/i.test(b.textContent))), 'the weather has a button outside');
  await press('globe-2', 'Stop the rain');
  const { on, left } = await saved('arcadeTown_weather');
  assert(!on && left.rain > 500, 'stopping it lost the time: ' + JSON.stringify(left));
  await press('globe-2', 'Let it rain');
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  assert(await page.evaluate(() => arcadeTown.weather.now()) === 'rain' && (await saved('prize_saves')).spent === 2, 'a closed page lost it, or it was paid twice');
  await page.evaluate(() => { while (arcadeTown.weather.minutes('rain') > 0 && arcadeTown.weather.tick(1) !== 'over'); });
  await page.evaluate(() => { localStorage.setItem('prize_saves', '{"spent":99999}'); });
  await standAt(page, 'globe-3');
  await page.waitForFunction(() => /not enough tickets/.test(document.getElementById('play-name').textContent), { timeout: 5000 });
  await page.evaluate(() => { for (const key of ['prize_saves', 'arcadeTown_weather', 'durak_wins']) localStorage.removeItem(key); });
});

await test('prizes: weather and dungeon items are picked with a tap over the town, and wait for you there', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.evaluate(() => { for (const key of ['prize_saves', 'arcadeTown_weather']) localStorage.removeItem(key); localStorage.setItem('durak_wins', '10'); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await standAt(page, 'prizes');
  await page.waitForFunction(() => arcadeTown.state().door === 'prizes', { timeout: 5000 });
  await page.click('#play');
  await page.waitForSelector('#game-layer iframe', { visible: true });
  const shop = await (await page.$('#game-layer iframe')).contentFrame();
  await shop.waitForSelector('[data-use=snow]');
  const tag = id => shop.$eval(`[data-use=${id}] span`, s => s.textContent);
  const tap = async id => {
    await shop.$eval(`[data-use=${id}]`, b => b.scrollIntoView({ block: 'center' }));
    await (await shop.$(`[data-use=${id}]`)).tap();
  };
  assert(await shop.evaluate(() => !document.querySelector('.site-header').offsetHeight && !document.getElementById('settings-hamburger-btn')?.offsetHeight), 'two bars, one under the other');
  assert(await shop.$$eval('[data-use]', all => all.length === 7 && all.every(b => b.offsetHeight >= 44)), 'something with a price is too small to tap');
  await tap('hammer');
  await tap('yoyo');
  await tap('jar');
  assert(await tag('hammer') === '2 tickets' && await tag('yoyo') === '✓ Ready' && await tag('jar') === '✓ Ready', 'one for each place');
  await tap('jar');
  await tap('friend');
  await tap('snow');
  assert(await tag('jar') === '2 tickets' && await tag('snow') === '✓ Ready', 'a second tap does not put it back');
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('prize_saves')));
  assert(!(await saved()).spent, 'paid for on the page');
  await page.click('#game-close');
  await page.waitForFunction(() => (JSON.parse(localStorage.getItem('prize_saves')) || {}).spent === 2, { timeout: 5000 }).catch(() => { throw new Error('the snow did not begin'); });
  await goToCellar(page);
  const has = await page.evaluate(() => { const { kit, side, armed, begun } = arcadeTown.cellar().run(); return [armed && kit, side, begun].join(); });
  assert(has === 'yoyo,friend,false', 'you hold ' + has);
  await page.evaluate(() => Object.assign(arcadeTown.spot, { x: 460, z: -5.2 }));
  await page.waitForFunction(() => arcadeTown.cellar().run().fighting, { timeout: 10000 });
  const { spent, picks } = await saved();
  assert(spent === 6 && !picks.cellar.hand && !picks.cellar.side, 'after the fight began: ' + spent + JSON.stringify(picks));
  await page.evaluate(() => { localStorage.setItem('prize_saves', '{"spent":99999}'); localStorage.removeItem('arcadeTown_weather'); });
  await page.goto(TOWN.replace('3d.html', 'prizes.html'), { waitUntil: 'load' });
  await page.waitForSelector('[data-use=rain]');
  await page.click('[data-use=rain]');
  assert(/to go/.test(await page.$eval('[data-use=rain] em', e => e.textContent)), 'it does not say what is missing');
  await page.evaluate(() => { for (const key of ['prize_saves', 'arcadeTown_weather', 'durak_wins']) localStorage.removeItem(key); });
});

await test('town: the board and the mini map open the map, a place takes you there, and the mini map can be off', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await sleep(3000);
  const at = await page.evaluate(() => {
    const p = arcadeTown.board.pointOf({ x: 0, z: 0 }).project(arcadeTown.camera);
    return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight];
  });
  assert(at[0] < 390, 'the board is off a phone screen');
  await page.touchscreen.tap(...at);
  await page.waitForSelector('#map', { visible: true, timeout: 5000 });
  const press = text => page.evaluate(t => [...document.querySelectorAll('#map button')].find(b => b.textContent === t).click(), text);
  await press('The garden');
  await page.waitForSelector('#map', { hidden: true });
  assert(await page.evaluate(() => arcadeTown.spot.z) < -20, 'you are not in the garden');

  await standAt(page, 'map');
  await page.waitForFunction(() => !document.getElementById('play').hidden, { timeout: 5000 });
  assert(await page.$eval('#play', a => a.textContent.trim()) === 'Open the map', 'no prompt at the map board');
  await page.keyboard.press('e');
  await page.waitForSelector('#map', { visible: true, timeout: 5000 });
  await page.click('#map-close');
  await page.waitForSelector('#map', { hidden: true });
  assert(await page.$eval('#mini canvas', c => c.offsetWidth) > 80, 'no mini map at first');
  await page.click('#mini');
  await page.waitForSelector('#map', { visible: true });
  await page.click('#map label');
  await page.goBack();
  await page.waitForSelector('#map', { hidden: true });
  assert(new URL(page.url()).pathname === '/3d.html', 'Back left the town');
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  assert(await page.$eval('#mini canvas', c => c.offsetWidth) === 0, 'the mini map came back by itself');
  await page.click('#mini');
  await page.waitForSelector('#map', { visible: true });
  await page.click('#map label');
  assert(await page.evaluate(() => localStorage.getItem('arcadeTown_minimap')) === 'on', 'it does not come back on');
});

await test('town: a second finger, Q, and the trackpad turn the view, and up still walks away from you', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await sleep(2500);
  const first = await page.touchscreen.touchStart(100, 500);
  const second = await page.touchscreen.touchStart(300, 500);
  await second.move(200, 500);
  await second.end();
  await first.end();
  await page.waitForFunction(() => !document.getElementById('north').hidden, { timeout: 3000 });
  assert(await page.evaluate(() => arcadeTown.spot.z === 6 && arcadeTown.spot.x === 0), 'two fingers moved you');
  await sleep(1500);
  const away = await page.evaluate(() => {
    const d = arcadeTown.camera.getWorldDirection(arcadeTown.camera.position.clone());
    return [d.x, d.z];
  });
  assert(Math.abs(away[0]) > 0.4, 'the view did not turn');
  await page.keyboard.down('w');
  await sleep(900);
  await page.keyboard.up('w');
  const moved = await page.evaluate(() => [arcadeTown.spot.x, arcadeTown.spot.z - 6]);
  assert((moved[0] * away[0] + moved[1] * away[1]) / Math.hypot(...moved) / Math.hypot(...away) > 0.95, `up walked ${moved} while the camera looks ${away}`);
  await page.click('#north');
  await sleep(1500);
  assert(await page.evaluate(() => Math.abs(arcadeTown.camera.getWorldDirection(arcadeTown.camera.position.clone()).x) < 0.05), 'Reset view did not turn it back');
});

const inMenu = async (page, group, choice) => {
  await page.click('#settings-hamburger-btn');
  await page.waitForSelector(`[aria-label="${group}"]`);
  await sleep(400);
  await page.evaluate((g, c) => [...document.querySelectorAll(`[aria-label="${g}"] button`)].find(b => b.textContent === c).click(), group, choice);
};

await test('town: one thumb walks from either side, off a button too, and jumps and steers', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await sleep(1500);
  const at = () => page.evaluate(() => ({ ...arcadeTown.spot }));
  const put = (x, z) => page.evaluate(s => Object.assign(arcadeTown.spot, s, { up: 0 }), { x, z });
  const until = (what, words, ...args) => page.waitForFunction(what, { timeout: 5000 }, ...args).catch(() => { throw new Error(words); });
  for (const x of [60, 330]) {
    await put(0, 6);
    const thumb = await page.touchscreen.touchStart(x, 560);
    await thumb.move(x, 510);
    await until(() => arcadeTown.spot.z < 5, `a thumb at ${x} does not walk`);
    await thumb.end();
  }
  await sleep(600);
  // Jump: straight up where you stand, and sliding off it steers you, still in the air.
  const [jx, jy] = await page.$eval('#jump', e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  await put(0, 6);
  let thumb = await page.touchscreen.touchStart(jx, jy);
  await until(() => arcadeTown.spot.up > 0.1, 'a press does not jump at once');
  assert((await at()).z === 6, 'a press alone walks');
  await thumb.move(jx, jy - 60);
  await until(() => arcadeTown.spot.z < 5, 'sliding off Jump does not steer');
  await thumb.end();
  await until(() => arcadeTown.spot.up === 0, 'you do not land');
  const landed = await at();
  await sleep(400);
  assert((await at()).z === landed.z, 'you go on after the thumb is gone');
  // Let go of the stick, press Jump: a leap the way you went, and you stand where you land.
  await put(0, 6);
  thumb = await page.touchscreen.touchStart(330, 560);
  await thumb.move(330, 510);
  await sleep(300);
  await thumb.end();
  const left = await at();
  await page.touchscreen.tap(jx, jy);
  await until(z => arcadeTown.spot.up === 0 && arcadeTown.spot.z < z - 1, 'the jump does not leap on', left.z);
  await sleep(200);
  const stood = await at();
  await sleep(300);
  assert((await at()).z === stood.z, 'the leap never ends');
  // Jump held and another thumb on the ground: that one walks.
  await put(0, 6);
  thumb = await page.touchscreen.touchStart(jx, jy);
  const other = await page.touchscreen.touchStart(90, 560);
  await other.move(90, 510);
  await until(() => arcadeTown.spot.z < 5, 'with Jump held, the other thumb does not walk');
  await other.end();
  await thumb.end();
  // At a game: sliding off Play walks away and opens nothing, a tap still plays.
  await page.evaluate(() => { const d = arcadeTown.doors.find(d => d.game.slug === 'line-up') || arcadeTown.doors[0]; Object.assign(arcadeTown.spot, d.stand, { up: 0 }); });
  await page.waitForSelector('#play:not([hidden])');
  const url = page.url(), before = await at();
  const [px, py] = await page.$eval('#play', e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  thumb = await page.touchscreen.touchStart(px, py);
  await thumb.move(px, py - 20);
  await thumb.move(px, py + 40);
  await until(b => Math.hypot(arcadeTown.spot.x - b.x, arcadeTown.spot.z - b.z) > 0.5, 'sliding off Play does not walk', before);
  await thumb.end();
  await sleep(300);
  assert(page.url() === url, 'sliding off Play opened the game');
  // Jump on the other side.
  await inMenu(page, 'Jump button', 'Left');
  assert(await page.$eval('#jump', b => b.className) === 'left' && await page.evaluate(() => localStorage.getItem('arcadeTown_jumpSide')) === 'left', 'Jump does not change sides');
  await page.evaluate(() => localStorage.removeItem('arcadeTown_jumpSide'));
});

await test('town: with two thumbs the right one looks around while the left one walks, and a tap still goes there', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.evaluateOnNewDocument(() => { if (!localStorage.getItem('arcadeTown_thumb')) localStorage.setItem('arcadeTown_thumb', 'on'); });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await sleep(2500);
  const at = () => page.evaluate(() => { const d = arcadeTown.camera.getWorldDirection(arcadeTown.camera.position.clone()); return { ...arcadeTown.spot, east: d.x }; });
  // The right thumb first and alone: you look, and stay where you are.
  const right = await page.touchscreen.touchStart(300, 520);
  await right.move(260, 520);
  await sleep(900);
  const looked = await at();
  assert(looked.x === 0 && looked.z === 6 && Math.abs(looked.east) > 0.1, 'the right thumb does not only look: ' + JSON.stringify(looked));
  // The left one joins it, and both work.
  const left = await page.touchscreen.touchStart(90, 520);
  await left.move(90, 470);
  await sleep(500);
  await right.move(200, 520);
  await sleep(900);
  const both = await at();
  assert(both.z < 5 && Math.abs(both.east) > Math.abs(looked.east) + 0.1, 'both thumbs do not work at once: ' + JSON.stringify(both));
  await left.end();
  await right.end();
  await page.click('#north');
  await sleep(1200);
  const before = await at();
  await page.touchscreen.tap(270, 560);
  await page.waitForFunction(b => Math.hypot(arcadeTown.spot.x - b.x, arcadeTown.spot.z - b.z) > 0.5, { timeout: 5000 }, before).catch(() => { throw new Error('a tap on the right goes nowhere'); });
  // Switched off, a drag on the right walks.
  await inMenu(page, 'Play with', 'One thumb');
  assert(await page.evaluate(() => localStorage.getItem('arcadeTown_thumb')) === 'off', 'the switch does nothing');
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await sleep(1500);
  const start = await at(), thumb = await page.touchscreen.touchStart(300, 520);
  await thumb.move(300, 470);
  await sleep(900);
  await thumb.end();
  assert((await at()).z < start.z - 0.5, 'switched off, the right side does not walk');
  await page.evaluate(() => localStorage.removeItem('arcadeTown_thumb'));
});

await test('town: you walk to the yard behind the arcade, its stones sing, and you decorate a spot for nothing', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.evaluate(() => { localStorage.removeItem('small_finds'); localStorage.removeItem('arcadeTown_style'); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  const onMap = async () => {
    await page.click('#mini');
    await page.waitForSelector('#map', { visible: true });
    const shown = await page.evaluate(() => [...document.querySelectorAll('#map-sheet button')].some(b => b.textContent === 'The back yard' && !b.hidden));
    await page.click('#map-close');
    await page.waitForSelector('#map', { hidden: true });
    return shown;
  };
  assert(!await onMap(), 'the map gives the yard away');
  // From the garden, along the lane behind the arcade.
  await page.evaluate(() => { Object.assign(arcadeTown.spot, { x: 8, z: -23.3 }); arcadeTown.walkTo({ x: -7.8, z: -23 }); });
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('small_finds') || '{}')['town-yard'], { timeout: 15000 });
  await sleep(1200);
  // Nothing in the arcade hides you while you are behind it, and it is back when you are not.
  const cabinet = () => page.evaluate(() => arcadeTown.doors.find(d => d.cabinet).cabinet.visible);
  assert(!await cabinet(), 'the arcade’s games hide you');
  assert(await onMap(), 'the yard is not on the map');
  const { STONES } = await page.evaluate(() => import('/shared/3d/town.js').then(({ STONES }) => ({ STONES })));
  for (const { x, z } of STONES) {
    await page.evaluate((x, z) => Object.assign(arcadeTown.spot, { x, z }), x, z);
    await sleep(200);
  }
  assert(await page.evaluate(() => 'town-stones' in JSON.parse(localStorage.getItem('small_finds'))), 'the eight stones did nothing');

  await standAt(page, 'standYard');
  await page.waitForFunction(() => document.getElementById('play-name').textContent === 'Decorate this spot' && !document.getElementById('play').hidden, { timeout: 5000 });
  await page.click('#play');
  await page.waitForSelector('#customize', { visible: true });
  assert(await page.$eval('input[name=where][value=standYard]', i => i.checked), 'it is about another spot');
  assert(await page.evaluate(() => [...document.querySelectorAll('#customize fieldset')].filter(f => !f.hidden).length) === 2, 'it asks about more than this spot');
  await page.evaluate(() => document.querySelector('input[name=standYard][value=pots]').click());
  assert((await page.evaluate(() => JSON.parse(localStorage.getItem('arcadeTown_style')))).standYard === 'pots', 'the flower pots were not saved');
  const button = text => page.evaluate(t => [...document.querySelectorAll('#customize footer button')].find(b => b.textContent === t).click(), text);
  const yardNow = () => page.evaluate(() => JSON.parse(localStorage.getItem('arcadeTown_style')));
  await button('Surprise me');
  assert(!['none', 'pots'].includes((await yardNow()).standYard) && (await yardNow()).trees === 'round', 'a surprise here changed something else');
  await button('Start over');
  assert((await yardNow()).standYard === 'none', 'Start over left it there');
  await page.evaluate(() => document.querySelector('input[name=standYard][value=pots]').click());
  await page.evaluate(() => document.querySelector('input[name=where][value=standPorch]').click());
  await page.evaluate(() => document.querySelector('input[name=standPorch][value=bench]').click());
  await page.click('#customize .x');
  await page.waitForFunction(() => document.getElementById('play-name').textContent === 'Change the decoration', { timeout: 5000 });
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('arcadeTown_style')));
  assert(kept.standPorch === 'bench' && kept.standYard === 'pots' && !('where' in kept), 'saved: ' + JSON.stringify(kept));
  await page.evaluate(() => Object.assign(arcadeTown.spot, { x: 0, z: 4 }));
  await sleep(700);
  assert(await cabinet(), 'the arcade stayed empty');
  await page.evaluate(() => { localStorage.removeItem('small_finds'); localStorage.removeItem('arcadeTown_style'); });
});

await test('town: Durak opens over the town, your music goes on, and Back or its links leave it', async page => {
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.evaluate(() => {
    Object.keys(localStorage).filter(k => k.startsWith('music_')).forEach(k => localStorage.removeItem(k));
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await standAt(page, 'durak');
  await page.waitForFunction(() => !document.getElementById('play').hidden, { timeout: 5000 });
  const open = async () => {
    await page.click('#play');
    const frame = await (await page.waitForSelector('#game-layer iframe', { visible: true })).contentFrame();
    await frame.waitForSelector('#btn-play', { visible: true });
    return frame;
  };
  let frame = await open();
  await frame.click('#btn-play');
  await frame.waitForSelector('#start-overlay', { hidden: true, timeout: 5000 });
  assert(await frame.$('#settings-music-section .ks-song') === null, 'two music players at once');
  assert(!await page.evaluate(() => KamekoMusic.isPlaying()), 'music started by itself in the town');
  assert(await page.$eval('#game-sound', b => getComputedStyle(b).visibility) === 'hidden', 'a music button with no music');
  const spot = await page.evaluate(() => ({ ...arcadeTown.spot }));

  await page.goBack();
  await page.waitForFunction(() => document.getElementById('game-layer').hidden, { timeout: 5000 });
  assert(new URL(page.url()).pathname === '/3d.html', 'Back left the town');
  const now = await page.evaluate(() => ({ ...arcadeTown.spot, frames: document.querySelectorAll('iframe').length }));
  assert(now.x === spot.x && now.z === spot.z && now.frames === 0, 'not back at the table: ' + JSON.stringify(now));

  await page.click('#settings-hamburger-btn');
  await sleep(400);
  await menuTab(page, 'music');
  await page.click('.ks-song-btn');
  await page.waitForFunction(() => KamekoMusic.isPlaying(), { timeout: 5000 });
  await page.evaluate(() => KamekoSettings.closeDrawer());
  await sleep(500);
  await page.waitForFunction(() => !document.getElementById('play').hidden, { timeout: 5000 });
  await open();
  assert(await page.evaluate(() => KamekoMusic.isPlaying()), 'the song stopped when the game opened');
  await page.click('#game-sound');
  assert(!await page.evaluate(() => KamekoMusic.isPlaying()), 'the button did not pause the song');
  await page.click('#game-close');
  await page.waitForFunction(() => document.getElementById('game-layer').hidden, { timeout: 5000 });

  frame = await open();
  await frame.click('#settings-hamburger-btn');
  await sleep(500);
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), frame.click('#settings-home-link')]);
  assert(/\/(index\.html)?$/.test(new URL(page.url()).pathname), 'Home opened inside the layer: ' + page.url());
});

await test('town: in a headset’s browser window a press, the stick on the screen and the thumbstick all walk', async page => {
  await page.setViewport({ width: 1280, height: 670 });
  await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64; Quest 3) AppleWebKit/537.36 Chrome/130.0 OculusBrowser/35.0 VR Safari/537.36');
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForFunction(() => window.arcadeTown);
  if (await page.$eval('#start', s => !s.hidden)) await page.click('#enter');
  await page.waitForSelector('#pad-stick', { visible: true });
  const at = () => page.evaluate(() => ({ ...arcadeTown.spot }));
  const moved = (from, what) => page.waitForFunction(f => Math.hypot(arcadeTown.spot.x - f.x, arcadeTown.spot.z - f.z) > 0.6, { timeout: 6000 }, from)
    .catch(() => { throw new Error(what + ' did not walk'); });
  const rest = async () => { await sleep(400); return at(); };

  // A press that drifts 22 pixels before it ends, as a pointing hand's does.
  let from = await at();
  await page.mouse.move(640, 560);
  await page.mouse.down();
  await page.mouse.move(655, 576, { steps: 3 });
  await page.mouse.up();
  await moved(from, 'a shaky press on the ground');
  await page.waitForFunction(() => { const s = arcadeTown.spot, was = window.last; window.last = { ...s }; return was && was.x === s.x && was.z === s.z; }, { polling: 300, timeout: 8000 });

  from = await rest();
  const box = await (await page.$('#pad-stick')).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 25);
  await page.mouse.down();
  await moved(from, 'holding the top of the stick');
  await page.mouse.up();
  const stopped = await rest();
  assert(stopped.z < from.z - 0.5, 'the top of the stick does not walk away from you');
  await sleep(300);
  assert((await at()).z === stopped.z, 'letting go of the stick did not stop you');

  // The Quest's browser passes a thumbstick on as scrolling; pulled back, the page scrolls down.
  await page.mouse.move(640, 300);
  for (let i = 0; i < 12; i++) {
    await page.mouse.wheel({ deltaY: 40 });
    await sleep(80);
  }
  assert((await at()).z > stopped.z + 0.5, 'the thumbstick did not walk');
  assert(await page.$eval('#north', n => n.hidden), 'the thumbstick turned the view');
});

await test('town: a phone that can open VR walks at once, and VR is a small button with a card that closes', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.evaluateOnNewDocument(() => Object.defineProperty(navigator, 'xr', { value: { isSessionSupported: async () => true, addEventListener() {} } }));
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await sleep(500);
  assert(await page.$eval('#start', s => s.hidden), 'the VR start screen covers the town');
  await page.click('#hint-close');
  assert(await page.$eval('#hint', h => h.offsetHeight) === 0, 'the X did not close the hint');
  for (const close of [() => page.click('#vr-close'), () => page.touchscreen.tap(195, 40), () => page.goBack(), () => page.keyboard.press('Escape')]) {
    await page.click('#vr-open');
    await page.waitForSelector('#vr-info .vr-button', { visible: true });
    await close();
    await page.waitForSelector('#vr-info', { hidden: true, timeout: 5000 });
  }
  await page.goto(TOWN.replace('3d.html', 'index.html'), { waitUntil: 'load' });
  await sleep(500);
  assert(await page.$eval('#vrRiverRun', a => a.hidden), 'the arcade puts VR first on a phone');
});

await test('town: the fountain, the pond, a lamp and a tree do something when you touch them, and the sounds can be off', async page => {
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  const played = name => page.waitForFunction(name => arcadeTown.wonders.played[name], { timeout: 5000 }, name).catch(() => { throw new Error(name + ' did nothing'); });
  await standAt(page, 'fountain');
  await page.waitForFunction(() => document.getElementById('play-name').textContent === 'Toss a coin', { timeout: 5000 });
  await page.click('#play');
  await played('fountain');
  await standAt(page, 'pond');
  await page.waitForFunction(() => arcadeTown.state().door === 'pond', { timeout: 5000 });
  await page.keyboard.press('e');
  await played('pond');
  // A lamp and a tree have no button: click them, from where you are.
  for (const [name, spot] of [['lamp 1', { x: -1, z: 7 }], ['tree 1', { x: -5, z: -2.5 }]]) {
    await page.evaluate(spot => Object.assign(arcadeTown.spot, spot), { ...spot, z: spot.z + (name === 'lamp 1' ? 5 : 0) });
    await sleep(1800);
    const at = await page.evaluate(name => {
      const { wonders, camera } = arcadeTown, target = wonders.targets.find(t => wonders.nameOf(t) === name);
      const p = target.position.clone().project(camera);
      return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, spot: { ...arcadeTown.spot } };
    }, name);
    await page.mouse.click(at.x, at.y);
    await played(name);
    await sleep(300);
    assert(await page.evaluate(s => Math.hypot(arcadeTown.spot.x - s.x, arcadeTown.spot.z - s.z) < 0.05, at.spot), 'tapping it walked you away');
  }
  const seen = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('small_finds'))).filter(id => id.startsWith('town-')).sort());
  assert(seen.join() === 'town-fountain,town-lamp,town-pond,town-tree', 'your stats missed a surprise: ' + seen);
  await page.click('#settings-hamburger-btn');
  await page.waitForSelector('#town-sounds');
  await page.evaluate(() => document.getElementById('town-sounds').click());
  assert(await page.evaluate(() => localStorage.getItem('arcadeTown_muted')) === 'true', 'the sounds could not be switched off');
  await page.evaluate(() => localStorage.removeItem('arcadeTown_muted'));
});

await test('town: you jump up the steps to the arcade’s roof, find golden picks, and an awning bounces you', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#jump:not([hidden])');
  const put = (x, z, up = 0) => page.evaluate(s => Object.assign(arcadeTown.spot, s), { x, z, up });
  const until = (test, what) => page.waitForFunction(test, { timeout: 6000 }).catch(async () => { throw new Error(what + ', at ' + await page.evaluate(() => JSON.stringify(arcadeTown.spot))); });
  const overlap = await page.evaluate(() => {
    const [a, b] = ['jump', 'mini'].map(id => document.getElementById(id).getBoundingClientRect());
    return a.width < 44 || a.right > innerWidth || a.bottom > innerHeight - 92 || a.top < b.bottom;
  });
  assert(!overlap, 'the Jump button is too small or in the way');
  // The button under a thumb: up on the first step. Its far side is a wall until you jump.
  await put(10.6, -7.8);
  await page.keyboard.down('ArrowUp');
  await sleep(700);
  assert(await page.evaluate(() => arcadeTown.spot.up) === 0, 'you walked up a step without jumping');
  await page.keyboard.up('ArrowUp');
  await put(10.6, -7.8);
  await page.tap('#jump');
  await page.keyboard.down('ArrowUp');
  await until(() => arcadeTown.spot.up > 0.9 && arcadeTown.spot.z < -8.3, 'the Jump button did not take you up the first step');
  await page.keyboard.up('ArrowUp');
  // Space does the same.
  for (const [n, top] of [[2, 1.9], [3, 2.85], [4, 3.8]]) {
    await page.waitForFunction(top => Math.abs(arcadeTown.spot.up - top) < 0.02, { timeout: 5000 }, top - 0.95);
    await put(10.6, -9.2 - 2.3 * (n - 2), top - 0.95);
    await page.keyboard.down('ArrowUp');
    await page.keyboard.press('Space');
    await page.waitForFunction(z => arcadeTown.spot.z < z, { timeout: 5000 }, -9.2 - 2.3 * (n - 1) + 0.5);
    await page.keyboard.up('ArrowUp');
  }
  await until(() => Math.abs(arcadeTown.spot.up - 3.8) < 0.02, 'Space did not take you to the fourth step');
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.press('Space');
  await until(() => arcadeTown.spot.x < 8.5, 'you did not reach the roof');
  await page.keyboard.up('ArrowLeft');
  await until(() => Math.abs(arcadeTown.spot.up - 4.7) < 0.02, 'you are not on the roof');
  assert(await page.evaluate(() => 'steps' in JSON.parse(localStorage.getItem('arcadeTown_picks')) && 'town-roof' in JSON.parse(localStorage.getItem('small_finds'))), 'the climb was not remembered');
  assert(await page.evaluate(() => arcadeTown.state().door) === null, 'a game under the roof offers itself');
  // Off the front, onto the awning: it throws you up again, and further on you land on the square.
  await put(7, -8, 4.7);
  await page.evaluate(() => { window.highest = 0; const see = () => { if (arcadeTown.spot.up < 3.7) window.low = true; if (window.low) window.highest = Math.max(window.highest, arcadeTown.spot.up); requestAnimationFrame(see); }; see(); });
  await until(() => window.highest > 5.2, 'the awning did not bounce you');
  await page.keyboard.down('ArrowDown');
  await until(() => arcadeTown.spot.up === 0 && arcadeTown.spot.z > -7.5, 'you did not land on the square');
  await page.keyboard.up('ArrowDown');
  // In the arcade there is nothing to jump on, and no button.
  await put(0, -11);
  await until(() => document.getElementById('jump').hidden, 'the Jump button is there in the arcade');
  await page.evaluate(() => { localStorage.removeItem('arcadeTown_picks'); localStorage.removeItem('small_finds'); });
});

await test('town: pick up a cabinet, swap it with another, and put all of them back', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.removeItem('arcadeTown_games'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  const says = (id, text) => page.waitForFunction((id, text) => { const e = document.getElementById(id); return !e.hidden && e.textContent.includes(text); }, { timeout: 5000 }, id, text)
    .catch(async () => { throw new Error(`#${id} does not say ${text}, but ${await page.$eval('#' + id, e => e.hidden + ' ' + e.textContent)}`); });
  const at = slug => page.evaluate(slug => { const d = arcadeTown.doors.find(d => d.game.slug === slug); return { x: d.cabinet.position.x, z: d.cabinet.position.z, size: d.cabinet.scale.x, sign: d.sign.position.x }; }, slug);
  const river = await at('river-run'), maze = await at('maze-warden');
  await standAt(page, 'river-run');
  await says('shift', 'Grab and move');
  const fits = await page.evaluate(() => {
    const box = id => document.getElementById(id).getBoundingClientRect();
    return box('shift-move').height >= 44 && box('shift').bottom <= box('play').top;
  });
  assert(fits, 'Grab and move is too small or on top of Play');
  await page.tap('#shift-move');
  await says('shift', 'Take River Run to another game');
  await says('play', 'Put it back here');
  // Cancel, and pick it up again.
  await page.tap('#shift-move');
  await says('play', 'Play River Run');
  await page.tap('#shift-move');
  await standAt(page, 'maze-warden');
  await says('play', 'Swap with Maze Warden');
  await page.waitForFunction(() => arcadeTown.doors.find(d => d.game.slug === 'river-run').cabinet.scale.x < 0.4, { timeout: 5000 });
  await page.tap('#play');
  await says('play', 'Play River Run');
  await sleep(2500);
  const now = await at('river-run'), other = await at('maze-warden');
  assert(Math.abs(now.x - maze.x) < 0.05 && Math.abs(now.size - 1) < 0.02 && now.sign === maze.x, 'River Run is not in its new place: ' + JSON.stringify(now));
  assert(Math.abs(other.x - river.x) < 0.05 && other.sign === river.x, 'Maze Warden did not take the old place');
  // It stays that way, and a backup carries it.
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  assert(Math.abs((await at('river-run')).x - maze.x) < 0.05, 'the new place was forgotten');
  // Walking out with a game puts it back.
  await standAt(page, 'river-run');
  await says('shift', 'Put all back');
  await page.tap('#shift-move');
  await page.evaluate(() => Object.assign(arcadeTown.spot, { x: 0, z: 0 }));
  await page.waitForFunction(() => document.getElementById('shift').hidden, { timeout: 5000 });
  await standAt(page, 'river-run');
  await says('shift', 'Put all back');
  await page.tap('#shift-reset');
  await sleep(2500);
  assert(Math.abs((await at('river-run')).x - river.x) < 0.05 && Math.abs((await at('maze-warden')).x - maze.x) < 0.05, 'the games did not go back');
  await page.evaluate(() => localStorage.removeItem('arcadeTown_games'));
});

await test('town: in VR you swap two games, the menu finds them, and puts them back', async page => {
  await wearHeadset(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(() => quest.position.set(0, 1.6, 0));
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await sleep(500);
  const go = async slug => {
    await page.evaluate(slug => { arcadeTown.vr.menu.open(null, 'go'); arcadeTown.vr.menu.press('go ' + slug); }, slug);
    await page.waitForFunction(slug => arcadeTown.state().door === slug, { timeout: 5000 }, slug);
    await sleep(500);
  };
  const press = id => page.evaluate(id => arcadeTown.vr.panel.press(id), id);
  const x = slug => page.evaluate(slug => arcadeTown.doors.find(d => d.game.slug === slug).x, slug);
  const [line, block] = [await x('line-up'), await x('block-fall')];
  await go('line-up');
  await press('more');
  await go('block-fall');
  await press('play');
  await page.waitForFunction(() => arcadeTown.state().door === 'line-up', { timeout: 5000 });
  assert(await page.evaluate(() => arcadeTown.screen() === null), 'swapping opened a game');
  assert(await x('line-up') === block && await x('block-fall') === line, 'they did not swap');
  await go('block-fall');
  assert(Math.abs(await page.evaluate(() => arcadeTown.spot.x) - line) < 1, 'the menu took you to where the game used to be');
  await page.evaluate(() => { arcadeTown.vr.menu.open(null, 'settings'); arcadeTown.vr.menu.press('gamesBack'); });
  await sleep(300);
  assert(await x('line-up') === line && await x('block-fall') === block, 'the menu did not put them back');
  await page.evaluate(() => localStorage.removeItem('arcadeTown_games'));
});

await test('town: Shift runs, and so does a thumb pulled past the stick’s ring', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  // Meters a second the page itself counts, over the open square and the way south.
  const speed = () => page.evaluate(async () => {
    Object.assign(arcadeTown.spot, { x: 0, z: -4, up: 0 });
    await new Promise(r => setTimeout(r, 700));
    const from = { ...arcadeTown.spot };
    let time = 0, last = performance.now();
    while (time < 0.8) {
      const now = await new Promise(requestAnimationFrame);
      time += Math.min(0.05, Math.max(0, (now - last) / 1000));       // as the game counts it
      last = now;
    }
    return Math.hypot(arcadeTown.spot.x - from.x, arcadeTown.spot.z - from.z) / time;
  });
  await page.keyboard.down('ArrowDown');
  const walking = await speed();
  await page.keyboard.down('Shift');
  const running = await speed();
  await page.keyboard.up('Shift');
  const after = await speed();
  await page.keyboard.up('ArrowDown');
  const seen = [walking, running, after].map(v => v.toFixed(1)).join(', ');
  assert(walking > 2.5 && running > walking * 1.35 && after < running * 0.8, 'walk, run, walk: ' + seen);

  const runs = () => page.$eval('#stick', e => !e.hidden && e.classList.contains('run'));
  const finger = await page.touchscreen.touchStart(195, 500);
  await finger.move(195, 555);
  await sleep(100);
  assert(!await runs(), 'a thumb on the ring already runs');
  await finger.move(195, 600);
  await sleep(100);
  assert(await runs(), 'a thumb past the ring does not run');
  const thumb = await speed();
  assert(thumb > walking * 1.35, 'the thumb runs at ' + thumb.toFixed(1));
  await finger.move(195, 550);
  await sleep(100);
  assert(!await runs(), 'back on the ring it still runs');
  await finger.end();
  assert(!await runs(), 'the stick stayed');
});

await test('town: pushing without getting anywhere offers the way back to the square, and so does the menu', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  const put = (x, z, up = 0) => page.evaluate(s => Object.assign(arcadeTown.spot, s), { x, z, up });
  const home = () => page.waitForFunction(() => Math.hypot(arcadeTown.spot.x, arcadeTown.spot.z - 6) < 0.5 && arcadeTown.spot.up === 0, { timeout: 5000 });
  // Walking about offers nothing.
  await put(0, 0);
  await page.keyboard.down('ArrowDown');
  await sleep(1500);
  assert(await page.$eval('#unstuck', e => e.hidden), 'it asks whether you are stuck while you walk');
  // Against the arcade's back wall, which ends the walk.
  await put(0, -20.3);
  await page.keyboard.up('ArrowDown');
  await page.keyboard.down('ArrowUp');
  await page.waitForSelector('#unstuck:not([hidden])', { timeout: 15000 });
  await page.keyboard.up('ArrowUp');
  const box = await page.$eval('#unstuck', e => { const b = e.getBoundingClientRect(); return { h: b.height, left: b.left, right: b.right, top: b.top, mini: document.getElementById('mini').getBoundingClientRect().bottom }; });
  assert(box.h >= 44 && box.left >= 0 && box.right <= 390 && box.top >= box.mini, 'the button does not fit: ' + JSON.stringify(box));
  await page.tap('#unstuck');
  await home();
  assert(await page.$eval('#unstuck', e => e.hidden), 'the button stayed');
  // Where it happened: off the second step, towards the wall.
  for (const [x, z, up] of [[9.4, -11.5, 2.2], [9.4, -13.8, 4.3], [9.5, -12.7, 4.6]]) {
    await put(x, z, up);
    await sleep(1500);
    const at = await page.evaluate(() => ({ ...arcadeTown.spot }));
    assert(at.x > 9 && at.up > 1.8, 'you fell in behind the steps, or through the wall: ' + JSON.stringify(at));
  }
  await page.click('#settings-hamburger-btn');
  await page.waitForSelector('#town-unstuck', { visible: true });
  await page.evaluate(() => document.getElementById('town-unstuck').click());
  await home();
});

// The golden wings are yours once every golden pick is found.
const wearWings = async (page, on = true) => {
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.evaluate(on => {
    localStorage.setItem('arcadeTown_picks', JSON.stringify(on ? { square: 1, steps: 1, corner: 1, tank: 1, awning: 1, garden: 1, porch: 1 } : {}));
    localStorage.setItem('arcadeTown_look', JSON.stringify(on ? { wings: 'on' } : {}));
  }, on);
  await page.reload({ waitUntil: 'load' });
};
const noWings = page => page.evaluate(() => { localStorage.removeItem('arcadeTown_picks'); localStorage.removeItem('arcadeTown_look'); localStorage.removeItem('small_finds'); });

await test('town: with the golden wings you jump twice to fly, hold on to rise, and always land', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  const until = (test, what, arg) => page.waitForFunction(test, { timeout: 25000 }, arg).catch(async () => { throw new Error(what + ', at ' + await page.evaluate(() => JSON.stringify(arcadeTown.spot))); });
  const twice = async () => {
    await page.keyboard.down('Space');
    await sleep(250);
    await page.keyboard.up('Space');
    await sleep(60);
    await page.keyboard.down('Space');
  };
  // Without them, jumping twice is a jump.
  await wearWings(page, false);
  await page.waitForSelector('#hud:not([hidden])');
  await twice();
  await sleep(1500);
  assert(await page.evaluate(() => arcadeTown.spot.up) < 2, 'you fly without wings');
  await page.keyboard.up('Space');

  await wearWings(page);
  await page.waitForSelector('#hud:not([hidden])');
  await twice();
  await until(() => arcadeTown.spot.up > 9, 'holding Jump does not lift you');
  await page.keyboard.down('ArrowUp');
  await until(() => arcadeTown.spot.z < -14, 'you did not fly over the arcade');
  assert(await page.evaluate(() => arcadeTown.spot.up) > 4.7 && !await page.evaluate(() => (localStorage.getItem('small_finds') || '').includes('town-roof')), 'flying over the roof counts as climbing it');
  await page.keyboard.up('Space');
  await until(() => arcadeTown.spot.z < -36, 'you did not fly on over the garden');
  await page.keyboard.up('ArrowUp');
  // Over a house now. Let go of everything, and you glide to somewhere you can stand.
  await until(() => { const { x, z, up } = arcadeTown.spot; return z > -35.2 && up < 5 && (window.same = Math.hypot(x - (window.at || {}).x, z - (window.at || {}).z, up - (window.at || {}).up) < 0.001 ? (window.same || 0) + 1 : 0, window.at = { x, z, up }, window.same > 20); }, 'you did not land by yourself');
  // They go on and off in the Wardrobe, and nothing about them is on the screen outside.
  await goInto(page, 'wardrobe');
  const wings = () => page.evaluate(() => JSON.parse(localStorage.getItem('arcadeTown_look')).wings);
  await page.click('#customize .wings');
  assert(await wings() === 'none' && await page.$eval('#customize .wings', b => b.ariaChecked) === 'false', 'the switch did not take them off');
  await page.click('[data-outfit="Royal"]');
  await page.click('#customize .wings');
  assert(await wings() === 'on' && (await page.evaluate(() => JSON.parse(localStorage.getItem('arcadeTown_look')).back)) === 'cape', 'the switch did not put them on over the cape');
  await page.click('#customize .x');
  await page.waitForSelector('#customize', { hidden: true });
  // The Jump button under a thumb does it too.
  await page.evaluate(() => Object.assign(arcadeTown.spot, { x: 0, z: 4, up: 0 }));
  await sleep(300);
  await page.tap('#jump');
  await sleep(150);
  const at = await page.$eval('#jump', e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
  const thumb = await page.touchscreen.touchStart(...at);
  await until(() => arcadeTown.spot.up > 4, 'the Jump button does not lift you');
  await thumb.end();
  await until(() => arcadeTown.spot.up === 0, 'letting go of the button did not bring you down');
  // The last pick brings them.
  await page.evaluate(() => {
    const picks = JSON.parse(localStorage.getItem('arcadeTown_picks'));
    delete picks.square;
    localStorage.setItem('arcadeTown_picks', JSON.stringify(picks));
    localStorage.removeItem('arcadeTown_look');
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await page.evaluate(() => Object.assign(arcadeTown.spot, { x: 3.6, z: 5, up: 0 }));
  await page.tap('#jump');
  await until(() => (JSON.parse(localStorage.getItem('arcadeTown_look')) || {}).wings === 'on', 'the last pick did not bring the wings');
  await noWings(page);
});

await test('town: E or a controller’s button uses what you stand at, and the button on the screen says which', async page => {
  await page.evaluateOnNewDocument(() => {
    window.pad = null;
    navigator.getGamepads = () => [window.pad];
    window.press = button => { window.pad = { id: 'Xbox', mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === button })) }; };
  });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  const go = (x, z) => page.evaluate((x, z) => Object.assign(arcadeTown.spot, { x, z, up: 0 }), x, z);
  const says = (id, key, words) => page.waitForFunction((id, key, words) => {
    const b = document.getElementById(id), k = b.querySelector('kbd');
    return b.offsetWidth > 0 && b.textContent.includes(words) && (key ? k.offsetWidth > 0 && k.dataset.now === key : !k.offsetWidth);
  }, { timeout: 5000 }, id, key, words).catch(async () => { throw new Error(`#${id} does not say ${key} ${words}: ` + await page.$eval('#' + id, b => b.outerHTML)); });
  const played = (name, n) => page.waitForFunction((name, n) => arcadeTown.wonders.played[name] === n, { timeout: 5000 }, name, n).catch(() => { throw new Error(name + ' did nothing'); });
  // A lamp, by key and by controller.
  await go(-1.8, 8.8);
  await says('play', 'E', 'Tap the lamp');
  await page.keyboard.press('e');
  await played('lamp 1', 1);
  await page.evaluate(() => press(0));
  await played('lamp 1', 2);
  await says('play', 'A', 'Tap the lamp');
  await page.evaluate(() => press(-1));
  // A cabinet: moving the game too.
  const at = await page.evaluate(() => { const d = arcadeTown.doors.find(d => d.cabinet); return [d.x, d.z]; });
  await go(...at);
  await says('shift-move', 'X', 'Grab and move');
  await page.evaluate(() => press(2));
  await says('shift-move', 'X', 'Cancel');
  await page.evaluate(() => press(-1));
  await page.keyboard.press('g');
  await says('shift-move', '', 'Grab and move');
  const underlined = id => page.$eval(id + ' u', u => getComputedStyle(u).textDecorationLine === 'underline' && u.textContent);
  assert(await underlined('#shift-move') === 'G', 'the shortcut letter is not underlined');
  // A thumb sees no keys.
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' })));
  await says('play', '', '');
  assert(!await underlined('#shift-move'), 'a thumb sees an underline');
});

await test('town: in VR A presses Play where you stand at something, and lifts you anywhere else', async page => {
  await wearHeadset(page);
  await wearWings(page);
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(() => quest.position.set(0, 1.6, 0));
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await sleep(500);
  await page.evaluate(() => { arcadeTown.vr.menu.press('close'); const d = arcadeTown.doors.find(d => d.game.slug === 'pond'); arcadeTown.vr.goTo({ x: d.x, z: d.z + 3.2 }); });
  await page.waitForFunction(() => arcadeTown.vr.panel.canPlay(), { timeout: 8000 });
  await page.evaluate(() => quest.controllers.right.updateButtonValue('a-button', 1));
  await page.waitForFunction(() => arcadeTown.wonders.played.pond === 1, { timeout: 5000 });
  await sleep(600);
  assert(await page.evaluate(() => arcadeTown.spot.up) < 0.1, 'A lifted you while it was still held for the pond');
  await page.evaluate(() => quest.controllers.right.updateButtonValue('a-button', 0));
  await noWings(page);
});

await test('town: the Lab is a room that loads when you go in, with a machine for all of its games', async page => {
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  const loaded = () => page.evaluate(() => performance.getEntriesByType('resource').some(r => r.name.includes('lab-room.js')));
  const until = (test, what, arg) => page.waitForFunction(test, { timeout: 10000 }, arg).catch(async () => { throw new Error(what + ', at ' + await page.evaluate(() => JSON.stringify(arcadeTown.spot))); });
  assert(!await loaded(), 'the Lab loads with the town');
  await page.evaluate(() => Object.assign(arcadeTown.spot, { x: 15, z: -6 }));
  await page.evaluate(() => arcadeTown.walkTo({ x: 17, z: -6 }));
  await until(() => arcadeTown.spot.x > 370, 'walking in at the door does not take you to the Lab');
  const games = await page.evaluate(async () => {
    const { LAB } = await import('/shared/lab.js');
    return LAB.filter(g => !arcadeTown.doors.some(d => d.game.slug === g.slug && d.game.url === g.url)).map(g => g.name);
  });
  assert(!games.length, 'not in the Lab: ' + games);
  // The cellar's door has a button. What is down there loads when you press it.
  await page.evaluate(() => Object.assign(arcadeTown.spot, { x: 380, z: -0.3 }));
  await until(() => document.getElementById('play-name').textContent === 'Go down to the cellar', 'no button at the cellar door');
  assert(!await page.evaluate(() => performance.getEntriesByType('resource').some(r => r.name.endsWith('/cellar.js'))), 'the cellar loads with the Lab');
  // A game, and back to the same machine.
  const stand = await page.evaluate(() => { const { x, z } = arcadeTown.doors.find(d => d.game.slug === 'flow-glider').stand; Object.assign(arcadeTown.spot, { x, z }); return { x, z }; });
  await until(() => /Play Flow Glider/.test(document.getElementById('play').textContent), 'no button at Flow Glider');
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#play')]);
  assert(page.url().endsWith('/drafts/flow-glider/'), 'it opened ' + page.url());
  await page.goto(TOWN, { waitUntil: 'load' });
  await until(({ x, z }) => window.arcadeTown && Math.hypot(arcadeTown.spot.x - x, arcadeTown.spot.z - z) < 0.6 && arcadeTown.state().door === 'flow-glider', 'you are not back at Flow Glider', stand);
  await page.evaluate(() => Object.assign(arcadeTown.spot, { x: 380, z: 3 }));
  await page.keyboard.down('ArrowDown');
  await until(() => arcadeTown.spot.x < 100, 'you cannot walk out');
  await page.keyboard.up('ArrowDown');
  // The Lab's cabinet in the arcade is a way in too.
  await page.evaluate(() => arcadeTown.openGame(arcadeTown.doors.find(d => d.game.slug === 'lab').game));
  await until(() => arcadeTown.spot.x > 370, 'the cabinet does not take you to the Lab');
  await page.goto(base + '/drafts/', { waitUntil: 'load' });
  assert(await page.$$eval('.draft-card', a => a.length) === await page.evaluate(async () => (await import('/shared/lab.js')).LAB.length), 'the Lab page misses a game');
});

const pressBack = async page => { await page.waitForSelector('#ks-back', { visible: true }); await page.click('#ks-back'); };
// Down in the cellar under the Lab, from the page's start.
async function goToCellar(page) {
  await page.evaluate(() => arcadeTown.openGame(arcadeTown.doors.find(d => d.game.slug === 'labroom').game));
  await page.waitForFunction(() => arcadeTown.doors.some(d => d.game.at === 'cellar') && arcadeTown.spot.x > 370, { timeout: 10000 });
  await page.evaluate(() => arcadeTown.openGame(arcadeTown.doors.find(d => d.game.at === 'cellar').game));
  await page.waitForFunction(() => arcadeTown.spot.x > 440, { timeout: 10000 });
}
const cellarFoes = (page, room) => page.evaluate(room => arcadeTown.cellar().run().foes.filter(f => f.room === room).length, room);

await test('town: in the cellar you take the joystick, hit with Space, come home with a little goo, and Back keeps your place', async page => {
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.evaluate(() => { for (const key of ['arcadeTown_cellar', 'arcadeTown_look', 'small_finds']) localStorage.removeItem(key); });
  await page.waitForSelector('#hud:not([hidden])');
  await goToCellar(page);
  const until = (test, what, arg) => page.waitForFunction(test, { timeout: 10000 }, arg).catch(async () => { throw new Error(what + ', at ' + await page.evaluate(() => JSON.stringify(arcadeTown.spot))); });
  const stand = (x, z) => page.evaluate((x, z) => Object.assign(arcadeTown.spot, { x: 460 + x, z }), x, z);
  const button = words => until(words => document.getElementById('play-name').textContent === words && !document.getElementById('play').hidden, 'no button: ' + words, words);
  assert(await page.$eval('#hearts', h => h.hidden) && !await page.$eval('#mini', m => m.checkVisibility()), 'hearts before there is a fight, or a map of the town');
  await stand(1.7, 0.1);
  await button('Take the giant joystick');
  await page.keyboard.press('e');
  await until(() => !document.getElementById('hearts').hidden, 'no hearts');
  // Into the first room: the door shuts, and Space hits what is near, once for each press.
  await stand(0, -5.2);
  await until(() => arcadeTown.cellar().run().fighting, 'nothing happens in the first room');
  const all = await cellarFoes(page, 1);
  await page.evaluate(() => { const { foes } = arcadeTown.cellar().run(); for (const f of foes.filter(f => f.room === 1)) f.wait = 9; Object.assign(foes[0], { x: 460, z: -6.4 }); });
  await page.keyboard.press(' ');
  await until(() => arcadeTown.cellar().run().foes[0].life === 1, 'Space does not hit');
  assert(await page.evaluate(() => !arcadeTown.spot.up), 'Space jumps as well');
  // The menu stops the fight.
  await page.evaluate(() => KamekoSettings.openDrawer());
  await sleep(300);
  const time = await page.evaluate(() => arcadeTown.cellar().run().time);
  await sleep(500);
  assert(await page.evaluate(() => arcadeTown.cellar().run().time) - time < 0.1, 'the fight goes on behind the menu');
  await page.evaluate(() => KamekoSettings.closeDrawer());
  await sleep(400);
  await page.evaluate(() => { arcadeTown.cellar().run().foes[0].wait = 9; });
  await page.keyboard.down(' ');
  await until(all => arcadeTown.cellar().run().foes.filter(f => f.room === 1).length < all, 'holding Space does not go on hitting', all);
  await page.keyboard.up(' ');
  // Out by Back, and down again: that room stays quiet.
  await page.evaluate(() => { const { foes } = arcadeTown.cellar().run(); foes.splice(0, foes.length, ...foes.filter(f => f.room !== 1)); });
  await sleep(300);
  await pressBack(page);
  await until(() => arcadeTown.spot.x < 400 && arcadeTown.spot.x > 370, 'Back does not take you up to the Lab');
  assert(await page.$eval('#hearts', h => h.hidden) && await page.$eval('#mini', m => m.checkVisibility()), 'the cellar’s hearts follow you up');
  await button('Go down to the cellar');
  await page.click('#play');
  await until(() => arcadeTown.spot.x > 440, 'you cannot go down again');
  assert(await cellarFoes(page, 1) === 0 && await cellarFoes(page, 2) === 2, 'your place is not kept');
  // The chest at the end.
  await page.evaluate(() => { arcadeTown.cellar().run().foes.length = 0; });
  await stand(0, -40.4);
  await button('Open the chest');
  await page.click('#play');
  // The end says so, and what you can do now.
  await page.waitForSelector('#done:not([hidden])', { timeout: 5000 });
  assert(/Your time: /.test(await page.$eval('#done', d => d.textContent)), 'the end does not show your time');
  assert(await page.evaluate(() => {
    const at = arcadeTown.doors.find(d => d.game.at === 'chest');
    let lid = null;
    arcadeTown.cellar().room.traverse(o => { if (o.name === 'chest') lid = o; });
    return lid && lid.visible && Math.hypot(lid.position.x - at.sign.position.x, lid.position.z - at.sign.position.z) < 0.1;
  }), 'the chest is not where its sign is');
  assert(await page.evaluate(() => JSON.parse(localStorage.getItem('arcadeTown_cellar')).won > 0 && JSON.parse(localStorage.getItem('small_finds'))['town-cellar'] > 0), 'it is not saved');
  // The first room is a new run: no stands that say what you had, and the creatures are back.
  await page.click('#done-close');
  await page.waitForFunction(() => document.getElementById('done').hidden, { timeout: 5000 });
  await button('Go up to the Lab');
  await stand(0, 1.6);
  await until(() => { const run = arcadeTown.cellar().run(); return !run.armed && !run.opened && run.foes.length > 5; }, 'the first room is not a new run');
  // Out of hearts: up in the Lab, and everything is back.
  await page.evaluate(() => arcadeTown.openGame(arcadeTown.doors.find(d => d.game.at === 'stairs').game));
  await until(() => arcadeTown.spot.x < 400, 'the stairs do not go up');
  await page.evaluate(() => arcadeTown.openGame(arcadeTown.doors.find(d => d.game.at === 'cellar').game));
  await until(() => arcadeTown.spot.x > 440 && !arcadeTown.cellar().run().armed, 'it does not begin again after the chest');
  await page.evaluate(() => { const run = arcadeTown.cellar().run(); run.arm(); run.hearts = 1; });
  await stand(0, -5.2);
  await until(() => arcadeTown.cellar().run().fighting, 'no second fight');
  await page.evaluate(() => { Object.assign(arcadeTown.cellar().run().foes[0], { x: arcadeTown.spot.x, z: arcadeTown.spot.z }); });
  await until(() => arcadeTown.spot.x < 400 && /wake up/.test(document.getElementById('place').textContent), 'you do not wake up in the Lab');
  await page.evaluate(() => { for (const key of ['arcadeTown_cellar', 'arcadeTown_look', 'small_finds']) localStorage.removeItem(key); });
});

await test('town: in the cellar a thumb has a Hit button, and a tap on a creature hits it', async page => {
  await page.setViewport({ width: 390, height: 780, isMobile: true, hasTouch: true });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await goToCellar(page);
  await sleep(300);
  assert(await page.$eval('#jump', b => b.hidden), 'a Hit button with nothing to hit with');
  await page.evaluate(() => { arcadeTown.cellar().arm(); Object.assign(arcadeTown.spot, { x: 460, z: -5.2 }); });
  await page.waitForFunction(() => arcadeTown.cellar().run().fighting && !document.getElementById('jump').hidden, { timeout: 5000 });
  assert(await page.$eval('#jump', b => b.textContent) === 'Hit', 'the button does not say Hit');
  const life = () => page.evaluate(() => arcadeTown.cellar().run().foes[0].life);
  const near = () => page.evaluate(() => { const { foes } = arcadeTown.cellar().run(); for (const f of foes) f.wait = 99; Object.assign(foes[0], { x: 460, z: -6.5, life: 2, push: { x: 0, z: 0 } }); });
  await near();
  await page.tap('#jump');
  await sleep(300);
  assert(await life() === 1, 'the button does not hit');
  // Two quick presses are two hits, and a thumb just beside the button counts.
  await near();
  await sleep(500);
  const edge = await page.$eval('#jump', b => { const r = b.getBoundingClientRect(); return [r.left - 12, r.top + r.height / 2]; });
  await page.touchscreen.tap(...edge);
  await page.evaluate(() => { const { foes } = arcadeTown.cellar().run(); Object.assign(foes[0], { life: 9 }); });
  await page.touchscreen.tap(...edge);
  await page.waitForFunction(() => arcadeTown.cellar().run().foes[0].life === 8, { timeout: 3000 }).catch(() => { throw new Error('a press that came too soon is lost'); });
  // Turned on its side, the picture keeps its shape, also when the window's own size is late.
  await page.setViewport({ width: 780, height: 390, isMobile: true, hasTouch: true });
  await page.waitForFunction(() => Math.abs(arcadeTown.camera.aspect - 2) < 0.01 && arcadeTown.renderer.domElement.width === arcadeTown.renderer.domElement.height * 2, { timeout: 3000 });
  await page.evaluate(() => { window.realWidth = Object.getOwnPropertyDescriptor(window, 'innerWidth'); Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true }); dispatchEvent(new Event('resize')); });
  await sleep(200);
  assert(await page.evaluate(() => Math.abs(arcadeTown.camera.aspect - 2) < 0.01), 'a late window size stretches the picture');
  await page.evaluate(() => Object.defineProperty(window, 'innerWidth', window.realWidth));
  await page.setViewport({ width: 390, height: 780, isMobile: true, hasTouch: true });
  await near();
  await sleep(1200);
  const at = await page.evaluate(() => { const v = arcadeTown.camera.position.clone().set(460, 0.4, -6.5).project(arcadeTown.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
  await page.touchscreen.tap(...at);
  await sleep(300);
  assert(await life() === 1, 'a tap on it does not hit');
});

await test('town: in the cellar you take one thing for your hand and one for your side, and pay when the fight begins', async page => {
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.evaluate(() => { localStorage.removeItem('prize_saves'); localStorage.setItem('durak_wins', '10'); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await goToCellar(page);
  const until = (test, what, arg) => page.waitForFunction(test, { timeout: 10000 }, arg).catch(() => { throw new Error(what); });
  const press = async (at, words) => {
    await page.evaluate(at => { const { x, z } = arcadeTown.doors.find(d => d.game.at === at).stand; Object.assign(arcadeTown.spot, { x, z }); }, at);
    await until(words => document.getElementById('play-name').textContent === words, 'no button: ' + words, words);
    await page.click('#play');
  };
  const has = () => page.evaluate(() => { const { kit, side, armed } = arcadeTown.cellar().run(); return [armed && kit, side].join(); });
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('prize_saves')));
  await press('friend', 'Take the goo friend');
  assert(await has() === 'false,friend', 'no goo friend');
  await press('friend', 'Put it back');
  await press('jar', 'Take the bubble jar');
  await press('friend', 'Take the goo friend');
  await press('yoyo', 'Take the yo-yo');
  await press('hammer', 'Take the hammer');
  assert(await has() === 'hammer,friend', 'you hold ' + await has());
  assert(!(await saved()).spent, 'it is paid for before the fight');
  await page.evaluate(() => Object.assign(arcadeTown.spot, { x: 460, z: -5.2 }));
  await until(() => arcadeTown.cellar().run().fighting, 'no fight');
  assert((await saved()).spent === 4, 'paid: ' + JSON.stringify(await saved()));
  // A closed page doesn't lose them.
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await goToCellar(page);
  assert(await has() === 'hammer,friend', 'they are lost with the page');
  await page.evaluate(() => { arcadeTown.cellar().run().hearts = 1; Object.assign(arcadeTown.spot, { x: 460, z: -5.2 }); });
  await until(() => arcadeTown.cellar().run().fighting, 'no second fight');
  assert((await saved()).spent === 4, 'paid twice');
  await page.evaluate(() => { const { foes } = arcadeTown.cellar().run(); for (const f of foes) f.life = 99; Object.assign(foes[0], { x: arcadeTown.spot.x, z: arcadeTown.spot.z }); });
  await until(() => arcadeTown.spot.x < 400, 'you do not wake up in the Lab');
  assert(!(await saved()).runs.cellar.length, 'they are not used up');
  await page.evaluate(() => { localStorage.removeItem('prize_saves'); localStorage.removeItem('durak_wins'); });
});

await test('town: in VR the joystick is in your hand in the cellar, a swing hits, a slow touch does not, and Outside goes up', async page => {
  await wearHeadset(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(() => quest.position.set(0, 1.6, 0));
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await sleep(500);
  await page.evaluate(() => arcadeTown.vr.menu.press('close'));
  await goToCellar(page);
  await sleep(500);
  await page.evaluate(() => { arcadeTown.cellar().arm(); arcadeTown.vr.hopTo({ x: 460, z: -5.4, aim: { x: 460, z: -12 } }); });
  await page.waitForFunction(() => arcadeTown.cellar().run().fighting, { timeout: 5000 });
  const life = () => page.evaluate(() => arcadeTown.cellar().run().foes[0].life);
  // Nobody jumps down here, and the card says what the hand does instead.
  await page.evaluate(() => { quest.controllers.right.updateButtonValue('a-button', 1); quest.controllers.right.position.set(0.1, 1.5, -0.4); });
  await page.waitForFunction(() => arcadeTown.vr.labels().flat().some(line => line.join() === 'Swing,Hit'), { timeout: 5000 });
  assert(!await page.evaluate(() => arcadeTown.vr.jumping() || arcadeTown.spot.up > 0), 'A jumps in the cellar');
  await page.evaluate(() => quest.controllers.right.updateButtonValue('a-button', 0));
  // The creature waits right in front. The hand comes down on it, in this many steps.
  const swing = async steps => {
    await page.evaluate(() => { const { foes } = arcadeTown.cellar().run(), { x, z } = arcadeTown.spot; for (const f of foes) f.wait = 99; Object.assign(foes[0], { x: x + 0.2, z: z - 0.95, life: 2, struck: 0, push: { x: 0, z: 0 } }); });
    await page.evaluate(steps => new Promise(done => {
      const right = quest.controllers.right;
      let i = 0;
      const go = () => {
        right.position.set(0.2, 1.5 - 1.1 * i / steps, -0.35);
        right.quaternion.set(0, 0, 0, 1);
        if (i++ < steps) setTimeout(go, 16);
        else done();
      };
      go();
    }), steps);
    await sleep(200);
  };
  await swing(150);
  assert(await life() === 2, 'a slow touch hurts it');
  await page.evaluate(() => quest.controllers.right.position.set(0.2, 1.5, -0.35));
  await sleep(500);
  await swing(9);
  assert(await life() < 2, 'a swing does not hit');
  // The yo-yo flies off when you swing, and the hammer lands on the floor or on a creature.
  for (const kit of ['yoyo', 'hammer']) {
    await page.evaluate(kit => { arcadeTown.cellar().run().arm(kit); quest.controllers.right.position.set(0.2, 1.5, -0.35); }, kit);
    await sleep(1200);
    // The last one may have cleared the room.
    await page.evaluate(() => { const run = arcadeTown.cellar().run(); run.foes.push({ ...run.foes[0], room: 1 }); run.foes.unshift(run.foes.pop()); });
    const foes = await page.evaluate(() => arcadeTown.cellar().run().foes.length);
    await swing(9);
    await page.waitForFunction(n => { const { foes } = arcadeTown.cellar().run(); return foes.length < n || foes[0].life < 2; }, { timeout: 3000 }, foes).catch(() => { throw new Error('the ' + kit + ' does not hit in VR'); });
  }
  await page.evaluate(() => { arcadeTown.cellar().run().foes.length = 0; });
  await sleep(300);
  await page.evaluate(() => arcadeTown.vr.panel.press('outside'));
  await page.waitForFunction(() => arcadeTown.spot.x < 400 && arcadeTown.spot.x > 370, { timeout: 5000 });
});

await test('town: in VR you go into the Lab from the menu and open a prototype on the big screen', async page => {
  await wearHeadset(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(() => quest.position.set(0, 1.6, 0));
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await sleep(500);
  await page.evaluate(() => { arcadeTown.vr.menu.press('close'); arcadeTown.openGame(arcadeTown.doors.find(d => d.game.slug === 'labroom').game); });
  await page.waitForFunction(() => arcadeTown.spot.x > 370, { timeout: 10000 });
  await page.evaluate(() => arcadeTown.openGame(arcadeTown.doors.find(d => d.game.slug === 'flow-glider').game));
  await page.waitForFunction(() => arcadeTown.screen(), { timeout: 10000 });
  await page.waitForFunction(() => arcadeTown.screen().frame.contentDocument?.querySelector('#ks-back'), { timeout: 10000 });
  await sleep(1500);
  await page.evaluate(() => arcadeTown.screen().frame.contentDocument.querySelector('#ks-back').click());
  await page.waitForFunction(() => !arcadeTown.screen() && arcadeTown.spot.x > 370, { timeout: 8000 });
});

await test('town: you can back out of a building, in VR and on a screen, and stay out', async page => {
  await wearHeadset(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  const until = (test, what, arg) => page.waitForFunction(test, { timeout: 12000 }, arg).catch(async () => { throw new Error(what + ', at ' + await page.evaluate(() => JSON.stringify(arcadeTown.spot))); });
  const rooms = ['wardrobe', 'workshop', 'labroom'];
  const inside = slug => page.evaluate(slug => arcadeTown.openGame(arcadeTown.doors.find(d => d.game.slug === slug).game), slug);
  const stays = async slug => {
    await until(() => arcadeTown.spot.x < 100, 'you cannot leave ' + slug);
    const from = await page.evaluate(() => { window.back = false; const see = () => { if (arcadeTown.spot.x > 100) window.back = true; if (!window.done) requestAnimationFrame(see); }; window.done = false; see(); return { ...arcadeTown.spot }; });
    await sleep(2500);
    assert(!await page.evaluate(() => window.back), 'still walking, you are back in ' + slug);
    await page.evaluate(() => { window.done = true; });
    return from;
  };
  await page.evaluate(() => quest.position.set(0, 1.6, 0));
  // On a screen, with the view turned either way.
  await page.click('#enter');
  await page.waitForSelector('#hud:not([hidden])');
  for (const slug of rooms) for (const key of ['q', 'r']) {
    await page.evaluate(slug => import('/shared/3d/town.js').then(({ insideOf }) => {
      const door = arcadeTown.doors.find(d => d.game.slug === slug);
      if (slug === 'labroom') arcadeTown.openGame(door.game);
      else Object.assign(arcadeTown.spot, insideOf(slug));
    }), slug);
    await until(() => arcadeTown.spot.x > 100, 'you are not in ' + slug);
    await page.keyboard.down(key);
    await sleep(700);
    await page.keyboard.up(key);
    await page.evaluate(() => { arcadeTown.spot.z = 4.7; });
    await page.keyboard.down('ArrowDown');
    await stays(slug);
    await page.keyboard.up('ArrowDown');
    await page.evaluate(() => document.getElementById('north').click());
  }
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(() => quest.position.set(0, 1.6, 0));
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await sleep(500);
  await page.evaluate(() => arcadeTown.vr.menu.press('close'));
  for (const slug of rooms) {
    await inside(slug);
    await until(() => arcadeTown.spot.x > 100, 'you are not in ' + slug);
    await sleep(500);
    await page.evaluate(() => quest.controllers.left.updateAxes('thumbstick', 0, 1));
    const from = await stays(slug);
    assert(await page.evaluate(f => Math.hypot(arcadeTown.spot.x - f.x, arcadeTown.spot.z - f.z), from) > 1.5, 'you do not go on backwards from ' + slug);
    await page.evaluate(() => quest.controllers.left.updateAxes('thumbstick', 0, 0));
    await sleep(300);
  }
});

await test('town: in VR A jumps, a hand has a Jump button, and a controller you look at says what it does', async page => {
  await wearHeadset(page);
  await wearWings(page);
  await noWings(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(() => quest.position.set(0, 1.6, 0));
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await sleep(500);
  await page.evaluate(() => {
    arcadeTown.vr.menu.press('close');
    window.a = on => quest.controllers.right.updateButtonValue('a-button', on);
    window.words = () => arcadeTown.vr.labels().map(card => card.map(line => line.join(': ')).join(', '));
    window.choose = id => { arcadeTown.vr.menu.open(null, 'settings'); arcadeTown.vr.menu.press(id); arcadeTown.vr.menu.press('close'); };
  });
  const until = (test, what) => page.waitForFunction(test, { timeout: 15000 }).catch(async () => { throw new Error(what + ', at ' + await page.evaluate(() => JSON.stringify([arcadeTown.spot, words()]))); });
  const jumped = async what => {
    await until(() => arcadeTown.spot.up > 0.3, what);
    await until(() => arcadeTown.spot.up === 0 && !arcadeTown.vr.jumping(), 'you did not come down');
  };
  await page.evaluate(() => a(1));
  await jumped('A does not jump');
  await sleep(500);
  assert(await page.evaluate(() => arcadeTown.spot.up === 0), 'holding A jumped again, without wings');
  await page.evaluate(() => a(0));
  assert(!await page.evaluate(() => words().length), 'the cards show while you look ahead');
  await page.evaluate(() => { quest.controllers.right.position.set(0.17, 1.32, -0.4); quest.controllers.left.position.set(-0.17, 1.32, -0.4); quest.quaternion.set(-0.2, 0, 0, 0.98); });
  await until(() => words().length === 2 && words().some(w => /A: Jump, B: Menu/.test(w)) && words().some(w => /Walk.*X: Jump/.test(w)), 'the controllers do not say what they do');
  // Off, and only hopping: no jump at all.
  for (const id of ['jump off', 'lowMotion on']) {
    await page.evaluate(id => { choose('defaults'); choose(id); }, id);
    await until(() => words().length === 2 && !/Jump/.test(words()), 'the cards still say Jump after ' + id);
    await page.evaluate(() => a(1));
    await sleep(700);
    assert(await page.evaluate(() => arcadeTown.spot.up === 0), 'you can jump after ' + id);
    await page.evaluate(() => a(0));
  }
  await page.evaluate(() => { choose('defaults'); quest.primaryInputMode = 'hand'; });
  await sleep(500);
  assert(!await page.evaluate(() => words().length), 'bare hands have a card for buttons');
  await page.evaluate(() => arcadeTown.vr.panel.press('jump'));
  await jumped('the Jump button does nothing');
  await page.evaluate(() => localStorage.removeItem('arcadeTown_moving'));
});

await test('town: in VR the wings lift you by a button, in blinks for hands and low motion, and set you down', async page => {
  await wearHeadset(page);
  await wearWings(page);
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(() => quest.position.set(0, 1.6, 0));
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await sleep(500);
  const up = () => page.evaluate(() => arcadeTown.spot.up);
  const until = (test, what) => page.waitForFunction(test, { timeout: 15000 }).catch(async () => { throw new Error(what + ', at ' + await page.evaluate(() => JSON.stringify(arcadeTown.spot))); });
  const press = async id => { await page.evaluate(id => arcadeTown.vr.panel.press(id), id); await sleep(700); };
  await page.evaluate(() => arcadeTown.vr.menu.press('close'));
  // A held rises. Let go, and you hang there.
  await page.evaluate(() => quest.controllers.right.updateButtonValue('a-button', 1));
  await until(() => arcadeTown.spot.up > 2, 'A does not lift you');
  await page.evaluate(() => quest.controllers.right.updateButtonValue('a-button', 0));
  await sleep(300);
  const high = await up();
  await sleep(800);
  assert(Math.abs(await up() - high) < 0.01, 'you sink by yourself in VR');
  const eyes = await page.evaluate(() => arcadeTown.vr.head.position.y);
  assert(Math.abs(eyes - 1.6 - high) < 0.05, 'your eyes are not up there');
  // The stick flies you on.
  const z = await page.evaluate(() => arcadeTown.spot.z);
  await page.evaluate(() => quest.controllers.left.updateAxes('thumbstick', 0, -1));
  await until(() => arcadeTown.spot.z < 3, 'the stick does not fly you');
  await page.evaluate(() => quest.controllers.left.updateAxes('thumbstick', 0, 0));
  assert(await up() > 1.9 && z > 3, 'flying on dropped you');
  // The buttons below your view: up, and down until you stand.
  await press('up');
  assert(await up() > high + 2.5, 'Up did not lift you');
  for (let n = 0; n < 5 && await up() > 0; n++) await press('down');
  assert(await up() === 0 && !await page.evaluate(() => arcadeTown.vr.flying()), 'Down did not set you on the ground');
  // Low motion goes in blinks only.
  await page.evaluate(() => { arcadeTown.vr.menu.open(null, 'settings'); arcadeTown.vr.menu.press('lowMotion on'); arcadeTown.vr.menu.press('close'); });
  await sleep(300);
  await page.evaluate(() => quest.controllers.right.updateButtonValue('a-button', 1));
  await sleep(1500);
  assert(await up() === 3, 'low motion does not go up in one step: ' + await up());
  await page.evaluate(() => quest.controllers.right.updateButtonValue('a-button', 0));
  await page.evaluate(() => { arcadeTown.vr.menu.open(null, 'go'); arcadeTown.vr.menu.press('go square'); });
  await until(() => arcadeTown.spot.up === 0, 'the menu left you in the air');
  await page.evaluate(() => localStorage.removeItem('arcadeTown_moving'));
  await noWings(page);
});

await test('town: in VR you hop up the steps by pointing, with a controller or a bare hand, and walking never drops you', async page => {
  await wearHeadset(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(() => {
    quest.position.set(0, 1.6, 0);
    window.pointFrom = async (input, target) => {
      const THREE = await import('/shared/vendor/three-r185/three.module.min.js');
      const { rig } = arcadeTown, from = new THREE.Vector3(quest.position.x + 0.4, 1.5, quest.position.z - 0.1);
      const to = rig.worldToLocal(new THREE.Vector3(target.x, target.y, target.z));
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, to, new THREE.Vector3(0, 1, 0)));
      input.position.set(from.x, from.y, from.z);
      input.quaternion.set(q.x, q.y, q.z, q.w);
    };
  });
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await sleep(500);
  const upTo = (top, what) => page.waitForFunction(top => Math.abs(arcadeTown.spot.up - top) < 0.01, { timeout: 5000 }, top).catch(async () => { throw new Error(what + ', at ' + await page.evaluate(() => JSON.stringify(arcadeTown.spot))); });
  await page.evaluate(() => { arcadeTown.vr.menu.press('close'); arcadeTown.vr.hopTo({ x: 10.6, z: -7.8, aim: { x: 10.6, z: -12 } }); });
  await page.waitForFunction(() => arcadeTown.spot.x > 10, { timeout: 5000 });
  await sleep(400);
  const eyes = await page.evaluate(() => arcadeTown.vr.head.position.y);
  await page.evaluate(() => pointFrom(quest.controllers.right, { x: 10.6, y: 1.05, z: -9.1 }));
  await sleep(300);
  await page.evaluate(() => quest.controllers.right.updateButtonValue('trigger', 1));
  await sleep(200);
  await page.evaluate(() => quest.controllers.right.updateButtonValue('trigger', 0));
  await upTo(0.95, 'the trigger did not take you up the first step');
  assert(Math.abs(await page.evaluate(() => arcadeTown.vr.head.position.y) - eyes - 0.95) < 0.02, 'your eyes did not go up with you');
  // The stick stops at the edge.
  await page.evaluate(() => quest.controllers.left.updateAxes('thumbstick', 1, 0));
  await sleep(1500);
  await page.evaluate(() => quest.controllers.left.updateAxes('thumbstick', 0, 0));
  assert(await page.evaluate(() => arcadeTown.spot.up === 0.95), 'walking dropped you off the step');

  // A bare hand finds the next step, even one higher than your eyes would like.
  await page.evaluate(() => { quest.primaryInputMode = 'hand'; });
  await sleep(400);
  for (const [z, top] of [[-11.5, 1.9], [-13.8, 2.85], [-16.1, 3.8]]) {
    await page.evaluate((z, top) => pointFrom(quest.hands.right, { x: 10.7, y: top + 0.1, z }), z, top);
    await page.waitForFunction(top => { const t = arcadeTown.vr.target('right'); return t && t.up === top; }, { timeout: 5000 }, top);
    await page.evaluate(() => quest.hands.right.updatePinchValue(1));
    await sleep(200);
    await page.evaluate(() => quest.hands.right.updatePinchValue(0));
    await upTo(top, 'a quick pinch did not take you up');
    await sleep(400);
  }
  await page.evaluate(() => pointFrom(quest.hands.right, { x: 9, y: 4.8, z: -16.1 }));
  await page.waitForFunction(() => { const t = arcadeTown.vr.target('right'); return t && t.up > 4.6; }, { timeout: 5000 });
  await page.evaluate(() => quest.hands.right.updatePinchValue(1));
  await sleep(200);
  await page.evaluate(() => quest.hands.right.updatePinchValue(0));
  await upTo(4.7, 'you did not get onto the roof');
  assert(await page.evaluate(() => 'steps' in JSON.parse(localStorage.getItem('arcadeTown_picks'))), 'the pick over the third step was not picked up');
  // From up there the menu takes you anywhere, back on the ground.
  await page.evaluate(() => { arcadeTown.vr.menu.open(null, 'go'); arcadeTown.vr.menu.press('go square'); });
  await upTo(0, 'you are still up high');
  await page.evaluate(() => { localStorage.removeItem('arcadeTown_picks'); localStorage.removeItem('small_finds'); });
});

await test('town: in VR a coin, a pointed pinch and a hand in the water work too', async page => {
  await wearHeadset(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(() => {
    quest.position.set(0, 1.6, 0);
    window.reachFor = async (input, target, from = [0.1, 1.3, -0.1]) => {
      const THREE = await import('/shared/vendor/three-r185/three.module.min.js');
      const start = new THREE.Vector3(...from), to = arcadeTown.rig.worldToLocal(new THREE.Vector3().copy(target));
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(start, to, new THREE.Vector3(0, 1, 0)));
      input.position.set(start.x, start.y, start.z);
      input.quaternion.set(q.x, q.y, q.z, q.w);
    };
  });
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await sleep(500);
  const count = name => page.evaluate(name => arcadeTown.wonders.played[name] || 0, name);
  const played = (name, n = 1) => page.waitForFunction((name, n) => arcadeTown.wonders.played[name] >= n, { timeout: 5000 }, name, n).catch(() => { throw new Error(name + ' did nothing'); });
  await page.evaluate(() => { arcadeTown.vr.menu.press('close'); arcadeTown.vr.hopTo({ x: -5.2, z: 3.4, aim: { x: -5.2, z: 1 } }); });
  await page.waitForFunction(() => arcadeTown.state().door === 'fountain', { timeout: 5000 });
  await page.evaluate(() => arcadeTown.vr.panel.press('play'));
  await played('fountain');

  // Point at a lamp and pull the trigger. It does not hop you anywhere.
  const target = name => `arcadeTown.wonders.targets.find(t => arcadeTown.wonders.nameOf(t) === '${name}').position`;
  await page.evaluate(`reachFor(quest.controllers.right, ${target('lamp 3')})`);
  await sleep(400);
  const before = await page.evaluate(() => ({ ...arcadeTown.spot }));
  await page.evaluate(() => quest.controllers.right.updateButtonValue('trigger', 1));
  await sleep(200);
  await page.evaluate(() => quest.controllers.right.updateButtonValue('trigger', 0));
  await played('lamp 3');
  await sleep(500);
  assert(await page.evaluate(s => Math.hypot(arcadeTown.spot.x - s.x, arcadeTown.spot.z - s.z) < 0.05, before), 'the trigger hopped you as well');

  // A bare hand: a quick pinch at the same lamp, then the hand in the fountain's water.
  await page.evaluate(() => { quest.primaryInputMode = 'hand'; });
  await sleep(400);
  await page.evaluate(`reachFor(quest.hands.right, ${target('lamp 3')})`);
  await sleep(400);
  await page.evaluate(() => quest.hands.right.updatePinchValue(1));
  await sleep(200);
  await page.evaluate(() => quest.hands.right.updatePinchValue(0));
  await played('lamp 3', 2);
  assert(!await count('fountain water'), 'the water splashed with no hand in it');
  await page.evaluate(() => reachFor(quest.hands.right, { x: -5.2, y: 0.4, z: 1 }, [0, 0.55, -0.9]));
  await played('fountain water');
  // With low motion on it still works.
  await page.evaluate(() => { const { menu } = arcadeTown.vr; menu.open(null, 'settings'); menu.press('lowMotion on'); menu.press('close'); });
  await page.evaluate(() => arcadeTown.wonders.play('pond', arcadeTown.vr.head.position));
  await page.evaluate(() => { for (let i = 0; i < 3; i++) arcadeTown.wonders.play('fountain', arcadeTown.vr.head.position); });
  await sleep(2500);
  await page.evaluate(() => localStorage.removeItem('arcadeTown_moving'));
});

await test('town: in VR, point at a far sign to go to its cabinet, then press Play', async page => {
  await wearHeadset(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(() => {
    quest.position.set(0, 1.6, 0);
    // Points the right controller at a place in the world.
    window.aimAt = async target => {
      const THREE = await import('/shared/vendor/three-r185/three.module.min.js');
      const { rig } = arcadeTown;
      const from = new THREE.Vector3(quest.position.x + 0.1, 1.3, quest.position.z - 0.1);
      const to = rig.worldToLocal(new THREE.Vector3().copy(target));
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, to, new THREE.Vector3(0, 1, 0)));
      quest.controllers.right.position.set(from.x, from.y, from.z);
      quest.controllers.right.quaternion.set(q.x, q.y, q.z, q.w);
    };
  });
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await sleep(500);
  assert(!await page.evaluate(() => KamekoMusic.isPlaying()), 'music started by itself in VR');
  assert(await page.evaluate(() => arcadeTown.vr.menu.showing()) === 'help', 'no help on arrival');
  await page.evaluate(() => { arcadeTown.vr.menu.press('tab settings'); arcadeTown.vr.menu.press('music on'); });
  await page.waitForFunction(() => KamekoMusic.isPlaying(), { timeout: 5000 });
  await page.evaluate(() => arcadeTown.vr.menu.press('music off'));
  assert(!await page.evaluate(() => KamekoMusic.isPlaying()), 'Music off did not pause the song');
  const pull = async () => {
    await sleep(300);
    await page.evaluate(() => quest.controllers.right.updateButtonValue('trigger', 1));
    await sleep(200);
    await page.evaluate(() => quest.controllers.right.updateButtonValue('trigger', 0));
    await sleep(700);
  };
  await page.evaluate(() => aimAt(arcadeTown.vr.menu.center('close')));
  await pull();
  assert(!await page.evaluate(() => arcadeTown.vr.menu.isOpen()), 'the X did not close the menu');
  await page.evaluate(() => arcadeTown.vr.hopTo({ x: 2.7, z: 4.2 }));
  await sleep(700);
  await page.evaluate(() => aimAt(arcadeTown.board.pointOf({ x: 14, z: -26 })));
  await pull();
  assert(await page.evaluate(() => arcadeTown.spot.z) < -20, 'pointing at the garden on the map board did not go there');
  await page.evaluate(() => arcadeTown.vr.hopTo({ x: 0, z: -11 }));
  await sleep(700);
  await page.evaluate(() => aimAt(arcadeTown.doors.find(d => d.game.slug === 'river-run').sign.position));
  await pull();
  await page.waitForFunction(() => arcadeTown.state().door === 'river-run', { timeout: 10000 });
  await sleep(1000);
  await page.evaluate(() => aimAt(arcadeTown.vr.panel.center('play')));
  await pull();
  await page.waitForFunction(() => arcadeTown.screen(), { timeout: 5000 });
  assert(await page.evaluate(() => arcadeTown.state().inVR), 'playing a game left VR');
});

// In the headset, at a game's cabinet, with its page on the big screen.
async function playInVR(page, slug) {
  await wearHeadset(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());     // an earlier test may have chosen Russian
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(() => quest.position.set(0, 1.6, 0));
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await page.evaluate(async slug => {
    const THREE = await import('/shared/vendor/three-r185/three.module.min.js');
    const at = arcadeTown.doors.find(d => d.game.slug === slug);
    window.townDraws = arcadeTown.renderer.render;
    if (slug !== 'river-run') arcadeTown.renderer.render = () => {};     // drawing the town without a graphics card is slow
    window.gamePage = () => arcadeTown.screen().frame.contentWindow;
    window.aimIn = (input, from, to) => {
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(...from), new THREE.Vector3(...to), new THREE.Vector3(0, 1, 0)));
      input.position.set(...from);
      input.quaternion.set(q.x, q.y, q.z, q.w);
    };
    window.aimMesh = (input, mesh, x = 0, y = 0) => {
      arcadeTown.rig.updateMatrixWorld(true);
      aimIn(input, [0.15, 1.2, -0.2], arcadeTown.rig.worldToLocal(mesh.localToWorld(new THREE.Vector3(x, y, 0))).toArray());
    };
    // Points at a place on the game's page, in its own pixels.
    window.aimPage = (input, x, y) => {
      const { screen } = arcadeTown.screen(), { width, height } = screen.geometry.parameters;
      aimMesh(input, screen, (x / gamePage().innerWidth - 0.5) * width, (0.5 - y / gamePage().innerHeight) * height);
    };
    // The middle of the first thing you can see that fits, or null.
    window.placeOf = (selector, text = '') => {
      const e = [...gamePage().document.querySelectorAll(selector)].find(e => e.checkVisibility({ visibilityProperty: true }) && e.textContent.includes(text));
      const box = e && e.getBoundingClientRect();
      return box ? [box.x + box.width / 2, box.y + box.height / 2] : null;
    };
    arcadeTown.vr.hopTo(at.stand);
    setTimeout(() => arcadeTown.openGame(at.game), 500);
  }, slug);
  const loaded = slug === 'river-run' ? () => document.querySelector('iframe')?.contentWindow.riverRunGame?.renderer?.xr.isPresenting
    : () => arcadeTown.screen()?.page()?.cost.pictures > 0;
  await page.waitForFunction(loaded, { timeout: 15000 });
  await sleep(500);
  const input = hand => hand ? 'quest.hands.right' : 'quest.controllers.right';
  const hold = async (on, hand) => {
    await page.evaluate(`${input(hand)}.${hand ? `updatePinchValue(${on})` : `updateButtonValue('trigger', ${on})`}`);
    await sleep(150);
  };
  const aim = async (x, y, hand) => {
    await page.evaluate(`aimPage(${input(hand)}, ${x}, ${y})`);
    await sleep(hand ? 500 : 150);
  };
  return {
    hold, aim,
    async press(selector, text, hand) {
      const place = await page.evaluate((s, t) => placeOf(s, t), selector, text);
      assert(place, `${slug}: nothing to press at ${selector} ${text || ''}`);
      await aim(...place, hand);
      await hold(1, hand);
      await hold(0, hand);
      await sleep(300);
    }
  };
}

// ── Medals: medals.html, the note in a game, and the stand in the town ─────────────────────

await test('medals: earn one in a game, see it on the home page, and turn it over', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(base + '/games/durak/', { waitUntil: 'load' });
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('durak_wins', '1'); });
  await page.waitForFunction(() => window.KamekoSeason);
  await page.evaluate(() => KamekoSeason.report('durak', { win: 1 }));
  await page.waitForSelector('#season-note');
  const note = await page.$eval('#season-note', n => n.textContent);
  assert(/Bronze medal: Never the Fool/.test(note), 'the note says ' + note);

  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForSelector('#medalsTile .new');
  assert(await page.$eval('#medalsTile .new', n => n.textContent) === '1 new', 'the tile does not count the new medal');
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#medalsTile')]);
  await page.waitForSelector('#openNew:not([hidden])');
  await page.click('#openNew');
  await page.waitForFunction(() => document.getElementById('one').open);
  assert(await page.$eval('#oneName', n => n.textContent) === 'Never the Fool', 'another medal opened');
  const turned = () => page.$eval('#coin', c => Number(c.style.transform.match(/rotateY\((-?[\d.]+)/)[1]));
  await sleep(2500);
  assert(Math.abs(await turned() % 360) < 1, 'the medal does not come to rest on its face: ' + await turned());
  await page.click('#space');
  await sleep(1500);
  assert(Math.abs(Math.abs(await turned() % 360) - 180) < 1, 'a tap does not turn it over: ' + await turned());
  await page.click('#shut');
  await page.waitForFunction(() => !document.getElementById('one').open);
  assert(await page.$eval('#openNew', b => b.hidden), 'it is still new after you looked');
  await page.click('[data-id="riverRun"]');
  await page.waitForFunction(() => document.getElementById('one').open);
  await page.goBack();
  assert(await page.evaluate(() => !document.getElementById('one').open && location.pathname.startsWith('/medals')), 'the back gesture leaves the page');
});

await test('medals: the stand in the town opens them over it', async page => {
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await standAt(page, 'medals');
  await page.waitForFunction(() => /See your medals/.test(document.getElementById('play').textContent), { timeout: 5000 });
  await page.click('#play');
  await page.waitForFunction(() => document.querySelector('#game-layer iframe')?.contentDocument?.querySelectorAll('.medal').length > 10, { timeout: 8000 });
  const inside = await page.evaluate(() => {
    const doc = document.querySelector('#game-layer iframe').contentDocument;
    doc.querySelector('[data-id="durak"]').click();
    return { open: doc.getElementById('one').open, wayOut: doc.querySelector('.site-header nav').checkVisibility() };
  });
  assert(inside.open && !inside.wayOut, 'medals in the town: ' + JSON.stringify(inside));
});

await test('medals: in VR they show on the big screen', async page => {
  const { press, aim, hold } = await playInVR(page, 'medals');
  await press('.medal', 'Never the Fool');
  assert(await page.evaluate(() => gamePage().document.getElementById('one').open), 'pressing a medal does not open it');
  const under = await page.evaluate(() => gamePage().document.getElementById('settings-hamburger-btn').checkVisibility());
  assert(!under, 'the page shows through the open medal');
  await press('#shut');
  await page.waitForFunction(() => !gamePage().document.getElementById('one').open, { timeout: 3000 });

  // One new medal after another, also when the hand dips as it pinches.
  await page.evaluate(() => {
    localStorage.setItem('keypadQuestHighWave', '31');
    localStorage.setItem('mazeWarden_bestWave', '11');
    localStorage.setItem('riverRun_river', '3');
    gamePage().document.dispatchEvent(new Event('visibilitychange'));
  });
  const name = () => page.evaluate(() => gamePage().document.getElementById('oneName').textContent);
  await press('#openNew');
  const seen = [await name()];
  await press('#nextNew');
  seen.push(await name());
  const [x, y] = await page.evaluate(() => placeOf('#nextNew'));
  await aim(x, y - 8);
  await hold(1);
  await aim(x, y + 14);
  await hold(0);
  await sleep(300);
  seen.push(await name());
  assert(new Set(seen).size === 3, 'Next new medal went ' + seen.join(', '));
});

// ── The bag: what you have, and the places on your body ─────────────────────────────────────

const richSaves = page => page.evaluate(() => { localStorage.clear(); localStorage.setItem('durak_wins', '10'); });       // bronze and silver: 50 tickets
const wornNow = page => page.evaluate(() => JSON.parse(localStorage.getItem('arcadeTown_look')) || {});
const middle = (page, at) => page.$eval(at, n => { const b = n.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });

await test('bag: at the mirror in the Wardrobe, a press or a drag puts things on and takes them off, and it is kept', async page => {
  await page.setViewport({ width: 1100, height: 800 });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await page.evaluate(() => localStorage.removeItem('arcadeTown_look'));
  await goInto(page, 'wardrobe');
  // It opens on whole outfits. Trying one never costs you what you chose yourself.
  await page.waitForSelector('[data-outfit="Stargazer"]', { visible: true });
  assert(await page.$('[data-thing], [data-outfit="Yours"]') === null, 'it opens with more than the outfits');
  await page.click('[data-slot=head]');
  await page.click('[data-thing="hat cap"]');
  assert((await wornNow(page)).hat === 'cap', 'a press did not put it on');
  await page.click('[data-thing="hat crown"]');
  assert((await wornNow(page)).hat === 'crown', 'a second hat did not take its place');
  await page.click('[data-thing="hat crown"]');
  assert((await wornNow(page)).hat === 'none', 'a second press did not take it off');
  await page.click('[data-thing="hat cap"]');
  await page.click('#customize .all');
  await page.click('[data-outfit="Stargazer"]');
  assert((await wornNow(page)).hat === 'wizard' && await page.$eval('[data-outfit="Stargazer"]', n => n.ariaPressed) === 'true', 'the outfit was not put on');
  await page.click('#customize .all').catch(() => {});
  await page.click('[data-slot=head]');
  await page.click('#customize .all');
  await page.click('[data-outfit="Yours"]');
  assert((await wornNow(page)).hat === 'cap', 'your own clothes were lost');
  await page.click('[data-slot=body]');
  await page.click('[data-thing="top coat"]');
  assert((await wornNow(page)).top === 'coat', 'you can take off your only top');
  const drag = async (from, to) => {
    await page.mouse.move(...await middle(page, from));
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 6 });
    await page.mouse.up();
    await sleep(100);
  };
  await page.click('[data-slot=neck]');
  await drag('[data-thing="neck scarf"]', await middle(page, '[data-slot=neck]'));
  assert((await wornNow(page)).neck === 'scarf', 'dragging it to you did not put it on');
  assert(await page.$eval('[data-slot=neck]', n => n.ariaPressed) === 'true', 'the drag counted as a press too');
  await drag('[data-slot=neck]', await middle(page, '[data-thing="neck scarf"]'));
  assert((await wornNow(page)).neck === 'none', 'dragging it back did not take it off');
  assert(await page.$$eval('.carried', all => all.length) === 0, 'what you carried is still in the air');
  // A place shows its own things and their color.
  await page.click('[data-slot=back]');
  await page.click('[data-thing="back cape"]');
  await page.click('#customize input[value="#4a8df0"]');
  const { back, backColor } = await wornNow(page);
  assert(back === 'cape' && backColor === '#4a8df0', 'the color was not kept: ' + backColor);
  assert(await page.$('[data-thing="hat cap"]') === null, 'the back shows hats');
  await page.click('#customize .off');
  assert((await wornNow(page)).back === 'none', 'Take it off did nothing');
  // Start over changes what you wear, not who you are.
  await page.evaluate(() => [...document.querySelectorAll('.groups button')].find(b => b.textContent === 'Hair').click());
  assert(await page.$eval('#places', p => p.hidden), 'the places stay beside the hair');
  await page.click('#customize input[value=curls]');
  await page.evaluate(() => [...document.querySelectorAll('.groups button')].find(b => b.textContent === 'Clothes').click());
  await page.click('[data-slot=head]');
  if ((await wornNow(page)).hat !== 'cap') await page.click('[data-thing="hat cap"]');
  await page.evaluate(() => [...document.querySelectorAll('footer button')].find(b => b.textContent === 'Start over').click());
  const after = await wornNow(page);
  assert(after.hat === 'none' && after.hair === 'curls', 'Start over: ' + JSON.stringify(after));
  await page.keyboard.press('Escape');
  await page.waitForSelector('#customize', { hidden: true });
});

await test('bag: on a phone a finger can carry things, and what you get on the Prizes page is there to put on', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(base + '/', { waitUntil: 'load' });
  await richSaves(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await goInto(page, 'wardrobe');
  await page.waitForSelector('[data-slot=head]', { visible: true });
  await page.click('[data-slot=head]');
  await page.waitForSelector('[data-thing="hat crown"]', { visible: true });
  const layout = await page.evaluate(() => {
    const sheet = document.getElementById('customize').getBoundingClientRect();
    return [...document.querySelectorAll('.place')].filter(n => { const b = n.getBoundingClientRect(); return b.top < 0 || b.left < 0 || b.right > innerWidth || b.bottom > sheet.top; }).length;
  });
  assert(layout === 0, layout + ' places do not fit');
  const from = await middle(page, '[data-thing="hat crown"]'), to = await middle(page, '[data-slot=head]');
  await page.touchscreen.touchStart(...from);
  await sleep(450);
  await page.touchscreen.touchMove(...to);
  await page.touchscreen.touchEnd();
  await sleep(150);
  assert((await wornNow(page)).hat === 'crown', 'carrying it with a finger did not put it on');
  // The Prizes page opens over the bag, and what you get there is in it.
  await page.evaluate(() => document.querySelector('.bag-more button').click());
  const frame = await (await page.waitForSelector('#game-layer iframe')).contentFrame();
  await frame.waitForSelector('[data-id="hat-earmuffs"]');
  await frame.evaluate(() => { document.querySelector('[data-id="hat-earmuffs"]').click(); [...document.querySelectorAll('#buttons .button')].find(b => b.textContent.startsWith('Get it')).click(); });
  await page.click('#game-close');
  await page.waitForSelector('#game-layer', { hidden: true });
  assert((await wornNow(page)).hat === 'crown', 'the Prizes page changed what you wear');
  await page.click('[data-thing="hat earmuffs"]');
  assert((await wornNow(page)).hat === 'earmuffs' && await page.$eval('#customize .offer', o => o.hidden), 'the new prize is not yours in the Wardrobe');
});

await test('bag: in VR it is on the board by the mirror, and not on the handheld menu', async page => {
  await wearHeadset(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await sleep(400);
  assert(!await page.evaluate(() => { localStorage.removeItem('prize_saves'); arcadeTown.vr.menu.open(null, 'go'); return arcadeTown.vr.menu.press('tab bag'); }), 'the handheld menu still has your clothes');
  await page.evaluate(() => arcadeTown.vr.menu.press('go wardrobe'));
  await page.waitForFunction(() => arcadeTown.spot.x > 290, { timeout: 5000 });
  await page.evaluate(() => { arcadeTown.vr.menu.press('close'); arcadeTown.vr.hopTo(arcadeTown.doors.find(d => d.game.slug === 'mirror').stand); });
  await page.waitForFunction(() => arcadeTown.state().door === 'mirror', { timeout: 5000 });
  await page.evaluate(() => arcadeTown.vr.panel.press('play'));
  const press = id => page.evaluate(id => arcadeTown.vr.panel.press(id), id);
  await sleep(300);
  await press('outfit Stargazer');
  assert((await wornNow(page)).hat === 'wizard', 'the outfit was not put on');
  await press('place head');
  await press('hat crown');
  assert((await wornNow(page)).hat === 'crown', 'the crown was not put on');
  await press('place back');
  await press('back guitar');
  const look = await wornNow(page);
  assert(look.back === 'guitar' && look.hat === 'crown', JSON.stringify(look));
  await press('back none');
  assert((await wornNow(page)).back === 'none', 'Nothing did not take it off');
});

// ── Prizes: tickets from medals, spent on the page, in the Wardrobe and in VR ──────────────

const paidFor = page => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('prize_saves') || '{"paid":{}}').paid).join());

await test('prizes: get one on a phone, and give it back for all it cost', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(base + '/', { waitUntil: 'load' });
  await richSaves(page);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => /50 tickets/.test(document.getElementById('prizesTile').textContent));
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#prizesTile')]);
  await page.waitForSelector('[data-id="hat-earmuffs"]');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is wider than the phone');
  const press = text => page.evaluate(t => [...document.querySelectorAll('#buttons .button')].find(b => b.textContent.startsWith(t)).click(), text);
  const count = () => page.$eval('#count', c => c.textContent);
  const hat = () => page.evaluate(() => JSON.parse(localStorage.getItem('arcadeTown_look') || '{}').hat);
  await page.click('[data-id="hat-earmuffs"]');
  await press('Get it for 40');
  assert(await count() === '10 tickets' && !await hat() && /Put it on in the Wardrobe/.test(await page.$eval('#about', a => a.textContent)), 'after getting it: ' + await count() + ', ' + await hat());
  assert(!await page.evaluate(() => /Put it on|Take it off/.test(document.getElementById('buttons').textContent)), 'you can get dressed on the Prizes page');
  await page.goBack();
  await page.waitForFunction(() => !document.getElementById('one').open);
  await page.click('[data-id="stand-duck"]');
  assert(/40 tickets to go/.test(await page.$eval('#about', a => a.textContent)), 'it does not say how many are missing');
  assert(!await page.evaluate(() => /Get it/.test(document.getElementById('buttons').textContent)), 'you can get what you cannot pay for');
  await page.click('#shut');
  await page.waitForFunction(() => !document.getElementById('one').open);
  await page.click('[data-id="hat-earmuffs"]');
  await press('Give it back');
  assert(await count() === '50 tickets' && await paidFor(page) === '', 'giving back: ' + await count() + ', ' + await hat());
  await page.goBack();
  await page.waitForFunction(() => !document.getElementById('one').open);
  await page.click('[data-id="sky-aurora"]');
  await press('Get it for 30');
  await page.goto(base + '/', { waitUntil: 'load' });
  assert(await page.evaluate(() => document.documentElement.dataset.sky === 'aurora' && /#071a2e|7, 26, 46/.test(getComputedStyle(document.querySelector('.sky')).backgroundImage)), 'the sky is not on Home');
  assert(await page.$('#prizesTile img'), 'your picture is not on Home');
});

await test('prizes: in the bag you try one on first, and only getting it keeps it', async page => {
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(base + '/', { waitUntil: 'load' });
  await richSaves(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await goInto(page, 'wardrobe');
  const pick = async value => {
    await page.evaluate(() => { const head = document.querySelector('[data-slot=head]'); if (head.ariaPressed !== 'true') head.click(); });
    await page.evaluate(v => document.querySelector(`[data-thing="hat ${v}"]`).click(), value);
  };
  const kept = () => page.evaluate(() => (JSON.parse(localStorage.getItem('arcadeTown_look')) || {}).hat || 'none');
  await pick('earmuffs');
  assert(await page.$eval('#customize .offer', o => o.checkVisibility()) && await kept() === 'none', 'trying it on should not keep it');
  await pick('cap');
  assert(await page.$eval('#customize .offer', o => !o.checkVisibility()) && await kept() === 'cap' && await paidFor(page) === '', 'a free one after trying');
  await pick('earmuffs');
  await page.evaluate(() => document.querySelector('#customize .x').click());
  await page.waitForSelector('#customize', { hidden: true });
  assert(await kept() === 'cap', 'closing kept what you only tried on');
  await page.evaluate(() => document.getElementById('play').click());
  await page.waitForSelector('#customize', { visible: true });
  await pick('earmuffs');
  await page.click('#customize .get');
  assert(await kept() === 'earmuffs' && await paidFor(page) === 'hat-earmuffs', 'getting it: ' + await kept());
});

await test('prizes: the stall in the town opens them over it, and what you got stands there after', async page => {
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(base + '/', { waitUntil: 'load' });
  await richSaves(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await standAt(page, 'prizes');
  await page.waitForFunction(() => /See the prizes/.test(document.getElementById('play').textContent), { timeout: 5000 });
  const before = await page.evaluate(() => arcadeTown.me.parent.children.length);
  await page.click('#play');
  await page.waitForFunction(() => document.querySelector('#game-layer iframe')?.contentDocument?.querySelector('#buttons') && document.querySelector('#game-layer iframe').contentDocument.querySelectorAll('.prize').length > 10, { timeout: 8000 });
  await page.evaluate(() => {
    const doc = document.querySelector('#game-layer iframe').contentDocument;
    doc.querySelector('[data-id="stand-duck"]').click();
    doc.querySelector('#buttons .main-one').click();
  });
  await page.evaluate(() => document.getElementById('game-close').click());
  await page.waitForFunction(() => document.getElementById('game-layer').hidden, { timeout: 5000 });
  assert(await page.evaluate(() => arcadeTown.me.parent.children.length) === before + 1, 'the duck does not stand in the town');
});

await test('prizes: in VR they show on the big screen, and you get one there', async page => {
  const { press } = await playInVR(page, 'prizes');
  await page.evaluate(() => {
    localStorage.setItem('durak_wins', '10');
    gamePage().document.dispatchEvent(new Event('visibilitychange'));
  });
  await press('.prize', 'Earmuffs');
  await press('#buttons .button', 'Get it');
  await page.waitForFunction(() => /10 tickets/.test(gamePage().document.getElementById('count').textContent), { timeout: 3000 });
  assert(await paidFor(page) === 'hat-earmuffs', 'nothing was got in VR');
});

// ── Back: beside ☰ on every page but Home, and out of every place in VR ─────────────────────

const pathIs = (page, path) => page.waitForFunction(p => location.pathname === p, { timeout: 5000 }, path);
const follow = (page, path) => Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.evaluate(p => { const a = document.createElement('a'); a.href = p; document.body.append(a); a.click(); }, path)]);

await test('back: on every page but Home, big enough to tap, and it leads up when you came from nowhere', async page => {
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(base + '/', { waitUntil: 'load' });
  await sleep(300);
  assert(await page.$('#ks-back') === null, 'Home has a Back');
  for (const [path, up] of [['/medals.html', '/'], ['/season.html', '/'], ['/stats.html', '/'], ['/prizes.html', '/'], ['/3d.html', '/'], ['/drafts/', '/'], ['/games/durak/', '/'], ['/games/line-up/', '/'], ['/drafts/flow-glider/', '/drafts/'], ['/drafts/skazka-trail/', '/drafts/']]) {
    await page.goto(base + path, { waitUntil: 'load' });
    await page.waitForSelector('#ks-back', { visible: true });
    const size = await page.$eval('#ks-back', b => b.getBoundingClientRect().toJSON());
    assert(size.width >= 44 && size.height >= 44, path + ': ' + JSON.stringify(size));
    await page.click('#ks-back');
    await pathIs(page, up).catch(() => assert(false, `${path} led to ${page.url()}`));
  }
});

await test('back: it goes to the page you came from, and never round in circles', async page => {
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(base + '/games/durak/', { waitUntil: 'load' });
  await follow(page, '/stats.html');
  await follow(page, '/medals.html');
  // Cards opened and closed on the way are not pages.
  await page.waitForSelector('[data-id="durak"]');
  await page.click('[data-id="durak"]');
  await page.click('#toList');
  await page.waitForFunction(() => !document.getElementById('one').open);
  await page.evaluate(() => { location.hash = 'x'; });
  await pressBack(page);
  await pathIs(page, '/stats.html');
  await pressBack(page);
  await pathIs(page, '/games/durak/');
  await follow(page, '/games/tysiacha/');
  await pressBack(page);
  await pathIs(page, '/');
  await follow(page, '/season.html');
  await follow(page, '/games/hidden-object/');
  await pressBack(page);
  await pathIs(page, '/season.html');
  await pressBack(page);
  await pathIs(page, '/');
});

await test('back: in a game it closes what is open, goes away while you play, and comes back', async page => {
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(base + '/games/materials-run/', { waitUntil: 'load' });
  await page.click('#howto-button');
  await pressBack(page);
  await sleep(300);
  assert(await page.evaluate(() => location.pathname === '/games/materials-run/' && !document.getElementById('close-howto-button').checkVisibility({ opacityProperty: true, visibilityProperty: true })), 'Back did not just close the help');
  await page.click('#start-score-button');
  await page.waitForSelector('#ks-back', { hidden: true, timeout: 3000 });
  await page.evaluate(() => document.getElementById('settings-hamburger-btn').click());
  await sleep(300);
  assert(await page.$eval('#settings-home-link', a => a.checkVisibility()), 'no way home while playing');
  await page.goto(base + '/games/maze-warden/', { waitUntil: 'load' });
  await page.waitForSelector('#ks-back', { visible: true });
  await page.click('#howtoCloseBtn');
  await page.waitForSelector('#ks-back', { hidden: true, timeout: 3000 });
  await page.evaluate(() => document.getElementById('helpBtn').click());
  await pressBack(page);
  await page.waitForSelector('#ks-back', { hidden: true, timeout: 3000 });
  assert(new URL(page.url()).pathname === '/games/maze-warden/', 'Back from the help lost the run');
});

await test('back: in the town it closes the map, takes you out of a building, then leaves', async page => {
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(base + '/', { waitUntil: 'load' });
  await follow(page, '/3d.html');
  await page.waitForSelector('#hud:not([hidden])');
  await page.click('#mini');
  await page.waitForSelector('#map', { visible: true });
  await pressBack(page);
  await page.waitForSelector('#map', { hidden: true });
  await standAt(page, 'maze-warden');
  await sleep(300);
  await pressBack(page);
  await sleep(500);
  const { areaAt } = await import('../shared/3d/town.js');
  const out = await page.evaluate(() => ({ ...arcadeTown.spot }));
  assert(new URL(page.url()).pathname === '/3d.html' && areaAt(out.x, out.z) === 'town', 'not on the square: ' + JSON.stringify(out));
  await standAt(page, 'medals');
  await page.waitForSelector('#play', { visible: true });
  await page.click('#play');
  await page.waitForSelector('#game-layer iframe', { visible: true });
  await page.waitForSelector('#ks-back', { hidden: true, timeout: 3000 });
  await page.click('#game-close');
  await pressBack(page);
  await sleep(500);
  await pressBack(page);
  await pathIs(page, '/');
});

await test('back: in VR the page on the screen has one, and in a building there is a way outside', async page => {
  const { press, aim, hold } = await playInVR(page, 'medals');
  await press('.medal', 'Never the Fool');
  await press('#toList');
  await page.waitForFunction(() => !gamePage().document.getElementById('one').open, { timeout: 3000 });
  await press('#ks-back');
  await page.waitForFunction(() => !arcadeTown.screen() && !arcadeTown.vr.isSeated(), { timeout: 5000 });
  await sleep(800);
  assert(await page.evaluate(() => arcadeTown.state().inVR), 'VR ended');
  await page.evaluate(() => aimIn(quest.controllers.right, [0.15, 1.2, -0.2], arcadeTown.rig.worldToLocal(arcadeTown.vr.panel.center('outside')).toArray()));
  await sleep(300);
  await page.evaluate(() => quest.controllers.right.updateButtonValue('trigger', 1));
  await sleep(200);
  await page.evaluate(() => quest.controllers.right.updateButtonValue('trigger', 0));
  await sleep(1000);
  const { areaAt } = await import('../shared/3d/town.js');
  const at = await page.evaluate(() => ({ ...arcadeTown.spot }));
  assert(areaAt(at.x, at.z) === 'town', 'still inside: ' + JSON.stringify(at));
});

// ── Closing what is open: Esc, a tap outside, and Android's back gesture ─────────────────────

const menuIsOpen = page => page.evaluate(() => document.getElementById('settings-overlay').classList.contains('open'));
const seen = (page, sel) => page.evaluate(s => Boolean(document.querySelector(s)?.checkVisibility({ opacityProperty: true, visibilityProperty: true })), sel);
const esc = async page => { await page.keyboard.press('Escape'); await sleep(400); };

await test('close: Esc closes the ☰ menu, a panel and a medal, and never leaves the page', async page => {
  await page.goto(base + '/medals.html', { waitUntil: 'load' });
  await page.waitForSelector('[data-id="durak"]');
  await page.click('#settings-hamburger-btn');
  await sleep(300);
  await page.evaluate(() => document.activeElement.blur());      // a click on bare panel does this
  await esc(page);
  assert(!await menuIsOpen(page), 'the menu stayed open');
  await page.evaluate(() => KamekoSettings.openInstall());
  await page.waitForSelector('#ks-install[open]');
  await esc(page);
  assert(await page.$('#ks-install[open]') === null, 'the install panel stayed open');
  await page.click('[data-id="durak"]');
  await esc(page);
  assert(!await page.evaluate(() => document.getElementById('one').open), 'the medal stayed open');
  await esc(page);
  assert(new URL(page.url()).pathname === '/medals.html', 'Esc left the page');
});

// slug, what opens it, what is open then, and what opens on top of that
for (const [slug, begin, open, shown] of [
  ['durak', '#btn-play', () => document.getElementById('rules-overlay').classList.remove('hidden'), '#btn-close-rules'],
  ['tysiacha', '#setup-play', () => document.getElementById('btn-log').onclick(), '#lg-close-top'],
  ['maze-warden', '#howtoCloseBtn', () => document.getElementById('helpBtn').click(), '#howtoCloseBtn'],
  ['pachinko-bazaar', '#btn-start', () => document.getElementById('btn-help').click(), '#btn-start'],
  ['keypad-quest', '#btn-play', () => document.getElementById('btn-help').click(), '#btn-help-close'],
  ['line-up', null, () => document.getElementById('week').click(), '.over button'],
  ['black-hole-in-one', '#modeEndless', () => KamekoSettings.describe().actions.find(a => a.id === 'help').act(), '#howto-close']
]) {
  await test(`close: in ${slug} one Esc closes the menu, one the card, and the run goes on`, async page => {
    await page.setViewport({ width: 390, height: 844 });
    await page.goto(base + `/games/${slug}/`, { waitUntil: 'load' });
    await sleep(500);
    await esc(page);
    if (begin) await page.click(begin);
    await sleep(500);
    const playing = () => page.evaluate(() => KamekoSettings.describe().actions.some(a => a.id === 'restart'));
    await page.evaluate(open);
    await sleep(400);
    assert(await seen(page, shown), 'nothing opened');
    await page.evaluate(() => KamekoSettings.openDrawer());
    await sleep(300);
    await esc(page);
    assert(!await menuIsOpen(page) && await seen(page, shown), 'the first Esc did not close just the menu');
    await esc(page);
    assert(!await seen(page, shown), 'the card stayed open');
    await esc(page);
    assert(await playing() && new URL(page.url()).pathname === `/games/${slug}/`, 'Esc ended the run');
  });
}

await test('close: on a phone a tap outside closes a card, and does not press what is behind it', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(base + '/', { waitUntil: 'load' });
  await sleep(300);
  await page.evaluate(() => KamekoSettings.openInstall());
  await page.waitForSelector('#ks-install[open]');
  const box = await page.$eval('#ks-install', d => d.getBoundingClientRect().toJSON());
  await page.touchscreen.tap(box.x + 8, box.y + 8);
  await sleep(200);
  assert(await page.$('#ks-install[open]'), 'a tap on its edge closed it');
  await page.touchscreen.tap(195, Math.min(840, box.bottom + 8));
  await sleep(500);
  assert(await page.$('#ks-install[open]') === null && new URL(page.url()).pathname === '/', 'a tap outside did not just close it');

  await page.goto(base + '/games/materials-run/', { waitUntil: 'load' });
  await page.tap('#howto-button');
  await sleep(400);
  const panel = await page.$eval('#howto-panel', d => d.getBoundingClientRect().toJSON());
  await page.touchscreen.tap(195, panel.y + 30);
  await sleep(300);
  assert(await seen(page, '#close-howto-button'), 'a tap on the card closed it');
  await page.touchscreen.tap(195, panel.bottom + 20);
  await sleep(500);
  assert(!await seen(page, '#close-howto-button') && await seen(page, '#howto-button'), 'a tap below the card did not just close it');
});

await test('close: in the town Esc and a tap beside the choices close them, a drag does not', async page => {
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await page.click('#mini');
  await page.waitForSelector('#map', { visible: true });
  await esc(page);
  assert(!await seen(page, '#map'), 'the map stayed open');
  const wardrobe = async () => {
    await goInto(page, 'wardrobe');
    await sleep(500);
  };
  await wardrobe();
  await esc(page);
  assert(!await seen(page, '#customize'), 'Esc did not close the Wardrobe');
  await wardrobe();
  await page.mouse.move(150, 200);
  await page.mouse.down();
  await page.mouse.move(240, 200, { steps: 5 });
  await page.mouse.up();
  await sleep(400);
  assert(await seen(page, '#customize'), 'turning round closed the Wardrobe');
  await page.mouse.click(150, 200);
  await sleep(500);
  assert(!await seen(page, '#customize'), 'a tap beside the choices did not close them');
  const before = await page.evaluate(() => ({ x: arcadeTown.spot.x, z: arcadeTown.spot.z }));
  await esc(page);
  const after = await page.evaluate(() => ({ x: arcadeTown.spot.x, z: arcadeTown.spot.z }));
  assert(JSON.stringify(before) === JSON.stringify(after) && new URL(page.url()).pathname === '/3d.html', 'Esc moved you with nothing open');
});

await test('close: over the town Esc closes the game’s cards, then the game, but not one you are playing', async page => {
  await page.setViewport({ width: 1100, height: 800 });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  const open = async slug => {
    await page.evaluate(s => arcadeTown.openGame(arcadeTown.doors.find(d => d.game.slug === s).game), slug);
    const frame = await (await page.waitForSelector('#game-layer iframe', { visible: true })).contentFrame();
    await frame.waitForFunction(() => window.KamekoSettings && document.getElementById('settings-overlay'));
    await sleep(500);
    return frame;
  };
  const isOver = () => page.evaluate(() => !document.getElementById('game-layer').hidden);
  await open('medals');
  await esc(page);
  assert(!await isOver(), 'the medals stayed open');
  const frame = await open('durak');
  await frame.evaluate(() => document.getElementById('rules-overlay').classList.remove('hidden'));
  await page.evaluate(() => document.getElementById('game-close').focus());      // the keyboard is with the town
  await sleep(400);
  await esc(page);
  assert(await isOver() && !await frame.evaluate(() => document.getElementById('btn-close-rules').checkVisibility({ opacityProperty: true, visibilityProperty: true })), 'Esc did not close just the rules');
  await frame.click('#btn-play');
  await sleep(500);
  await esc(page);
  assert(await isOver(), 'Esc threw the match away');
  await frame.evaluate(() => KamekoSettings.describe().actions.find(a => a.id === 'setup').act());
  await sleep(100);
  await frame.evaluate(() => { const a = KamekoSettings.describe().actions.find(a => a.id === 'setup'); if (a) a.act(); });
  await sleep(500);
  await esc(page);
  assert(!await isOver(), 'the game’s start screen stayed open');
});

await test('close: Android’s back gesture closes what is open', async page => {
  await page.evaluateOnNewDocument(() => { const Real = window.CloseWatcher; window.CloseWatcher = class extends Real { constructor() { super(); window.lastWatcher = this; } }; });
  await page.goto(base + '/games/materials-run/', { waitUntil: 'load' });
  await page.click('#howto-button');
  await page.waitForFunction(() => window.lastWatcher, { timeout: 3000 });
  await page.evaluate(() => lastWatcher.requestClose());
  await sleep(500);
  assert(!await seen(page, '#close-howto-button'), 'the card stayed open');
  assert(new URL(page.url()).pathname === '/games/materials-run/', 'it left the page');
});

// ── Your stats: stats.html, the ☰ menu, and the handheld menu in VR ─────────────────────

const statsWith = seconds => page => page.evaluateOnNewDocument(seconds => {
  if (localStorage.getItem('play_stats')) return;
  const now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
  localStorage.setItem('play_device', 'here');
  localStorage.setItem('play_stats', JSON.stringify({ here: { since: Date.now(), games: { durak: seconds }, days: { [today]: seconds } } }));
  localStorage.setItem('play_reminder', '30');
}, seconds);
const secondsOf = (page, id) => page.waitForFunction(() => window.KamekoStats).then(() => page.evaluate(id => KamekoStats.playTime().games[id] || 0, id));

await test('stats: time counts in a game and not on Home, the note comes once, and the menu and the page show it', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await statsWith(1799)(page);
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.KamekoStats);
  await sleep(2500);
  // Read on a page with no clock of its own: a slow machine takes over a second to open Durak.
  await page.goto(base + '/version.json');
  const { games } = await page.evaluate(() => JSON.parse(localStorage.getItem('play_stats')).here);
  assert(JSON.stringify(games) === '{"durak":1799}', 'time on the home page counted: ' + JSON.stringify(games));
  await page.goto(base + '/games/durak/', { waitUntil: 'load' });
  await sleep(3200);
  await page.evaluate(() => { localStorage.setItem('durak_wins', '3'); KamekoSettings.openDrawer('game'); });
  await page.waitForFunction(() => /You’ve played 30 min today/.test(document.getElementById('season-note')?.textContent), { timeout: 5000 });
  await page.click('#settings-stats-btn');
  const menu = await page.$eval('#settings-stats', n => n.textContent);
  assert(/30 min/.test(menu) && /Won3/.test(menu), 'the menu says ' + menu);
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#settings-stats a')]);
  await page.waitForSelector('details');
  const seconds = await secondsOf(page, 'durak');
  assert(seconds > 1800 && seconds < 1815, 'counted ' + seconds);
  await page.click('#rename');
  await page.type('#newName', '<b>Ace');
  await page.keyboard.press('Enter');
  assert(await page.$eval('#name', n => n.textContent) === '<b>Ace', 'the name is not shown as typed');
  await page.click('summary');
  const text = await page.evaluate(() => document.querySelector('main').innerText);
  assert(/Won\s+3/.test(text) && /1 of 13/.test(text), text);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page scrolls sideways');
  const size = await page.evaluate(async () => {
    const [{ drawCard }, { profile }] = await Promise.all([import('/shared/stats-card.js'), import('/shared/stats.js')]);
    return (await drawCard(profile())).size;
  });
  assert(size > 20000, 'the picture to share is empty');
});

await test('stats: in the town they open over it from the menu, and a page there gets its frames', async page => {
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#hud:not([hidden])');
  await sleep(2500);
  await page.evaluate(() => KamekoSettings.openDrawer());
  await page.click('#settings-stats-btn');
  await page.waitForFunction(() => document.querySelector('#game-layer iframe')?.contentDocument?.querySelector('#tiles strong'), { timeout: 8000 });
  await sleep(1200);           // it is written down once the page is over the town
  assert(await secondsOf(page, 'town') >= 1, 'time in the town does not count');
  const drew = await page.evaluate(() => new Promise(done => {
    document.querySelector('#game-layer iframe').contentWindow.requestAnimationFrame(() => done(true));
    setTimeout(() => done(false), 2000);
  }));
  assert(drew, 'nothing moves on a page over the town');
});

await test('stats: in VR a tab of the handheld menu has them, the page opens on the big screen, and time there counts', async page => {
  await statsWith(1799)(page);
  await playInVR(page, 'maze-warden');
  await sleep(1500);
  const { said, tabs } = await page.evaluate(() => {
    const { menu } = arcadeTown.vr, { g } = menu.mesh.userData, words = [];
    g.fillText = (text, ...at) => { words.push(text); CanvasRenderingContext2D.prototype.fillText.call(g, text, ...at); };
    menu.open(null, 'stats');
    menu.press('reminder');
    delete g.fillText;
    const reminder = localStorage.getItem('play_reminder');
    localStorage.setItem('play_reminder', '30');
    return { said: words.join('|') + '|' + reminder, tabs: ['tab game', 'tab stats', 'tab help'].map(id => Boolean(menu.center(id))) };
  });
  assert(/Maze Warden.*Time played/.test(said) && /after 1 hour.*\|60$/.test(said) && tabs.every(Boolean), 'the tab says ' + said);
  await page.waitForFunction(() => localStorage.getItem('play_reminded'), { timeout: 15000 });
  await page.evaluate(() => { arcadeTown.vr.menu.press('standUp'); });
  await page.waitForFunction(() => !arcadeTown.screen(), { timeout: 5000 });
  assert(await secondsOf(page, 'mazeWarden') >= 1, 'time on the big screen does not count');
  await sleep(1500);
  await page.evaluate(() => { arcadeTown.vr.menu.open(null, 'stats'); arcadeTown.vr.menu.press('allStats'); });
  await page.waitForFunction(() => arcadeTown.screen()?.page()?.cost.pictures > 0, { timeout: 15000 });
  const shown = await page.evaluate(() => ({ text: gamePage().document.querySelector('main').innerText, share: gamePage().document.getElementById('share').checkVisibility() }));
  assert(/Maze Warden/.test(shown.text) && !shown.share, JSON.stringify(shown));
});

const ON_SCREEN = [
  ['hidden-object', 'button', 'Play', () => /\d+s/.test(gamePage().document.body.innerText)],
  ['astro-salon', 'button', 'Open the salon', () => /Guest 1/.test(gamePage().document.body.innerText)],
  ['maze-warden', 'button', 'Play', () => Boolean(placeOf('button', 'Start wave 1'))],
  ['keypad-quest', 'button', '▶ Play', () => Boolean(placeOf('button', 'Skip'))],
  ['tysiacha', 'button', '▶ Play', () => Boolean(placeOf('#hand .card'))],
  ['black-hole-in-one', 'button', 'Play golf', () => /Hole 1/.test(gamePage().document.body.innerText)]
];
for (const [slug, selector, text, begun] of ON_SCREEN) {
  await test(`town: in VR ${slug} opens on the big screen, starts, and gives the town back`, async page => {
    const { press, hold } = await playInVR(page, slug);
    await press(selector, text);
    await page.waitForFunction(begun, { timeout: 5000 });
    const pictures = await page.evaluate(() => arcadeTown.screen().page().cost.pictures);
    assert(pictures > 1, 'the screen still shows the first picture');
    if (slug === 'tysiacha') {
      // From the handheld menu instead of the button under the screen.
      await page.evaluate(() => { arcadeTown.vr.menu.open(null); arcadeTown.vr.menu.press('standUp'); });
    } else {
      await page.evaluate(() => aimMesh(quest.controllers.right, arcadeTown.screen().out));
      await sleep(200);
      await hold(1);
      await hold(0);
    }
    await page.waitForFunction(() => !arcadeTown.screen() && !arcadeTown.vr.isSeated(), { timeout: 5000 });
    await sleep(300);
    const left = await page.evaluate(slug => ({ frames: document.querySelectorAll('iframe').length, state: arcadeTown.state(), slug }), slug);
    assert(left.frames === 0 && left.state.inVR, 'the game is still open, or VR ended');
    assert(left.state.door === slug, 'you came back somewhere else: ' + left.state.door);
  });
}

await test('town: in VR a bare hand aims and drops an orb in Pachinko Bazaar', async page => {
  const { press, hold, aim } = await playInVR(page, 'pachinko-bazaar');
  await page.evaluate(() => { quest.primaryInputMode = 'hand'; });
  await sleep(300);
  await press('button', 'Play', true);
  await aim(520, 300, true);
  await hold(1, true);
  await aim(590, 300, true);
  await hold(0, true);
  const mode = await page.evaluate(async () => (await gamePage().eval("import('/games/pachinko-bazaar/state.js')")).state.mode);
  assert(mode === 'drop', 'letting go did not drop an orb: ' + mode);
});

await test('town: in VR River Run gets the headset, plays, and gives it back without leaving VR', async page => {
  const { hold } = await playInVR(page, 'river-run');
  const river = expression => page.evaluate(`document.querySelector('iframe').contentWindow.eval(${JSON.stringify(expression)})`);
  const session = await page.evaluateHandle(() => arcadeTown.renderer.xr.getSession());
  const press = async place => {
    await page.evaluate(to => aimIn(quest.controllers.right, [0.2, 1.3, -0.2], to), place);
    await sleep(400);
    await hold(1);
    await hold(0);
    await sleep(500);
  };
  const frames = () => page.evaluate(() => arcadeTown.state().all);
  await press(START);
  assert(await river('!isGameOver'), 'Start did not start a run');
  const before = await frames();
  await sleep(500);
  assert(await frames() === before, 'the town still draws while River Run has the headset');
  await river('riverRunGame.endRun()');
  await sleep(1000);
  await press([0.16, 1.262, -0.55]);
  await page.waitForFunction(() => !arcadeTown.screen() && !arcadeTown.vr.isSeated(), { timeout: 5000 });
  assert(await page.evaluate(s => s === arcadeTown.renderer.xr.getSession() && arcadeTown.state().inVR, session), 'VR ended');
  assert(await frames() > before, 'the town does not draw again');
});

await test('town: in VR you walk and hop with controllers and with bare hands, low motion only hops, and the choice is saved', async page => {
  await wearHeadset(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(() => quest.position.set(0, 1.6, 0));
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await sleep(500);
  const at = () => page.evaluate(() => ({ x: arcadeTown.spot.x, z: arcadeTown.spot.z, turn: arcadeTown.rig.rotation.y }));
  const stick = (hand, x, y) => page.evaluate((h, x, y) => quest.controllers[h].updateAxes('thumbstick', x, y), hand, x, y);
  const start = await at();

  // Waits until you have come this far towards the arcade: the test browser draws slowly.
  const until = z => page.waitForFunction(z => arcadeTown.spot.z < z, { timeout: 8000 }, z).catch(() => {});
  await stick('left', 0, -1);
  await until(start.z - 0.5);
  await stick('left', 0, 0);
  await sleep(300);
  const walked = await at();
  assert(walked.z < start.z - 0.4, 'the left stick did not walk forward');
  await stick('right', 1, 0);
  await sleep(150);
  await stick('right', 0, 0);
  await sleep(150);
  const turned = await at();
  assert(Math.abs(walked.turn - turned.turn - Math.PI / 4) < 0.01, 'the right stick did not turn 45 degrees');
  assert(Math.hypot(turned.x - walked.x, turned.z - walked.z) < 0.05, 'turning moved you');
  await stick('right', -1, 0);
  await sleep(150);
  await stick('right', 0, 0);

  // The trigger hops while the stick walks, and so does the turning stick, pushed forward.
  await page.evaluate(() => { arcadeTown.vr.menu.press('close'); arcadeTown.vr.hopTo({ x: 0, z: 5 }); quest.controllers.right.position.set(0.2, 1.3, -0.3); quest.controllers.right.quaternion.set(-0.1, 0, 0, 0.995); });
  await sleep(700);
  await page.evaluate(() => quest.controllers.right.updateButtonValue('trigger', 1));
  await sleep(200);
  await page.evaluate(() => quest.controllers.right.updateButtonValue('trigger', 0));
  await sleep(500);
  const hopped = await at();
  assert(hopped.z < 4, 'the trigger did not hop, at ' + hopped.z);
  await stick('right', 0, -1);
  await sleep(300);
  assert(Math.abs((await at()).z - hopped.z) < 0.02, 'the turning stick slides you');
  await stick('right', 0, 0);
  await sleep(500);
  assert((await at()).z < hopped.z - 0.5, 'the turning stick did not hop');

  // Low motion, from the menu's settings: the same stick now aims a hop and does not slide you.
  await page.evaluate(() => { const { menu } = arcadeTown.vr; menu.open(null, 'settings'); menu.press('lowMotion on'); menu.press('close'); });
  assert(await page.evaluate(() => JSON.parse(localStorage.getItem('arcadeTown_moving')).move) === 'hop', 'low motion was not saved');
  const before = await at();
  await page.evaluate(() => quest.controllers.left.quaternion.set(-0.1, 0, 0, 0.995));
  await stick('left', 0, -1);
  await sleep(500);
  const aiming = await at();
  assert(Math.abs(aiming.z - before.z) < 0.02, 'low motion still slides you');
  await stick('left', 0, 0);
  await sleep(700);
  assert((await at()).z < before.z - 0.5, 'letting go of the stick did not hop');
  await page.evaluate(() => { const { menu } = arcadeTown.vr; menu.open(null, 'settings'); menu.press('lowMotion off'); menu.press('close'); arcadeTown.vr.hopTo({ x: 0, z: 5 }); });
  await sleep(700);

  // Bare hands: point a little beside the Wardrobe, and one pinch puts you before it, facing it.
  await page.evaluate(async () => {
    const THREE = await import('/shared/vendor/three-r185/three.module.min.js');
    quest.primaryInputMode = 'hand';
    const from = new THREE.Vector3(0.2, 1.35, -0.3);
    const to = arcadeTown.rig.worldToLocal(arcadeTown.doors.find(d => d.game.slug === 'wardrobe').sign.position.clone());
    to.y = 1.2;
    to.z += 0.9;
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, to, new THREE.Vector3(0, 1, 0)));
    quest.hands.right.position.set(from.x, from.y, from.z);
    quest.hands.right.quaternion.set(q.x, q.y, q.z, q.w);
  });
  await page.waitForFunction(() => { const t = arcadeTown.vr.target('right'); return t && t.game && t.game.slug === 'wardrobe'; }, { timeout: 5000 });
  await page.evaluate(() => quest.hands.right.updatePinchValue(1));
  await sleep(200);
  await page.evaluate(() => quest.hands.right.updatePinchValue(0));
  await page.waitForFunction(() => arcadeTown.state().door === 'wardrobe', { timeout: 5000 });
  assert(Math.abs(await page.evaluate(() => arcadeTown.state().heading) - Math.PI / 2) < 0.3, 'you do not face the Wardrobe');

  // A pinch that is held is a stick: push to walk, sideways to turn, let go to stop.
  await page.evaluate(() => {
    arcadeTown.rig.rotation.y = 0;
    arcadeTown.vr.hopTo({ x: 0, z: 5 });
    quest.hands.right.position.set(0.2, 1.25, -0.3);
    quest.hands.right.quaternion.set(-0.08, 0, 0, 0.997);     // the way a hand hangs: past the row of buttons
  });
  await sleep(700);
  const pinch = v => page.evaluate(v => quest.hands.right.updatePinchValue(v), v);
  const hand = (x, y, z) => page.evaluate((x, y, z) => quest.hands.right.position.set(x, y, z), x, y, z);
  const open = await at();
  await pinch(1);
  await sleep(150);
  await hand(0.2, 1.25, -0.42);
  await until(open.z - 0.5);
  const pushed = await at();
  assert(pushed.z < open.z - 0.4, 'pushing a held pinch did not walk');
  await hand(0.32, 1.25, -0.3);
  await page.waitForFunction(turn => arcadeTown.rig.rotation.y < turn - 0.7, { timeout: 5000 }, pushed.turn).catch(() => {});
  assert((await at()).turn < pushed.turn - 0.7, 'pushing it sideways did not turn you');
  await pinch(0);
  await sleep(300);
  const stopped = await at();
  await sleep(300);
  assert(Math.hypot((await at()).x - stopped.x, (await at()).z - stopped.z) < 0.01, 'letting go did not stop you, or it hopped');
  await pinch(1);
  await sleep(800);
  await pinch(0);
  await sleep(500);
  assert(Math.hypot((await at()).x - stopped.x, (await at()).z - stopped.z) < 0.01, 'a long still pinch hopped');

  // Picking up the controllers in the middle of a push stops it, and their sticks work at once.
  await pinch(1);
  await sleep(150);
  await hand(0.32, 1.25, -0.45);
  await sleep(200);
  await page.evaluate(() => { quest.primaryInputMode = 'controller'; arcadeTown.vr.hopTo({ x: 0, z: 5 }); });
  await sleep(500);
  const picked = await at();
  assert(Math.hypot(picked.x, picked.z - 5) < 0.01, 'the hand went on walking you');
  await stick('left', 0, -1);
  await page.waitForFunction(p => Math.hypot(arcadeTown.spot.x - p.x, arcadeTown.spot.z - p.z) > 0.3, { timeout: 8000 }, picked).catch(() => {});
  await stick('left', 0, 0);
  assert(Math.hypot((await at()).x - picked.x, (await at()).z - picked.z) > 0.2, 'the stick did not walk after the change');
});

await test('town: in VR the Wardrobe and the Workshop change things without leaving VR', async page => {
  await wearHeadset(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(() => quest.position.set(0, 1.6, 0));
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await sleep(400);
  const press = id => page.evaluate(id => arcadeTown.vr.panel.press(id), id);
  const saved = key => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
  const door = slug => page.waitForFunction(slug => arcadeTown.state().door === slug, { timeout: 5000 }, slug);
  const goTo = async slug => {
    await page.evaluate(slug => arcadeTown.vr.hopTo(arcadeTown.doors.find(d => d.game.slug === slug).stand), slug);
    await door(slug);
  };

  // Through the door with the stick.
  await page.evaluate(() => arcadeTown.vr.hopTo({ x: -8.6, z: -1, aim: { x: -14, z: -1 } }));
  await sleep(600);
  await page.evaluate(() => quest.controllers.left.updateAxes('thumbstick', 0, -1));
  await page.waitForFunction(() => arcadeTown.spot.x > 290, { timeout: 8000 });
  await page.evaluate(() => quest.controllers.left.updateAxes('thumbstick', 0, 0));

  await goTo('outfit-1');
  await press('play');
  assert((await saved('arcadeTown_look')).back === 'guitar', 'the outfit was not put on');
  await goTo('mirror');
  await press('play');
  assert(await page.evaluate(() => arcadeTown.vr.panel.showing()) === 'wardrobe', 'the mirror did not open the choices');
  await press('tab hair');
  await press('hair long');
  assert((await saved('arcadeTown_look')).hair === 'long', 'the hair was not saved');
  // What costs tickets is only tried on until you get it.
  await page.evaluate(() => { localStorage.setItem('durak_wins', '10'); });
  await press('tab bag');
  await press('place head');
  await press('hat earmuffs');
  assert((await saved('arcadeTown_look')).hat !== 'earmuffs', 'trying one on kept it');
  await press('get');
  assert((await saved('arcadeTown_look')).hat === 'earmuffs' && 'hat-earmuffs' in (await saved('prize_saves')).paid, 'getting one in VR did not keep it');
  await press('close');
  assert(!await page.evaluate(() => arcadeTown.vr.panel.showing()), 'the X did not close the choices');
  await goTo('wardrobe-out');
  await press('play');
  await door('wardrobe');

  await press('play');
  await page.waitForFunction(() => arcadeTown.spot.x > 290, { timeout: 5000 });
  await page.evaluate(() => { arcadeTown.vr.menu.open(null, 'go'); arcadeTown.vr.menu.press('go workshop'); });
  await page.waitForFunction(() => arcadeTown.spot.x > 330, { timeout: 5000 });
  await goTo('theme-6');
  await press('play');
  assert((await saved('arcadeTown_style')).trees === 'lollipop', 'the theme was not saved');
  await goTo('globe-1');
  await press('play');
  assert(await page.evaluate(() => arcadeTown.weather.now()) === 'snow', 'the globe does not work in VR');
  await goTo('bench');
  await press('play');
  await press('tab parts');
  await press('outdoors seaside');
  assert((await saved('arcadeTown_style')).trees === 'palm', 'the trees were not saved');

  // A spot in the yard is decorated right there, and the board goes when you walk off.
  await press('close');
  await goTo('standYard');
  assert('town-yard' in await saved('small_finds'), 'being in the yard did not count in VR');
  await press('play');
  assert(await page.evaluate(() => arcadeTown.vr.panel.showing()) === 'town', 'the spot did not open its choices');
  await press('standYard toadstools');
  assert((await saved('arcadeTown_style')).standYard === 'toadstools', 'the toadstools were not saved');
  await page.evaluate(() => arcadeTown.vr.hopTo({ x: -7.8, z: -23 }));
  await page.waitForFunction(() => !arcadeTown.vr.panel.showing(), { timeout: 5000 }).catch(async () => { throw new Error('the board stayed: ' + await page.evaluate(() => JSON.stringify([arcadeTown.spot, arcadeTown.vr.panel.showing()]))); });
  await page.evaluate(() => { arcadeTown.vr.menu.open(null, 'go'); arcadeTown.vr.menu.press('go workshop'); });
  await page.waitForFunction(() => arcadeTown.spot.x > 330, { timeout: 5000 });
  await goTo('bench');

  // Leaving VR in the shop leaves you there on the flat page.
  await page.evaluate(() => { arcadeTown.vr.menu.open(); arcadeTown.vr.menu.press('leave'); });
  await page.waitForFunction(() => !arcadeTown.state().inVR, { timeout: 5000 });
  await page.click('#enter');
  await door('bench');
});

await test('town: in VR the handheld menu takes you places, with one controller, a bare hand, and from the table', async page => {
  await wearHeadset(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(async () => {
    window.THREE = await import('/shared/vendor/three-r185/three.module.min.js');
    quest.position.set(0, 1.6, 0);
    quest.controllers.left.connected = false;
    window.aimAt = target => {
      const from = new THREE.Vector3(0.2, 1.3, -0.25);
      const to = arcadeTown.rig.worldToLocal(new THREE.Vector3().copy(target));
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, to, new THREE.Vector3(0, 1, 0)));
      for (const hand of [quest.controllers.right, quest.hands.right]) {
        hand.position.set(from.x, from.y, from.z);
        hand.quaternion.set(q.x, q.y, q.z, q.w);
      }
    };
  });
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.vr.menu.isOpen(), { timeout: 5000 });
  await page.evaluate(() => arcadeTown.vr.menu.press('close'));
  const push = async (id, value = 1) => {
    await page.evaluate((id, value) => quest.controllers.right.updateButtonValue(id, value), id, value);
    await sleep(250);
  };
  const click = async id => { await push(id, 1); await push(id, 0); };
  const open = () => page.evaluate(() => arcadeTown.vr.menu.isOpen());
  const door = slug => page.waitForFunction(slug => arcadeTown.state().door === slug, { timeout: 5000 }, slug);

  await click('b-button');
  assert(await open(), 'B did not open the menu');
  await page.evaluate(() => aimAt(arcadeTown.vr.menu.center('tab go')));
  await click('trigger');
  await page.evaluate(() => aimAt(arcadeTown.vr.menu.center('go maze-warden')));
  await click('trigger');
  await door('maze-warden');
  assert(!await open(), 'the menu stayed open after going somewhere');

  // The grip carries it, and a trigger beside its buttons doesn't hop you away.
  await click('b-button');
  await page.evaluate(() => { const c = arcadeTown.vr.menu.center('leave'); c.x += 0.2; aimAt(c); });
  await push('squeeze', 1);
  const before = await page.evaluate(() => arcadeTown.vr.menu.mesh.position.x);
  await page.evaluate(() => { quest.controllers.right.position.x += 0.15; });
  await sleep(250);
  await push('squeeze', 0);
  assert(Math.abs(await page.evaluate(() => arcadeTown.vr.menu.mesh.position.x) - before - 0.15) < 0.02, 'the grip did not carry the menu');
  await click('trigger');
  await sleep(300);
  assert(await page.evaluate(() => arcadeTown.state().door) === 'maze-warden', 'a trigger on an empty part of the menu moved you');
  await click('b-button');
  assert(!await open(), 'B did not close the menu');

  // A bare hand: the Menu button, then a pinch.
  await page.evaluate(() => { quest.primaryInputMode = 'hand'; arcadeTown.vr.panel.press('menu'); });
  await sleep(500);
  assert(await open(), 'the Menu button did not open the menu');
  await page.evaluate(() => aimAt(arcadeTown.vr.menu.center('go durak')));
  await sleep(300);
  await page.evaluate(() => quest.hands.right.updatePinchValue(1));
  await sleep(200);
  await page.evaluate(() => quest.hands.right.updatePinchValue(0));
  await door('durak');

  // From the table straight to the garden.
  await page.evaluate(() => arcadeTown.vr.panel.press('play'));
  await page.waitForFunction(() => arcadeTown.vr.isSeated(), { timeout: 5000 });
  await page.evaluate(() => { arcadeTown.vr.menu.open(); arcadeTown.vr.menu.press('go garden'); });
  await page.waitForFunction(() => !arcadeTown.vr.isSeated() && arcadeTown.spot.z < -20, { timeout: 5000 });
  // And into the Wardrobe and out again.
  await page.evaluate(() => { arcadeTown.vr.menu.open(); arcadeTown.vr.menu.press('go wardrobe'); });
  await page.waitForFunction(() => arcadeTown.spot.x > 290, { timeout: 5000 });
  await page.evaluate(() => { arcadeTown.vr.menu.open(); arcadeTown.vr.menu.press('go square'); });
  await page.waitForFunction(() => Math.abs(arcadeTown.spot.z - 6) < 0.1 && Math.abs(arcadeTown.spot.x) < 0.1, { timeout: 5000 });
});

await test('town: Durak’s own page offers VR in a headset only, and it leads straight to the table', async page => {
  await page.goto(base + '/games/durak/', { waitUntil: 'load' });
  await sleep(300);
  assert(await page.$eval('#btn-vr', b => b.hidden), 'Play in VR shows without a headset');
  await wearHeadset(page);
  await page.setViewport({ width: 1280, height: 670 });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#btn-vr', { visible: true });
  assert(await page.$eval('#btn-vr', b => b.getBoundingClientRect().bottom <= innerHeight), 'Play in VR is off the screen');
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#btn-vr')]);
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.vr.isSeated() && arcadeTown.table().game.inPlay(), { timeout: 8000 });
  await page.goto(base + '/games/river-run/', { waitUntil: 'load' });
  await page.waitForSelector('#start-vr-button', { visible: true });
});

await test('cards: the ones on the table are large in a headset’s browser window, in Durak and Tysiacha', async page => {
  await page.setViewport({ width: 1280, height: 626 });     // the Quest's default window, under the town's bar
  await page.goto(base + '/games/durak/', { waitUntil: 'load' });
  await page.click('#btn-play');
  await sleep(300);
  const durak = await page.evaluate(async () => {
    const { state } = await import('/games/durak/state.js');
    const { renderAll } = await import('/games/durak/ui.js');
    const cards = state.deck.splice(0, 5);
    state.field = { attacks: cards.slice(0, 3), defenses: [cards[3], cards[4], null] };
    renderAll();
    const box = e => e.getBoundingClientRect();
    const felt = box(document.querySelector('#table-center'));
    return { width: box(document.querySelector('.field-card')).width,
      inside: [...document.querySelectorAll('.field-card')].every(c => box(c).top >= felt.top && box(c).bottom <= felt.bottom) };
  });
  assert(durak.width >= 110 && durak.inside, 'Durak: ' + JSON.stringify(durak));
  await page.goto(base + '/games/tysiacha/', { waitUntil: 'load' });
  await page.click('#setup-play');
  await page.waitForSelector('#trick-area .card');
  const width = await page.$eval('#trick-area .card', c => c.getBoundingClientRect().width);
  assert(width >= 110, 'Tysiacha: ' + width);
});

await test('town: in VR you sit down at the Durak table, put a card down, and stand up again', async page => {
  await wearHeadset(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(async () => {
    window.THREE = await import('/shared/vendor/three-r185/three.module.min.js');
    window.durak = await import('/shared/3d/durak-game.js');
    quest.position.set(0, 1.25, 0);
    // The right controller, 15 cm in front of you, points at a place in the world.
    window.aimAt = target => {
      const from = new THREE.Vector3(0.15, 1.1, -0.1);
      const to = arcadeTown.rig.worldToLocal(new THREE.Vector3().copy(target));
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, to, new THREE.Vector3(0, 1, 0)));
      quest.controllers.right.position.set(from.x, from.y, from.z);
      quest.controllers.right.quaternion.set(q.x, q.y, q.z, q.w);
    };
    window.cardAt = id => arcadeTown.table().cards.get(id).mesh.getWorldPosition(new THREE.Vector3());
    window.trigger = value => quest.controllers.right.updateButtonValue('trigger', value);
  });
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await sleep(500);
  await page.evaluate(async () => {
    const { nearestOpen } = await import('/shared/3d/town.js');
    arcadeTown.vr.hopTo(nearestOpen(arcadeTown.doors.find(d => d.game.slug === 'durak')));
  });
  await page.waitForFunction(() => arcadeTown.state().door === 'durak', { timeout: 5000 });
  await page.evaluate(() => arcadeTown.vr.panel.press('play'));
  await page.waitForFunction(() => arcadeTown.vr.isSeated() && arcadeTown.table().game.inPlay(), { timeout: 5000 });

  // Pinned: it is your attack, with these cards.
  await page.evaluate(() => {
    const { state, ME } = durak;
    Object.assign(state, { attackerSeat: ME, defenderSeat: 1, prioritySeat: ME });
  });
  await sleep(1800);
  const id = await page.evaluate(() => durak.state.players[0].hand[2].id);
  const holds = () => page.evaluate(id => durak.state.players[0].hand.some(c => c.id === id), id);

  // Picked up and let go beside the table, the card comes back.
  await page.evaluate(id => aimAt(cardAt(id)), id);
  await sleep(250);
  await page.evaluate(() => trigger(1));
  await sleep(700);
  await page.evaluate(() => aimAt(arcadeTown.table().group.localToWorld(new THREE.Vector3(2, 1.2, 0))));
  await sleep(300);
  await page.evaluate(() => trigger(0));
  await sleep(900);
  assert(await holds(), 'a card let go away from the table was played');

  // Put down on the table, it is played, and the computer answers.
  await page.evaluate(id => aimAt(cardAt(id)), id);
  await sleep(250);
  await page.evaluate(() => trigger(1));
  await sleep(200);
  await page.evaluate(() => aimAt(arcadeTown.table().group.localToWorld(new THREE.Vector3(0, 0.8, -0.05))));
  await sleep(400);
  await page.evaluate(() => trigger(0));
  await sleep(200);
  assert(!await holds(), 'the card put on the table was not played');
  await page.waitForFunction(() => durak.state.prioritySeat === 0 && durak.state.phase !== 'start', { timeout: 8000 });

  // The table fits your height by itself, also on a lower chair, and its buttons move it.
  const eyes = () => page.evaluate(() => arcadeTown.vr.head.position.y);
  const fitted = await eyes();
  await page.evaluate(() => quest.position.set(0, 0.95, 0));
  await page.waitForFunction(y => Math.abs(arcadeTown.vr.head.position.y - y) < 0.02, { timeout: 8000 }, fitted);
  await page.evaluate(() => quest.position.set(0, 1.25, 0));
  await page.waitForFunction(y => Math.abs(arcadeTown.vr.head.position.y - y) < 0.02, { timeout: 8000 }, fitted);
  await page.evaluate(() => aimAt(arcadeTown.table().buttons.lower.getWorldPosition(new THREE.Vector3())));
  await sleep(250);
  await page.evaluate(() => trigger(1));
  await sleep(200);
  await page.evaluate(() => trigger(0));
  await sleep(300);
  assert(await eyes() > fitted + 0.03 && Number(await page.evaluate(() => localStorage.getItem('arcadeTown_tableHeight'))) < 0, 'Table down did not lower the table');

  await page.evaluate(() => aimAt(arcadeTown.table().buttons.stand.getWorldPosition(new THREE.Vector3())));
  await sleep(250);
  await page.evaluate(() => trigger(1));
  await sleep(200);
  await page.evaluate(() => trigger(0));
  await page.waitForFunction(() => !arcadeTown.vr.isSeated() && arcadeTown.state().door === 'durak', { timeout: 5000 });
});

await test('town: in VR the menu puts the game first: Durak starts over after a second press, and a page has its own settings', async page => {
  await playInVR(page, 'keypad-quest');
  const pick = id => page.evaluate(id => arcadeTown.vr.menu.press(id), id);
  await page.evaluate(() => arcadeTown.vr.toggleMenu());
  assert(await page.evaluate(() => arcadeTown.vr.menu.showing()) === 'game', 'the menu does not open on the game');
  assert(!await pick('do restart'), 'Restart is offered before a run');
  await pick('close');
  await page.evaluate(() => gamePage().document.getElementById('btn-play').click());
  await page.evaluate(() => arcadeTown.vr.toggleMenu());
  assert(await pick('do restart'), 'no Restart during a run');
  assert(await page.evaluate(() => arcadeTown.vr.menu.isOpen()), 'Restart did not ask first');
  await pick('do restart');
  assert(!await page.evaluate(() => arcadeTown.vr.menu.isOpen()), 'the menu stayed after the second press');
  await page.evaluate(() => arcadeTown.vr.toggleMenu());
  await pick('tab options');
  assert(await pick('set0 keyboard'), 'no choice of how to type');
  assert(await page.evaluate(() => gamePage().localStorage.getItem('keypadQuest_inputMode')) === 'keyboard', 'the choice did not reach the game');
  await pick('standUp');
  await page.waitForFunction(() => !arcadeTown.vr.isSeated(), { timeout: 5000 });

  await page.evaluate(() => { arcadeTown.vr.menu.open(); arcadeTown.vr.menu.press('go durak'); });
  await page.waitForFunction(() => arcadeTown.state().door === 'durak', { timeout: 5000 });
  await page.evaluate(() => arcadeTown.vr.panel.press('play'));
  await page.waitForFunction(() => arcadeTown.vr.isSeated(), { timeout: 5000 });
  const deck = () => page.evaluate(async () => (await import('/games/durak/state.js')).state.deck.map(c => c.id).join());
  const first = await deck();
  await page.evaluate(() => arcadeTown.vr.toggleMenu());
  await pick('do restart');
  assert(await deck() === first && await page.evaluate(() => arcadeTown.vr.menu.isOpen()), 'one press already dealt again');
  await pick('do restart');
  assert(await deck() !== first && !await page.evaluate(() => arcadeTown.vr.menu.isOpen()), 'the second press did not deal again');
  await page.evaluate(() => arcadeTown.vr.toggleMenu());
  await pick('tab options');
  await pick('set0 hard');
  assert(await page.evaluate(() => localStorage.getItem('durak_difficulty')) === 'hard', 'the opponent did not change');
});

// The calm puzzles have a board of their own in VR (shared/3d/puzzle-room.js). Each is played
// by its own page's "Play in VR", with a controller that points, and with a hand at the board.
const ROOMS = {
  'line-up': async page => {
    const [a, b] = await page.evaluate(async () => {
      const { findMove, COLS } = await import('/games/line-up/rules.js');
      const { a, b } = findMove(room().game.board);
      return [a, b].map(i => [i % COLS + 0.5, Math.floor(i / COLS) + 0.5]);
    });
    return [a, b, () => room().game.moves === 1];
  },
  'drop-merge': async () => [[100, -40], [250, 100], () => room().game.jar.drops === 1 && Math.abs(room().game.jar.pieces[0].x - 250) < 25],
  'block-fall': async page => {
    const [from, to] = await page.evaluate(async () => {
      const { spots, widthOf, heightOf } = await import('/games/block-fall/rules.js');
      const { game } = room(), { shape, turns } = game.tray[0], { x, y } = game.slot(0);
      const s = [...spots(game.board, shape)].find(s => s.turns === turns);
      return [[x, y], [s.col + widthOf(s.cells) / 2, s.row + heightOf(s.cells) / 2]];
    });
    return [from, to, () => room().game.drops === 1];
  }
};
for (const [slug, plan] of Object.entries(ROOMS)) {
  for (const hand of [false, true]) {
    await test(`town: in VR ${slug} is a board in front of you, played ${hand ? 'by hand' : 'by pointing'}`, async page => {
      await wearHeadset(page);
      await page.goto(`${base}/games/${slug}/`, { waitUntil: 'load' });
      await page.waitForSelector('#vr', { visible: true });
      await page.evaluate(() => localStorage.clear());       // the last test's board
      await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#vr')]);
      await page.waitForSelector('#start .vr-button', { visible: true });
      await page.evaluate(async () => {
        window.THREE = await import('/shared/vendor/three-r185/three.module.min.js');
        arcadeTown.renderer.render = () => {};     // drawing without a graphics card is slow
        quest.position.set(0, 1.4, 0);
        window.room = () => arcadeTown.screen();
        // Puts the hand right at a place on the board, or points at it from the lap.
        window.reach = (hand, [x, y]) => {
          const { field } = room(), { rig } = arcadeTown;
          rig.updateMatrixWorld(true);
          const spot = rig.worldToLocal(field.localToWorld(new THREE.Vector3(x, -y, 0)));
          const out = new THREE.Vector3(0, 0, 1).transformDirection(field.matrixWorld);
          const from = hand ? spot.clone().addScaledVector(out, 0.09) : new THREE.Vector3(0.15, 1.05, -0.1);
          const input = hand ? quest.hands.right : quest.controllers.right;
          const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, spot, new THREE.Vector3(0, 1, 0)));
          // While it holds something the whole hand moves, as far as the thing should.
          if (hand && input.pinched) {
            input.position.set(input.position.x + spot.x - input.pinched.x, input.position.y + spot.y - input.pinched.y, input.position.z + spot.z - input.pinched.z);
            input.pinched = spot;
            return frames(4);
          }
          input.position.set(from.x, from.y, from.z);
          input.quaternion.set(q.x, q.y, q.z, q.w);
          if (!hand) return frames(4);
          // It is the fingertip that touches, and it isn't where the hand is.
          const tip = () => rig.worldToLocal(arcadeTown.vr.tip('right').clone());
          return (async () => {
            await frames(4);
            for (let i = 0; i < 6 && tip().distanceTo(spot) > 0.004; i++) {
              const was = tip();
              input.position.set(input.position.x + spot.x - was.x, input.position.y + spot.y - was.y, input.position.z + spot.z - was.z);
              await frames(3);
            }
            input.pinched = spot;
          })();
        };
        // On a busy machine frames are slow, so everything waits for them and not for the clock.
        window.frames = async n => {
          const r = room();
          if (r.count === undefined) {
            r.count = 0;
            const { update } = r;
            r.update = (...args) => { update(...args); r.count++; };
          }
          for (const until = r.count + n; r.count < until;) await new Promise(done => setTimeout(done, 10));
        };
        window.grab = (hand, on) => hand ? quest.hands.right.updatePinchValue(on) : quest.controllers.right.updateButtonValue('trigger', on);
      });
      if (hand) await page.evaluate(() => { quest.primaryInputMode = 'hand'; });
      await page.click('#start .vr-button');
      await page.waitForFunction(() => arcadeTown.vr.isSeated() && room()?.group.visible, { timeout: 8000 });
      await page.waitForFunction(() => room().game.phase === undefined || room().game.phase === 'idle', { timeout: 8000 });
      const [from, to, done] = await plan(page);
      await page.evaluate((h, p) => reach(h, p), hand, from);
      await page.evaluate(h => grab(h, 1), hand);
      await page.waitForFunction(() => room().holding(), { timeout: 5000 });
      await page.evaluate(() => frames(12));
      for (const k of [0.34, 0.67, 1]) {
        await page.evaluate((h, p) => reach(h, p), hand, from.map((v, i) => v + (to[i] - v) * k));
      }
      await page.evaluate(() => frames(25));
      await page.evaluate(h => grab(h, 0), hand);
      await page.waitForFunction(done, { timeout: 4000 });

      // The board is saved, and the way out leads back to the town.
      const saved = await page.evaluate(() => Object.keys(localStorage).filter(k => /_save$|^lastPlayed_/.test(k)));
      assert(saved.some(k => k.startsWith('lastPlayed_')) && saved.some(k => /(lineUp|dropMerge|blockFall)_save/.test(k)), 'not saved: ' + saved);
      await page.evaluate(() => room().buttons.out.visible && arcadeTown.closeGame());
      await page.waitForFunction(() => !arcadeTown.vr.isSeated() && !arcadeTown.screen(), { timeout: 5000 });
    });
  }
}

// ── The puzzles' weekly levels (shared/puzzle/weeks.js) ─────────────────────

for (const [slug, id] of [['line-up', 'lineUp'], ['drop-merge', 'dropMerge'], ['block-fall', 'blockFall']]) {
  await test(`${slug}: a finished weekly level shows under Your stars, and is still there after a reload`, async page => {
    await page.setViewport({ width: 320, height: 568, hasTouch: true });
    await page.goto(`${base}/games/${slug}/`, { waitUntil: 'load' });
    await page.waitForSelector('#week canvas');
    const clear = await page.evaluate(() => document.querySelector('#week').getBoundingClientRect().left - document.querySelector('#settings-hamburger-btn').getBoundingClientRect().right);
    assert(clear >= 0, 'the levels lie under the ☰ button by ' + -clear);
    await page.evaluate(async () => {
      const { game } = await import(location.pathname + 'main.js');
      if (game.goal) game.count(game.goal.kind, game.goal.need);
      else game.finishLevel();
      game.onChange();
    });
    for (const again of [false, true]) {
      if (again) await page.reload({ waitUntil: 'load' });
      await page.tap('#week');
      const words = await page.$eval('.over', e => e.textContent);
      assert(/1 star, one for every level you finished/.test(words) && await page.$$eval('.over canvas', all => all.length) === 1, words);
      await page.tap('.over .main');
      assert(!await page.$('.over'), 'Play should close it');
    }
    await page.goto(`${base}/season.html`, { waitUntil: 'load' });
    assert((await page.$eval(`#levels a[href="games/${slug}/"]`, e => e.textContent)).includes('This week: 1 of 7'), 'the season page should know');
  });
}

// ── Lamplighter ─────────────────────────────────────────────────────────────

await test('lamplighter: sound is off at first and stays as you set it; two thumbs, one thumb and keys move the flippers', async page => {
  await page.setViewport({ width: 390, height: 760, isMobile: true, hasTouch: true });
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.goto(base + '/games/lamplighter/', { waitUntil: 'load' });
  const held = () => page.evaluate(async () => (await import('/games/lamplighter/main.js')).now().flippers.map(f => f.held));
  const label = () => page.$eval('#sound', b => b.getAttribute('aria-label'));
  assert(await label() === 'Turn sound on', 'sound was on');
  await page.tap('#sound');
  await page.reload({ waitUntil: 'load' });
  assert(await label() === 'Turn sound off', 'the sound was not kept');

  await page.tap('#play');
  await page.waitForSelector('#how:not([hidden])');      // the first game shows how to play
  await page.tap('#close-how');
  const left = await page.touchscreen.touchStart(80, 600), right = await page.touchscreen.touchStart(300, 600);
  assert((await held()).join() === 'true,true', 'two thumbs: ' + await held());
  await left.end();
  assert((await held()).join() === 'false,true', 'one let go: ' + await held());
  await right.end();
  await page.keyboard.down('ArrowLeft');
  assert((await held()).join() === 'true,false', 'the left key: ' + await held());
  await page.keyboard.up('ArrowLeft');

  await page.evaluate(() => KamekoSettings.openDrawer('settings'));
  await sleep(350);
  await page.evaluate(() => [...document.querySelectorAll('#settings-panel button')].find(b => b.textContent === 'One thumb').click());
  await page.evaluate(() => KamekoSettings.closeDrawer());
  await sleep(350);
  await page.tap('#resume');
  await page.evaluate(async () => {
    const t = (await import('/games/lamplighter/main.js')).now();
    t.drop();
    Object.assign(t.balls[0], { x: -1.5, y: 12, vx: 0, vy: 0 });
  });
  const thumb = await page.touchscreen.touchStart(330, 600);
  assert((await held()).join() === 'true,false', 'one thumb on the right, lantern on the left: ' + await held());
  await thumb.end();
});

await test('lamplighter: a place lit is kept, shown on Home and counted for the season', async page => {
  await page.setViewport({ width: 390, height: 760 });
  await page.evaluateOnNewDocument(() => localStorage.setItem('lastPlayed_lamplighter', '1'));
  await page.goto(base + '/games/lamplighter/', { waitUntil: 'load' });
  await page.click('#play');
  await page.evaluate(async () => {
    const t = (await import('/games/lamplighter/main.js')).now(), last = t.things.at(-1);
    t.drop();
    for (const x of t.things) x.lit = x !== last;
    Object.assign(t.balls[0], { x: last.x, y: last.y, vx: 0, vy: 0, flame: 2 });
  });
  await page.waitForSelector('#end:not([hidden])', { timeout: 20000 });
  assert(/Good morning/.test(await page.$eval('#end', e => e.textContent)), 'no morning');
  await page.keyboard.press('Escape');
  assert(await page.$eval('#play', b => b.textContent) === 'Play The Bell', 'it should offer the next place');
  const counts = await page.evaluate(() => JSON.parse(localStorage.getItem('medal_saves')).totals.lamplighter);
  assert(counts.place[0] === 1 && counts.allLeft[0] === 1, JSON.stringify(counts));
  await page.goto(base + '/', { waitUntil: 'load' });
  assert(/Places lit 1 of 6/.test(await page.$eval('#meta-lamplighter', e => e.textContent)), 'Home does not know');
});

// The live parts of a game in VR, for a page or for the frame in the town that has it.
const lampVR = (where, test, arg) => where.evaluate(`(async () => (${test})((await import('/games/lamplighter/main.js')).vr(), ${JSON.stringify(arg ?? null)}))()`);
const trigger = (page, side, value) => page.evaluate((side, value) => quest.controllers[side].updateButtonValue('trigger', value), side, value).then(() => sleep(250));

await test('lamplighter: in VR two triggers are the two flippers, one controller plays both, and a win brings the menu', async page => {
  await wearHeadset(page);
  await page.goto(base + '/games/lamplighter/', { waitUntil: 'load' });
  await page.evaluate(() => { localStorage.removeItem('lamplighter_best'); localStorage.removeItem('lamplighter_hands'); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#vr:not([hidden])');
  await page.evaluate(() => {
    quest.position.set(0, 1.6, 0);
    quest.controllers.left.position.set(-0.25, 1.2, -0.25);
    quest.controllers.right.position.set(0.25, 1.2, -0.25);
  });
  await page.click('#vr');
  await page.waitForFunction(async () => (await import('/games/lamplighter/main.js')).vr(), { timeout: 10000 });
  await sleep(500);
  // Point at Play on the menu, and pull.
  await page.evaluate(async () => {
    const T = await import('/shared/vendor/three-r185/three.module.min.js'), { menu, hands } = (await import('/games/lamplighter/main.js')).vr();
    const at = menu.center('go'), from = new T.Vector3(0.25, -0.4, -0.25);
    const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(from, at, new T.Vector3(0, 1, 0)));
    quest.controllers.right.quaternion.set(q.x, q.y, q.z, q.w);
  });
  await sleep(300);
  await trigger(page, 'right', 1);
  assert(!await lampVR(page, 'v => v.menu.isOpen()'), 'the trigger on Play does not start it');
  assert(await lampVR(page, 'v => v.now().state') === 'hang', 'the press on Play also drops the lantern');
  await trigger(page, 'right', 0);
  const held = () => lampVR(page, 'v => v.now().flippers.map(f => f.held).join()');
  await trigger(page, 'left', 1);
  assert(await held() === 'true,false' && await lampVR(page, 'v => v.now().state') === 'play', 'the left trigger: ' + await held());
  await trigger(page, 'right', 1);
  assert(await held() === 'true,true', 'both triggers: ' + await held());
  await trigger(page, 'left', 0);
  await trigger(page, 'right', 0);
  // The left one alone, with the lantern on the right.
  await page.evaluate(() => { quest.controllers.right.connected = false; });
  await sleep(300);
  await lampVR(page, 'v => { const t = v.now(); t.balls = [{ x: 2, y: 9, vx: 0, vy: 0, age: 0, slow: 0, away: 0, flown: 0, flame: 0 }]; }');
  await trigger(page, 'left', 1);
  assert(await held() === 'false,true', 'one controller does not reach the right flipper: ' + await held());
  await trigger(page, 'left', 0);
  await lampVR(page, `v => { const t = v.now(), last = t.things.at(-1);
    for (const x of t.things) x.lit = x !== last;
    t.balls = [{ x: last.x, y: last.y, vx: 0, vy: 0, age: 0, slow: 0, away: 0, flown: 0, flame: 2 }]; }`);
  await page.waitForFunction(async () => (await import('/games/lamplighter/main.js')).vr().mode() === 'end', { timeout: 20000 });
  assert(await page.evaluate(() => JSON.parse(localStorage.getItem('lamplighter_best')).lane) === 3, 'the win is not kept');
  await lampVR(page, 'v => v.menu.press("go")');
  await sleep(300);
  assert(await lampVR(page, 'v => v.now().place.id') === 'bell', 'the next place does not follow');
  await lampVR(page, 'v => { v.menu.open(null, "game"); v.menu.press("leave"); }');
  await page.waitForSelector('#start:not([hidden])');
  assert(/The Bell/.test(await page.$eval('#play', b => b.textContent)), 'the page does not know what was lit in VR');
});

await test('lamplighter: the town lends it the headset, and gets it back', async page => {
  await wearHeadset(page);
  await page.goto(TOWN, { waitUntil: 'load' });
  await page.waitForSelector('#start .vr-button', { visible: true });
  await page.evaluate(() => quest.position.set(0, 1.6, 0));
  await page.click('#start .vr-button');
  await page.waitForFunction(() => arcadeTown.state().inVR, { timeout: 5000 });
  await sleep(500);
  await page.evaluate(() => { arcadeTown.vr.menu.press('close'); arcadeTown.openGame(arcadeTown.doors.find(d => d.game.slug === 'lamplighter').game); });
  await page.waitForFunction(() => arcadeTown.screen()?.frame.contentWindow?.kamekoVR, { timeout: 15000 });
  const frame = page.frames().find(f => f.url().includes('/games/lamplighter/'));
  for (let i = 0; i < 50 && !await lampVR(frame, 'v => Boolean(v)'); i++) await sleep(200);
  await lampVR(frame, 'v => v.menu.press("go")');
  await sleep(500);
  const time = await lampVR(frame, 'v => v.now().time');
  await sleep(500);
  assert(await lampVR(frame, 'v => v.now().time') > time, 'the table stands still');
  await lampVR(frame, 'v => { v.menu.open(null, "game"); v.menu.press("leave"); }');
  await page.waitForFunction(() => !arcadeTown.screen() && arcadeTown.state().inVR, { timeout: 8000 });
});

// ── The ☰ menu (shared/settings.js) ─────────────────────────────────────────

const GAME_SLUGS = ['durak', 'tysiacha', 'keypad-quest', 'materials-run', 'hidden-object', 'river-run', 'astro-salon', 'pachinko-bazaar',
  'black-hole-in-one', 'maze-warden', 'line-up', 'drop-merge', 'block-fall', 'lamplighter', 'blob-zapper'];
await test('menu: every game opens on its own actions, with three tabs that fit a phone, and only River Run plays itself', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  for (const slug of GAME_SLUGS) {
    await page.goto(base + '/games/' + slug + '/', { waitUntil: 'load' });
    await page.waitForFunction(() => window.KamekoSettings);
    await page.evaluate(() => KamekoSettings.openDrawer());
    await sleep(350);
    const tabs = [];
    for (const id of ['game', 'settings', 'music']) {
      await page.tap('#settings-tab-' + id);
      tabs.push(await page.evaluate(id => {
        const panel = document.getElementById('settings-panel');
        const pages = [...panel.querySelectorAll('.ks-page')].filter(p => p.offsetHeight);
        const small = [...panel.querySelectorAll('button, a, label')].filter(b => b.offsetHeight && b.offsetHeight < 44).map(b => b.textContent.trim());
        const body = document.getElementById('settings-drawer-body');
        return { id, up: pages.map(p => p.id).join(), text: pages[0].textContent, small, wide: body.scrollWidth > body.clientWidth };
      }, id));
    }
    for (const tab of tabs) {
      assert(tab.up === 'settings-page-' + tab.id, `${slug}: ${tab.id} shows ${tab.up}`);
      assert(!tab.wide, `${slug}: ${tab.id} is too wide`);
      assert(!tab.small.length, `${slug}: hard to tap: ${tab.small}`);
      assert(/Watch/.test(tab.text) === (slug === 'river-run' && tab.id === 'music'), `${slug}: Watch on ${tab.id}`);
    }
    assert(tabs[0].text.includes('Other games'), slug + ': no way to the other games');
  }
});

await test('menu: settings are in view when it opens before a game or outside one, and the games never scroll sideways', async page => {
  await page.setViewport({ width: 390, height: 664, hasTouch: true, isMobile: true });
  const open = async url => {
    await page.goto(base + url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.KamekoSettings && window.KamekoMusic);
    await page.evaluate(() => KamekoSettings.openDrawer());
    await sleep(350);
    return page.evaluate(() => {
      const seen = s => { const n = document.querySelector(s), r = n && n.getBoundingClientRect(); return !!r && r.height > 0 && r.bottom <= innerHeight; };
      const games = document.getElementById('settings-game-switcher');
      return { look: seen('#settings-look-row'), music: seen('.ks-song'), restart: seen('#settings-do-restart'),
        settings: seen('#settings-settings-sections .ks-row'), games: !!games, sideways: !!games && games.scrollWidth > games.clientWidth };
    });
  };
  for (const url of ['/', '/season.html', '/medals.html', '/3d.html']) {
    const s = await open(url);
    assert(s.look && s.music && !s.sideways, url + ' opens on ' + JSON.stringify(s));
    assert(s.games === (url !== '/'), url + ' games: ' + s.games);
  }
  for (const slug of ['durak', 'river-run', 'maze-warden']) {
    const s = await open('/games/' + slug + '/');
    assert(s.settings && !s.sideways, slug + ' opens on ' + JSON.stringify(s));
  }
  await page.goto(base + '/games/durak/', { waitUntil: 'load' });
  await page.click('#btn-play');
  await page.evaluate(() => KamekoSettings.openDrawer());
  await sleep(350);
  assert(await page.$eval('#settings-do-restart', b => b.offsetHeight > 0), 'during a game it should open on Restart');
});

await test('menu: Durak starts over from it, asks before it throws a game away, and keeps the players and rules', async page => {
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await page.goto(base + '/games/durak/', { waitUntil: 'load' });
  await page.click('#mode-toggle [data-mode="ai"]');
  await page.click('#count-toggle [data-count="4"]');
  await page.click('#btn-play');
  const look = () => page.evaluate(async () => {
    const { state } = await import('/games/durak/state.js');
    return { trump: state.trumpCard.id + state.deck.map(c => c.id), phase: state.phase, players: state.players.length, cards: document.querySelectorAll('#human-hand .card-btn').length };
  });
  const first = await look();
  await page.tap('#settings-hamburger-btn');
  await sleep(350);
  await page.tap('#settings-do-restart');
  assert(/Sure/.test(await page.$eval('#settings-do-restart', b => b.textContent)), 'Restart did not ask');
  await page.tap('#settings-keep-btn');
  await sleep(350);
  assert((await look()).trump === first.trump, 'Keep playing dealt again');
  await page.tap('#settings-hamburger-btn');
  await sleep(350);
  assert(/^Restart/.test(await page.$eval('#settings-do-restart', b => b.textContent.trim())), 'the question was still there');
  await page.tap('#settings-do-restart');
  await page.tap('#settings-do-restart');
  await sleep(350);
  const next = await look();
  assert(next.trump !== first.trump && next.players === 4 && next.phase === 'playing' && next.cards === 6, 'a new game: ' + JSON.stringify(next));
  await page.tap('#settings-hamburger-btn');
  await sleep(350);
  await page.tap('#settings-do-setup');
  await page.tap('#settings-do-setup');
  await page.waitForSelector('#btn-play', { visible: true, timeout: 3000 });
});

// ── Shared drawer: Clear All Game Data must not crash (post-token removal) ──

await test('gallery: Clear All Game Data completes without throwing', async page => {
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.setItem('devMode', 'true'));
  await page.reload({ waitUntil: 'load' });
  page.on('dialog', d => d.accept());
  await page.click('#settings-hamburger-btn');
  await sleep(400);
  await menuTab(page, 'settings');
  await page.click('#settings-about-btn');
  await sleep(400);
  await page.click('#clear-data-btn');
  await sleep(700); // toast shows before the reload timer fires
  const toastShown = await page.evaluate(() =>
    [...document.querySelectorAll('div')].some(d => /Cleared \d+ item/.test(d.textContent)));
  assert(toastShown, 'clear-data toast never appeared (KamekoTokens.toast regression?)');
});

// ── Export and import (shared/saves-panel.js) ──────────────────────────────

await test('saves: a link from another device is combined here, can be undone, and the panel fits a phone', async page => {
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await page.goto(base + '/games/durak/', { waitUntil: 'load' });
  const link = await page.evaluate(async () => {
    const { pack } = await import('/shared/saves.js');
    const saves = { durak_wins: '9', hiddenObject_best: '4', lastPlayed_durak: '1798400000000', durak_name_ai_1: '<b>Боря</b>' };
    localStorage.setItem('durak_wins', '3');
    localStorage.setItem('riverRunHighScore', '50');
    localStorage.setItem('lastPlayed_riverRun', '1798300000000');
    return (await pack({ app: 'kameko-arcade', format: 2, savedAt: new Date().toISOString(), from: 'Quest', saves })).link;
  });
  const saved = () => page.evaluate(() => ['durak_wins', 'hiddenObject_best', 'riverRunHighScore'].map(k => localStorage.getItem(k)).join());

  // Opening the link asks first.
  await page.goto('about:blank');
  await page.goto(base + '/#saves=' + link, { waitUntil: 'load' });
  await page.waitForSelector('.ks-saves-review:not([hidden])');
  assert(/from Quest.*1 game played/.test(await page.$eval('.ks-saves-theirs', n => n.textContent)), 'the review should say what is coming');
  assert(await saved() === '3,,50', 'nothing should change before the press');
  await Promise.all([page.waitForNavigation(), page.tap('.ks-saves-combine')]);
  await page.waitForSelector('.ks-saves-undo:not([hidden])');
  assert(await saved() === '9,4,50', 'the best of both should be here, not ' + await saved());

  page.on('dialog', d => d.accept());
  await Promise.all([page.waitForNavigation(), page.tap('.ks-saves-undo button')]);
  await page.waitForSelector('#ks-saves[open]');
  assert(await saved() === '3,,50' && await page.$('.ks-saves-undo[hidden]'), 'undo should bring the old saves back');

  await page.tap('.ks-saves-qr');
  await page.waitForSelector('.ks-saves-square svg');
  assert(await page.$eval('#ks-saves', d => d.scrollWidth <= d.clientWidth && d.getBoundingClientRect().right <= innerWidth), 'the panel runs off the side');
  await page.tap('.ks-install-close');
  await page.waitForFunction(() => !document.querySelector('#ks-saves[open]') && !location.hash, { timeout: 3000 }); // the address is cleared

  // The way there from a game's menu, and a link that isn't one.
  await page.goto(base + '/games/durak/', { waitUntil: 'load' });
  await page.tap('#settings-hamburger-btn');
  await sleep(400);
  await menuTab(page, 'settings');
  await page.tap('#settings-saves-btn');
  await page.waitForSelector('#ks-saves[open]');
  await page.type('.ks-saves-paste', 'x');
  await page.waitForFunction(() => /isn’t complete/.test(document.querySelector('.ks-saves-result').textContent));
});

// ── Seasons (shared/season.js) ─────────────────────────────────────────────

await test('season: winning at Durak clears its level, the note takes no taps, and the season page shows it', async page => {
  await page.goto(base + '/games/durak/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.KamekoSeason);
  const win = () => page.evaluate(async () => {
    localStorage.setItem('season_saves', JSON.stringify({ [KamekoSeason.seasonAt()]: { counts: { durak: 99 }, cleared: {} } }));
    const { state } = await import('/games/durak/state.js');
    const { checkGameOver } = await import('/games/durak/gameplay.js');
    const seat = (n, isOut) => ({ seat: n, isHuman: n === 0, isOut, hand: [], name: 'CPU ' + n });
    Object.assign(state, { phase: 'playing', finishOrder: [], players: [seat(0, true), seat(1, false), seat(2, true), seat(3, true)] });
    checkGameOver();
    return KamekoSeason.levels().find(l => l.id === 'durak').cleared;
  });
  assert(await win(), 'the win did not clear the level');
  assert(await page.$eval('#season-note', n => getComputedStyle(n).pointerEvents) === 'none', 'the note is in the way of taps');

  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForSelector('#seasonTile .season-bar');
  assert(/1 of 13/.test(await page.$eval('#seasonTile', n => n.textContent)), 'the home tile does not count the level');
  await Promise.all([page.waitForNavigation(), page.click('#seasonTile')]);
  await page.waitForSelector('.level');
  assert(await page.$$eval('.level', l => l.length) === 13, 'the season page needs a level for every game');
  const last = await page.$eval('.level:last-child', n => n.textContent);
  assert(/Durak/.test(last) && /Cleared/.test(last), 'the cleared level is not marked');
});

// ── Music player in the ☰ drawer ────────────────────────────────────────────

const songState = page => page.evaluate(() => ({
  playing: window.KamekoMusic.isPlaying(),
  on: localStorage.getItem('music_on'),
  position: Number(localStorage.getItem('music_position')),
  hint: document.querySelector('.ks-song .ks-row-hint').textContent
}));

await test('music: a song plays from the drawer, carries into a game, and stays off once paused', async page => {
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.evaluate(() => Object.keys(localStorage)
    .filter(k => k.startsWith('music_')).forEach(k => localStorage.removeItem(k)));
  await page.reload({ waitUntil: 'load' });
  assert(!(await songState(page)).playing, 'music must not start by itself');

  await page.click('#settings-hamburger-btn');
  await sleep(400);
  await menuTab(page, 'music');
  await page.click('.ks-song-btn');
  await page.waitForFunction(() => window.KamekoMusic.isPlaying(), { timeout: 5000 });
  await page.evaluate(() => {
    const bar = document.querySelector('.ks-song .ks-range');
    bar.value = 100;
    bar.dispatchEvent(new Event('input'));
    bar.dispatchEvent(new Event('change'));
  });
  await sleep(500);

  await page.goto(base + '/games/durak/', { waitUntil: 'load' });
  await page.click('#btn-play'); // the first tap, where the browser wants one
  await page.waitForFunction(() => window.KamekoMusic.isPlaying(), { timeout: 5000 });
  await sleep(2500);
  const inGame = await songState(page);
  assert(inGame.position >= 100 && inGame.position < 110,
    'the song should carry on from 1:40, got ' + JSON.stringify(inGame));

  await page.click('#settings-hamburger-btn');
  await sleep(400);
  await menuTab(page, 'music');
  await page.click('.ks-song-btn');
  const paused = await songState(page);
  assert(!paused.playing && paused.on === 'false', 'tapping the playing song should pause it: ' + JSON.stringify(paused));

  await page.reload({ waitUntil: 'load' });
  await page.click('#btn-play');
  await sleep(300);
  assert(!(await songState(page)).playing, 'paused music must stay off on the next page');
});

await test('music: the volume slider works where the browser ignores audio.volume, as an iPhone does', async page => {
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(HTMLMediaElement.prototype, 'volume', { get: () => 1, set() {} });
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to instanceof AudioDestinationNode) {
        window.meter = this.context.createAnalyser();
        connect.call(this, window.meter);
      }
      return connect.call(this, to, ...rest);
    };
  });
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.click('#settings-hamburger-btn');
  await sleep(400);
  await menuTab(page, 'music');
  await page.click('.ks-song-btn');
  await page.waitForFunction(() => window.KamekoMusic.isPlaying(), { timeout: 5000 });
  const loudness = volume => page.evaluate(async v => {
    const slider = document.querySelector('.ks-volume .ks-range');
    slider.value = v;
    slider.dispatchEvent(new Event('input'));
    const samples = new Float32Array(window.meter.fftSize);
    let peak = 0;
    await new Promise(done => setTimeout(done, 300));
    for (let i = 0; i < 20; i++) {
      window.meter.getFloatTimeDomainData(samples);
      peak = Math.max(peak, ...samples.map(Math.abs));
      await new Promise(done => setTimeout(done, 40));
    }
    return peak;
  }, volume);
  const loud = await loudness(1);
  const quiet = await loudness(0.1);
  const silent = await loudness(0);
  assert(loud > 0.02 && quiet > 0 && quiet < loud / 3 && silent < 0.0001,
    'the slider should change what comes out: ' + JSON.stringify({ loud, quiet, silent }));
  await page.evaluate(() => localStorage.removeItem('music_volume'));
});

await test('music: a song that will not load says so and does not break the page', async page => {
  await page.setRequestInterception(true);
  page.on('request', r => r.url().endsWith('.mp3') ? r.abort() : r.continue());
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.click('#settings-hamburger-btn');
  await sleep(400);
  await menuTab(page, 'music');
  await page.click('.ks-song-btn');
  await sleep(500);
  const s = await songState(page);
  assert(!s.playing && /Couldn.t load/.test(s.hint), 'expected a load error, got ' + JSON.stringify(s));
});

// ── Black Hole in One ───────────────────────────────────────────────────────

const BH = base + '/games/black-hole-in-one/';

await test('hidden-object: clear the house, room by room, with a list, a bar and something to take along (p2-63)', async page => {
  await page.setViewport({ width: 402, height: 760, hasTouch: true, isMobile: true });
  await page.goto(base + '/games/hidden-object/', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  const game = () => page.evaluate(async () => {
    const { state } = await import('/games/hidden-object/state.js');
    const r = document.getElementById('gameCanvas').getBoundingClientRect(), { house } = state;
    // Everything stands still and apart, so a tap goes to one thing.
    state.rules = { speed: 0 };
    state.gameObjects.forEach((o, i) => { o.vx = o.vy = 0; o.x = 0.1 + (i % 5) * 0.2; o.y = 0.1 + Math.floor(i / 5) * 0.2; });
    const at = o => ({ x: r.left + o.x * state.width, y: r.top + o.y * state.height });
    return {
      phase: state.phase, room: house.at, left: house.msLeft, hints: house.hints, count: state.gameObjects.length, hinted: !!state.hinted,
      targets: state.gameObjects.filter(o => o.isTarget && !o.found).map(at), wrong: at(state.gameObjects.find(o => !o.isTarget)),
      list: document.querySelectorAll('#list li').length, ticked: document.querySelectorAll('#list .found').length,
      bar: [...document.querySelectorAll('#rooms i')].map(i => +i.style.getPropertyValue('--full')), name: document.getElementById('roomName').textContent
    };
  });
  const phase = want => page.waitForFunction(async want => (await import('/games/hidden-object/state.js')).state.phase === want, { timeout: 5000 }, want);
  await page.tap('#startGameButton');
  await phase('playing');
  let g = await game();
  assert(g.list === 2 && g.targets.length === 2 && g.hints === 2 && g.name === 'AtticRoom 1 of 6', 'the first room: ' + JSON.stringify(g));
  await page.touchscreen.tap(g.wrong.x, g.wrong.y);
  let after = await game();
  assert(g.left - after.left >= 2000 && g.left - after.left < 3500 && after.phase === 'playing', 'a wrong tap should cost 2 seconds: ' + [g.left, after.left]);
  await page.tap('#hintButton');
  after = await game();
  assert(after.hinted && after.hints === 1, 'the hint: ' + JSON.stringify(after));
  await page.touchscreen.tap(g.targets[0].x, g.targets[0].y);
  after = await game();
  assert(after.phase === 'playing' && after.ticked === 1 && after.bar.join() === '0.5,0,0,0,0,0', 'half of the first room: ' + JSON.stringify(after));
  await page.touchscreen.tap(after.targets[0].x, after.targets[0].y);
  await phase('card');
  const door = await page.$eval('#doorCard', el => ({ shown: el.classList.contains('show'), text: el.textContent, picks: el.querySelectorAll('#perks button').length }));
  assert(door.shown && door.picks === 2 && /Attic done/.test(door.text) && /room 2 of 6: the Bedroom/.test(door.text), 'the door: ' + JSON.stringify(door));
  await page.evaluate(async () => { (await import('/games/hidden-object/state.js')).state.house.msLeft = 60000; });
  // The rest of the house.
  for (let room = 1; room < 6; room++) {
    await page.tap('#perks button');
    await phase('playing');
    g = await game();
    assert(g.room === room && g.targets.length === g.list && g.left > 70000, 'room ' + (room + 1) + ': ' + JSON.stringify(g));
    for (const { x, y } of g.targets) await page.touchscreen.tap(x, y);
    await phase('card');
  }
  const end = await page.$eval('#houseCard', el => ({ shown: el.classList.contains('show'), text: el.textContent, things: el.querySelectorAll('.shelf img').length }));
  const kept = await page.evaluate(() => [localStorage.getItem('hiddenObject_house'), JSON.parse(localStorage.getItem('medal_saves')).totals.hiddenObject]);
  assert(end.shown && /house is clear/.test(end.text) && /Start House 2/.test(end.text) && end.things === 21, 'the end: ' + JSON.stringify(end));
  assert(kept[0] === '2' && kept[1].found[0] === 21 && kept[1].house[0] === 1 && kept[1].game[0] === 1, 'kept: ' + JSON.stringify(kept));
  // Out of time: what is left on the list is shown.
  await page.tap('#houseAgain');
  await phase('playing');
  await page.evaluate(async () => { (await import('/games/hidden-object/state.js')).state.house.msLeft = 50; });
  await phase('card');
  assert(await page.$eval('#houseCard', el => /Time’s up/.test(el.textContent) && /Attic, room 1 of 6/.test(el.textContent) && /Try House 2 again/.test(el.textContent) && el.querySelectorAll('.shelf img').length === 2), 'out of time: ' + await page.$eval('#houseCard', el => el.textContent));
  assert(await page.evaluate(() => localStorage.getItem('hiddenObject_house')) === '2', 'losing changed the house');
  await page.reload({ waitUntil: 'load' });
  assert(/House 2 is open/.test(await page.$eval('#bestLine', el => el.textContent)), 'the house was forgotten');
});

await test('hidden-object: a room fits phones and laptops, with nothing on top of anything else (p2-63)', async page => {
  for (const [width, height] of [[360, 640], [390, 664], [844, 390], [1280, 670]]) {
    await page.setViewport({ width, height });
    await page.goto(base + '/games/hidden-object/', { waitUntil: 'load' });
    await page.click('#startGameButton');
    await page.waitForFunction(async () => (await import('/games/hidden-object/state.js')).state.phase === 'playing');
    await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--back-space') === '0px');
    const wrong = await page.evaluate(async () => {
      // The longest list and name, the most hints and a long clock.
      document.querySelector('#roomName b').textContent = 'Greenhouse';
      while (document.querySelectorAll('#list li').length < 5) document.getElementById('list').append(document.querySelector('#list li').cloneNode(true));
      document.querySelector('#hintButton span').textContent = '12';
      document.getElementById('timeText').textContent = '148s';
      const names = ['#settings-hamburger-btn', '#roomName b', '#hintButton', '#soundButton', '#quitButton', '#list li:first-child', '#list li:last-child', '#rooms', '#timeText', '#gameCanvas'];
      const range = document.createRange();
      const at = names.map(q => { const el = document.querySelector(q); if (q !== '#roomName b') return el.getBoundingClientRect(); range.selectNodeContents(el); return range.getBoundingClientRect(); });
      const out = [];
      at.forEach((a, i) => {
        if (a.left < 0 || a.right > innerWidth + 0.5 || a.bottom > innerHeight + 0.5) out.push(names[i] + ' is cut off');
        at.slice(i + 1).forEach((b, j) => { if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) out.push(names[i] + ' and ' + names[i + 1 + j]); });
      });
      return out;
    });
    assert(!wrong.length, `at ${width}x${height}: ${wrong}`);
  }
});

await test('hidden-object: in Endless, tap the right one, miss, run out of time, and keep the best round (p1-76, p1-79)', async page => {
  await page.setViewport({ width: 402, height: 760, hasTouch: true, isMobile: true });
  await page.goto(base + '/games/hidden-object/', { waitUntil: 'load' });
  // Everything as the game knows it, with where the target and a clear wrong object are on the screen.
  const game = () => page.evaluate(async () => {
    const { state } = await import('/games/hidden-object/state.js');
    const r = document.getElementById('gameCanvas').getBoundingClientRect();
    const at = o => o && { x: r.left + o.x * state.width, y: r.top + o.y * state.height };
    const target = at(state.targetItem);
    const other = state.gameObjects.map(at).sort((a, b) => Math.hypot(b.x - target.x, b.y - target.y) - Math.hypot(a.x - target.x, a.y - target.y))[0];
    return { phase: state.phase, round: state.currentRoundNumber, left: state.timeLeft, best: localStorage.getItem('hiddenObject_best'), target, other, smallest: Math.min(...state.gameObjects.map(o => o.size)) * 390 };
  });
  const phase = want => page.waitForFunction(async want => (await import('/games/hidden-object/state.js')).state.phase === want, { timeout: 5000 }, want);
  await page.tap('#endlessButton');
  await phase('playing');
  let g = await game();
  assert(g.round === 1 && g.smallest >= 44, 'the first round: ' + JSON.stringify(g));
  await page.touchscreen.tap(g.other.x, g.other.y);
  assert((await game()).phase === 'playing', 'a wrong tap ended the round');
  g = await game();
  await page.touchscreen.tap(g.target.x, g.target.y);
  assert((await game()).phase === 'reveal', 'a tap on the object did not find it');
  await phase('card');
  await page.tap('#nextRoundButton');
  await phase('playing');
  // The clock stands still while the menu is open.
  await page.tap('#settings-hamburger-btn');
  await sleep(300);
  const before = (await game()).left;
  await sleep(400);
  assert((await game()).left === before, 'the clock ran behind the menu');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('settingsClosed')));
  await page.evaluate(async () => { (await import('/games/hidden-object/state.js')).state.timeLeft = 50; });
  await phase('card');
  assert(await page.$eval('#overCard', el => el.classList.contains('show') && /round 2/.test(el.textContent) && /New best/.test(el.textContent)), 'the last card: ' + await page.$eval('#overCard', el => el.textContent));
  await page.reload({ waitUntil: 'load' });
  assert(/round 2/.test(await page.$eval('#bestLine', el => el.textContent)), 'the best round was forgotten');
});

await test('astro-salon: a whole evening by tapping, leaving keeps the table, and the sound switch is saved (p1-79, p2-61)', async page => {
  await page.setViewport({ width: 402, height: 760, hasTouch: true, isMobile: true });
  await page.goto(base + '/games/astro-salon/', { waitUntil: 'load' });
  const game = () => page.evaluate(async () => {
    const { G } = await import('/games/astro-salon/state.js');
    return { idx: G.idx, phase: G.phase, answer: G.answer, chips: !!G.chipKeys, done: G.done, stars: G.stars, answered: G.answered };
  });
  const tapSign = async id => {
    const at = await page.evaluate(id => {
      const r = document.getElementById('wheel').getBoundingClientRect(), a = (id * 30 - 90) * Math.PI / 180, k = r.width / 400;
      return { x: r.left + k * (200 + 140 * Math.cos(a)), y: r.top + k * (200 + 140 * Math.sin(a)) };
    }, id);
    await page.touchscreen.tap(at.x, at.y);
  };
  await page.tap('#btn-start');
  // the first sign with a second tap on the wheel, the later ones with the button
  let g = await game();
  await tapSign(g.answer);
  assert(!(await game()).answered, 'one tap already chose the sign');
  await tapSign(g.answer);
  assert((await game()).stars === 2, 'the second tap did not choose the sign');
  await page.tap('#btn-leave');
  await page.tap('#btn-resume');
  assert((await game()).stars === 2, 'leaving lost the evening');
  await page.tap('#btn-continue');
  for (let i = 0; i < 12 && !(g = await game()).done; i++) {
    if (g.chips) await page.tap(`.chip[data-key="${g.answer}"]`);
    else { await tapSign(g.answer); await page.tap('#btn-continue'); }
    await page.tap('#btn-continue');
  }
  assert((g = await game()).done && g.stars === 23, 'a perfect evening gave ' + JSON.stringify(g));
  assert(await page.$eval('#ov-end', o => o.classList.contains('show')), 'no end card');
  assert(!(await page.evaluate(() => /[\u2648-\u2653\u2B50]/.test(document.body.innerText))), 'a symbol is left for the phone to draw as an emoji');
  await page.tap('#settings-hamburger-btn');
  await sleep(400);
  await page.$eval('#as-sound-toggle', t => t.click());
  assert(await page.evaluate(() => localStorage.getItem('astroSalon_muted')) === 'true', 'the switch was not saved');
});

await test('astro-salon: a lesson from start to finish, my chart, the horoscope that follows it, and two signs (p2-67)', async page => {
  await page.setViewport({ width: 402, height: 760, hasTouch: true, isMobile: true });
  await page.goto(base + '/games/astro-salon/', { waitUntil: 'load' });
  const text = id => page.$eval('#' + id, el => el.innerText);
  await page.tap('#btn-lessons');
  await page.tap('[data-lesson="year"]');
  for (let i = 0; i < 3; i++) await page.tap('#btn-lesson-next');
  // miss the first question once: it comes back, so the lesson takes six
  await page.tap('[data-pick="1"]');
  let asked = 1;
  await page.tap('#btn-lesson-next');
  for (; asked < 12 && await page.$('[data-pick="0"]'); asked++) { await page.tap('[data-pick="0"]'); await page.tap('#btn-lesson-next'); }
  assert(asked === 6 && /4 of 5/.test(await text('lesson-body')), `${asked} questions, ${await text('lesson-body')}`);
  await page.tap('#btn-lesson-close');
  await page.tap('#btn-lessons-close');
  assert(/Lesson 2 of 10/.test(await text('btn-lessons')), 'the start screen did not move on: ' + await text('btn-lessons'));

  await page.tap('#btn-chart');
  await page.select('#b-city', '');
  await page.tap('#btn-chart-main');
  assert(/Pick the day/.test(await text('birth-problem')), 'an empty form was accepted');
  for (const [id, value] of [['b-day', '31'], ['b-month', '2'], ['b-year', '1990'], ['b-city', 'Moscow'], ['b-hour', '14']]) await page.select('#' + id, value);
  await page.tap('#btn-chart-main');
  assert(/Check the date/.test(await text('birth-problem')), 'February 31 was accepted');
  await page.select('#b-day', '15');
  await page.select('#b-month', '7');
  await page.tap('#btn-chart-main');
  assert(/Sun in Cancer[^]*Moon in Aries[^]*Rising in Libra/.test(await text('chart-body')), await text('chart-body'));
  await page.$eval('#btn-chart-main', b => b.click());
  assert(/Cancer[^]*Skip:[^]*Mercury[^]*Jupiter/.test(await text('daily-body')), 'the horoscope: ' + await text('daily-body'));
  await page.$eval('#btn-daily-close', b => b.click());
  await page.tap('#btn-match');
  await page.tap('#match-body [data-sign="9"]');
  assert(/Opposition/.test(await text('match-body')), await text('match-body'));
  await page.tap('#btn-match-close');
  await page.tap('#btn-chart');
  for (let i = 0; i < 2; i++) await page.$eval('#btn-chart-edit', b => b.click());
  assert(await page.evaluate(() => localStorage.getItem('astroSalon_birth')) === null, 'the birthday was not forgotten');
});

await test('black-hole-in-one: ✕ on the first menu and a lost focus never leave a dead screen (p1-77)', async page => {
  await page.setViewport({ width: 402, height: 760, hasTouch: true, isMobile: true });
  await page.goto(BH, { waitUntil: 'load' });
  await page.tap('#howto-close');
  await sleep(200);
  const flicks = () => page.evaluate(async () => (await import('/games/black-hole-in-one/state.js')).S.strokes);
  const flick = async () => {
    await page.touchscreen.touchStart(200, 400);
    await page.touchscreen.touchMove(200, 440);
    await page.touchscreen.touchMove(200, 500);
    await page.touchscreen.touchEnd();
    await sleep(100);
  };
  await flick();
  assert(await flicks() === 1, 'after ✕ the comet cannot be flicked: ' + await flicks());
  const clock = () => page.evaluate(async () => (await import('/games/black-hole-in-one/state.js')).S.time);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const stopped = await clock();
  await sleep(200);
  assert(await clock() === stopped, 'the game ran on without focus');
  await page.touchscreen.tap(200, 300);
  await sleep(200);
  assert(await clock() > stopped, 'a touch did not wake the game');
});

await test('black-hole-in-one: ☰ menu fully hides an open Town Shop, both directions', async page => {
  await page.goto(BH, { waitUntil: 'load' });
  // Force "resting at Town" directly via the state modules (reaching the tee
  // rock legitimately needs live flight physics) — mirrors the state-import
  // pattern used for keypad-quest above.
  await page.evaluate(async () => {
    const { S, comet } = await import('/games/black-hole-in-one/state.js');
    const ui = await import('/games/black-hole-in-one/ui.js');
    ui.hideHowto(); // close the default start-screen menu so it doesn't intercept the #helpBtn click
    S.mode = 'explore';
    S.phase = 'rest';
    comet.rest = { b: { type: 'tee' } };
  });
  await sleep(200); // render loop's updateTownShop() picks up the forced state
  const shopVisibleBefore = await page.evaluate(() =>
    !document.getElementById('townShop').classList.contains('hidden'));
  assert(shopVisibleBefore, 'Town Shop never appeared after forcing atTown() state — test setup is broken');

  await page.click('#helpBtn');
  const shopHiddenWithMenuOpen = await page.evaluate(() =>
    document.getElementById('townShop').classList.contains('hidden'));
  assert(shopHiddenWithMenuOpen, 'Town Shop still visible behind the ☰ menu (Shop Options Bleed regression)');

  await page.click('#howto h1'); // pointerdown outside any button closes the menu (S.phase !== 'menu')
  await sleep(200);
  const shopVisibleAfter = await page.evaluate(() =>
    !document.getElementById('townShop').classList.contains('hidden'));
  assert(shopVisibleAfter, 'Town Shop did not reappear after closing the menu while still at Town');
});

await test('black-hole-in-one: Golf running out of fuel shows a non-blocking round-over summary, never a full-screen modal (FUEL-9/GOLF-7)', async page => {
  await page.goto(BH, { waitUntil: 'load' });
  await page.evaluate(async () => {
    const { S } = await import('/games/black-hole-in-one/state.js');
    const ui = await import('/games/black-hole-in-one/ui.js');
    ui.hideHowto();
    S.mode = 'endless';
    S.hole = 3;
    S.fuel = 0;
  });
  await sleep(200); // next frame's central stranded check (main.js) picks this up

  const stranded = await page.evaluate(() => ({
    glow: document.getElementById('restartBtn').classList.contains('stranded'),
    panelHidden: document.getElementById('roundOverPanel').classList.contains('hidden'),
    holeText: document.getElementById('ro-hole').textContent,
    canvasVisible: getComputedStyle(document.getElementById('game')).display !== 'none',
  }));
  assert(stranded.glow, 'restart button should pulse red once Golf is out of fuel (FUEL-1 contract extended to Golf)');
  assert(!stranded.panelHidden, 'Golf should show the non-blocking round-over summary on fuel-out');
  assert(stranded.holeText.includes('3'), 'round-over summary should show the hole reached, got "' + stranded.holeText + '"');
  assert(stranded.canvasVisible, 'the game canvas must stay visible — no mode may ever force-block the screen on fuel-out (FUEL-9/GOLF-7)');

  // ✕ Dismiss only hides the card — it's not a recovery action, so the player
  // stays stranded (glow persists) until Restart, New Map, or the item toggle.
  await page.click('#ro-dismiss');
  await sleep(100);
  const afterDismiss = await page.evaluate(() => ({
    panelHidden: document.getElementById('roundOverPanel').classList.contains('hidden'),
    glow: document.getElementById('restartBtn').classList.contains('stranded'),
  }));
  assert(afterDismiss.panelHidden, '✕ Dismiss did not hide the round-over summary');
  assert(afterDismiss.glow, 'dismissing the summary must not by itself un-strand the player — restart button should still pulse');
});

await test("black-hole-in-one: the round-over summary's own ↺ Restart button recovers exactly like the persistent button (FUEL-9/GOLF-7)", async page => {
  await page.goto(BH, { waitUntil: 'load' });
  await page.evaluate(async () => {
    const { S } = await import('/games/black-hole-in-one/state.js');
    const ui = await import('/games/black-hole-in-one/ui.js');
    ui.hideHowto();
    S.mode = 'endless';
    S.hole = 3;
    S.fuel = 0;
  });
  await sleep(200);
  await page.click('#ro-restart');
  await sleep(200);
  const after = await page.evaluate(async () => {
    const { S } = await import('/games/black-hole-in-one/state.js');
    return {
      fuel: S.fuel, hole: S.hole,
      glow: document.getElementById('restartBtn').classList.contains('stranded'),
      panelHidden: document.getElementById('roundOverPanel').classList.contains('hidden'),
    };
  });
  assert(after.fuel > 0, "the summary's ↺ Restart did not refuel the tank");
  assert(after.hole === 1, "the summary's ↺ Restart did not reset to hole 1");
  assert(!after.glow, "the summary's ↺ Restart did not clear the stranded glow");
  assert(after.panelHidden, "the summary's ↺ Restart did not hide itself");
});

await test("black-hole-in-one: the round-over summary's own 🔄 New Map button rerolls and hides the card (fuel is untouched, same reroll-not-restart contract as GEN-1) (FUEL-9/GOLF-7)", async page => {
  await page.goto(BH, { waitUntil: 'load' });
  await page.evaluate(async () => {
    const { S } = await import('/games/black-hole-in-one/state.js');
    const ui = await import('/games/black-hole-in-one/ui.js');
    ui.hideHowto();
    S.mode = 'endless';
    S.hole = 3;
    S.fuel = 0;
  });
  await sleep(200);
  await page.click('#ro-newmap');
  await sleep(150);
  const after = await page.evaluate(async () => {
    const { S } = await import('/games/black-hole-in-one/state.js');
    return { fuel: S.fuel, hole: S.hole, panelHidden: document.getElementById('roundOverPanel').classList.contains('hidden') };
  });
  assert(after.hole === 3, "the summary's 🔄 New Map should reroll the SAME hole number, not advance it (GEN-1 contract)");
  assert(after.fuel === 0, "the summary's 🔄 New Map leaves fuel untouched, same as GEN-1's existing reroll-not-restart contract");
  assert(after.panelHidden, "the summary's 🔄 New Map did not hide the card");
});

await test('black-hole-in-one: the ☰ Settings Inventory section is reachable in Golf (not just Explore), and toggling ♾️ Endless Flight on while stranded instantly clears the stranded state (FUEL-9/GOLF-7)', async page => {
  await page.goto(BH, { waitUntil: 'load' });
  await page.evaluate(async () => {
    const { S } = await import('/games/black-hole-in-one/state.js');
    const ui = await import('/games/black-hole-in-one/ui.js');
    ui.hideHowto();
    S.mode = 'endless';
    S.hole = 2;
    S.fuel = 0;
  });
  await sleep(200);
  const strandedBefore = await page.evaluate(() => ({
    glow: document.getElementById('restartBtn').classList.contains('stranded'),
    panelHidden: document.getElementById('roundOverPanel').classList.contains('hidden'),
  }));
  assert(strandedBefore.glow && !strandedBefore.panelHidden, 'test setup: Golf should be stranded before the rescue toggle');

  // Real click through the ☰ menu, same path a stranded player would use —
  // not a direct state poke — since FUEL-9/GOLF-7 specifically requires the
  // toggle be reachable "via the ☰ menu, reachable from any mode."
  await page.click('#helpBtn');
  await page.click('.howto-tab[data-tab="settings"]');
  await sleep(100);
  const checkboxVisible = await page.evaluate(() =>
    !!document.querySelector('input[data-item="endlessFlight"]'));
  assert(checkboxVisible, '♾️ Endless Flight checkbox is not reachable from Golf\'s ☰ Settings tab — the rescue toggle has nothing to click');
  await page.click('input[data-item="endlessFlight"]');
  await sleep(100);
  await page.click('#howto-close');
  await sleep(200);

  const rescued = await page.evaluate(async () => {
    const { S } = await import('/games/black-hole-in-one/state.js');
    return {
      fuel: S.fuel,
      enabled: S.inventory.endlessFlight.enabled,
      glow: document.getElementById('restartBtn').classList.contains('stranded'),
      panelHidden: document.getElementById('roundOverPanel').classList.contains('hidden'),
    };
  });
  assert(rescued.enabled, 'clicking the checkbox did not enable Endless Flight');
  assert(!rescued.glow, 'toggling Endless Flight on did not clear the stranded glow');
  assert(rescued.panelHidden, 'toggling Endless Flight on did not hide the round-over summary');
  assert(rescued.fuel > 0, 'toggling Endless Flight on should also top off the Golf tank (mirrors Explore\'s refuelFull() on the same toggle)');

  // The checkbox click persists blackHoleInOne_inventory to localStorage, which
  // survives a page.goto reload (same origin) — clear it so this doesn't leak
  // Endless Flight into every other black-hole-in-one test that runs after this
  // one in the same e2e pass.
  await page.evaluate(() => localStorage.clear());
});

await test('black-hole-in-one: Custom Map running out of fuel gets glow+toast but never the Golf round-over summary (no scorecard concept) (FUEL-9/GOLF-7)', async page => {
  await page.goto(BH, { waitUntil: 'load' });
  await page.evaluate(async () => {
    const { S, world } = await import('/games/black-hole-in-one/state.js');
    const game = await import('/games/black-hole-in-one/gameplay.js');
    const ui = await import('/games/black-hole-in-one/ui.js');
    ui.hideHowto();
    const teeRock = { x: 50, y: 176, r: 3.4, m: 8, type: 'tee' };
    const blackHole = { x: 50, y: 30, r: 3.2, m: 230, type: 'hole' };
    game.startCustomMap({ teeRock, blackHole, bodies: [], pickups: [] });
    S.fuel = 0;
  });
  await sleep(200);
  const stranded = await page.evaluate(() => ({
    glow: document.getElementById('restartBtn').classList.contains('stranded'),
    panelHidden: document.getElementById('roundOverPanel').classList.contains('hidden'),
  }));
  assert(stranded.glow, 'restart button should pulse red once Custom Map is out of fuel');
  assert(stranded.panelHidden, 'Custom Map must never show the Golf-only round-over summary — it has no round/scorecard concept');
});

// ── Lab games: free to play, no token labels ────────────────────────────────

await test('black-hole-in-one: running out of fuel mid-flight while aiming does not permanently freeze the comet (FUEL-3)', async page => {
  await page.goto(BH, { waitUntil: 'load' });
  await page.evaluate(async () => {
    const { S, comet } = await import('/games/black-hole-in-one/state.js');
    const explore = await import('/games/black-hole-in-one/explore.js');
    const { MAX_DRAG } = await import('/games/black-hole-in-one/constants.js');
    const ui = await import('/games/black-hole-in-one/ui.js');
    ui.hideHowto();
    S.mode = 'explore';
    explore.startRun();
    // Freeze mid-flight aim is ON by default (localStorage default) — left untouched.
    S.phase = 'flight';
    S.prevPhase = 'flight';
    comet.vx = 20; comet.vy = -10;
    // Drain the tank to exactly 0 via real launches, same as repeated flicks.
    const dragLen = MAX_DRAG * 0.5;
    while (explore.fuel > 0) explore.launch(dragLen, 0, dragLen);
    // Simulate starting a mid-flight aim (main.js's pointerdown sets exactly
    // this on a real drag) and releasing a real, non-tap drag with no fuel left.
    S.phase = 'aiming';
    S.prevPhase = 'flight';
    explore.launch(dragLen, 0, dragLen);
  });

  const phaseAfterFailedAim = await page.evaluate(async () => {
    const { S } = await import('/games/black-hole-in-one/state.js');
    return S.phase;
  });
  assert(phaseAfterFailedAim === 'flight',
    'phase stuck at "' + phaseAfterFailedAim + '" instead of returning to flight — comet is frozen (FUEL-3 regression)');

  const posBefore = await page.evaluate(async () => {
    const { comet } = await import('/games/black-hole-in-one/state.js');
    return { x: comet.x, y: comet.y };
  });
  await sleep(400);
  const posAfter = await page.evaluate(async () => {
    const { comet } = await import('/games/black-hole-in-one/state.js');
    return { x: comet.x, y: comet.y };
  });
  const moved = Math.hypot(posAfter.x - posBefore.x, posAfter.y - posBefore.y) > 0.01;
  assert(moved, 'comet did not drift after running out of fuel mid-aim — it is frozen, not stranded');

  const strandedPulsing = await page.evaluate(() =>
    document.getElementById('restartBtn').classList.contains('stranded'));
  assert(strandedPulsing, 'restart button should pulse red once the tank is empty (FUEL-1 contract)');

  await page.click('#restartBtn');
  await sleep(200);
  const recovered = await page.evaluate(async () => {
    const { S } = await import('/games/black-hole-in-one/state.js');
    const explore = await import('/games/black-hole-in-one/explore.js');
    return { phase: S.phase, fuel: explore.fuel, stranded: document.getElementById('restartBtn').classList.contains('stranded') };
  });
  assert(recovered.phase === 'rest', 'restart did not put the comet back to rest at Town, got "' + recovered.phase + '"');
  assert(recovered.fuel > 0, 'restart did not refuel the tank');
  assert(!recovered.stranded, 'restart button is still pulsing after a fresh start');
});

await test('black-hole-in-one: restarting a custom/shared map reloads that same map instead of a random golf hole (FUEL-4)', async page => {
  await page.goto(BH, { waitUntil: 'load' });
  await page.evaluate(async () => {
    const { world } = await import('/games/black-hole-in-one/state.js');
    const game = await import('/games/black-hole-in-one/gameplay.js');
    const ui = await import('/games/black-hole-in-one/ui.js');
    ui.hideHowto();
    // A hand-authored map with a distinctive marker planet + one fuel pickup —
    // real custom-map play (My Maps ▶ Play / a ?map= share link) hands
    // startCustomMap() an object shaped exactly like this.
    game.startCustomMap({
      teeRock: { x: 50, y: 176, r: 3.4, m: 8, type: 'tee' },
      blackHole: { x: 50, y: 30, r: 3.2, m: 230, type: 'hole' },
      bodies: [{ x: 50, y: 90, r: 8, m: 64, type: 'planet', pal: { base: '#fff', dark: '#000' }, marker: 'fuel-4-e2e' }],
      pickups: [{ x: 40, y: 40, r: 1.2, type: 'fuel' }],
    });
    // Simulate having collected the pickup mid-play, same as flying through it.
    world.pickups.length = 0;
  });

  await page.click('#restartBtn');
  await sleep(200);

  const after = await page.evaluate(async () => {
    const { S, world } = await import('/games/black-hole-in-one/state.js');
    return {
      mode: S.mode,
      hasMarkerPlanet: world.bodies.some(b => b.marker === 'fuel-4-e2e'),
      pickupCount: world.pickups.length,
    };
  });
  assert(after.mode === 'custom', 'restart dropped the player out of custom mode entirely, got mode "' + after.mode + '"');
  assert(after.hasMarkerPlanet,
    'restart discarded the custom map and generated a random golf hole instead (FUEL-4 regression) — marker planet is gone');
  assert(after.pickupCount === 1,
    'restart did not reset the map\'s pickups back to their original layout, got ' + after.pickupCount);
});

await test('black-hole-in-one: fuel bar visibly ticks down while flying a custom map (FUEL-6/7/8)', async page => {
  await page.goto(BH, { waitUntil: 'load' });
  await page.evaluate(async () => {
    const game = await import('/games/black-hole-in-one/gameplay.js');
    const ui = await import('/games/black-hole-in-one/ui.js');
    ui.hideHowto();
    // Leave leftover golf fuel behind, same as a real player switching from
    // Endless into a custom map — FUEL-8 must still reset to full on entry.
    const { S } = await import('/games/black-hole-in-one/state.js');
    S.fuel = 7;
    game.startCustomMap({
      teeRock: { x: 50, y: 176, r: 3.4, m: 8, type: 'tee' },
      blackHole: { x: 50, y: 30, r: 3.2, m: 230, type: 'hole' },
      bodies: [], pickups: [],
    });
    ui.updateBar();
  });

  const beforeLaunch = await page.evaluate(async () => {
    const { S } = await import('/games/black-hole-in-one/state.js');
    return { fuel: S.fuel, barWidth: document.getElementById('endlessFuelBar').style.width };
  });
  assert(beforeLaunch.fuel === 100, 'FUEL-8: custom map must start at full fuel, not the leftover golf value');
  assert(beforeLaunch.barWidth === '100%', 'FUEL-7: fuel bar must render the reset fuel value, got ' + beforeLaunch.barWidth);

  const afterLaunch = await page.evaluate(async () => {
    const { S, world, comet } = await import('/games/black-hole-in-one/state.js');
    const game = await import('/games/black-hole-in-one/gameplay.js');
    const ui = await import('/games/black-hole-in-one/ui.js');
    comet.rest = { b: world.teeRock, ang: -Math.PI / 2 };
    game.placeOnRest();
    comet.vx = comet.vy = 0;
    S.phase = 'rest';
    game.launch(0, -1, 100); // full-power drag
    ui.updateBar();
    return { fuel: S.fuel, barWidth: document.getElementById('endlessFuelBar').style.width };
  });
  assert(afterLaunch.fuel < 100, 'FUEL-6: fuel must drain on a custom-map launch, got ' + afterLaunch.fuel);
  assert(afterLaunch.barWidth === afterLaunch.fuel + '%',
    'FUEL-7: fuel bar DOM width must track S.fuel in custom mode, got width ' + afterLaunch.barWidth + ' for fuel ' + afterLaunch.fuel);
});

await test('black-hole-in-one: 🔄 New Map rerolls the current hole in Golf, keeping hole/fuel/score (GEN-1)', async page => {
  await page.goto(BH, { waitUntil: 'load' });
  await page.evaluate(async () => {
    const { S } = await import('/games/black-hole-in-one/state.js');
    const game = await import('/games/black-hole-in-one/gameplay.js');
    const ui = await import('/games/black-hole-in-one/ui.js');
    ui.hideHowto();
    game.startRun('endless');
    S.hole = 4;
    game.genHole(4);
    S.fuel = 63;
    S.totalDiff = 5;
    S.phase = 'flight'; // reroll must work mid-flight
  });

  const visible = await page.evaluate(() =>
    !document.getElementById('newMapBtn').classList.contains('hidden'));
  assert(visible, '🔄 New Map button should be visible in Golf/Endless mode');

  await page.click('#newMapBtn');
  await sleep(200);

  const after = await page.evaluate(async () => {
    const { S } = await import('/games/black-hole-in-one/state.js');
    return { hole: S.hole, fuel: S.fuel, totalDiff: S.totalDiff, phase: S.phase, strokes: S.strokes };
  });
  assert(after.hole === 4, 'New Map changed the hole number — should reroll the same hole, not advance/restart, got ' + after.hole);
  assert(after.fuel === 63, 'New Map should not touch fuel, got ' + after.fuel);
  assert(after.totalDiff === 5, 'New Map should not touch the run total, got ' + after.totalDiff);
  assert(after.phase === 'rest', 'New Map should land the comet back at rest, got "' + after.phase + '"');
  assert(after.strokes === 0, 'the rerolled hole should start with a clean stroke count, got ' + after.strokes);
});

await test('black-hole-in-one: 🔄 New Map regenerates the Explore world under a fresh seed, keeping fuel (GEN-1)', async page => {
  await page.goto(BH, { waitUntil: 'load' });
  await page.evaluate(async () => {
    const { S } = await import('/games/black-hole-in-one/state.js');
    const explore = await import('/games/black-hole-in-one/explore.js');
    const ui = await import('/games/black-hole-in-one/ui.js');
    ui.hideHowto();
    explore.startRun();
    S.mode = 'explore';
    explore.launch(0, -1, 40); // spend some fuel with a real shot
  });

  const before = await page.evaluate(async () => {
    const explore = await import('/games/black-hole-in-one/explore.js');
    return { seed: explore.worldSeed, fuel: explore.fuel };
  });
  assert(before.fuel < 100, 'test shot did not actually spend fuel, got ' + before.fuel);

  await page.click('#newMapBtn');
  await sleep(200);

  const after = await page.evaluate(async () => {
    const { S, comet, world } = await import('/games/black-hole-in-one/state.js');
    const explore = await import('/games/black-hole-in-one/explore.js');
    return { seed: explore.worldSeed, fuel: explore.fuel, phase: S.phase, restsOnTee: comet.rest && comet.rest.b === world.teeRock };
  });
  assert(after.seed !== before.seed, 'New Map did not change the explore world seed');
  assert(after.fuel === before.fuel, 'New Map should not touch fuel in Explore, got ' + after.fuel + ' vs ' + before.fuel);
  assert(after.phase === 'rest', 'New Map should land the comet back at rest, got "' + after.phase + '"');
  assert(after.restsOnTee, 'New Map should place the comet back on the home tee in the regenerated world');
});

await test('black-hole-in-one: 🔄 New Map falls back to a fresh Endless round in Custom Map (GEN-1, same fallback as FUEL-4)', async page => {
  await page.goto(BH, { waitUntil: 'load' });
  await page.evaluate(async () => {
    const game = await import('/games/black-hole-in-one/gameplay.js');
    const ui = await import('/games/black-hole-in-one/ui.js');
    ui.hideHowto();
    game.startCustomMap({
      teeRock: { x: 50, y: 176, r: 3.4, m: 8, type: 'tee' },
      blackHole: { x: 50, y: 30, r: 3.2, m: 230, type: 'hole' },
      bodies: [], pickups: [],
    });
  });

  await page.click('#newMapBtn');
  await sleep(200);

  const after = await page.evaluate(async () => {
    const { S } = await import('/games/black-hole-in-one/state.js');
    return {
      mode: S.mode,
      barHidden: document.getElementById('customBar').classList.contains('hidden'),
      endlessBarVisible: !document.getElementById('bar').classList.contains('hidden'),
    };
  });
  assert(after.mode === 'endless', 'New Map in Custom Map should fall back to Endless, got mode "' + after.mode + '"');
  assert(after.barHidden, 'the custom-map HUD bar should be hidden after falling back to Endless');
  assert(after.endlessBarVisible, 'the endless HUD bar should be visible after falling back to Endless');
});

await test('black-hole-in-one: 🔄 New Map is hidden while authoring a map in the editor (GEN-1)', async page => {
  await page.goto(BH, { waitUntil: 'load' });
  await page.click('#modeEditor');
  await page.click('#mapSizeSmall');
  await sleep(200);

  const hidden = await page.evaluate(() =>
    document.getElementById('newMapBtn').classList.contains('hidden'));
  assert(hidden, '🔄 New Map should be hidden in the Map Maker editor — nothing procedural to reroll');
});

// TD-009: entering Explore while a golf hole's spiral particles were alive threw
// "Cannot read properties of null (reading 'x')" from stepParticles on every frame
// for about a second. Explore's world has no black hole, and the spirals were left
// orbiting nothing. Spirals spawn on about one frame in eleven, so tests that
// happened to enter Explore early failed only sometimes. These force the
// precondition, prove it, and then take the route a player takes.
//
// Each runs in a browser profile of its own: the game remembers the last mode
// played and draws it behind the start menu, and Explore — which earlier tests
// play — has no black hole to spawn spirals around.
async function inFreshProfile(fn) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(String(err && err.message || err)));
  let failure = null;
  try {
    await fn(page);
  } catch (err) {
    failure = err;
  } finally {
    await context.close().catch(() => {});
  }
  const thrown = errors.length
    ? errors.length + ' uncaught page error(s), the first: ' + errors[0]
    : null;
  if (failure) throw new Error(failure.message + (thrown ? ' — and ' + thrown : ''));
  if (thrown) throw new Error(thrown);
}

// Let spirals spawn on every frame for a while: stepParticles spawns one whenever
// Math.random() < 0.09, so forcing it only makes certain what play makes likely.
async function forceSpirals(page, frames = 30) {
  await page.evaluate(async n => {
    const real = Math.random;
    Math.random = () => 0;
    try {
      await new Promise(resolve => {
        let seen = 0;
        const tick = () => (++seen >= n ? resolve() : requestAnimationFrame(tick));
        requestAnimationFrame(tick);
      });
    } finally {
      Math.random = real;
    }
  }, frames);
}

// How many spirals are orbiting the black hole right now, counted without reaching
// into the module: swap in a black hole whose `x` counts its reads, and take one
// step that passes no time and spawns nothing. Each spiral reads `x` exactly once.
const spiralCount = page => page.evaluate(async () => {
  const ui = await import('/games/black-hole-in-one/ui.js');
  const { world } = await import('/games/black-hole-in-one/state.js');
  const hole = world.blackHole;
  if (!hole) return 0;
  let reads = 0;
  const counted = {};
  for (const key of Object.keys(hole)) {
    Object.defineProperty(counted, key, { enumerable: true, get: () => { if (key === 'x') reads++; return hole[key]; } });
  }
  const real = Math.random;
  world.blackHole = counted;
  Math.random = () => 1;
  try { ui.stepParticles(0); } finally { Math.random = real; world.blackHole = hole; }
  return reads;
});

const bhMode = page => page.evaluate(async () => (await import('/games/black-hole-in-one/state.js')).S.mode);

// Yev (2026-12-27): "clicking tab to land doesn't work, i need to tap on the planet".
await test('black-hole-in-one: a finger on the "Tap to land" label lands, and on "Tap to orbit" takes off again', async page => {
  await page.setViewport({ width: 390, height: 664, hasTouch: true, isMobile: true });
  await page.goto(`${base}/games/black-hole-in-one/`, { waitUntil: 'load' });
  await page.tap('#modeExplore');
  await page.evaluate(async () => {
    const { S, world } = await import('/games/black-hole-in-one/state.js');
    const explore = await import('/games/black-hole-in-one/explore.js');
    const { toWorld } = await import('/games/black-hole-in-one/ui.js');
    S.inventory.orbitMagnet = { owned: true, enabled: true };
    S.inventory.thruster = { owned: false, enabled: false };
    window.phase = () => S.phase;
    explore.beginAscend(world.teeRock);
    // Where the label is on the screen, from the game's own screen-to-world sum.
    window.label = () => {
      const l = world.tapLabel; if (!l) return null;
      const [x0, y0] = toWorld({ clientX: 0, clientY: 0 }), [x1, y1] = toWorld({ clientX: 100, clientY: 100 });
      return { x: (l.x - x0) / (x1 - x0) * 100, y: (l.y - y0) / (y1 - y0) * 100, high: l.h / (y1 - y0) * 100 };
    };
  });
  for (const [from, to] of [['orbit', 'rest'], ['rest', 'orbit']]) {
    await page.waitForFunction(p => phase() === p && label(), { timeout: 5000 }, from);
    if (from === 'rest') await page.tap('#ts-close');   // landed in Town, so its shop is open
    await sleep(700);   // the camera settles
    const at = await page.evaluate(() => label());
    assert(at.high >= 44, 'the label should be a finger high: ' + at.high);
    await page.touchscreen.tap(at.x, at.y);
    await page.waitForFunction(p => phase() === p, { timeout: 4000 }, to);
  }
});

await test('black-hole-in-one: entering Explore from the start menu with spirals alive throws nothing (TD-009)', () =>
  inFreshProfile(async page => {
    await page.goto(BH, { waitUntil: 'load' });
    await forceSpirals(page);
    const alive = await spiralCount(page);
    assert(alive > 0, 'precondition not met: no spirals orbiting the golf hole behind the start menu');
    await page.click('#modeExplore');
    await sleep(1600); // a spiral lives 1.1 s; any throw would have happened by now
    assert(await bhMode(page) === 'explore', 'tapping Explore did not start Explore');
  }));

await test('black-hole-in-one: entering Explore from a golf round via ☰ Menu with spirals alive throws nothing (TD-009)', () =>
  inFreshProfile(async page => {
    await page.goto(BH, { waitUntil: 'load' });
    await page.click('#modeEndless');
    await forceSpirals(page);
    await page.click('#helpBtn');
    await sleep(300);
    const alive = await spiralCount(page);
    assert(alive > 0, 'precondition not met: no spirals orbiting the golf hole when ☰ Menu opened');
    await page.click('#modeExplore');
    await sleep(1600);
    assert(await bhMode(page) === 'explore', 'tapping Explore from ☰ Menu did not start Explore');
  }));

await test('black-hole-in-one: spirals whose black hole is gone are dropped, not stepped (TD-009)', () =>
  inFreshProfile(async page => {
    await page.goto(BH, { waitUntil: 'load' });
    await page.click('#modeEndless');
    await sleep(300);
    // The defect itself, whatever route leads to it. One synchronous evaluation
    // from start to finish, so no animation frame runs in between and nothing but
    // these calls touches the particles.
    const r = await page.evaluate(async () => {
      const ui = await import('/games/black-hole-in-one/ui.js');
      const { world } = await import('/games/black-hole-in-one/state.js');
      const hole = world.blackHole;
      if (!hole) return { noHole: true };
      const real = Math.random;
      const count = () => {
        let reads = 0;
        const counted = {};
        for (const key of Object.keys(hole)) {
          Object.defineProperty(counted, key, { enumerable: true, get: () => { if (key === 'x') reads++; return hole[key]; } });
        }
        world.blackHole = counted;
        Math.random = () => 1;
        try { ui.stepParticles(0); } finally { Math.random = real; world.blackHole = hole; }
        return reads;
      };
      // Particles that are not spirals — a burst, in a colour nothing else draws —
      // must survive: the fix drops what orbited the black hole, not everything.
      // Counted by what the renderer draws, since the particle list is private.
      const MARK = '#0f1e2d';
      const drawnInMark = () => {
        const proto = CanvasRenderingContext2D.prototype;
        const real = Object.getOwnPropertyDescriptor(proto, 'fillStyle');
        let hits = 0;
        Object.defineProperty(proto, 'fillStyle', {
          configurable: true,
          get() { return real.get.call(this); },
          set(v) { if (v === MARK) hits++; real.set.call(this, v); }
        });
        try { ui.render(); } finally { Object.defineProperty(proto, 'fillStyle', real); }
        return hits;
      };
      Math.random = () => 0;
      try { for (let i = 0; i < 10; i++) ui.stepParticles(1 / 60); } finally { Math.random = real; }
      ui.burst(hole.x, hole.y, 5, MARK, 0);
      const before = count();
      const burstBefore = drawnInMark();
      world.blackHole = null;
      let threw = null;
      Math.random = () => 1;
      try { ui.stepParticles(1 / 60); } catch (err) { threw = String(err && err.message || err); }
      finally { Math.random = real; world.blackHole = hole; }
      const after = count();
      const burstAfter = drawnInMark();
      return { before, threw, after, burstBefore, burstAfter };
    });
    assert(!r.noHole, 'precondition not met: a golf round has no black hole');
    assert(r.before > 0, 'precondition not met: no spiral could be created in a golf round');
    assert(r.burstBefore > 0, 'precondition not met: the marked burst was never drawn');
    assert(r.threw === null, 'stepping ' + r.before + ' spiral(s) with no black hole threw: ' + r.threw);
    assert(r.after === 0, r.after + ' spiral(s) survived their black hole and would orbit the next one');
    assert(r.burstAfter > 0, 'the burst was dropped with the spirals — only particles orbiting the black hole should go');
  }));

await test('durak-alchemist: Play is free and starts the game', async page => {
  await page.goto(base + '/games/durak-alchemist/', { waitUntil: 'load' });
  const label = await page.$eval('#start-btn', b => b.textContent);
  assert(!label.includes('🪙'), 'start button still shows a token cost: ' + label);
  await page.click('#start-btn');
  await sleep(800);
  const hidden = await page.evaluate(() =>
    getComputedStyle(document.getElementById('start-screen')).display === 'none');
  assert(hidden, 'start screen still visible after Play');
});

await test('durak-tactics: Play is free and starts the game', async page => {
  await page.goto(base + '/games/durak-tactics/', { waitUntil: 'load' });
  const label = await page.$eval('#btn-start', b => b.textContent);
  assert(!label.includes('🪙'), 'start button still shows a token cost: ' + label);
  await page.click('#btn-start');
  await sleep(800);
  const started = await page.evaluate(() =>
    getComputedStyle(document.getElementById('start-screen')).display === 'none');
  assert(started, 'start screen still visible after Play');
});

// ── Durak: a turn with no playable card plays itself (p1-53) ────────────────

const DURAK = base + '/games/durak/';

// Start a match from the setup screen, then deal a crafted mid-game table.
// `table` is a plain object so it crosses into the page: hands as [value, suit].
async function durakStart(page, mode, count, table) {
  await page.goto(DURAK, { waitUntil: 'load' });
  await page.evaluate(() => {
    localStorage.setItem('durak_perevodnoy', 'false');
    localStorage.setItem('durak_difficulty', 'normal');
    localStorage.removeItem('durak_showPlayable');   // the default: dimming on
  });
  await page.click('#mode-toggle [data-mode="' + mode + '"]');
  await page.click('#count-toggle [data-count="' + count + '"]');
  await page.click('#btn-play');
  await sleep(300);
  if (mode === 'hotseat') { await page.click('#pass-device-overlay'); await sleep(200); }
  await page.evaluate(async t => {
    const { state } = await import('/games/durak/state.js');
    const { Card } = await import('/games/durak/constants.js');
    const { renderAll } = await import('/games/durak/ui.js');
    const { clearAiTimeout } = await import('/games/durak/ai.js');
    const cards = list => list.map(c => c && new Card(c[0], c[1]));   // null = an open slot
    // The real deal may have handed the lead to a computer (p1-57), whose
    // first move would land on the crafted table.
    clearAiTimeout();
    state.openingLead = null;
    state.trumpSuit = 4;
    state.deck = cards(t.deck);
    state.attackerSeat = t.attacker; state.defenderSeat = t.defender; state.prioritySeat = t.priority;
    state.field.attacks = cards(t.attacks); state.field.defenses = cards(t.defenses);
    state.contributionOrder = t.attacks.length ? [t.attacker] : [];
    t.hands.forEach((h, i) => { state.players[i].hand = cards(h); });
    Object.assign(state, t.extra || {});
    renderAll();
  }, table);
  await sleep(450);   // let the cards finish their FLIP slide, or a tap can land on a neighbour
}

const durakState = page => page.evaluate(async () => {
  const { state } = await import('/games/durak/state.js');
  return {
    phase: state.phase, priority: state.prioritySeat, attacks: state.field.attacks.length,
    discard: state.discard.length, reveal: state.pendingReveal && state.pendingReveal.seat,
    defenses: state.field.defenses.map(d => d && d.id), defender: state.defenderSeat,
    selected: [...document.querySelectorAll('#human-hand .card-btn.selected')].map(b => b.dataset.cardId),
    targets: [...document.querySelectorAll('#field .field-pair.is-target')].map(p => +p.dataset.attackIndex),
    bar: document.getElementById('choice-bar').classList.contains('hidden') ? null : {
      transfer: !document.getElementById('btn-choice-transfer').classList.contains('hidden'),
      beat: !document.getElementById('btn-choice-beat').classList.contains('hidden'),
      hint: !document.getElementById('choice-hint').classList.contains('hidden')
    },
    status: document.getElementById('status-display').textContent,
    passHidden: document.getElementById('btn-pass').classList.contains('hidden'),
    dimmed: [...document.querySelectorAll('#human-hand .card-btn.unplayable')].map(b => b.dataset.cardId)
  };
});

await test('durak: defender out of cards — your dead throw-in is dimmed and Pass plays itself', async page => {
  // You attack with 7♠; the computer's only card, 10♠, beats it. Your 7♣
  // matches the field but can't be thrown at a defender holding nothing.
  await durakStart(page, 'ai', 2, {
    deck: [[6, 3], [8, 3], [11, 3], [12, 3], [13, 3], [14, 3]],
    attacker: 0, defender: 1, priority: 0, attacks: [], defenses: [],
    hands: [[[7, 1], [7, 2], [9, 3]], [[10, 1]]]
  });
  await page.click('#human-hand .card-btn[data-card-id="71"]');
  let s, sawForced = null;
  for (const deadline = Date.now() + 4000; Date.now() < deadline; await sleep(50)) {
    s = await durakState(page);
    if (!sawForced && /Nothing to throw/.test(s.status)) sawForced = s;
    if (s.discard === 2) break;
  }
  assert(sawForced, 'never showed the forced-pass status; last status: "' + s.status + '"');
  assert(sawForced.passHidden, 'Pass button still offered during a forced pass');
  assert(sawForced.dimmed.includes('72'), '7♣ was not dimmed while unplayable: ' + JSON.stringify(sawForced.dimmed));
  assert(s.discard === 2 && s.attacks === 0, 'bout never closed on its own: ' + JSON.stringify(s));
  assert(s.priority === 1, 'defender should lead the next bout, priority is seat ' + s.priority);
});

await test('durak: "Show playable cards" is on by default and the drawer switch turns the dimming off (p1-54)', async page => {
  // You attacked 7♠, it was beaten; 7♣ can be thrown on, 9♥ can't.
  await durakStart(page, 'ai', 2, {
    deck: [[6, 3], [8, 3], [11, 3], [12, 3], [13, 3], [14, 3]],
    attacker: 0, defender: 1, priority: 0, attacks: [[7, 1]], defenses: [[10, 1]],
    hands: [[[7, 2], [9, 3]], [[11, 2], [12, 2], [13, 2]]]
  });
  let s = await durakState(page);
  assert(JSON.stringify(s.dimmed) === '["93"]', 'by default only 9♥ should be dimmed: ' + JSON.stringify(s.dimmed));

  await page.click('#settings-hamburger-btn');
  await sleep(400);
  const before = await page.$eval('#durak-show-playable', i => i.checked);
  assert(before === true, 'drawer switch should start on');
  await page.evaluate(() => document.getElementById('durak-show-playable').closest('label').click());
  await page.click('#settings-close-btn');
  await sleep(400);

  s = await durakState(page);
  assert(s.dimmed.length === 0, 'dimming still on after switching it off: ' + JSON.stringify(s.dimmed));
  assert(s.priority === 0, 'still your turn, priority is seat ' + s.priority);
  const saved = await page.evaluate(() => localStorage.getItem('durak_showPlayable'));
  assert(saved === 'false', 'the choice should persist, got ' + saved);
});

// p1-55: six open attacks, you defending — on every screen shape the pairs
// stay inside the table without overlapping, Take is fully on screen, and the
// instruction above the hand isn't cut off.
const SIX_ATTACKS = {
  deck: [[6, 4], [8, 4], [11, 4], [12, 4], [13, 4], [14, 4]],
  attacker: 1, defender: 0, priority: 0,
  attacks: [[6, 1], [6, 2], [6, 3], [7, 1], [7, 2], [7, 3]],
  defenses: [null, null, null, null, null, null],
  hands: [[[14, 1], [8, 2], [9, 3]], [[9, 1]]]
};
for (const [label, vp] of [
  ['phone', { width: 390, height: 844, isMobile: true, hasTouch: true }],
  ['small phone', { width: 375, height: 667, isMobile: true, hasTouch: true }],
  ['phone on its side', { width: 844, height: 390, isMobile: true, hasTouch: true, isLandscape: true }],
  ['laptop', { width: 1440, height: 900 }]
]) {
  await test('durak: six attacks fit the table on a ' + label + ', no overlap, Take on screen (p1-55)', async page => {
    await page.setViewport(vp);
    await durakStart(page, 'ai', 2, SIX_ATTACKS);
    const g = await page.evaluate(() => {
      const r = el => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
      const status = document.getElementById('status-display');
      return {
        table: r(document.getElementById('table-center')),
        pairs: [...document.querySelectorAll('#field .field-pair')].map(r),
        take: document.getElementById('btn-take').classList.contains('hidden') ? null : r(document.getElementById('btn-take')),
        vw: innerWidth, vh: innerHeight,
        status: status.textContent, statusCut: status.scrollWidth > status.clientWidth + 1,
        statusInHand: !!status.closest('#human-zone')
      };
    });
    assert(g.pairs.length === 6, 'expected 6 pairs, got ' + g.pairs.length);
    for (const p of g.pairs) {
      assert(p.l >= g.table.l - 1 && p.r <= g.table.r + 1 && p.t >= g.table.t - 1 && p.b <= g.table.b + 1,
        'a pair spills out of the table: ' + JSON.stringify({ pair: p, table: g.table }));
    }
    for (let i = 0; i < g.pairs.length; i++) for (let j = i + 1; j < g.pairs.length; j++) {
      const a = g.pairs[i], b = g.pairs[j];
      const overlap = a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
      assert(!overlap, `pairs ${i} and ${j} overlap: ` + JSON.stringify([a, b]));
    }
    assert(g.take, 'Take should be offered');
    assert(g.take.t >= 0 && g.take.b <= g.vh && g.take.l >= 0 && g.take.r <= g.vw, 'Take is off screen: ' + JSON.stringify(g.take));
    assert(g.statusInHand, 'the instruction should sit with the hand');
    assert(/Defend/.test(g.status) && !g.statusCut, 'instruction missing or cut off: "' + g.status + '"');
  });
}

// Yev (2026-12-28), on a Pixel: "the cards and suits are too small … the highlight for the trump suits are also pretty hard to see".
await test('cards on a phone: large, the whole hand in view, trumps gold, and each one answers a tap where it shows (p1-88)', async page => {
  const ranks = [6, 7, 8, 9, 10, 11, 12, 13, 14];
  const full = [1, 2, 3, 4].flatMap(suit => ranks.map(rank => [rank, suit]));
  for (const [width, height] of [[412, 839], [360, 640]]) {
    await page.setViewport({ width, height, isMobile: true, hasTouch: true });
    for (const count of [6, 11, 20]) {
      const hand = full.filter((c, i) => i % 2 === 0).concat(full.filter((c, i) => i % 2)).slice(0, count);
      await durakStart(page, 'ai', 2, {
        deck: [[14, 4]], attacker: 0, defender: 1, priority: 0, attacks: [], defenses: [],
        hands: [hand, [[13, 4], [12, 4], [11, 4], [10, 4], [9, 4], [8, 4]]]
      });
      const g = await page.evaluate(() => {
        const cards = [...document.querySelectorAll('#human-hand .card-btn')];
        return cards.map((card, i) => {
          const r = card.getBoundingClientRect();
          // Its rank and suit: the top left, as far as shared/deck.js draws them.
          const seen = [[0.08, 0.08], [0.36, 0.08], [0.21, 0.45]].every(([x, y]) =>
            document.elementFromPoint(r.left + r.width * x, r.top + r.height * y)?.closest('.card-btn') === card);
          return { id: card.dataset.cardId, w: card.offsetWidth, seen, in: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
            trump: card.classList.contains('trump-card'), color: getComputedStyle(card).backgroundColor };
        });
      });
      const at = `${count} cards at ${width}x${height}: `;
      assert(g.length === count && g.every(c => c.seen && c.in), at + JSON.stringify(g.filter(c => !c.seen || !c.in)));
      if (count === 6) assert(g[0].w >= width * 0.24, at + 'cards are only ' + g[0].w + 'px wide');
      const gold = g.filter(c => c.color === 'rgb(255, 215, 102)');
      assert(gold.length === g.filter(c => c.trump).length && gold.every(c => c.trump), at + 'the gold cards are not the trumps');
    }
  }
  // Two rows: tapping a card in the first row plays that card.
  const id = await page.$$eval('#human-hand .card-btn', cards => cards[1].dataset.cardId);
  const p = await page.$$eval('#human-hand .card-btn', cards => { const r = cards[1].getBoundingClientRect(); return { x: r.left + 12, y: r.top + 12 }; });
  await page.touchscreen.tap(p.x, p.y);
  const played = await page.evaluate(async () => (await import('/games/durak/state.js')).state.field.attacks.map(c => c.id));
  assert(played[0] === id, `tapped ${id}, played ${JSON.stringify(played)}`);
});

await test('durak: the waiting spinner never shows on your own turn (p1-55)', async page => {
  await durakStart(page, 'ai', 2, {
    deck: [[6, 3], [8, 3], [11, 3], [12, 3], [13, 3], [14, 3]],
    attacker: 0, defender: 1, priority: 0, attacks: [], defenses: [],
    hands: [[[7, 1], [9, 2]], [[10, 1], [11, 1], [12, 1]]]
  });
  const mine = await page.evaluate(() => document.getElementById('wait-spinner').classList.contains('hidden'));
  assert(mine, 'spinner shown while it is your attack');
  await page.click('#human-hand .card-btn[data-card-id="71"]');
  await sleep(80);
  const theirs = await page.evaluate(async () => {
    const { state } = await import('/games/durak/state.js');
    return { pri: state.prioritySeat, hidden: document.getElementById('wait-spinner').classList.contains('hidden') };
  });
  assert(theirs.pri === 1 && !theirs.hidden, 'spinner should show while the computer defends: ' + JSON.stringify(theirs));
});

// ── Pointers held in the air (p1-66) ─────────────────────────────────────────
// A headset controller drifts while its trigger goes down, and a page that moves
// under the pointer makes that worse.

// Presses at `from`, drifts, and lets go, as a trigger pull does.
async function shakyPress(page, from, dx, dy) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + dx / 2, from.y + dy / 2);
  await page.mouse.move(from.x + dx, from.y + dy);
  await page.mouse.up();
  await sleep(300);
}
// The middle of the part of each hand card that no other card covers.
const handPoints = (page, selector) => page.$$eval(selector, cards => cards.map((card, i) => {
  const r = card.getBoundingClientRect();
  const next = cards[i + 1] && cards[i + 1].getBoundingClientRect();
  return { x: (r.left + (next ? next.left : r.right)) / 2, y: r.top + r.height / 2, bottom: r.bottom, right: next ? next.left : r.right };
}));

await test('durak: a shaky press plays the card that was pressed, even if it ends on the next one (p1-66)', async page => {
  const table = {
    deck: [[6, 3], [8, 3], [11, 3], [12, 3]], attacker: 0, defender: 1, priority: 0, attacks: [], defenses: [],
    hands: [[[6, 1], [8, 1], [9, 2], [10, 2], [12, 3], [13, 3]], [[7, 1], [9, 1], [12, 2]]]
  };
  for (const [dx, dy] of [[12, 5], [-18, 4], [8, -20]]) {
    await durakStart(page, 'ai', 2, table);
    const id = await page.$$eval('#human-hand .card-btn', cards => cards[2].dataset.cardId);
    const point = (await handPoints(page, '#human-hand .card-btn'))[2];
    await shakyPress(page, point, dx, dy);
    const played = await page.evaluate(async () => (await import('/games/durak/state.js')).state.field.attacks.map(c => c.id));
    assert(played[0] === id, `drifting ${dx},${dy} played ${JSON.stringify(played)}, not ${id}`);
  }
  await durakStart(page, 'ai', 2, table);
  await shakyPress(page, (await handPoints(page, '#human-hand .card-btn'))[2], 0, -90);
  const played = await page.evaluate(async () => (await import('/games/durak/state.js')).state.field.attacks.length);
  assert(played === 0, 'pulling well away from a card should not play it');
});

await test('durak: moves make a sound, and the drawer switch turns it off for good (p1-75)', async page => {
  await page.evaluateOnNewDocument(() => {
    window.sounds = 0;
    const start = AudioScheduledSourceNode.prototype.start;
    AudioScheduledSourceNode.prototype.start = function (...args) { window.sounds++; return start.apply(this, args); };
  });
  await durakPlayPinnedDeal(page, 'ai');       // the computers open the game
  await page.waitForFunction(() => window.sounds > 1, { timeout: 10000 });
  await page.click('#settings-hamburger-btn');
  await sleep(500);
  const toggled = await page.evaluate(() => {
    const box = document.getElementById('durak-sound');
    if (!box || !box.checked) return false;
    box.click();
    return true;
  });
  assert(toggled, 'no sound switch, or it was off to begin with');
  assert(await page.evaluate(() => localStorage.getItem('durak_muted')) === 'true', 'the switch was not saved');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { window.KamekoSettings.closeDrawer(); window.sounds = 0; });
  // A new deal, up to your first move or the computer's.
  await page.evaluate(() => { document.getElementById('settings-do-restart').click(); document.getElementById('settings-do-restart').click(); });
  await page.waitForFunction(async () => {
    const { state } = await import('/games/durak/state.js');
    return state.phase === 'playing' && state.log.length > 0;
  }, { timeout: 15000, polling: 200 });
  assert(await page.evaluate(() => window.sounds) === 0, 'muted, but still making sounds');
});

await test('tysiacha: the hand holds still under the pointer, and a shaky press selects the card pressed (p1-66)', async page => {
  await page.goto(base + '/games/tysiacha/', { waitUntil: 'load' });
  await sleep(500);
  await page.evaluate(async () => {
    const { state } = await import('/games/tysiacha/state.js');
    const { newMatch } = await import('/games/tysiacha/gameplay.js');
    const { render } = await import('/games/tysiacha/ui.js');
    document.querySelectorAll('.overlay').forEach(o => o.classList.add('hidden'));
    newMatch();
    state.session++;   // stops the computers' pending moves
    Object.assign(state, { phase: 'play', turn: 0, trick: [], declarer: 0, trump: null });
    render();
  });
  await sleep(500);
  const HAND = '#hand .card';
  const lefts = () => page.$$eval(HAND, cards => cards.map(c => Math.round(c.getBoundingClientRect().left)).join());
  const selected = () => page.evaluate(async () => (await import('/games/tysiacha/state.js')).state.selected);
  await page.mouse.move(5, 5);
  await sleep(250);
  const still = await lefts();
  const points = await handPoints(page, HAND);
  for (const p of points) {
    await page.mouse.move(p.x, p.y);
    await sleep(220);
    assert(await lefts() === still, 'pointing at a card moved the others');
  }
  const key = await page.$$eval(HAND, cards => cards[2].dataset.k);
  await shakyPress(page, { x: points[2].right - 3, y: points[2].y }, 10, 4);
  assert(await selected() === key, `a press that drifted on to the next card selected ${await selected()}, not ${key}`);
  // The selected card has risen; its lower edge is bare table now, and still means the card.
  await shakyPress(page, { x: points[2].x, y: points[2].bottom - 4 }, 0, 0);
  assert(await selected() === null, 'pressing where the raised card was did not put it back');
});

await test('tysiacha: on a phone, giving away two of ten cards works in two rows, and trumps are gold (p1-88)', async page => {
  await page.setViewport({ width: 412, height: 839, isMobile: true, hasTouch: true });
  await page.goto(base + '/games/tysiacha/', { waitUntil: 'load' });
  await sleep(500);
  await page.evaluate(async () => {
    const { state } = await import('/games/tysiacha/state.js');
    const { newMatch } = await import('/games/tysiacha/gameplay.js');
    const { render } = await import('/games/tysiacha/ui.js');
    document.querySelectorAll('.overlay').forEach(o => o.classList.add('hidden'));
    newMatch();
    state.session++;   // stops the computers' pending moves
    const c = x => ({ r: x.slice(0, -1), s: x.slice(-1) });
    Object.assign(state, { phase: 'exchange', declarer: 0, trump: 'S', give: [], selected: null });
    state.players[0].hand = ['AH', 'KH', 'QH', '10C', 'JC', 'AD', 'KD', 'KS', 'QS', '9S'].map(c);
    render();
  });
  await sleep(450);
  const give = () => page.evaluate(async () => (await import('/games/tysiacha/state.js')).state.give.join());
  const tapAt = async (key, x, y) => {
    const r = await page.$eval(`#hand .card[data-k="${key}"]`, el => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height }; });
    await page.touchscreen.tap(r.l + r.w * x, r.t + r.h * y);
    await sleep(300);
  };
  await tapAt('KH', 0.2, 0.2);
  assert(await give() === 'KH', 'gave ' + await give());
  await tapAt('KD', 0.2, 0.32);   // in the second row, over the foot of the raised king of hearts
  assert(await give() === 'KH,KD', 'the card below a raised one could not be chosen: ' + await give());
  const gold = await page.$$eval('#hand .card', cards => cards.filter(c => getComputedStyle(c).backgroundColor === 'rgb(255, 215, 102)').map(c => c.dataset.k).join());
  assert(gold === 'KS,QS,9S', 'gold cards: ' + gold);
});

await test('gallery: tiles hold still under the pointer, and a shaky press anywhere on one opens the game (p1-66)', async page => {
  await page.setViewport({ width: 1100, height: 800 });
  await page.goto(base + '/', { waitUntil: 'load' });
  const box = () => page.$eval('.game-card', c => { c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return { left: r.left, top: r.top, bottom: r.bottom, right: r.right }; });
  const before = await box();
  await page.mouse.move(before.left + 60, before.bottom - 2);
  await sleep(300);
  assert((await box()).top === before.top, 'the tile moved when pointed at');
  for (const at of [{ x: before.left + 60, y: before.top + 30 }, { x: (before.left + before.right) / 2, y: before.bottom - 30 }]) {
    await page.goto(base + '/', { waitUntil: 'load' });
    await box();
    await shakyPress(page, at, 12, 6);
    await sleep(300);
    assert(new URL(page.url()).pathname === '/games/hidden-object/', 'the press did not open the game: ' + page.url());
  }
});

await test('gallery: every game has a cover, the last game leads, and arrow keys walk the tiles (p1-78)', async page => {
  await page.setViewport({ width: 1100, height: 800 });
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('arcade_start', 'games'); });
  await page.reload({ waitUntil: 'load' });
  const lead = () => page.$eval('#lastPlayed', a => a.getAttribute('href'));
  assert(await lead() === 'games/durak/', 'a first visit should start with Durak');
  await page.evaluate(() => {
    localStorage.setItem('lastPlayed_mazeWarden', Date.now());
    localStorage.setItem('lastPlayed_riverRun', Date.now() - 9e7);
    localStorage.setItem('blackHoleInOne_bestRound', '0');
  });
  await page.reload({ waitUntil: 'load' });
  assert(await lead() === 'games/maze-warden/', 'the last game played should lead');
  const recent = await page.$$eval('.recent-card', all => all.map(a => a.getAttribute('href')));
  assert(recent.join() === 'games/maze-warden/,games/river-run/', 'Recently played should list every game, the last one first: ' + recent);
  assert(await page.$eval('#meta-blackHoleInOne', e => e.textContent) === 'Best round E', 'a round at par is a best round');
  const blank = await page.$$eval('main img', all => all.filter(i => !i.naturalWidth && i.offsetParent).map(i => i.src));
  assert(!blank.length, 'missing pictures: ' + blank);
  const at = () => page.evaluate(() => document.activeElement.getAttribute('href'));
  const walk = async key => { await page.keyboard.press(key); return at(); };
  assert(await walk('ArrowDown') === 'games/maze-warden/', 'the first arrow key should pick the first tile');
  assert(await walk('ArrowRight') === '3d.html', 'right should reach the town');
  assert(await walk('ArrowLeft') === 'games/maze-warden/', 'left should come back');
  assert(await walk('ArrowDown') === 'season.html', 'down should reach the season');
  assert(await walk('ArrowDown') === 'prizes.html', 'down should reach the prizes');
  assert(await walk('ArrowRight') === 'stats.html', 'right should reach your stats');
  await walk('ArrowLeft');
  await walk('ArrowDown');
  assert(await walk('ArrowDown') === 'games/hidden-object/', 'down should reach the games');
  assert(await walk('ArrowRight') === 'games/keypad-quest/', 'right should reach the next game');
  await Promise.all([page.waitForNavigation(), page.keyboard.press('Enter')]);
  assert(new URL(page.url()).pathname === '/games/keypad-quest/', 'Enter should open the chosen game');
});

await test('gallery: the arcade opens where you like to start, the town or the games (p1-108)', async page => {
  await page.setViewport({ width: 390, height: 844 });
  const at = () => new URL(page.url()).pathname;
  // Opening it again: a new visit has nothing in sessionStorage and comes from nowhere.
  const open = async (hash = '') => {
    await page.evaluate(() => sessionStorage.clear());
    await page.goto('about:blank');
    await page.goto(base + '/' + hash, { waitUntil: 'load' });
    await sleep(500);
  };
  const tiles = () => page.$$eval('#bigRow > .tile', all => all.filter(t => t.offsetParent).map(t => t.id).join());
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await open();
  assert(at() === '/' && await tiles() === 'startCard,lastPlayed', 'a first visit should ask: ' + at() + ' ' + await tiles());

  await page.click('#startGames');
  assert(await tiles() === 'lastPlayed,townTile', 'the games should lead: ' + await tiles());
  await open();
  assert(at() === '/' && await tiles() === 'lastPlayed,townTile', 'it asked again, or left Home');

  await page.evaluate(() => localStorage.removeItem('arcade_start'));
  await open();
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#startTown')]);
  assert(at() === '/3d.html', 'the town did not open');
  await open();
  assert(at() === '/3d.html', 'the arcade should open in the town');
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#ks-back')]);
  await sleep(500);
  assert(at() === '/' && await tiles() === 'townTile,lastPlayed', 'Back from the town should reach Home and stay: ' + at());
  await page.reload({ waitUntil: 'load' });
  await sleep(300);
  assert(at() === '/', 'a reload left Home');
  await open('#saves');
  assert(at() === '/', 'a link to Export and import went to the town');

  await page.keyboard.press('Escape');
  await sleep(300);
  await page.click('#settings-hamburger-btn');
  await sleep(400);
  await page.evaluate(() => [...document.querySelectorAll('#settings-start-row button')].find(b => b.textContent === 'Games').click());
  assert(await tiles() === 'lastPlayed,townTile', 'the menu should change it at once: ' + await tiles());
  await open();
  assert(at() === '/', 'the menu did not change where it opens');
  await page.evaluate(() => localStorage.clear());
});

await test('durak: hot-seat skips the pass-device cover for a forced pass', async page => {
  // Seat 0 passes with a playable card in hand. Seat 2 can throw nothing, so
  // its pass is forced: no cover for it — the bout closes and the cover names
  // seat 1, who leads next.
  await durakStart(page, 'hotseat', 3, {
    deck: [[6, 3], [8, 3], [11, 3], [12, 3], [13, 3], [14, 3]],
    attacker: 0, defender: 1, priority: 0, attacks: [[7, 1]], defenses: [[10, 1]],
    hands: [[[7, 2], [9, 3]], [[6, 2], [8, 2]], [[11, 2]]]
  });
  const before = await durakState(page);
  assert(!before.passHidden && before.dimmed.length === 1, 'precondition: Pass offered, only 9♦ dimmed — ' + JSON.stringify(before));
  await page.click('#btn-pass');
  await sleep(200);
  const s = await durakState(page);
  assert(s.discard === 2, 'bout did not close after the forced pass: ' + JSON.stringify(s));
  assert(s.phase === 'passDevice' && s.reveal === 1, 'cover should be for seat 1 (next leader), got ' + JSON.stringify(s));
});

// ── Durak: defense choices inline (p1-23) and tap-to-target (p1-22) ─────────

await test('durak: a card that can transfer or beat opens the inline bar, not a modal (p1-23)', async page => {
  // CPU 2 attacks you with 6♠. Your 6♥ is trump: it can beat the 6♠ or transfer it on.
  await durakStart(page, 'ai', 3, {
    deck: [[6, 3], [8, 3], [11, 3], [12, 3], [13, 3], [14, 3]],
    attacker: 2, defender: 0, priority: 0, attacks: [[6, 1]], defenses: [null],
    hands: [[[6, 4], [9, 3]], [[7, 1], [8, 1], [12, 2]], [[13, 1]]],
    extra: { variantPerevodnoy: true, attacksThisGame: 5 }
  });
  assert(!(await page.$('#choice-overlay')), 'the old choice modal is still in the page');
  await page.click('#human-hand .card-btn[data-card-id="64"]');
  let s = await durakState(page);
  assert(s.bar && s.bar.transfer && s.bar.beat && !s.bar.hint, 'expected Transfer + Beat in the bar: ' + JSON.stringify(s.bar));
  assert(s.selected.includes('64') && s.defenses[0] === null, 'card should be selected, not played: ' + JSON.stringify(s));
  await page.click('#human-hand .card-btn[data-card-id="64"]');           // tap again: cancel
  s = await durakState(page);
  assert(!s.bar && !s.selected.length, 'tapping the selected card again did not cancel');
  await page.click('#human-hand .card-btn[data-card-id="64"]');
  await page.click('#opponents');                                          // tap elsewhere: cancel
  s = await durakState(page);
  assert(!s.bar && !s.selected.length, 'tapping elsewhere did not cancel');
  await page.click('#human-hand .card-btn[data-card-id="64"]');
  await page.click('#btn-choice-beat');
  s = await durakState(page);
  assert(s.defenses[0] === '64' && !s.bar, 'Beat did not cover the attack: ' + JSON.stringify(s));
});

await test('durak: with 2 open attacks, tap a card then the attack it covers; unambiguous taps still play at once (p1-22)', async page => {
  // After a transfer you face 6♠ and 6♣. 7♥ (trump) beats both — you choose; 8♣ beats only 6♣.
  const table = {
    deck: [[6, 3], [8, 3], [11, 3], [12, 3], [13, 3], [14, 3]],
    attacker: 2, defender: 0, priority: 0, attacks: [[6, 1], [6, 2]], defenses: [null, null],
    hands: [[[7, 4], [8, 2], [10, 1], [12, 3]], [[7, 1], [9, 1], [12, 2]], [[13, 1], [11, 1]]]
  };
  await durakStart(page, 'ai', 3, table);
  await page.click('#human-hand .card-btn[data-card-id="74"]');
  let s = await durakState(page);
  assert(JSON.stringify(s.targets) === '[0,1]', 'both attacks should glow as targets: ' + JSON.stringify(s.targets));
  assert(s.bar && s.bar.hint && !s.bar.beat && !s.bar.transfer, 'expected only the pick-an-attack hint: ' + JSON.stringify(s.bar));
  await page.click('#field .field-pair.is-target[data-attack-index="1"]');
  s = await durakState(page);
  assert(s.defenses[0] === null && s.defenses[1] === '74', '7♥ should cover the tapped 2nd attack: ' + JSON.stringify(s.defenses));
  await page.click('#human-hand .card-btn[data-card-id="101"]');        // one attack left: instant
  s = await durakState(page);
  assert(s.defenses[0] === '101', 'single open attack: the tap should play at once: ' + JSON.stringify(s.defenses));

  await durakStart(page, 'ai', 3, table);
  await page.click('#human-hand .card-btn[data-card-id="82"]');         // 2 open, but 8♣ fits only 6♣
  s = await durakState(page);
  assert(s.defenses[1] === '82' && !s.bar, 'a card with one possible target should play at once: ' + JSON.stringify(s));
});

// ── Durak: the status line says why you can't throw in (p1-56) ──────────────

await test('durak: shut out after a transfer — the line above your hand names the neighbours who may throw in (p1-56)', async page => {
  // Yev's bout: CPU 1 transferred to CPU 2, so only CPU 1 and CPU 3 sit next
  // to the defender. You hold a 10 and a J, matching the field, but sit across.
  const hands = [[[10, 3], [11, 3], [14, 2]], [[11, 1], [6, 2]], [[7, 2], [8, 2], [9, 2], [13, 1], [6, 1]], [[12, 1], [7, 3]]];
  const waitFor = async re => {
    let s;
    for (const deadline = Date.now() + 2000; Date.now() < deadline; await sleep(50)) {
      s = await durakState(page);
      if (re.test(s.status)) return s;
    }
    return s;
  };

  await durakStart(page, 'ai', 4, {
    deck: [], attacker: 1, defender: 2, priority: 1,
    attacks: [[10, 2], [10, 1], [11, 4]], defenses: [[11, 2], [12, 4], null], hands,
    extra: { phase: 'pileOn' }
  });
  let s = await waitFor(/may pile on/);
  assert(s.status === 'CPU 2 is taking — only CPU 1 and CPU 3 (next to them) may pile on',
    'pile-on should say who may pile on and why; got "' + s.status + '"');

  await durakStart(page, 'ai', 4, {
    deck: [], attacker: 1, defender: 2, priority: 1,
    attacks: [[10, 2], [10, 1]], defenses: [[11, 2], [12, 4]], hands
  });
  s = await waitFor(/may throw in/);
  assert(s.status === 'Only CPU 1 and CPU 3 (next to CPU 2) may throw in',
    'a throw-in round should say who may throw in; got "' + s.status + '"');
});

// ── Durak: the lowest trump leads (p1-57) ───────────────────────────────────

// Math.random pinned to 0.3 for the shuffle deals 3 players a hand where
// CPU 1 holds the lowest trump, 6❤ (8❤ is face up under the deck).
async function durakPlayPinnedDeal(page, mode) {
  await page.goto(DURAK, { waitUntil: 'load' });
  await page.evaluate(() => {
    localStorage.setItem('durak_perevodnoy', 'false');
  });
  await page.click('#mode-toggle [data-mode="' + mode + '"]');
  await page.click('#count-toggle [data-count="3"]');
  await page.evaluate(() => { window.__random = Math.random; Math.random = () => 0.3; });
  await page.click('#btn-play');
  await page.evaluate(() => { Math.random = window.__random; });
}

const durakLog = page => page.evaluate(async () => {
  const { state } = await import('/games/durak/state.js');
  return { bout: state.boutNum, log: state.log.map(e => ({ type: e.type, seat: e.seat })),
           status: document.getElementById('status-display').textContent };
});

await test('durak: the lowest trump leads — a computer holding it attacks first on its own (p1-57)', async page => {
  await durakPlayPinnedDeal(page, 'ai');
  const opening = await page.evaluate(async () => {
    const { state } = await import('/games/durak/state.js');
    const { eventText } = await import('/games/durak/log.js');
    return {
      attacker: state.attackerSeat, defender: state.defenderSeat, priority: state.prioritySeat,
      lead: state.openingLead.card.id, trump: state.trumpCard.id,
      log: state.log.map(eventText),
      status: document.getElementById('status-display').textContent
    };
  });
  assert(opening.trump === '84' && opening.lead === '64', 'the pinned deal changed: ' + JSON.stringify(opening));
  assert(opening.attacker === 1 && opening.priority === 1 && opening.defender === 2,
    'CPU 1 holds the lowest trump and should lead against CPU 2: ' + JSON.stringify(opening));
  assert(opening.status === 'CPU 1 has the lowest trump, 6❤, and attacks first',
    'the opening line should say who leads and why; got "' + opening.status + '"');
  assert(opening.log[0] === opening.status, 'the log should open with the same line: ' + JSON.stringify(opening.log));

  // No input from you: CPU 1 attacks, then CPU 2 answers it.
  let s;
  const answered = log => log.some(e => e.seat === 2 && (e.type === 'defend' || e.type === 'take'));
  for (const deadline = Date.now() + 6000; Date.now() < deadline; await sleep(100)) {
    s = await durakLog(page);
    if (answered(s.log)) break;
  }
  const first = s.log.find(e => e.type === 'attack');
  assert(first && first.seat === 1, 'CPU 1 never made the first attack: ' + JSON.stringify(s));
  assert(answered(s.log), 'CPU 2 never answered the opening attack: ' + JSON.stringify(s));
  assert(!/lowest trump/.test(s.status), 'the opening line outlived the first attack: "' + s.status + '"');
});

await test('durak: hot-seat — the pass-device cover goes to the player holding the lowest trump (p1-57)', async page => {
  await durakPlayPinnedDeal(page, 'hotseat');
  const cover = await page.evaluate(() => document.getElementById('pass-device-name').textContent);
  assert(cover === 'Player 2', 'the opening cover should name Player 2 (seat 1), got "' + cover + '"');
  await page.click('#pass-device-overlay');
  await sleep(200);
  const status = await page.evaluate(() => document.getElementById('status-display').textContent);
  assert(status === 'You have the lowest trump, 6❤, and attack first',
    'the leader should be told why they go first; got "' + status + '"');
});

await test('pachinko-bazaar: a drop by keyboard, a bought item in the bag, and starting over asks first (p1-79)', async page => {
  await page.goto(base + '/games/pachinko-bazaar/');
  await page.click('#btn-start');
  const read = () => page.evaluate(async () => {
    const { state } = await import('/games/pachinko-bazaar/state.js');
    return { mode: state.mode, drops: state.drops, floats: state.floats.length, round: state.round, owned: Object.keys(state.owned) };
  });
  const until = async (done, what) => {
    let s;
    for (const deadline = Date.now() + 15000; Date.now() < deadline; await sleep(100)) if (done(s = await read())) return s;
    throw new Error(what + ': ' + JSON.stringify(s));
  };
  await page.keyboard.press('Space');
  const s = await until(x => x.mode !== 'drop', 'the first orb never landed');
  assert(s.drops === 4 || s.mode === 'shop', 'one orb should be used: ' + JSON.stringify(s));
  await until(x => x.floats === 0, 'floating scores stayed on the board after the drop');

  if (s.mode === 'aim') {
    await page.evaluate(async () => { (await import('/games/pachinko-bazaar/state.js')).state.roundScore = 800; });
    await page.keyboard.press('Space');
  }
  await page.waitForSelector('#shop:not(.hidden)', { timeout: 15000 });
  await page.evaluate(() => document.querySelector('.shop-item:not(:disabled)').click());
  await page.evaluate(() => document.getElementById('btn-continue').click());
  assert((await read()).owned.length === 1, 'buying from the shop should give one item');
  assert(await page.evaluate(() => document.querySelectorAll('#bag button').length) === 1, 'the bought item should show in the bag');

  await page.click('#btn-restart');
  assert((await read()).round === 2, 'starting over should ask before it throws the run away');
  await page.click('#btn-restart-yes');
  const fresh = await read();
  assert(fresh.round === 1 && fresh.owned.length === 0, 'starting over should reset the run: ' + JSON.stringify(fresh));
});


// ── How to play, in pictures ────────────────────────────────────────────────────────────

const helpOf = page => page.evaluate(() => { const help = KamekoSettings.describe().actions.find(a => a.id === 'help'); if (help) help.act(); });
for (const [slug, cards, next] of [['durak', 6, '.all-rules summary'], ['tysiacha', 6, '#ht-body summary'], ['keypad-quest', 6, '#btn-help-close'], ['materials-run', 6, '#close-howto-button'],
  ['maze-warden', 4, '#howtoCloseBtn'], ['pachinko-bazaar', 4, '#btn-start'], ['river-run', 4, '#start-button'], ['hidden-object', 2, '#startGameButton'], ['black-hole-in-one', 4], ['astro-salon', 6]]) {
  await test(`how to play: ${slug} shows it in ${cards} pictures, and they fit a small phone`, async page => {
    for (const [width, height] of [[375, 667], [375, 553], [844, 390]]) {
      await page.setViewport({ width, height });
      await page.goto(base + `/games/${slug}/`, { waitUntil: 'load' });
      await sleep(400);
      await helpOf(page);
      await sleep(400);
      const shown = await page.evaluate(next => {
        const list = [...document.querySelectorAll('.how')].find(l => l.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
        const inView = el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; };
        return list && { cards: list.children.length, inView: inView(list) && (!next || inView(document.querySelector(next))),
          whole: [...list.querySelectorAll('b')].every(b => b.scrollWidth <= b.clientWidth + 1), words: Math.max(...[...list.querySelectorAll('b')].map(b => b.textContent.split(' ').length)) };
      }, next);
      assert(shown && shown.cards === cards && shown.inView && shown.whole && shown.words <= 8, `at ${width} × ${height}: ` + JSON.stringify(shown));
    }
  });
}

await browser.close();
server.close();

console.log('');
if (failures) {
  console.error('E2E FAILED: ' + failures + ' test(s).');
  process.exit(1);
}
console.log('E2E passed: ' + results.length + ' test(s).');
