// core/calib — auto-calibration du prix « Tout Vinted » d'après les ventes de l'utilisateur.
// Lit le stock (clé « stock », LECTURE SEULE) : articles vendus hors jeux vidéo avec une estimation (est) et un prix de vente.
// Ratio médian vente réelle / estimation, par grande famille (vêtement, chaussures, sac, électronique, autre),
// tiré vers 1 quand il y a peu de ventes, borné 0,7–1,3. Résultat seul écrit : clé « es:calib » (petite).
// Une estimation déjà corrigée est ramenée à sa valeur brute (historique des facteurs) : pas d'emballement.
// Mots-clés : famOf, famOfInfo, build, factorAt, forInfo, get.
(function (root) {
  const E = (root.VH && root.VH.estim) || (typeof require !== 'undefined' ? require('./estim.js') : null);
  const LT = () => (root.VH && root.VH.lot) || (typeof require !== 'undefined' ? (() => { try { return require('./lot.js'); } catch (_) { return null; } })() : null);
  const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const KEY = 'es:calib';
  const MIN_N = 5; // ventes hors jeux vidéo avec estimation, au minimum
  const LO = 0.7, HI = 1.3;
  const FAMS = { vetement: 'vêtements', chaussures: 'chaussures', sac: 'sacs', electronique: 'électronique', autre: 'autres articles' };
  const BY_TYPE = {
    chaussures: ['baskets', 'chaussures', 'sandales', 'bottes'],
    sac: ['sac', 'portefeuille'],
    electronique: ['telephone', 'ecouteurs', 'enceinte', 'tablette', 'ordinateur', 'appareil photo', 'console', 'manette'],
    vetement: ['jean', 'pantalon', 'short', 'jupe', 'robe', 'combinaison', 't-shirt', 'polo', 'chemise', 'top', 'pull', 'sweat', 'veste', 'manteau',
      'survetement', 'maillot', 'maillot de bain', 'lingerie', 'casquette', 'echarpe', 'ceinture'],
  };
  const TYPE_FAM = {};
  for (const [f, ks] of Object.entries(BY_TYPE)) for (const k of ks) TYPE_FAM[k] = f;
  const ELEC = /\b(drone|liseuse|smartwatch|tv|television|ecran|moniteur|clavier|souris|imprimante|aspirateur|seche cheveux|lisseur|robot|cafetiere|machine a cafe|camera|gopro|casque audio|airpods|iphone|ipad|macbook|galaxy)\b/;
  const CAT = [[/chaussure/, 'chaussures'], [/^sac/, 'sac'], [/electro|high tech|informatique|console/, 'electronique'], [/vetement/, 'vetement']];

  // Famille d'un texte (nom d'article du stock, recherche) ; cat = catégorie donnée par l'IA (facultative).
  function famOf(text, cat) {
    const t = fold(text);
    let ty = E.typeOf(t);
    let R = null;
    if (!ty && E.analyse) { try { R = E.analyse(text, []); if (R.typeK) ty = E.typeOf(R.typeK); } catch (_) { R = null; } }
    if (ty && TYPE_FAM[ty.k]) return TYPE_FAM[ty.k];
    const c = fold(cat);
    for (const [re, f] of CAT) if (c && re.test(c)) return f;
    if (ELEC.test(' ' + t.replace(/[^a-z0-9]+/g, ' ') + ' ')) return 'electronique';
    if (!R && E.analyse) { try { R = E.analyse(text, []); } catch (_) { R = null; } }
    if (R && /electronique/.test(fold(R.bcat))) return 'electronique';
    return 'autre';
  }
  const famOfInfo = (info) => (!info ? 'autre' : famOf([info.type, info.modele, info.typed || info.recherche, info.titre].filter(Boolean).join(' '), info.categorie));

  // Jeu vidéo, console de jeu, accessoire de jeu : coté par les cotes de jeux, jamais compté ici.
  // Article jeu vidéo (v41) : test partagé avec gamecalib.js (console, accessoire, lot, « cartouche », catalogue).
  const GC = () => (root.VH && root.VH.gamecalib) || (typeof require !== 'undefined' ? (() => { try { return require('./gamecalib.js'); } catch (_) { return null; } })() : null);
  function isGameIt(item) { const g = GC(); return g ? g.isGameItem(item) : isGame(item.name); }
  function isGame(name) {
    const L = LT();
    if (!L) return false;
    try { return L.platformOf(name).length > 0 || (L.isAcc ? L.isAcc(name) : false); } catch (_) { return false; }
  }
  const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const r3 = (x) => Math.round(x * 1000) / 1000;
  const day = (d) => String(d || '').slice(0, 10);

  // Facteur en vigueur pour une famille à une date (AAAA-MM-JJ) : celui de l'historique, sinon 1 (pas encore de correction).
  function factorAt(cal, fam, d) {
    const h = cal && cal.fam && cal.fam[fam] && cal.fam[fam].h;
    if (!h || !h.length) return 1;
    let f = 1;
    for (const [hd, hf] of h) if (!d || hd <= d) f = hf; else break;
    return f;
  }

  // stock : articles du stock (format stock.js) ; prev : dernier « es:calib » (pour l'historique) ; now : date (tests).
  // → { v, at, sig, n, all, fam: { <famille>: { f, n, h: [[jour, f]…] } } }
  function build(stock, prev, now) {
    const t = Number.isFinite(now) ? now : Date.now();
    const sales = (Array.isArray(stock) ? stock : []).filter((i) => i && i.sold && Number.isFinite(+i.sold.price) && +i.sold.price > 0 &&
      Number.isFinite(i.est) && i.est > 0 && i.name && !i.sold.grp && !isGameIt(i)) // vente groupée (v45) : la part de chacun n'est pas un prix de vente
      .sort((a, b) => day(b.sold.at).localeCompare(day(a.sold.at))).slice(0, 60); // les 60 ventes les plus récentes
    let hsh = 5381;
    for (const ch of sales.map((i) => `${i.id}/${i.sold.price}/${i.est}/${day(i.estAt)}`).join(',')) hsh = ((hsh * 33) ^ ch.charCodeAt(0)) >>> 0;
    const sig = sales.length + ':' + hsh.toString(36);
    if (prev && prev.v === 1 && prev.sig === sig) return prev;
    const pts = [];
    for (const i of sales) {
      const fam = famOf(i.name);
      // estimation brute : sans la correction qui était en vigueur quand elle a été faite
      const raw = i.est / factorAt(prev, fam, day(i.estAt || i.buyAt));
      const r = +i.sold.price / raw;
      if (r >= 0.3 && r <= 3) pts.push({ fam, l: Math.log(r) });
    }
    const out = { v: 1, at: t, sig, n: pts.length, all: 1, fam: {} };
    const keepH = (fam) => (prev && prev.fam && prev.fam[fam] && prev.fam[fam].h ? prev.fam[fam].h.slice(-11) : []);
    const today = new Date(t).toISOString().slice(0, 10);
    const N = pts.length;
    // global : ratio médian, tiré vers 1 (5 ventes fictives à 1)
    const g = N >= MIN_N ? (median(pts.map((p) => p.l)) * N) / (N + 5) : 0;
    out.all = r3(Math.exp(g));
    for (const fam of Object.keys(FAMS)) {
      let f = 1, nf = 0;
      if (N >= MIN_N) {
        const ls = pts.filter((p) => p.fam === fam).map((p) => p.l);
        nf = ls.length;
        // famille : sa médiane, tirée vers le global (3 ventes fictives au ratio global) et vers 1 (2 ventes fictives à 1)
        const l = ((nf ? nf * median(ls) : 0) + 3 * g) / (nf + 5);
        f = r3(Math.min(HI, Math.max(LO, Math.exp(l))));
      }
      const h = keepH(fam);
      if (!h.length ? f !== 1 : Math.abs(h[h.length - 1][1] - f) >= 0.005) {
        if (h.length && h[h.length - 1][0] === today) h.pop();
        h.push([today, f]);
      }
      if (f !== 1 || h.length) out.fam[fam] = { f, n: nf, h };
    }
    return out;
  }

  // Correction à appliquer à une estimation : { f, n, fam } ou null (pas assez de ventes, ou pas d'écart).
  function forInfo(cal, info) {
    if (!cal || !cal.fam || !(cal.n >= MIN_N)) return null;
    const fam = famOfInfo(info);
    const e = cal.fam[fam];
    if (!e || !Number.isFinite(e.f) || Math.abs(e.f - 1) < 0.01) return null;
    // affiché : « corrigé d'après tes N ventes » (celles de la famille quand il y en a assez, sinon toutes)
    return { f: e.f, n: e.n >= 3 ? e.n : cal.n, fam, label: FAMS[fam] };
  }

  // Appli : lu au plus une fois par minute ; « es:calib » réécrit seulement quand les ventes ont changé.
  let mem = null, memAt = 0;
  function current() {
    if (mem && Date.now() - memAt < 60000) return mem;
    const ls = root.localStorage;
    if (!ls) return null;
    let stock = [], prev = null;
    try { stock = JSON.parse(ls.getItem('stock')) || []; } catch (_) { stock = []; }
    try { prev = JSON.parse(ls.getItem(KEY)); } catch (_) { prev = null; }
    const cal = build(stock, prev);
    if (cal !== prev) {
      const s = JSON.stringify(cal);
      try { if (root.VH && root.VH.cotes && root.VH.cotes.safeSet) root.VH.cotes.safeSet(KEY, cal); else ls.setItem(KEY, s); } catch (_) {}
    }
    mem = cal; memAt = Date.now();
    return cal;
  }
  function get(info) { try { return forInfo(current(), info); } catch (_) { return null; } }
  const reset = () => { mem = null; memAt = 0; };

  const api = { KEY, MIN_N, FAMS, famOf, famOfInfo, isGame, factorAt, build, forInfo, current, get, reset };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).calib = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
