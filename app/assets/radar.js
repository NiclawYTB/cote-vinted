// radar — logique du radar à bonnes affaires (sans affichage, testable à part).
// Une « veille » = une recherche Vinted relancée régulièrement. Chaque nouvelle annonce est cotée
// (jeu seul : la cote du jeu ; lot : l'IA lit les photos puis chaque jeu est coté) et comparée à son coût réel.
// Mots-clés : PORT, MIN_PROFIT, kindOf, wantOf, cost, judge, remember, addHit, makeWatch.
(function (root) {
  const L = () => root.VH.lot;
  const MIN_PROFIT = 5;   // en dessous, l'affaire ne vaut pas le déplacement
  const SEEN_MAX = 600;   // annonces déjà vues gardées par veille
  const HITS_MAX = 80;    // affaires gardées
  // Port payé par l'acheteur, quand l'annonce ne le donne pas (Mondial Relay / Relais Colis, petit colis).
  const PORT = (nGames) => (nGames > 2 ? 6 : 4);
  const r2 = (n) => Math.round(n * 100) / 100;

  // « Zelda Breath of the Wild Switch » → 'jeu' (un jeu précis) ; « lot jeux wii » → 'large' (chaque annonce est lue).
  function kindOf(q) {
    const l = L();
    const name = l.nameToks(q).filter((w) => !/^(lot|lots|jeu|jeux|retro|rétro|console|consoles)$/.test(w));
    return name.length >= 1 && l.platformOf(q).length && !/\b(lot|lots|jeux)\b/i.test(q) ? 'jeu' : 'large';
  }
  // État annoncé → état à coter (jeu seul vaut moins, neuf scellé plus). q = jeu coté : sur une console à boîte en
  // carton, une annonce sans précision est cotée « sans boîte » (sinon une cartouche à 90 € passerait pour une affaire).
  function wantOf(item, q) {
    const c = L().stateOf(q || item.title, item.title, item.cond);
    return c === 'loose' ? 'loose' : c === 'neuf' ? 'neuf' : 'cib';
  }
  // Coût réel : article + protection acheteurs + port (réel si connu, sinon estimé).
  function cost(item, ship, nGames) {
    const V = root.VH.vparse;
    const withFee = item.withFee != null ? item.withFee : V.total(item.price, item.fee, null).total;
    const known = Number.isFinite(ship) && ship >= 0;
    const port = known ? ship : PORT(nGames || 1);
    return { total: r2(withFee + port), withFee: r2(withFee), port: r2(port), portEstimated: !known };
  }
  // values : valeur de revente de chaque jeu (null = pas coté). Mêmes seuils que l'onglet Lot.
  function judge(values, total) {
    const t = L().totals(values, total);
    const profit = r2(t.sum - total);
    let verdict = t.verdict;
    if (profit < MIN_PROFIT) verdict = 'cher';
    return { sum: t.sum, maxBuy: t.maxBuy, quick: t.quick, missing: t.missing, priced: t.priced, profit, verdict };
  }
  // Ids déjà vus (les plus récents en tête).
  function remember(seen, ids) {
    const s = [...ids.map(String), ...seen.filter((x) => !ids.map(String).includes(x))];
    return s.slice(0, SEEN_MAX);
  }
  function addHit(hits, hit) {
    const out = [hit, ...hits.filter((h) => String(h.id) !== String(hit.id))];
    return out.sort((a, b) => b.at - a.at).slice(0, HITS_MAX);
  }
  function makeWatch(q, max) {
    const m = root.VH.stats.money(max);
    const qq = String(q || '').replace(/\s+/g, ' ').trim();
    if (qq.length < 3) return null;
    return { id: 'w' + Date.now().toString(36), q: qq, max: m || null, kind: kindOf(qq), on: true, at: Date.now(), n: 0 };
  }

  const api = { MIN_PROFIT, PORT, kindOf, wantOf, cost, judge, remember, addHit, makeWatch };
  (root.VH = root.VH || {}).radar = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
