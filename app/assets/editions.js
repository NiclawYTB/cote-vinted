// Classification prudente des éditions de jeux. Fonctions pures, sans accès réseau.
(function (root) {
  const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[’']/g, "'").replace(/[^a-z0-9+]+/g, ' ').replace(/\s+/g, ' ').trim();

  const EDITIONS = [
    { id: 'nintendo-selects', re: /\bnintendo selects?\b/ },
    // Platinum est un label de réédition, pas un mot-clé autonome :
    // on exige un marqueur d'édition ou une plateforme compatible.
    { id: 'platinum', re: /\b(?:platinum hits?|platinum edition|edition platinum|edition platine|platine edition|platine)\b/ },
    { id: 'platinum-platform', re: /\bplatinum\s+(?:ps1|ps2|ps3|xbox)\b$/ },
    { id: 'essentials', re: /\b(?:essentials edition|edition essentials|edition essentielles?|gamme essentials)\b/ },
    { id: 'essentials-platform', re: /\bessentials\b/ },
    { id: 'goty', re: /\b(?:goty|game of the year)(?: edition)?\b/ },
    { id: 'collector', re: /\bcollectors? edition\b|\bedition collectors?\b|\bcollector edition\b|\bedition collector\b|\b(?:version|coffret|pack)? ?collectors?$|\bcollector (?:ps ?\d|switch|xbox|wii|3?ds|psp|vita)\b/ },
    { id: 'limited', re: /\b(?:limited|limited run|limitee?) edition\b|\bedition limitee?\b|\bedition limitee run\b/ },
    { id: 'special', re: /\b(?:special|speciale) edition\b|\bedition speciale\b/ },
    // Un « bundle » seul est trop ambigu. Seuls les libellés explicites de bundle
    // console/édition sont retenus ; les lots de plusieurs jeux restent hors catégorie.
    { id: 'bundle', re: /\b(?:console bundle|bundle edition|edition bundle|pack console|pack avec console)\b/ },
    { id: 'standard', re: /\bstandard edition\b|\bedition standard\b/ }
  ];
  const REGIONS = [
    { id: 'japan', re: /\b(?:japan|japanese|japonais|japonaise|jpn|jap|ntsc j)\b/ },
    { id: 'america', re: /\b(?:usa|us version|version us|american|americaine|ntsc u)\b/ },
    { id: 'europe', re: /\b(?:european|europe|pal|eur|version europeenne)\b/ }
  ];
  const MULTI_GAME_LOT = /\b(?:lot|pack|bundle)\s+(?:de\s+)?\d*\s*(?:de\s+)?(?:jeux|games|titres)\b|\b(?:bundle|pack)\s+of\s+\d*\s*games\b|\b\d+\s+(?:jeux|games)\b|\b(?:multi game|multiple games|lot of games|games lot)\b/;
  const CONSOLE_PLATFORMS = new Set(['ps1', 'ps2', 'ps3', 'psp']);
  const REISSUE = new Set(['platinum', 'nintendo-selects', 'essentials']);

  function classify(text, platformOf) {
    const normalized = fold(text);
    const platforms = typeof platformOf === 'function' ? [...new Set(platformOf(text) || [])] : [];
    const isPokemonPlatinum = /\bpokemon platinum\b/.test(normalized);
    const isMultiGameLot = MULTI_GAME_LOT.test(normalized);
    const found = EDITIONS.filter((entry) => {
      if (entry.id === 'platinum' || entry.id === 'platinum-platform') return !isPokemonPlatinum && entry.re.test(normalized);
      if (entry.id === 'essentials-platform') {
        // « Essentials » seul n'est un label que dans un contexte PS3/PSP,
        // en position de suffixe (avant/après la plateforme).
        return !isMultiGameLot && entry.re.test(normalized) &&
          platforms.some((p) => CONSOLE_PLATFORMS.has(p)) &&
          /\bessentials\b(?:\s+(?:ps3|psp|playstation 3|playstation portable))?$/.test(normalized);
      }
      if (entry.id === 'bundle') return !isMultiGameLot && entry.re.test(normalized);
      return entry.re.test(normalized);
    }).map((entry) => entry.id === 'essentials-platform' ? 'essentials' : entry.id === 'platinum-platform' ? 'platinum' : entry.id);
    const unique = [...new Set(found)];
    const nonStandard = unique.filter((id) => id !== 'standard');
    const regionHits = REGIONS.filter((entry) => entry.re.test(normalized)).map((entry) => entry.id);
    const ambiguous = nonStandard.length > 1 || (nonStandard.length > 0 && unique.includes('standard')) ||
      regionHits.length > 1 ||
      (/\bntsc\b/.test(normalized) && !/\bntsc [ju]\b/.test(normalized));
    return {
      edition: ambiguous ? null : (nonStandard[0] || 'standard'),
      region: regionHits.length === 1 ? regionHits[0] : null,
      platform: platforms.length === 1 ? platforms[0] : null,
      ambiguous,
      markers: unique,
      regions: regionHits,
      multiGameLot: isMultiGameLot
    };
  }

  function compare(query, title, platformOf) {
    const wanted = classify(query, platformOf);
    const listed = classify(title, platformOf);
    if (listed.ambiguous) return { ok: false, why: 'édition ambiguë', wanted, listed };
    if (wanted.ambiguous) return { ok: false, why: 'recherche ambiguë', wanted, listed };
    if (wanted.platform && listed.platform && wanted.platform !== listed.platform)
      return { ok: false, why: 'autre console', wanted, listed };
    // Rééditions (Platinum, Nintendo Selects, Essentials) : même jeu, même contenu. Elles comptent avec l'édition
    // standard, sauf si la recherche demande elle-même une réédition. Plusieurs consoles citées (« PS4 compatible PS5 »)
    // ne rendent pas l'annonce ambiguë : la console est contrôlée par lot.js.
    const asStd = (e) => (REISSUE.has(e) ? 'standard' : e);
    const listedEdition = REISSUE.has(wanted.edition) ? listed.edition : asStd(listed.edition);
    if (wanted.edition !== listedEdition)
      return { ok: false, why: listedEdition !== 'standard' ? 'autre édition' : 'édition non confirmée', wanted, listed };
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
