// estimapp — Prix › « Tout Vinted » : estimer n'importe quel article (photo, texte ou lien d'annonce Vinted).
// Les cotes de jeux (« cotes »), Mes cotes et le stock ne sont jamais modifiés ici : historique à part (« estH »).
// Rapidité : recherches Vinted gardées 10 min en mémoire (rien dans le stockage du téléphone), recherches élargies
// lancées ensemble, recherche sur le titre d'une annonce pendant que l'IA regarde les photos (premier prix plus tôt).
// Affichage : écran en zones, chacune redessinée seulement si son contenu change (photos et annonces comparables
// ne sont pas rechargées à chaque mise à jour, les volets ouverts restent ouverts).
// Mots-clés : setPm, start, searchAll, loadListing, vSearch, compute, render, put, correct, saveHist, relaunch,
// forSheet, sheetHtml, fromSheet, fromImages, fromUrl.
(() => {
  const E = VH.estim, A = VH.ai, V = VH.vparse, C = VH.core, L = VH.lot;
  const { eur, esc, store } = C;
  const $ = (id) => document.getElementById(id);
  const fold = VH.stats.fold, money = VH.stats.money;
  const st = { pm: store.get('pmode', 'jeux'), run: 0, busy: false, step: '', t0: 0, err: null, info: null, qs: [], used: [], items: [], ebay: null,
    res: null, thumbs: [], tiny: '', listing: null, price: money($('eprice').value), copied: false, key: null, game: null,
    early: '', aiNote: '', fix: false, open: {}, clear: false, sheet: null, sold: [], art: '', runs: {} };

  // ------------------------------------------------------------ Jeux vidéo / Tout Vinted
  function setPm(pm) {
    st.pm = pm === 'tout' ? 'tout' : 'jeux';
    store.set('pmode', st.pm);
    document.querySelectorAll('[data-pm]').forEach((b) => { b.classList.toggle('on', b.dataset.pm === st.pm); b.setAttribute('aria-pressed', String(b.dataset.pm === st.pm)); });
    $('oneG').hidden = st.pm !== 'jeux';
    $('oneT').hidden = st.pm !== 'tout';
    syncMain();
  }
  function syncMain() {
    const inOne = document.body.dataset.mode === 'one';
    $('m').hidden = !inOne || st.pm !== 'jeux';
    $('em').hidden = !inOne || st.pm !== 'tout';
  }
  (VH.modeHooks = VH.modeHooks || []).push(syncMain);

  // ------------------------------------------------------------ Vinted (avec petit cache en mémoire)
  const PER = 96;
  const vUrl = (q, order, page) => {
    const p = new URLSearchParams({ page: page || 1, per_page: PER, search_text: q, currency: 'EUR' });
    if (order) p.set('order', order);
    return `https://api.vinted.fr/svc-catalogue/items?${p}`;
  };
  // Tri « pertinence » refusé (400) alors que la même recherche passe sans tri : plus redemandé pendant la session
  // (une requête de moins à chaque recherche).
  let noRel = false;
  async function vFetch(q, tag, page) {
    let r = noRel ? null : await C.vinted(vUrl(q, 'relevance', page), tag);
    if (!r || r.status === 400) { // tri non accepté → tri par défaut
      const r2 = await C.vinted(vUrl(q, '', page), tag);
      if (r && r2.status === 200) noRel = true;
      r = r2;
    }
    if ([401, 403, 429].includes(r.status)) return { status: 'blocked', items: [] };
    if (r.status !== 200) return { status: 'error', why: r.why || `Vinted a répondu ${r.status}`, items: [] };
    let j = null;
    try { j = JSON.parse(r.body); } catch (_) {}
    if (!j) return { status: 'blocked', items: [] };
    const items = V.listItems(j);
    // page pleine (ou pagination qui annonce d'autres pages) : il y a d'autres annonces après celles-ci
    const raw = (j.items || (j.data && j.data.items) || []).length;
    const pg = j.pagination || (j.data && j.data.pagination) || null;
    const tp = pg ? Number(pg.total_pages) : NaN;
    const more = Number.isFinite(tp) && tp > 0 ? tp > (page || 1) : raw >= PER - 6;
    return { status: items.length ? 'ok' : 'empty', items, more, page: page || 1 };
  }
  const keyOf = (q) => fold(q).replace(/[^a-z0-9]+/g, ' ').trim();
  // Cache en mémoire seulement (jamais dans le stockage du téléphone) : n entrées, 10 minutes.
  // Une recherche identique déjà en cours est partagée au lieu d'être relancée ; erreurs et blocages ne sont pas gardés.
  const TTL = 10 * 60 * 1000;
  function memo(n) {
    const m = new Map();
    return {
      get(k) { const c = m.get(k); if (!c) return null; if (Date.now() - c.at > TTL) { m.delete(k); return null; } return c.p; },
      set(k, p) { m.delete(k); m.set(k, { at: Date.now(), p }); while (m.size > n) m.delete(m.keys().next().value); },
      del(k, p) { const c = m.get(k); if (c && (!p || c.p === p)) m.delete(k); },
      clear() { m.clear(); },
    };
  }
  const vCache = memo(16), lCache = memo(8);
  function vSearch(q, tag, page) {
    const k = keyOf(q) + (page > 1 ? ` #${page}` : '');
    const hit = vCache.get(k);
    if (hit) return hit;
    const p = vFetch(q, tag || 'one', page).then((r) => { if (r.status !== 'ok' && r.status !== 'empty') vCache.del(k, p); return r; },
      (e) => { vCache.del(k, p); return { status: 'error', why: String(e && e.message || e), items: [] }; });
    vCache.set(k, p);
    return p;
  }

  // Annonce Vinted (lien) : photos, marque, taille, état, prix total payé.
  // Le chemin d'API qui a marché la dernière fois est essayé en premier (« estDP » : 0 ou 1).
  async function fetchListing(u, id) {
    let d = null;
    const paths = [`/api/v2/items/${id}/details`, `/api/v2/items/${id}`];
    if (store.get('estDP', 0) === 1) paths.reverse();
    for (const path of paths) {
      const r = await C.vinted('https://www.vinted.fr' + path, 'one');
      if (r.status === 200) { try { d = V.itemDetail(JSON.parse(r.body)); } catch (_) {} }
      if (d) { const k = path.endsWith('/details') ? 0 : 1; if (store.get('estDP', 0) !== k) store.set('estDP', k); break; }
    }
    if (!d || !d.photos || !d.photos.length) {
      const p = await C.page('vintedp', u, 'one');
      const h = p.html ? V.itemFromHtml(p.html) : null;
      if (h) d = d ? { ...h, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length))) } : h;
    }
    return d ? withTotal(d, id, u) : null;
  }
  const withTotal = (d, id, u) => {
    const t = d.price ? V.total(d.price, d.fee, d.ship) : null;
    return { ...d, id: String(id), url: u, total: t ? t.total : null, shipKnown: t ? t.shipKnown : false };
  };
  const itemId = (u) => (/vinted\.[a-z.]+\/items\/(\d+)/i.exec(u || '') || [])[1] || null;
  function loadListing(u) {
    const id = itemId(u);
    if (!id) return Promise.resolve(null);
    const hit = lCache.get(id);
    if (hit) return hit;
    const p = fetchListing(u, id).then((l) => { if (!l) lCache.del(id, p); return l; }, () => { lCache.del(id, p); return null; });
    lCache.set(id, p);
    return p;
  }
  // Requête tirée d'une annonce : titre nettoyé + marque si elle n'y est pas (même texte que la fiche Recherche).
  const titleQuery = (title, brand) => [V.cleanTitle(title), brand && !fold(title).includes(fold(brand)) ? brand : ''].filter(Boolean).join(' ');

  // ------------------------------------------------------------ annonces disparues = probablement vendues (signal de vente réelle)
  // Stockage très léger (« es:seen », 30 Ko au plus, purge automatique) : pour chaque article recherché, les annonces
  // comparables vues (id, prix, date vue, rang dans la recherche). À la recherche suivante du même article (20 min après
  // au moins), une annonce vue qui n'apparaît plus dans aucune recherche = probablement vendue → liste « sold » donnée à estimate.
  // Pas comptée : annonce d'une requête pas relancée, ou vue loin dans une liste coupée (autres pages non lues : elle a pu descendre).
  // Annonce « disparue » qui revient : retirée de la liste.
  const SOLD = (() => {
    const SK = 'es:seen', SMAX = 30000, GAP = 20, DAY = 1440, NS = 80, NG = 30, NQ = 12;
    const load = () => { try { const o = JSON.parse(localStorage.getItem(SK) || 'null'); return o && o.v === 1 && o.a && typeof o.a === 'object' ? o : { v: 1, a: {} }; } catch (_) { return { v: 1, a: {} }; } };
    // purge : articles vus il y a plus de 30 jours, puis les plus anciens jusqu'à 30 Ko
    function save(o, nowM) {
      for (const [k, a] of Object.entries(o.a)) if (!a || nowM - (a.t || 0) > 30 * DAY) delete o.a[k];
      let txt = JSON.stringify(o);
      while (txt.length > SMAX) {
        const ks = Object.keys(o.a).sort((x, y) => o.a[x].t - o.a[y].t);
        if (!ks.length) break;
        delete o.a[ks[0]];
        txt = JSON.stringify(o);
      }
      try { localStorage.setItem(SK, txt); } catch (_) {}
    }
    const out = (g) => ({ id: g[0], price: g[1], title: g[2], brand: g[3], cond: g[4], at: g[5] * 6e4, goneAt: g[6] * 6e4 });
    const condK = (it) => { const c = E.itemCond(it); return c ? c.label : String(it.cond || ''); };
    function list(art, t) {
      const a = art && load().a[art];
      const nowM = Math.round((t || Date.now()) / 6e4);
      return a && Array.isArray(a.g) ? a.g.filter((g) => nowM - g[6] <= 60 * DAY).map(out) : [];
    }
    // runs : { clé de requête : { q, items (toutes pages lues, dans l'ordre), more (pages non lues) } } ; keep(it) : annonce comparable
    function update(art, runs, keep, t) {
      if (!art) return [];
      const nowM = Math.round((t || Date.now()) / 6e4);
      const o = load();
      const A = o.a[art] && o.a[art].s ? o.a[art] : { t: 0, q: [], s: {}, g: [] };
      const present = new Set();
      for (const r of Object.values(runs)) for (const it of r.items) present.add(String(it.id));
      // revenue : pas vendue
      A.g = A.g.filter((g) => !present.has(String(g[0])) && nowM - g[6] <= 60 * DAY);
      if (A.t && nowM - A.t >= GAP) {
        for (const [id, v] of Object.entries(A.s)) {
          if (present.has(id)) continue;
          const r = runs[A.q[v[3]]];
          if (!r || (r.more && v[2] >= r.items.length / 2)) continue;
          A.g.push([/^\d+$/.test(id) ? Number(id) : id, v[0], v[4], v[5], v[6], v[1], nowM]);
          delete A.s[id];
        }
      }
      // annonces vues maintenant (comparables seulement) : rang le meilleur, prix le plus récent, date de 1re vue gardée
      for (const [qk, r] of Object.entries(runs)) {
        let qi = A.q.indexOf(qk);
        if (qi < 0) { A.q.push(qk); qi = A.q.length - 1; }
        r.items.forEach((it, rank) => {
          if (it.id == null || !Number.isFinite(it.price)) return;
          let ok = false;
          try { ok = keep(it); } catch (_) {}
          if (!ok) return;
          const id = String(it.id), v = A.s[id];
          if (v && v[3] !== qi && runs[A.q[v[3]]] && v[2] <= rank) { v[0] = it.price; return; }
          A.s[id] = [it.price, v ? v[1] : nowM, rank, qi, String(it.title || '').slice(0, 40), String(it.brand || '').slice(0, 20), condK(it)];
        });
      }
      // limites : requêtes, annonces suivies (les mieux placées), disparues (les plus récentes)
      if (A.q.length > NQ) {
        const used = new Set(Object.keys(runs));
        const keepQ = A.q.filter((q) => used.has(q)).slice(-NQ);
        const remap = new Map(keepQ.map((q, i) => [A.q.indexOf(q), i]));
        for (const [id, v] of Object.entries(A.s)) { if (remap.has(v[3])) v[3] = remap.get(v[3]); else delete A.s[id]; }
        A.q = keepQ;
      }
      const ids = Object.keys(A.s);
      if (ids.length > NS) ids.sort((x, y) => A.s[x][2] - A.s[y][2] || A.s[y][1] - A.s[x][1]).slice(NS).forEach((id) => delete A.s[id]);
      A.g = A.g.slice(-NG);
      A.t = nowM;
      o.a[art] = A;
      save(o, nowM);
      return A.g.map(out);
    }
    return { list, update, key: SK };
  })();
  // Même article = mêmes mots dans la recherche principale (ordre et casse ignorés).
  const artKey = (q) => [...new Set(keyOf(q || '').split(' ').filter(Boolean))].sort().join(' ');
  const MINREL = (VH.stats && VH.stats.MIN_REL) || 0.5;
  const comparable = (it) => !!st.info && E.rel(st.info, it, false) >= MINREL;
  // Annonces lues pour une requête (toutes pages) : pour repérer celles qui disparaissent.
  function run(r, q) {
    if (!r || (r.status !== 'ok' && r.status !== 'empty')) return;
    const k = keyOf(q);
    const x = st.runs[k] || (st.runs[k] = { q, items: [], more: false, pages: [] });
    if (x.pages.includes(r.page || 1)) return;
    x.pages.push(r.page || 1);
    x.items = x.items.concat(r.items);
    // il reste des pages : seulement si la dernière page lue le dit
    if ((r.page || 1) >= Math.max(...x.pages)) x.more = !!r.more;
  }
  // Pages 2 et 3 : plus lues depuis la v41 (moins de requêtes vers Vinted, voir AGENTS.md). Une page = 96 annonces,
  // assez pour une estimation. MORE_PAGES = true remet l'ancien comportement.
  const MORE_PAGES = false;
  function morePages(r) {
    if (!MORE_PAGES || !r || r.status !== 'ok' || !r.more || !r.items.length || !st.info) return [];
    const good = r.items.filter((it) => { try { return comparable(it); } catch (_) { return false; } }).length / r.items.length;
    return good >= 0.85 ? [2, 3] : good >= 0.6 ? [2] : [];
  }

  // ------------------------------------------------------------ photos
  // Image réduite : max px de côté, JPEG qualité q.
  function shrink(img, max, q) {
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  }
  // Photo choisie → image pour l'IA (1024 px : assez pour un article et une étiquette, envoi léger sur réseau mobile),
  // + vignette d'affichage (200 px) et mini-vignette pour l'historique (72 px, ~2 Ko).
  function fileToSource(file) {
    return new Promise((ok, ko) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        try {
          const data = shrink(img, 1024, 0.8);
          ok({ type: 'base64', media_type: 'image/jpeg', data: data.split(',')[1], thumb: shrink(img, 200, 0.7), tiny: shrink(img, 72, 0.6) });
        } catch (e) { ko(e); } finally { URL.revokeObjectURL(url); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('image illisible')); };
      img.src = url;
    });
  }
  // Image venue d'ailleurs (extension, autre onglet) : vignettes faites après coup ; null si impossible (2 s au plus).
  const smallOf = (src, max, q) => new Promise((ok) => {
    if (!/^data:image\//.test(src || '')) { ok(null); return; }
    const img = new Image();
    const t = setTimeout(() => ok(null), 2000);
    img.onload = () => { clearTimeout(t); try { ok(shrink(img, max, q)); } catch (_) { ok(null); } };
    img.onerror = () => { clearTimeout(t); ok(null); };
    img.src = src;
  });

  // ------------------------------------------------------------ estimation
  const condSel = () => $('econd').value;
  // État visé : choisi à la main, sinon celui de l'annonce, sinon celui vu sur la photo.
  const etatOf = () => { const c = E.condOf(condSel()); return c ? c.label : (st.listing && st.listing.cond) || (st.info && st.info.etat) || ''; };
  const etatSrc = () => (condSel() ? '' : st.listing && st.listing.cond ? 'annonce' : st.info && st.info.etat && !st.info.typed ? 'photo' : '');
  // ------------------------------------------------------------ catégorie et mots interdits (filtres.js, v44)
  const F = VH.filtres, X = VH.exclusions;
  const offWords = () => store.get('exclOff', []);
  const catSel = () => $('ecat').value; // '' = automatique
  const catFor = (i, q) => catSel() || F.catOf(i, q || (i && (i.typed || i.recherche)) || '');
  const queryText = (i) => [i.typed || i.recherche, i.marque, i.modele].filter(Boolean).join(' ');
  // Annonces à comparer : bonne catégorie, sans mot interdit (ceux de base et « mes mots »). Aucune requête.
  function sift(items, i, my) {
    const k = catFor(i), list = F.words(k, queryText(i)), off = offWords();
    const r = F.clean(items, k, list, off, !!catSel() || k === 'console');
    const mine = my ? X.filter(r.items, my, true) : { items: r.items, removed: 0 };
    const strip = F.stripper(list, off);
    // Console cherchée sans précision : « Slim » et « Fat » comptent (pas « Pro », bien plus chère).
    const fat = k === 'console' && !/\b(slim|fat)\b/i.test(queryText(i));
    const title = (t) => { let s = strip ? strip(t) : t; if (fat) s = s.replace(/\b(slim|fat)\b/gi, ' '); return s; };
    return { k, list, removed: r.removed + mine.removed, items: strip || fat ? mine.items.map((x) => ({ ...x, t0: x.title, title: title(x.title) })) : mine.items };
  }
  // Catégorie choisie à la main et contraire au type deviné : le type est oublié.
  const infoFor = (i, k) => { const c = F.cat(k); const t = catSel() && i.type && E.typeOf(i.type); return t && c.types && !c.types.includes(t.k) ? { ...i, type: '' } : i; };
  function compute() {
    if (!st.info) return;
    const my = store.get('exclT', ''), S0 = sift(st.items, st.info, my);
    const some = (l) => (l && l.length ? sift(l, st.info, my).items : l);
    st.sift = S0;
    st.res = E.estimate({ ...infoFor(st.info, S0.k), etat: etatOf() }, S0.items, { exclude: st.listing && st.listing.id, ebay: some(st.ebay && st.ebay.items), sold: some(st.sold), calib: VH.calib && VH.calib.get(st.info) });
    if (st.res && st.res.comps) for (const c of st.res.comps) if (c.t0) c.title = c.t0;
  }
  function exclHtml() {
    if (!st.res || !st.sift) return '';
    const s = st.sift, off = offWords(), my = store.get('exclT', '');
    const all = [...my.split(',').map((x) => x.trim()).filter(Boolean), ...F.active(s.list, off).map((w) => w.label)];
    return `<details data-ed="excl"><summary>Mots exclus <small>${esc(all.slice(0, 3).join(', '))}${all.length > 3 ? ` +${all.length - 3}` : ''}${s.removed ? ` · ${s.removed} écartée${s.removed > 1 ? 's' : ''}` : ''}</small></summary>
      <div class="p">Mots de base pour « ${esc(F.cat(s.k).l)} ». Touche × pour en garder un.</div>
      ${F.panel(s.list, off, F.count(s.list, st.items))}
      <input id="exclT" type="text" value="${esc(my)}" placeholder="Mes mots, séparés par des virgules" aria-label="Mes mots à exclure, séparés par des virgules"></details>`;
  }
  // Nom affiché : marque + modèle ; sans marque ni modèle, la recherche complète (« Pull jacquard nordique homme »), pas juste « pull ».
  const cap = (x) => (x ? x[0].toUpperCase() + x.slice(1) : '');
  const label = (i) => (!i ? '' : i.marque || i.modele ? [i.marque, i.modele || i.type].filter(Boolean).join(' ') : cap(i.recherche || i.typed || i.type || ''));
  // Titre d'annonce : celui proposé par l'IA, sinon fabriqué (type, marque, modèle, genre, taille, couleur).
  const titleOf = (i) => (!i ? '' : i.titre || [cap(i.type), i.marque, i.modele || (i.type ? '' : i.typed || i.recherche), i.genre, i.taille && `taille ${i.taille}`, i.couleur]
    .filter(Boolean).join(' ').replace(/\s+/g, ' ').trim() || label(i));
  const isGameInfo = (i, q) => /jeu|console/.test(fold(i && i.categorie)) || L.platformOf(q || '').length > 0;
  // Texte tapé (ou titre d'annonce) → article, marque prise parmi les annonces trouvées, ou celle de l'annonce.
  const fromText = (typed, items) => {
    const i = { ...E.parseQuery(typed, items), typed };
    if (st.listing && st.listing.brand) i.marque = st.listing.brand;
    return i;
  };
  // Requêtes : le texte tapé d'abord (s'il y en a un), puis celles de l'estimateur, de la plus précise à la plus large.
  // 4 au plus : la 1re donne le premier prix, les autres partent ensemble s'il manque des annonces.
  // Texte tapé : la recherche part nettoyée (sans taille, couleur ni état) grâce au dictionnaire des marques.
  // Console : « console PS4 » d'abord, sinon Vinted renvoie surtout des jeux PS4.
  const queriesOf = (i) => {
    const b = E.searchQueries(i, i.typed || ''), q = (b.length ? b : i.typed ? [i.typed] : []).slice(0, 4);
    return q.length && catFor(i) === 'console' && !/console/i.test(q[0]) ? [`console ${q[0]}`, ...q].slice(0, 4) : q;
  };

  function reset() {
    st.err = null; st.info = null; st.items = []; st.ebay = null; st.res = null; st.thumbs = []; st.tiny = ''; st.listing = null; st.copied = false;
    st.key = null; st.game = null; st.qs = []; st.used = []; st.early = ''; st.aiNote = ''; st.fix = false; st.clear = false; st.sold = []; st.art = ''; st.runs = {};
  }
  const step = (t) => { st.step = t; st.t0 = Date.now(); render(); };
  // Étape en cours : secondes écoulées, et un conseil si l'IA est lente (sans tout redessiner).
  setInterval(() => {
    const el = document.getElementById('esec');
    if (!el || !st.busy) return;
    const n = Math.round((Date.now() - st.t0) / 1000);
    el.textContent = n >= 2 ? ` ${n} s` : '';
    const tip = document.getElementById('etip');
    if (tip) tip.hidden = !(n >= 15 && /photo/i.test(st.step));
  }, 1000);
  // Prix venu d'une annonce : effacé quand on estime autre chose (sinon le verdict d'un autre article utiliserait ce prix).
  let listPrice = null;
  const setPrice = (v, fromListing) => { st.price = Number.isFinite(v) ? v : null; $('eprice').value = st.price != null ? String(st.price).replace('.', ',') : ''; listPrice = fromListing ? st.price : null; };

  // kind : 'text' (nom tapé), 'url' (lien d'annonce Vinted), 'photos' ({ sources }),
  //        'info' ({ info, thumbs, tiny, listing } : article corrigé ou relancé depuis l'historique, sans IA).
  async function start(kind, payload) {
    const my = ++st.run;
    const alive = () => my === st.run;
    reset();
    st.busy = true;
    if (kind !== 'url' && !(kind === 'info' && payload.listing) && listPrice != null && st.price === listPrice) setPrice(null);
    try { window.scrollTo(0, 0); } catch (_) {}
    try {
      let sources = null, context = '', typed = '', aiDone = false;
      const extra = [];
      if (kind === 'url') {
        step('Lecture de l\'annonce Vinted…');
        const l = await loadListing(payload);
        if (!alive()) return;
        if (!l) { st.err = { msg: 'Annonce introuvable, ou Vinted bloque. Ouvre Vinted une fois, puis réessaie.', vinted: true, retry: () => start(kind, payload) }; return; }
        st.listing = l;
        st.thumbs = (l.photos || []).slice(0, 4);
        st.tiny = st.thumbs[0] || '';
        if (l.total != null) setPrice(l.total, true);
        context = [l.title, l.brand && `Marque : ${l.brand}`, l.size && `Taille : ${l.size}`, l.cond && `État : ${l.cond}`, l.description].filter(Boolean).join('\n');
        typed = titleQuery(l.title, l.brand);
        if (A.key() && st.thumbs.length) {
          sources = st.thumbs.slice(0, 3).map((url) => ({ type: 'url', url }));
          // Recherche sur le titre tout de suite : si elle revient avant l'IA, une première estimation s'affiche.
          if (typed.length >= 2) {
            extra.push(typed);
            vSearch(typed).then((r) => {
              if (!alive() || aiDone || st.info || r.status !== 'ok') return;
              st.items = r.items; st.used = [typed];
              st.info = fromText(typed, st.items); st.early = 'titre';
              compute(); render();
            });
          }
        }
      } else if (kind === 'photos') {
        sources = payload.sources;
        st.thumbs = sources.map((s) => s.thumb || (s.type === 'url' ? s.url : s.data ? `data:${s.media_type};base64,${s.data}` : '')).filter(Boolean);
        st.tiny = (sources[0] && sources[0].tiny) || (/^https?:/.test(st.thumbs[0] || '') ? st.thumbs[0] : '');
        if (!sources[0] || !sources[0].thumb) lighten(my);
      } else if (kind === 'info') {
        st.info = { ...payload.info };
        st.thumbs = payload.thumbs || []; st.tiny = payload.tiny || ''; st.listing = payload.listing || null;
        $('eq').value = st.info.typed || st.info.recherche || label(st.info);
      } else typed = String(payload || '').trim();

      if (sources) {
        if (!A.key()) { st.key = () => start(kind, payload); return; }
        step('Reconnaissance de l\'article sur la photo…');
        const r = await A.identifyItem(sources.map(({ thumb, tiny, ...s }) => s), context);
        aiDone = true;
        if (!alive()) return;
        st.info = null; st.early = '';
        if (r.ok) {
          st.info = { ...r.item };
          if (st.listing) { if (st.listing.brand) st.info.marque = st.listing.brand; if (st.listing.cond) st.info.etat = st.listing.cond; if (!st.info.taille && st.listing.size) st.info.taille = st.listing.size; }
          $('eq').value = st.info.recherche || label(st.info);
          // capture d'écran d'annonce : le prix affiché sert de prix d'achat s'il n'y en a pas
          if (!st.listing && st.info.prix_vu > 0 && !$('eprice').value.trim()) { $('eprice').value = String(st.info.prix_vu).replace('.', ','); st.price = st.info.prix_vu; }
        } else if (r.why === 'nokey') { st.key = () => start(kind, payload); return; }
        else if (st.listing) st.aiNote = String(r.why || 'erreur').replace(/\.$/, ''); // l'IA a échoué : on part du titre
        else { st.err = { msg: `${r.why}.`.replace(/\.\.$/, '.'), detail: r.detail, retry: () => start(kind, payload) }; return; }
      }
      await searchAll(typed, alive, extra);
    } finally {
      if (alive()) { st.busy = false; render(); }
    }
  }

  // Recherches Vinted : la première (et celles déjà lancées, ex. le titre de l'annonce) → premier prix affiché ;
  // s'il manque des annonces du même article, toutes les recherches plus larges partent ensemble.
  async function searchAll(typed, alive, extra) {
    let qs = st.info ? queriesOf(st.info) : typed ? queriesOf({ ...E.parseQuery(typed, []), typed }) : [];
    if (!qs.length) { st.err = { msg: 'Rien à chercher : tape le nom de l\'article.' }; return; }
    if (isGameInfo(st.info, st.info ? `${st.info.modele} ${st.info.type}` : typed)) st.game = st.info ? `${st.info.modele || st.info.recherche} ${st.info.type}`.trim() : typed;
    // eBay vendus en parallèle (prix réellement payés) : l'estimation s'affiche sans l'attendre.
    const ebP = C.fetchSrc(C.SOURCES.find((s) => s.id === 'ebay'), qs[0], false, 'one').catch(() => null);
    const firsts = [qs[0], ...(extra || []).filter((q) => keyOf(q) !== keyOf(qs[0]))];
    if (!st.res) step('Recherche des annonces comparables sur Vinted…'); else st.step = 'Recherche des annonces comparables sur Vinted…';
    const rs = await Promise.all(firsts.map((q) => vSearch(q)));
    if (!alive()) return;
    if (!rs.some((r) => r.status === 'ok' || r.status === 'empty')) {
      const r1 = rs[0];
      // Réessayer : même article, sans refaire l'analyse de la photo (texte tapé ou annonce : même départ).
      const snap = st.info && !st.info.typed ? { info: st.info, thumbs: st.thumbs, tiny: st.tiny, listing: st.listing } : null;
      st.res = null; st.early = '';
      if (!snap) st.info = null;
      st.err = { msg: r1.status === 'blocked' ? 'Vinted bloque la recherche. Ouvre Vinted une fois pour passer la vérification, puis réessaie.' : `La recherche Vinted a échoué : ${r1.why}.`, vinted: r1.status === 'blocked', retry: () => (snap ? go0('info', snap) : lastStart && lastStart()) };
      return;
    }
    st.items = []; st.used = []; st.runs = {};
    rs.forEach((r, k) => add(r, firsts[k]));
    if (!st.info) { st.info = fromText(typed, st.items); qs = queriesOf(st.info); }
    st.qs = qs; st.early = '';
    // ventes repérées lors des recherches précédentes du même article
    st.art = artKey(qs[0]);
    st.sold = SOLD.list(st.art);
    compute(); render();
    const rest = qs.slice(1).filter((q) => !st.used.some((u) => keyOf(u) === keyOf(q)));
    const jobs = [];
    // plus d'annonces du même article : pages suivantes de la 1re recherche, en parallèle des recherches élargies
    const p0 = firsts[0];
    for (const pg of morePages(rs[0])) jobs.push(vSearch(p0, '', pg).then((r) => { if (!alive()) return; addPage(r, p0); compute(); render(); }));
    // Recherche élargie : une seule (la plus proche) au lieu de toutes, et seulement s'il manque des annonces.
    if (st.res && st.res.n < 12 && rest.length) jobs.push(...rest.slice(0, 1).map((q) => vSearch(q).then((r) => { if (!alive()) return; add(r, q); compute(); render(); })));
    if (jobs.length) {
      step(st.res && st.res.n < 12 && rest.length ? 'Recherche élargie sur Vinted…' : 'Plus d\'annonces sur Vinted…');
      await Promise.all(jobs);
      if (!alive()) return;
    }
    // annonces disparues depuis la dernière recherche du même article = probablement vendues
    st.sold = SOLD.update(st.art, st.runs, comparable, Date.now());
    compute();
    st.busy = false;
    saveHist();
    render();
    const eb = await ebP;
    if (!alive()) return;
    st.ebay = eb ? { status: eb.status, items: eb.status === 'ok' ? eb.items : [] } : { status: 'error', items: [] };
    compute();
    saveHist();
  }
  function add(r, q) { st.used.push(q); run(r, q); if (r.status === 'ok') st.items = st.items.concat(r.items); }
  // page suivante d'une recherche déjà faite : annonces ajoutées, sans compter une recherche de plus
  function addPage(r, q) { run(r, q); if (r.status === 'ok') st.items = st.items.concat(r.items); }

  // Correction à la main (marque, modèle, type) : nouvelle recherche, même photo, pas de nouvelle analyse IA.
  function correct(f) {
    const old = st.info || {};
    const nu = { marque: String(f.marque || '').trim(), modele: String(f.modele || '').trim(), type: String(f.type || '').trim() };
    if (!nu.marque && !nu.modele && !nu.type) return false;
    const info = { ...old, ...nu, confiance: '', corrige: true };
    delete info.typed;
    // Sans modèle : les mots de style de la recherche d'avant sont gardés (« jacquard nordique »).
    let style = [];
    if (!nu.modele) {
      const skip = new Set([old.marque, old.modele, nu.marque, nu.type, old.type].join(' ').split(/\s+/).map(keyOf).filter(Boolean));
      style = String(E.parseQuery(old.recherche || old.typed || '', []).modele || '').split(/\s+/).filter((w) => w.length > 2 && !skip.has(keyOf(w)));
    }
    info.recherche = [nu.marque, nu.modele || nu.type, ...style].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    go0('info', { info, thumbs: st.thumbs, tiny: st.tiny, listing: st.listing });
    return true;
  }
  // Départ d'une estimation, gardé pour « Réessayer ».
  let lastStart = null;
  const go0 = (kind, payload) => { lastStart = () => start(kind, payload); return start(kind, payload); };

  // ------------------------------------------------------------ historique (à part des cotes de jeux)
  // Entrée : { at, q, label, est, etat, bm (achat max), buy, url, lt (titre annonce), th (vignette), i (article) }.
  // Vignette : lien de la photo d'annonce, ou mini-image (2 à 2,6 Ko) pour les 5 plus récentes seulement. 15 entrées au plus
  // (moins de 20 Ko en tout, pour ne jamais mettre en danger les cotes dans le stockage du téléphone).
  const HKEYS = ['categorie', 'marque', 'modele', 'type', 'genre', 'taille', 'couleur', 'etat', 'recherche', 'titre', 'typed', 'corrige'];
  function saveHist() {
    if (!st.res || st.res.est == null || !st.info) return;
    const i = st.info;
    const q = i.typed || i.recherche || label(i);
    const url = (st.listing && st.listing.url) || '';
    const h = store.get('estH', []).filter((x) => !(keyOf(x.q) === keyOf(q) && (x.url || '') === url));
    const keep = {};
    for (const k of HKEYS) if (i[k]) keep[k] = i[k];
    const c0 = st.res.comps && st.res.comps[0];
    const th = st.tiny || (/^https?:/.test(st.thumbs[0] || '') ? st.thumbs[0] : '') || (c0 && /^https?:/.test(c0.img || '') ? c0.img : '');
    h.unshift({ at: Date.now(), q, label: label(i) || q, est: st.res.est, etat: etatOf(), bm: st.res.buyMax ?? undefined, buy: st.price ?? undefined,
      url: url || undefined, lt: st.listing ? st.listing.title : undefined, th: th || undefined, c: catSel() || undefined, i: keep });
    let nd = 0;
    for (const x of h) if (x.th && /^data:/.test(x.th) && ++nd > 5) delete x.th;
    store.set('estH', h.slice(0, 15));
  }
  // Relancer une estimation de l'historique en un geste : même article, même état, même prix d'achat, sans IA.
  function relaunch(x) {
    const c = E.condOf(x.etat);
    $('econd').value = c ? c.k : '';
    $('ecat').value = x.c || '';
    setPrice(Number.isFinite(x.buy) ? x.buy : null);
    if (x.i && Object.keys(x.i).length) {
      const id = itemId(x.url);
      go0('info', { info: x.i, thumbs: x.th ? [x.th] : [], tiny: x.th || '', listing: x.url ? { id, url: x.url, title: x.lt || x.label, total: Number.isFinite(x.buy) ? x.buy : null, shipKnown: false } : null });
    } else { $('eq').value = x.q; go0('text', x.q); }
  }

  // ------------------------------------------------------------ rendu
  // Zones fixes de #em (voir index.html) : chacune n'est redessinée que si son HTML change.
  const Z = {};
  ['eTop', 'eId', 'eTh', 'eNm', 'eFix', 'eSum', 'eCond', 'eComps', 'eCalc', 'eExcl', 'eOther', 'eHome', 'eLive'].forEach((id) => { Z[id] = $(id); });
  function put(id, html) {
    const el = Z[id];
    if (el._h === html) return;
    el._h = html;
    el.innerHTML = html;
    el.hidden = !html;
    el.querySelectorAll('details[data-ed]').forEach((d) => { d.open = !!st.open[d.dataset.ed]; });
  }
  const tr = (l, v, note, cls) => `<div class="trow"><span>${l}${note ? ` <small class="mu">${note}</small>` : ''}</span><b${cls ? ` class="${cls}"` : ''}>${v}</b></div>`;
  const pmoney = (v) => (v != null ? eur(v) : '—');
  const CONF = { 'élevée': 'affaire', moyenne: 'ok', faible: 'cher' };
  const spin = '<span class="spin" aria-hidden="true">↻</span>';

  function topHtml() {
    let h = '';
    if (st.game && catFor(st.info, st.game) !== 'console') h += `<div class="sform"><div class="p" style="margin:0">C'est un jeu vidéo ou une console : la cote « Jeux vidéo » est plus précise (bonne console, complet ou sans boîte).</div><button class="btn g" data-egame="1">Coter « ${esc(st.game)} » en jeu vidéo</button></div>`;
    if (st.key) {
      h += `<div class="sform"><div class="l" style="margin:0">Clé IA pour lire les photos</div>
        <div class="p" style="font-size:14px">Gemini, gratuite (aistudio.google.com, « Get API key », commence par AIza ou AQ.), ou Claude, payante (platform.claude.com, commence par sk-ant-). C'est la même clé que pour les lots.</div>
        <div class="row"><input id="ekey" type="password" autocomplete="off" placeholder="Clé API" aria-label="Clé API"><button class="btn" data-ekey="1">Enregistrer</button></div></div>`;
    }
    if (st.busy && !st.res) {
      h += `<div class="ewait">${spin}<span class="ews">${esc(st.step)}<span id="esec"></span></span><button class="btn g" data-ecancel="1">Annuler</button></div>
      <div class="hint" id="etip" hidden>L'IA met du temps (réseau faible ou serveur chargé). Tu peux aussi taper le nom de l'article en haut et toucher Estimer.</div>`;
    }
    if (st.err) h += `<div class="hint">${esc(st.err.msg)}</div>${st.err.detail ? `<div class="p mu" style="font-size:13px">Détail : ${esc(st.err.detail)}</div>` : ''}<div class="row">${st.err.vinted ? '<button class="btn g wide" data-eshow="vinted">Ouvrir Vinted</button>' : ''}${st.err.retry ? '<button class="btn wide" data-eretry="1">Réessayer</button>' : ''}</div>`;
    return h;
  }
  function thumbsHtml() {
    const s = st.thumbs[0];
    if (!s) return '';
    return `<img src="${esc(s)}" alt="Photo de l'article" decoding="async">${st.thumbs.length > 1 ? `<span class="ethn">+${st.thumbs.length - 1}</span>` : ''}`;
  }
  function nameHtml() {
    const i = st.info, l = st.listing;
    if (!i && !l) return '';
    let h = '';
    if (i && i.corrige) h += '<div class="ekick">Article corrigé par toi</div>';
    else if (i && !i.typed) h += `<div class="ekick">Article reconnu sur la photo${i.confiance && !/haute/.test(i.confiance) ? `, identification ${esc(i.confiance)}` : ''}</div>`;
    h += `<div class="einame">${esc(i ? label(i) || i.recherche : V.cleanTitle(l.title))}</div>`;
    if (i) {
      const facts = [!i.marque && !i.typed ? 'marque non reconnue' : '', i.type, i.genre, i.taille && `taille ${i.taille}`, i.couleur, i.matiere].filter(Boolean).join(', ');
      if (facts) h += `<div class="p">${esc(facts)}</div>`;
      if (i.defauts && !i.typed) h += `<div class="p">Défauts vus : ${esc(i.defauts)}</div>`;
      if (i.capacite) h += `<div class="p">Capacité : ${esc(i.capacite)}</div>`;
      if (i.copie && !i.typed) h += `<div class="p"><b>Indices de copie : ${esc(i.copie)}.</b> Vérifie l'authenticité avant d'acheter.</div>`;
    }
    if (l) {
      h += `<div class="p">Annonce : ${l.url ? `<a href="${esc(l.url)}">${esc(l.title || 'voir sur Vinted')}</a>` : esc(l.title)}${l.total != null ? `, ${eur(l.total)} au total` : ''}</div>`;
    }
    if (st.aiNote) h += `<div class="p">Photos non analysées (${esc(st.aiNote)}) : estimation d'après le titre.</div>`;
    return `<div class="enmt">${h}</div>${i ? `<button class="btn g efixb${st.fix ? ' on' : ''}" data-efix="1" aria-expanded="${st.fix}" aria-controls="eFix">Corriger</button>` : ''}`;
  }
  function fixHtml() {
    const i = st.info;
    if (!st.fix || !i) return '';
    return `<form class="sform efix" id="efform" autocomplete="off">
      <div class="l" style="margin:0">Corriger l'article</div>
      <label class="ef"><span>Marque</span><input id="efm" value="${esc(i.marque || '')}" placeholder="ex. Nike, Zara (vide si aucune)"></label>
      <label class="ef"><span>Modèle</span><input id="efo" value="${esc(i.modele || '')}" placeholder="ex. Air Max 90 (vide si aucun)"></label>
      <label class="ef"><span>Type</span><input id="eft" value="${esc(i.type || '')}" placeholder="ex. baskets, robe, sac à main"></label>
      <div class="row"><button class="btn wide">Relancer la recherche</button><button class="btn g" type="button" data-efix="1">Annuler</button></div>
      <div class="p mu" style="font-size:13px">${st.thumbs.length ? 'La photo est gardée : pas de nouvelle analyse. ' : ''}L'état se change sous le prix, sans nouvelle recherche.</div>
    </form>`;
  }
  const SHORT = { nwt: 'Neuf étiq.', nwot: 'Neuf', tbe: 'Très bon', be: 'Bon', sat: 'Satisf.' };
  function condHtml() {
    const cur = E.condOf(etatOf());
    const src = etatSrc();
    const lab = cur ? `État : ${esc(cur.label.toLowerCase())}${src === 'photo' ? ' (vu sur la photo)' : src === 'annonce' ? ' (celui de l\'annonce)' : ''}` : 'État : choisis-le pour un prix plus juste';
    return `<div class="ecl" id="eclab">${lab}</div><div class="econd" role="group" aria-labelledby="eclab">${E.COND.map((c) => {
      const on = !!cur && cur.k === c.k;
      return `<button class="chip${on ? ' on' : ''}" data-ec="${c.k}" aria-pressed="${on}" aria-label="${esc(c.label)}">${esc(SHORT[c.k] || c.label)}</button>`;
    }).join('')}</div>`;
  }
  // Verdict achat-revente (même règle partout : estim.verdict, achat max).
  function verdictHtml(v, e, costTxt) {
    if (!v) return '';
    return `<div class="ever ${v.cls}"><span class="vd ${v.cls}">${v.label}</span><b class="eg ${v.gain > 0 ? 'gain' : 'perte'}">${v.gain > 0 ? '+' : ''}${eur(v.gain)}</b>
      <div class="p">${costTxt}, revente ${eur(e.est)}${e.buyMax != null ? `, achat max ${eur(e.buyMax)}` : ''}. ${v.gainQuick > 0 ? '+' : ''}${eur(v.gainQuick)} en vente rapide.</div></div>`;
  }
  function kpiHtml(e) {
    const k = (l, v, s) => `<div><span>${l}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
    const fav = e.favAvg != null ? String(e.favAvg).replace('.', ',') : '';
    return `<div class="ekpi">${k('Prix d\'achat max', e.buyMax != null ? eur(e.buyMax) : '—', e.buyMax != null ? 'marge comprise' : 'trop bas pour revendre')}${k('Vente rapide', pmoney(e.quick), 'bas du marché')}${e.demand ? k('Demande', esc(e.demand), `${fav} favoris/annonce`) : k('Vente patiente', pmoney(e.patient), 'prix médian')}</div>`;
  }
  function statusHtml() {
    if (st.busy && st.early) return `<div class="estat">${spin}<span>L'IA regarde les photos pour affiner ce prix…<span id="esec"></span></span><button class="btn g" data-ecancel="1">Garder ce prix</button></div>`;
    if (st.busy) return `<div class="estat">${spin}<span>${esc(st.step)}</span></div>`;
    if (st.early) return '<div class="p">Estimation d\'après le titre de l\'annonce (photos non analysées).</div>';
    if (st.ebay == null && st.res && st.res.est != null) return `<div class="estat">${spin}<span>Lecture des ventes eBay…</span></div>`;
    return '';
  }
  function sumHtml() {
    const e = st.res, i = st.info;
    if (!e) return '';
    if (e.est == null) {
      return `<div class="cote esum"><div class="hint">${e.n ? `Seulement ${e.n} annonce${e.n > 1 ? 's' : ''} du même article sur Vinted : pas assez pour donner un prix.` : 'Aucune annonce du même article sur Vinted.'} Touche « Corriger » pour changer la marque, le modèle ou le type, ou raccourcis le nom en haut.</div>${statusHtml()}</div>`;
    }
    const cost = st.price;
    const v = E.verdict(cost, e);
    const costTxt = st.listing && st.listing.total != null && cost === st.listing.total ? `Coût de l'annonce ${eur(cost)} (${st.listing.shipKnown ? 'avec protection et port' : 'avec protection, hors port'})` : `Prix d'achat ${eur(cost)}`;
    return `<div class="cote esum">
      <div class="l">Prix conseillé sur Vinted${st.early ? ' <small>(titre de l\'annonce)</small>' : ''}</div>
      <div class="v">${eur(e.est)}</div>
      <div class="econf">${e.conf ? `<span class="vd ${CONF[e.conf]}">Confiance ${e.conf}</span>` : ''}<small>${e.n} annonce${e.n > 1 ? 's' : ''} comparable${e.n > 1 ? 's' : ''}</small></div>
      ${statusHtml()}
      ${v ? verdictHtml(v, e, costTxt) : ''}
      ${kpiHtml(e)}
      ${condHtml()}
      <div class="row eact"><button class="btn g wide" data-estock="1">Ajouter au stock</button><button class="btn g wide" data-ecopy="1">${st.copied ? 'Titre copié' : 'Copier le titre'}</button></div>
      <div class="p etit">Titre d'annonce proposé : <b>${esc(titleOf(i))}</b></div>
    </div>`;
  }
  const cardHtml = (c) => `<button class="vcard" data-eit="${esc(c.id)}">
      <span class="vimg">${c.img ? `<img src="${esc(c.img)}" alt="" loading="lazy" decoding="async">` : ''}${c.fav != null ? `<span class="vfav">♥ ${c.fav}</span>` : ''}</span>
      <span class="vt">${esc(c.title)}</span>
      <span class="vmeta">${esc([c.brand, c.size, c.cond].filter(Boolean).join(', '))}</span>
      <span class="vp">${eur(c.price)}</span>
    </button>`;
  function compsHtml() {
    const e = st.res;
    if (!e || !e.comps.length) return '';
    const search = `https://www.vinted.fr/catalog?search_text=${encodeURIComponent(st.qs[0] || label(st.info))}`;
    return `<details data-ed="comps"><summary>Annonces comparables <small>${Math.min(12, e.comps.length)}</small></summary>
      <div class="vgrid">${e.comps.slice(0, 12).map(cardHtml).join('')}</div>
      <a class="btn g wide elink" href="${esc(search)}">Voir la recherche sur Vinted</a></details>`;
  }
  function byCondHtml() {
    const e = st.res;
    if (!e || e.est == null || e.byCond.length < 2) return '';
    return `<details data-ed="cond"><summary>Prix demandés selon l'état</summary><div class="tot">${e.byCond.map((c) => tr(c.label, eur(c.med), `${c.n} annonces`)).join('')}</div></details>`;
  }
  function calcHtml() {
    const e = st.res;
    if (!e || e.est == null) return '';
    const ebay = st.ebay;
    const ebayRow = ebay == null ? (st.busy ? '' : tr('eBay vendus', spin, 'en cours'))
      : e.ebay ? tr('eBay vendus', eur(e.ebay.med), `${e.ebay.n} ventes`)
      : ebay.status === 'login' ? tr('eBay vendus', '<button class="mini g" data-eshow="ebay">Se connecter</button>', 'connexion requise')
      : ebay.status === 'blocked' ? tr('eBay vendus', '<button class="mini g" data-eshow="ebay">Débloquer</button>', 'vérification')
      : '';
    const flags = e.flags.length ? `. ${esc(e.flags.join(', ')).replace(/^./, (c) => c.toUpperCase())}` : '';
    return `<details data-ed="calc"><summary>Détails du calcul</summary>
      <div class="tot">${tr('Vente rapide', pmoney(e.quick), 'au prix des moins chères')}${tr('Vente patiente', pmoney(e.patient), 'au prix médian')}${e.demand ? tr('Demande', esc(e.demand), `${String(e.favAvg).replace('.', ',')} favoris en moyenne`) : ''}${ebayRow}</div>
      <div class="p">D'après les ${esc(e.basis)}${flags}.</div>
      ${e.conf ? `<div class="p">Confiance ${e.conf} : ${esc(e.confWhy.join(', '))}.</div>` : ''}
      ${st.used.length ? `<div class="p">Recherché sur Vinted : ${st.used.map((q) => `« ${esc(q)} »`).join(', ')}.</div>` : ''}
    </details>`;
  }
  function otherHtml() {
    const i = st.info;
    if (!i || !i.autres || !i.autres.length || !st.res) return '';
    return `<div class="eoth"><span class="p mu">Aussi sur la photo :</span>${i.autres.map((a) => `<button class="chip" data-eq="${esc(a)}">${esc(a)}</button>`).join('')}</div>`;
  }
  const ago = (t) => {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 60) return m < 2 ? 'à l\'instant' : `il y a ${m} min`;
    if (m < 1440) return `il y a ${Math.round(m / 60)} h`;
    return new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };
  function histRows(h) {
    return h.map((x, k) => {
      const kind = x.url ? 'annonce' : x.i && x.i.typed ? '' : x.i ? 'photo' : '';
      const gain = Number.isFinite(x.buy) && Number.isFinite(x.est) ? Math.round((x.est - x.buy) * 100) / 100 : null;
      const note = [kind, x.etat && String(x.etat).toLowerCase(), Number.isFinite(x.buy) ? `payé ${eur(x.buy)}${gain != null ? ` (${gain >= 0 ? '+' : ''}${eur(gain)})` : ''}` : '', x.at && ago(x.at)].filter(Boolean).join(' · ');
      // Texte tapé : le texte entier (« Nike Air Max 90 blanche 42 »), sinon marque + modèle.
      const name = x.i && x.i.typed ? x.q : x.label || x.q;
      return `<button class="ehr" data-eh="${k}"><span class="ehi">${x.th ? `<img src="${esc(x.th)}" alt="" loading="lazy" decoding="async">` : ''}</span><span class="ehx"><b>${esc(name)}</b>${note ? `<small>${esc(note)}</small>` : ''}</span><b class="ehp">${eur(x.est)}</b></button>`;
    }).join('');
  }
  function homeHtml() {
    const h = store.get('estH', []);
    const clr = h.length ? `<button class="linkb eclr" data-ehclear="1">${st.clear ? 'Toucher encore pour tout effacer' : 'Effacer l\'historique'}</button>` : '';
    if (st.busy || st.err || st.key || st.info || st.res) {
      if (!st.res || st.busy || !h.length) return '';
      return `<details data-ed="hist"><summary>Dernières estimations <small>${h.length}</small></summary><div class="ehl">${histRows(h.slice(0, 15))}</div>${clr}</details>`;
    }
    return `<div class="hint">Prends l'article en photo, tape son nom ou colle un lien Vinted.</div>
      ${h.length ? `<div class="tot ehome"><div class="l">Dernières estimations <small class="mu">(touche pour relancer)</small></div><div class="ehl">${histRows(h.slice(0, 15))}</div>${clr}</div>` : ''}`;
  }
  function liveText() {
    if (st.err) return st.err.msg;
    if (st.res && st.res.est != null && !st.busy) { const v = E.verdict(st.price, st.res); return `Prix conseillé ${eur(st.res.est)}${v ? `, ${v.label}` : ''}.`; }
    return st.busy ? st.step : '';
  }
  function render() {
    put('eTop', topHtml());
    put('eTh', thumbsHtml());
    put('eNm', nameHtml());
    Z.eId.hidden = !Z.eNm._h && !Z.eTh._h;
    put('eFix', fixHtml());
    put('eSum', sumHtml());
    put('eCond', byCondHtml());
    put('eComps', compsHtml());
    put('eCalc', calcHtml());
    put('eExcl', exclHtml());
    put('eOther', otherHtml());
    put('eHome', homeHtml());
    const lt = liveText();
    if (Z.eLive.textContent !== lt) Z.eLive.textContent = lt;
  }
  // Vignettes allégées pour des images venues d'ailleurs (extension) : 200 px au lieu de l'image entière.
  async function lighten(my) {
    const big = st.thumbs.slice();
    const small = await Promise.all(big.map((s) => smallOf(s, 200, 0.7)));
    if (my !== st.run) return;
    if (small.every(Boolean)) { st.thumbs = small; render(); }
    if (!st.tiny && big[0]) { const t = await smallOf(big[0], 72, 0.6); if (t && my === st.run) st.tiny = t; }
  }

  // ------------------------------------------------------------ fiche d'annonce (onglet Recherche) : objet hors jeu vidéo
  // Même moteur et même cache que l'écran Prix. → format attendu par vsearch (e.est, e.basis, e.conf, e.flags) + tout (détail).
  async function forSheet(name, it, d) {
    const brand = (d && d.brand) || it.brand || '';
    const typed = name + (brand && !fold(name).includes(fold(brand)) ? ' ' + brand : '');
    // L'annonce déjà lue par la fiche (ou sa carte de résultat) sert à « Voir le détail dans Prix » sans la relire.
    if (it.id != null && itemId(it.url)) {
      const dd = d && !d.failed ? Object.fromEntries(Object.entries(d).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length))) : {};
      const l = { ...it, ...dd };
      if (!l.photos || !l.photos.length) l.photos = it.big || it.img ? [it.big || it.img] : [];
      if (l.price) lCache.set(String(it.id), Promise.resolve(withTotal(l, it.id, it.url)));
    }
    st.sheet = { it, d, name };
    const r = await vSearch(typed, 'srch');
    if (r.status === 'blocked' || r.status === 'error') return { e: { est: null, basis: '', flags: [] }, blocked: ['vinted'], name };
    const info = { ...E.parseQuery(typed, r.items.concat(brand ? [{ brand }] : [])), typed, etat: (d && d.cond) || it.cond || '' };
    if (brand) info.marque = brand;
    let items = r.items;
    // Mêmes mots interdits que l'écran Prix, catégorie devinée.
    const est1 = () => { const k = F.catOf(info, typed), list = F.words(k, typed), c = F.clean(items, k, list, offWords(), k === 'console'); return E.estimate(info, c.items, { exclude: it.id }); };
    let e = est1();
    const rest = queriesOf(info).filter((x) => keyOf(x) !== keyOf(typed));
    if (e.n < 12 && rest.length) {
      const rs = await Promise.all(rest.map((q) => vSearch(q, 'srch')));
      for (const r2 of rs) if (r2.status === 'ok') items = items.concat(r2.items);
      e = est1();
    }
    return { e: { est: e.est, basis: e.basis || '', conf: e.conf, flags: e.flags || [] }, blocked: [], name, tout: e, id: it.id };
  }
  // Bloc d'estimation de la fiche : mêmes chiffres et même verdict que l'écran Prix.
  function sheetHtml(x, cost, shipKnown) {
    const e = x && x.tout;
    if (!e || e.est == null) return '';
    const v = E.verdict(cost, e);
    const flags = e.flags.length ? `. ${esc(e.flags.join(', ')).replace(/^./, (c) => c.toUpperCase())}` : '';
    return `<div class="cote esum" style="border:0;padding:0">
      <div class="l">Prix conseillé sur Vinted</div>
      <div class="v">${eur(e.est)}</div>
      <div class="econf">${e.conf ? `<span class="vd ${CONF[e.conf]}">Confiance ${e.conf}</span>` : ''}<small>${e.n} annonces comparables</small></div>
      ${verdictHtml(v, e, `Coût total ${eur(cost)}${shipKnown ? '' : ' hors port'}`)}
      ${kpiHtml(e)}
      <div class="p">D'après les ${esc(e.basis)}${flags}.</div>
      <div class="row"><button class="btn g wide" data-esheet="${esc(x.id ?? '')}">Voir le détail dans Prix</button></div>
    </div>`;
  }
  // « Voir le détail dans Prix » : l'annonce s'ouvre dans Tout Vinted (annonce et recherches déjà en mémoire).
  function fromSheet(id) {
    const s = st.sheet;
    if (!s || !s.it || !s.it.url || (id && String(s.it.id) !== String(id))) return;
    const close = document.querySelector('#vsheet [data-vclose]');
    if (close) close.click();
    open();
    $('eq').value = s.it.url;
    go0('url', s.it.url);
  }
  $('vsheet').addEventListener('click', (e) => { const b = e.target.closest('[data-esheet]'); if (b) fromSheet(b.dataset.esheet); });

  // ------------------------------------------------------------ événements
  const VLINK = /https?:\/\/[^\s]*vinted\.[a-z.]+\/items\/\d+[^\s]*/i;
  function go() {
    const t = $('eq').value.trim();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    // Lien d'annonce, même au milieu d'un texte partagé (« Regarde cette annonce : https://… »)
    const u = VLINK.exec(t) || (/vinted\.[a-z.]+\/items\/\d+/i.test(t) ? [t] : null);
    if (u) { if (u[0] !== t) $('eq').value = u[0]; go0('url', u[0]); return; }
    if (t.length < 2) { $('eq').focus(); return; }
    st.price = money($('eprice').value);
    go0('text', t);
  }
  const onCond = () => { compute(); saveHist(); render(); };
  document.querySelectorAll('[data-pm]').forEach((b) => b.addEventListener('click', () => { setPm(b.dataset.pm); window.scrollTo(0, 0); }));
  $('ef').addEventListener('submit', (e) => { e.preventDefault(); go(); });
  // Lien d'annonce collé dans le champ : estimation lancée tout de suite.
  $('eq').addEventListener('input', (e) => { if (e.inputType === 'insertFromPaste' && /vinted\.[a-z.]+\/items\/\d+/i.test($('eq').value)) go(); });
  $('eprice').addEventListener('input', (e) => { st.price = money(e.target.value); listPrice = null; render(); });
  $('eprice').addEventListener('change', () => saveHist());
  $('econd').addEventListener('change', onCond);
  $('ecat').innerHTML = '<option value="">Catégorie : auto</option>' + F.CATS.map((c) => `<option value="${c.k}">${esc(c.l)}</option>`).join('');
  // Catégorie changée : tri refait sur les annonces déjà là. Console choisie ou quittée : la recherche change, on relance.
  $('ecat').addEventListener('change', () => {
    if (!st.info || st.busy) return;
    const q = queriesOf(st.info)[0];
    if (q && st.used.length && !st.used.some((u) => keyOf(u) === keyOf(q))) { go0('info', { info: st.info, thumbs: st.thumbs, tiny: st.tiny, listing: st.listing }); return; }
    onCond();
  });
  $('em').addEventListener('click', (e) => { const b = e.target.closest('[data-bw]'); if (b) { store.set('exclOff', F.toggle(offWords(), b.dataset.bw)); onCond(); } });
  $('em').addEventListener('change', (e) => { if (e.target.id === 'exclT') { store.set('exclT', e.target.value); onCond(); } });
  const efl = document.querySelector('label[for="efile"]');
  if (efl) efl.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('efile').click(); } });
  $('efile').addEventListener('change', async (e) => {
    const files = [...e.target.files].slice(0, 3);
    e.target.value = '';
    if (!files.length) return;
    const my = ++st.run;
    reset(); st.busy = true; step('Préparation de la photo…');
    let sources = [];
    try { sources = await Promise.all(files.map(fileToSource)); } catch (_) { if (my !== st.run) return; reset(); st.busy = false; st.err = { msg: 'Photo illisible : choisis-en une autre.' }; render(); return; }
    if (my !== st.run) return;
    go0('photos', { sources });
  });
  // Image collée (presse-papiers) quand « Tout Vinted » est ouvert.
  document.addEventListener('paste', (e) => {
    if (document.body.dataset.mode !== 'one' || st.pm !== 'tout') return;
    const files = [...((e.clipboardData && e.clipboardData.files) || [])].filter((f) => /^image\//.test(f.type));
    if (!files.length) return;
    e.preventDefault();
    Promise.all(files.slice(0, 3).map(fileToSource)).then((sources) => go0('photos', { sources })).catch(() => {});
  });
  // Volets (annonces comparables, détails…) : leur état ouvert/fermé est gardé quand la zone est redessinée.
  $('em').addEventListener('toggle', (e) => { const d = e.target; if (d && d.dataset && d.dataset.ed) st.open[d.dataset.ed] = d.open; }, true);
  $('em').addEventListener('submit', (e) => {
    if (e.target.id !== 'efform') return;
    e.preventDefault();
    if (!correct({ marque: $('efm').value, modele: $('efo').value, type: $('eft').value })) $('efm').focus();
  });
  async function copyText(s) {
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(s); return true; } } catch (_) {}
    const ta = document.createElement('textarea');
    ta.value = s; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy') !== false; } catch (_) {}
    ta.remove();
    return ok;
  }
  $('em').addEventListener('click', (e) => {
    const t = e.target;
    const card = t.closest('[data-eit]');
    if (card) { const c = st.res && st.res.comps.find((x) => String(x.id) === card.dataset.eit); if (c && VH.vsearch) VH.vsearch.open(c); return; }
    if (t.closest('[data-eretry]') && st.err && st.err.retry) { st.err.retry(); return; }
    if (t.closest('[data-ecancel]')) {
      st.run++; st.busy = false;
      if (st.res) saveHist(); // première estimation (titre de l'annonce) gardée
      else { st.info = null; st.err = { msg: 'Annulé. Tape le nom de l\'article en haut puis Estimer, ou reprends une photo.' }; }
      render(); return;
    }
    const sh = t.closest('[data-eshow]');
    if (sh) { if (sh.dataset.eshow === 'vinted') { if (window.Native) Native.show('vinted'); } else C.show(sh.dataset.eshow); return; }
    if (t.closest('[data-ekey]')) { const k = $('ekey').value.trim(); if (!A.validKey(k)) { $('ekey').focus(); return; } A.setKey(k); const f = st.key; st.key = null; if (f) f(); else render(); return; }
    const ec = t.closest('[data-ec]');
    if (ec) { $('econd').value = ec.dataset.ec; onCond(); return; }
    if (t.closest('[data-efix]')) { st.fix = !st.fix; render(); if (st.fix) { const f = $('efm'); if (f) f.focus(); } return; }
    if (t.closest('[data-ecopy]') && st.info) {
      copyText(titleOf(st.info)).then((ok) => {
        st.copied = ok; render();
        if (ok) { const my = st.run; setTimeout(() => { if (my === st.run) { st.copied = false; render(); } }, 2500); }
      });
      return;
    }
    const q = t.closest('[data-eq]');
    if (q) { $('eq').value = q.dataset.eq; go(); return; }
    if (t.closest('[data-ehclear]')) {
      if (!st.clear) { st.clear = true; render(); return; }
      store.set('estH', []); st.clear = false; render(); return;
    }
    const eh = t.closest('[data-eh]');
    if (eh) { const x = store.get('estH', [])[+eh.dataset.eh]; if (x) relaunch(x); return; }
    if (t.closest('[data-egame]')) { const g = st.game; setPm('jeux'); C.search(g); return; }
    if (t.closest('[data-estock]') && VH.stock && st.res) {
      const i = st.info || {};
      VH.stock.openForm({ name: titleOf(i) || label(i), buy: Number.isFinite(st.price) ? st.price : null, est: st.res.est,
        ...(st.listing ? { where: 'Vinted' } : {}), note: [etatOf(), i.taille && `taille ${i.taille}`].filter(Boolean).join(', ') });
    }
  });
  // Retour d'un onglet « Débloquer / Se connecter » (eBay, Vinted) : on relance l'estimation en cours.
  const prevShown = window.NativeShown;
  window.NativeShown = (id) => {
    const site = String(id).split(/[#~]/)[0];
    if (document.body.dataset.mode === 'one' && st.pm === 'tout' && !st.busy) {
      if (site === 'vinted' && st.err && st.err.retry) { st.err.retry(); return; }
      if (site === 'ebay' && st.ebay && st.info && st.qs.length) {
        const my = st.run;
        st.ebay = null; render();
        C.fetchSrc(C.SOURCES.find((s) => s.id === 'ebay'), st.qs[0], true, 'one').catch(() => null).then((eb) => {
          if (my !== st.run) return;
          st.ebay = eb ? { status: eb.status, items: eb.status === 'ok' ? eb.items : [] } : { status: 'error', items: [] };
          compute(); saveHist(); render();
        });
        return;
      }
    }
    if (prevShown) prevShown(id);
  };

  // Les autres onglets (catalogue, Mes cotes, stock…) ouvrent une cote de jeu : retour sur « Jeux vidéo ».
  const search0 = C.search;
  C.search = (q) => { setPm('jeux'); search0(q); };

  // Extension navigateur (clic droit) et autres onglets.
  const open = () => { if (document.body.dataset.mode !== 'one') VH.setMode('one'); setPm('tout'); };
  VH.estimUI = {
    forSheet,
    sheetHtml,
    correct: (f) => correct(f),
    fromImages: (srcs) => { open(); go0('photos', { sources: srcs }); },
    fromUrl: (u) => { open(); $('eq').value = u; go0('url', u); },
    search: (q, buy, cat) => { open(); $('ecat').value = cat || ''; $('eq').value = q; if (buy != null) $('eprice').value = String(buy).replace('.', ','); go(); },
    _cache: () => { vCache.clear(); lCache.clear(); }, // tests
    _sold: SOLD, _st: st, // tests
  };

  setPm(st.pm);
  render();
})();
