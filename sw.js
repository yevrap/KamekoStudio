/**
 * sw.js — offline support for the arcade.
 *
 * offline-files.js lists every arcade file with a content hash. Installing a
 * new version downloads only the files whose hash changed and checks each one,
 * so a half-finished deploy can never be saved: the install fails and the
 * browser tries again later. Pages get the saved copy, so a version is served
 * whole or not at all. Songs are big, so each is saved the first time it plays
 * instead of holding up the install. Anything not in the list (studio/, docs/) goes to the
 * network as usual.
 *
 * scripts/build-offline-files.js writes the list; bump-version.js runs it.
 */
importScripts('offline-files.js');

const FILES = self.OFFLINE_FILES;
const CACHE = 'kameko-offline';
const ROOT = new URL('./', self.location).href;
const PARALLEL = 12;
const WHEN_PLAYED = /\.mp3$/;
// A phone keeps the name and icon it sees when the arcade is added to the home
// screen, so these come from the live site when it answers.
const LIVE_FIRST = /^(manifest\.webmanifest|shared\/icons\/.*)$/;

const cacheKey = hash => ROOT + '__offline/' + hash;

async function hashOf(buffer) {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}

async function save(path) {
  const cache = await caches.open(CACHE);
  const key = cacheKey(FILES[path]);
  if (await cache.match(key)) return;
  const res = await fetch(ROOT + path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(path + ': HTTP ' + res.status);
  const body = await res.arrayBuffer();
  if (await hashOf(body) !== FILES[path]) throw new Error(path + ': not the version in offline-files.js');
  const type = res.headers.get('Content-Type') || 'application/octet-stream';
  await cache.put(key, new Response(body, { headers: { 'Content-Type': type } }));
}

// One download per song, however many ranges the player asks for meanwhile.
const saving = new Map();
function saveOnce(path) {
  if (!saving.has(path)) {
    saving.set(path, save(path).catch(() => {}).finally(() => saving.delete(path)));
  }
  return saving.get(path);
}

async function saveAll() {
  const queue = Object.keys(FILES).filter(path => !WHEN_PLAYED.test(path));
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (queue.length) await save(queue.shift());
  }));
}

async function dropOldFiles() {
  const cache = await caches.open(CACHE);
  const current = new Set(Object.values(FILES).map(cacheKey));
  for (const req of await cache.keys()) {
    if (!current.has(req.url)) await cache.delete(req);
  }
}

self.addEventListener('install', event => {
  event.waitUntil(saveAll().then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(dropOldFiles().then(() => self.clients.claim()));
});

// Safari only plays audio from a server that answers byte ranges.
async function partial(res, range) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2])) return res;
  const blob = await res.blob();
  const start = match[1] ? Number(match[1]) : Math.max(0, blob.size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), blob.size - 1) : blob.size - 1;
  if (start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + blob.size } });
  }
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type'),
      'Content-Range': 'bytes ' + start + '-' + end + '/' + blob.size,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes'
    }
  });
}

async function serve(path, event) {
  const { request } = event;
  const cache = await caches.open(CACHE);
  const key = cacheKey(FILES[path]);
  let hit = await cache.match(key);
  if (!hit && WHEN_PLAYED.test(path)) {
    event.waitUntil(saveOnce(path));
    return fetch(request);
  }
  if (!hit) {
    // The browser may clear saved files when space runs low: save it again.
    await saveOnce(path);
    hit = await cache.match(key);
  }
  if (!hit) return fetch(request);
  const range = request.headers.get('Range');
  return range ? partial(hit, range) : hit;
}

async function serveLive(path, event) {
  try {
    const res = await fetch(ROOT + path, { cache: 'no-cache', signal: AbortSignal.timeout(4000) });
    if (res.ok) return res;
  } catch { /* offline or too slow: the saved copy will do */ }
  return serve(path, event);
}

function offlinePage() {
  return new Response(
    '<!DOCTYPE html><html lang="en"><meta charset="UTF-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>No connection</title>' +
    '<body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:16px;padding:24px;' +
    'text-align:center;font:17px system-ui,sans-serif;background:#0a0a14;color:#e0e0ff">' +
    '<h1 style="margin:0;font-size:1.4em">This page needs a connection</h1>' +
    '<p style="margin:0">The arcade games are saved on your device and still work.</p>' +
    '<a href="' + ROOT + '" style="padding:14px;border-radius:10px;background:#4f46e5;color:#fff;' +
    'text-decoration:none;font-weight:600">Back to the arcade</a>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(ROOT)) return;

  let path = decodeURIComponent(url.pathname.slice(new URL(ROOT).pathname.length));
  // version.json?t=… is the update check, which has to see the live site.
  const updateCheck = path === 'version.json' && url.searchParams.has('t');
  if (path === '' || path.endsWith('/')) path += 'index.html';

  if (Object.hasOwn(FILES, path) && !updateCheck) {
    event.respondWith(LIVE_FIRST.test(path) ? serveLive(path, event) : serve(path, event));
  } else if (request.mode === 'navigate') {
    // games/durak without its slash: relative files only resolve with it.
    event.respondWith(Object.hasOwn(FILES, path + '/index.html')
      ? Response.redirect(url.origin + url.pathname + '/' + url.search)
      : fetch(request).catch(offlinePage));
  }
});
