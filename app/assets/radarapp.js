// radarapp — onglet Recherche › Radar : veilles Vinted relancées toutes les 1, 2 ou 5 min (2 par défaut) tant que l'appli est ouverte
// (ou en arrière-plan avec notifications, via le service Java « Radar actif »), affaires repérées avec leur bénéfice possible, pastille sur la barre du bas.
// Mots-clés : scan, scanWatch, evaluate, gameValue, render, badge, tick, setSub.
(() => {
  const R = VH.radar, L = VH.lot, V = VH.vparse, A = VH.ai, C = VH.core, K = VH.cotes;
  const { eur, esc, store } = C;
  const $ = (id) => document.getElementById(id);
  const EVERY = () => st.every * 60 * 1000; // intervalle choisi (1, 2 ou 5 min)
  const FIRST = 15;              // nouvelle veille : on cote les 15 annonces les plus récentes
  const st = {
    sub: store.get('rsub', 'vinted'), watches: store.get('radar', []), hits: store.get('rhits', []),
    last: store.get('rlast', 0), every: store.get('revery', 2), bg: store.get('rbg', false), busy: false, now: '', err: null, stop: false, filter: 'bon', fresh: new Set(),
  };
  const saveW = () => store.set('radar', st.watches);
  const saveH = () => store.set('rhits', st.hits);
  // Pont Java (v20+) : service « Radar actif » qui garde l'appli en vie en arrière-plan, et notifications.
  const NAT = () => !!(window.Native && typeof Native.radar === 'function');
  const nat = (f, ...a) => { try { return Native[f](...a); } catch (_) { return null; } };
  let bgSent = null;
  function syncBg() {
    if (!NAT()) return;
    const want = st.bg && st.watches.some((w) => w.on) ? 1 : 0;
    if (want !== bgSent) { bgSent = want; nat('radar', want); }
  }
  // Notification pour chaque nouvelle bonne affaire (3 au plus par passage, puis un résumé).
  function notify(list) {
    if (!NAT() || !list.length) return;
    list.slice(0, 3).forEach((h) => nat('deal', `Bonne affaire : +${eur(h.profit)}`, `${h.title} : ${eur(h.cost)} port compris, pour ${eur(h.sum)} de valeur. Recherche « ${h.wq} ».`));
    if (list.length > 3) nat('deal', `${list.length - 3} autres bonnes affaires`, 'Ouvre le radar pour les voir.');
    store.set('rgoto', true);
  }

  // ------------------------------------------------------------ cotation
  // Le radar ne veut qu'une valeur approchée : si un site traîne (souvent Micromania ou eBay), on cote sans lui
  // SOON ms après que Vinted et 2 autres sites ont répondu (la cote complète est sauvegardée quand il finit par répondre).
  const SOON = 2500;
  // Jeux sans cote fiable (tous les sites ont répondu, aucun prix) : pas recherchés à nouveau pendant NONE_H heures.
  const NONE_H = 12, NONE_MAX = 400;
  const noneHas = (k) => { const t = store.get('rnone', {})[k]; return !!t && Date.now() - t < NONE_H * 3600000; };
  function noneAdd(k) {
    const m = store.get('rnone', {}), now = Date.now();
    m[k] = now;
    for (const x of Object.keys(m)) if (now - m[x] > NONE_H * 3600000) delete m[x];
    const ks = Object.keys(m);
    if (ks.length > NONE_MAX) ks.sort((a, b) => m[a] - m[b]).slice(0, ks.length - NONE_MAX).forEach((x) => delete m[x]);
    store.set('rnone', m);
  }
  // Valeur d'un jeu : cote sauvegardée si elle existe, sinon recherche complète (5 sites), dans la limite du budget.
  async function gameValue(q, want, excludeId, ctx) {
    const k = K.key(q, want);
    if (ctx.memo[k] !== undefined) return ctx.memo[k];
    const c = K.get(q, want);
    if (c) return (ctx.memo[k] = c.e);
    if (noneHas(k)) return (ctx.memo[k] = null);
    if (ctx.games <= 0) return undefined; // budget du passage épuisé : à coter au prochain
    ctx.games--;
    ctx.memo[k] = VH.vsearch.estimateFor(q, want, excludeId, { tag: 'radar', soon: SOON }).then((r) => {
      if (r && r.e && r.e.est != null) return r.e;
      if (r && r.complete) noneAdd(k);
      return null;
    }).catch(() => null);
    return (ctx.memo[k] = await ctx.memo[k]); // null = pas de données fiables pour ce jeu
  }
  async function detailOf(it) {
    const r = await C.vinted(`https://www.vinted.fr/api/v2/items/${it.id}/details`, 'radar');
    if (r.status !== 200) return null;
    try { return V.itemDetail(JSON.parse(r.body)); } catch (_) { return null; }
  }
  // Un seul jeu bien nommé → coté directement. Console, manette, pack… → l'IA (seuls les jeux comptent, prudent).
  const named = (it) => !A.isVague(it.title, L) && L.platformOf(it.title).length && !/\b(console|manette|pack|bundle|accessoires?)\b|\+/i.test(it.title);
  const needsAi = (w, it) => w.kind !== 'jeu' && !named(it);
  // Lot ou titre flou : l'IA lit les photos et la description (résultat gardé, jamais redemandé).
  // Lancée dès le début du passage (c'est l'étape la plus longue) ; la fiche est lue hors du limiteur, pour être prête
  // quand une place se libère. → { a, ship } | { skip } | { later }
  function readLot(it, ctx) {
    if (ctx.reads[it.id]) return ctx.reads[it.id];
    return (ctx.reads[it.id] = (async () => {
      const c = store.get(`ai:${it.id}`, null);
      if (c && c.ok) return { a: c, ship: Number.isFinite(c.ship) ? c.ship : null };
      if (!A.key()) { ctx.nokey++; return { skip: 'pas de clé IA' }; }
      if (ctx.ai <= 0) return { later: true };
      ctx.ai--;
      const d = await detailOf(it);
      const ship = d && Number.isFinite(d.ship) ? d.ship : null;
      const photos = (d && d.photos && d.photos.length ? d.photos : [it.big || it.img]).filter(Boolean).slice(0, 4);
      const a = await ctx.aiGate(() => (ctx.aiOff || st.stop ? null : A.identifyLot(photos.map((url) => ({ type: 'url', url })), `${it.title}\n${(d && d.description) || ''}`)));
      if (!a) return { later: true }; // quota atteint ou passage arrêté pendant l'attente
      if (!a.ok) { if (/quota|429|refus/i.test(a.why || '')) { ctx.ai = 0; ctx.aiOff = true; return { later: true }; } return { skip: a.why }; }
      store.set(`ai:${it.id}`, { ...a, ship, at: Date.now() });
      return { a, ship };
    })().catch((e) => ({ skip: String(e && e.message || e) })));
  }
  // → { hit } | { skip } | { later } (à revoir au prochain passage, l'annonce n'est pas marquée vue).
  async function evaluate(w, it, ctx) {
    let games = [], ship = null;
    if (w.kind === 'jeu') {
      if (!L.matchWhy(w.q, it.title).score) return { skip: 'autre article' };
      games = [{ q: w.q, want: R.wantOf(it) }];
    } else if (named(it)) {
      games = [{ q: V.cleanTitle(it.title), want: R.wantOf(it) }];
    } else {
      const rd = await readLot(it, ctx);
      if (!rd.a) return rd.later ? { later: true } : { skip: rd.skip };
      const a = rd.a;
      ship = rd.ship;
      const want = R.wantOf(it);
      games = A.toLines(a).map((q) => ({ q, want }));
      if (!games.length) return { skip: 'aucun jeu reconnu' };
    }
    const es = await Promise.all(games.map((g) => gameValue(g.q, g.want, it.id, ctx))); // les sites limitent eux-mêmes le nombre de requêtes
    if (st.stop) return { later: true };
    const c = R.cost(it, ship, games.length);
    const j = R.judge(es.map((e) => (e ? e.est : null)), c.total);
    if (es.some((e) => e === undefined) && j.verdict !== 'bon') return { later: true }; // jeux pas encore cotés : on finira au prochain passage
    if (j.verdict === 'cher') return { skip: 'trop cher' };
    const one = games.length === 1 ? es[0] : null;
    return { hit: {
      id: it.id, w: w.id, wq: w.q, title: it.title, img: it.img, url: it.url, item: it, at: Date.now(), seen: false,
      cost: c.total, withFee: c.withFee, port: c.port, portEst: c.portEstimated,
      sum: j.sum, maxBuy: j.maxBuy, profit: j.profit, verdict: j.verdict, missing: j.missing,
      conf: one ? one.conf : null, games: games.map((g, i) => ({ q: g.q, est: es[i] ? es[i].est : null })),
    } };
  }

  const listUrl = (w) => {
    const p = new URLSearchParams({ page: 1, per_page: 40, search_text: w.q, order: 'newest_first', currency: 'EUR' });
    if (w.max) p.set('price_to', w.max);
    return `https://api.vinted.fr/svc-catalogue/items?${p}`;
  };
  // Limiteur : au plus n tâches en même temps (les autres attendent leur tour).
  const gate = (n) => {
    let run = 0; const q = [];
    return async (f) => {
      while (run >= n) await new Promise((r) => q.push(r));
      run++;
      try { return await f(); } finally { run--; const r = q.shift(); if (r) r(); }
    };
  };
  // Liste des annonces récentes d'une veille → annonces à coter + annonces déjà anciennes (1er passage).
  async function listWatch(w) {
    const r = await C.vinted(listUrl(w), 'radar');
    if ([401, 403, 429].includes(r.status)) return { blocked: true };
    if (r.status !== 200) return { err: r.why || `Vinted a répondu ${r.status}` };
    let items = [];
    try { items = V.listItems(JSON.parse(r.body)); } catch (_) { return { blocked: true }; }
    const seen = store.get(`rseen:${w.id}`, []);
    const known = new Set(seen);
    const fresh = items.filter((i) => !known.has(String(i.id)));
    const first = !seen.length;
    return { w, seen, todo: first ? fresh.slice(0, FIRST) : fresh, done: first ? fresh.slice(FIRST).map((i) => i.id) : [] };
  }
  const POOL = 4; // annonces cotées en parallèle (les sites gardent leurs propres limites)
  const AI_N = 2; // lectures IA en même temps
  async function scan() {
    const ws = st.watches.filter((w) => w.on);
    if (st.busy || !ws.length) return;
    st.busy = true; st.stop = false; st.err = null;
    const ctx = { ai: 6, games: 24, memo: {}, reads: {}, aiOff: false, checked: 0, nokey: 0, good: [], aiGate: gate(AI_N) };
    st.now = `${ws.length} recherche${ws.length > 1 ? 's' : ''} Vinted`; render();
    // 1. Toutes les veilles d'un coup.
    const lists = await Promise.all(ws.map(listWatch));
    if (lists.some((l) => l.blocked)) st.err = 'blocked';
    else { const e = lists.find((l) => l.err); if (e) st.err = e.err; }
    const ok = lists.filter((l) => l.w);
    // 2. Annonces à coter, les plus rapides d'abord (jeu bien nommé, puis lots lus par l'IA).
    const jobs = [];
    for (const l of ok) for (const it of l.todo) jobs.push({ l, it, slow: needsAi(l.w, it) });
    jobs.sort((x, y) => x.slow - y.slow);
    // Lectures IA (l'étape la plus longue) lancées dès maintenant, en parallèle des jeux bien nommés : les 2 premières
    // (autant que le limiteur en laisse passer) tout de suite, les suivantes juste après les requêtes des jeux bien nommés.
    const slow = jobs.filter((j) => j.slow);
    slow.slice(0, AI_N).forEach((j) => readLot(j.it, ctx));
    let k = 0, next = 0;
    const worker = async () => {
      while (!st.stop && next < jobs.length) {
        const j = jobs[next++];
        const res = await evaluate(j.l.w, j.it, ctx);
        ctx.checked++;
        st.now = `${++k}/${jobs.length} annonce${jobs.length > 1 ? 's' : ''} cotée${k > 1 ? 's' : ''}`; renderSoon();
        if (res.later) continue;
        j.l.done.push(j.it.id);
        if (res.hit) {
          st.hits = R.addHit(st.hits, res.hit); st.fresh.add(String(res.hit.id));
          if (viewing() && visible()) res.hit.seen = true; else if (res.hit.verdict === 'bon') ctx.good.push(res.hit);
          saveH(); badge();
        }
      }
    };
    const run = Promise.all(Array.from({ length: POOL }, worker));
    slow.slice(AI_N).forEach((j) => readLot(j.it, ctx));
    await run;
    // 3. Annonces vues enregistrées par veille.
    for (const l of ok) {
      store.set(`rseen:${l.w.id}`, R.remember(l.seen, l.done));
      l.w.n = (l.w.n || 0) + l.done.length; l.w.lastAt = Date.now();
    }
    saveW();
    st.busy = false; st.now = '';
    st.last = Date.now(); store.set('rlast', st.last);
    plan();
    st.nokey = ctx.nokey;
    notify(ctx.good);
    if (viewing() && visible()) markSeen();
    render(); badge();
  }

  // ------------------------------------------------------------ passages automatiques
  const visible = () => document.visibilityState !== 'hidden';
  function tick() {
    if (!st.watches.some((w) => w.on) || st.busy || (!visible() && !(st.bg && NAT()))) return;
    if (Date.now() - st.last >= EVERY()) scan();
  }
  setInterval(tick, 15 * 1000);
  // Prochain passage pile à l'heure prévue (le contrôle toutes les 15 s ajoutait 7 s d'attente en moyenne ; il reste en secours).
  let planT = null;
  function plan() { clearTimeout(planT); planT = setTimeout(tick, Math.max(1000, EVERY() - (Date.now() - st.last) + 50)); }
  document.addEventListener('visibilitychange', () => {
    if (!visible()) return;
    // Retour par une notification : on ouvre directement le radar.
    if (store.get('rgoto', false) && st.hits.some((h) => !h.seen && h.verdict === 'bon')) { store.set('rgoto', false); VH.setMode('srch'); setSub('radar'); }
    setTimeout(tick, 1500);
  });
  setTimeout(tick, 4000);

  // ------------------------------------------------------------ pastille (nouvelles bonnes affaires)
  function badge() {
    const n = st.hits.filter((h) => !h.seen && h.verdict === 'bon').length;
    const nav = document.querySelector('.bnav [data-mode="srch"]');
    let b = nav && nav.querySelector('.nb');
    if (nav && !b) { b = document.createElement('span'); b.className = 'nb'; nav.appendChild(b); }
    if (b) { b.textContent = n > 9 ? '9+' : String(n); b.hidden = !n; }
    const sb = $('rcount');
    if (sb) { sb.textContent = n ? String(n) : ''; sb.hidden = !n; }
  }
  // Affaires pas encore vues : marquées « Nouveau » le temps de la visite, puis vues.
  function markSeen() {
    let ch = false;
    for (const h of st.hits) if (!h.seen) { h.seen = true; st.fresh.add(String(h.id)); ch = true; }
    if (ch) { saveH(); badge(); }
  }

  // ------------------------------------------------------------ sous-onglet Vinted / Radar
  const inSrch = () => document.body.dataset.mode === 'srch';
  const viewing = () => inSrch() && st.sub === 'radar';
  function setSub(s) {
    if (s !== 'radar') st.fresh.clear();
    st.sub = s; store.set('rsub', s);
    document.querySelectorAll('[data-src]').forEach((x) => x.classList.toggle('on', x.dataset.src === s));
    const radar = s === 'radar';
    $('vH').hidden = radar; $('radH').hidden = !radar;
    if (inSrch()) { $('vm').hidden = radar; $('rm').hidden = !radar; }
    if (radar && inSrch()) { render(); markSeen(); }
  }
  (VH.modeHooks = VH.modeHooks || []).push((m) => {
    if (m !== 'srch') { $('rm').hidden = true; st.fresh.clear(); return; }
    setSub(st.sub);
  });

  // ------------------------------------------------------------ rendu
  const ago = (t) => {
    if (!t) return 'jamais';
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} j`;
  };
  const EX = ['lot jeux wii', 'lot jeux ds', 'lot jeux ps2', 'lot jeux switch', 'lot jeux 3ds'];
  function hitHtml(h) {
    const isNew = st.fresh.has(String(h.id)) || !h.seen;
    const games = h.games.length > 1
      ? `<div class="rg">${esc(h.games.filter((g) => g.est != null).sort((a, b) => b.est - a.est).slice(0, 4).map((g) => `${g.q} ${eur(g.est)}`).join(', '))}${h.games.length > 4 ? `, +${h.games.length - 4}` : ''}${h.missing ? ` (${h.missing} non coté${h.missing > 1 ? 's' : ''})` : ''}</div>` : '';
    return `<div class="rh" data-hit="${esc(h.id)}">
      <button class="rimg" data-ropen="${esc(h.id)}" aria-label="Voir l'annonce">${h.img ? `<img src="${esc(h.img)}" alt="" loading="lazy" decoding="async">` : ''}</button>
      <div class="rb">
        <div class="rt">${isNew ? '<span class="rnew">Nouveau</span> ' : ''}${esc(h.title)}</div>
        <div class="rv"><span class="rtag">${eur(h.sum)}</span><span class="rgain">+${eur(h.profit)}</span></div>
        <div class="rc">Coût ${eur(h.cost)}, port ${h.portEst ? 'estimé ' : ''}${eur(h.port)} compris${h.games.length > 1 ? `, ${h.games.length} jeux` : ''}</div>
        ${games}
        <div class="vd ${h.verdict === 'bon' ? 'affaire' : 'ok'}">${h.verdict === 'bon' ? 'Bonne affaire' : 'Prix correct'}${h.conf === 'faible' ? ', cote peu sûre' : ''}</div>
        <div class="racts">
          <button class="mini" data-ropen="${esc(h.id)}">Voir l'annonce</button>
          ${h.games.length > 1 ? `<button class="mini g" data-rlot="${esc(h.id)}">Analyser</button>` : ''}
          <button class="mini g" data-rdrop="${esc(h.id)}">Ignorer</button>
        </div>
      </div>
    </div>`;
  }
  // Rendus groupés : un passage demande un rendu par annonce cotée → un rendu par image au plus (render() reste immédiat).
  // Si seule la ligne d'état change (« 3/12 annonces cotées », « il y a N min »), seule elle est refaite :
  // la liste des affaires (et ses photos) reste en place.
  let rq = 0, shownBody = null, shownStat = null;
  const renderSoon = () => { if (!rq) rq = window.requestAnimationFrame ? requestAnimationFrame(() => { rq = 0; render(); }) : setTimeout(() => { rq = 0; render(); }, 16); };
  function render() {
    if (rq) { if (window.cancelAnimationFrame) cancelAnimationFrame(rq); else clearTimeout(rq); rq = 0; }
    const m = $('rm');
    if (!m || m.hidden) return;
    const ws = st.watches;
    let html = '';
    if (!ws.length) {
      shownBody = null;
      html += `<div class="hint">Ajoute une recherche à surveiller, par exemple « lot jeux wii » avec un prix max. Le radar la relance toutes les 2 minutes tant que l'appli est ouverte (réglable : 1, 2 ou 5 min), et dès que tu la rouvres. Chaque nouvelle annonce est cotée : tu ne vois que celles où il y a de la marge.
        <br><br>Pour les lots, il faut une clé IA : elle lit les photos pour trouver les jeux.</div>
        <div class="hist">${EX.map((q) => `<button class="chip" data-rex="${esc(q)}">${esc(q)}</button>`).join('')}</div>`;
      m.innerHTML = html;
      return;
    }
    const status = st.busy
      ? `<span class="spin">↻</span> Passage en cours : ${esc(st.now)}`
      : `Dernier passage ${ago(st.last)}. ${EVERY() - (Date.now() - st.last) < 20000 ? 'Prochain passage dans un instant.' : `Prochain dans ${Math.ceil((EVERY() - (Date.now() - st.last)) / 60000)} min si l'appli reste ouverte.`}`;
    const stat = `<div class="rstat"><span>${status}</span>${st.busy ? '<button class="mini g" data-rstop="1">Stop</button>' : ''}</div>`;
    html += `<div class="hist"><span class="rlab">Passage toutes les</span>${[1, 2, 5].map((n) => `<button class="chip${st.every === n ? ' on' : ''}" data-revery="${n}">${n} min</button>`).join('')}</div>`;
    if (NAT()) {
      const nOk = nat('notifOk') !== false, bOk = nat('batteryOk') !== false;
      html += `<div class="rbg"><div class="rwn"><b>Arrière-plan et notifications</b><small>${st.bg ? 'Activé : le radar continue quand tu quittes l\'appli et te notifie chaque bonne affaire.' : 'Désactivé : le radar tourne seulement quand l\'appli est ouverte.'}</small></div><button class="mini${st.bg ? ' g' : ''}" data-rbg="1">${st.bg ? 'Désactiver' : 'Activer'}</button></div>`;
      if (st.bg && !nOk) html += `<div class="hint">Les notifications de Cote sont bloquées. Autorise-les dans Réglages Android › Applis › Cote › Notifications.</div>`;
      if (st.bg && !bOk) html += `<div class="hint">Pour que le téléphone n'arrête pas le radar, autorise Cote à fonctionner sans restriction de batterie.</div><div class="row"><button class="btn g wide" data-rbat="1">Autoriser en arrière-plan</button></div>`;
    }
    if (st.every === 1 && ws.filter((w) => w.on).length > 3) html += `<div class="hint">Avec plus de 3 veilles chaque minute, Vinted peut bloquer : passe à 2 min si le radar s'arrête.</div>`;
    if (st.err === 'blocked') html += `<div class="hint">Vinted bloque le radar. Ouvre Vinted une fois pour passer la vérification, le radar repart au retour.</div><div class="row"><button class="btn wide" data-rshow="1">Ouvrir Vinted</button></div>`;
    else if (st.err) html += `<div class="hint">Le dernier passage a échoué : ${esc(st.err)}.</div>`;
    if (st.nokey && !A.key()) html += `<div class="hint">${st.nokey} lot${st.nokey > 1 ? 's' : ''} non lu${st.nokey > 1 ? 's' : ''} : ajoute ta clé IA dans l'onglet Lot (bouton Photo du lot) pour que le radar lise les photos.</div>`;
    html += `<div class="rws">${ws.map((w) => `<div class="rw${w.on ? '' : ' off'}">
        <div class="rwn"><b>${esc(w.q)}</b><small>${w.max ? `max ${eur(w.max)}, ` : ''}${w.kind === 'jeu' ? 'jeu précis' : 'chaque annonce lue'}, ${w.n || 0} annonce${(w.n || 0) > 1 ? 's' : ''} vue${(w.n || 0) > 1 ? 's' : ''}</small></div>
        <button class="mini g" data-rtoggle="${esc(w.id)}">${w.on ? 'Pause' : 'Reprendre'}</button>
        <button class="mini g rx" data-rdel="${esc(w.id)}" aria-label="Supprimer la veille ${esc(w.q)}">×</button>
      </div>`).join('')}</div>`;
    const shown = st.hits.filter((h) => st.filter === 'all' || h.verdict === 'bon');
    const nAll = st.hits.length, nBon = st.hits.filter((h) => h.verdict === 'bon').length;
    html += `<div class="hist"><button class="chip${st.filter === 'bon' ? ' on' : ''}" data-rf="bon">Bonnes affaires (${nBon})</button><button class="chip${st.filter === 'all' ? ' on' : ''}" data-rf="all">Avec prix corrects (${nAll})</button></div>`;
    html += shown.length ? shown.map(hitHtml).join('')
      : `<div class="hint">${st.last ? 'Rien pour l\'instant : aucune annonce sous ton prix d\'achat maximum.' : 'Premier passage dans quelques secondes.'} Une bonne affaire, c'est un coût réel sous le prix d'achat max de l'onglet Lot, avec au moins ${R.MIN_PROFIT} € de bénéfice possible.</div>`;
    const first = m.firstElementChild;
    if (html === shownBody && first && first.classList.contains('rstat')) {
      if (stat !== shownStat) { first.outerHTML = stat; shownStat = stat; }
      return;
    }
    shownBody = html; shownStat = stat;
    m.innerHTML = stat + html;
  }
  setInterval(() => { if (!st.busy) render(); }, 60 * 1000); // « il y a N min » à jour

  // ------------------------------------------------------------ événements
  document.querySelector('#srchH .seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-src]');
    if (!b || b.disabled) return;
    setSub(b.dataset.src === 'radar' ? 'radar' : 'vinted');
  });
  function addWatch(q, max) {
    const w = R.makeWatch(q, max);
    if (!w) { $('rq').focus(); return; }
    if (st.watches.some((x) => x.q.toLowerCase() === w.q.toLowerCase())) { $('rq').value = ''; return; }
    st.watches.push(w); saveW(); syncBg();
    $('rq').value = ''; $('rmax').value = '';
    document.activeElement.blur();
    st.last = 0; render();
    scan();
  }
  $('rform').addEventListener('submit', (e) => { e.preventDefault(); addWatch($('rq').value, $('rmax').value); });
  $('rscan').addEventListener('click', () => { st.last = 0; scan(); });
  $('rm').addEventListener('click', (e) => {
    const t = e.target, get = (a) => { const el = t.closest(`[${a}]`); return el && el.getAttribute(a); };
    const hit = (id) => st.hits.find((h) => String(h.id) === String(id));
    let v;
    if ((v = get('data-rex'))) addWatch(v, '');
    else if ((v = get('data-rtoggle'))) { const w = st.watches.find((x) => x.id === v); w.on = !w.on; saveW(); syncBg(); render(); if (w.on) { st.last = 0; scan(); } }
    else if ((v = get('data-rdel'))) { st.watches = st.watches.filter((x) => x.id !== v); saveW(); syncBg(); try { localStorage.removeItem(`rseen:${v}`); } catch (_) {} render(); }
    else if ((v = get('data-rf'))) { st.filter = v; render(); }
    else if (get('data-rbg')) { st.bg = !st.bg; store.set('rbg', st.bg); syncBg(); render(); setTimeout(render, 2500); }
    else if (get('data-rbat')) { nat('radar', 2); setTimeout(render, 4000); }
    else if ((v = get('data-revery'))) { st.every = +v; store.set('revery', st.every); render(); tick(); plan(); }
    else if (get('data-rstop')) st.stop = true;
    else if (get('data-rshow')) { if (window.Native) Native.show('vinted'); }
    else if ((v = get('data-ropen'))) { const h = hit(v); if (h) VH.vsearch.open(h.item); }
    else if ((v = get('data-rlot'))) { const h = hit(v); if (h) VH.lotUI.openListing(h.url, h.games.map((g) => g.q), h.cost); }
    else if ((v = get('data-rdrop'))) { st.hits = st.hits.filter((h) => String(h.id) !== String(v)); saveH(); badge(); render(); }
  });
  // Retour de l'onglet Vinted ouvert pour débloquer : on relance le radar.
  const prevShown = window.NativeShown;
  window.NativeShown = (id) => { if (st.err === 'blocked' && String(id).split(/[#~]/)[0] === 'vinted') { st.err = null; st.last = 0; scan(); } if (prevShown) prevShown(id); };

  badge();
  syncBg();
  if (inSrch()) setSub(st.sub);
  VH.radarUI = { scan, state: st };
})();
