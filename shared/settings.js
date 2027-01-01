/**
 * settings.js — Global settings panel for Kameko Studio
 *
 * Include in every page before </body>:
 *   <script src="path/to/shared/settings.js" data-gallery-depth="N"></script>
 *
 * data-gallery-depth: how many directory levels deep the page is relative to the root.
 *   0 = root (index.html, 3d.html)
 *   1 = drafts/index.html, the Lab's list
 *   2 = games/<name>/index.html
 *
 * data-menu="none" leaves out the ☰ menu and keeps the rest: offline support and
 * the update notice. The Lab's prototypes use it.
 *
 * Dispatches window events:
 *   'settingsOpened' — game should pause
 *   'settingsClosed' — game should resume
 *
 * Manages dark mode via:
 *   localStorage key: 'theme' = 'dark' | 'light'
 *   CSS class: body.dark-mode
 */

// A game on the 3D town's screen in VR: the browser gives it no frames there, so the town does
// (shared/3d/game-screen.js). This has to come before the game's own scripts run.
if (window.parent !== window) {
  try { if (window.parent.townKeepAlive) window.parent.townKeepAlive(window); } catch { /* another site's page */ }
}

(function () {
  const hasMenu = document.currentScript.dataset.menu !== 'none';

  // ─── Icons ───────────────────────────────────────────────────────────────────
  // Drawn, not typed: ☰, × and emoji sit wherever each page's font puts them.
  const ICONS = {
    menu: 'M4 7h16M4 12h16M4 17h16',
    close: 'M6 6l12 12M18 6L6 18',
    back: 'M15 5l-7 7 7 7',
    home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6',
    town: 'M3 20V10l5-4 5 4v10M13 20h8v-9l-4-3-4 3M7 20v-5h2v5M17 13v2',
    look: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z',
    install: 'M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14',
    saves: 'M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4',
    info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 7.5v.01',
    rules: 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13',
    stats: 'M5 20v-7M12 20V4M19 20v-11',
    list: 'M9 6h11M9 12h11M9 18h11M4.5 6v.01M4.5 12v.01M4.5 18v.01',
    restart: 'M4 12a8 8 0 1 0 2.5-5.800M4 4v5h5',
    watch: 'M8 5.5l10 6.5-10 6.5z',
    next: 'M9 6l6 6-6 6',
    game: 'M7.5 8h9a4.5 4.5 0 0 1 4.4 5.5l-.6 2.7a2.3 2.3 0 0 1-4 1L14.5 15h-5l-1.8 2.2a2.3 2.3 0 0 1-4-1l-.6-2.7A4.5 4.5 0 0 1 7.5 8zM8 10.5v3M6.5 12h3M16 11.5v.01M17.5 13v.01',
    settings: 'M4 8h8M18 8h2M4 16h2M12 16h8M15 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM9 13.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
    music: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z'
  };
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'ks-icon ks-icon-' + name);
    svg.setAttribute('aria-hidden', 'true');
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    line.setAttribute('d', ICONS[name]);
    svg.appendChild(line);
    return svg;
  }

  // ─── Versioning System ────────────────────────────────────────────────────────

  let loadedVersion = null; // Object: {version, buildDate, timestamp, news}

  function fetchVersionInfo(forceBypassCache = false) {
    const basePath = getGalleryPath().replace('index.html', '');
    const url = basePath + 'version.json' + (forceBypassCache ? '?t=' + Date.now() : '');
    const options = forceBypassCache ? { cache: 'no-store' } : {};
    return fetch(url, options)
      .then(res => res.json())
      .catch(() => null);
  }

  function initVersioning() {
    // Offline support serves version.json from the same saved version as the
    // rest of the page, so this is always the version that is running.
    fetchVersionInfo().then(data => {
      if (data) {
        loadedVersion = data;
        updateSettingsVersionDisplay();
        sayUpdated();
        checkForUpdates(); // registering the service worker again doesn't make Safari look
      }
    });

    document.addEventListener('visibilitychange', function() {
      if (!document.hidden) cameBack();
    });
    window.addEventListener('pageshow', function(e) {
      if (e.persisted) cameBack();
    });
    // An installed app can stay open for days, and a phone or a Mac doesn't always
    // report its return the same way, so each of these counts.
    window.addEventListener('focus', cameBack);
    window.addEventListener('online', function() { checkForUpdates(); });
    // On the way to a game: a reload now would cancel that.
    document.addEventListener('click', function(e) {
      if (e.target.closest && e.target.closest('a[href]')) shownAt = -Infinity;
    });
    // A page can stay open and in front for hours.
    setInterval(function() { if (!document.hidden) checkForUpdates(); }, 10 * 60 * 1000);
  }

  // When this page was last opened or brought back to the front.
  let shownAt = 0;
  function cameBack() {
    shownAt = performance.now();
    checkForUpdates();
  }

  const isNewer = version => !!version && !!loadedVersion && version.timestamp > loadedVersion.timestamp;

  // What changed after version number `since`, newest first.
  function newsSince(version, since) {
    return (version.news || []).filter(n => n.version > since).slice(0, 3).map(n => n.text).join(' · ');
  }

  // Home and the Lab's list move to a new version by themselves, so they say so.
  function sayUpdated() {
    if (!isFrontPage()) return;
    const before = Number(localStorage.getItem('arcade_seenVersion'));
    localStorage.setItem('arcade_seenVersion', loadedVersion.version);
    if (!before || before >= loadedVersion.version) return;
    const news = newsSince(loadedVersion, before);
    const text = el('div', 'ks-update-text');
    text.append(el('strong', null, 'Updated'), el('span', null, news ? 'New: ' + news : 'Version ' + loadedVersion.version));
    const notice = showNotice([text]);
    setTimeout(function() { notice.remove(); }, 7000);
  }

  // ─── Offline support (sw.js) ──────────────────────────────────────────────────
  // sw.js saves the whole arcade on the device and serves it from there. It
  // installs a new version in the background; the next page opened runs it.

  // Off on localhost, where saved files would hide the edit you just made.
  // Tests set KAMEKO_OFFLINE to turn it on.
  function offlineSupported() {
    return 'serviceWorker' in navigator && (location.protocol === 'https:' || window.KAMEKO_OFFLINE === true);
  }

  function initOffline() {
    if (!offlineSupported()) return;
    let hadVersion = !!navigator.serviceWorker.controller;
    const url = new URL(getGalleryPath().replace('index.html', '') + 'sw.js', location.href);
    navigator.serviceWorker.register(url, { updateViaCache: 'none' })
      .catch(err => console.warn('Offline support is off:', err));

    navigator.serviceWorker.addEventListener('controllerchange', function () {
      // The first one is the arcade being saved for the first time, not an update.
      const first = !hadVersion;
      hadVersion = true;
      if (first || updating) return;
      if (canMoveNow()) location.reload();
      else fetchVersionInfo().then(offerUpdate);
    });
  }

  // Home and the Lab's list have nothing to lose, so when one was just opened or
  // brought back to the front it moves to the new version by itself. Anywhere else
  // the player decides when.
  function canMoveNow() {
    return isFrontPage() && performance.now() - shownAt < 10000 &&
      !document.querySelector('#settings-overlay.open, dialog[open]') &&
      !(window.KamekoMusic && window.KamekoMusic.isPlaying());
  }

  function isHome() {
    return /(^|\/)(index(\.html)?)?$/.test(location.pathname) && getGalleryPath() === 'index.html';
  }

  function isLabList() {
    return /\/drafts\/(index(\.html)?)?$/.test(location.pathname);
  }

  function isFrontPage() {
    return isHome() || isLabList();
  }

  let updating = false;

  // Reloads into the newest version, once it is fully saved.
  // Resolves false if that didn't happen in time.
  async function applyUpdate() {
    if (!offlineSupported() || !navigator.serviceWorker.controller) {
      location.reload();
      return true;
    }
    updating = true;
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration) await registration.update().catch(() => {});
    for (let waited = 0; waited < 30000; waited += 500) {
      const ready = await fetchVersionInfo();
      if (isNewer(ready)) {
        location.reload();
        return true;
      }
      await new Promise(done => setTimeout(done, 500));
    }
    updating = false;
    return false;
  }

  function runUpdate(button) {
    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Updating…';
    applyUpdate().then(function (done) {
      if (done) return;
      button.disabled = false;
      button.textContent = label;
      showSettingsToast('The update isn’t ready yet. Try again in a minute.');
    });
  }

  async function checkForUpdates(again = false) {
    if (!loadedVersion || updating) return;
    if (!offlineSupported() || !navigator.serviceWorker.controller) {
      offerUpdate(await fetchVersionInfo(true));
      return;
    }
    // Another page may have saved the new version while this one was away.
    const saved = await fetchVersionInfo();
    if (isNewer(saved)) {
      if (canMoveNow()) location.reload();
      else offerUpdate(saved);
      return;
    }
    const live = await fetchVersionInfo(true);
    if (isNewer(live)) {
      // The offer comes from controllerchange, when the new version is saved.
      navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
    } else if (!live && !again) {
      // A phone that just woke up may need a moment to get its connection back.
      setTimeout(function() { checkForUpdates(true); }, 5000);
    }
  }

  // The newer version on offer: a dot on ☰ and a card at the top of the menu, on
  // every page. Outside the games there is a notice on the page too. In a game it
  // would cover the buttons at the bottom, such as Durak's Pass.
  let offer = null;

  function offerUpdate(newData) {
    if (!isNewer(newData)) return;
    offer = newData;
    const menuBtn = document.getElementById('settings-hamburger-btn');
    if (menuBtn) {
      menuBtn.classList.add('has-update');
      menuBtn.setAttribute('aria-label', 'Menu, update ready');
      const card = document.getElementById('settings-update');
      card.replaceChildren(...updateNotice());
      card.hidden = false;
    }
    if (!hasMenu || !inGame) showUpdateBanner();
  }

  function updateNotice() {
    const text = el('div', 'ks-update-text');
    text.appendChild(el('strong', null, 'Update ready'));
    const news = newsSince(offer, loadedVersion.version);
    text.appendChild(el('span', null, news ? 'New: ' + news : 'Version ' + offer.version));
    const updateBtn = el('button', 'ks-update-go', 'Update');
    updateBtn.addEventListener('click', function() { runUpdate(updateBtn); });
    return [text, updateBtn];
  }

  function showUpdateBanner() {
    const old = document.getElementById('kameko-update-banner');
    if (updating || Number(localStorage.getItem('arcade_closedUpdate')) === offer.version) return;
    if (old && old.version === offer.version) return;
    const { version } = offer;
    showNotice(updateNotice(), function() { localStorage.setItem('arcade_closedUpdate', version); }).version = version;
  }

  // A message over the page that never blocks it. Its ×, Esc and a tap anywhere else close it.
  // That tap still does what it was for: a notice shouldn't cost you a move.
  function showNotice(parts, onClose) {
    const old = document.getElementById('kameko-update-banner');
    if (old) old.remove();
    const banner = el('div');
    banner.id = 'kameko-update-banner';
    // A prototype's controls are at the bottom.
    if (!hasMenu) banner.className = 'at-top';
    banner.setAttribute('role', 'status');
    banner.since = performance.now();
    banner.close = function() { banner.remove(); if (onClose) onClose(); };
    const closeBtn = el('button', 'ks-update-close');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.appendChild(icon('close'));
    closeBtn.addEventListener('click', banner.close);
    banner.append(...parts, closeBtn);
    document.body.appendChild(banner);
    return banner;
  }

  // The notice you can see and close now, or null.
  function openNotice() {
    const banner = document.getElementById('kameko-update-banner');
    return banner && !updating && banner.checkVisibility() ? banner : null;
  }

  function updateSettingsVersionDisplay() {
    const el = document.getElementById('settings-version-display');
    if (el && loadedVersion) {
      el.textContent = 'Version ' + loadedVersion.version;
      el.title = loadedVersion.buildDate;
    }
  }

  // ─── Theme helpers ───────────────────────────────────────────────────────────

  function getSavedTheme() {
    return localStorage.getItem('theme') || 'dark';
  }

  function applyTheme(theme) {
    if (theme === 'dark') {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
  }

  // The sky you chose for the arcade's pages (shared/prizes.js); its colors are in settings.css.
  const chosenSky = localStorage.getItem('arcade_sky');
  if (chosenSky) document.documentElement.dataset.sky = chosenSky;

  function setTheme(theme) {
    localStorage.setItem('theme', theme);
    applyTheme(theme);
  }

  // ─── Dev Mode helpers ───────────────────────────────────────────────────────

  function isDevMode() {
    return localStorage.getItem('devMode') === 'true';
  }

  function setDevMode(enabled) {
    localStorage.setItem('devMode', String(enabled));
    updateDevModeUI();
  }

  function updateDevModeUI() {
    const devContainer = document.getElementById('developer-tools-container');
    const devToggle = document.getElementById('dev-mode-checkbox');
    const gearBtn = document.getElementById('settings-hamburger-btn');

    // Always set checkbox state based on isDevMode()
    if (devToggle) {
      devToggle.checked = isDevMode();
    }
    
    // Toggle visibility of the container for extra dev tools
    if (devContainer) {
      devContainer.hidden = !isDevMode();
    }

    // Toggle a class on the gear icon for visual feedback
    if (gearBtn) {
      if (isDevMode()) {
        gearBtn.classList.add('dev-mode-active');
      } else {
        gearBtn.classList.remove('dev-mode-active');
      }
    }
  }

  function clearAllGameData() {
    if (!confirm('Are you sure you want to clear ALL game data? This cannot be undone.')) {
      return;
    }

    // A playing song would save itself back while the page reloads.
    if (window.KamekoMusic) window.KamekoMusic.pause();

    import('./saves.js').then(function (m) {
      const clearedCount = m.clearSaves(localStorage);
      showSettingsToast(`Cleared ${clearedCount} item(s). Page will reload.`);
      setTimeout(() => location.reload(), 1500);
    });
  }

  // Minimal transient toast (the old one belonged to the removed token system).
  function showSettingsToast(msg) {
    const el = document.createElement('div');
    el.textContent = msg;
    el.className = 'ks-toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1400);
  }

  // Apply saved theme immediately (body is available since script is before </body>)
  applyTheme(getSavedTheme());

  // One-time cleanup for removed token system (Sprint 2)
  localStorage.removeItem('tokens');
  localStorage.removeItem('tokenHistory');

  // Init versioning system (fetch initial version or hook into visibility change)
  initVersioning();
  initOffline();

  // ─── Gallery path resolution ─────────────────────────────────────────────────

  function getGalleryPath() {
    const scripts = document.querySelectorAll('script[src*="settings.js"]');
    const script = scripts[scripts.length - 1];
    const depth = parseInt(script && script.dataset.galleryDepth || '0', 10);
    if (depth === 0) return 'index.html';
    return '../'.repeat(depth) + 'index.html';
  }

  // Kick off the settings.css fetch now instead of waiting for injectUI() at
  // DOMContentLoaded — that deferral serialized this request behind the whole
  // module graph (confirmed via Resource Timing on a cold load: settings.css
  // was fetched ~450ms after settings.js itself, arriving after the hamburger
  // button was already appended unstyled). Starting it here lets it load in
  // parallel with everything else fetched off the initial HTML parse.
  loadCSS();

  // ─── Panel open/close ────────────────────────────────────────────────────────

  let closeTimer = 0;
  let openedFrom = null; // what had the keyboard before the menu opened

  // tab: 'game', 'settings' or 'music'. The menu always opens on the first one.
  function openSettings(tab) {
    const overlay = document.getElementById('settings-overlay');
    if (overlay) {
      clearTimeout(closeTimer);
      if (!overlay.classList.contains('open')) openedFrom = document.activeElement;
      overlay.style.display = 'block';
      // Force reflow for transition
      void overlay.offsetWidth;
      overlay.classList.add('open');
      disarm();
      renderLookRow();
      renderStartRow();
      updateDevModeUI();
      renderAllGameSections();
      renderStats();
      showTab(tab || (game && (!game.playing || game.playing()) ? 'game' : 'settings'));

      document.getElementById('settings-panel').focus({ preventScroll: true });
    }
    window.dispatchEvent(new CustomEvent('settingsOpened'));
  }

  function closeSettings() {
    const overlay = document.getElementById('settings-overlay');
    if (overlay) {
      overlay.classList.remove('open');
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => {
        overlay.style.display = 'none';
      }, 260); // Wait for transition
      if (overlay.contains(document.activeElement)) {
        if (openedFrom && openedFrom !== document.body) openedFrom.focus({ preventScroll: true });
        else document.activeElement.blur();
      }
    }
    window.dispatchEvent(new CustomEvent('settingsClosed'));
  }

  // ─── Tabs ────────────────────────────────────────────────────────────────────

  // In a game it opens on that game while there is one to go back to, and on the settings
  // before that. The other pages have too little for tabs, so there it is all one page.

  const TABS = ['game', 'settings', 'music'];
  const inGame = /\/(games|drafts)\//.test(location.pathname) && !isLabList();

  // A tab with nothing on it isn't offered: the town plays the music for the games inside it.
  function showTab(name) {
    let shown = 'game';
    TABS.forEach(function (id) {
      const button = document.getElementById('settings-tab-' + id);
      const page = document.getElementById('settings-page-' + id);
      button.lastChild.textContent = word(id);
      button.hidden = ![...page.querySelectorAll('.ks-section')].some(n => n.childElementCount);
      if (id === name && !button.hidden) shown = id;
    });
    TABS.forEach(function (id) {
      const on = id === shown;
      document.getElementById('settings-tab-' + id).setAttribute('aria-selected', String(on));
      document.getElementById('settings-tab-' + id).tabIndex = on ? 0 : -1;
      document.getElementById('settings-page-' + id).hidden = inGame && !on;
    });
    const body = document.getElementById('settings-drawer-body');
    body.scrollTop = 0;
    body.dispatchEvent(new Event('scroll'));
  }

  // Rebuilt on every open, because the home page and the games can change it too.
  function renderLookRow() {
    const old = document.getElementById('settings-look-row');
    if (!old) return;
    const row = ui.segmented({
      label: 'Look',
      options: [{ value: 'light', label: 'Day' }, { value: 'dark', label: 'Night' }],
      value: getSavedTheme(),
      onChange: setTheme
    });
    row.id = 'settings-look-row';
    row.classList.add('ks-row-inline');
    row.prepend(icon('look'));
    old.replaceWith(row);
  }

  // Where the arcade opens. Home asks once; index.html goes to the town when it is chosen.
  function renderStartRow() {
    const old = document.getElementById('settings-start-row');
    if (!old) return;
    const row = ui.segmented({
      label: 'Open in',
      options: [{ value: 'town', label: 'Town' }, { value: 'games', label: 'Games' }],
      value: localStorage.getItem('arcade_start'),
      onChange: function (start) {
        localStorage.setItem('arcade_start', start);
        window.dispatchEvent(new CustomEvent('arcadeStart'));
      }
    });
    row.id = 'settings-start-row';
    row.classList.add('ks-row-inline');
    row.prepend(icon('town'));
    old.replaceWith(row);
  }

  // ─── Game Settings API ────────────────────────────────────────────────────────
  // Sections are registered once (any time, typically at game boot) and
  // re-rendered from scratch on EVERY drawer open, so control values always
  // reflect live game state. Games must not remove their sections on
  // settingsClosed — the drawer owns the lifecycle.
  //
  // registerSection(id, options):
  //   title:  string, or function returning a string (re-evaluated per open)
  //   when:   optional function returning boolean — section is skipped when false
  //   render: function(container) — build the section's controls
  //   tab:    'settings' (the default), 'game' or 'music'
  const gameSectionRegistry = []; // {id, options} in registration order

  function renderGameSection(entry) {
    const gameSection = document.getElementById('settings-' + (entry.options.tab || 'settings') + '-sections');
    if (!gameSection) return;

    let wrapper = document.getElementById('game-settings-' + entry.id);
    const visible = entry.options.when ? !!entry.options.when() : true;
    if (!visible) {
      if (wrapper) wrapper.remove();
      return;
    }

    if (!wrapper) {
      wrapper = document.createElement('div');
      wrapper.id = 'game-settings-' + entry.id;
      wrapper.className = 'ks-section';
    }
    wrapper.innerHTML = '';

    const titleText = typeof entry.options.title === 'function' ? entry.options.title() : entry.options.title;
    if (titleText) {
      const title = document.createElement('h3');
      title.className = 'ks-section-title';
      title.textContent = titleText;
      wrapper.appendChild(title);
    }

    const contentContainer = document.createElement('div');
    contentContainer.className = 'ks-section-body';
    wrapper.appendChild(contentContainer);

    // appendChild moves an existing wrapper to the end; iterating the
    // registry in order re-establishes registration order on every pass.
    gameSection.appendChild(wrapper);

    entry.options.render(contentContainer);
  }

  function renderAllGameSections() {
    const body = document.getElementById('settings-drawer-body');
    const st = body ? body.scrollTop : 0;

    gameSectionRegistry.forEach(function (entry) {
      try { renderGameSection(entry); }
      catch (e) { console.error('KamekoSettings: section "' + entry.id + '" failed to render', e); }
    });

    if (body) body.scrollTop = st;
  }

  // ─── The game's own actions (KamekoSettings.registerGame) ────────────────────
  // The same rows in the same order in every game: Keep playing, Restart, the
  // start screen, How to play, then whatever else the game has.

  const WORDS = {
    en: { back: 'Back', game: 'Game', settings: 'Settings', music: 'Music', keep: 'Keep playing', restart: 'Restart',
      sure: 'Sure? Press again', lost: 'You lose the game you are in', setup: 'Back to the start screen', help: 'How to play',
      stats: 'Your stats', allStats: 'All your stats' },
    ru: { back: 'Назад', game: 'Игра', settings: 'Настройки', music: 'Музыка', keep: 'Продолжить', restart: 'Начать заново',
      sure: 'Точно? Нажмите ещё раз', lost: 'Текущая игра пропадёт', setup: 'На начальный экран', help: 'Как играть',
      stats: 'Ваша статистика', allStats: 'Вся статистика' }
  };
  let game = null;        // what registerGame was given
  let armed = null;       // { id, at }: a row pressed once, waiting for its second press

  const ask = value => typeof value === 'function' ? value() : value;
  const word = key => (WORDS[game && ask(game.lang)] || WORDS.en)[key];
  const isArmed = id => armed !== null && armed.id === id && performance.now() - armed.at < 5000;
  function disarm() { armed = null; }

  // The rows of the Game tab as plain data, so the menu in VR can show them too. act() gives
  // false when it only asked: anything that ends the game you are in wants a second press.
  function gameActions() {
    if (!game) return [];
    const playing = !game.playing || game.playing();
    const row = o => ({ ...o, label: ask(o.label), hint: ask(o.hint) });
    const rows = [];
    if (playing && game.restart) rows.push(row({ id: 'restart', icon: 'restart', ends: true, label: game.restartLabel || word('restart'), hint: game.restartHint, act: game.restart }));
    if (playing && game.setup) rows.push(row({ id: 'setup', icon: 'settings', ends: !game.setupKeeps, label: game.setupLabel || word('setup'), hint: game.setupHint, act: game.setup }));
    if (game.help) rows.push(row({ id: 'help', icon: 'rules', label: game.helpLabel || word('help'), act: game.help }));
    (ask(game.more) || []).forEach(o => { if (o) rows.push(row(o)); });
    return rows.map(function (o) {
      if (!o.ends) return o;
      if (isArmed(o.id)) return { ...o, armed: true, label: word('sure'), hint: o.label + '. ' + word('lost'), act: function () { disarm(); o.act(); } };
      return { ...o, asks: true, act: function () { armed = { id: o.id, at: performance.now() }; return false; } };
    });
  }

  function renderGameActions(container) {
    if (game.playing && game.playing()) {
      const keep = el('button', 'settings-primary-btn', word('keep'));
      keep.id = 'settings-keep-btn';
      keep.addEventListener('click', closeSettings);
      container.appendChild(keep);
    }
    container.appendChild(ui.group(gameActions().map(function (row) {
      const made = ui.action({
        id: 'settings-do-' + row.id, icon: row.icon, label: row.label, hint: row.hint,
        onClick: function () {
          if (row.asks) {
            row.act();
            renderAllGameSections();
            document.getElementById('settings-do-' + row.id).focus({ preventScroll: true });
            return;
          }
          closeSettings();
          row.act();
        }
      });
      if (row.armed) made.classList.add('ks-row-armed');
      return made;
    })));
  }

  // ─── Your stats (shared/stats.js) ────────────────────────────────────────────
  // In a game, a row that unfolds into that game's numbers. Elsewhere it opens the page with all of them.
  function openStats() {
    const stats = window.KamekoStats;
    closeSettings();
    if (stats && stats.open) stats.open(); // the 3D town stays open under it
    else location.href = getGalleryPath().replace('index.html', '') + 'stats.html';
  }

  function renderStats() {
    const box = document.getElementById('settings-stats');
    const stats = window.KamekoStats;
    if (!box || !stats || !stats.here) return;
    stats.save();
    const lang = ask(game && game.lang);
    const played = stats.timeText(stats.playTime().games[stats.here] || 0, lang);
    const rows = stats.rowsOf(stats.here, localStorage, lang);
    const more = el('div', 'ks-group-more');
    more.hidden = true;
    rows.forEach(function (row) { more.appendChild(ui.value({ label: row[0], value: row[1] })); });
    const all = el('a', 'settings-btn compact', word('allStats'));
    all.href = getGalleryPath().replace('index.html', '') + 'stats.html';
    more.appendChild(all);
    const open = ui.action({ id: 'settings-stats-btn', icon: 'stats', label: word('stats'), onClick: function () {
      more.hidden = !more.hidden;
      open.setAttribute('aria-expanded', String(!more.hidden));
      document.getElementById('settings-drawer-body').dispatchEvent(new Event('scroll'));
    } });
    open.setAttribute('aria-expanded', 'false');
    open.insertBefore(el('span', 'ks-row-value', played), open.lastChild);
    box.replaceChildren(ui.group([open, more]));
  }

  // Everything a menu outside the page needs (shared/vr/game-tab.js): the actions, and the settings as choices.
  function describe() {
    const settings = [];
    gameSectionRegistry.forEach(function (entry) {
      const o = entry.options;
      if ((o.tab || 'settings') !== 'settings' || (o.when && !o.when())) return;
      const box = el('div');
      o.render(box);
      box.querySelectorAll('.ks-row').forEach(row => { if (row.setting) settings.push(row.setting); });
    });
    return { actions: gameActions(), settings: settings };
  }

  // ─── Section building blocks (KamekoSettings.ui) ─────────────────────────────
  // So every game's drawer reads the same way: rows in a grouped card, label
  // (+ optional hint) on the left, the control on the right. A switch shows
  // its state at a glance — use it for anything on/off rather than a button
  // whose label flips.
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function rowText(label, hint) {
    const text = el('span', 'ks-row-text');
    text.appendChild(el('span', 'ks-row-label', label));
    if (hint) text.appendChild(el('span', 'ks-row-hint', hint));
    return text;
  }

  const ui = {
    // group([row, row, …]) — a card of rows; falsy entries are skipped.
    group: function (rows) {
      const group = el('div', 'ks-group');
      rows.forEach(function (row) { if (row) group.appendChild(row); });
      return group;
    },
    // toggle({ label, hint?, checked, onChange(checked), id? }) — the whole
    // row is a <label>, so a tap anywhere on it flips the switch.
    toggle: function (opts) {
      const row = el('label', 'ks-row ks-row-toggle');
      row.setting = { label: opts.label, value: !!opts.checked, onChange: opts.onChange, options: [{ value: false, label: 'Off' }, { value: true, label: 'On' }] };
      row.appendChild(rowText(opts.label, opts.hint));
      const sw = el('span', 'kameko-switch');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !!opts.checked;
      if (opts.id) input.id = opts.id;
      input.addEventListener('change', function () { opts.onChange(input.checked); });
      sw.appendChild(input);
      sw.appendChild(el('span', 'kameko-slider'));
      row.appendChild(sw);
      return row;
    },
    // segmented({ label, hint?, options: [{ value, label }], value, onChange(value) })
    segmented: function (opts) {
      const row = el('div', 'ks-row ks-row-stack');
      row.setting = { label: opts.label, value: opts.value, onChange: opts.onChange, options: opts.options };
      row.appendChild(rowText(opts.label, opts.hint));
      const seg = el('div', 'ks-seg');
      seg.setAttribute('role', 'radiogroup');
      seg.setAttribute('aria-label', opts.label);
      function select(value) {
        seg.querySelectorAll('.ks-seg-btn').forEach(function (b) {
          const on = b.dataset.value === String(value);
          b.classList.toggle('active', on);
          b.setAttribute('aria-checked', String(on));
        });
      }
      opts.options.forEach(function (o) {
        const btn = el('button', 'ks-seg-btn', o.label);
        btn.type = 'button';
        btn.dataset.value = o.value;
        btn.setAttribute('role', 'radio');
        btn.addEventListener('click', function () {
          select(o.value);
          opts.onChange(o.value);
        });
        seg.appendChild(btn);
      });
      select(opts.value);
      row.appendChild(seg);
      return row;
    },
    // action({ label, hint?, icon?, id?, onClick }) — a row that opens or does something.
    // Icons: rules, list, restart, watch, install, info.
    action: function (opts) {
      const row = el('button', 'ks-row ks-row-action');
      row.type = 'button';
      if (opts.id) row.id = opts.id;
      if (opts.icon) row.appendChild(icon(opts.icon));
      row.appendChild(rowText(opts.label, opts.hint));
      row.appendChild(icon('next'));
      row.addEventListener('click', opts.onClick);
      return row;
    },
    // value({ label, value }) — a row that only tells you something.
    value: function (opts) {
      const row = el('div', 'ks-row');
      row.appendChild(rowText(opts.label));
      row.appendChild(el('span', 'ks-row-value', String(opts.value)));
      return row;
    }
  };

  window.KamekoSettings = {
    ui: ui,
    openDrawer: openSettings,
    closeDrawer: closeSettings,
    openInstall: openInstall,
    openSaves: openSaves,
    registerSection: function(id, options) {
      const existing = gameSectionRegistry.find(function (s) { return s.id === id; });
      if (existing) existing.options = options;
      else gameSectionRegistry.push({ id: id, options: options });

      // If the drawer is already open (e.g. registration from a
      // settingsOpened listener), render right away.
      const overlay = document.getElementById('settings-overlay');
      if (overlay && overlay.classList.contains('open')) {
        try { renderGameSection(gameSectionRegistry.find(function (s) { return s.id === id; })); }
        catch (e) { console.error('KamekoSettings: section "' + id + '" failed to render', e); }
      }
    },
    // registerGame({ playing(), restart(), restartHint?, setup()?, setupLabel?, setupHint?, help()?, more()?, lang()?, back? })
    // setupKeeps: going to the set-up screen doesn't end the game. more: [{ id, icon, label, hint?, act, ends? }]
    registerGame: function (options) {
      game = options;
      this.registerSection('game', { tab: 'game', render: renderGameActions });
    },
    // Closes the top open thing, as Esc does. True when there was one.
    escape: escape,
    // For a page without registerGame: { when()?, steps?, pages?, up()? }, as in registerGame's back.
    registerBack: function (options) { backWay = options; },
    describe: describe,
    // A game that plays itself while the music is on. It flips <gamePrefix>_autoPlay.
    registerWatchSection: function(gamePrefix, watchOptions) {
      this.registerSection(gamePrefix + '-watch', {
        title: watchOptions.title || 'Watch it play',
        tab: 'music',
        render: function(container) {
          const isWatching = localStorage.getItem(gamePrefix + '_autoPlay') === 'true';
          if (watchOptions.hint) container.appendChild(el('p', 'ks-note', watchOptions.hint));
          const btnAction = el('button', isWatching ? 'settings-primary-btn' : 'settings-btn');
          if (!isWatching) {
            btnAction.appendChild(icon('watch'));
            // Hidden: phones may draw this one as an emoji. The studio's checks find the button by it.
            const glyph = el('span', null, '▶ ');
            glyph.hidden = true;
            btnAction.appendChild(glyph);
          }
          btnAction.append(isWatching ? watchOptions.stopLabel || 'Take Over / Stop' : 'Watch');
          btnAction.addEventListener('click', function() {
            localStorage.setItem(gamePrefix + '_autoPlay', isWatching ? 'false' : 'true');
            // A game that keeps the flag in memory hears about it here.
            if (isWatching && watchOptions.onStop) watchOptions.onStop();
            if (!isWatching && watchOptions.onStart) watchOptions.onStart();
            closeSettings();
            renderAllGameSections();
          });
          container.appendChild(btnAction);
        }
      });
    }
  };

  // ─── Back ────────────────────────────────────────────────────────────────────
  // Beside ☰ on every page but Home. In a game it goes away while you play, because one stray
  // tap would end the run; ☰ has Home then. A game or page can say more:
  //   when()   is it there now?
  //   steps    what is open over the page, the top one first: selectors of close buttons, or
  //            functions that answer with what closes it. Back, Esc and a tap outside close them.
  //   pages    the same for a whole screen, which has no outside to tap
  //   up()     for Back alone, once nothing is open: true when it went somewhere itself
  let backWay = null;
  let leaving = false;

  const rootURL = () => new URL('./' + getGalleryPath().replace('index.html', ''), location.href);

  function backShows() {
    const way = backWay || (game && game.back) || {};
    if (way.when) return way.when();
    return !(game && game.playing && game.playing());
  }

  // Did the browser come here from a page of the arcade that Back should return to? From one
  // game to the next, or from a game to the town or the Lab, Back goes up instead of round.
  function cameFromHere() {
    if (!document.referrer || history.length < 2) return false;
    if (location.search === '?start') return false; // the arcade opened in the town: index.html
    const from = new URL(document.referrer), root = rootURL();
    if (from.origin !== root.origin || !from.pathname.startsWith(root.pathname)) return false;
    const isInfo = /(^|\/)(medals|season|stats)(\.html)?$/.test(location.pathname);
    return isInfo || !from.pathname.includes('/games/');
  }

  function pageAbove() {
    const root = rootURL().href;
    if (inGame && sessionStorage.getItem('arcadeTown_spot')) return root + '3d.html';
    if (/\/drafts\/[^/]+\//.test(location.pathname)) return root + 'drafts/';
    return root;
  }

  // The top thing that is open over the page: { close(), button? }, or null.
  function topOpen(pagesToo) {
    const overlay = document.getElementById('settings-overlay');
    if (overlay && overlay.classList.contains('open')) return { close: closeSettings };
    const { steps = [], pages = [] } = backWay || (game && game.back) || {};
    for (const step of pagesToo ? [...steps, ...pages] : steps) {
      if (typeof step === 'function') {
        const close = step();
        if (close) return { close: close };
        continue;
      }
      const button = [...document.querySelectorAll(step)].find(b => b.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
      if (button) return { close: function () { button.click(); }, button: button };
    }
    return null;
  }

  function goBack() {
    const open = topOpen(true), way = backWay || (game && game.back) || {};
    if (open) return open.close();
    if (way.up && way.up()) return;
    // On the big screen in VR the town keeps the way back: shared/3d/game-screen.js.
    if (window.townBack) return window.townBack();
    if (!cameFromHere()) { location.href = pageAbove(); return; }
    leaving = true;
    history.back();
    setTimeout(function () { if (leaving) location.href = pageAbove(); }, 1200);
  }
  // A step in the history that was only a card or #saves on this page: go on to the page before.
  window.addEventListener('popstate', function () { if (leaving) history.back(); });
  window.addEventListener('pagehide', function () { leaving = false; });

  // ─── Closing what is open: Esc, a tap outside, the phone's back gesture ─────
  // Each closes one thing, the top one, and none of them ends a run or leaves the page.

  // Esc. True when it closed something.
  function escape() {
    const open = topOpen(true) || openNotice();
    if (open) {
      open.close();
      return true;
    }
    // A page over the flat 3D town, with no run to lose, is itself what is open.
    if (window.parent !== window && window.parent.townClose && !window.townFrames && !(game && game.playing && game.playing())) {
      window.parent.townClose();
      return true;
    }
    return false;
  }
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
    if (document.querySelector('dialog:modal')) return; // the browser closes those
    if (e.repeat) return e.preventDefault(); // held down, it closes one thing, not all of them
    const at = document.activeElement;
    if (at && at.matches('textarea, input[type=text], input:not([type])') && at.value && !topOpen(false)) {
      e.preventDefault();
      return at.blur(); // keep what was typed
    }
    // The town: the keyboard may still be with it while a game is open over it.
    const inner = backWay && backWay.inner && backWay.inner();
    if (inner ? inner.KamekoSettings && inner.KamekoSettings.escape() : escape()) e.preventDefault();
  });

  // Android's back gesture, where the browser offers it to pages (Chrome does; no iPhone yet).
  if (window.CloseWatcher) {
    let watcher = null;
    setInterval(function () {
      const open = !document.querySelector('dialog:modal') && (topOpen(true) || openNotice());
      if (open && !watcher) {
        const mine = watcher = new CloseWatcher();
        mine.onclose = function () {
          if (watcher !== mine) return;
          watcher = null;
          const now = topOpen(true) || openNotice();
          if (now) now.close();
        };
      } else if (!open && watcher) {
        const old = watcher;
        watcher = null;
        old.destroy();
      }
    }, 250);
  }

  // A tap beside a card closes it. Its edge is round everything on it, so the gaps count as inside.
  const covers = r => r.width >= innerWidth - 2 && r.height >= innerHeight * 0.8;
  function beside(layer, x, y) {
    const edge = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    (function add(parent) {
      for (const child of parent.children) {
        const r = child.getBoundingClientRect();
        if (!r.width || !r.height || getComputedStyle(child).position === 'fixed') continue;
        if (covers(r) && child.children.length) add(child);
        else {
          edge.left = Math.min(edge.left, r.left);
          edge.top = Math.min(edge.top, r.top);
          edge.right = Math.max(edge.right, r.right);
          edge.bottom = Math.max(edge.bottom, r.bottom);
        }
      }
    })(layer);
    return x < edge.left || x > edge.right || y < edge.top || y > edge.bottom;
  }
  // What a tap here would close, or null.
  function closesAt(target, x, y) {
    const dialogs = document.querySelectorAll('dialog:modal'), dialog = dialogs[dialogs.length - 1];
    if (dialog) {
      const r = dialog.getBoundingClientRect();
      const out = covers(r) ? target.closest('button, a') === null && beside(dialog, x, y) : x < r.left || x > r.right || y < r.top || y > r.bottom;
      return out ? function () { if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close(); } : null;
    }
    const open = topOpen(false);
    if (!open || !open.button) return null;
    let layer = null;
    for (let n = open.button.parentElement; n && n !== document.body; n = n.parentElement) {
      if (['fixed', 'absolute'].includes(getComputedStyle(n).position) && covers(n.getBoundingClientRect())) layer = n;
    }
    return layer && layer.contains(target) && !target.closest('button, a') && beside(layer, x, y) ? open.close : null;
  }
  let down = null;
  window.addEventListener('pointerdown', function (e) {
    down = e.isPrimary && !e.button ? { x: e.clientX, y: e.clientY, close: closesAt(e.target, e.clientX, e.clientY) } : null;
    // Not one that only just came up: that tap was meant for the page.
    const notice = down && !down.close && openNotice();
    if (notice && !notice.contains(e.target) && performance.now() - notice.since > 1000) down.notice = notice;
  }, true);
  window.addEventListener('pointercancel', function () { down = null; }, true);
  window.addEventListener('pointerup', function (e) {
    const from = down;
    down = null;
    if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 12) return;
    if (from.notice) from.notice.close();
    if (!from.close) return;
    // The click that follows would press what was behind the card.
    const swallow = function (click) {
      if (!click.isTrusted) return;
      click.preventDefault();
      click.stopPropagation();
      window.removeEventListener('click', swallow, true);
    };
    window.addEventListener('click', swallow, true);
    setTimeout(function () { window.removeEventListener('click', swallow, true); }, 400);
    from.close();
  }, true);

  function injectBack() {
    // Over the flat town, the bar above the page has ← Town. The tabled studio has its own pages.
    if (isHome() || location.pathname.includes('/studio/') || (window.parent !== window && !window.townFrames)) {
      document.documentElement.style.setProperty('--back-space', '0px');
      return;
    }
    const btn = el('button');
    btn.id = 'ks-back';
    btn.type = 'button';
    if (!hasMenu) btn.className = 'ks-alone';
    const text = el('span');
    btn.append(icon('back'), text);
    btn.addEventListener('click', function (e) {
      if (e.detail) btn.blur();
      goBack();
    });
    document.body.appendChild(btn);

    let was = '';
    const look = function () {
      const on = Boolean(backShows());
      const now = on + word('back');
      if (now === was) return;
      was = now;
      text.textContent = word('back');
      btn.setAttribute('aria-label', word('back'));
      btn.hidden = !on;
      // Top bars leave this much room for it, beside the room for ☰.
      if (on) document.documentElement.style.removeProperty('--back-space');
      else document.documentElement.style.setProperty('--back-space', '0px');
      document.documentElement.classList.toggle('ks-has-back', on);
    };
    look();
    setInterval(look, 250);
  }

  // ─── Inject UI ───────────────────────────────────────────────────────────────

  function loadCSS() {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    const basePath = getGalleryPath().replace('index.html', '');
    link.href = basePath + 'shared/settings.css';
    document.head.appendChild(link);

    // Name, icon and full-screen launch, whichever page is added to the home screen.
    [
      ['link', 'rel', 'icon', 'href', basePath + 'shared/icons/icon-192.png'],
      ['link', 'rel', 'apple-touch-icon', 'href', basePath + 'shared/icons/icon-180.png'],
      ['link', 'rel', 'manifest', 'href', basePath + 'manifest.webmanifest'],
      ['meta', 'name', 'apple-mobile-web-app-title', 'content', 'Vibe Arcade'],
      ['meta', 'name', 'mobile-web-app-capable', 'content', 'yes'],
      ['meta', 'name', 'apple-mobile-web-app-capable', 'content', 'yes']
    ].forEach(function (t) {
      if (document.head.querySelector(t[0] + '[' + t[1] + '="' + t[2] + '"]')) return;
      const tag = document.createElement(t[0]);
      tag.setAttribute(t[1], t[2]);
      tag.setAttribute(t[3], t[4]);
      document.head.appendChild(tag);
    });
  }

  // ─── Install panel (shared/install.js) ───────────────────────────────────────
  // Chrome hands over its own install prompt once, early: keep it for the panel.
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    window.KamekoInstallPrompt = e;
  });

  function openInstall() {
    return import('./install.js').then(function (m) { m.openInstall(); });
  }

  // ─── Export and import (shared/saves-panel.js) ───────────────────────────────
  function openSaves(code) {
    return import('./saves-panel.js').then(function (m) { return m.openSaves(code); });
  }

  // #install, #saves, or #saves=… from an exported link or QR code.
  function openFromLink() {
    if (location.hash === '#install') openInstall();
    const saves = /^#saves(?:=(.+))?$/.exec(location.hash);
    if (saves) openSaves(saves[1]);
  }
  window.addEventListener('hashchange', openFromLink);

  function injectUI() {
    // Drawer Trigger Button (Hamburger)
    const gearBtn = document.createElement('button');
    gearBtn.id = 'settings-hamburger-btn';
    gearBtn.setAttribute('aria-label', 'Menu');
    gearBtn.appendChild(icon('menu'));
    gearBtn.addEventListener('click', function (e) {
      if (e.detail) gearBtn.blur(); // tapped: space and enter stay the game's keys
      openSettings();
    });
    document.body.appendChild(gearBtn);

    // Settings overlay (full-screen backdrop)
    const overlay = document.createElement('div');
    overlay.id = 'settings-overlay';

    const panel = document.createElement('div');
    panel.id = 'settings-panel';
    panel.tabIndex = -1;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'settings-title');

    const galleryPath = getGalleryPath();
    const basePath = galleryPath.replace('index.html', '');
    const GAMES = [
      { slug: 'hidden-object',   title: 'Hidden Object' },
      { slug: 'keypad-quest',    title: 'Keypad Quest' },
      { slug: 'river-run',       title: 'River Run' },
      { slug: 'materials-run',   title: 'Materials Run' },
      { slug: 'durak',           title: 'Durak' },
      { slug: 'tysiacha',        title: 'Tysiacha' },
      { slug: 'astro-salon',     title: 'Astro Salon' },
      { slug: 'pachinko-bazaar', title: 'Pachinko Bazaar' },
      { slug: 'black-hole-in-one', title: 'Black Hole in One' },
      { slug: 'maze-warden',     title: 'Maze Warden' },
      { slug: 'line-up',         title: 'Line Up' },
      { slug: 'drop-merge',      title: 'Drop & Merge' },
      { slug: 'block-fall',      title: 'Block Fall' },
      { slug: 'lamplighter',     title: 'Lamplighter' }
    ];
    const currentGameMatch = location.pathname.match(/\/games\/([^/]+)/);
    const currentSlug = currentGameMatch ? currentGameMatch[1] : null;
    const currentGame = GAMES.find(g => g.slug === currentSlug);

    // Header: where you are, and the way out. Neither scrolls away, so ☰ → Home
    // is two taps from any game, however long its own sections are (p1-37).
    const header = el('div');
    header.id = 'settings-drawer-header';
    const heading = el('h2', null, currentGame ? currentGame.title : 'Menu');
    heading.id = 'settings-title';
    const closeBtn = el('button');
    closeBtn.id = 'settings-close-btn';
    closeBtn.setAttribute('aria-label', 'Close menu');
    closeBtn.appendChild(icon('close'));
    closeBtn.addEventListener('click', closeSettings);
    header.append(closeBtn, heading);
    panel.appendChild(header);

    const updateCard = el('div'); // filled in by offerUpdate
    updateCard.id = 'settings-update';
    updateCard.hidden = true;
    panel.appendChild(updateCard);

    if (isHome()) sessionStorage.removeItem('arcadeTown_spot');
    // Opened over the 3D town: links leave the town's page, not just the game's frame.
    const overTown = window.parent !== window;
    if (overTown) {
      const base = document.createElement('base');
      base.target = '_top';
      document.head.appendChild(base);
    }
    let nav = null;
    const pagePath = url => url.pathname.replace(/index(\.html)?$/, '');
    if (pagePath(new URL(galleryPath, location.href)) !== pagePath(location)) {
      nav = el('nav');
      nav.id = 'settings-nav';
      const navLink = function (id, href, iconName, label) {
        const link = el('a', 'ks-nav-link');
        link.id = id;
        link.href = href;
        link.append(icon(iconName), label);
        nav.appendChild(link);
      };
      navLink('settings-home-link', galleryPath, 'home', 'Home');
      // Games opened from a door in the 3D town also offer the way back to it.
      if (!overTown && sessionStorage.getItem('arcadeTown_spot') && !document.getElementById('town')) {
        navLink('settings-town-link', basePath + '3d.html', 'town', 'Town');
      }
    }

    const tabs = el('div');
    tabs.id = 'settings-tabs';
    tabs.setAttribute('role', 'tablist');
    TABS.forEach(function (id) {
      const tab = el('button', 'ks-tab');
      tab.id = 'settings-tab-' + id;
      tab.type = 'button';
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', 'settings-page-' + id);
      tab.append(icon(id), el('span', null, word(id)));
      tab.addEventListener('click', function () { showTab(id); });
      tabs.appendChild(tab);
    });
    tabs.addEventListener('keydown', function (e) {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      const all = [...tabs.children].filter(t => !t.hidden);
      const next = all[(all.indexOf(document.activeElement) + step + all.length) % all.length];
      next.click();
      next.focus();
    });
    tabs.hidden = !inGame;
    panel.appendChild(tabs);

    // Body (scrollable)
    const body = document.createElement('div');
    body.id = 'settings-drawer-body';
    
    // Scroll affordance
    const affordance = document.createElement('div');
    affordance.id = 'settings-scroll-affordance';
    
    body.addEventListener('scroll', function() {
      const isAtBottom = body.scrollHeight - body.scrollTop <= body.clientHeight + 4;
      affordance.style.opacity = isAtBottom ? '0' : '1';
    });

    // One page per tab, each with the game's own sections first.
    const pages = {};
    TABS.forEach(function (id) {
      const page = pages[id] = el('div', 'ks-page');
      page.id = 'settings-page-' + id;
      if (inGame) {
        page.setAttribute('role', 'tabpanel');
        page.setAttribute('aria-labelledby', 'settings-tab-' + id);
      }
      const sections = el('div', 'ks-sections');
      sections.id = 'settings-' + id + '-sections';
      page.appendChild(sections);
      body.appendChild(page);
    });
    if (!inGame) {
      panel.classList.add('ks-one-page');
      pages.settings.prepend(pages.game.firstChild);      // the town's own rows come first
      body.append(pages.game);                             // and the games last
    }

    // ─── Quick game switcher ──────────────────────────────────────────────
    // One-tap jumps between games without going through the gallery.
    const section = function (tab, title) {
      const wrap = el('div', 'ks-section');
      wrap.appendChild(el('h3', 'ks-section-title', title));
      pages[tab].appendChild(wrap);
      return wrap;
    };
    const switcher = document.createElement('div');
    switcher.id = 'settings-game-switcher';
    GAMES.filter(g => g !== currentGame).forEach(function (g) {
      const tile = document.createElement('a');
      tile.className = 'kameko-switcher-icon';
      tile.href = basePath + 'games/' + g.slug + '/';
      const cover = document.createElement('img');
      cover.src = basePath + 'shared/covers/' + g.slug + '.svg';
      cover.alt = '';
      cover.loading = 'lazy';
      tile.append(cover, el('span', null, g.title));
      switcher.appendChild(tile);
    });
    if (inGame) {
      const stats = el('div', 'ks-section'); // filled in each time the menu opens
      stats.id = 'settings-stats';
      pages.game.appendChild(stats);
    }
    // The home page is the list of games.
    if (!isHome()) section('game', inGame ? 'Other games' : 'Games').appendChild(switcher);

    const musicSection = document.createElement('div');
    musicSection.id = 'settings-music-section';
    musicSection.className = 'ks-section';
    pages.music.prepend(musicSection);
    // The town has rows of its own on top: the song comes next, to stay in view.
    if (document.getElementById('town')) pages.settings.append(pages.music);

    const lookRow = el('div');
    lookRow.id = 'settings-look-row';
    const startRow = el('div');
    startRow.id = 'settings-start-row';
    const about = ui.action({ id: 'settings-about-btn', icon: 'info', label: 'About', onClick: function () {
      appDetails.hidden = !appDetails.hidden;
      about.setAttribute('aria-expanded', String(!appDetails.hidden));
      if (!appDetails.hidden) appDetails.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      body.dispatchEvent(new Event('scroll'));
    } });
    about.setAttribute('aria-expanded', 'false');
    const versionDisplay = el('span', 'ks-row-value');
    versionDisplay.id = 'settings-version-display';
    about.insertBefore(versionDisplay, about.lastChild);

    // ─── About (folded) ───────────────────────────────────────────────────
    // Updates, developer mode and clearing data are rarely needed.
    const appDetails = el('div', 'ks-group-more');
    appDetails.id = 'settings-app-details';
    appDetails.hidden = true;

    section('settings', 'Arcade').appendChild(ui.group([
      lookRow,
      !inGame && startRow,
      !inGame && !document.getElementById('stats-page') && ui.action({ id: 'settings-stats-btn', icon: 'stats', label: 'Your stats', onClick: openStats }),
      ui.action({ id: 'settings-install-btn', icon: 'install', label: 'Install the arcade', onClick: openInstall }),
      ui.action({ id: 'settings-saves-btn', icon: 'saves', label: 'Export and import', hint: 'Move your saves to another device', onClick: function () { openSaves(); } }),
      about,
      appDetails
    ]));

    const checkUpdatesBtn = el('button', 'settings-btn compact', 'Check for updates');
    const devToolsContainer = el('div');
    devToolsContainer.id = 'developer-tools-container';
    const clearDataBtn = el('button', 'settings-danger-btn quiet', 'Clear all game data');
    clearDataBtn.id = 'clear-data-btn';
    clearDataBtn.addEventListener('click', clearAllGameData);
    devToolsContainer.appendChild(clearDataBtn);

    const updateResultBox = el('div');
    updateResultBox.hidden = true;

    checkUpdatesBtn.addEventListener('click', function() {
      checkUpdatesBtn.textContent = 'Checking…';
      fetchVersionInfo(true).then(function(newData) {
        if (isNewer(newData)) {
          checkUpdatesBtn.hidden = true;
          updateResultBox.hidden = false;
          const applyBtn = el('button', 'settings-primary-btn', 'Update to version ' + newData.version);
          applyBtn.addEventListener('click', function() { runUpdate(applyBtn); });
          updateResultBox.replaceChildren(applyBtn);
          offerUpdate(newData);
        } else {
          checkUpdatesBtn.textContent = 'You have the latest version';
          setTimeout(function() { checkUpdatesBtn.textContent = 'Check for updates'; }, 2500);
        }
      }).catch(function() {
        checkUpdatesBtn.textContent = 'Can’t check right now';
        setTimeout(function() { checkUpdatesBtn.textContent = 'Check for updates'; }, 2500);
      });
    });

    appDetails.append(checkUpdatesBtn, updateResultBox, ui.toggle({
      id: 'dev-mode-checkbox', label: 'Developer mode', checked: isDevMode(), onChange: setDevMode
    }), devToolsContainer);

    const middle = el('div');
    middle.id = 'settings-middle';
    middle.append(body, affordance);
    panel.appendChild(middle);
    if (nav) panel.appendChild(nav);
    overlay.appendChild(panel);

    // Close on backdrop click
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeSettings();
    });
    // So does Escape, and a swipe back to the edge it came from.
    overlay.addEventListener('keydown', function (e) {
      e.stopPropagation(); // the game underneath doesn't get the menu's keys
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!e.repeat) closeSettings();
      }
      if (e.key !== 'Tab') return;
      const stops = [...panel.querySelectorAll('a, button, input, select, summary')].filter(n => !n.disabled && n.checkVisibility());
      const last = e.shiftKey ? stops[0] : stops[stops.length - 1];
      if (document.activeElement !== last && !(e.shiftKey && document.activeElement === panel)) return;
      e.preventDefault();
      stops[e.shiftKey ? stops.length - 1 : 0].focus();
    });
    let swipe = null;
    panel.addEventListener('touchstart', function (e) {
      const busy = e.touches.length > 1 || e.target.closest('input[type=range]');
      swipe = busy ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }, { passive: true });
    panel.addEventListener('touchend', function (e) {
      if (!swipe) return;
      const dx = e.changedTouches[0].clientX - swipe.x, dy = e.changedTouches[0].clientY - swipe.y;
      if (dx < -60 && Math.abs(dx) > 2 * Math.abs(dy)) closeSettings();
    }, { passive: true });

    document.body.appendChild(overlay);

    import('./stats.js').catch(function () { /* no medals or stats here; the games don't mind */ });

    // The Shadow Studio's games keep their own music. A game over the town leaves it to the town's player.
    if (!overTown && !location.pathname.includes('/studio/')) {
      const musicScript = document.createElement('script');
      musicScript.src = basePath + 'shared/music.js';
      document.body.appendChild(musicScript);
    }

    updateSettingsVersionDisplay();
    updateDevModeUI();
    openFromLink();
  }

  // An iPhone answers a held finger, or a tap and then a hold, with its text magnifier, whatever
  // user-select says. Only cancelling the touch stops it. That cancels the click and :active too,
  // so data-hold is for what works on pointerdown, and it reads "down" while a finger is on it.
  document.addEventListener('touchstart', function (e) {
    const held = e.target.closest && e.target.closest('[data-hold]');
    if (!held) return;
    if (e.cancelable) e.preventDefault();
    held.dataset.hold = 'down';
  }, { capture: true, passive: false });
  for (const type of ['touchend', 'touchcancel']) {
    document.addEventListener(type, function (e) {
      const held = e.target.closest && e.target.closest('[data-hold]');
      if (held && ![...e.touches].some(function (t) { return held.contains(t.target); })) held.dataset.hold = '';
    }, true);
  }

  // Pressing a link or picture and drifting a little starts the browser's own
  // drag, which swallows the click. A headset controller always drifts a little.
  document.addEventListener('dragstart', function (e) {
    if (e.target.closest && e.target.closest('a, img')) e.preventDefault();
  });

  const start = function () {
    injectBack();
    if (hasMenu) injectUI();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
