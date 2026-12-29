// Score de fiabilité de la cote jeux — calcul local, sans requête réseau ni stockage.
(function (root) {
  const L = typeof module !== 'undefined' && module.exports ? require('./lot.js') : root.VH.lot;
  const S = typeof module !== 'undefined' && module.exports ? require('./stats.js') : root.VH.stats;
  const MARKET = ['vinted', 'lbc', 'ebay'];
  const round = (n) => Math.round(n * 10) / 10;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  function identity(item, source) {
    if (item.url) {
      try { const u = new URL(item.url); u.search = ''; u.hash = ''; return 'url:' + u.hostname.toLowerCase() + u.pathname.replace(/\/$/, '').toLowerCase(); }
      catch (_) { return 'url:' + String(item.url).trim().toLowerCase(); }
    }
    const title = String(item.title || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    return title && Number.isFinite(item.price) ? 'fallback:' + title + '|' + item.price : source + ':' + title;
  }

  function rawRows(raw) {
    const seen = new Map(), rows = [];
    for (const source of MARKET) for (const item of (Array.isArray(raw && raw[source]) ? raw[source] : [])) {
      if (!item || typeof item.title !== 'string' || !item.title.trim() || !Number.isFinite(item.price) || item.price <= 0) continue;
      const key = identity(item, source), previousSource = seen.get(key);
      // Les clés de secours titre+prix ne dédupliquent qu'entre plateformes, pas deux annonces distinctes d'une même source.
      if (previousSource && (key.startsWith('url:') || previousSource !== source)) continue;
      seen.set(key, source);
      rows.push({ ...item, source });
    }
    return rows;
  }

  function comparableRows(query, rows, want) {
    const same = rows.flatMap((item) => {
      const match = L.matchWhy(query, item.title, item);
      if (!match || match.why || match.score <= 0) return [];
      const condition = L.condOf(item.title, item.cond);
      if (!L.condOk(want, L.stateOf(query, item.title, item.cond))) return []; // même tri que la cote (lot.js)
      return [{ ...item, condition, match: match.score }];
    });
    return L.sift ? L.sift(query, same) : same;
  }

  function outlierRatio(prices) {
    const values = prices.filter((p) => Number.isFinite(p) && p > 0).sort((a, b) => a - b);
    if (values.length < 4) return 0;
    const q = (p) => { const at = (values.length - 1) * p, lo = Math.floor(at); return values[lo + 1] === undefined ? values[lo] : values[lo] + (at - lo) * (values[lo + 1] - values[lo]); };
    const med = q(0.5), q1 = q(0.25), q3 = q(0.75), iqr = q3 - q1;
    const low = Math.max(q1 - 1.5 * iqr, med * 0.3), high = Math.min(q3 + 1.5 * iqr, med * 3);
    return values.filter((p) => p < low || p > high).length / values.length;
  }

  function calculate(query, raw, statsBySource, want, estimate, now = Date.now()) {
    const rawListings = rawRows(raw || {});
    const rows = comparableRows(query, rawListings, want || 'cib');
    const rawCount = rawListings.length, comparableCount = rows.length;
    const ratio = rawCount ? comparableCount / rawCount : 0;
    const sources = [...new Set(rows.map((x) => x.source))], prices = rows.map((x) => x.price);
    const dispersion = prices.length >= 3 ? (() => { const st = S.stats(prices); return st && st.med > 0 ? (st.q3 - st.q1) / st.med : null; })() : null;
    const outliers = outlierRatio(prices);

    const expected = L.platformOf(query);
    const platformRate = expected.length && rawCount
      ? rawListings.filter((item) => { const actual = L.platformOf(item.title); return actual.length > 0 && actual.some((p) => expected.includes(p)); }).length / rawCount
      : null;

    const knownConditions = rows.filter((x) => x.condition != null).length;
    const conditionRate = comparableCount ? knownConditions / comparableCount : 0;
    const dated = rows.map((x) => {
      let at = x.at ?? x.created_at_ts ?? x.created_at ?? null;
      if (typeof at === 'string' && !/^\d+(?:\.\d+)?$/.test(at.trim())) at = Date.parse(at); else at = Number(at);
      if (!Number.isFinite(at) || at <= 0) return null;
      if (at < 1e12) at *= 1000;
      if (at < 946684800000 || at > now + 5 * 60000) return null;
      return Math.max(0, (now - at) / 86400000);
    }).filter((x) => x != null);
    const ageCoverage = comparableCount ? dated.length / comparableCount : 0;
    const medianAge = dated.length ? [...dated].sort((a, b) => a - b)[Math.floor(dated.length / 2)] : null;

    // stats.n ne sert jamais aux volumes ; les statistiques par source servent seulement à l'accord des médianes.
    const marketStats = MARKET.map((id) => statsBySource && statsBySource[id]).filter((s) => s && Number.isFinite(s.med) && s.med > 0);
    const pc = statsBySource && statsBySource.pricecharting;
    const crossMedians = marketStats.map((s) => s.med);
    if (pc && Number.isFinite(pc.med) && pc.med > 0) crossMedians.push(pc.med);
    const crossRatio = crossMedians.length >= 2 ? Math.max(...crossMedians) / Math.min(...crossMedians) : null;

    const parts = {
      volume: comparableCount >= 40 ? 25 : comparableCount >= 20 ? 22 : comparableCount >= 10 ? 18 : comparableCount >= 5 ? 12 : comparableCount >= 3 ? 6 : comparableCount ? 2 : 0,
      dispersion: dispersion == null ? 4 : dispersion <= 0.3 ? 15 : dispersion <= 0.5 ? 12 : dispersion <= 0.8 ? 8 : dispersion <= 1.2 ? 4 : 0,
      outliers: outliers <= 0.02 ? 15 : outliers <= 0.08 ? 12 : outliers <= 0.15 ? 8 : outliers <= 0.3 ? 4 : 0,
      platform: platformRate == null ? 0 : platformRate >= 0.95 ? 10 : platformRate >= 0.8 ? 8 : platformRate >= 0.65 ? 5 : 1,
      condition: conditionRate >= 0.95 ? 10 : conditionRate >= 0.75 ? 8 : conditionRate >= 0.5 ? 5 : 1,
      age: !dated.length ? 1 : ageCoverage >= 0.8 && medianAge <= 45 ? 10 : ageCoverage >= 0.6 && medianAge <= 90 ? 8 : ageCoverage >= 0.4 && medianAge <= 180 ? 5 : 1,
      comparable: ratio >= 0.85 ? 10 : ratio >= 0.65 ? 8 : ratio >= 0.45 ? 5 : 1,
      agreement: crossRatio == null ? 1 : crossRatio <= 1.25 ? 5 : crossRatio <= 1.6 ? 4 : crossRatio <= 2 ? 2 : 0,
    };
    let score = Object.values(parts).reduce((a, b) => a + b, 0);
    if (comparableCount < 3) score = Math.min(score, 24);
    else if (comparableCount < 5) score = Math.min(score, 44);
    else if (comparableCount < 8) score = Math.min(score, 59);
    else if (comparableCount < 12) score = Math.min(score, 69);
    score = clamp(Math.round(score), 0, 100);

    const reasons = [];
    if (comparableCount < 8) reasons.push(comparableCount < 3 ? 'moins de 3 annonces comparables' : 'échantillon réduit');
    if (dispersion != null && dispersion > 0.5) reasons.push('prix dispersés');
    if (outliers > 0.08) reasons.push('valeurs aberrantes détectées');
    if (platformRate == null) reasons.push('plateforme de recherche ou annonces non reconnue');
    else if (platformRate < 0.8) reasons.push('plateformes peu cohérentes ou non reconnues');
    if (conditionRate < 0.75) reasons.push('état souvent non précisé');
    if (!dated.length) reasons.push('âge des annonces indisponible');
    else if (ageCoverage < 0.6 || medianAge > 90) reasons.push('annonces anciennes ou dates incomplètes');
    if (ratio < 0.65) reasons.push('peu d’annonces réellement comparables');
    if (crossRatio != null && crossRatio > 1.6) reasons.push('sources en désaccord');
    if (sources.length < 2) reasons.push('une seule plateforme exploitable');
    if (!comparableCount || !Number.isFinite(estimate)) reasons.push('données insuffisantes pour confirmer la cote');

    const level = score >= 70 ? 'élevé' : score >= 45 ? 'moyen' : 'faible';
    return { score, level, count: comparableCount, rawCount, comparableCount, total: rawCount,
      comparableRatio: round(ratio), dispersion: dispersion == null ? null : round(dispersion),
      outlierRatio: round(outliers), platformRate: platformRate == null ? null : round(platformRate),
      conditionRate: round(conditionRate), ageCoverage: round(ageCoverage),
      medianAgeDays: medianAge == null ? null : round(medianAge), sources, reasons,
      insufficient: comparableCount < 5 || !Number.isFinite(estimate), parts };
  }

  const api = { calculate, rawRows, comparableRows, outlierRatio };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).confidence = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
