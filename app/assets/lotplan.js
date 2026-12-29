// core/lotplan — après l'estimation d'un lot : messages de négociation et plan de revente (fonctions pures).
// Mots-clés : offers, messages, plan, planText, listingTitle.
(function (root) {
  const eur = (n) => (Number.isInteger(n) ? n : n.toFixed(2).replace('.', ',')) + ' €';
  const SOLO_MIN = 8;   // un jeu qui vaut au moins ça se vend seul ; en dessous, il part en mini-lot
  const LOT_MAX = 5;    // jeux par mini-lot au plus
  const LOT_RATE = 0.85; // un mini-lot se vend ~15 % sous la somme de ses jeux

  // Messages au vendeur. tot = totaux du lot (lot.js), ask = prix demandé (ou null).
  function messages(tot, ask) {
    if (!tot || !tot.priced) return [];
    const out = [];
    const open = tot.nego, max = tot.maxBuy;
    if (ask != null && ask <= max) {
      out.push({ label: 'Acheter au prix', text: `Bonjour ! Le lot m'intéresse, je le prends au prix indiqué. Je peux payer tout de suite si c'est toujours disponible. Merci !` });
      return out;
    }
    if (open > 0) out.push({ label: `Première offre (${eur(open)})`, text: `Bonjour ! Votre lot m'intéresse. Je vous propose ${eur(open)} pour l'ensemble, et je peux payer tout de suite. Bonne journée !` });
    if (max > open) out.push({ label: `Dernière offre (${eur(max)})`, text: `Bonjour, je peux monter à ${eur(max)} pour le lot complet, c'est mon maximum. Si ça vous convient, je paie dans la foulée. Merci !` });
    return out;
  }

  // Titre d'annonce (annonce.js) : « Nintendo Switch : Mario Kart 8 Deluxe ». L'état choisi pour tout le lot n'est pas écrit
  // (« Complet » serait une promesse), sauf « sans boîte » : le prix du plan est celui d'un jeu sans boîte.
  const A = () => (root.VH && root.VH.annonce) || require('./annonce.js');
  function listingTitle(name, plat, want, foreign) {
    const it = { name: String(name), plat: plat === '?' ? '' : plat };
    return A().titre(it) + (want === 'loose' && A().genre(it) === 'jeu' ? ' (sans boîte)' : '') + (foreign ? ' (boîte étrangère)' : '');
  }

  // rows : [{ query, plat, est, want, foreign }] ; cost : prix payé pour le lot ; want : état choisi (celui de la ligne d'abord).
  // Boîtes étrangères : dites dans le titre, sinon l'acheteur réclame.
  const etr = (part) => { const n = part.filter((r) => r.foreign).length; return !n ? '' : n === part.length ? ' (boîtes étrangères)' : ` (dont ${n} en boîte étrangère)`; };
  function plan(rows, cost, want) {
    const solo = [], small = [];
    for (const r of rows) {
      if (r.est != null && r.est >= SOLO_MIN) solo.push({ name: r.query, plat: r.plat, price: r.est, title: listingTitle(r.query, r.plat, r.want || want, r.foreign) });
      else small.push(r);
    }
    solo.sort((a, b) => b.price - a.price);
    // Mini-lots : par console, LOT_MAX jeux au plus, les plus chers d'abord.
    const byPlat = {};
    for (const r of small) (byPlat[r.plat || '?'] = byPlat[r.plat || '?'] || []).push(r);
    const lots = [];
    // Un jeu bon marché seul sur sa console ne vaut pas une annonce : ces jeux isolés font un lot « divers ».
    const lone = Object.entries(byPlat).filter(([, l]) => l.length === 1);
    if (lone.length >= 2) {
      const part = lone.map(([, l]) => l[0]).slice(0, LOT_MAX * 2);
      lone.forEach(([p]) => delete byPlat[p]);
      const sum = part.reduce((s, r) => s + (r.est != null ? r.est : 1), 0);
      const its = part.map((r) => ({ name: r.query, plat: r.plat }));
      lots.push({ plat: 'divers', games: its.map(A().titre), price: Math.max(5, Math.floor(sum * LOT_RATE)), title: A().titreLot(its) + etr(part) });
    }
    for (const [plat, list] of Object.entries(byPlat)) {
      list.sort((a, b) => (b.est || 0) - (a.est || 0));
      for (let i = 0; i < list.length; i += LOT_MAX) {
        const part = list.slice(i, i + LOT_MAX);
        const sum = part.reduce((s, r) => s + (r.est != null ? r.est : 1), 0);
        const its = part.map((r) => ({ name: r.query, plat: plat === '?' ? '' : plat }));
        const price = part.length === 1 ? Math.max(1, Math.floor(sum)) : Math.max(5, Math.floor(sum * LOT_RATE));
        lots.push({ plat, games: its.map(A().nomJeu), price, title: part.length === 1 ? listingTitle(part[0].query, plat, part[0].want || want, part[0].foreign) : A().titreLot(its) + etr(part) });
      }
    }
    const revenue = solo.reduce((s, x) => s + x.price, 0) + lots.reduce((s, x) => s + x.price, 0);
    const c = Number.isFinite(cost) ? cost : null;
    return { solo, lots, revenue, cost: c, profit: c != null ? Math.round((revenue - c) * 100) / 100 : null, count: solo.length + lots.length };
  }

  // Vendre à l'unité ou en lot (v41) : trois façons de revendre comparées.
  // - tout à l'unité : chaque jeu à sa cote, une annonce par jeu (les petits jeux partent lentement : l'acheteur paie
  //   le port, environ 3 à 4 €, pour un jeu à 3 €) ;
  // - plan conseillé : plan() ci-dessus (seuls à partir de SOLO_MIN, mini-lots par console à LOT_RATE) ;
  // - tout en un lot : une seule annonce, vendue environ WHOLE_RATE de la somme des cotes.
  // Les taux sont des estimations : à recaler sur les ventes réelles (onglet Stock).
  const WHOLE_RATE = 0.7;
  function compare(rows, cost, want) {
    const priced = rows.filter((r) => r.est != null);
    const sum = priced.reduce((s, r) => s + r.est, 0);
    const c = Number.isFinite(cost) ? cost : null;
    const prof = (rev) => (c != null ? Math.round((rev - c) * 100) / 100 : null);
    const p = plan(rows, cost, want);
    const cheap = priced.filter((r) => r.est < SOLO_MIN).length;
    const opts = [
      { id: 'unit', label: 'Tout à l\'unité', count: rows.length, revenue: Math.round(sum * 100) / 100 },
      { id: 'plan', label: 'Plan conseillé', count: p.count, revenue: Math.round(p.revenue * 100) / 100 },
      { id: 'whole', label: 'Tout en un lot', count: 1, revenue: Math.floor(sum * WHOLE_RATE) },
    ].map((o) => ({ ...o, profit: prof(o.revenue), perListing: o.count ? Math.round((o.revenue / o.count) * 100) / 100 : 0 }));
    // Conseil : le plan par défaut ; tout à l'unité s'il n'y a (presque) pas de petits jeux ; un seul lot si tout est petit.
    let best = 'plan', why = '';
    if (!priced.length) { best = null; why = 'Pas encore de cote : estime le lot d\'abord.'; }
    else if (cheap === 0 || opts[0].count - opts[1].count <= 1) { best = 'unit'; why = 'Tous les jeux (ou presque) valent assez pour partir seuls.'; }
    else if (cheap === priced.length || sum < 20) { best = 'whole'; why = `Que des petits jeux (moins de ${SOLO_MIN} € chacun) : une seule annonce te fait gagner du temps.`; }
    else {
      const lost = Math.round((opts[0].revenue - opts[1].revenue) * 100) / 100;
      why = `${cheap} jeu${cheap > 1 ? 'x' : ''} à moins de ${SOLO_MIN} € regroupé${cheap > 1 ? 's' : ''} : ${opts[0].count - opts[1].count} annonce${opts[0].count - opts[1].count > 1 ? 's' : ''} de moins pour ${eur(lost)} de moins qu'à l'unité, et ces petits jeux partent plus vite en lot.`;
    }
    return { options: opts, best, why, cheap, sum: Math.round(sum * 100) / 100 };
  }

  // Plan en texte (à copier dans une note).
  function planText(p) {
    const L = [];
    if (p.solo.length) { L.push('À VENDRE SEULS'); for (const x of p.solo) L.push(`- ${x.title} : ${eur(x.price)}`); L.push(''); }
    if (p.lots.length) { L.push('EN MINI-LOTS'); for (const x of p.lots) L.push(`- ${x.title} : ${eur(x.price)}`, ...(x.games.length > 1 ? x.games.map((g) => `   ${g}`) : [])); L.push(''); }
    L.push(`Revente prévue : ${eur(p.revenue)}${p.cost != null ? `, coût ${eur(p.cost)}, bénéfice ${p.profit >= 0 ? '+' : ''}${eur(p.profit)}` : ''}`);
    return L.join('\n');
  }

  const api = { SOLO_MIN, LOT_RATE, WHOLE_RATE, messages, listingTitle, plan, planText, compare };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).lotplan = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
