// Classification prudente des éditions de jeux. Fonctions pures, sans accès réseau.
(function (root) {
  const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[’']/g, "'").replace(/[^a-z0-9+]+/g, ' ').replace(/\s+/g, ' ').trim();

  // « Ultimate Spider-Man » et « The Collection » ne sont pas des éditions.
  const EDITIONS = [
    { id: 'nintendo-selects', re: /\bnintendo selects?\b/ },
    { id: 'platinum', re: /\bplatinum(?: hits?)?\b/ },
    { id: 'essentials', re: /\bessentials?\b/ },
    { id: 'goty', re: /\b(?:goty|game of the year)(?: edition)?\b/ },
    { id: 'collector', re: /\bcollectors? edition\b|\bedition collectors?\b|\bcollector edition\b/ },
    { id: 'limited', re: /\b(?:limited|limited run|limitee?) edition\b|\bedition limitee?\b/ },
    { id: 'special', re: /\b(?:special|speciale) edition\b|\bedition speciale\b/ },
    { id: 'bundle', re: /\b(?:console )?bundle\b|\bbundle edition\b|\bpack (?:console|jeu)\b/ },
    { id: 'standard', re: /\bstandard edition\b|\bedition standard\b/ }
  ];
  const REGIONS = [
    { id: 'japan', re: /\b(?:japan|japanese|japonais|japonaise|jpn|jap|ntsc j)\b/ },
    { id: 'america', re: /\b(?:usa|us version|version us|american|americaine|ntsc u)\b/ },
    { id: 'europe', re: /\b(?:european|europe|pal|eur|version europeenne)\b/ }
  ];

  function classify(text, platformOf) {
    const normalized = fold(text);
    const found = EDITIONS.filter((entry) => entry.re.test(normalized) && !(entry.id === 'platinum' && /\bpokemon platinum\b/.test(normalized) && !/\bplatinum edition\b/.test(normalized))).map((entry) => entry.id);
    const unique = [...new Set(found)];
    const nonStandard = unique.filter((id) => id !== 'standard');
    const regionHits = REGIONS.filter((entry) => entry.re.test(normalized)).map((entry) => entry.id);
    const platforms = typeof platformOf === 'function' ? [...new Set(platformOf(text) || [])] : [];
    const ambiguous = nonStandard.length > 1 || (nonStandard.length > 0 && unique.includes('standard')) || regionHits.length > 1 || platforms.length > 1 || (/\\bntsc\\b/.test(normalized) && !/\\bntsc [ju]\\b/.test(normalized));
    return {
      edition: ambiguous ? null : (nonStandard[0] || 'standard'),
      region: regionHits.length === 1 ? regionHits[0] : null,
      platform: platforms.length === 1 ? platforms[0] : null,
      ambiguous,
      markers: unique,
      regions: regionHits
    };
  }

  function compare(query, title, platformOf) {
    const wanted = classify(query, platformOf);
    const listed = classify(title, platformOf);
    if (listed.ambiguous) return { ok: false, why: 'édition ambiguë', wanted, listed };
    if (wanted.ambiguous) return { ok: false, why: 'recherche ambiguë', wanted, listed };
    if (wanted.platform && listed.platform && wanted.platform !== listed.platform)
      return { ok: false, why: 'autre console', wanted, listed };
    if (wanted.edition !== listed.edition)
      return { ok: false, why: listed.edition !== 'standard' ? 'autre édition' : 'édition non confirmée', wanted, listed };
    if (wanted.region && listed.region && wanted.region !== listed.region)
      return { ok: false, why: 'autre région', wanted, listed };
    if (wanted.region && !listed.region)
      return { ok: false, why: 'région non confirmée', wanted, listed };
    return { ok: true, why: null, wanted, listed };
  }

  const api = { classify, compare, fold };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).editions = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
