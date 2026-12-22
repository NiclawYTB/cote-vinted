// Exclusions personnalisées pour la cote jeux. Fonctions pures, sans dépendance.
(function (root) {
  function normalize(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function parseWords(value) { const source = Array.isArray(value) ? value : String(value || '').split(','); return [...new Set(source.map(normalize).filter(Boolean))]; }
  // Début de mot (« cassé » → « cassée »). Exception : « vide » ne touche pas « jeu vidéo ».
  function matches(title, words) {
    const tokens = normalize(title).split(' ').filter(Boolean);
    return words.some((word) => { const parts = word.split(' '); if (parts.length === 1) return tokens.some((token) => token.startsWith(parts[0]) && !(/^vides?$/.test(parts[0]) && /^video/.test(token))); for (let i = 0; i <= tokens.length - parts.length; i++) if (parts.every((part, j) => tokens[i + j].startsWith(part))) return true; return false; });
  }
  function filter(items, value, enabled = true) { const list = Array.isArray(items) ? items : []; const words = parseWords(value); if (!enabled || !words.length) return { items: list.slice(), removed: 0 }; const kept = []; let removed = 0; for (const item of list) { if (matches(item && item.title, words)) removed++; else kept.push(item); } return { items: kept, removed }; }
  const api = { normalize, parseWords, matches, filter };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else (root.VH = root.VH || {}).exclusions = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
