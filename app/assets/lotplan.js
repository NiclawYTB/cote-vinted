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

  // Titre d'annonce : « Nom – Console – Complet ».
  const COND = { cib: 'Complet', loose: 'Jeu seul', neuf: 'Neuf sous blister' };
  function listingTitle(name, plat, want) {
    const n = String(name).replace(new RegExp('\\s+' + String(plat || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'), '').trim();
    return [n, plat && plat !== '?' ? plat : '', COND[want] || ''].filter(Boolean).join(' – ');
  }

  // rows : [{ query, plat, est }] ; cost : prix payé pour le lot ; want : état choisi.
  function plan(rows, cost, want) {
    const solo = [], small = [];
    for (const r of rows) {
      if (r.est != null && r.est >= SOLO_MIN) solo.push({ name: r.query, plat: r.plat, price: r.est, title: listingTitle(r.query, r.plat, want) });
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
      const names = part.map((r) => listingTitle(r.query, r.plat, '').replace(' – ', ' '));
      lots.push({ plat: 'divers', games: names, price: Math.max(5, Math.floor(sum * LOT_RATE)), title: `Lot de ${part.length} jeux : ${names.join(', ')}` });
    }
    for (const [plat, list] of Object.entries(byPlat)) {
      list.sort((a, b) => (b.est || 0) - (a.est || 0));
      for (let i = 0; i < list.length; i += LOT_MAX) {
        const part = list.slice(i, i + LOT_MAX);
        const sum = part.reduce((s, r) => s + (r.est != null ? r.est : 1), 0);
        const names = part.map((r) => listingTitle(r.query, r.plat, '').split(' – ')[0]);
        const price = part.length === 1 ? Math.max(1, Math.floor(sum)) : Math.max(5, Math.floor(sum * LOT_RATE));
        lots.push({ plat, games: names, price, title: part.length === 1 ? listingTitle(part[0].query, plat, want) : `Lot de ${part.length} jeux ${plat === '?' ? '' : plat} : ${names.join(', ')}`.replace(/\s+/g, ' ') });
      }
    }
    const revenue = solo.reduce((s, x) => s + x.price, 0) + lots.reduce((s, x) => s + x.price, 0);
    const c = Number.isFinite(cost) ? cost : null;
    return { solo, lots, revenue, cost: c, profit: c != null ? Math.round((revenue - c) * 100) / 100 : null, count: solo.length + lots.length };
  }

  // Plan en texte (à copier dans une note).
  function planText(p) {
    const L = [];
    if (p.solo.length) { L.push('À VENDRE SEULS'); for (const x of p.solo) L.push(`- ${x.title} : ${eur(x.price)}`); L.push(''); }
    if (p.lots.length) { L.push('EN MINI-LOTS'); for (const x of p.lots) L.push(`- ${x.title} : ${eur(x.price)}`); L.push(''); }
    L.push(`Revente prévue : ${eur(p.revenue)}${p.cost != null ? `, coût ${eur(p.cost)}, bénéfice ${p.profit >= 0 ? '+' : ''}${eur(p.profit)}` : ''}`);
    return L.join('\n');
  }

  const api = { SOLO_MIN, messages, listingTitle, plan, planText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).lotplan = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
