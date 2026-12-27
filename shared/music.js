/**
 * music.js — the arcade's music player, in the ☰ drawer of every page.
 * Loaded by settings.js. Separate from each game's own sound effects.
 *
 * To add a song: put an MP3 in shared/music/ and add a line to SONGS.
 *
 * Every game is its own page, so the song, position and on/off state live in
 * localStorage and the next page picks the music up where the last one left it.
 */
(function () {
  const SONGS = [
    { file: 'lava-music.mp3', title: 'Lava Music', seconds: 221 }
  ];

  const MUSIC_DIR = new URL('music/', document.currentScript.src).href;
  const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'];
  const SAVE_EVERY_MS = 2000;

  const audio = new Audio();
  audio.preload = 'none';

  // An iPhone ignores audio.volume (it takes the value, then quietly puts the old
  // one back), so the song goes through Web Audio and the slider moves a gain.
  let context = null;
  let gain = null;
  let level = 0.8;

  let current;             // index into SONGS
  let wanted;              // the player's choice: music on or off
  let loaded = -1;         // index whose file is in `audio`
  let pendingSeek = null;  // position to apply once the file's length is known
  let failed = -1;         // index of a song that would not load
  let lastSave = 0;
  let rows = [];

  function readState() {
    const index = SONGS.findIndex(s => s.file === localStorage.getItem('music_song'));
    current = Math.max(0, index);
    wanted = localStorage.getItem('music_on') === 'true';
    pendingSeek = index < 0 ? 0 : Number(localStorage.getItem('music_position')) || 0;
    loaded = -1;
    const volume = parseFloat(localStorage.getItem('music_volume'));
    setLevel(volume >= 0 && volume <= 1 ? volume : 0.8);
  }

  function saveState() {
    lastSave = Date.now();
    localStorage.setItem('music_song', SONGS[current].file);
    localStorage.setItem('music_on', String(wanted));
    localStorage.setItem('music_position', position().toFixed(1));
  }

  function position() {
    return pendingSeek !== null ? pendingSeek : audio.currentTime;
  }

  function seek(seconds) {
    if (loaded === current && audio.readyState >= 1) {
      pendingSeek = null;
      audio.currentTime = seconds;
    } else {
      pendingSeek = seconds;
    }
  }

  function setLevel(value) {
    level = value;
    if (gain) gain.gain.value = value;
  }

  function connect() {
    if (context) return;
    context = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
    gain = context.createGain();
    gain.gain.value = level;
    context.createMediaElementSource(audio).connect(gain).connect(context.destination);
    context.addEventListener('statechange', () => {
      if (context.state !== 'running') return;
      if (!audio.paused) stopWaitingForGesture();
      else if (wanted && !document.hidden) start();
    });
  }

  // Plain Web Audio is muted by the iPhone's silent switch; a music player isn't.
  function holdAudioSession(on) {
    if (navigator.audioSession) navigator.audioSession.type = on ? 'playback' : 'auto';
  }

  function start(fromTap) {
    connect();
    if (context.state !== 'running') {
      context.resume().catch(() => {});
      // Without a tap the song would run on in silence: wait for one.
      if (!fromTap) {
        waitForGesture();
        return;
      }
    }
    holdAudioSession(true);
    if (loaded !== current) {
      loaded = current;
      failed = -1;
      audio.src = MUSIC_DIR + SONGS[current].file;
    }
    audio.play().then(() => {
      if (context.state === 'running') stopWaitingForGesture();
      else waitForGesture();
    }, err => {
      // Browsers block sound until the first tap on a page: start on that tap.
      if (err.name === 'NotAllowedError' && wanted) waitForGesture();
    });
    if ('mediaSession' in navigator && window.MediaMetadata) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: SONGS[current].title, artist: 'Kameko Studio' });
    }
  }

  function play(index) {
    if (index !== current) {
      current = index;
      pendingSeek = 0;
    } else if (failed === index) {
      loaded = -1;
    }
    wanted = true;
    start(true);
    saveState();
    update();
  }

  function pause() {
    wanted = false;
    stopWaitingForGesture();
    audio.pause();
    holdAudioSession(false);
    saveState();
    update();
  }

  function onGesture(e) {
    // Taps in the drawer belong to its own controls.
    if (e.target.closest && e.target.closest('#settings-overlay')) return;
    if (wanted) start(true);
  }
  function waitForGesture() {
    GESTURES.forEach(type => window.addEventListener(type, onGesture, true));
  }
  function stopWaitingForGesture() {
    GESTURES.forEach(type => window.removeEventListener(type, onGesture, true));
  }

  // ─── Drawer section ────────────────────────────────────────────────────────

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function clock(seconds) {
    const s = Math.floor(seconds);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  function slider(label, max, step) {
    const input = el('input', 'ks-range');
    input.type = 'range';
    input.min = 0;
    input.max = max;
    input.step = step;
    input.setAttribute('aria-label', label);
    return input;
  }

  function buildSongRow(song, index) {
    const row = el('div', 'ks-song');
    const button = el('button', 'ks-row ks-song-btn');
    button.type = 'button';
    const icon = el('span', 'ks-song-icon');
    icon.setAttribute('aria-hidden', 'true');
    const text = el('span', 'ks-row-text');
    const hint = el('span', 'ks-row-hint');
    text.append(el('span', 'ks-row-label', song.title), hint);
    button.append(icon, text);
    button.addEventListener('click', () => {
      if (index === current && !audio.paused) pause();
      else play(index);
    });

    const bar = slider('Position in ' + song.title, song.seconds, 1);
    bar.addEventListener('input', () => {
      seek(Number(bar.value));
      update();
    });
    bar.addEventListener('change', saveState);
    row.append(button, bar);
    return { row, button, hint, bar };
  }

  function buildSection(container) {
    const group = el('div', 'ks-group');
    rows = SONGS.map(buildSongRow);
    rows.forEach(r => group.appendChild(r.row));

    const row = el('label', 'ks-row ks-volume');
    const volume = slider('Music volume', 1, 0.05);
    volume.value = level;
    volume.addEventListener('input', () => {
      setLevel(Number(volume.value));
      localStorage.setItem('music_volume', volume.value);
    });
    row.append(el('span', 'ks-row-label', 'Volume'), volume);
    group.appendChild(row);
    container.append(el('h3', 'ks-section-title', 'Music'), group);
    update();
  }

  function update() {
    rows.forEach((r, index) => {
      const song = SONGS[index];
      const isCurrent = index === current;
      const isPlaying = isCurrent && !audio.paused;
      const at = isCurrent ? position() : 0;
      const isOpen = isPlaying || at >= 1;
      r.row.classList.toggle('playing', isPlaying);
      r.button.setAttribute('aria-label', (isPlaying ? 'Pause ' : 'Play ') + song.title);
      r.hint.textContent = failed === index ? 'Couldn’t load. Tap to try again.'
        : isOpen ? clock(at) + ' / ' + clock(song.seconds) : clock(song.seconds);
      r.bar.hidden = !isOpen;
      r.bar.value = at;
      r.bar.setAttribute('aria-valuetext', clock(at) + ' of ' + clock(song.seconds));
    });
  }

  // ─── Wiring ────────────────────────────────────────────────────────────────

  audio.addEventListener('loadedmetadata', () => {
    if (pendingSeek !== null) seek(pendingSeek);
  });
  audio.addEventListener('timeupdate', () => {
    if (wanted && Date.now() - lastSave > SAVE_EVERY_MS) saveState();
    update();
  });
  audio.addEventListener('play', update);
  audio.addEventListener('pause', update);
  audio.addEventListener('ended', () => {
    pendingSeek = 0;
    loaded = -1;
    play((current + 1) % SONGS.length);
  });
  audio.addEventListener('error', () => {
    failed = current;
    pause();
  });

  // Leaving the page or the app silences the music; coming back resumes it.
  function hold(away) {
    if (!wanted) return;
    if (away) {
      saveState();
      audio.pause();
    } else {
      start();
    }
  }
  let inVR = false;
  document.addEventListener('visibilitychange', () => { if (!inVR) hold(document.hidden); });
  window.addEventListener('pagehide', () => { if (wanted) saveState(); });
  window.addEventListener('pageshow', e => {
    // Back/forward restored this page: another one may have changed the music.
    if (!e.persisted) return;
    audio.pause();
    readState();
    if (wanted) start();
    update();
  });

  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', () => play(current));
    navigator.mediaSession.setActionHandler('pause', pause);
  }

  window.KamekoMusic = {
    isPlaying: () => !audio.paused,
    pause: pause,
    toggle: () => { if (audio.paused) play(current); else pause(); },
    // A headset hides the page during VR, and reports being put away on its own session.
    setVR: value => { inVR = value; },
    hold: hold
  };

  readState();
  buildSection(document.getElementById('settings-music-section'));
  if (wanted && !document.hidden) start();
})();
