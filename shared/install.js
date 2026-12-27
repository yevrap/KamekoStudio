/**
 * install.js — the "Install & back up" panel, loaded when someone opens it.
 *
 * Opened from the ☰ drawer, the home page's install row, or any page's
 * #install link. Steps for each device, whether the arcade is saved for
 * offline play, and a backup file for saves: on an iPhone a home-screen app
 * keeps its own saves, and removing it deletes them.
 */

const DEVICES = {
  iphone: {
    label: 'iPhone & iPad',
    steps: [
      'Open the arcade in <b>Safari</b>.',
      'In Safari’s own bar, tap the <b>three lines</b> to the left of the address, then <b>Share</b>. No three lines there? Tap <b>Share</b>, the square with an arrow, or <b>•••</b> and then <b>Share</b>.',
      'Tap <b>View More</b> if you see it, then <b>Add to Home Screen</b>. Not in the list? Scroll to the bottom and tap <b>Edit Actions</b> to add it.',
      'Leave <b>Open as Web App</b> on if you see it, then tap <b>Add</b>.'
    ]
  },
  android: {
    label: 'Android',
    steps: [
      'Open the arcade in <b>Chrome</b>.',
      'Tap <b>⋮</b> at the top right.',
      'Tap <b>Add to Home screen</b>, then <b>Install</b>.'
    ]
  },
  computer: {
    label: 'Computer',
    steps: [
      '<b>Chrome or Edge:</b> click the install icon at the right end of the address bar.',
      '<b>Safari on a Mac:</b> choose <b>File</b>, then <b>Add to Dock</b>.'
    ]
  }
};

function thisDevice() {
  const ua = navigator.userAgent;
  // An iPad calls itself a Mac, but only the iPad has a touch screen.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iphone';
  return /Android/.test(ua) ? 'android' : 'computer';
}

const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// ─── Backup ──────────────────────────────────────────────────────────────────

export function makeBackup(storage, now = new Date()) {
  const saves = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    saves[key] = storage.getItem(key);
  }
  return { app: 'kameko-arcade', format: 1, savedAt: now.toISOString(), saves };
}

export function readBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { data = null; }
  const saves = data && data.app === 'kameko-arcade' && data.format === 1 && data.saves;
  if (!saves || typeof saves !== 'object' || Array.isArray(saves) ||
      !Object.values(saves).every(v => typeof v === 'string')) {
    throw new Error('That file isn’t an arcade backup.');
  }
  return data;
}

// All or nothing: if the browser refuses one save, the old ones come back.
// Keys that aren't in the backup stay, since other sites can share this storage.
export function restoreBackup(storage, saves) {
  const before = Object.keys(saves).map(key => [key, storage.getItem(key)]);
  try {
    Object.entries(saves).forEach(([key, value]) => storage.setItem(key, value));
  } catch (err) {
    before.forEach(([key, value]) => { if (value === null) storage.removeItem(key); });
    before.forEach(([key, value]) => { if (value !== null) storage.setItem(key, value); });
    throw err;
  }
}

async function saveBackupFile() {
  const backup = makeBackup(localStorage);
  const name = 'vibe-arcade-saves-' + backup.savedAt.slice(0, 10) + '.json';
  const file = new File([JSON.stringify(backup)], name, { type: 'application/json' });
  // Phones: the share sheet, because a home-screen app has no downloads list.
  if (thisDevice() !== 'computer' && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (err) {
      if (err.name === 'AbortError') return 'Not saved.';
      throw err;
    }
    return 'Check the file is where you put it before you remove the app.';
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  return 'Look for ' + name + ' in your downloads.';
}

async function restoreFrom(file) {
  const backup = readBackup(await file.text());
  const day = new Date(backup.savedAt).toLocaleDateString(undefined, { dateStyle: 'medium' });
  if (!confirm('Replace the saves on this device with your backup from ' + day + '?')) return 'Nothing changed.';
  restoreBackup(localStorage, backup.saves);
  location.reload();
  return 'Restored.';
}

// ─── Panel ───────────────────────────────────────────────────────────────────

const HTML = `
  <div class="ks-install-head">
    <h2 id="ks-install-title" tabindex="-1" autofocus>Install the arcade</h2>
    <button type="button" class="ks-install-close" aria-label="Close"><svg class="ks-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
  </div>
  <p class="ks-install-offline" role="status"></p>
  <button type="button" class="settings-primary-btn ks-install-now" hidden>Install now</button>
  <div class="ks-install-devices"></div>
  <ol class="ks-install-steps"></ol>
  <h3>Your saves</h3>
  <p>Scores and settings live only on this device. A home-screen app on an iPhone keeps its own,
     separate from Safari.</p>
  <div class="settings-row-pair">
    <button type="button" class="settings-btn compact ks-install-save">Save a backup</button>
    <button type="button" class="settings-btn compact ks-install-restore">Restore</button>
  </div>
  <input type="file" accept=".json,application/json" hidden>
  <p class="ks-install-result" role="status"></p>
  <details class="ks-disclosure ks-install-again">
    <summary>Already on your home screen with an old icon?</summary>
    <ol>
      <li>Open it from the home screen and tap <b>Save a backup</b> here. On an iPhone, pick <b>Save to Files</b>.</li>
      <li>Check the backup is there. Removing the app deletes its saves.</li>
      <li>Remove the old icon, then add the arcade again with the steps above.</li>
      <li>Open the new one, come back to this panel and tap <b>Restore</b>.</li>
    </ol>
  </details>`;

let dialog = null;

function build() {
  dialog = document.createElement('dialog');
  dialog.id = 'ks-install';
  dialog.setAttribute('aria-labelledby', 'ks-install-title');
  dialog.innerHTML = HTML;
  document.body.appendChild(dialog);
  const $ = selector => dialog.querySelector(selector);

  $('.ks-install-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  // Games listen for keys on the whole page.
  dialog.addEventListener('keydown', e => e.stopPropagation());
  dialog.addEventListener('close', () => {
    if (location.hash === '#install') history.replaceState(null, '', location.pathname + location.search);
  });

  const steps = $('.ks-install-steps');
  const showDevice = id => { steps.innerHTML = DEVICES[id].steps.map(s => '<li>' + s + '</li>').join(''); };
  $('.ks-install-devices').appendChild(window.KamekoSettings.ui.segmented({
    label: 'Steps for',
    options: Object.entries(DEVICES).map(([value, d]) => ({ value, label: d.label })),
    value: thisDevice(),
    onChange: showDevice
  }));
  showDevice(thisDevice());

  $('.ks-install-now').addEventListener('click', async () => {
    const prompt = window.KamekoInstallPrompt;
    window.KamekoInstallPrompt = null;
    $('.ks-install-now').hidden = true;
    await prompt.prompt();
  });

  const result = $('.ks-install-result');
  const report = work => work
    .then(text => { result.textContent = text; })
    .catch(err => { result.textContent = 'That didn’t work: ' + err.message; });
  const picker = $('input[type=file]');
  $('.ks-install-save').addEventListener('click', () => report(saveBackupFile()));
  $('.ks-install-restore').addEventListener('click', () => picker.click());
  picker.addEventListener('change', () => {
    if (picker.files[0]) report(restoreFrom(picker.files[0]));
    picker.value = '';
  });
}

async function showOfflineState() {
  const line = dialog.querySelector('.ks-install-offline');
  if (!('serviceWorker' in navigator)) {
    line.textContent = 'This browser can’t save the games for offline play.';
    return;
  }
  const registration = await navigator.serviceWorker.getRegistration();
  if (registration && registration.active) {
    line.textContent = '✅ Saved on this device. The games work without a connection, and so does any song you’ve played.';
  } else if (registration) {
    line.textContent = '⏳ Saving the games for offline play…';
    navigator.serviceWorker.ready.then(showOfflineState);
  } else {
    line.textContent = 'Not saved for offline play yet. Open the arcade once with a connection.';
  }
}

export function openInstall() {
  if (!dialog) build();
  const installed = isInstalled();
  dialog.querySelector('#ks-install-title').textContent = installed ? 'The arcade is installed' : 'Install the arcade';
  dialog.querySelector('.ks-install-now').hidden = installed || !window.KamekoInstallPrompt;
  dialog.querySelector('.ks-install-result').textContent = '';
  dialog.querySelector('.ks-install-again').open = installed;
  showOfflineState();
  if (!dialog.open) dialog.showModal();
}
