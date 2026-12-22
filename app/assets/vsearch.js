// vsearch — onglet « Recherche » : chercher sur Vinted dans l'appli, ouvrir une annonce, l'estimer.
// Leboncoin viendra plus tard (bouton déjà en place, désactivé).
// Mots-clés : search, loadPage, openItem, loadDetail, estimate, renderGrid, renderSheet.
(() => {
  const V = VH.vparse, L = VH.lot, S = VH.stats, C = VH.core;
  const { eur, esc, store } = C;
  const $ = (id) => document.getElementById(id);
  const PER = 40;
  const st = { q: '', order: store.get('vorder', 'relevance'), max: '', items: [], page: 0, more: false, busy: false, err: null,
    open: null, detail: {}, dbusy: false, est: null, ebusy: false, eq: '', want: store.get('lcond', 'cib'),
    ai: {}, aiq: [], aiRun: 0, keyForm: false, extra: {} };
  const A = VH.ai;
  const aiGet = (id) => st.ai[id] || store.get(`ai:${id}`, null);
  const aiSet = (id, v) => { st.ai[id] = v; if (v && v.ok) store.set(`ai:${id}`, { ...v, at: Date.now() }); };

  // ------------------------------------------------------------ liste
  const listUrl = (page) => {
    const p = new URLSearchParams({ page, per_page: PER, search_text: st.q, currency: 'EUR' });
    if (st.order) p.set('order', st.order);
    const mx = S.money(st.max);
    if (mx) p.set('price_to', mx);
    return `https://api.vinted.fr/svc-catalogue/items?${p}`;
  };
  async function loadPage(page) {
    st.busy = true; st.err = null; render();
    let r = await C.vinted(listUrl(page));
    if (r.status === 400 && st.order === 'relevance') { st.order = ''; r = await C.vinted(listUrl(page)); } // tri non accepté → tri par défaut
    st.busy = false;
    if ([401, 403, 429].includes(r.status)) { st.err = 'blocked'; render(); return; }
    if (r.status !== 200) { st.err = r.why || `Vinted a répondu ${r.status}`; render(); return; }
    let j = null;
    try { j = JSON.parse(r.body); } catch (_) {}
    if (!j) { st.err = 'blocked'; render(); return; }
    const got = V.listItems(j);
    const seen = new Set(st.items.map((i) => i.id));
    st.items = page === 1 ? got : st.items.concat(got.filter((i) => !seen.has(i.id)));
    st.page = page;
    st.more = got.length >= PER * 0.8;
    render();
    queueVague(got);
  }

  // ------------------------------------------------------------ identification IA en arrière-plan (titres vagues)
  function queueVague(list) {
    if (!A.key()) return;
    for (const i of list) if (A.isVague(i.title, L) && !aiGet(i.id) && !st.aiq.includes(i)) st.aiq.push(i);
    while (st.aiRun < 2 && st.aiq.length) worker();
  }
  async function worker() {
    st.aiRun++;
    while (st.aiq.length) {
      const i = st.aiq.shift();
      if (aiGet(i.id)) continue;
      aiSet(i.id, { busy: true });
      renderCard(i);
      const r = await A.identify([i.big || i.img], i.title, '');
      aiSet(i.id, r);
      renderCard(i);
      if (st.open && st.open.id === i.id) renderSheet();
      if (r.why === 'nokey' || /refusée/.test(r.why || '')) { st.aiq = []; break; }
    }
    st.aiRun--;
  }
  const aiLabel = (a) => {
    if (!a) return '';
    if (a.busy) return '<span class="vai"><span class="spin">↻</span> IA…</span>';
    if (!a.ok) return '';
    if (a.jeux && a.jeux.length) return `<span class="vai">IA : ${esc(a.jeux.slice(0, 2).map((g) => A.toQuery(g).q).join(', '))}${a.jeux.length > 2 ? ` +${a.jeux.length - 2}` : ''}</span>`;
    return a.objet ? `<span class="vai">IA : ${esc(a.objet)}</span>` : '';
  };
  function renderCard(i) {
    const el = document.querySelector(`[data-item="${CSS.escape(String(i.id))}"] .vailab`);
    if (el) el.innerHTML = aiLabel(aiGet(i.id));
    const k = st.items.indexOf(i);
    if (el && k >= 0 && k < shownCards.length) shownCards[k] = cardHtml(i); // la carte affichée correspond de nouveau à son texte
  }
  function search() {
    st.q = $('vq').value.trim();
    st.max = $('vmax').value.trim();
    if (st.q.length < 2) return;
    store.set('vlast', st.q);
    st.items = []; st.page = 0;
    document.activeElement.blur();
    window.scrollTo(0, 0);
    loadPage(1);
  }

  // ------------------------------------------------------------ fiche article
  async function loadDetail(it) {
    if (st.detail[it.id]) return;
    st.dbusy = true; renderSheet();
    let d = null;
    for (const path of [`/api/v2/items/${it.id}/details`, `/api/v2/items/${it.id}`]) {
      const r = await C.vinted('https://www.vinted.fr' + path);
      if (r.status === 200) { try { d = V.itemDetail(JSON.parse(r.body)); } catch (_) {} }
      if (d && d.description) break;
    }
    if (!d || !d.description || d.ship == null) {
      const r = await C.page('vintedp', it.url);
      const h = r.html ? V.itemFromHtml(r.html) : null;
      if (h) d = d ? { ...h, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length))), ship: d.ship ?? h.ship, description: d.description || h.description } : h;
    }
    st.detail[it.id] = d || { failed: true };
    st.dbusy = false; renderSheet();
    autoAi(it);
  }

  // Fiche ouverte : titre vague (ou déjà identifiée) → identification sur les vraies photos, puis cote de chaque jeu.
  async function autoAi(it) {
    if (!A.key()) return;
    const a = aiGet(it.id);
    if (a && a.ok && a.full) { if (!a.cotes) coteAi(it); return; }
    if (!A.isVague(it.title, L) && !(a && a.ok)) return;
    await runAi(it);
  }
  async function runAi(it) {
    const d = st.detail[it.id] || {};
    const photos = d.photos && d.photos.length ? d.photos : [it.big || it.img];
    aiSet(it.id, { busy: true }); renderSheet(); renderCard(it);
    const r = await A.identify(photos, (d.title || it.title), d.description || '');
    aiSet(it.id, r.ok ? { ...r, full: true } : r);
    renderSheet(); renderCard(it);
    if (r.ok) coteAi(it);
  }
  async function coteAi(it) {
    const a = aiGet(it.id);
    if (!a || !a.ok || !a.jeux || !a.jeux.length) return;
    a.cotes = a.jeux.map(() => ({ busy: true }));
    renderSheet();
    // Jeux cotés en même temps (6 au plus, comme l'onglet Lot) : chaque site limite lui-même ses requêtes.
    let next = 0;
    const worker = async () => {
      while (next < a.jeux.length) {
        const k = next++;
        const { q, want } = A.toQuery(a.jeux[k]);
        a.cotes[k] = await estimateFor(q, want || L.wantFor(q, st.want), it.id);
        if (st.open && st.open.id === it.id) renderSheet();
      }
    };
    await Promise.all(Array.from({ length: Math.min(6, a.jeux.length) }, worker));
    aiSet(it.id, a);
    if (a.jeux.length === 1 && st.open && st.open.id === it.id) {
      const { q, want } = A.toQuery(a.jeux[0]);
      st.eq = q; if (want) { st.want = want; st.wantSet = true; } st.est = a.cotes[0];
      renderSheet();
    }
  }
  function openItem(id) {
    const it = st.items.find((x) => String(x.id) === String(id)) || st.extra[id];
    if (!it) return;
    st.open = it; st.est = null; st.wantSet = false;
    st.eq = V.cleanTitle(it.title);
    shownPhotos = null; // nouvelle ouverture : fiche refaite entière (photos au début)
    renderSheet();
    $('vsheet').hidden = false;
    $('vsheet').scrollTop = 0;
    loadDetail(it);
  }
  function closeItem() { st.open = null; $('vsheet').hidden = true; }

  // ------------------------------------------------------------ estimation (mêmes sources et calcul que Prix)
  // État coté : celui choisi pour cette fiche ; sinon cartouche sans boîte sur Game Boy, GBA, N64… quand le titre n'en parle pas.
  const wantNow = () => (st.wantSet || !st.open ? st.want : L.wantFor(`${st.eq} ${st.open.title || ''}`, st.want));
  async function estimate() {
    const it = st.open, name = st.eq.trim();
    if (!it || name.length < 3) return;
    st.ebusy = true; st.est = null; renderSheet();
    // Objet hors jeu vidéo (vêtement, électronique…) : estimateur Tout Vinted (même marque, même état).
    st.est = !L.platformOf(name).length && VH.estimUI ? await VH.estimUI.forSheet(name, it, st.detail[it.id]) : await estimateFor(name, wantNow(), it.id);
    st.ebusy = false; renderSheet();
  }
  // opt.tag : onglet demandeur (priorité des requêtes, 'srch' par défaut).
  // opt.soon (ms) : réponse anticipée (radar) — dès que Vinted et 2 autres sites ont répondu, les retardataires ont encore
  // « soon » ms, puis on cote sans eux (late = sites manquants). Leur réponse est attendue en arrière-plan : la cote complète
  // est alors sauvegardée comme d'habitude (une cote incomplète ne l'est jamais).
  const IDS5 = ['vinted', 'lbc', 'ebay', 'pricecharting', 'micromania'];
  async function estimateFor(name, want, excludeId, opt = {}) {
    const saved = VH.cotes.get(name, want);
    if (saved) return { e: saved.e, s: saved.s, game: L.platformOf(name).length > 0, blocked: [], name, saved, complete: true };
    const game = L.platformOf(name).length > 0;
    const q = game ? name.toLowerCase() : S.normQuery(name) || name.toLowerCase();
    const got = {};
    let early = false;
    await new Promise((done) => {
      let n = 0, timer = null;
      for (const id of IDS5) {
        C.fetchSrc(C.SOURCES.find((s) => s.id === id), q, false, opt.tag || 'srch').catch((e) => ({ status: 'error', why: String(e) })).then((r) => {
          got[id] = r;
          if (++n === IDS5.length) { clearTimeout(timer); if (early) coteOf(name, want, excludeId, game, q, got); else done(); }
          else if (opt.soon && !timer && got.vinted && n >= 3) timer = setTimeout(() => { early = true; done(); }, opt.soon);
        });
      }
    });
    return coteOf(name, want, excludeId, game, q, { ...got });
  }
  // Réponses des sites → cote (sauvegardée si tous les sites ont répondu et qu'aucun ne bloque).
  function coteOf(name, want, excludeId, game, q, res) {
    const it = { id: excludeId };
    const late = IDS5.filter((id) => !res[id]);
    const ok = (id) => res[id] && res[id].status === 'ok';
    const items = (id) => (id === 'vinted' ? res[id].items.filter((x) => String(x.id) !== String(it.id)) : res[id].items); // sans l'annonce elle-même
    let s = {}, e;
    if (game) ({ e, s } = L.estimateWant(name, Object.fromEntries(IDS5.filter(ok).map((id) => [id, items(id)])), want));
    else {
      for (const id of ['vinted', 'lbc', 'ebay']) if (ok(id)) { const x = S.sourceStats(q, items(id)); if (x) s[id] = { ...x, n: x.kept }; }
      if (ok('micromania')) s.mm = L.mmStats(name, res.micromania.items);
      e = L.estimate(name, s);
    }
    const blocked = IDS5.filter((id) => res[id] && ['blocked', 'login'].includes(res[id].status));
    if (game && !blocked.length && !late.length) VH.cotes.put(name, want, e, s);
    // complete : tous les sites ont répondu normalement (annonces ou « aucun résultat ») → un « pas de prix » est fiable.
    return { e, s, game, blocked, name, late, complete: !late.length && IDS5.every((id) => ['ok', 'empty'].includes(res[id].status)) };
  }

  // ------------------------------------------------------------ rendu
  const condFr = (c) => c || '';
  const cardHtml = (i) => `<button class="vcard" data-item="${esc(i.id)}">
        <span class="vimg">${i.img ? `<img src="${esc(i.img)}" alt="" loading="lazy" decoding="async">` : ''}${i.fav != null ? `<span class="vfav"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>${i.fav}</span>` : ''}</span>
        <span class="vt">${esc(i.title)}</span>
        <span class="vailab">${aiLabel(aiGet(i.id))}</span>
        <span class="vmeta">${esc([i.size, i.cond].filter(Boolean).join(', '))}</span>
        <span class="vp">${eur(i.price)}</span>
        <span class="vpf">${eur(i.withFee ?? V.total(i.price, i.fee, null).total)} avec protection</span>
      </button>`;
  // Cartes déjà affichées : « Voir plus » ajoute les nouvelles au bout de la grille au lieu de tout refaire
  // (les photos déjà chargées restent, pas de saut), et le chargement ne refait que le bas de page.
  let shownCards = [];
  // Catégorie et mots interdits (filtres.js, v44) : tri à l'écran des annonces déjà reçues, aucune requête en plus.
  // Catégorie non choisie : seulement les autres consoles et les mots sûrs (vide, cassé, HS…), pas « jeu » ni « console ».
  const F = VH.filtres;
  $('vcat').innerHTML = '<option value="">Catégorie</option>' + F.CATS.map((c) => `<option value="${c.k}">${esc(c.l)}</option>`).join('');
  $('vcat').addEventListener('change', () => { if (st.q) render(); });
  function sift() {
    const k = $('vcat').value, list = F.words(k, st.q, { light: !k }), off = store.get('exclOff', []);
    return { list, off, ...F.clean(st.items, k, list, off, !!k) };
  }
  function render() {
    const m = $('vm');
    if (!st.q) {
      shownCards = [];
      m.innerHTML = `<div class="hint">Cherche un article, puis touche une annonce pour l'estimer.</div>`;
      return;
    }
    const sf = sift(), cards = sf.items.map(cardHtml);
    let foot = '';
    if (st.busy) foot = `<div class="hint"><span class="spin">↻</span> Recherche sur Vinted…</div>`;
    else if (st.err === 'blocked') foot = `<div class="hint">Vinted bloque la recherche. Ouvre Vinted une fois pour passer la vérification, puis reviens.</div><div class="row"><button class="btn wide" data-vshow="1">Ouvrir Vinted</button></div>`;
    else if (st.err) foot = `<div class="hint">La recherche a échoué : ${esc(st.err)}.</div><div class="row"><button class="btn g wide" data-vretry="1">Réessayer</button></div>`;
    else if (!st.items.length) foot = `<div class="hint">Aucune annonce pour « ${esc(st.q)} ». Essaie avec moins de mots.</div>`;
    else if (st.more) foot = `<div class="row"><button class="btn g wide" data-vmore="1">Voir plus d'annonces</button></div>`;
    const act = F.active(sf.list, sf.off);
    const head = `<div class="hint">${cards.length} annonces${st.more ? ' affichées' : ''}${sf.removed ? `, ${sf.removed} masquée${sf.removed > 1 ? 's' : ''}` : ''}</div>`
      + VH.fold('vexcl', 'Mots exclus', F.panel(sf.list, sf.off, F.count(sf.list, st.items)), esc(act.slice(0, 3).map((w) => w.label).join(', ')) + (act.length > 3 ? ` +${act.length - 3}` : ''));
    const g = m.querySelector(':scope > .vgrid');
    const n = shownCards.length;
    if (g && cards.length && n && n <= cards.length && g.children.length === n && shownCards.every((c, k) => c === cards[k])) {
      if (cards.length > n) g.insertAdjacentHTML('beforeend', cards.slice(n).join(''));
      while (g.nextSibling) g.nextSibling.remove();
      g.insertAdjacentHTML('afterend', foot);
      while (g.previousSibling) g.previousSibling.remove();
      g.insertAdjacentHTML('beforebegin', head);
    } else {
      m.innerHTML = (st.items.length ? `${head}<div class="vgrid">${cards.join('')}</div>` : '') + (st.items.length && !cards.length ? '<div class="hint">Tout est masqué : change la catégorie ou retire des mots exclus.</div>' : '') + foot;
    }
    shownCards = st.items.length ? cards : [];
  }

  function priceBlock(it, d) {
    const price = (d && d.price) || it.price;
    const t = V.total(price, (d && d.fee != null ? d.fee : it.fee), d ? d.ship : null);
    return `<div class="tot"><div class="trow big"><span>Total${t.shipKnown ? '' : ' hors port'}<br><small class="mu">Article ${eur(price)}, protection ${eur(t.fee)}${t.shipKnown ? `, port dès ${eur(t.ship)}` : ''}</small></span><b>${eur(t.total)}</b></div></div>`;
  }

  function estHtml(it, d) {
    const total = V.total((d && d.price) || it.price, d && d.fee != null ? d.fee : it.fee, d ? d.ship : null).total;
    const game = L.platformOf(st.eq).length > 0;
    let out = `<div class="sform vest">
      <div class="l" style="margin:0">Estimer la revente</div>
      <input id="veq" value="${esc(st.eq)}" placeholder="Nom à coter (ex. Mario Kart 8 Switch)" aria-label="Nom à coter">
      <div class="row">${game ? `<select id="vwant" aria-label="État"><option value="cib" ${wantNow() === 'cib' ? 'selected' : ''}>Complet</option><option value="loose" ${wantNow() === 'loose' ? 'selected' : ''}>Jeu seul</option><option value="neuf" ${wantNow() === 'neuf' ? 'selected' : ''}>Neuf scellé</option></select>` : ''}
        <button class="btn wide" data-vest="1" ${st.ebusy ? 'disabled' : ''}>${st.ebusy ? '<span class="spin">↻</span> Estimation…' : 'Estimer'}</button></div>
      ${game ? '' : '<div class="p mu" style="font-size:13px">Pour un jeu, ajoute la console au nom.</div>'}`;
    if (st.est) {
      const { e, blocked } = st.est;
      if (e.est == null) out += `<div class="hint">Pas assez d'annonces fiables pour donner un prix. Raccourcis ou corrige le nom.</div>`;
      // Objet hors jeu vidéo : même bloc que Prix › Tout Vinted (achat max, demande, même verdict).
      else if (st.est.tout && VH.estimUI && VH.estimUI.sheetHtml) out += VH.estimUI.sheetHtml(st.est, total, !!(d && d.ship != null));
      else {
        const gain = Math.round((e.est - total) * 100) / 100;
        const cls = gain >= Math.max(5, total * 0.3) ? 'affaire' : gain > 0 ? 'ok' : 'cher';
        const verdict = { affaire: 'Bonne affaire', ok: 'Marge faible', cher: 'Trop cher pour revendre' }[cls];
        out += `<div class="cote" style="border:0;padding:0">
          <div class="l">Revente estimée</div><div class="v">${eur(e.est)}</div>
          <span class="vd ${cls}">${verdict}</span>
          <div class="trow"><span>Coût total${d && d.ship != null ? '' : ' hors port'}</span><b>${eur(total)}</b></div>
          <div class="trow big"><span>Bénéfice potentiel</span><b class="${gain > 0 ? 'gain' : 'perte'}">${gain > 0 ? '+' : ''}${eur(gain)}</b></div>
          ${e.conf === 'faible' ? '<div class="p">Prix peu sûr : peu d\'annonces comparables.</div>' : ''}
        </div>`;
      }
      if (blocked.length) out += `<div class="hint">Bloqué : ${blocked.map((id) => C.SOURCES.find((s) => s.id === id).name).join(', ')}. Débloque dans Prix.</div>`;
    }
    return out + '</div>';
  }

  function aiHtml(it, d) {
    if (!A.key() || st.keyForm) {
      return `<div class="sform vai-box">
        <div class="l" style="margin:0">Identifier par la photo</div>
        <div class="p" style="font-size:14px">L'IA reconnaît les jeux sur les photos. Il faut une clé : Gemini, gratuite (aistudio.google.com), ou Claude, payante (platform.claude.com).</div>
        <input id="vkey" type="password" autocomplete="off" placeholder="Clé API (AIza…, AQ.… ou sk-ant-…)" aria-label="Clé API" value="">
        <div class="row"><button class="btn wide" data-vkey="1">Enregistrer la clé</button>${A.key() ? '<button class="btn g" data-vkeycancel="1">Annuler</button>' : ''}</div>
      </div>`;
    }
    const a = aiGet(it.id);
    const total = V.total((d && d.price) || it.price, d && d.fee != null ? d.fee : it.fee, d ? d.ship : null).total;
    let body = '';
    if (!a) body = `<div class="row"><button class="btn g wide" data-vai="1">Identifier les jeux sur les photos</button></div>`;
    else if (a.busy) body = '<div class="hint"><span class="spin">↻</span> Analyse des photos…</div>';
    else if (!a.ok) body = `<div class="hint">${esc(a.why === 'nokey' ? 'Ajoute ta clé API.' : a.why)}</div><div class="row"><button class="btn g wide" data-vai="1">Réessayer</button></div>`;
    else if (!a.jeux.length) body = `<div class="hint">${a.objet ? `Ce n'est pas un jeu vidéo : ${esc(a.objet)}.` : 'Aucun jeu reconnu sur les photos.'}</div>${a.objet ? `<div class="row"><button class="btn g wide" data-vuse="obj">Coter « ${esc(a.objet)} »</button></div>` : ''}`;
    else {
      const rows = a.jeux.map((g, k) => {
        const c = a.cotes && a.cotes[k];
        const v = !c ? '' : c.busy ? '<span class="spin">↻</span>' : c.e.est != null ? eur(c.e.est) : '—';
        return `<div class="trow"><span><b style="font:600 15px Barlow">${esc(A.toQuery(g).q)}</b>${g.edition ? ` <small class="mu">${esc(g.edition)}</small>` : ''}<br><small class="mu">${esc(g.etat)}, identification ${esc(g.confiance)}</small> <button class="linkb" data-vuse="${k}">utiliser</button></span><b>${v}</b></div>`;
      }).join('');
      const done = a.cotes && a.cotes.every((c) => !c.busy);
      const sum = done ? a.cotes.reduce((s, c) => s + (c.e.est || 0), 0) : null;
      const gain = sum != null ? Math.round((sum - total) * 100) / 100 : null;
      body = rows + (a.jeux.length > 1 && sum != null ? `<div class="trow big"><span>Revente des ${a.jeux.length} jeux</span><b>${eur(sum)}</b></div>
        <div class="trow"><span>Bénéfice potentiel (coût ${eur(total)})</span><b class="${gain > 0 ? 'gain' : 'perte'}">${gain > 0 ? '+' : ''}${eur(gain)}</b></div>` : '')
        + '<div class="p mu" style="font-size:13px">L\'IA peut se tromper : vérifie sur les photos.</div>';
    }
    return `<div class="sform vai-box"><div class="row" style="justify-content:space-between;align-items:baseline"><span class="l" style="margin:0">Identification par la photo</span><button class="linkb" data-vkeyedit="1">clé API</button></div>${body}</div>`;
  }

  // Fiche : les photos ne sont refaites que si elles changent (sinon chaque étape IA / cote les rechargeait
  // et ramenait le défilement des photos à la première).
  let shownPhotos = null;
  function renderSheet() {
    const it = st.open;
    if (!it) return;
    const d = st.detail[it.id];
    const photos = d && d.photos && d.photos.length ? d.photos : it.img ? [it.img] : [];
    const meta = [d && d.brand || it.brand, d && d.size || it.size, d && d.cond || it.cond].filter(Boolean);
    const ph = `<div class="vphotos">${photos.map((p) => `<img src="${esc(p)}" alt="" decoding="async">`).join('') || '<div class="vimg"></div>'}</div>`;
    const sh = $('vsheet'), body = `<div class="vbody">
        <h2 class="vtitle">${esc((d && d.title) || it.title)}</h2>
        ${meta.length ? `<div class="p mu">${esc(meta.join(', '))}</div>` : ''}
        ${priceBlock(it, d)}
        <div class="row"><a class="btn g wide" href="${esc(it.url)}">Voir sur Vinted</a><button class="btn g wide" data-vstock="1">Ajouter au stock</button></div>
        ${estHtml(it, d)}
        ${aiHtml(it, d)}
        <div class="l">Description</div>
        ${st.dbusy && !d ? '<div class="hint"><span class="spin">↻</span> Chargement de l\'annonce…</div>'
          : d && d.description ? `<div class="vdesc">${esc(d.description)}</div>`
          : '<div class="hint">Description indisponible ici : ouvre l\'annonce sur Vinted.</div>'}
        ${d && (d.user || d.fav != null || d.views != null) ? `<div class="p mu" style="margin-top:10px">${esc([d.user && `Vendu par ${d.user}${d.rating ? ` (${String(d.rating).replace('.', ',')}/5${d.reviews ? `, ${d.reviews} avis` : ''})` : ''}`, d.city, d.fav != null && `${d.fav} favoris`, d.views != null && `${d.views} vues`].filter(Boolean).join(', '))}</div>` : ''}
      </div>`;
    const old = sh.querySelector(':scope > .vbody');
    if (ph === shownPhotos && old && sh.querySelector(':scope > .vphotos')) { old.outerHTML = body; return; }
    shownPhotos = ph;
    sh.innerHTML = `
      <div class="vbar"><button class="back" data-vclose="1">‹ Résultats</button></div>
      ${ph}
      ${body}`;
  }

  // ------------------------------------------------------------ événements
  $('vform').addEventListener('submit', (e) => { e.preventDefault(); search(); });
  $('vorder').value = st.order;
  $('vorder').addEventListener('change', (e) => { st.order = e.target.value; store.set('vorder', st.order); if (st.q) { st.items = []; loadPage(1); } });
  $('vm').addEventListener('click', (e) => {
    const t = e.target;
    const c = t.closest('[data-item]');
    if (c) { openItem(c.dataset.item); return; }
    const bw = t.closest('[data-bw]');
    if (bw) { store.set('exclOff', F.toggle(store.get('exclOff', []), bw.dataset.bw)); render(); return; }
    if (t.closest('[data-vmore]')) loadPage(st.page + 1);
    else if (t.closest('[data-vretry]')) loadPage(st.page || 1);
    else if (t.closest('[data-vshow]') && window.Native) Native.show('vinted');
  });
  $('vsheet').addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-vclose]')) closeItem();
    else if (t.closest('[data-vest]')) { const w = $('vwant') && $('vwant').value; if (w && w !== wantNow()) { st.want = w; st.wantSet = true; } st.eq = $('veq').value; estimate(); }
    else if (t.closest('[data-vkey]')) { const k = $('vkey').value.trim(); if (!A.validKey(k)) { $('vkey').focus(); return; } A.setKey(k); st.keyForm = false; renderSheet(); render(); queueVague(st.items); autoAi(st.open); }
    else if (t.closest('[data-vkeycancel]')) { st.keyForm = false; renderSheet(); }
    else if (t.closest('[data-vkeyedit]')) { st.keyForm = true; renderSheet(); }
    else if (t.closest('[data-vai]')) runAi(st.open);
    else if (t.closest('[data-vuse]')) {
      const a = aiGet(st.open.id), k = t.closest('[data-vuse]').dataset.vuse;
      if (k === 'obj') st.eq = a.objet; else { const { q, want } = A.toQuery(a.jeux[+k]); st.eq = q; if (want) { st.want = want; st.wantSet = true; } if (a.cotes && a.cotes[+k] && !a.cotes[+k].busy) st.est = a.cotes[+k]; }
      renderSheet();
    }
    else if (t.closest('[data-vstock]') && VH.stock) {
      const it = st.open, d = st.detail[it.id];
      const tot = V.total((d && d.price) || it.price, d && d.fee != null ? d.fee : it.fee, d ? d.ship : null).total;
      closeItem();
      VH.stock.openForm({ name: st.eq || it.title, buy: tot, est: st.est && st.est.e.est, where: 'Vinted' });
    }
  });
  $('vsheet').addEventListener('input', (e) => { if (e.target.id === 'veq') { st.eq = e.target.value; } });
  $('vsheet').addEventListener('change', (e) => { if (e.target.id === 'veq') renderSheet(); });
  document.querySelectorAll('[data-src]').forEach((b) => b.addEventListener('click', () => {
    if (b.disabled) return;
    document.querySelectorAll('[data-src]').forEach((x) => x.classList.toggle('on', x === b));
  }));
  // Retour depuis l'onglet Vinted ouvert pour débloquer : on relance.
  const prevShown = window.NativeShown;
  window.NativeShown = (id) => { if (!$('vm').hidden && id === 'vinted') { if (st.q) loadPage(st.page || 1); } else if (prevShown) prevShown(id); };

  // Le Java renvoie le nom du navigateur caché (« lbc#1 ») : on le ramène au nom du site pour tous les onglets.
  const innerShown = window.NativeShown;
  window.NativeShown = (id) => innerShown(String(id).split(/[#~]/)[0]);

  $('vq').value = store.get('vlast', '');
  render();
  // Pour le radar : même calcul de cote, et la fiche d'une annonce hors de la grille.
  VH.vsearch = { estimateFor, open: (it) => { if (!it) return; st.extra[it.id] = it; openItem(it.id); } };
})();
