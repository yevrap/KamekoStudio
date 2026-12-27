/**
 * settings.js — Global settings panel for Kameko Studio
 *
 * Include in every page before </body>:
 *   <script src="path/to/shared/settings.js" data-gallery-depth="N"></script>
 *
 * data-gallery-depth: how many directory levels deep the page is relative to the root.
 *   0 = root (index.html, 3d.html)
 *   2 = games/<name>/index.html
 *
 * Dispatches window events:
 *   'settingsOpened' — game should pause
 *   'settingsClosed' — game should resume
 *
 * Manages dark mode via:
 *   localStorage key: 'theme' = 'dark' | 'light'
 *   CSS class: body.dark-mode
 */

(function () {
  // ─── Versioning System ────────────────────────────────────────────────────────

  let loadedVersion = null; // Object: {version, buildDate, timestamp}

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
      }
    });

    document.addEventListener('visibilitychange', function() {
      if (!document.hidden) checkForUpdates();
    });
    window.addEventListener('pageshow', function(e) {
      if (e.persisted) checkForUpdates();
    });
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
    const hadVersion = !!navigator.serviceWorker.controller;
    const url = new URL(getGalleryPath().replace('index.html', '') + 'sw.js', location.href);
    navigator.serviceWorker.register(url, { updateViaCache: 'none' })
      .catch(err => console.warn('Offline support is off:', err));

    // When this page was last opened or brought back to the front.
    let shownAt = 0;
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) shownAt = performance.now();
    });

    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadVersion || updating) return;
      // Home has nothing to lose, so when it was just opened or brought back to
      // the front it moves to the new version by itself. Anywhere else the
      // player decides when.
      if (isHome() && performance.now() - shownAt < 10000 &&
          !document.querySelector('#settings-overlay.open, dialog[open]') &&
          !(window.KamekoMusic && window.KamekoMusic.isPlaying())) {
        location.reload();
        return;
      }
      fetchVersionInfo().then(offerUpdate);
    });
  }

  function isHome() {
    return /(^|\/)(index(\.html)?)?$/.test(location.pathname) && getGalleryPath() === 'index.html';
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
      if (ready && loadedVersion && ready.timestamp > loadedVersion.timestamp) {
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

  function checkForUpdates() {
    if (!loadedVersion) return;
    fetchVersionInfo(true).then(newData => {
      if (!newData || newData.timestamp <= loadedVersion.timestamp) return;
      if (offlineSupported() && navigator.serviceWorker.controller) {
        // The offer comes from controllerchange, when the new version is saved.
        navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
      } else {
        offerUpdate(newData);
      }
    });
  }

  function offerUpdate(newData) {
    if (!newData || !loadedVersion || newData.timestamp <= loadedVersion.timestamp) return;
    const overlay = document.getElementById('settings-overlay');
    if (getGalleryPath() === 'index.html' || (overlay && overlay.classList.contains('open'))) {
      showUpdateBanner(newData);
    } else {
      window.KamekoPendingUpdate = newData;
    }
  }

  function showUpdateBanner(newData) {
    if (document.getElementById('kameko-update-banner')) return;

    const banner = document.createElement('div');
    banner.id = 'kameko-update-banner';
    banner.setAttribute('role', 'status');
    banner.setAttribute('aria-live', 'polite');
    
    const text = document.createElement('div');
    text.style.cssText = 'font-size:0.95em; font-weight:500; display:flex; flex-direction:column; gap:2px;';
    text.innerHTML = '<span>New version available (v' + newData.version + ')</span>' +
                     '<span style="font-size:0.8em; opacity:0.7">Refresh to update</span>';

    const updateBtn = document.createElement('button');
    updateBtn.textContent = 'Update';
    updateBtn.style.cssText = [
      'background:#ff9a4d', 'color:#2a1238', 'border:none', 'border-radius:6px',
      'padding:8px 16px', 'font-weight:600', 'cursor:pointer',
      'transition:background 0.2s, transform 0.1s'
    ].join(';');
    updateBtn.addEventListener('pointerover', function() { updateBtn.style.background = '#ffb074'; });
    updateBtn.addEventListener('pointerout', function() { updateBtn.style.background = '#ff9a4d'; });
    updateBtn.addEventListener('pointerdown', function() { updateBtn.style.transform = 'scale(0.95)'; });
    updateBtn.addEventListener('click', function() { runUpdate(updateBtn); });

    const dismissBtn = document.createElement('button');
    dismissBtn.innerHTML = '&times;';
    dismissBtn.style.cssText = [
      'background:transparent', 'color:rgba(255,255,255,0.6)', 'border:none',
      'font-size:1.4em', 'cursor:pointer', 'padding:0 4px', 'line-height:1'
    ].join(';');
    dismissBtn.addEventListener('click', function() { banner.remove(); });

    banner.appendChild(text);
    banner.appendChild(updateBtn);
    banner.appendChild(dismissBtn);
    
    document.body.appendChild(banner);
  }

  function updateSettingsVersionDisplay() {
    const el = document.getElementById('settings-version-display');
    if (el && loadedVersion) {
      el.textContent = 'v' + loadedVersion.version + ' (' + loadedVersion.buildDate + ')';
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

  function setTheme(theme) {
    localStorage.setItem('theme', theme);
    applyTheme(theme);
    updateDarkModeButton();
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
      devContainer.style.display = isDevMode() ? 'flex' : 'none';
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

    const keysToRemove = [
      'theme', 'tokens', 'tokenHistory', 'devMode',
      // High scores / progress
      'gridGameTopScoreScore', 'gridGameTopScoreSurvival',
      'riverRunHighScore', 'keypadQuestHighWave', 'blobZapperHighScore',
      'alchemistHighScore', 'tysiachaHighScore', 'astroSalon_bestStars', 'astroSalon_bestStarsChart', 'bestScore_pachinkoBazaar',
      'blackHoleInOne_bestRound',
      // Last played timestamps
      'lastPlayed_hiddenObject', 'lastPlayed_materialsRun',
      'lastPlayed_keypadQuest', 'lastPlayed_riverRun',
      'lastPlayed_blobZapper', 'lastPlayed_durak',
      'lastPlayed_durakDungeon', 'lastPlayed_durakTactics',
      'lastPlayed_durakAlchemist', 'lastPlayed_tysiacha', 'lastPlayed_astroSalon', 'lastPlayed_pachinkoBazaar',
      'lastPlayed_blackHoleInOne', 'lastPlayed_mazeWarden',
      // River Run
      'riverRun_autoShoot', 'riverRun_autoAvoid',
      'riverRun_invertControls', 'riverRun_invertDrag', 'muted',
      'riverRun_river', 'riverRun_routes', 'riverRun_autoPlay', 'riverRun_autoPlaySpeed', 'riverRun_autoRestart',
      // Blob Zapper
      'blobZapper_autoPlay', 'blobZapper_autoRestart',
      // Durak
      'durak_mode', 'durak_playerCount', 'durak_difficulty',
      'durak_wins', 'durak_losses', 'durak_draws',
      'durak_coach', 'durak_showPlayable', 'durak_muted', 'durak_perevodnoy', 'durak_first_transfer',
      'durak_sort', 'durak_autoPlay', 'durak_autoPlaySpeed', 'durak_revealHands', 'durak_autoRestart',
      'durak_lang',
      // Durak Dungeon / Tactics
      'durakDungeon_bestFloor', 'durakDungeon_victories',
      'durakDungeon_lastSeed', 'durakTactics_victories',
      // Keypad Quest
      'keypadQuestCheckpoint', 'keypadQuest_decks', 'keypadQuest_customDeck',
      'keypadQuest_activeDeckIds', 'keypadQuest_inputMode', 'keypadQuest_muted',
      'keypadQuest_autoPlay', 'keypadQuest_autoPlaySpeed', 'keypadQuest_autoRestart',
      // Tysiacha
      'tysiacha_lang', 'tysiacha_difficulty', 'tysiacha_muted',
      'tysiacha_settings', 'tysiacha_autoPlay', 'tysiacha_autoPlaySpeed', 'tysiacha_revealHands', 'tysiacha_autoRestart',
      // Astro Salon
      'astroSalon_lang', 'astroSalon_mySign',
      // Black Hole in One
      'blackHoleInOne_mode', 'blackHoleInOne_muted', 'blackHoleInOne_myMaps',
      'blackHoleInOne_freezeAim', 'blackHoleInOne_stardust', 'blackHoleInOne_upgrades', 'blackHoleInOne_inventory',
      'blackHoleInOne_exploreHome', 'blackHoleInOne_discoveredChunks'
    ];
    // Per-seat / per-wave keys have dynamic suffixes — clear by prefix.
    const prefixesToRemove = [
      'tysiacha_name_', 'durak_name_ai_', 'durak_name_hotseat_',
      'keypadQuestBestTime_', 'materialsRun_', 'mazeWarden_', 'music_', 'arcadeTown_'
    ];

    // A playing song would save itself back while the page reloads.
    if (window.KamekoMusic) window.KamekoMusic.pause();

    let clearedCount = 0;
    keysToRemove.forEach(key => {
      if (localStorage.getItem(key) !== null) {
        localStorage.removeItem(key);
        clearedCount++;
      }
    });
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (prefixesToRemove.some(p => key.indexOf(p) === 0)) {
        localStorage.removeItem(key);
        clearedCount++;
      }
    }

    showSettingsToast(`Cleared ${clearedCount} item(s). Page will reload.`);
    setTimeout(() => location.reload(), 1500);
  }

  // Minimal transient toast (the old one belonged to the removed token system).
  function showSettingsToast(msg) {
    const el = document.createElement('div');
    el.textContent = msg;
    el.style.cssText = 'position:fixed;left:50%;bottom:30px;transform:translateX(-50%);' +
      'background:rgba(20,20,30,0.95);color:#fff;padding:10px 18px;border-radius:8px;' +
      'font:14px system-ui,sans-serif;z-index:10000;box-shadow:0 4px 16px rgba(0,0,0,0.4)';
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

  function openSettings() {
    const overlay = document.getElementById('settings-overlay');
    if (overlay) {
      overlay.style.display = 'block';
      // Force reflow for transition
      void overlay.offsetWidth;
      overlay.classList.add('open');
      updateDarkModeButton();
      updateDevModeUI();
      renderAllGameSections();

      if (window.KamekoPendingUpdate) {
        showUpdateBanner(window.KamekoPendingUpdate);
        window.KamekoPendingUpdate = null;
      }

      const body = document.getElementById('settings-drawer-body');
      if (body) {
        body.scrollTop = 0;
        body.dispatchEvent(new Event('scroll'));
      }
    }
    window.dispatchEvent(new CustomEvent('settingsOpened'));
  }

  function closeSettings() {
    const overlay = document.getElementById('settings-overlay');
    if (overlay) {
      overlay.classList.remove('open');
      setTimeout(() => {
        overlay.style.display = 'none';
      }, 300); // Wait for transition
    }
    window.dispatchEvent(new CustomEvent('settingsClosed'));
  }

  function updateDarkModeButton() {
    const btn = document.getElementById('settings-dark-mode-btn');
    if (!btn) return;
    const isDark = getSavedTheme() === 'dark';
    btn.innerHTML = isDark ? '\u2600\uFE0F Light Mode' : '\uD83C\uDF19 Dark Mode';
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
  const gameSectionRegistry = []; // {id, options} in registration order

  function renderGameSection(entry) {
    const gameSection = document.getElementById('settings-game-section');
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
    }
  };

  window.KamekoSettings = {
    ui: ui,
    openDrawer: openSettings,
    closeDrawer: closeSettings,
    openInstall: openInstall,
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
    registerWatchSection: function(gamePrefix, watchOptions) {
      this.registerSection(gamePrefix + '-watch', {
        title: 'Watch Mode',
        render: function(container) {
          const isWatching = localStorage.getItem(gamePrefix + '_autoPlay') === 'true';

          // The action comes first: while watching, Take Over is the one
          // thing you opened the drawer for.
          const btnAction = document.createElement('button');
          btnAction.className = isWatching ? 'settings-primary-btn' : 'settings-btn compact';
          btnAction.textContent = isWatching ? 'Take Over / Stop' : '▶ Watch';
          btnAction.addEventListener('click', function() {
            localStorage.setItem(gamePrefix + '_autoPlay', isWatching ? 'false' : 'true');
            // Games that mirror the flag in live state sync it in these hooks —
            // localStorage alone is invisible to games that don't re-read it per frame.
            if (isWatching && watchOptions.onStop) watchOptions.onStop();
            if (!isWatching && watchOptions.onStart) watchOptions.onStart();
            window.KamekoSettings.closeDrawer();
            renderAllGameSections();
          });
          container.appendChild(btnAction);

          function flag(key) { return localStorage.getItem(gamePrefix + key) === 'true'; }
          function setFlag(key) {
            return function (on) { localStorage.setItem(gamePrefix + key, on ? 'true' : 'false'); };
          }
          const rows = [];
          if (watchOptions.hasSpeed !== false) {
            rows.push(ui.segmented({
              label: 'Speed',
              options: [
                { value: 'slow', label: 'Slow' },
                { value: 'normal', label: 'Normal' },
                { value: 'fast', label: 'Fast' }
              ],
              value: localStorage.getItem(gamePrefix + '_autoPlaySpeed') || 'normal',
              onChange: function (s) { localStorage.setItem(gamePrefix + '_autoPlaySpeed', s); }
            }));
          }
          if (watchOptions.hasRevealHands) {
            rows.push(ui.toggle({
              label: 'Reveal all hands', checked: flag('_revealHands'), onChange: setFlag('_revealHands')
            }));
          }
          // Auto-restart is opt-out: games that don't implement it (keypad-quest,
          // river-run — no discrete game-over/restart to loop) pass hasAutoRestart:false
          // so the drawer doesn't show a dead switch (b-26).
          if (watchOptions.hasAutoRestart !== false) {
            rows.push(ui.toggle({
              label: 'Auto-restart match', checked: flag('_autoRestart'), onChange: setFlag('_autoRestart')
            }));
          }
          if (!rows.length) return;
          // Most players never watch: until they do, the options fold away.
          if (isWatching) {
            container.appendChild(ui.group(rows));
          } else {
            const more = el('details', 'ks-disclosure');
            more.appendChild(el('summary', null, 'Watch options'));
            more.appendChild(ui.group(rows));
            container.appendChild(more);
          }
        }
      });
    }
  };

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

  function openInstallFromLink() {
    if (location.hash === '#install') openInstall();
  }
  window.addEventListener('hashchange', openInstallFromLink);

  function injectUI() {
    // Drawer Trigger Button (Hamburger)
    const gearBtn = document.createElement('button');
    gearBtn.id = 'settings-hamburger-btn';
    gearBtn.setAttribute('aria-label', 'Menu');
    gearBtn.textContent = '\u2630'; // Hamburger menu icon
    gearBtn.addEventListener('click', openSettings);
    document.body.appendChild(gearBtn);

    // Settings overlay (full-screen backdrop)
    const overlay = document.createElement('div');
    overlay.id = 'settings-overlay';

    const panel = document.createElement('div');
    panel.id = 'settings-panel';
    
    // Header
    const header = document.createElement('div');
    header.id = 'settings-drawer-header';
    const heading = document.createElement('h2');
    heading.textContent = 'Menu';
    const closeBtn = document.createElement('button');
    closeBtn.id = 'settings-close-btn';
    closeBtn.innerHTML = '\u00D7'; // multiply sign
    closeBtn.addEventListener('click', closeSettings);
    header.appendChild(heading);

    // Home lives in the header, which never scrolls: ☰ → Home is two taps from
    // any game, however long that game's own sections are (p1-37).
    const galleryPath = getGalleryPath();
    if (isHome()) sessionStorage.removeItem('arcadeTown_spot');
    // Opened over the 3D town: links leave the town's page, not just the game's frame.
    const overTown = window.parent !== window;
    if (overTown) {
      const base = document.createElement('base');
      base.target = '_top';
      document.head.appendChild(base);
    }
    const pagePath = url => url.pathname.replace(/index(\.html)?$/, '');
    if (pagePath(new URL(galleryPath, location.href)) !== pagePath(location)) {
      const homeLink = document.createElement('a');
      homeLink.id = 'settings-home-link';
      homeLink.href = galleryPath;
      homeLink.textContent = '\uD83C\uDFE0 Home';
      header.appendChild(homeLink);

      // Games opened from a door in the 3D town also offer the way back to it.
      if (!overTown && sessionStorage.getItem('arcadeTown_spot') && !document.getElementById('town')) {
        const townLink = homeLink.cloneNode();
        townLink.id = 'settings-town-link';
        townLink.href = galleryPath.replace('index.html', '3d.html');
        townLink.textContent = '\uD83C\uDFD8\uFE0F Town';
        header.appendChild(townLink);
      }
    }
    header.appendChild(closeBtn);
    panel.appendChild(header);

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

    // Game Specific Section Container
    const gameSection = document.createElement('div');
    gameSection.id = 'settings-game-section';
    body.appendChild(gameSection);

    const basePath = galleryPath.replace('index.html', '');

    const musicSection = document.createElement('div');
    musicSection.id = 'settings-music-section';
    musicSection.className = 'ks-section';
    body.appendChild(musicSection);

    // ─── Arcade Cluster ───────────────────────────────────────────────────
    const arcadeCluster = document.createElement('div');
    arcadeCluster.className = 'settings-arcade-cluster';

    const arcadeTitle = document.createElement('h3');
    arcadeTitle.textContent = 'Arcade';
    arcadeTitle.className = 'settings-arcade-cluster-title';
    arcadeCluster.appendChild(arcadeTitle);

    // ─── Quick game switcher ──────────────────────────────────────────────
    // One-tap jumps between games without going through the gallery.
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
      { slug: 'maze-warden',     title: 'Maze Warden' }
    ];
    const currentGameMatch = location.pathname.match(/\/games\/([^/]+)/);
    const currentSlug = currentGameMatch ? currentGameMatch[1] : null;

    const switcher = document.createElement('div');
    switcher.id = 'settings-game-switcher';
    GAMES.forEach(function (g) {
      const icon = document.createElement('a');
      icon.className = 'kameko-switcher-icon' + (g.slug === currentSlug ? ' current' : '');
      icon.href = basePath + 'games/' + g.slug + '/';
      icon.title = g.title;
      icon.setAttribute('aria-label', g.title);
      const cover = document.createElement('img');
      cover.src = basePath + 'shared/covers/' + g.slug + '.svg';
      cover.alt = '';
      cover.loading = 'lazy';
      icon.appendChild(cover);
      switcher.appendChild(icon);
    });
    arcadeCluster.appendChild(switcher);

    const darkModeBtn = document.createElement('button');
    darkModeBtn.id = 'settings-dark-mode-btn';
    darkModeBtn.className = 'settings-btn compact';
    darkModeBtn.addEventListener('click', function () {
      setTheme(getSavedTheme() === 'dark' ? 'light' : 'dark');
    });
    arcadeCluster.appendChild(darkModeBtn);

    const installBtn = document.createElement('button');
    installBtn.id = 'settings-install-btn';
    installBtn.className = 'settings-btn compact';
    installBtn.textContent = '\uD83D\uDCF2 Install & back up';
    installBtn.addEventListener('click', openInstall);
    arcadeCluster.appendChild(installBtn);

    // ─── App section (collapsed by default) ───────────────────────────────
    // Dev mode, clear-data, and version/update controls are rarely needed —
    // they fold away behind a disclosure so the drawer stays short.
    const appDetails = document.createElement('details');
    appDetails.id = 'settings-app-details';
    const appSummary = document.createElement('summary');
    appSummary.textContent = '⚙️ App — version, updates & dev tools';
    appDetails.appendChild(appSummary);

    // --- Developer Mode Toggle ---
    const devModeRow = document.createElement('div');
    devModeRow.className = 'settings-row';
    devModeRow.style.background = 'transparent';
    devModeRow.style.border = 'none';
    devModeRow.style.padding = '0';
    
    const devModeLabel = document.createElement('label');
    devModeLabel.textContent = '\uD83D\uDCBB Developer Mode';
    devModeLabel.setAttribute('for', 'dev-mode-checkbox');
    devModeLabel.style.cursor = 'pointer';

    const devModeToggleSwitch = document.createElement('label');
    devModeToggleSwitch.className = 'kameko-switch';

    const devModeInput = document.createElement('input');
    devModeInput.type = 'checkbox';
    devModeInput.id = 'dev-mode-checkbox';
    devModeInput.addEventListener('change', (e) => {
        setDevMode(e.target.checked);
    });
    
    const devModeSlider = document.createElement('span');
    devModeSlider.className = 'kameko-slider';

    devModeToggleSwitch.appendChild(devModeInput);
    devModeToggleSwitch.appendChild(devModeSlider);

    devModeRow.appendChild(devModeLabel);
    devModeRow.appendChild(devModeToggleSwitch);
    appDetails.appendChild(devModeRow);

    // --- Clear Data Button (in its own container) ---
    const devToolsContainer = document.createElement('div');
    devToolsContainer.id = 'developer-tools-container';
    devToolsContainer.style.cssText = 'display:none; flex-direction:column; gap:10px; margin-top: 8px;';

    const clearDataBtn = document.createElement('button');
    clearDataBtn.id = 'clear-data-btn';
    clearDataBtn.className = 'settings-danger-btn';
    clearDataBtn.textContent = '\uD83D\uDDD1\uFE0F Clear All Game Data';
    clearDataBtn.addEventListener('click', clearAllGameData);

    devToolsContainer.appendChild(clearDataBtn);
    appDetails.appendChild(devToolsContainer);

    // --- Version & Updates Section ---
    const versionContainer = document.createElement('div');
    versionContainer.style.cssText = 'display:flex; flex-direction:column; gap:10px; margin-top:8px; font-family:sans-serif;';
    
    const versionHeaderRow = document.createElement('div');
    versionHeaderRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; color:rgba(255,255,255,0.7); font-size:0.9em;';
    
    const versionLabel = document.createElement('span');
    versionLabel.textContent = 'App Version';
    
    const versionDisplay = document.createElement('strong');
    versionDisplay.id = 'settings-version-display';
    versionDisplay.style.cssText = 'color:white;';
    versionDisplay.textContent = loadedVersion ? ('v' + loadedVersion.version + ' (' + loadedVersion.buildDate + ')') : 'v?';
    
    versionHeaderRow.appendChild(versionLabel);
    versionHeaderRow.appendChild(versionDisplay);
    
    const checkUpdatesBtn = document.createElement('button');
    checkUpdatesBtn.className = 'settings-btn';
    checkUpdatesBtn.textContent = 'Check for Updates';
    checkUpdatesBtn.style.textAlign = 'center';
    
    const updateResultBox = document.createElement('div');
    updateResultBox.style.cssText = 'display:none; flex-direction:column; gap:8px; background:rgba(0,0,0,0.3); border-radius:8px; padding:12px; border:1px solid rgba(100,100,255,0.3); font-size:0.85em;';
    
    checkUpdatesBtn.addEventListener('click', function() {
      checkUpdatesBtn.textContent = 'Checking...';
      fetchVersionInfo(true).then(function(newData) {
        if (newData && loadedVersion && newData.timestamp > loadedVersion.timestamp) {
          checkUpdatesBtn.style.display = 'none';
          
          updateResultBox.style.display = 'flex';
          updateResultBox.innerHTML = '';
          
          const title = document.createElement('div');
          title.textContent = '\u2728 New version available!';
          title.style.cssText = 'color:#a88aff; font-weight:700; margin-bottom:2px; font-size:1.1em;';
          
          const compareRow = document.createElement('div');
          compareRow.style.cssText = 'display:flex; justify-content:space-between; color:rgba(255,255,255,0.8); margin-bottom:6px;';
          compareRow.innerHTML = '<span>Current: v' + loadedVersion.version + '</span> \u2192 <span style="color:white; font-weight:bold;">Latest: v' + newData.version + '</span>';
          
          const applyBtn = document.createElement('button');
          applyBtn.className = 'settings-primary-btn';
          applyBtn.textContent = 'Update Now';
          applyBtn.addEventListener('click', function() { runUpdate(applyBtn); });
          
          updateResultBox.appendChild(title);
          updateResultBox.appendChild(compareRow);
          updateResultBox.appendChild(applyBtn);
          
          showUpdateBanner(newData); // Also spawn the toast in case they leave settings
          
        } else {
          checkUpdatesBtn.textContent = 'App is up to date \u2714\uFE0F';
          setTimeout(function() { checkUpdatesBtn.textContent = 'Check for Updates'; }, 2500);
        }
      }).catch(function() {
        checkUpdatesBtn.textContent = 'Error checking for updates';
        setTimeout(function() { checkUpdatesBtn.textContent = 'Check for Updates'; }, 2500);
      });
    });

    versionContainer.appendChild(versionHeaderRow);
    versionContainer.appendChild(checkUpdatesBtn);
    versionContainer.appendChild(updateResultBox);
    appDetails.appendChild(versionContainer);

    arcadeCluster.appendChild(appDetails);
    body.appendChild(arcadeCluster);

    panel.appendChild(body);
    panel.appendChild(affordance);
    overlay.appendChild(panel);

    // Close on backdrop click
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeSettings();
    });

    document.body.appendChild(overlay);

    // The Shadow Studio's games keep their own music. A game over the town leaves it to the town's player.
    if (!overTown && !location.pathname.includes('/studio/')) {
      const musicScript = document.createElement('script');
      musicScript.src = basePath + 'shared/music.js';
      document.body.appendChild(musicScript);
    }

    updateDarkModeButton();
    updateDevModeUI();
    openInstallFromLink();
  }

  // Pressing a link or picture and drifting a little starts the browser's own
  // drag, which swallows the click. A headset controller always drifts a little.
  document.addEventListener('dragstart', function (e) {
    if (e.target.closest && e.target.closest('a, img')) e.preventDefault();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectUI);
  } else {
    injectUI();
  }
})();
