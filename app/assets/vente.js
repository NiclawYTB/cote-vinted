// core/vente — aide à vendre le stock (fonctions pures, v45) : prix affiché, articles qui dorment, vente groupée, bilan.
// Prix affiché : champ facultatif de l'article, ask = { price, at } (les anciens articles n'en ont pas).
// Vente groupée : sold.grp = { id, n } sur chaque article ; sold.price = sa part du prix total (gamecalib.js et calib.js lisent grp).
// Mots-clés : setAsk, enVente, aFaire, baisse, apercu, partage, bilan.
(function (root) {
  const DAY = 86400000, TRANCHE = 30, TRANCHES = 3, OUBLI = 120;
  const r2 = (n) => Math.round(n * 100) / 100;
  const K = () => (root.VH && root.VH.stockCore) || require('./stock.js');
  const A = () => (root.VH && root.VH.annonce) || require('./annonce.js');
  // Jours entiers depuis une date AAAA-MM-JJ ; null si absente, illisible ou dans le futur.
  const depuis = (d, now) => { const t = d ? Date.parse(d) : NaN; if (!Number.isFinite(t)) return null; const n = Math.floor(((now || Date.now()) - t) / DAY); return n >= 0 ? n : null; };

  // Note le prix affiché. Même prix : la date de mise en vente ne bouge pas. Prix vide : champ effacé.
  function setAsk(it, price, at) {
    const old = it.ask && it.ask.price > 0 ? it.ask : null;
    if (!(price > 0)) { if ('ask' in it) it.ask = null; return it; }
    it.ask = { price: r2(price), at: at || (old && old.price === r2(price) ? old.at : new Date().toISOString().slice(0, 10)) };
    return it;
  }
  const enVente = (it, now) => (!it.sold && it.ask && it.ask.price > 0 ? { price: it.ask.price, days: depuis(it.ask.at, now) } : null);

  // Baisse proposée : pct % par tranche de 30 jours, 3 tranches au plus. null sous 30 jours ou à 1 € et moins.
  function baisse(prix, jours, pct) {
    const n = Math.min(TRANCHES, Math.floor((jours || 0) / TRANCHE));
    if (!(prix > 1) || n < 1 || !(pct > 0)) return null;
    let v = A().rond(prix * (1 - (n * pct) / 100));
    if (v >= prix) v = Math.ceil(prix / A().pas(prix)) * A().pas(prix) - A().pas(prix);
    return { price: Math.max(1, r2(v)), pct: n * pct };
  }

  // Liste « À faire » : une ligne et UNE action par article en stock.
  // type : 'dort' (30 jours et plus sans changement), 'cote' (jamais coté), 'vieux' (cote de plus de 30 jours).
  function aFaire(items, reg, now) {
    const out = [];
    for (const it of items) {
      if (it.sold) continue;
      const v = enVente(it, now), age = depuis(it.buyAt, now), buy = it.buy || 0;
      const jours = v ? v.days : age, dort = jours != null && jours >= TRANCHE;
      const cote = it.est > 0 ? it.est : null, ageCote = cote ? depuis(it.estAt || it.buyAt, now) : null;
      const vieille = ageCote != null && ageCote > TRANCHE;
      const row = { it, buy, jours, ask: v ? v.price : null, cote, ageCote };
      if (dort && v) {
        const b = baisse(v.price, jours, reg.baisse);
        out.push({ ...row, type: 'dort', act: jours >= OUBLI ? 'sell' : 'annonce', to: b && b.price, pct: b && b.pct, perte: b && buy > b.price ? r2(buy - b.price) : 0 });
      } else if (!cote) out.push({ ...row, type: dort ? 'dort' : 'cote', act: 'recote1' });
      else if (vieille) out.push({ ...row, type: dort ? 'dort' : 'vieux', act: 'recote1' }); // une vieille cote ne sert pas à baisser
      else if (dort) {
        const b = baisse(cote, jours, reg.baisse);
        out.push({ ...row, type: 'dort', act: 'annonce', to: b && b.price, pct: b && b.pct, perte: b && buy > b.price ? r2(buy - b.price) : 0 });
      }
    }
    const rang = { dort: 0, cote: 1, vieux: 2 };
    return out.sort((a, b) => rang[a.type] - rang[b.type] || b.buy - a.buy || (b.jours || 0) - (a.jours || 0));
  }

  // Pendant la frappe du prix : bénéfice et écart avec la cote. Un ou plusieurs articles.
  function apercu(items, price, fees) {
    if (!(price > 0)) return null;
    const buy = r2(items.reduce((s, i) => s + (i.buy || 0), 0)), ok = items.length && items.every((i) => i.est > 0);
    const cote = ok ? r2(items.reduce((s, i) => s + i.est, 0)) : null;
    return { profit: r2(price - buy - (fees || 0)), cote, ecart: cote ? Math.round((price / cote - 1) * 100) : null };
  }

  // Répartit un montant selon les cotes, au centime près (la somme des parts = le montant).
  // Sans cote : l'article compte pour son prix d'achat, sinon 1 €.
  function partage(items, total) {
    const w = items.map((i) => (i.est > 0 ? i.est : i.buy > 0 ? i.buy : 1)), W = w.reduce((a, b) => a + b, 0);
    const c = Math.round((total || 0) * 100), ex = w.map((x) => (c * x) / W), out = ex.map(Math.floor);
    let reste = c - out.reduce((a, b) => a + b, 0);
    for (const i of ex.map((x, k) => [x - out[k], k]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((x) => x[1])) { if (reste-- <= 0) break; out[i]++; }
    return out.map((x) => x / 100);
  }
  // Enregistre une vente groupée sur les articles : { price, at, where, fees } → sold avec sa part, marqué grp.
  function vendreEnsemble(items, v, id) {
    const p = partage(items, v.price), f = partage(items, v.fees || 0);
    items.forEach((it, k) => { it.sold = { price: p[k], at: v.at, where: v.where, fees: f[k], grp: { id, n: items.length } }; });
    return items;
  }

  // Bilan par groupe (console, lieu d'achat). Une vente groupée = une vente, quel que soit le nombre d'articles.
  const MIN = 3;
  function bilan(items, cle) {
    const m = new Map();
    for (const it of items) {
      if (!it.sold) continue;
      const k = cle(it) || 'Non précisé';
      if (!m.has(k)) m.set(k, { nom: k, n: 0, ids: new Set(), profit: 0, jours: [] });
      const g = m.get(k), d = K().days(it);
      g.n++; g.ids.add(it.sold.grp ? it.sold.grp.id : it.id); g.profit = r2(g.profit + K().profit(it));
      if (d != null) g.jours.push(d);
    }
    const med = (a) => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length ? Math.round(s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2) : null; };
    const all = [...m.values()].map((g) => ({ nom: g.nom, n: g.n, ventes: g.ids.size, profit: g.profit, jours: med(g.jours) })).sort((a, b) => b.profit - a.profit);
    return { ok: all.filter((g) => g.ventes >= MIN), peu: all.filter((g) => g.ventes < MIN) };
  }
  const parConsole = (it) => it.plat || (['jeu', 'acc'].includes(A().genre(it)) ? 'Console non notée' : 'Hors jeux vidéo');

  const api = { TRANCHE, MIN, depuis, setAsk, enVente, baisse, aFaire, apercu, partage, vendreEnsemble, bilan, parConsole };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).vente = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
