/**
 * install.js — the "Install the arcade" panel, loaded when someone opens it.
 *
 * Opened from the ☰ drawer, the home page's install row, or any page's
 * #install link. Steps for each device, and whether the arcade is saved for
 * offline play. On an iPhone a home-screen app keeps its own saves, and removing
 * it deletes them, so the panel leads to Export and import (saves-panel.js).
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

export function thisDevice() {
  const ua = navigator.userAgent;
  // An iPad calls itself a Mac, but only the iPad has a touch screen.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iphone';
  return /Android/.test(ua) ? 'android' : 'computer';
}

export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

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
  <button type="button" class="settings-btn ks-install-saves">Export and import</button>
  <details class="ks-disclosure ks-install-again">
    <summary>Already on your home screen with an old icon?</summary>
    <ol>
      <li>Open it from the home screen and tap <b>Export and import</b> here, then <b>File</b>. On an iPhone, pick <b>Save to Files</b>.</li>
      <li>Check the file is there. Removing the app deletes its saves.</li>
      <li>Remove the old icon, then add the arcade again with the steps above.</li>
      <li>Open the new one, come back to <b>Export and import</b> and tap <b>Open a file</b>.</li>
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

  $('.ks-install-saves').addEventListener('click', () => {
    dialog.close();
    window.KamekoSettings.openSaves();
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
  dialog.querySelector('.ks-install-again').open = installed;
  showOfflineState();
  if (!dialog.open) dialog.showModal();
}
