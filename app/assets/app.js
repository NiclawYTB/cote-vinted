// app — appli « Cote » (Android). Même moteur que l'extension (stats.js, parse.js).
// Mots-clés : call (pont Java), fetchSrc, run, render, cache, hist, unblock.
(() => {
  const S = VH.stats, P = VH.parse, Q = VH.query, V = VH.vparse;
  // Mots exclus (exclusions.js). S'il manque, on ne filtre rien plutôt que de bloquer l'appli.
  const X = VH.exclusions || { filter: (items) => ({ items: (items || []).slice(), removed: 0 }) };
  const F = VH.filtres; // mots interdits de base (v44)
  // Historique des cotes (gamehistory.js). S'il manque, rien n'est enregistré ni affiché.
  const GH = VH.gameHistory || { listingCount: () => 0, record: () => false, render: () => '' };
  let historyDays = 30;
  // Texte envoyé à chaque site (query.js) : faute de frappe corrigée, mots d'état retirés, en anglais pour PriceCharting.
  const sq = (id, q) => encodeURIComponent(Q.forSource(id, q));
  const SOURCES = [
    { id: 'ebay', name: 'eBay', tag: 'vendus', url: (q) => `https://www.ebay.fr/sch/i.html?_nkw=${sq('ebay', q)}&LH_Sold=1&LH_Complete=1&_ipg=60`, parse: P.ebay },
    { id: 'pricecharting', name: 'PriceCharting', tag: 'cote jeux', url: (q) => `https://www.pricecharting.com/search-products?type=prices&q=${sq('pricecharting', q)}`, parse: P.pricecharting },
    { id: 'vinted', name: 'Vinted', tag: 'en vente', url: (q) => `https://www.vinted.fr/catalog?search_text=${sq('vinted', q)}` },
    { id: 'lbc', name: 'Leboncoin', tag: 'en vente', url: (q) => `https://www.leboncoin.fr/recherche?text=${sq('lbc', q)}`, parse: P.lbc },
    // Référence magasin (pas comptée dans la cote : prix pro ≠ prix entre particuliers).
    { id: 'micromania', name: 'Micromania', tag: 'magasin', url: (q) => `https://www.micromania.fr/search?q=${sq('micromania', q)}`, parse: P.micromania },
  ];
  const TTL = 24 * 3600 * 1000; // cote d'un jeu réutilisée 24 h (« Actualiser » force une nouvelle recherche)
  const $ = (id) => document.getElementById(id);
  // Formats de prix créés une seule fois, au premier prix affiché : toLocaleString avec options en recrée un à chaque
  // appel (~70 µs sur téléphone, des centaines d'appels par rendu de tableau). Même résultat.
  let EUR = null;
  const eur = (n) => {
    if (!Number.isFinite(n)) return '—';
    if (!EUR) EUR = [0, 2].map((d) => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: 2 }));
    return EUR[n % 1 ? 1 : 0].format(n) + ' €';
  };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } }, set: (k, v) => (VH.cotes ? VH.cotes.safeSet(k, v) : (() => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} })()) };

  // ------------------------------------------------------------ pont Java (Native)
  const pend = {}, timers = {};
  let seq = 0;
  const call = (fn, ...args) => new Promise((res) => {
    const id = 'r' + ++seq;
    pend[id] = res;
    const t = setTimeout(() => { delete timers[id]; if (pend[id]) { delete pend[id]; res({ status: 0, why: 'délai dépassé' }); } }, 60000);
    timers[id] = t; // annulé dès la réponse (sinon des centaines de minuteries restent en vie pendant un lot ou le radar)
    if (window.Native) Native[fn](id, ...args); else { delete pend[id]; res({ status: 0, why: 'hors appli' }); }
  });
  window.NativeCb = (id, json) => { const f = pend[id]; if (!f) return; delete pend[id]; clearTimeout(timers[id]); delete timers[id]; try { f(JSON.parse(json)); } catch (e) { f({ status: 0, why: String(e) }); } };
  window.NativeShown = (src) => retry([src]);

  // Plusieurs « voies » par site, chacune avec son navigateur caché (onglets « lbc », « lbc#1 »…) :
  // les recherches d'un même site partent en parallèle. Dans une voie, une requête à la fois avec un délai.
  // Vinted (v41) : une seule voie et 1,5 s entre deux requêtes, soit 40 par minute au plus. Avant : 3 voies
  // et 0,4 s, soit jusqu'à 7 requêtes par seconde pendant un lot. Le compte Vinted de l'utilisateur a reçu un
  // avertissement pour activité automatisée : on fait moins de requêtes, à un rythme régulier.
  const LANES = { vinted: 1, lbc: 2, ebay: 2, pricecharting: 3, micromania: 2 };
  const GAP = { vinted: 1500, lbc: 800, ebay: 600, pricecharting: 300, micromania: 500 };
  const lastLane = {};
  // Une file d'attente par site : la première voie libre (délai GAP écoulé) prend la requête la plus prioritaire,
  // à priorité égale la plus ancienne. Une requête n'attend donc jamais derrière une voie lente si une autre est libre.
  // Priorité : 0 = onglet affiché, 1 = autre onglet (lot, catalogue… lancés avant), 2 = radar (arrière-plan).
  // tags = onglets qui attendent la réponse (une recherche partagée prend la meilleure priorité, voir fetchSrc).
  const waitQ = {}, lanesOf = {};
  const shown = () => (document.body && document.body.dataset.mode) || '';
  const rank = (tags) => { const m = shown(); let r = 2; for (const t of tags) { if (t === 'radar') continue; if (t === m) return 0; r = 1; } return r; };
  function pump(site) {
    const q = waitQ[site];
    const ls = lanesOf[site] || (lanesOf[site] = Array.from({ length: LANES[site] || 1 }, (_, k) => ({ id: k ? (site === 'vinted' ? `vinted~${k}` : `${site}#${k}`) : site, busy: false, last: 0, timer: null })));
    for (const ln of ls) {
      if (!q || !q.length) return;
      if (ln.busy || ln.timer) continue;
      const wait = ln.last + (GAP[site] || 0) - Date.now();
      if (wait > 0) { ln.timer = setTimeout(() => { ln.timer = null; pump(site); }, wait); continue; }
      let bi = 0, br = rank(q[0].tags);
      for (let i = 1; i < q.length && br > 0; i++) { const r = rank(q[i].tags); if (r < br) { bi = i; br = r; } }
      const j = q.splice(bi, 1)[0];
      ln.busy = true;
      (async () => {
        try { j.ok(await j.fn(ln.id)); } catch (e) { j.ko(e); }
        finally { ln.busy = false; ln.last = Date.now(); lastLane[site] = ln.id; pump(site); }
      })();
    }
  }
  // fn(voie) fait la requête ; tag = onglet demandeur (par défaut l'onglet affiché).
  const tagSet = (tag) => (tag instanceof Set ? tag : new Set([tag || shown()]));
  const lane = (site, fn, tag) => new Promise((ok, ko) => { (waitQ[site] = waitQ[site] || []).push({ fn, tags: tagSet(tag), ok, ko }); pump(site); });
  // Requête Vinted. Si l'onglet Vinted caché est resté sur une page d'erreur (pas de réseau au lancement de l'appli,
  // il ne se rechargeait plus jusqu'au redémarrage) ou bloqué en chargement, on recharge vinted.fr une fois et on réessaie.
  let vReload = 0;
  async function vintedCall(url, tag) {
    let r = await lane('vinted', () => call('vinted', url), tag);
    if (r.status === 0 && window.Native && r.why !== 'hors appli' && Date.now() - vReload > 20000) {
      vReload = Date.now();
      await call('page', 'vinted', 'https://www.vinted.fr/');
      r = await lane('vinted', () => call('vinted', url), tag);
    }
    return r;
  }
  // « Débloquer » : affiche le navigateur caché qui a servi en dernier pour ce site.
  const showSrc = (site) => window.Native && Native.show(lastLane[site] && !lastLane[site].includes('~') ? lastLane[site] : site);

  // Clé de cache : casse, accents, ponctuation et espaces ignorés (« God of War: Ragnarök » = « god of war ragnarok »).
  const ckey = (q) => S.fold(q).replace(/[^a-z0-9+]+/g, ' ').trim();
  const live = {}; // recherches en cours : clé → { p, tags, force }
  // → { status: ok|empty|blocked|error, items, url, why }
  // tag = onglet demandeur (priorité). Même recherche déjà en cours (ex. le Lot et le radar cotent « Mario Kart Wii »
  // en même temps, ou un lot avec 3 fois le même jeu) → on attend la même réponse au lieu de refaire la requête.
  async function fetchSrc(src, q, force, tag) {
    const key = `ct:${src.id}:${ckey(q)}`;
    const t = tag || shown();
    const c = store.get(key);
    // « Aucun résultat » est gardé aussi, mais seul le radar le réutilise (les onglets affichés refont la recherche).
    if (!force && c && c.res && Date.now() - c.at < TTL && (c.res.status === 'ok' || t === 'radar')) return { ...c.res, cached: true };
    const f = live[key];
    if (f && (!force || f.force)) { f.tags.add(t); return { ...(await f.p) }; }
    const tags = new Set([t]);
    const p = getSrc(src, q, tags);
    live[key] = { p, tags, force: !!force };
    try { return await p; } finally { if (live[key] && live[key].p === p) delete live[key]; }
  }
  async function getSrc(src, q, tags) {
    const key = `ct:${src.id}:${ckey(q)}`;
    const site = src.url(q);
    let res;
    if (src.id === 'vinted') {
      const api = `https://api.vinted.fr/svc-catalogue/items?page=1&per_page=96&search_text=${sq('vinted', q)}&order=newest_first`;
      const r = await vintedCall(api, tags);
      if ([401, 403, 429].includes(r.status)) res = { status: 'blocked', url: site, why: `Vinted a refusé (${r.status})` };
      else if (r.status !== 200) res = { status: 'error', url: site, why: r.why || `HTTP ${r.status}` };
      else {
        let j = null;
        try { j = JSON.parse(r.body); } catch (_) {}
        const dates = j && V ? new Map(V.listItems(j).map((item) => [String(item.id), item.at])) : new Map();
        const items = j ? P.vinted(j, 'https://www.vinted.fr').map((item) => ({ ...item, at: dates.get(String(item.id)) ?? null })) : [];
        res = j ? { status: items.length ? 'ok' : 'empty', items, url: site } : { status: 'blocked', url: site, why: 'réponse inattendue' };
      }
    } else {
      const r = await lane(src.id, (tab) => call('page', tab, site), tags);
      if (!r.html) res = { status: 'error', url: site, why: r.why || 'page vide' };
      // eBay mobile : les ventes réussies demandent d'être connecté (redirection vers signin.ebay.*).
      else if (/\/\/signin\.|\/signin\b|\/login\b/i.test(r.url || '')) res = { status: 'login', url: site, why: 'connexion requise' };
      else if (P.isChallenge(r.html)) res = { status: 'blocked', url: site, why: 'vérification anti-robot' };
      else { const items = src.parse(r.html); res = { status: items.length ? 'ok' : 'empty', items, url: site }; }
    }
    // Version allégée (sans photo) pour ménager la mémoire, mais avec toutes les annonces de la page (96 au plus sur Vinted) :
    // à 40, rouvrir le même jeu dans les 24 h donnait une autre cote. « Aucun résultat » (ex. Micromania pour un jeu rétro)
    // est gardé pour le radar ; erreurs et blocages jamais.
    if (res.status === 'ok') store.set(key, { at: Date.now(), res: { ...res, items: res.items.slice(0, 100).map(({ img, ...i }) => i) } });
    else if (res.status === 'empty') store.set(key, { at: Date.now(), res: { status: 'empty', items: [], url: res.url } });
    return res;
  }

  // Volet replié, qui reste ouvert d'un rendu à l'autre une fois touché.
  const folds = new Set();
  document.addEventListener('toggle', (e) => { const k = e.target.dataset && e.target.dataset.fd; if (k && e.target.isConnected) folds[e.target.open ? 'add' : 'delete'](k); }, true);
  VH.fold = (id, title, body, note) => `<details class="fold" data-fd="${id}"${folds.has(id) ? ' open' : ''}><summary>${title}${note ? ` <small>${note}</small>` : ''}</summary>${body}</details>`;

  // ------------------------------------------------------------ état + calcul
  const st = { q: '', price: null, pcref: store.get('pcref', 'cib'), res: {}, out: {}, excluded: {}, exclusionWords: String(store.get('excl', '')), exclusionsEnabled: store.get('exclOn', true) !== false, open: null, busy: false, off: store.get('exclOff', []) };
  $('pcref').value = st.pcref;
  // État choisi par l'utilisateur (base). Sur Game Boy, GBA, NES, Super Nintendo et N64, une recherche qui ne parle pas de la
  // boîte est cotée « sans boîte » tant qu'il n'a pas choisi l'état pour elle (chosen) : la boîte en carton triple le prix.
  let base = st.pcref, chosen = false;
  function autoState() { const w = isGame(st.q) && !chosen ? L.wantFor(st.q, base) : base; chosen = false; if (w !== st.pcref) $('pcref').value = st.pcref = w; }

  // Jeu vidéo = la recherche contient une console → correspondance stricte (bon jeu, bonne console, bon épisode).
  const L = VH.lot;
  const isGame = (q) => L.platformOf(q).length > 0;
  const searchQ = () => (isGame(st.q) ? st.q.trim().toLowerCase() : S.normQuery(st.q) || st.q.trim().toLowerCase());

  function srcStats(src, q, r) {
    if (!r || (r.status !== 'ok' && r.status !== 'few')) return null;
    const raw = st.q;
    const filtered = isGame(raw) ? X.filter(r.items, st.exclusionWords, st.exclusionsEnabled) : { items: r.items, removed: 0 };
    const items = filtered.items;
    st.excluded[src.id] = filtered.removed;
    if (src.id === 'micromania') { const m = L.mmStats(raw, items); return m.n ? { ...m, kept: m.n } : null; }
    if (src.id === 'pricecharting') {
      if (isGame(raw)) {
        const p = L.pcPick(raw, items, st.pcref);
        if (!p) return null;
        const v = [p.pc.loose, p.pc.cib, p.pc.neuf].filter(Number.isFinite);
        return { med: p.med, q1: Math.min(...v), q3: Math.max(...v), n: 1, kept: 1, total: items.length, pc: p.pc, items: [{ title: p.title, price: p.med, url: p.url }] };
      }
      const s = S.pcStats(q, items);
      if (s && Number.isFinite(s.pc[st.pcref])) s.med = s.pc[st.pcref];
      return s;
    }
    if (isGame(raw)) { const x = L.strictStats(raw, items, st.pcref, false, L.condRefs(raw, ['vinted', 'lbc', 'ebay'].map(itemsOf))); st.out[src.id] = x.out; return x.n ? { ...x, kept: x.n } : null; }
    return S.sourceStats(q, r.items);
  }
  // Annonces d'un site déjà chargées, sans celles des mots exclus.
  const itemsOf = (id) => (st.res[id] && st.res[id].items ? X.filter(st.res[id].items, st.exclusionWords, st.exclusionsEnabled).items : []);
  // Tous les sites recalculés ensemble : les annonces « complet » ou « jeu seul » d'un site servent à trier celles des autres (comme dans le Lot).
  // Mots interdits de base : le moteur les écarte déjà partout. Un mot remis avec la croix est enlevé des titres pendant le calcul.
  let bwMemo = {};
  const baseWords = () => { if (!F || !isGame(st.q)) return []; const k = L.isAcc(st.q) ? 'acc' : 'jeu'; if (bwMemo.q !== st.q) bwMemo = { q: st.q, list: F.words(k, st.q).filter((w) => !/>manette$|>jeu$/.test(w.id)) }; return bwMemo.list; };
  const withWords = (fn) => { const s = F && F.stripper(baseWords(), st.off); return s ? L.withStrip(s, fn) : fn(); };
  const restat = () => withWords(restat0);
  function restat0() {
    st.out = {};
    for (const src of SOURCES) { const r = st.res[src.id]; if (!r || !r.items || !['ok', 'few'].includes(r.status)) continue; r.stats = srcStats(src, searchQ(), r); r.status = r.stats ? 'ok' : 'few'; }
  }

  // Ventes Vinted détectées : annonces vues lors d'une recherche précédente qui ont disparu alors que la
  // fenêtre de résultats couvre encore leur date (ids Vinted croissants dans le temps). Vendues… ou retirées.
  function trackVinted(q, r) {
    if (!r || r.status !== 'ok' || r.cached) return;
    const match = (t) => (isGame(st.q) ? L.gameMatch(st.q, t) > 0 : S.relevance(q, t) >= S.MIN_REL);
    const key = `vt:${q.toLowerCase()}`, gk = `vg:${q.toLowerCase()}`;
    const prev = store.get(key, null);
    const ids = new Set(r.items.map((i) => String(i.id)));
    const minId = Math.min(...r.items.map((i) => Number(i.id)).filter(Number.isFinite));
    // Une annonce revenue dans les résultats n'était pas vendue : on la retire des ventes détectées.
    const gone = store.get(gk, []).filter((g) => !ids.has(String(g.id)));
    // Deux recherches à moins de 20 min d'écart : une annonce absente a souvent juste glissé dans le classement.
    // On ne compte une disparition qu'après ce délai (idée reprise de la PR #1, sans second système de suivi).
    if (prev && Date.now() - (prev.at || 0) >= 20 * 60000) {
      for (const [id, it] of Object.entries(prev.items)) {
        if (!ids.has(id) && Number(id) >= minId && !gone.some((g) => g.id === id)) gone.push({ id, p: it.p, t: it.t, at: Date.now() });
      }
    } else if (prev) {
      // Trop tôt pour juger : on garde l'observation précédente comme référence.
      store.set(gk, gone);
      return;
    }
    const cut = Date.now() - 60 * 86400000;
    store.set(gk, gone.filter((g) => g.at > cut).slice(-150));
    const items = {};
    for (const i of r.items) if (i.id != null && match(i.title)) items[i.id] = { p: i.price, t: i.title };
    store.set(key, { at: Date.now(), items });
  }
  // Évolution : une cote mémorisée par recherche et par heure au plus (90 jours).
  function trend(q, est) {
    const k = `ch:${q.toLowerCase()}|${st.pcref}`;
    const h = store.get(k, []);
    const now = Date.now();
    if (est != null && !st.busy) {
      if (h.length && now - h[h.length - 1].at < 3600000) h[h.length - 1] = { at: now, v: est };
      else h.push({ at: now, v: est });
      store.set(k, h.filter((x) => now - x.at < 90 * 86400000).slice(-60));
    }
    const ref = [...h].reverse().find((x) => now - x.at > 12 * 3600000);
    if (!ref || est == null) return null;
    return { pct: Math.round(((est - ref.v) / ref.v) * 100), at: ref.at, v: ref.v };
  }
  function soldVinted(q) {
    // Les mots exclus s'appliquent aussi aux ventes détectées.
    const g0 = store.get(`vg:${q.toLowerCase()}`, []);
    const g = isGame(st.q) ? X.filter(g0.map((x) => ({ ...x, title: x.t })), st.exclusionWords, st.exclusionsEnabled).items : g0;
    if (!g.length) return null;
    const p = g.map((x) => x.p).sort((a, b) => a - b);
    const m = p.length >> 1;
    return { med: p.length % 2 ? p[m] : (p[m - 1] + p[m]) / 2, n: p.length, items: g.slice(-6).reverse() };
  }

  async function runOne(src, q, force) {
    st.res[src.id] = { status: 'loading' };
    st.excluded[src.id] = 0;
    render();
    const r = await fetchSrc(src, q, force, 'one');
    if (src.id === 'vinted') trackVinted(q, r);
    st.res[src.id] = { ...r };
    restat();
    render();
  }

  async function run(force) {
    const q = searchQ();
    if (q.length < 3) return;
    autoState();
    st.off = store.get('exclOff', []);
    st.busy = true;
    st.open = null;
    st.out = {};
    st.excluded = {};
    addHist(st.q.trim());
    await Promise.all(SOURCES.map((s) => runOne(s, q, force)));
    st.busy = false;
    render();
  }

  async function retry(ids) {
    const q = searchQ();
    if (q.length < 3) return;
    await Promise.all(SOURCES.filter((s) => ids.includes(s.id)).map((s) => runOne(s, q, true)));
  }

  // ------------------------------------------------------------ historique
  function addHist(q) {
    if (!q) return;
    const h = [q, ...store.get('hist', []).filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 10);
    store.set('hist', h);
    renderHist();
  }
  function renderHist() {
    $('hist').innerHTML = store.get('hist', []).map((q) => `<button class="chip" data-h="${esc(q)}">${esc(q)}</button>`).join('');
  }

  // ------------------------------------------------------------ rendu
  // Cote affichée. Jeu seul : recalculée aussi en « complet » sur les mêmes annonces (aucune requête en plus),
  // puis ramenée au jeu seul si peu d'annonces disent « seul » (voir L.fixLoose).
  function estNow(ok) {
    // Neuf scellé : le prix d'occasion de Micromania ne plafonne pas la cote (comme dans le Lot).
    const e = L.estimate(st.q, { vinted: ok.vinted, lbc: ok.lbc, ebay: ok.ebay, pc: ok.pricecharting, mm: isGame(st.q) && st.pcref === 'neuf' ? null : ok.micromania });
    if (st.pcref !== 'loose' || !isGame(st.q) || L.isAcc(st.q)) return e;
    const raw = Object.fromEntries(SOURCES.filter((s) => st.res[s.id] && ['ok', 'few'].includes(st.res[s.id].status) && st.res[s.id].items).map((s) => [s.id, X.filter(st.res[s.id].items, st.exclusionWords, st.exclusionsEnabled).items]));
    const sC = L.statsFor(st.q, raw, 'cib');
    return L.fixLoose(st.q, e, ok, L.estimate(st.q, sC), sC);
  }
  // Résumé à côté du titre du volet : les mots interdits en cours.
  function exNote(n) {
    const w = F ? F.active(baseWords(), st.off).map((x) => x.label) : [], mine = st.exclusionsEnabled ? st.exclusionWords.split(',').map((x) => x.trim()).filter(Boolean) : [];
    const all = [...mine, ...w];
    return esc(all.slice(0, 3).join(', ')) + (all.length > 3 ? ` +${all.length - 3}` : '') + (n ? ` · ${n} écartée${n > 1 ? 's' : ''}` : '');
  }
  function exclusionPanel() {
    const count = Object.values(st.excluded).reduce((sum, n) => sum + (Number(n) || 0), 0);
    const bw = baseWords(), all = ['vinted', 'lbc', 'ebay'].flatMap((id) => (st.res[id] && st.res[id].items) || []);
    return '<section aria-label="Mots exclus">' + (bw.length ? '<div class="p">Ajoutés selon ta recherche. Touche × pour en garder un.</div>' + F.panel(bw, st.off, F.count(bw, all)) : '') + '<div class="exhead"><b>Mes mots</b><label class="exswitch"><input id="exclEnabled" type="checkbox" ' + (st.exclusionsEnabled ? 'checked' : '') + '> Activer</label></div><input id="exclWords" type="text" value="' + esc(st.exclusionWords) + '" placeholder="boîte vide, cassé, incomplet…" aria-label="Mots à exclure, séparés par des virgules"><div class="p">Sépare les mots par des virgules.</div><div class="p" role="status">' + count + ' annonce' + (count > 1 ? 's' : '') + ' écartée' + (count > 1 ? 's' : '') + ' par tes mots.</div></section>';
  }
  function recalculateExclusions() { restat(); render(); }
  const render = () => withWords(render0);
  function render0() {
    $('go').disabled = st.busy;
    $('go').innerHTML = st.busy ? '<span class="spin">↻</span>' : 'Coter';
    if (!Object.keys(st.res).length) return;
    const ok = Object.fromEntries(SOURCES.map((s) => [s.id, st.res[s.id] && st.res[s.id].stats]));
    // e0 = cote calculée d'après les annonces (la seule enregistrée) ; e = la même, ou ton prix (guide, cote à toi) si elle manque.
    const e0 = estNow(ok), mine = VH.guide && isGame(st.q) ? VH.guide.find(st.q, st.pcref) : null, e = st.busy && e0.est == null ? e0 : mine ? VH.guide.mix(e0, mine) : e0;
    const rawConfidence = Object.fromEntries(SOURCES.filter((s) => st.res[s.id] && ['ok', 'few'].includes(st.res[s.id].status) && Array.isArray(st.res[s.id].items)).map((s) => [s.id, X.filter(st.res[s.id].items, st.exclusionWords, st.exclusionsEnabled).items]));
    const confidence = isGame(st.q) && VH.confidence ? VH.confidence.calculate(st.q, rawConfidence, ok, st.pcref, e0.est) : null;
    const est = e.est;
    // Boîte en carton : l'autre prix (avec ou sans la boîte) est toujours donné, sur les mêmes annonces.
    const other = isGame(st.q) && L.isCarton(st.q) && st.pcref !== 'neuf' ? L.estimateWant(st.q, rawConfidence, st.pcref === 'cib' ? 'loose' : 'cib').e.est : null;
    const cartonTxt = other == null ? '' : `<div class="alt">${st.pcref === 'cib' ? 'Cartouche sans sa boîte' : 'Avec sa boîte en carton'} : <b>${eur(other)}</b></div>`;
    const sold = soldVinted(searchQ());
    const tdy = trend(searchQ(), e0.est);
    if (!st.busy && e0.est != null && isGame(st.q)) VH.cotes.put(st.q, st.pcref, e0, ok);
    const outs = {};
    for (const o of Object.values(st.out)) for (const [k, n] of Object.entries(o || {})) outs[k] = (outs[k] || 0) + n;
    const outTxt = Object.entries(outs).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${k}`).join(', ');
    // Faute de frappe corrigée avant d'interroger les sites (« Minceaft » → « minecraft ») : on le dit.
    const typo = isGame(st.q) ? Q.fix(searchQ()).fixed : [];
    const typoTxt = typo.length ? `<div class="hint">Orthographe corrigée : « ${esc(Q.forSource('vinted', searchQ()))} »</div>` : '';
    const confCls = { 'élevée': 'affaire', moyenne: 'ok', faible: 'cher' }[e.conf];
    const confidenceCls = confidence ? ({ élevé: 'affaire', moyen: 'ok', faible: 'cher' }[confidence.level]) : '';
    const historyReady = SOURCES.every((src) => !st.res[src.id] || st.res[src.id].status !== 'loading');
    const historyCount = confidence ? confidence.count : GH.listingCount(ok);
    if (isGame(st.q) && !st.busy && historyReady && e0.est != null && historyCount > 0)
      GH.record(localStorage, st.q, st.pcref, { price: est, count: historyCount, confidenceScore: confidence ? confidence.score : null, confidence: confidence ? confidence.level : e.conf });
    const vin = ok.vinted;
    const quick = est != null ? Math.floor(est * 0.85 * 2) / 2 : null;
    const patient = est != null ? Math.max(est, Math.min(vin ? vin.med : est * 1.1, est * 1.2)) : null;
    const maxBuy = est != null ? Math.floor(est / 2) : null; // règle du propriétaire : acheter à la moitié du prix de revente
    const tr = (label, val, note) => `<div class="trow"><span>${label}${note ? ` <small class="mu">${note}</small>` : ''}</span><b>${val != null ? eur(val) : '—'}</b></div>`;
    const buy = st.price;
    const gain = (p) => (p != null && Number.isFinite(buy) ? Math.round((p - buy) * 100) / 100 : null);
    const g = gain(est), gq = gain(quick);
    const cls = g == null ? '' : buy <= maxBuy ? 'affaire' : g > 0 ? 'ok' : 'cher';
    const level = e.mine ? null : confidence ? confidence.level : { 'élevée': 'élevé', moyenne: 'moyen', faible: 'faible' }[e.conf];
    const sure = { 'élevé': 'Prix fiable', moyen: 'Prix à vérifier', faible: 'Prix peu sûr' }[level];
    const etat = !isGame(st.q) ? '' : L.isAcc(st.q) ? (st.pcref === 'neuf' ? 'Accessoire neuf' : 'Accessoire sans boîte') : { cib: 'Complet', loose: 'Sans boîte', neuf: 'Neuf scellé' }[st.pcref];
    const chips = e.flags.map((f) => CHIP[f]).filter(Boolean);
    if (e.tip) chips.unshift(e.tip.replace(/^./, (c) => c.toUpperCase()));
    const kpi = (l, v, n) => `<div><span>${l}</span><b>${v == null ? '—' : eur(v)}</b><small>${n}</small></div>`;
    const why = () => `<div class="p">D'après les ${esc(e.basis)}${e.flags.length ? '. ' + esc(e.flags.join(', ')).replace(/^./, (c) => c.toUpperCase()) : ''}.</div>
      ${mine && mine.from === 'guide' ? `<div class="p">Ton guide : ${mine.one ? `${eur(mine.v)}, un seul prix` : `sans boîte ${eur(mine.loose)}, complet ${eur(mine.cib)}`}${mine.note ? ` (${esc(mine.note)})` : ''}.</div>` : mine ? `<div class="p">Ta cote : ${eur(mine.v)}.</div>` : ''}
      ${confidence && !e.mine ? `<div class="p">Fiabilité ${confidence.score}/100${confidence.reasons.length ? ' : ' + esc(confidence.reasons.join(', ')) : ''}.</div>` : e.conf ? `<div class="p">Confiance ${e.conf} : ${esc(e.confWhy.join(', '))}.</div>` : ''}
      ${SOURCES.filter((x) => ok[x.id] && ok[x.id].q1 != null).map((x) => { const y = ok[x.id]; return `<div class="p"><b>${x.name}</b> : ${eur(y.q1)} à ${eur(y.q3)}, ${y.kept} gardée${y.kept > 1 ? 's' : ''} sur ${y.total}${ageTxt(y)}</div>`; }).join('')}
      ${outTxt ? `<div class="p">Annonces écartées : ${esc(outTxt)}.</div>` : ''}
      ${vin && vin.fav != null ? `<div class="p">${String(vin.fav).replace('.', ',')} favoris en moyenne sur Vinted.</div>` : ''}`;
    const none = SOURCES.filter((x) => st.res[x.id] && ['empty', 'few'].includes(st.res[x.id].status) && !st.res[x.id].stats).map((x) => x.id);
    const exN = Object.values(st.excluded).reduce((a, n) => a + (Number(n) || 0), 0);
    $('m').innerHTML = (est != null ? `<section class="res"><div class="l">${e.mine ? 'Pas de prix fiable en ligne : voici le tien' : 'Prix conseillé sur Vinted'}</div><div class="v">${eur(est)}</div>
        <div class="side">${sure ? `<span class="vd ${confidenceCls || confCls}">${sure}</span>` : ''}${etat ? `<span>${etat}</span>` : ''}${chips.length ? `<span class="mu">${esc(chips.join(', '))}</span>` : ''}${tdy && tdy.pct ? `<span class="mu">${tdy.pct > 0 ? '+' : ''}${tdy.pct} % depuis le ${new Date(tdy.at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}</span>` : ''}</div>
        ${level === 'faible' && !st.busy ? `<div class="warnl">${e.flags.includes('forte concurrence') ? 'Les prix des annonces sont trop différents' : 'Trop peu d\'annonces comparables'} : regarde-les avant d'acheter.</div>` : ''}
        ${cartonTxt}
        ${g != null ? `<div class="ever ${cls}"><span class="vd ${cls}">${{ affaire: 'Bonne affaire', ok: 'Marge faible', cher: 'Trop cher' }[cls]}</span><span class="eg">${g > 0 ? '+' : ''}${eur(g)}</span><div class="p">Acheté ${eur(buy)}, ${gq > 0 ? '+' : ''}${eur(gq)} en vente rapide</div></div>` : ''}
        <div class="ekpi">${kpi('Achat max', maxBuy, 'moitié du prix')}${kpi('Vente rapide', quick, 'part vite')}${kpi('Vente patiente', patient, 'prix haut')}</div>
        <div class="row"><button class="btn wide" data-addstock="1">Ajouter au stock</button></div>
      </section>`
      : `<div class="hint">${st.busy ? 'Recherche en cours…' : e.flags.includes('aucune annonce fiable') ? (cartonTxt && st.pcref === 'cib' ? `Aucune annonce avec la boîte.${cartonTxt}` : isGame(st.q) && !L.nameToks(st.q).length ? 'C\'est la console que tu cherches ? <button class="linkb" data-tocons="1">Coter la console</button>' : 'Aucune annonce fiable. Vérifie le nom et la console.') : 'Pas assez de données.'}</div>`)
      + typoTxt
      + `<div class="sites">${['vinted', 'lbc', 'ebay', 'pricecharting', 'micromania'].map((id) => (none.includes(id) ? '' : srcRow(SOURCES.find((x) => x.id === id))) + (id === 'vinted' && sold ? `<div class="src"><div class="sh"><span class="n">Vinted</span><span class="tag">${sold.n} disparue${sold.n > 1 ? 's' : ''}, sans doute vendue${sold.n > 1 ? 's' : ''}</span><span class="m"><b>${eur(sold.med)}</b></span></div></div>` : '')).join('')}${none.length ? `<div class="hint none">Rien trouvé sur ${none.map((id) => SOURCES.find((x) => x.id === id).name).join(', ')}</div>` : ''}</div>`
      + `<div class="folds">${est != null ? VH.fold('why', 'Pourquoi ce prix', why()) : ''}${isGame(st.q) ? VH.fold('hist', 'Historique', GH.render(localStorage, st.q, st.pcref, historyDays)) + VH.fold('excl', 'Mots exclus', exclusionPanel(), exNote(exN)) : ''}</div>`;
  }
  // Mentions utiles à l'achat, en deux mots. Les autres sont dans « Pourquoi ce prix ».
  const CHIP = { 'recherché': 'Recherché', 'édition spéciale': 'Édition spéciale', 'forte concurrence': 'Beaucoup d\'annonces', 'peu d\'offres': 'Rare', 'réédition éco (vaut moins)': 'Réédition' };

  // Âge des annonces (v41) : affiché pour pouvoir vérifier les dates lues sur Vinted.
  function ageTxt(x) {
    const a = x && x.age;
    if (!a) return '';
    const base = `<br>en ligne depuis ${a.medDays} j en médiane${a.old ? `, ${a.old} depuis plus de 3 mois` : ''}`;
    if (a.used && x.medRaw != null && Math.abs(x.medRaw - x.med) >= 0.5) return `${base}<br>récentes comptées plus : ${eur(x.med)} au lieu de ${eur(x.medRaw)}`;
    if (!a.used) return `${base}<br>trop peu d'annonces datées : prix sans tenir compte de l'âge`;
    return base;
  }
  function srcRow(s) {
    const r = st.res[s.id];
    if (!r) return '';
    let right;
    if (r.status === 'loading') right = '<span class="st"><span class="spin">↻</span></span>';
    else if (r.stats) right = `<span class="m"><b>${eur(r.stats.med)}</b></span>`;
    else {
      const bad = r.status === 'blocked' || r.status === 'error' || r.status === 'login';
      right = `<span class="st ${bad ? 'bad' : ''}">${{ blocked: 'bloqué', login: 'connexion requise', error: esc(r.why || 'erreur'), empty: 'aucun résultat', few: 'rien de comparable' }[r.status] || ''}</span>`;
      if (r.status === 'blocked' && s.id !== 'vinted') right += `<button class="mini" data-unblock="${s.id}">Débloquer</button>`;
      if (r.status === 'login') right += `<button class="mini" data-unblock="${s.id}">Se connecter</button>`;
      if (bad) right += `<button class="mini g" data-retry="${s.id}">Relancer</button>`;
    }
    const open = st.open === s.id && r.stats;
    const pc = open && r.stats.pc ? `<div class="pc">${[['loose', 'Jeu seul'], ['cib', 'Complet'], ['neuf', 'Neuf']].map(([k, l]) =>
      `<span class="${st.pcref === k ? 'on' : ''}">${l}<b>${eur(r.stats.pc[k])}</b></span>`).join('')}</div>` : '';
    const items = open ? `<div class="items">${r.stats.items.map((i) => `
      <a class="it ${i.rel != null && i.rel < S.MIN_REL ? 'low' : ''}" ${i.url ? `href="${esc(i.url)}"` : ''}>
        ${i.img ? `<img src="${esc(i.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="ph"></span>'}
        <span class="t">${esc(i.title || '(sans titre)')}</span><span class="pr">${eur(i.price)}</span></a>`).join('')}</div>` : '';
    return `<div class="src"><div class="sh" data-row="${s.id}"><span class="n">${s.name}</span><span class="tag">${r.stats ? (s.id === 'micromania' ? `magasin, ${r.stats.used ? 'occasion' : 'neuf'}` : s.id === 'pricecharting' ? 'cote américaine' : `${r.stats.kept} ${s.tag}`) : ''}</span>${right}</div>${pc}${items}</div>`;
  }

  // ------------------------------------------------------------ événements
  $('f').addEventListener('submit', (e) => { e.preventDefault(); st.q = $('q').value; document.activeElement.blur(); run(false); });
  $('price').addEventListener('input', (e) => { st.price = S.money(e.target.value); render(); });
  $('m').addEventListener('change', (e) => {
    if (e.target.id === 'exclWords') { st.exclusionWords = e.target.value; store.set('excl', st.exclusionWords); recalculateExclusions(); }
    else if (e.target.id === 'exclEnabled') { st.exclusionsEnabled = e.target.checked; store.set('exclOn', st.exclusionsEnabled); recalculateExclusions(); }
  });
  $('pcref').addEventListener('change', (e) => {
    st.pcref = base = e.target.value;
    chosen = true;
    store.set('pcref', st.pcref);
    restat();
    render();
  });
  $('m').addEventListener('click', (e) => {
    const b = e.target.closest('[data-bw]');
    if (b) { st.off = F.toggle(store.get('exclOff', []), b.dataset.bw); store.set('exclOff', st.off); recalculateExclusions(); }
    else if (e.target.closest('[data-tocons]') && VH.estimUI) VH.estimUI.search(st.q, st.price, 'console');
  });
  document.addEventListener('click', (e) => {
    const period = e.target.closest('[data-gh-days]');
    if (period) { historyDays = Number(period.dataset.ghDays) || 30; render(); return; }
    if (e.target.closest('[data-addstock]') && VH.stock) {
      const ok = Object.fromEntries(SOURCES.map((s) => [s.id, st.res[s.id] && st.res[s.id].stats]));
      let e = estNow(ok);
      if (e.est == null && VH.guide && isGame(st.q)) e = VH.guide.mix(e, VH.guide.find(st.q, st.pcref));
      VH.stock.openForm({ name: st.q.trim(), buy: st.price, est: e.est, mine: e.mine });
      return;
    }
    const h = e.target.closest('[data-h]');
    if (h) { $('q').value = st.q = h.dataset.h; run(false); return; }
    const ub = e.target.closest('[data-unblock]');
    if (ub) { showSrc(ub.dataset.unblock); return; }
    const rt = e.target.closest('[data-retry]');
    if (rt) { retry([rt.dataset.retry]); return; }
    if (e.target.closest('a')) return;
    const row = e.target.closest('[data-row]');
    if (row) { st.open = st.open === row.dataset.row ? null : row.dataset.row; render(); }
  });
  renderHist();
  // Partagé avec le mode Lot (lotapp.js).
  VH.core = { SOURCES, fetchSrc, eur, esc, store, pcref: () => st.pcref,
    search: (q) => { $('q').value = st.q = q; run(false); },
    // Accès direct au pont (onglet Recherche) : mêmes files d'attente et priorités que les autres (tag = onglet demandeur).
    vinted: (url, tag) => vintedCall(url, tag),
    page: (src, url, tag) => lane(src, (tab) => call('page', tab, url), tag),
    show: showSrc };
})();
