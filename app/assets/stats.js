// core/stats — fonctions pures de cote (testées : npm test).
// Mots-clés : normQuery, relevance, stats, cote, verdict.
(function (root) {
  const STOP = new Set(('taille tailles etat neuf neuve nickel tbe be tres bon bonne parfait parfaite excellent excellente comme jamais porte portee ' +
    'utilise envoi rapide soigne authentique original originale superbe magnifique sublime joli jolie beau belle lot urgent baisse prix ' +
    'negociable offre avec sans pour dans sous chez the and de du des la le les un une et ou en sur fr').split(' '));
  const SIZE = /^(xxs|xs|s|m|l|xl|xxl|\d?xl|\d{2}([/-]\d{2})?|t\d{1,2})$/i;
  const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const tokens = (s) => fold(s).replace(/[^a-z0-9+]+/g, ' ').split(' ').filter((w) => w.length > 1 && !STOP.has(w) && !SIZE.test(w));

  // Titre d'annonce → requête de recherche (6 mots utiles au plus).
  function normQuery(title) {
    const seen = new Set();
    return tokens(title).filter((w) => !seen.has(w) && seen.add(w)).slice(0, 6).join(' ');
  }

  // Part des mots de la requête présents dans le titre (0..1).
  // Règles « même modèle » (objets autres que les jeux : enceinte, téléphone, console…) :
  // 1. le numéro de modèle de la recherche doit être dans le titre (« JBL Flip 3 » ≠ « JBL Flip 6 », « Flip3 » accepté) ;
  // 2. une variante absente de la recherche = autre modèle (« iPhone 12 » ≠ « iPhone 12 Pro ») ;
  // 3. un accessoire / une pièce pour l'objet n'est pas l'objet (« Housse pour JBL Flip 3 »).
  const VARIANT = /\b(pro|max|mini|ultra|lite|xl|slim|plus|se|turbo)\b/g;
  const UNIT = /^(go|gb|to|tb|mo|mb|mah|w|cm|mm|m|pouces|ans|mois|h|v|hz|x)$/;
  const split = (s) => fold(s).replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)([a-z])/g, '$1 $2');
  const PART = /\b(housse|coque|etui|pochette|sacoche|cable|chargeur|adaptateur|support|sangle|protection|film|verre trempe|compatible|pour pieces|reparation|hs|ne fonctionne|boite vide|notice seule|piece|pieces|replacement|remplacement|batterie de rechange|telecommande pour)\b/;
  const nums = (s) => split(s).match(/\b\d+\b/g) || [];
  function sameModel(query, title) {
    const qf = fold(query), tf = fold(title);
    const qn = nums(query), tn = new Set(nums(title));
    if (qn.some((n) => !tn.has(n))) return false;
    // Numéro en plus juste après un mot de la recherche = autre génération (« AirPods Pro 2 »), sauf unité (« 64 Go »).
    const qw = new Set(split(query).split(/[^a-z0-9]+/).filter(Boolean));
    const tw = split(title).split(/[^a-z0-9]+/).filter(Boolean);
    for (let i = 1; i < tw.length; i++) if (/^\d+$/.test(tw[i]) && !qn.includes(tw[i]) && qw.has(tw[i - 1]) && !/^\d+$/.test(tw[i - 1]) && !UNIT.test(tw[i + 1] || '')) return false;
    const qv = new Set(qf.match(VARIANT) || []);
    if ((tf.match(VARIANT) || []).some((v) => !qv.has(v))) return false;
    // « JBL Flip 3 avec câble », « + chargeur » : l'objet est vendu avec l'accessoire, pas l'accessoire seul.
    const part = tf.replace(/[^a-z0-9+ ]+/g, ' ').replace(/(avec|\+|et|inclus|fourni)\s+(son |sa |le |la |les |un |une |de )?(cable|chargeur|housse|etui|pochette|sacoche|adaptateur|support|sangle|boite|notice)\w*/g, ' ').match(PART);
    if (part && !qf.includes(part[0])) return false;
    return true;
  }
  function relevance(query, title) {
    const q = tokens(query);
    if (!q.length) return 0;
    if (!sameModel(query, title)) return 0;
    const t = new Set(tokens(split(title)));
    const sc = q.filter((w) => t.has(w)).length / q.length;
    return nums(query).length && sc < 1 ? 0 : sc; // recherche avec numéro de modèle : tous ses mots sont exigés (« JBL Charge 3 » ≠ « Flip 3 »)
  }

  const qt = (a, q) => { const p = (a.length - 1) * q, b = Math.floor(p); return a[b + 1] !== undefined ? a[b] + (p - b) * (a[b + 1] - a[b]) : a[b]; };
  const r2 = (n) => Math.round(n * 100) / 100;

  // Médiane / Q1 / Q3 après retrait des valeurs aberrantes (IQR + 0,3×..3× la médiane).
  function stats(prices) {
    const s = (prices || []).filter((p) => Number.isFinite(p) && p > 0).sort((a, b) => a - b);
    if (s.length < 3) return null;
    const med = qt(s, 0.5), q1 = qt(s, 0.25), q3 = qt(s, 0.75), iqr = q3 - q1;
    const lo = Math.max(q1 - 1.5 * iqr, med * 0.3), hi = Math.min(q3 + 1.5 * iqr, med * 3);
    const f = s.filter((p) => p >= lo && p <= hi);
    if (f.length < 3) return null;
    return { med: r2(qt(f, 0.5)), q1: r2(qt(f, 0.25)), q3: r2(qt(f, 0.75)), n: f.length };
  }

  // Annonces d'une source → stats sur les annonces pertinentes (repli sur toutes si trop peu).
  const MIN_REL = 0.5;
  function sourceStats(query, items) {
    const all = (items || []).filter((i) => Number.isFinite(i.price) && i.price > 0);
    const rel = all.map((i) => ({ ...i, rel: relevance(query, i.title || '') }))
      .sort((a, b) => b.rel - a.rel);
    // Moins de 3 annonces qui correspondent → « trop peu » plutôt qu'une médiane faussée par d'autres articles.
    const used = rel.filter((i) => i.rel >= MIN_REL);
    if (used.length < 3) return null;
    const st = stats(used.map((i) => i.price));
    return st ? { ...st, kept: used.length, total: all.length, filtered: true, items: used.slice(0, 10) } : null;
  }

  // PriceCharting : une fiche (jeu seul / complet / neuf), pas une distribution.
  // Référence = complet en boîte (les jeux se vendent en boîte sur Vinted).
  function pcStats(query, rows) {
    const best = (rows || []).map((r) => ({ ...r, rel: rows.length > 1 ? relevance(query, r.title) : 1 }))
      .sort((a, b) => b.rel - a.rel)[0];
    if (!best || (rows.length > 1 && best.rel < MIN_REL)) return null;
    const v = [best.loose, best.cib, best.neuf].filter((x) => Number.isFinite(x));
    if (!v.length) return null;
    return { med: best.cib ?? best.loose ?? best.neuf, q1: Math.min(...v), q3: Math.max(...v), n: v.length, kept: 1, total: rows.length,
      pc: { loose: best.loose ?? null, cib: best.cib ?? null, neuf: best.neuf ?? null }, items: [best] };
  }

  // Poids : prix vendus / cote établie > prix demandés.
  const WEIGHT = { ebay: 2, pricecharting: 2, rakuten: 1, lbc: 1, vinted: 1 };
  function cote(bySource) {
    let sum = 0, w = 0;
    for (const [id, st] of Object.entries(bySource)) {
      if (!st || !WEIGHT[id]) continue;
      sum += st.med * WEIGHT[id];
      w += WEIGHT[id];
    }
    return w ? Math.round((sum / w) * 100) / 100 : null;
  }

  // Écart du prix demandé à la cote → verdict.
  function verdict(price, c) {
    if (!c || !Number.isFinite(price)) return null;
    const pct = Math.round(((price - c) / c) * 100);
    const v = pct > 20 ? 'cher' : pct < -15 ? 'affaire' : 'ok';
    return { pct, v };
  }

  // Montant texte → nombre ("1 234,56 €", "$33.50", "35,00 EUR").
  function money(raw) {
    const c = String(raw ?? '').replace(/[  \s]/g, '').replace(/[^\d.,]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
    const v = parseFloat(c);
    return Number.isFinite(v) && v > 0 ? v : null;
  }


  // Moteur statistique des annonces déjà jugées comparables par le moteur métier.
  // Les valeurs atypiques sont signalées, jamais supprimées : l'identité et l'état sont contrôlés en amont.
  const mean = (a) => a.reduce((sum, v) => sum + v, 0) / a.length;
  function robustStats(prices) {
    const values = (prices || []).filter((p) => Number.isFinite(p) && p > 0).sort((a, b) => a - b);
    if (values.length < 3) return null;
    const median = qt(values, 0.5), q1 = qt(values, 0.25), q3 = qt(values, 0.75);
    const iqr = q3 - q1, avg = mean(values);
    const scale = Math.max(iqr, median * 0.08, 0.01);
    const weights = values.map((p) => 1 / (1 + Math.pow((p - median) / scale, 2)));
    const weighted = values.reduce((sum, p, i) => sum + p * weights[i], 0) / weights.reduce((sum, w) => sum + w, 0);
    const cv = avg ? Math.sqrt(mean(values.map((p) => Math.pow(p - avg, 2)))) / avg : 0;
    const spread = median ? iqr / median : 0;
    // Moyenne si le marché est homogène ; pondérée si la dispersion reste modérée ; médiane sinon.
    const method = cv <= 0.12 && spread <= 0.2 ? 'mean' : cv <= 0.3 && spread <= 0.55 ? 'weighted' : 'median';
    const fences = { low: q1 - 1.5 * iqr, high: q3 + 1.5 * iqr };
    // Le seul IQR peut manquer un groupe d'extrêmes (qui élargit lui-même les quartiles).
    // Complément MAD : signalement uniquement, sans retirer aucune observation.
    const deviations = values.map((p) => Math.abs(p - median)).sort((a, b) => a - b);
    const mad = qt(deviations, 0.5);
    const madRadius = mad > 0 ? 3 * 1.4826 * mad : Infinity;
    const outlierBounds = { low: Math.max(fences.low, median - madRadius), high: Math.min(fences.high, median + madRadius) };
    const outliers = values.filter((p) => p < outlierBounds.low || p > outlierBounds.high);
    const min = values[0], max = values[values.length - 1];
    const bins = Array.from({ length: 5 }, (_, i) => ({ from: r2(min + (max - min) * i / 5), to: r2(i === 4 ? max : min + (max - min) * (i + 1) / 5), count: 0 }));
    for (const p of values) {
      const index = max === min ? 0 : Math.min(4, Math.floor((p - min) / (max - min) * 5));
      bins[index].count++;
    }
    const selected = method === 'mean' ? avg : method === 'weighted' ? weighted : median;
    return {
      med: r2(selected), q1: r2(q1), q3: r2(q3), n: values.length,
      method, methods: { mean: r2(avg), median: r2(median), weighted: r2(weighted) },
      dispersion: { iqr: r2(iqr), cv: r2(cv), ratio: r2(spread) },
      outliers: { count: outliers.length, values: outliers.map(r2), low: r2(outlierBounds.low), high: r2(outlierBounds.high) },
      distribution: bins
    };
  }

  const api = { fold, tokens, normQuery, relevance, stats, robustStats, sourceStats, pcStats, cote, verdict, money, WEIGHT, MIN_REL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).stats = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
