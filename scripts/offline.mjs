// offline.mjs — checks the installed app in a real browser: every arcade page
// opens with the server gone, updates arrive whole, and saves can be backed up.
//
// Run:  npm run offline    (needs `npm install` once, and Google Chrome)
//       npm run offline -- <word>    only the tests whose name has that word
// Override the browser binary with CHROME_PATH if Chrome lives elsewhere.

import http from 'node:http';
import crypto from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg'
};

const sleep = ms => new Promise(r => setTimeout(r, ms));
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
async function until(what, fn, timeout = 20000) {
  for (const end = Date.now() + timeout; Date.now() < end; await sleep(150)) {
    // A page that is reloading throws; ask again.
    const value = await Promise.resolve().then(fn).catch(() => null);
    if (value) return value;
  }
  throw new Error('timed out waiting for ' + what);
}

// A site of its own per test, served under a subfolder like GitHub Pages.
// `changed` holds files that differ from the ones on disk.
async function openSite() {
  const site = { down: false, changed: new Map() };
  const read = file => site.changed.has(file) ? site.changed.get(file) : fs.readFile(path.join(ROOT, file));
  const server = http.createServer(async (req, res) => {
    if (site.down) { req.socket.destroy(); return; }
    try {
      const url = new URL(req.url, 'http://x');
      let file = decodeURIComponent(url.pathname).replace(/^\/arcade\//, '');
      if (file === '' || file.endsWith('/')) file += 'index.html';
      if (!path.join(ROOT, file).startsWith(ROOT)) throw new Error('outside');
      const body = await read(file);
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end('not found');
    }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  site.base = 'http://127.0.0.1:' + server.address().port + '/arcade/';

  // Publishes a new version with these files changed. `lagging` files are in the
  // new list, but the server still hands out the old copy.
  site.deploy = async (files, lagging = {}, news = '') => {
    const version = JSON.parse(await read('version.json'));
    version.version++;
    version.timestamp++;
    if (news) version.news = [{ version: version.version, text: news }];
    const all = { ...files, 'version.json': JSON.stringify(version) };
    let list = String(await read('offline-files.js'));
    for (const [file, body] of Object.entries({ ...all, ...lagging })) {
      const hash = crypto.createHash('sha256').update(body).digest('hex').slice(0, 16);
      list = list.replace(new RegExp('("' + file.replaceAll('.', '\\.') + '": )"\\w+"'), '$1"' + hash + '"');
    }
    for (const [file, body] of Object.entries(all)) site.changed.set(file, body);
    site.changed.set('offline-files.js', list);
    return version.version;
  };
  site.close = () => { server.closeAllConnections(); server.close(); };
  return site;
}

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new'
});
let failures = 0, passed = 0;

const only = process.argv[2];
async function test(name, fn) {
  if (only && !name.includes(only)) return;
  const site = await openSite();
  const context = await browser.createBrowserContext();
  const errors = [];
  const open = async (url = '') => {
    const page = await context.newPage();
    await page.setViewport({ width: 390, height: 844 });
    page.on('pageerror', err => errors.push(page.url() + ': ' + (err && err.message || err)));
    await page.evaluateOnNewDocument(() => {
      window.KAMEKO_OFFLINE = true;
      // Drawing the town without a graphics card holds everything else up for a minute.
      if (location.pathname.endsWith('/3d.html')) window.requestAnimationFrame = () => 0;
    });
    await page.goto(site.base + url, { waitUntil: 'load' });
    return page;
  };
  const saved = page => until('the arcade to be saved', () => page.evaluate(() => !!navigator.serviceWorker.controller));
  try {
    await fn({ site, open, saved });
    assert(!errors.length, 'page error(s): ' + errors.join(' | '));
    passed++;
    console.log('✓ ' + name);
  } catch (err) {
    failures++;
    console.error('✗ ' + name + '\n    ' + err.message);
  } finally {
    await context.close();
    site.close();
  }
}

const runningVersion = page => page.evaluate(() => fetch(
  document.querySelector('script[src*="settings.js"]').src.replace('shared/settings.js', 'version.json')
).then(r => r.json()).then(v => v.version));

await test('every arcade and Lab page opens with the server gone, with nothing missing', async ({ site, open, saved }) => {
  const home = await open();
  await saved(home);
  site.down = true;
  const pages = ['', 'index.html', '3d.html', 'drafts/'];
  for (const dir of ['games', 'drafts']) {
    for (const entry of await fs.readdir(path.join(ROOT, dir), { withFileTypes: true })) {
      if (entry.isDirectory()) pages.push(dir + '/' + entry.name + '/');
    }
  }
  const missing = [];
  // The browser's own guess at /favicon.ico is outside the arcade's folder, and the
  // update check (version.json?t=…) always asks the live site.
  const note = url => { if (!url.endsWith('/favicon.ico') && !/version\.json\?t=\d+$/.test(url)) missing.push(home.url() + ' → ' + url); };
  home.on('requestfailed', req => note(req.url()));
  home.on('response', res => { if (res.status() >= 400) note(res.url()); });
  for (const url of pages) {
    await home.goto(site.base + url, { waitUntil: 'load' });
    await sleep(500);
  }
  assert(pages.length > 16, 'found too few pages: ' + pages.length);
  assert(!missing.length, 'not available offline:\n    ' + missing.join('\n    '));
});

await test('offline, an address without its slash still opens, and a page that isn’t saved says so', async ({ site, open, saved }) => {
  const page = await open();
  await saved(page);
  site.down = true;
  await page.goto(site.base + 'games/durak?x=1');
  assert(page.url() === site.base + 'games/durak/?x=1', 'expected the slash back, got ' + page.url());
  await page.goto(site.base + 'studio/');
  const text = await page.evaluate(() => document.body.innerText);
  assert(/needs a connection/.test(text), 'expected the no-connection page, got: ' + text.slice(0, 80));
});

await test('saved files answer byte ranges, which Safari needs to play audio', async ({ open, saved }) => {
  const page = await open();
  await saved(page);
  const got = await page.evaluate(async () => {
    const ask = range => fetch('version.json', { headers: { Range: range } })
      .then(async r => [r.status, (await r.arrayBuffer()).byteLength, r.headers.get('Content-Range')]);
    const size = (await (await fetch('version.json')).arrayBuffer()).byteLength;
    return { size, first: await ask('bytes=0-3'), rest: await ask('bytes=5-'), last: await ask('bytes=-4') };
  });
  const s = got.size;
  assert(JSON.stringify(got.first) === JSON.stringify([206, 4, 'bytes 0-3/' + s]), JSON.stringify(got));
  assert(JSON.stringify(got.rest) === JSON.stringify([206, s - 5, 'bytes 5-' + (s - 1) + '/' + s]), JSON.stringify(got));
  assert(JSON.stringify(got.last) === JSON.stringify([206, 4, 'bytes ' + (s - 4) + '-' + (s - 1) + '/' + s]), JSON.stringify(got));
});

await test('a song is saved the first time it plays, and then plays and seeks offline', async ({ site, open, saved }) => {
  const page = await open();
  await saved(page);
  const ask = range => page.evaluate(range => fetch('shared/music/lava-music.mp3', { headers: { Range: range } })
    .then(async r => [r.status, (await r.arrayBuffer()).byteLength]), range);
  await ask('bytes=0-');
  await until('the song to be saved', () => page.evaluate(async () => {
    const saved = await (await caches.open('kameko-offline')).matchAll();
    return saved.some(r => r.headers.get('Content-Type') === 'audio/mpeg');
  }));
  site.down = true;
  // The server drops everything from here on, so an answer comes from the saved copy.
  const got = await ask('bytes=2000000-2000999');
  assert(JSON.stringify(got) === '[206,1000]', 'expected a seek to work, got ' + JSON.stringify(got));
});

const newHome = async () => String(await fs.readFile(path.join(ROOT, 'index.html'))).replace('<body>', '<body data-new="yes">');

await test('opening home after a deploy moves to the new version by itself', async ({ site, open, saved }) => {
  const page = await open();
  await saved(page);
  const version = await site.deploy({ 'index.html': await newHome() });
  await page.goto(site.base, { waitUntil: 'load' });
  await until('the new home page', () => page.evaluate(() => document.body.dataset.new === 'yes'));
  assert(await runningVersion(page) === version, 'version.json should match the new version');
});

await test('home left open moves to the new version when you come back to it', async ({ site, open, saved }) => {
  await saved(await open());
  const page = await open();
  await sleep(10500); // past the first seconds, when any new version is taken
  const version = await site.deploy({ 'index.html': await newHome() });
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await until('the new home page', () => page.evaluate(() => document.body.dataset.new === 'yes'));
  assert(await runningVersion(page) === version, 'version.json should match the new version');
});

await test('right after a deploy, the home-screen name and icon are already the new ones, and still there offline', async ({ site, open, saved }) => {
  const page = await open();
  await saved(page);
  const icon = 'shared/icons/icon-180.png';
  await site.deploy({ 'manifest.webmanifest': '{"name":"New"}', [icon]: 'new icon' }, { 'shared/utils.js': '// keeps the old version running' });
  const ask = () => page.evaluate(icon => Promise.all(['manifest.webmanifest', icon].map(f => fetch(f).then(r => r.text()))), icon);
  const got = await ask();
  assert(got[0] === '{"name":"New"}' && got[1] === 'new icon', 'the saved copy handed out the old name or icon');
  site.down = true;
  assert(/Vibe Arcade/.test((await ask())[0]), 'offline should fall back to the saved copy');
});

await test('the Lab’s list moves to the new version by itself and says what’s new', async ({ site, open, saved }) => {
  const page = await open('drafts/');
  await saved(page);
  const lab = String(await fs.readFile(path.join(ROOT, 'drafts/index.html'))).replace('<body>', '<body data-new="yes">');
  await site.deploy({ 'drafts/index.html': lab }, {}, 'Tile Test, a new puzzle');
  await page.goto(site.base + 'drafts/', { waitUntil: 'load' });
  await until('the new list', () => page.evaluate(() => document.body.dataset.new === 'yes'));
  await until('what’s new', () => page.evaluate(() => /Tile Test/.test(document.getElementById('kameko-update-banner').textContent)));
});

await test('a Lab prototype says there is an update, and Update runs it', async ({ site, open, saved }) => {
  await saved(await open());
  const page = await open('drafts/flow-glider/');
  const version = await site.deploy({ 'index.html': await newHome() }, {}, 'Tile Test');
  await page.evaluate(() => { window.sameVisit = true; document.dispatchEvent(new Event('visibilitychange')); });
  await until('the notice', () => page.evaluate(() => /Tile Test/.test(document.getElementById('kameko-update-banner').textContent)));
  assert(!await page.$('#settings-hamburger-btn'), 'a prototype has no menu button');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/prototype.png' });
  await page.click('.ks-update-go');
  await until('the reload', () => page.evaluate(() => !window.sameVisit && document.readyState === 'complete'));
  assert(await runningVersion(page) === version, 'the prototype should run the new version');
});

await test('a page that was away while another one saved the update still offers it', async ({ site, open, saved }) => {
  await saved(await open());
  const page = await open('games/durak/');
  // As if it was frozen: it never hears about the new version.
  await page.evaluate(() => navigator.serviceWorker.addEventListener('controllerchange', e => e.stopImmediatePropagation(), true));
  await page.evaluate(() => { window.realFetch = window.fetch; window.fetch = () => Promise.reject(new Error('frozen')); });
  const version = await site.deploy({ 'index.html': await newHome() });
  const other = await open();
  await until('the other page to update', async () => await runningVersion(other) === version);
  assert(!await page.$('#settings-hamburger-btn.has-update'), 'it should not know yet');
  await page.bringToFront();
  await page.evaluate(() => { window.fetch = window.realFetch; document.dispatchEvent(new Event('visibilitychange')); });
  await until('the dot', () => page.$('#settings-hamburger-btn.has-update'));
});

await test('in a game, an update puts a dot on ☰, and Update in the menu runs it', async ({ site, open, saved }) => {
  await saved(await open());
  const page = await open('games/durak/');
  const version = await site.deploy({ 'index.html': await newHome() }, {}, 'Block Fall, a new puzzle in the Lab');
  await page.evaluate(() => { window.sameVisit = true; document.dispatchEvent(new Event('visibilitychange')); });
  await until('the dot', () => page.$('#settings-hamburger-btn.has-update'));
  assert(await page.evaluate(() => window.sameVisit && !document.getElementById('kameko-update-banner')),
    'nothing should cover the game');
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/game.png' });
  await page.evaluate(() => KamekoSettings.openDrawer());
  await sleep(400);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/menu.png' });
  await page.click('#settings-update .ks-update-go');
  await until('the reload', () => page.evaluate(() => !window.sameVisit && document.readyState === 'complete'));
  assert(await runningVersion(page) === version, 'the game should run the new version');
});

await test('home in use shows a notice; closing it leaves the dot', async ({ site, open, saved }) => {
  await saved(await open());
  const page = await open();
  await page.evaluate(() => { performance.now = () => 1e7; }); // open for a while
  await site.deploy({ 'index.html': await newHome() }, {}, 'Block Fall, a new puzzle in the Lab');
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => { r.update(); }));
  await until('the notice', () => page.$('#kameko-update-banner'));
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/home.png' });
  await page.click('.ks-update-close');
  assert(!await page.$('#kameko-update-banner') && await page.$('#settings-hamburger-btn.has-update'), 'the dot should stay');
});

for (const [url, width] of [['', 390], ['drafts/', 390], ['drafts/flow-glider/', 390], ['3d.html', 1280], ['season.html', 390]]) {
  await test('the update notice on ' + (url || 'home') + ' closes with ×, Esc or a tap elsewhere, and stays closed', async ({ site, open, saved }) => {
    await saved(await open());
    const page = await open(url);
    await page.setViewport({ width, height: 800 });
    await page.evaluate(() => { const now = performance.now.bind(performance); performance.now = () => now() + 1e7; }); // open for a while
    const shown = () => page.$('#kameko-update-banner');
    const ask = () => page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
    const front = !url || url === 'drafts/';
    const arrive = async news => {
      await site.deploy({ 'offline-test.txt': news }, {}, news);
      // Asked the way a browser does, because Home would take the update when it comes back.
      await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => { r.update(); }));
      await until('the notice', shown);
      await sleep(1100);
    };
    await arrive('Tile Test');
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + (url || 'home').replace(/\W/g, '') + '.png' });
    await page.click('.ks-update-close');
    assert(!await shown(), '× should close it');
    if (!front) {
      await ask();
      await sleep(600);
      assert(!await shown(), 'it should stay closed for that version');
    }
    if (!url.startsWith('drafts/flow')) assert(await page.$('#settings-hamburger-btn.has-update'), '☰ should keep the update');
    await arrive('Tile Test two');
    await page.keyboard.press('Escape');
    assert(!await shown(), 'Esc should close it');
    await arrive('Tile Test three');
    await page.mouse.click(width - 8, 300);
    assert(!await shown(), 'a tap elsewhere should close it');
  });
}

await test('a page left open since the arcade was first saved still hears of an update', async ({ site, open, saved }) => {
  const page = await open('games/durak/');
  await saved(page);
  await site.deploy({ 'index.html': await newHome() });
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => { r.update(); }));
  await until('the dot', () => page.$('#settings-hamburger-btn.has-update'));
});

for (const event of ['focus', 'online']) {
  await test('a game that only hears “' + event + '” when it comes back finds the update', async ({ site, open, saved }) => {
    await saved(await open());
    const page = await open('games/durak/');
    await sleep(2500); // past the look every page takes when it opens
    await site.deploy({ 'index.html': await newHome() });
    await page.evaluate(event => { window.dispatchEvent(new Event(event)); }, event);
    await until('the dot', () => page.$('#settings-hamburger-btn.has-update'));
  });
}

await test('an app window closed for two versions opens into the newest one', async ({ site }) => {
  const userDataDir = await fs.mkdtemp(path.join((await import('node:os')).tmpdir(), 'kameko-app-'));
  const launch = async () => {
    const app = await puppeteer.launch({
      executablePath: browser.process().spawnfile, headless: 'new', userDataDir, args: ['--app=' + site.base + 'manifest.webmanifest']
    });
    const page = (await app.pages())[0];
    await page.evaluateOnNewDocument(() => { window.KAMEKO_OFFLINE = true; });
    await page.goto(site.base, { waitUntil: 'load' });
    return { app, page };
  };
  let { app, page } = await launch();
  try {
    await until('the arcade to be saved', () => page.evaluate(() => !!navigator.serviceWorker.controller));
    await app.close();
    await site.deploy({ 'season.html': '<p>one' });
    const version = await site.deploy({ 'index.html': await newHome() });
    ({ app, page } = await launch());
    await until('the new home page', () => page.evaluate(() => document.body.dataset.new === 'yes'));
    assert(await runningVersion(page) === version, 'it should skip to the newest version');
  } finally {
    await app.close();
    await fs.rm(userDataDir, { recursive: true, force: true });
  }
});

await test('a half-finished deploy changes nothing', async ({ site, open, saved }) => {
  const page = await open();
  await saved(page);
  const before = await runningVersion(page);
  await site.deploy({ 'index.html': await newHome() }, { 'shared/utils.js': '// not on the server yet' });
  await page.goto(site.base, { waitUntil: 'load' });
  await sleep(2500);
  assert(await runningVersion(page) === before && await page.evaluate(() => !document.body.dataset.new),
    'the old version should keep running whole');
});

await test('the menu opens the install panel, and saves go out and come back without a connection', async ({ open, saved }) => {
  const page = await open('games/durak/');
  await saved(page);
  await page.evaluate(() => { localStorage.setItem('durak_wins', '7'); KamekoSettings.openDrawer(); });
  await sleep(400);
  await page.evaluate(() => document.getElementById('settings-install-btn').click());
  await until('the panel', () => page.$('#ks-install[open]'));
  await until('the offline state', () => page.evaluate(() => /Saved on this device/.test(document.querySelector('.ks-install-offline').textContent)));
  assert(await page.evaluate(() => document.querySelectorAll('.ks-install-steps li').length >= 2), 'no install steps');

  await page.click('.ks-install-saves');
  await until('the saves panel', () => page.$('#ks-saves[open]'));
  await page.setOfflineMode(true);
  await page.click('.ks-saves-qr');
  await until('the QR code', () => page.$('.ks-saves-square svg'));
  const link = await page.evaluate(async () => {
    const m = await import(document.querySelector('script[src*="settings.js"]').src.replace('settings.js', 'saves.js'));
    return '#saves=' + (await m.pack(m.makeExport(localStorage, 'test'))).link;
  });
  await page.evaluate(() => { localStorage.setItem('durak_wins', '0'); window.sameVisit = true; });
  await page.type('.ks-saves-paste', ' ');
  await page.evaluate(text => {
    const box = document.querySelector('.ks-saves-paste');
    box.value = text;
    box.dispatchEvent(new Event('input', { bubbles: true }));
  }, link);
  await until('the review', () => page.$('.ks-saves-review:not([hidden])'));
  await page.click('.ks-saves-combine');
  await until('the reload', () => page.evaluate(() => !window.sameVisit && document.readyState === 'complete'));
  assert(await page.evaluate(() => localStorage.getItem('durak_wins')) === '7', 'the save should be back');
});

await test('home’s install row opens the panel', async ({ open }) => {
  const page = await open();
  await page.click('.install-row');
  await until('the panel', () => page.$('#ks-install[open]'));
  await page.click('.ks-install-close');
  await until('it to close', () => page.evaluate(() => !document.querySelector('#ks-install[open]') && !location.hash));
});

await browser.close();
if (failures) {
  console.error('\nOFFLINE FAILED: ' + failures + ' check(s).');
  process.exit(1);
}
console.log('\nOffline passed: ' + passed + ' checks.');
