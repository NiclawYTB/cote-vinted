// core/stock — calculs du stock et des bénéfices (fonctions pures, testables hors appli).
// Article : { id, name, plat, buy, buyAt, where, est, estAt, note, lot: null | { id, name, url }, sold: null | { price, at, where, fees, grp? } }
// Facultatif (v45) : ask = { price, at }, prix affiché en ce moment ; sold.grp = { id, n }, vente groupée (voir vente.js).
// Le lot est recopié sur chaque article : la sauvegarde (liste d'articles) garde donc aussi les lots.
// Mots-clés : profit, summary, byMonth, lots, toCsv, merge.
(function (root) {
  const r2 = (n) => Math.round(n * 100) / 100;
  const DAY = 86400000;
  const profit = (it) => (it.sold ? r2(it.sold.price - (it.buy || 0) - (it.sold.fees || 0)) : null);
  const days = (it) => (it.sold && it.buyAt && it.sold.at ? Math.max(0, Math.round((new Date(it.sold.at) - new Date(it.buyAt)) / DAY)) : null);
  const month = (d) => String(d || '').slice(0, 7); // AAAA-MM

  function summary(items, now) {
    const today = new Date(now || Date.now());
    const cur = today.toISOString().slice(0, 7);
    const stock = items.filter((i) => !i.sold), sold = items.filter((i) => i.sold);
    const sum = (a, f) => r2(a.reduce((s, x) => s + (f(x) || 0), 0));
    const withEst = stock.filter((i) => Number.isFinite(i.est));
    const ds = sold.map(days).filter((d) => d != null);
    const cost = sum(sold, (i) => i.buy);
    const p = sum(sold, profit);
    const old = stock.filter((i) => i.buyAt && (today - new Date(i.buyAt)) / DAY > 60);
    return {
      nStock: stock.length,
      costStock: sum(stock, (i) => i.buy),
      estStock: sum(withEst, (i) => i.est),
      potential: sum(withEst, (i) => i.est - (i.buy || 0)),
      noEst: stock.length - withEst.length,
      nSold: sold.length,
      revenue: sum(sold, (i) => i.sold.price),
      profit: p,
      profitMonth: sum(sold.filter((i) => month(i.sold.at) === cur), profit),
      soldMonth: sold.filter((i) => month(i.sold.at) === cur).length,
      margin: cost > 0 ? Math.round((p / cost) * 100) : null,
      avgDays: ds.length ? Math.round(ds.reduce((a, v) => a + v, 0) / ds.length) : null,
      sleeping: old.length,
    };
  }

  // Bénéfice par mois (12 derniers mois avec ventes).
  function byMonth(items) {
    const m = {};
    for (const i of items) if (i.sold) { const k = month(i.sold.at); m[k] = m[k] || { n: 0, revenue: 0, profit: 0 }; m[k].n++; m[k].revenue = r2(m[k].revenue + i.sold.price); m[k].profit = r2(m[k].profit + profit(i)); }
    return Object.entries(m).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12).map(([k, v]) => ({ month: k, ...v }));
  }

  // Lots achetés : articles regroupés, argent récupéré par rapport au prix payé, potentiel restant.
  function lots(items) {
    const m = new Map();
    for (const i of items) {
      if (!i.lot || !i.lot.id) continue;
      let g = m.get(i.lot.id);
      if (!g) m.set(i.lot.id, (g = { id: i.lot.id, name: i.lot.name || 'Lot', url: i.lot.url || null, at: i.buyAt || '', items: [] }));
      g.items.push(i);
      if (i.buyAt && (!g.at || i.buyAt < g.at)) g.at = i.buyAt;
    }
    return [...m.values()].map((g) => {
      const sold = g.items.filter((i) => i.sold), rest = g.items.filter((i) => !i.sold);
      const sum = (a, f) => r2(a.reduce((t, x) => t + (f(x) || 0), 0));
      const cost = sum(g.items, (i) => i.buy);
      const back = sum(sold, (i) => i.sold.price - (i.sold.fees || 0)); // argent récupéré (ventes − frais)
      const left = sum(rest.filter((i) => Number.isFinite(i.est)), (i) => i.est);
      return { ...g, n: g.items.length, nSold: sold.length, cost, back, profit: r2(back - cost), left, potential: r2(back + left - cost),
        noEst: rest.filter((i) => !Number.isFinite(i.est)).length, pct: cost > 0 ? Math.min(100, Math.round((back / cost) * 100)) : 100 };
    }).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }

  // CSV (séparateur « ; » et virgule décimale : s'ouvre directement dans Excel / Sheets en français).
  function toCsv(items) {
    const n = (v) => (Number.isFinite(v) ? String(v).replace('.', ',') : '');
    const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const head = 'Jeu;Console;Achat;Date achat;Acheté sur;Cote;Vendu;Date vente;Vendu sur;Frais;Bénéfice;Jours;Lot;Prix affiché;Affiché le;Vente groupée';
    return [head, ...items.map((i) => [q(i.name), q(i.plat), n(i.buy), i.buyAt || '', q(i.where), n(i.est),
      i.sold ? n(i.sold.price) : '', i.sold ? i.sold.at : '', i.sold ? q(i.sold.where) : '', i.sold ? n(i.sold.fees || 0) : '', n(profit(i)), days(i) ?? '', q(i.lot ? i.lot.name : ''),
      i.ask ? n(i.ask.price) : '', i.ask ? i.ask.at || '' : '', i.sold && i.sold.grp ? `${i.sold.grp.n} articles` : ''].join(';'))].join('\n');
  }

  // Une sauvegarde d'avant la v45 ne connaît pas le prix affiché : celui du téléphone reste.
  const garde = (cur, i) => (cur && cur.ask && !('ask' in i) ? { ...i, ask: cur.ask } : i);
  // Restauration : fusion par id (la sauvegarde importée gagne).
  function merge(cur, incoming) {
    const map = new Map(cur.map((i) => [i.id, i]));
    let added = 0;
    for (const i of incoming || []) { if (!i || !i.id || !i.name) continue; const c = map.get(i.id); if (!c) added++; map.set(i.id, garde(c, i)); }
    return { items: [...map.values()], added };
  }

  const api = { profit, days, summary, byMonth, lots, toCsv, merge };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).stockCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
