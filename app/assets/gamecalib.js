// core/gamecalib — précision de la cote jeux mesurée sur les ventes réelles de l'utilisateur, et correction (v41).
// Lit le stock (clé « stock », LECTURE SEULE) : jeux et accessoires vendus qui avaient une cote (est) et un prix de vente.
// Ventes groupées : plusieurs articles vendus au même prix, le même jour, au même endroit et issus du même lot
// (ex. 3 Wiimotes + Nunchuk + Just Dance à 6,29 € chacun) = une seule vente, comparée à la somme de leurs cotes.
// Vente groupée enregistrée comme telle (v45, sold.grp) : une seule vente aussi, quel que soit le partage du prix. Ignorée s'il
// manque un article, une cote, ou si un article n'est pas un jeu : le total ne se compare plus à la somme des cotes.
// Facteur = ratio médian vente / cote, tiré vers 1 quand il y a peu de ventes (n / (n + 5)), borné 0,8–1,2,
// appliqué seulement à partir de MIN_N ventes. Une cote déjà corrigée est ramenée à sa valeur brute (historique des
// facteurs dans la clé « gc:hist ») : pas d'emballement.
// Mots-clés : observations, measure, factorAt, get, apply.
(function (root) {
  const KEY_H = 'gc:hist';
  const MIN_N = 5, LO = 0.8, HI = 1.2, SHRINK = 5, DAY = 86400000;
  const r2 = (n) => Math.round(n * 100) / 100;
  const med = (a) => { const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const LT = () => (root.VH && root.VH.lot) || (typeof require !== 'undefined' ? (() => { try { return require('./lot.js'); } catch (_) { return null; } })() : null);
  const dayOf = (d) => { const t = Date.parse(d); return Number.isFinite(t) ? t : null; };

  const CAT = () => (root.VH && root.VH.catalog) || (typeof require !== 'undefined' ? (() => { try { return require('./catalog.js'); } catch (_) { return null; } })() : null);
  const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const toks = (s) => new Set(fold(s).split(/[^a-z0-9]+/).filter(Boolean));
  let CAT_NAMES = null;
  function catalogNames() {
    if (CAT_NAMES) return CAT_NAMES;
    const c = CAT();
    CAT_NAMES = c ? c.consoles.flatMap((x) => x.games.map((g) => [...toks(g.name)])).filter((t) => t.length >= 2) : [];
    return CAT_NAMES;
  }
  // Article du stock = jeu vidéo ou accessoire de console ? (partagé avec calib.js, pour les deux calibrations)
  // Console indiquée ou dans le nom, accessoire, article venu d'un lot (l'onglet Lot ne traite que des jeux),
  // mot « cartouche », ou tous les mots d'un nom du catalogue (« Mario kart deluxe 8 » = Mario Kart 8 Deluxe).
  function isGameItem(it) {
    if (!it) return false;
    if (it.plat) return true;
    if (it.lot && it.lot.id) return true;
    const name = it.name || '';
    if (/\bcartouches?\b/.test(fold(name))) return true;
    const L = LT();
    if (L && (L.platformOf(name).length > 0 || L.isAcc(name))) return true;
    const t = toks(name);
    return catalogNames().some((words) => words.every((w) => t.has(w)));
  }
  // Facteur en vigueur à une date (historique trié par date) : 1 avant toute correction.
  function factorAt(hist, at) {
    let f = 1;
    for (const h of hist || []) { if (h.at <= at) f = h.f; else break; }
    return f;
  }
  // Ventes de jeux → observations { name, est (cote brute), sold, days }.
  function observations(stock, hist) {
    const rows = (Array.isArray(stock) ? stock : []).filter((it) => it && it.sold && it.sold.price > 0 && it.est > 0 && !it.mine && isGameItem(it)); // mine : prix de « Mes prix », pas une cote calculée
    const groups = new Map();
    for (const it of rows) {
      const k = it.sold.grp ? 'grp|' + it.sold.grp.id : [it.sold.at, it.sold.where, it.sold.price, it.lot && it.lot.id ? it.lot.id : it.id].join('|');
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(it);
    }
    const out = [];
    for (const list of groups.values()) {
      const g = list[0].sold.grp;
      if (g && list.length !== g.n) continue;
      const grouped = list.length >= 2;
      const raw = (it) => { const at = dayOf(it.estAt) || dayOf(it.buyAt) || 0; return it.est / (factorAt(hist, at) || 1); };
      const est = list.reduce((s, it) => s + raw(it), 0);
      const sold = list.reduce((s, it) => s + it.sold.price, 0);
      const d0 = dayOf(list[0].buyAt), d1 = dayOf(list[0].sold.at);
      out.push({ name: grouped ? `${list.length} articles vendus ensemble` : list[0].name, est: r2(est), sold: r2(sold), ratio: sold / est, grouped, days: d0 != null && d1 != null ? Math.max(0, Math.round((d1 - d0) / DAY)) : null });
    }
    return out;
  }
  // Mesures affichées et facteur de correction.
  function measure(stock, hist) {
    const obs = observations(stock, hist);
    const n = obs.length;
    if (!n) return { n: 0, obs };
    const errs = obs.map((o) => Math.abs(o.ratio - 1));
    const ratio = med(obs.map((o) => o.ratio));
    const days = obs.map((o) => o.days).filter((d) => d != null);
    const exact = obs.filter((o) => Math.abs(o.sold - o.est) < 0.01).length;
    let f = 1;
    if (n >= MIN_N) f = Math.min(HI, Math.max(LO, Math.exp(Math.log(ratio) * (n / (n + SHRINK)))));
    return {
      n, obs, ratio: r2(ratio), f: r2(f), active: n >= MIN_N && Math.abs(f - 1) >= 0.01,
      medErr: Math.round(med(errs) * 100), within20: obs.filter((o) => Math.abs(o.ratio - 1) <= 0.2).length,
      exact, days: days.length ? Math.round(med(days)) : null, minN: MIN_N,
    };
  }

  // ------------------------------------------------------------ dans l'appli
  const read = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } };
  let memo = { raw: null, res: null };
  function get() {
    let raw = null;
    try { raw = localStorage.getItem('stock'); } catch (_) { return { n: 0, f: 1, active: false, obs: [] }; }
    if (memo.raw === raw && memo.res) return memo.res;
    const hist = read(KEY_H, []);
    const res = measure(raw ? JSON.parse(raw) : [], hist);
    // Historique des facteurs : nouvelle entrée seulement quand le facteur change (petite clé, 50 entrées au plus).
    const f = res.active ? res.f : 1, last = hist.length ? hist[hist.length - 1].f : 1;
    if (f !== last) { hist.push({ at: Date.now(), f }); try { localStorage.setItem(KEY_H, JSON.stringify(hist.slice(-50))); } catch (_) {} }
    memo = { raw, res };
    return res;
  }
  // Correction d'une cote jeux (appelée par lot.js) : { est, flag } ou null.
  function apply(est) {
    if (!Number.isFinite(est) || est <= 0) return null;
    const c = get();
    if (!c.active) return null;
    const pc = Math.round((c.f - 1) * 100);
    return { est: est * c.f, f: c.f, flag: `corrigé d'après tes ${c.n} ventes (${pc > 0 ? '+' : ''}${pc} %)` };
  }

  const api = { MIN_N, isGameItem, observations, measure, factorAt, get, apply };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).gamecalib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
