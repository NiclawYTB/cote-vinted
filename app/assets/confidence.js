// Score de fiabilité de la cote jeux — calcul local, sans requête réseau ni stockage.
(function (root) {
  const L = typeof module !== 'undefined' && module.exports ? require('./lot.js') : root.VH.lot;
  const S = typeof module !== 'undefined' && module.exports ? require('./stats.js') : root.VH.stats;
  const MARKET = ['vinted', 'lbc', 'ebay'];
  const round = (n) => Math.round(n * 10) / 10;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  function comparableRows(query, raw, want) {
    const rows = [];
    let total = 0;
    for (const source of MARKET) {
      const list = Array.isArray(raw && raw[source]) ? raw[source] : [];
      total += list.length;
      for (const item of list) {
        if (!item || !Number.isFinite(item.price) || item.price <= 0 || !item.title) continue;
        const match = L.matchWhy(query, item.title, item);
        if (!match || match.why || match.score <= 0) continue;
        const condition = L.condOf(item.title, item.cond);
        if (!L.condOk(want, condition)) continue;
        rows.push({ ...item, source, condition, match: match.score });
      }
    }
    return { rows, total };
  }

  function outlierRatio(prices) {
    const values = prices.filter((p) => Number.isFinite(p) && p > 0).sort((a, b) => a - b);
    if (values.length < 4) return 0;
    const q = (p) => {
      const at = (values.length - 1) * p, lo = Math.floor(at);
      return values[lo + 1] === undefined ? values[lo] : values[lo] + (at - lo) * (values[lo + 1] - values[lo]);
    };
    const med = q(0.5), q1 = q(0.25), q3 = q(0.75), iqr = q3 - q1;
    const low = Math.max(q1 - 1.5 * iqr, med * 0.3);
    const high = Math.min(q3 + 1.5 * iqr, med * 3);
    return values.filter((p) => p < low || p > high).length / values.length;
  }

  function calculate(query, raw, statsBySource, want, estimate, now = Date.now()) {
    const found = comparableRows(query, raw || {}, want || 'cib');
    const rows = found.rows;
    const matchedCount = rows.length;
    const count = MARKET.reduce((sum, id) => {
      const sourceRows = rows.filter((x) => x.source === id);
      const sourceStats = statsBySource && statsBySource[id];
      return sum + (sourceStats && Number.isFinite(sourceStats.n) ? sourceStats.n : sourceRows.length);
    }, 0);
    const ratio = found.total ? count / found.total : 0;
    const sources = [...new Set(rows.map((x) => x.source))];
    const prices = rows.map((x) => x.price);
    const dispersion = prices.length >= 3 ? (() => {
      const st = S.stats(prices);
      return st && st.med > 0 ? (st.q3 - st.q1) / st.med : null;
    })() : null;
    const outliers = outlierRatio(prices);

    const platformRows = MARKET.flatMap((id) => Array.isArray(raw && raw[id]) ? raw[id] : []).filter((item) => item && item.title);
    const platforms = platformRows.map((item) => L.platformOf(item.title)).filter((p) => p.length);
    const expected = L.platformOf(query);
    const platformRate = platforms.length
      ? platforms.filter((p) => p.some((x) => expected.includes(x))).length / platforms.length
      : null;
    const knownConditions = rows.filter((x) => x.condition != null).length;
    const conditionRate = matchedCount ? knownConditions / matchedCount : 0;

    const dated = rows.map((x) => {
      let at = x.at ?? x.created_at_ts ?? x.created_at ?? null;
      if (typeof at === 'string' && !/^\d+(?:\.\d+)?$/.test(at.trim())) at = Date.parse(at);
      else at = Number(at);
      if (!Number.isFinite(at) || at <= 0) return null;
      if (at < 1e12) at *= 1000;
      if (at < 946684800000 || at > now + 5 * 60000) return null;
      return Math.max(0, (now - at) / 86400000);
    }).filter((x) => x != null);
    const ageCoverage = matchedCount ? dated.length / matchedCount : 0;
    const medianAge = dated.length ? [...dated].sort((a, b) => a - b)[Math.floor(dated.length / 2)] : null;

    const marketStats = MARKET.map((id) => statsBySource && statsBySource[id])
      .filter((s) => s && Number.isFinite(s.med) && s.med > 0);
    const pc = statsBySource && statsBySource.pricecharting;
    const crossMedians = marketStats.map((s) => s.med);
    if (pc && Number.isFinite(pc.med) && pc.med > 0) crossMedians.push(pc.med);
    const crossRatio = crossMedians.length >= 2
      ? Math.max(...crossMedians) / Math.min(...crossMedians)
      : null;

    const parts = {
      volume: count >= 20 ? 25 : count >= 10 ? 20 : count >= 5 ? 14 : count >= 3 ? 8 : count ? 2 : 0,
      dispersion: dispersion == null ? 7 : dispersion <= 0.3 ? 15 : dispersion <= 0.5 ? 12 : dispersion <= 0.8 ? 8 : dispersion <= 1.2 ? 4 : 0,
      outliers: outliers <= 0.02 ? 15 : outliers <= 0.08 ? 12 : outliers <= 0.15 ? 8 : outliers <= 0.3 ? 4 : 0,
      platform: platformRate == null ? 5 : platformRate >= 0.95 ? 10 : platformRate >= 0.8 ? 8 : platformRate >= 0.65 ? 5 : 2,
      condition: count ? (conditionRate >= 0.95 ? 10 : conditionRate >= 0.75 ? 8 : conditionRate >= 0.5 ? 5 : 2) : 0,
      age: !dated.length ? 3 : ageCoverage >= 0.8 && medianAge <= 45 ? 10 : ageCoverage >= 0.6 && medianAge <= 90 ? 8 : ageCoverage >= 0.4 && medianAge <= 180 ? 5 : 2,
      comparable: ratio >= 0.85 ? 10 : ratio >= 0.65 ? 8 : ratio >= 0.45 ? 5 : 2,
      agreement: crossRatio == null ? 2 : crossRatio <= 1.25 ? 5 : crossRatio <= 1.6 ? 4 : crossRatio <= 2 ? 2 : 0,
    };
    let score = Object.values(parts).reduce((a, b) => a + b, 0);
    // Un faible échantillon ne peut pas obtenir artificiellement une confiance élevée.
    if (count < 3) score = Math.min(score, 24);
    else if (count < 5) score = Math.min(score, 44);
    else if (count < 8) score = Math.min(score, 59);
    else if (count < 12) score = Math.min(score, 69);
    score = clamp(Math.round(score), 0, 100);

    const reasons = [];
    if (count < 8) reasons.push(count < 3 ? 'moins de 3 annonces comparables' : 'échantillon réduit');
    if (dispersion != null && dispersion > 0.5) reasons.push('prix dispersés');
    if (outliers > 0.08) reasons.push('valeurs aberrantes détectées');
    if (platformRate != null && platformRate < 0.8) reasons.push('plateformes peu cohérentes');
    if (conditionRate < 0.75) reasons.push('état souvent non précisé');
    if (!dated.length) reasons.push('âge des annonces indisponible');
    else if (ageCoverage < 0.6 || medianAge > 90) reasons.push('annonces anciennes ou dates incomplètes');
    if (ratio < 0.65) reasons.push('peu d’annonces réellement comparables');
    if (crossRatio != null && crossRatio > 1.6) reasons.push('sources en désaccord');
    if (sources.length < 2) reasons.push('une seule plateforme exploitable');
    if (!count || !Number.isFinite(estimate)) reasons.push('données insuffisantes pour confirmer la cote');

    const level = score >= 70 ? 'élevé' : score >= 45 ? 'moyen' : 'faible';
    return {
      score, level, count, total: found.total, comparableRatio: round(ratio),
      dispersion: dispersion == null ? null : round(dispersion),
      outlierRatio: round(outliers), platformRate: platformRate == null ? null : round(platformRate),
      conditionRate: round(conditionRate), ageCoverage: round(ageCoverage),
      medianAgeDays: medianAge == null ? null : round(medianAge),
      sources, reasons, insufficient: count < 3 || !Number.isFinite(estimate), parts,
    };
  }

  const api = { calculate, comparableRows, outlierRatio };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).confidence = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
