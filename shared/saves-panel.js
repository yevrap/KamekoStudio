/**
 * saves-panel.js — the "Export and import" panel, loaded when someone opens it.
 *
 * Opened from the ☰ menu, the install panel, or #saves on any page. A QR code or a
 * link carries the saves inside the address (#saves=…), so nothing is stored online.
 * What gets saved and how two devices combine is in shared/saves.js.
 */
import { makeExport, pack, unpack, readSaves, importSaves, lastImport, undoImport, describeSaves } from './saves.js';
import { thisDevice, isInstalled } from './install.js';

const HTML = `
  <div class="ks-install-head">
    <h2 id="ks-saves-title" tabindex="-1" autofocus>Export and import</h2>
    <button type="button" class="ks-install-close" aria-label="Close"><svg class="ks-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
  </div>
  <div class="ks-saves-undo" hidden><span></span><button type="button" class="settings-btn">Undo</button></div>
  <p class="ks-saves-result" role="status"></p>

  <div class="ks-saves-review" hidden>
    <p class="ks-saves-theirs"></p>
    <p class="ks-saves-mine"></p>
    <button type="button" class="settings-primary-btn ks-saves-combine"></button>
    <p class="ks-saves-how">Keeps the best scores and every medal, map and deck from both. Settings come from the import.</p>
    <button type="button" class="settings-btn ks-saves-replace">Replace everything on this device</button>
    <button type="button" class="settings-btn ks-saves-cancel">Cancel</button>
    <div class="ks-saves-safari" hidden>
      <p>Do you play from your home screen? That app keeps its own saves. Copy this, open the app, and paste it in ☰, <b>Export and import</b>.</p>
      <button type="button" class="settings-btn">Copy for the app</button>
    </div>
  </div>

  <div class="ks-saves-main">
    <p>Scores, medals and settings live only on this device. Take them to another one, or keep a copy.</p>
    <h3>Export</h3>
    <div class="settings-row-pair">
      <button type="button" class="settings-btn compact ks-saves-qr" aria-expanded="false">QR code</button>
      <button type="button" class="settings-btn compact ks-saves-link">Link</button>
      <button type="button" class="settings-btn compact ks-saves-file">File</button>
    </div>
    <div class="ks-saves-code" hidden>
      <div class="ks-saves-square" role="img" aria-label="QR code with your saves"></div>
      <p>Scan it with your other device’s camera. On a Quest 3, say “Hey Meta, open QR code scanner”.
        <span class="ks-saves-fine">You have a lot of saves, so its squares are small. Hold the camera close, or use a link instead.</span></p>
    </div>
    <h3>Import</h3>
    <div class="settings-row-pair">
      <input type="text" class="ks-saves-paste" placeholder="Paste a link" aria-label="Paste a link" autocomplete="off" autocapitalize="off" spellcheck="false">
      <button type="button" class="settings-btn compact ks-saves-open">Open a file</button>
    </div>
    <input type="file" accept=".json,application/json" hidden>
    <p class="ks-saves-note">A QR code or link opens in your browser. If you play in an app on an iPhone’s home screen or a Mac’s Dock, paste the link here in the app.</p>
  </div>`;

let dialog = null, $, exported = null, incoming = null;

function deviceName() {
  const ua = navigator.userAgent;
  if (/Quest|OculusBrowser/.test(ua)) return 'Quest';
  if (/iPhone/.test(ua)) return 'iPhone';
  if (thisDevice() === 'iphone') return 'iPad';
  if (/Android/.test(ua)) return 'Android';
  return /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'a computer';
}

const day = date => new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const moment = date => new Date(date).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function say(text, failed = false) {
  $('.ks-saves-result').textContent = text;
  if (failed) $('.ks-saves-result').scrollIntoView({ block: 'nearest' });
}
const attempt = work => async () => {
  say('');
  try { await work(); } catch (err) {
    if (err.name !== 'AbortError') say(err.message || 'That didn’t work.', true); // Abort: the share sheet was closed
  }
};

/* ── Export ─────────────────────────────────────────────────────────────────── */

const linkFor = code => new URL('../#saves=' + code, import.meta.url).href;

async function copy(text) {
  try { await navigator.clipboard.writeText(text); } catch { throw new Error('This browser didn’t allow copying. Use a file instead.'); }
}

async function showCode() {
  const box = $('.ks-saves-code');
  const open = box.hidden;
  if (open) {
    const { default: qrcode } = await import('./vendor/qrcode-2.0.4.js');
    const code = qrcode(0, 'L');
    code.addData(linkFor(''), 'Byte');
    code.addData((await exported.packed).digits, 'Numeric');
    try { code.make(); } catch { throw new Error('Your saves are too big for a QR code. Use a link or a file.'); }
    const size = code.getModuleCount();
    $('.ks-saves-fine').hidden = size < 100;
    let path = '';
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (code.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
    $('.ks-saves-square').innerHTML = `<svg viewBox="-4 -4 ${size + 8} ${size + 8}" shape-rendering="crispEdges"><path d="${path}"/></svg>`;
  }
  box.hidden = !open;
  $('.ks-saves-qr').setAttribute('aria-expanded', String(open));
  if (open) box.scrollIntoView({ block: 'nearest' });
}

async function sendLink() {
  const url = linkFor((await exported.packed).link);
  if (thisDevice() !== 'computer' && navigator.share) {
    await navigator.share({ title: 'My Vibe Arcade saves', url });
    return;
  }
  await copy(url);
  say('Link copied. Open it on your other device.');
}

async function saveFile() {
  const name = 'vibe-arcade-saves-' + exported.data.savedAt.slice(0, 10) + '.json';
  const file = new File([JSON.stringify(exported.data)], name, { type: 'application/json' });
  // Phones: the share sheet, because a home-screen app has no downloads list.
  if (thisDevice() !== 'computer' && navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file] });
    say('Check that the file is where you put it.');
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  say('Look for ' + name + ' in your downloads.');
}

/* ── Import ─────────────────────────────────────────────────────────────────── */

function describe(saves) {
  const { games, last } = describeSaves(saves);
  return games ? `${games} ${games === 1 ? 'game' : 'games'} played, last on ${day(last)}` : 'no games played yet';
}

async function review(text) {
  incoming = await unpack(text);
  const mine = readSaves(localStorage);
  $('.ks-saves-theirs').textContent = `Exported${incoming.from ? ' from ' + incoming.from : ''} on ${day(incoming.savedAt)}: ${describe(incoming.saves)}.`;
  $('.ks-saves-mine').textContent = 'This device: ' + describe(mine) + '.';
  // With nothing played here there is nothing to combine with.
  const fresh = !describeSaves(mine).games;
  $('.ks-saves-combine').textContent = fresh ? 'Import' : 'Combine with this device';
  $('.ks-saves-how').hidden = $('.ks-saves-replace').hidden = fresh;
  $('.ks-saves-safari').hidden = thisDevice() !== 'iphone' || isInstalled();
  showReview(true);
}

function showReview(on) {
  $('.ks-saves-review').hidden = !on;
  $('.ks-saves-main').hidden = on;
  $('.ks-saves-undo').hidden = on || !lastImport(localStorage);
}

// Games hold their saves in memory, so the page starts over. A game over the town
// is a page inside another, and that one goes too.
function startOver() {
  let page = window;
  try { if (window.parent.townKeepAlive) page = window.parent; } catch { /* another site's page */ }
  page.history.replaceState(null, '', page.location.pathname + page.location.search + '#saves');
  page.location.reload();
}

function bring(replace) {
  if (window.KamekoMusic) window.KamekoMusic.pause(); // it saves itself as the page closes
  importSaves(localStorage, incoming, { replace });
  startOver();
}

/* ── The panel ──────────────────────────────────────────────────────────────── */

function build() {
  dialog = document.createElement('dialog');
  dialog.id = 'ks-saves';
  dialog.setAttribute('aria-labelledby', 'ks-saves-title');
  dialog.innerHTML = HTML;
  document.body.appendChild(dialog);
  $ = selector => dialog.querySelector(selector);

  $('.ks-install-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  // Games listen for keys on the whole page.
  dialog.addEventListener('keydown', e => e.stopPropagation());
  dialog.addEventListener('close', () => {
    if (location.hash.startsWith('#saves')) history.replaceState(null, '', location.pathname + location.search);
  });

  $('.ks-saves-qr').addEventListener('click', attempt(showCode));
  $('.ks-saves-link').addEventListener('click', attempt(sendLink));
  $('.ks-saves-file').addEventListener('click', attempt(saveFile));

  const paste = $('.ks-saves-paste'), picker = $('input[type=file]');
  paste.addEventListener('input', attempt(async () => {
    const text = paste.value;
    if (!text.trim()) return;
    paste.value = '';
    await review(text);
  }));
  $('.ks-saves-open').addEventListener('click', () => picker.click());
  picker.addEventListener('change', attempt(async () => {
    const file = picker.files[0];
    if (!file) return;
    const text = await file.text();
    picker.value = '';
    await review(text);
  }));

  $('.ks-saves-combine').addEventListener('click', attempt(() => bring(false)));
  $('.ks-saves-replace').addEventListener('click', attempt(() => bring(true)));
  $('.ks-saves-cancel').addEventListener('click', () => { say(''); showReview(false); });
  $('.ks-saves-safari button').addEventListener('click', attempt(async () => {
    await copy(linkFor((await pack(incoming)).link));
    say('Copied. Now open the app from your home screen.');
  }));
  $('.ks-saves-undo button').addEventListener('click', attempt(() => {
    if (!confirm('Go back to the saves from before the import? Anything played since then is lost.')) return;
    if (window.KamekoMusic) window.KamekoMusic.pause();
    undoImport(localStorage);
    startOver();
  }));
}

/** Opens the panel; with `code`, the saves from a link or QR code are ready to import. */
export function openSaves(code) {
  if (!dialog) build();
  const data = makeExport(localStorage, deviceName());
  exported = { data, packed: pack(data) };
  exported.packed.catch(() => {}); // told when a button needs it
  say('');
  $('.ks-saves-code').hidden = true;
  $('.ks-saves-qr').setAttribute('aria-expanded', 'false');
  const undo = lastImport(localStorage);
  if (undo) $('.ks-saves-undo span').textContent = `✓ Imported ${undo.from ? 'from ' + undo.from + ', ' : ''}${moment(undo.at)}`;
  showReview(false);
  if (!dialog.open) dialog.showModal();
  if (code) return attempt(() => review(code))();
}
