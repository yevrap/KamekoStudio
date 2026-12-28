// ─── Deck Link — a deck as the ?import= part of a shared link ─────────────────

// btoa takes only Latin letters, so decks travel as UTF-8, in letters that are safe in a link.
export function packDeck(deck) {
  const bytes = new TextEncoder().encode(JSON.stringify({ name: deck.name, pairs: deck.pairs }));
  return btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function unpackDeck(payload) {
  const raw = atob(payload.replace(/[- ]/g, '+').replace(/_/g, '/')); // an old link's + arrives as a space
  const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { text = raw; } // a link from before UTF-8
  return JSON.parse(text);
}
