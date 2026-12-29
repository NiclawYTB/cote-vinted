// lotapp — mode « Lot » : une liste de jeux → tableau Vinted / LBC / Micromania / prix conseillé + totaux.
// Mots-clés : setMode, runLot, worker, compute, priced, view, render, details, editHtml, tableText, remember, loadLot, NativeShown.
(() => {
  const L = VH.lot, C = VH.core;
  const $ = (id) => document.getElementById(id);
  const { eur, esc, store } = C;
  const src = (id) => C.SOURCES.find((s) => s.id === id);
  const IDS = ['vinted', 'lbc', 'ebay', 'pricecharting', 'micromania'];
  const POOL = 6; // jeux traités en parallèle (chaque site a plusieurs voies, voir app.js)
  const st = { rows: [], busy: false, stop: false, open: null, askLot: null, mode: store.get('mode', 'one'), listing: null, bought: false, copied: null,
    // v45 : langue des boîtes (tout le lot), marques par jeu { clé: { p: prix à la main, f: boîte étrangère } }, décote %, achat max %.
    box: false, marks: {}, cut: 20, rate: 40, histId: null, newLot: false, boxNew: false, ranText: null, delLot: null };
  const LP = VH.lotplan, LC = VH.lotcalc;
  { const o = store.get('lotOpt', null) || {}; st.box = !!o.box; st.marks = o.marks || {}; st.cut = LC.cutOf(store.get('lotCut', LC.CUT)); st.rate = LC.rateOf(store.get('lotRate', 40)); }

  // ------------------------------------------------------------ onglets Cote / Lot
  const MODES = { cat: ['catH', 'cm'], srch: ['srchH', 'vm'], one: ['one', 'm'], lot: ['lotH', 'lm'], stock: ['stockH', 'sm'] };
  const TITLES = { cat: 'Catalogue', srch: 'Recherche', one: 'Cote', lot: 'Lot', stock: 'Stock' };
  function setMode(m) {
    if (!MODES[m]) m = 'one';
    st.mode = m;
    store.set('mode', m);
    for (const [k, ids] of Object.entries(MODES)) ids.forEach((id) => { $(id).hidden = k !== m; });
    $('title').textContent = TITLES[m];
    document.body.dataset.mode = m;
    if (m !== 'cat') document.querySelector('header').classList.remove('sub');
    else if (VH.catalogUI) VH.catalogUI.open(null);
    window.scrollTo(0, 0);
    document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    (VH.modeHooks || []).forEach((f) => f(m));
  }
  VH.setMode = setMode;
  document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

  // Retour d'un onglet « Débloquer / Se connecter » : relance les sources en échec du lot.
  const prevShown = window.NativeShown;
  window.NativeShown = (id) => (st.mode === 'lot' ? retrySource(id) : prevShown && prevShown(id));

  // ------------------------------------------------------------ calcul
  const K = VH.cotes;
  // État coté pour une ligne : celui choisi, sauf cartouche Game Boy, GBA, NES, Super Nintendo ou N64 sans mention de la boîte.
  const wantOf = (row) => L.wantFor(row.query, $('lcond').value);
  // Mes prix (guide.js) : ta cote, puis ton guide. Remplacent une cote introuvable, signalent un gros écart.
  const G = VH.guide, mineOf = (row) => (G ? G.find(row.query, wantOf(row)) : null);
  let first = store.get('mesprix', false) === true;
  const withMine = (row, e) => (e.est == null && Object.values(row.res).some((r) => r.status === 'loading') ? e : G ? G.mix(e, mineOf(row)) : e);
  // « Mes prix d'abord » : jeu trouvé dans tes prix → aucun site interrogé.
  function fromMine(row) {
    const h = first ? mineOf(row) : null;
    if (!h || !G.usable(h)) return false;
    row.saved = { at: h.at, mine: true }; row.e = G.toEst(h); row.s = {}; row.res = {};
    return true;
  }
  function compute(row) {
    if (row.saved) return;
    const r = row.res, q = row.query, ok = (id) => r[id] && r[id].status === 'ok';
    const want = wantOf(row);
    const raw = Object.fromEntries(IDS.filter(ok).map((id) => [id, r[id].items]));
    const { e, s } = L.estimateWant(q, raw, want); // jeu seul : déduit du complet si peu d'annonces « seul »
    row.s = s;
    row.e = withMine(row, e);
    // Toutes les sources ont répondu → la cote est sauvegardée pour la prochaine fois.
    if (IDS.every((id) => r[id] && r[id].status !== 'loading') && IDS.some(ok)) K.put(q, want, e, s); // jamais ton prix, seulement la cote calculée
  }
  // Cote sauvegardée récente → reprise telle quelle, sans interroger les sites.
  function fromSave(row) {
    if (fromMine(row)) return true;
    const c = K.get(row.query, wantOf(row));
    if (!c) return false;
    row.saved = c; row.s = c.s; row.res = {}; row.e = withMine(row, c.e);
    return true;
  }

  async function fetchRow(row, ids, force) {
    if (fromMine(row) || (!force && fromSave(row))) { renderSoon(); return; }
    row.saved = null;
    await Promise.all(ids.map(async (id) => {
      if (st.stop) return;
      row.res[id] = { status: 'loading' };
      renderSoon();
      row.res[id] = await C.fetchSrc(src(id), row.search, force, 'lot');
      compute(row);
      renderSoon();
    }));
  }

  // ------------------------------------------------------------ prix final (v45)
  // row.e reste la cote de la version française ; tout ce qui s'affiche, s'additionne ou se copie passe par priced().
  const mark = (row) => st.marks[row.key] || {};
  const boxOf = (row) => { const m = mark(row); return m.f != null ? m.f : row.box != null ? row.box : st.box; };
  const priced = (row) => LC.price(row.e, { hand: mark(row).p, foreign: boxOf(row), cut: st.cut, want: wantOf(row), acc: L.isAcc(row.query) });
  const view = () => { share(); return st.rows.map((r) => { const p = priced(r); return { query: r.query, plat: r.plat, qty: r.qty || 1, est: p.est, want: wantOf(r), foreign: p.foreign, mine: p.hand || p.cut > 0 || !!(r.e && r.e.mine) }; }); }; // mine : prix qui ne vient pas (seulement) de la cote calculée → ne sert pas à mesurer sa précision
  const lotTotals = (v) => L.totals(LC.units(v || view()).map((r) => r.est), st.askLot, st.rate / 100);
  // Même jeu écrit deux fois avec une langue différente : une seule recherche, la 2e ligne reprend la cote de la 1re.
  const leads = () => st.rows.filter((r) => !r.twin);
  const share = () => { for (const r of st.rows) if (r.twin) { const t = r.twin; r.res = t.res; r.s = t.s; r.e = t.e; r.saved = t.saved; } };
  const toRows = (lines) => {
    const first = new Map();
    return lines.map((l) => {
      const r = { ...l, search: l.query.toLowerCase(), res: {}, s: {}, e: null }, k = LC.nameKey(l.query);
      if (first.has(k)) r.twin = first.get(k); else first.set(k, r);
      return r;
    });
  };
  const saveOpt = () => store.set('lotOpt', { box: st.box, marks: st.marks });
  function setMark(row, o) {
    const m = { ...mark(row), ...o };
    for (const k of Object.keys(m)) if (m[k] == null) delete m[k];
    if (Object.keys(m).length) st.marks[row.key] = m; else delete st.marks[row.key];
    saveOpt(); remember();
  }
  // Liste effacée ou nouvelle photo : au prochain calcul, les prix à la main et la langue du lot d'avant ne comptent plus.
  function freshLot() { st.newLot = true; if (!st.boxNew) $('lbox').value = ''; }

  // Derniers lots : le lot affiché est gardé dès qu'il est estimé, puis suivi (prix demandé, prix à la main…).
  function remember() {
    if (st.busy || st.newLot || !st.rows.length || $('lq').value !== st.ranText) return;
    const v = view(), t = lotTotals(v);
    if (!t.priced) return;
    const nn = (x) => (x == null ? undefined : x);
    const r = LC.histPut(store.get('lotHist', []), { id: st.histId || 'l' + Date.now().toString(36), at: Date.now(), t: (st.listing && st.listing.title) || '', c: $('lcond').value, b: st.box, ask: nn(st.askLot), sum: t.sum, max: t.maxBuy, n: LC.units(v).length,
      g: st.rows.map((x, i) => ({ q: x.query, n: x.qty, x: nn(x.box), e: x.e ? nn(x.e.est) : undefined, p: mark(x).p, f: mark(x).f, v: nn(v[i].est) })) });
    st.histId = r.id;
    store.set('lotHist', r.list);
  }
  // Lot gardé → même liste, mêmes prix, aucune requête : cote en mémoire si elle est encore valable, sinon celle gardée avec le lot.
  function loadLot(id) {
    const h = store.get('lotHist', []).find((x) => x.id === id);
    if (!h || st.busy) return;
    $('lq').value = st.ranText = LC.histText(h);
    store.set('lotText', st.ranText);
    syncClear();
    $('lprice').value = h.ask != null ? String(h.ask).replace('.', ',') : '';
    $('lbox').value = h.b ? 'etr' : '';
    $('lcond').value = h.c || 'cib';
    Object.assign(st, { askLot: h.ask != null ? h.ask : null, box: !!h.b, marks: {}, listing: null, open: null, bought: false, lotId: null, histId: h.id, newLot: false, boxNew: false, delLot: null, stop: false });
    st.rows = toRows(LC.readLines(st.ranText));
    const by = new Map(h.g.map((g) => [LC.nameKey(g.q) + '|' + (g.x == null ? '' : g.x), g]));
    for (const r of st.rows) {
      const g = by.get(LC.nameKey(r.query) + '|' + (r.box == null ? '' : r.box)) || {};
      if (g.p != null || g.f != null) st.marks[r.key] = JSON.parse(JSON.stringify({ p: g.p, f: g.f }));
      if (!r.twin && !fromSave(r)) {
        r.saved = { at: h.at };
        r.e = { est: g.e != null ? g.e : null, basis: 'prix gardés avec ce lot', flags: g.e != null ? [] : ['aucune annonce fiable'], conf: null, confWhy: [] };
      }
    }
    saveOpt();
    render();
    window.scrollTo(0, $('lm').offsetTop || 0);
  }

  async function runLot(force) {
    const text = $('lq').value;
    store.set('lotText', text);
    const lines = LC.readLines(text);
    if (!lines.length || st.busy) return;
    if (st.newLot || !lines.some((l) => st.rows.some((r) => r.key === l.key))) st.histId = null;
    if (st.newLot) st.marks = {};
    st.marks = Object.fromEntries(lines.filter((l) => st.marks[l.key]).map((l) => [l.key, st.marks[l.key]]));
    st.box = $('lbox').value === 'etr'; st.newLot = st.boxNew = false; st.ranText = text;
    saveOpt();
    st.rows = toRows(lines);
    st.busy = true; st.stop = false; st.open = null; st.bought = false; st.lotId = null;
    render();
    let next = 0;
    const todo = leads();
    const worker = async () => { while (!st.stop && next < todo.length) await fetchRow(todo[next++], IDS, !!force); };
    await Promise.all(Array.from({ length: POOL }, worker));
    st.busy = false;
    remember();
    soft();
  }

  async function retrySource(id) {
    const bad = leads().filter((r) => r.res[id] && ['blocked', 'login', 'error'].includes(r.res[id].status));
    if (!bad.length) return;
    st.busy = true; st.stop = false;
    for (const row of bad) { if (st.stop) break; await fetchRow(row, [id], true); }
    st.busy = false;
    remember();
    soft();
  }

  // ------------------------------------------------------------ rendu
  const ICON = { loading: '<span class="spin">↻</span>', blocked: '<span class="mu">bloqué</span>', login: '<span class="mu">connexion</span>', error: '<span class="mu">erreur</span>', empty: '—' };
  function cell(row, id, stats) {
    const r = row.res[id];
    if (!r && !row.saved) return '<span class="mu">·</span>';
    if (r && r.status !== 'ok') return ICON[r.status] || '—';
    if (!stats || !stats.n && !Number.isFinite(stats.med)) return '<span class="mu">—</span>';
    if (stats.n === 0) return '<span class="mu">—</span>';
    return `${eur(stats.med)}${id === 'micromania' && !stats.used ? '<sup>neuf</sup>' : ''}`;
  }
  const CONF = { 'élevée': '<i class="dot élevée"></i>', moyenne: '<i class="dot moyenne"></i>', faible: '<i class="dot faible"></i>' };
  const FLAG = { 'recherché': 'recherché', 'édition spéciale': 'édition spéciale', '1 à 3 € seulement': '1 à 3 €', 'données faibles': 'peu de données', 'aucune annonce fiable': 'pas de prix',
    'forte concurrence': 'concurrence', 'peu d\'offres': 'rare en vente', 'réédition éco (vaut moins)': 'réédition', 'neuf scellé ≫ occasion': 'neuf ≫ occasion' };
  // Mentions d'une ligne. Boîte en carton : l'état retenu est toujours écrit, même pour une cote reprise de la sauvegarde.
  const rowFlags = (r, e, p) => {
    const fl = e.flags.map((f) => FLAG[f] || f), w = wantOf(r);
    if (e.est != null && L.isCarton(r.query) && w !== 'neuf' && !fl.some((f) => /boîte/.test(f))) fl.push(w === 'loose' ? 'cartouche sans boîte' : 'avec sa boîte en carton');
    return [r.qty > 1 && `${r.qty} exemplaires, prix pour un`, p.hand && 'ton prix', p.foreign && `boîte étrangère${p.cut ? `, -${p.cut} %` : ''}`, ...fl].filter(Boolean);
  };
  const flagHtml = (f) => `<span class="flag">${esc(FLAG[f] || f)}</span>`;

  // Rendus groupés : les réponses des sites arrivent en rafale (cache, plusieurs voies) → un rendu par image au plus.
  // render() reste immédiat (clics, fin d'estimation) ; onglet caché → rendu fait à son ouverture.
  let rq = 0, stale = false;
  const renderSoon = () => { if (!rq) rq = window.requestAnimationFrame ? requestAnimationFrame(() => { rq = 0; soft(); }) : setTimeout(() => { rq = 0; soft(); }, 16); };
  // Pendant que tu tapes un prix dans le tableau, il n'est pas redessiné (le clavier se fermerait) : c'est fait en sortant de la case.
  let late = false;
  const typing = () => { const a = document.activeElement; return !!a && a.tagName === 'INPUT' && $('lm').contains(a); };
  const soft = () => { if (typing()) late = true; else render(); };
  (VH.modeHooks = VH.modeHooks || []).push((m) => { if (m === 'lot' && stale) render(); });
  function render() {
    if (rq) { if (window.cancelAnimationFrame) cancelAnimationFrame(rq); else clearTimeout(rq); rq = 0; }
    if ($('lm').hidden) { stale = true; return; }
    stale = late = false;
    share();
    const rows = st.rows;
    minePut();
    $('lgo').disabled = st.busy;
    $('lgo').innerHTML = st.busy ? '<span class="spin">↻</span>' : 'Estimer';
    $('lstop').hidden = !st.busy;
    if (!rows.length) { $('lm').innerHTML = `<div class="hint">Ajoute le prix du lot pour savoir s'il vaut le coup.</div>${histHtml()}`; return; }
    const done = rows.filter((r) => r.saved || IDS.every((id) => r.res[id] && r.res[id].status !== 'loading')).length;
    const nSaved = rows.filter((r) => r.saved && !r.saved.mine).length;
    const v = view(), all = LC.units(v), tot = lotTotals(v), top = LC.top(v);
    const blocked = IDS.filter((id) => rows.some((r) => r.res[id] && ['blocked', 'login'].includes(r.res[id].status)));

    const auto = rows.some((r) => wantOf(r) !== $('lcond').value);
    const V3 = { bon: ['affaire', 'Bon prix'], juste: ['ok', 'Négocie'], cher: ['cher', 'Trop cher'] }[tot.verdict];
    // Bénéfice prévu : celui du plan conseillé (petits jeux regroupés), pas la somme à l'unité.
    const pl = V3 && !st.busy ? LP.plan(all, st.askLot, $('lcond').value) : null;
    const kpi = (l, v, n) => `<div><span>${l}</span><b>${eur(v)}</b><small>${n}</small></div>`;
    $('lm').innerHTML = `
      ${st.busy ? `<div class="hint"><span class="spin">↻</span> ${done} jeux sur ${rows.length}</div>` : ''}
      ${blocked.length ? `<div class="warn">${blocked.map((id) => `<button class="mini" data-show="${id}">${rows.some((r) => r.res[id] && r.res[id].status === 'login') ? 'Se connecter à' : 'Débloquer'} ${src(id).name}</button>`).join(' ')}</div>` : ''}
      ${listingHtml()}
      ${tot.priced ? `<section class="res"><div class="l">Achat max du lot : ${st.rate} % de la valeur${tot.small ? ` (${st.rate / 2} % pour les jeux à 3 € ou moins)` : ''}</div><div class="v">${eur(tot.maxBuy)}</div>
        <div class="side">${V3 ? `${pl ? '' : `<span class="vd ${V3[0]}">${V3[1]}</span>`}<span>${eur(st.askLot)} demandés</span>` : ''}<span class="mu">${tot.missing ? `${tot.missing} sans prix` : `${tot.priced} jeu${tot.priced > 1 ? 'x' : ''}`}</span></div>
        ${pl ? `<div class="ever ${V3[0]}"><span class="vd">${V3[1]}</span><b class="eg">${pl.profit > 0 ? '+' : ''}${eur(pl.profit)}, x${(pl.revenue / st.askLot).toFixed(1).replace('.', ',')}</b><span class="p">Bénéfice prévu : revente à ${eur(Math.round(pl.revenue * 100) / 100)} en ${pl.count} annonce${pl.count > 1 ? 's' : ''} (plan conseillé).${tot.missing ? ` ${tot.missing > 1 ? `Les ${tot.missing} jeux sans prix comptent` : 'Le jeu sans prix compte'} pour 1 € au plus.` : ''}</span></div>` : ''}
        ${!st.busy && top.big ? `<div class="alt">${top.list.length > 1 ? `${top.list.length} jeux font` : '1 jeu fait'} ${top.pct} % de la valeur : <b>${top.list.map((r) => esc(r.query)).join(', ')}</b>. À vérifier avec le vendeur.</div>` : ''}
        <div class="ekpi">${kpi('Valeur', tot.sum, 'à l\'unité')}${kpi('En un lot', tot.quick, 'vente rapide')}${kpi('1re offre', tot.nego, 'pour négocier')}</div>
        ${!st.busy ? `<div class="row">${st.bought && st.lotId ? '<button class="btn wide" id="lseelot">Voir dans le stock</button>' : `<button class="btn wide" id="lstock" ${st.bought ? 'disabled' : ''}>${st.bought ? 'Lot acheté, en stock' : "J'achète ce lot"}</button>`}</div>` : ''}
      </section>` : ''}
      <div class="tw"><table class="lt">
        <thead><tr><th>Jeu</th><th>Vinted</th><th>Prix</th></tr></thead>
        <tbody>${rows.map((r, i) => {
          const e = r.e || { flags: [] }, p = priced(r);
          return `<tr data-i="${i}" class="${st.open === i ? 'sel' : ''}">
            <td class="g">${esc(r.query)}${r.qty > 1 ? ` x${r.qty}` : ''}${(() => { const fl = rowFlags(r, e, p); return fl.length ? `<span class="fl">${esc(fl.join(', '))}</span>` : ''; })()}</td>
            <td>${cell(r, 'vinted', r.s.vinted)}</td>
            <td class="c">${p.est != null ? `${p.hand ? '' : CONF[e.conf] || ''}<b>${eur(p.est)}</b>` : `<span class="mu">${!st.busy || e.flags.includes('aucune annonce fiable') ? '—' : '<span class="spin">↻</span>'}</span>`}</td></tr>
            ${st.open === i ? `<tr class="det"><td colspan="3">${details(r)}</td></tr>` : ''}`;
        }).join('')}</tbody></table></div>
      <div class="legend"><span><i class="dot élevée"></i>sûr</span><span><i class="dot moyenne"></i>à vérifier</span><span><i class="dot faible"></i>peu sûr</span></div>
      ${auto ? '<div class="hint">Jeux rétro cotés sans boîte : ajoute « complet » au nom si elle est là.</div>' : ''}
      ${st.bought ? planHtml() : ''}
      ${!st.busy ? `<div class="folds">${tot.priced ? sellHtml(all) + negoHtml(tot) : ''}${v.some((r) => r.foreign) ? cutHtml() : ''}${tot.priced ? copyHtml() : ''}${histHtml()}</div>` : ''}
      ${nSaved && !st.busy ? '<div class="row"><button class="btn g wide" data-lforce="1">Tout recalculer</button></div>' : ''}`;
  }

  // Annonce Vinted collée : résumé du prix réel (article + protection + port).
  function listingHtml() {
    const l = st.listing;
    if (!l) return '';
    return `<div class="tot lcard">
      <div class="l">${esc(l.title || 'Annonce Vinted')}</div>
      <div class="trow"><span>Prix de l'annonce</span><b>${eur(l.price)}</b></div>
      <div class="trow"><span>Protection acheteurs${l.feeEstimated ? ' <small class="mu">(calculée)</small>' : ''}</span><b>${eur(l.fee)}</b></div>
      <div class="trow"><span>Port${l.ship != null ? ' <small class="mu">à partir de</small>' : ''}</span><b>${l.ship != null ? eur(l.ship) : '<small class="mu" style="font:400 14px Barlow">selon transporteur</small>'}</b></div>
      <div class="trow big"><span>Coût réel du lot</span><b>${eur(l.total)}</b></div>
      <div class="row"><a class="btn g wide" href="${esc(l.url)}" style="text-decoration:none;display:flex;align-items:center;justify-content:center">Voir l'annonce</a></div>
    </div>`;
  }

  // Décote « boîte étrangère » : un réglage, pas une vérité.
  function cutHtml() {
    return VH.fold('lcut', 'Décote boîte étrangère', `<div class="row lcutr"><input id="lcut" inputmode="numeric" enterkeyhint="done" value="${st.cut}" aria-label="Décote en pourcentage"><span>% en moins que la version française</span></div>
      <div class="p">C'est une estimation : ajuste-la d'après tes ventes. Les jeux sans boîte ne sont pas concernés.</div>`, `-${st.cut} %`);
  }
  function copyHtml() {
    const b = (k, l) => `<button class="btn g wide" data-lcopy="${k}">${st.copied === 'c' + k ? 'Copié' : l}</button>`;
    return VH.fold('lcopy', 'Copier la liste', `<div class="row">${b('list', 'Liste')}${b('price', 'Liste + prix')}${b('table', 'Tableau')}</div>`);
  }
  function histHtml() {
    const list = st.busy ? [] : store.get('lotHist', []);
    if (!list.length) return '';
    return VH.fold('lhist', 'Derniers lots', list.map((h) => `<div class="lh"><button class="lotc" data-lh="${esc(h.id)}"><b class="n">${esc(h.t || h.g.slice(0, 2).map((g) => g.q).join(', ') + (h.g.length > 2 ? '…' : ''))}</b>
      <span class="mu">${new Date(h.at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}, ${h.n} jeu${h.n > 1 ? 'x' : ''}, valeur ${eur(h.sum)}${h.ask != null ? `, demandé ${eur(h.ask)}` : ''}</span></button>
      <button class="mini g" data-lhx="${esc(h.id)}" aria-label="Supprimer ce lot de la liste">${st.delLot === h.id ? 'Supprimer ?' : '✕'}</button></div>`).join(''), `(${list.length})`);
  }

  // Messages au vendeur, prêts à copier. Le premier fait confirmer les jeux qui portent la valeur.
  function messages(tot) {
    const v = view(), l = LC.top(v).list;
    const t = LC.checkText(l, l.every((r) => r.want === 'loose'));
    return [...(t ? [{ label: 'Avant d\'acheter : vérifier les jeux qui comptent', text: t }] : []), ...LP.messages(tot, st.askLot)];
  }
  function negoHtml(tot) {
    const msgs = messages(tot);
    if (!msgs.length) return '';
    return VH.fold('nego', 'Message au vendeur', `<div class="tot nego">
      ${msgs.map((m, k) => `<div class="msg"><div class="p"><b>${esc(m.label)}</b></div><div class="mtext">${esc(m.text)}</div>
        <button class="linkb" data-lmsg="${k}">${st.copied === 'm' + k ? 'Copié' : 'Copier'}</button></div>`).join('')}
</div>`);
  }

  // Vendre à l'unité ou en lot (v41) : trois façons de revendre, la conseillée en premier plan.
  function sellHtml(all) {
    const c = LP.compare(all, st.askLot, $('lcond').value);
    if (!c.best) return '';
    const line = (o) => `<div class="trow${o.id === c.best ? ' big' : ''}"><span>${o.id === c.best ? '✓ ' : ''}${esc(o.label)}, ${o.count} annonce${o.count > 1 ? 's' : ''}<small class="mu"> · ${eur(o.perListing)} par annonce${o.profit != null ? ` · ${o.profit >= 0 ? '+' : ''}${eur(o.profit)}` : ''}</small></span><b>${eur(o.revenue)}</b></div>`;
    const order = [c.options.find((o) => o.id === c.best), ...c.options.filter((o) => o.id !== c.best)];
    return VH.fold('sell', 'Vendre à l\'unité ou en lot ?', `<div class="tot sell">
      ${order.map(line).join('')}
      <div class="p">${esc(c.why)}</div>
    </div>`);
  }

  // Plan de revente (une fois le lot acheté).
  function currentPlan() {
    return LP.plan(LC.units(view()), st.askLot, $('lcond').value);
  }
  function planHtml() {
    const p = currentPlan();
    const row = (x, k, kind) => `<div class="trow"><span>${esc(x.title)}${x.games && x.games.length > 1 ? `<small class="mu" style="display:block">${esc(x.games.join(', '))}</small>` : ''} <button class="linkb" data-ltitle="${kind}${k}">${st.copied === kind + k ? 'copié' : 'copier le titre'}</button></span><b>${eur(x.price)}</b></div>`;
    return `<div class="tot plan"><div class="l">Plan de revente</div>
      ${p.solo.length ? `<div class="p" style="margin-top:6px"><b>À vendre seuls</b> (${LP.SOLO_MIN} € et plus)</div>${p.solo.map((x, k) => row(x, k, 's')).join('')}` : ''}
      ${p.lots.length ? `<div class="p" style="margin-top:10px"><b>En mini-lots</b> (jeux à moins de ${LP.SOLO_MIN} €, regroupés par console)</div>${p.lots.map((x, k) => row(x, k, 'l')).join('')}` : ''}
      <div class="trow big"><span>Revente prévue (${p.count} annonce${p.count > 1 ? 's' : ''})</span><b>${eur(p.revenue)}</b></div>
      ${p.cost != null ? `<div class="trow"><span>Bénéfice prévu (coût ${eur(p.cost)})</span><b class="${p.profit > 0 ? 'gain' : 'perte'}">${p.profit > 0 ? '+' : ''}${eur(p.profit)}</b></div>` : ''}
      <div class="row"><button class="btn g wide" data-lplan="1">${st.copied === 'plan' ? 'Plan copié' : 'Copier le plan'}</button></div>
    </div>`;
  }
  function copyText(t, tag) {
    const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); st.copied = tag; } catch (_) {}
    ta.remove(); render();
  }

  // Haut du détail d'un jeu : prix à la main et langue de la boîte.
  const mineName = (r) => (boxOf(r) ? `${r.query} (boîte étrangère)` : r.query); // prix d'une boîte étrangère : jamais gardé sous le nom de la version française
  function mineCote(r) { const M = VH.mesCotes, p = priced(r); return M && p.hand ? M.makeCote({ name: mineName(r), want: wantOf(r), cote: p.est }).cote || null : null; }
  function isKept(r) { const M = VH.mesCotes, c = mineCote(r); if (!c) return false; const k = M.cardKey(c.name, c.plat, c.want); return store.get('mescotes', []).some((m) => m.cote === c.cote && M.cardKey(m.name, m.plat, m.want) === k); }
  function keepMine(r) {
    const c = mineCote(r);
    if (!c) return;
    store.set('mescotes', LC.upsertMine(store.get('mescotes', []), c, VH.mesCotes.cardKey).list);
    if (VH.reloadMine) VH.reloadMine();
  }
  function editHtml(r) {
    const p = priced(r), etr = boxOf(r);
    return `<div class="lme">
      <label for="lhand"><b>Mettre mon prix</b>${r.qty > 1 ? ' (pour un exemplaire)' : ''}</label>
      <div class="row"><input id="lhand" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="${p.auto != null ? eur(p.auto) : 'Prix en €'}" value="${p.hand ? String(p.est).replace('.', ',') : ''}"><button class="btn" data-lhand="ok">OK</button></div>
      ${p.hand ? `<div class="row"><button class="btn g wide" data-lhand="app">${p.auto != null ? `Prix de l'appli : ${eur(p.auto)}` : 'Enlever mon prix'}</button><button class="btn g wide" data-lhand="keep" ${isKept(r) ? 'disabled' : ''}>${isKept(r) ? 'Dans Mes cotes' : 'Garder dans Mes cotes'}</button></div>` : ''}
      <div class="seg" role="group" aria-label="Langue de la boîte"><button data-lbx="fr" class="${etr ? '' : 'on'}" aria-pressed="${!etr}">Boîte française</button><button data-lbx="etr" class="${etr ? 'on' : ''}" aria-pressed="${etr}">Boîte étrangère</button></div>
      ${etr && !p.foreign ? '<div class="mu">Coté sans boîte : pas de décote.</div>' : ''}
      ${p.cut ? `<div class="mu">Version française ${eur(p.app)}, moins ${p.cut} % estimés : ${eur(p.auto)}.</div>` : ''}
    </div>`;
  }

  function details(r) {
    const e = r.e || { flags: [] }, s = r.s;
    const line = (label, x, extra) => (x && x.n ? `<div><b>${label}</b> : médiane ${eur(x.med)}, de ${eur(x.q1)} à ${eur(x.q3)}, ${x.n} annonce${x.n > 1 ? 's' : ''} sur ${x.total}${extra || ''}</div>` : '');
    const items = (x) => (x && x.items ? x.items.slice(0, 4).map((i) => `<a class="it" ${i.url ? `href="${esc(i.url)}"` : ''}><span class="t">${esc(i.title)}</span><span class="pr">${eur(i.price)}</span></a>`).join('') : '');
    return `<div class="dd">${editHtml(r)}
      ${r.saved && !r.saved.mine ? `<div class="mu">Cote sauvegardée le ${new Date(r.saved.at).toLocaleDateString('fr-FR')}.</div>` : ''}
      ${e.est != null ? `<div><b>${eur(e.est)}</b> d'après les ${esc(e.basis)}${e.sold != null ? `, vendus vers ${eur(e.sold)}` : ''}${e.ask != null ? `, bas du marché vers ${eur(e.ask)}` : ''}.</div>` : '<div>Aucune annonce fiable, donc pas de prix.</div>'}
      ${e.flags.length ? `<div>${e.flags.map(flagHtml).join('')}</div>` : ''}
      ${e.conf ? `<div>${CONF[e.conf]}Confiance ${e.conf} : ${esc(e.confWhy.join(', '))}</div>` : ''}
      ${(() => { const o = {}; for (const k of ['vinted', 'lbc', 'ebay']) for (const [w, n] of Object.entries((s[k] && s[k].out) || {})) o[w] = (o[w] || 0) + n;
        const t = Object.entries(o).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${n} ${w}`).join(', '); return t ? `<div class="mu">Annonces écartées : ${esc(t)}.</div>` : ''; })()}
      ${s.vinted && s.vinted.fav != null ? `<div>${String(s.vinted.fav).replace('.', ',')} favoris en moyenne sur Vinted</div>` : ''}
      ${line('Vinted (en vente)', s.vinted)}${items(s.vinted)}
      ${line('Leboncoin (en vente)', s.lbc)}${items(s.lbc)}
      ${line('eBay (vendus)', s.ebay)}
      ${s.pc ? `<div><b>PriceCharting</b>${s.pc.pal ? ' (PAL)' : ' (US)'} : seul ${eur(s.pc.pc.loose)}, complet ${eur(s.pc.pc.cib)}, neuf ${eur(s.pc.pc.neuf)}</div>` : ''}
      ${line('Micromania', s.mm, s.mm && !s.mm.used ? ' (prix neuf, pas d\'occasion trouvée)' : ' (occasion)')}${items(s.mm)}
      <div class="row">${IDS.map((id) => `<button class="mini g" data-show="${id}">${src(id).name}</button>`).join('')}</div>
    </div>`;
  }

  // ------------------------------------------------------------ copie (texte prêt à coller)
  function tableText() {
    const rows = st.rows;
    const v = (x) => (x && x.n ? eur(x.med) + (x.weak ? '*' : '') : '—');
    const lines = ['| Jeu | Plateforme | Prix Vinted | Prix Leboncoin | Prix Micromania | Prix de revente conseillé |', '|---|---|---|---|---|---|'];
    for (const r of rows) {
      const e = r.e || { flags: [] }, p = priced(r);
      const fl = [p.hand && 'ton prix', p.foreign && `boîte étrangère${p.cut ? `, -${p.cut} %` : ''}`, ...e.flags].filter(Boolean);
      lines.push(`| ${r.qty > 1 ? r.qty + 'x ' : ''}${r.query} | ${r.plat} | ${v(r.s.vinted)} | ${v(r.s.lbc)} | ${v(r.s.mm)}${r.s.mm && r.s.mm.n && !r.s.mm.used ? ' (neuf)' : ''} | ${p.est != null ? eur(p.est) : 'pas de prix fiable'}${fl.length ? ' — ' + fl.join(', ') : ''} |`);
    }
    const t = lotTotals();
    lines.push('', `Valeur totale (vendus séparément) : ${eur(t.sum)}`, `Prix du lot pour vendre vite : ${eur(t.quick)}`, `Prix d'achat max du lot : ${eur(t.maxBuy)} (offre de départ ${eur(t.nego)})`);
    return lines.join('\n');
  }

  // Lot acheté → chaque jeu entre au stock, le prix du lot réparti au prorata des prix conseillés.
  function toStock() {
    if (!VH.stock) return;
    const rows = LC.units(view());
    const cost = Number.isFinite(st.askLot) ? st.askLot : 0;
    const w = rows.map((r) => (r.est != null ? r.est : 1));
    const W = w.reduce((a, v) => a + v, 0) || 1;
    const items = rows.map((r, i) => ({ name: r.query, buy: Math.round((cost * w[i]) / W * 100) / 100, est: r.est, where: 'Lot', note: r.foreign ? 'Boîte étrangère' : '', mine: r.mine }));
    // Le lot garde un nom (titre de l'annonce Vinted, sinon date) pour le retrouver dans Stock › Lots.
    const d = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
    const name = st.listing && st.listing.title ? `${st.listing.title} (${d})` : `Lot de ${rows.length} article${rows.length > 1 ? 's' : ''} du ${d}`;
    st.lotId = VH.stock.addMany(items, { name, url: st.listing ? st.listing.url : null });
    st.bought = true;
    render();
  }

  // ------------------------------------------------------------ photo du lot → liste de jeux (IA) → estimation
  const A = VH.ai, V = VH.vparse;
  function aiMsg(html) { $('lai').hidden = !html; $('lai').innerHTML = html || ''; }
  function keyForm(then) {
    aiMsg(`Pour reconnaître les jeux sur une photo, l'appli a besoin d'une clé : Gemini, gratuite (aistudio.google.com, « Get API key », commence par AIza ou AQ.), ou Claude, payante (platform.claude.com, commence par sk-ant-).
      <div class="row"><input id="lkey" type="password" autocomplete="off" placeholder="Clé API (AIza…, AQ.… ou sk-ant-…)"><button class="btn" type="button" id="lkeygo">Enregistrer</button></div>`);
    $('lkeygo').onclick = () => { const k = $('lkey').value.trim(); if (!A.validKey(k)) return; A.setKey(k); aiMsg(''); if (then) then(); };
  }
  // Photo trop lourde → réduite (1568 px de côté au plus, JPEG) avant l'envoi.
  function fileToSource(file) {
    return new Promise((ok, ko) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, 1568 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok({ type: 'base64', media_type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.85).split(',')[1] });
      };
      img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('image illisible')); };
      img.src = url;
    });
  }
  // Annonce Vinted : photos + titre + description + prix réel (article + protection + port).
  async function loadListing(u) {
    const m = /vinted\.[a-z.]+\/items\/(\d+)/i.exec(u);
    if (!m) return null;
    let d = null;
    const r = await C.vinted(`https://www.vinted.fr/api/v2/items/${m[1]}/details`);
    if (r.status === 200) { try { d = V.itemDetail(JSON.parse(r.body)); } catch (_) {} }
    if (!d || !d.photos || !d.photos.length) { const p = await C.page('vintedp', u); const h = p.html ? V.itemFromHtml(p.html) : null; if (h) d = { ...h, ...(d || {}), photos: (d && d.photos && d.photos.length ? d.photos : h.photos), ship: d && d.ship != null ? d.ship : h.ship }; }
    if (!d) return null;
    const t = d.price ? V.total(d.price, d.fee, d.ship) : null;
    st.listing = { url: u, title: d.title, desc: d.description || '', photos: d.photos || [], price: d.price, fee: t && t.fee, feeEstimated: t && t.feeEstimated, ship: d.ship, total: t ? t.total : null };
    if (st.listing.total) { $('lprice').value = String(st.listing.total).replace('.', ','); st.askLot = st.listing.total; }
    render();
    return st.listing;
  }
  async function urlToSources(u) {
    if (!/vinted\.[a-z.]+\/items\/\d+/i.test(u)) return [{ type: 'url', url: u }];
    const l = st.listing && st.listing.url === u ? st.listing : await loadListing(u);
    return l ? l.photos.slice(0, 4).map((url) => ({ type: 'url', url })) : [];
  }
  async function fromPhotos(getSources) {
    if (!A.key()) { keyForm(() => fromPhotos(getSources)); return; }
    aiMsg('<span class="spin">↻</span> Lecture de la photo…');
    let sources = [];
    try { sources = await getSources(); } catch (_) {}
    if (!sources.length) { aiMsg('Aucune photo trouvée à cette adresse.'); return; }
    const r = await A.identifyLot(sources, st.listing && st.listing.photos.length ? `${st.listing.title}\n${st.listing.desc}` : '');
    if (!r.ok) { if (r.why === 'nokey') keyForm(); else aiMsg(esc(r.why)); return; }
    const lines = A.toLines(r);
    if (!lines.length) { aiMsg('Aucun jeu reconnu sur la photo. Essaie une photo plus nette, avec les titres lisibles.'); return; }
    $('lq').value = lines.join('\n');
    store.set('lotText', $('lq').value);
    syncClear();
    freshLot();
    const doubt = (r.jeux || []).filter((g) => g.confiance === 'faible').length;
    aiMsg(`${lines.length} article${lines.length > 1 ? 's' : ''} reconnu${lines.length > 1 ? 's' : ''}${doubt ? `, dont ${doubt} à vérifier` : ''}. Corrige la liste si besoin.`);
    runLot(false);
  }
  $('lfile').addEventListener('change', (e) => {
    const files = [...e.target.files].slice(0, 4);
    e.target.value = '';
    if (files.length) { st.listing = null; fromPhotos(() => Promise.all(files.map(fileToSource))); }
  });
  $('lurlgo').addEventListener('click', () => {
    const u = $('lurl').value.trim();
    if (!/^https?:\/\//.test(u)) { $('lurl').focus(); return; }
    $('lurl').value = '';
    st.listing = null;
    if (/vinted\.[a-z.]+\/items\/\d+/i.test(u)) {
      aiMsg('<span class="spin">↻</span> Lecture de l\'annonce…');
      loadListing(u).then((l) => {
        if (!l) { aiMsg('Annonce introuvable ou Vinted bloque : ouvre Vinted une fois depuis l\'onglet Recherche puis réessaie.'); return; }
        aiMsg('');
        fromPhotos(() => urlToSources(u));
      });
      return;
    }
    fromPhotos(() => urlToSources(u));
  });
  // Zone de collage : certains claviers insèrent l'image comme <img> (data: ou blob:) au lieu d'un fichier.
  $('lpaste').addEventListener('input', async () => {
    const imgs = [...$('lpaste').querySelectorAll('img')].map((i) => i.src).filter(Boolean).slice(0, 4);
    $('lpaste').innerHTML = '';
    if (!imgs.length) return;
    fromPhotos(async () => {
      const files = await Promise.all(imgs.map(async (src) => { const b = await (await fetch(src)).blob(); return new File([b], 'photo', { type: b.type || 'image/jpeg' }); }));
      return Promise.all(files.map(fileToSource));
    });
  });
  // Image collée (presse-papiers) quand l'onglet Lot est ouvert.
  document.addEventListener('paste', (e) => {
    if (st.mode !== 'lot') return;
    const files = [...((e.clipboardData && e.clipboardData.files) || [])].filter((f) => /^image\//.test(f.type));
    if (!files.length) return;
    e.preventDefault();
    $('lpaste').innerHTML = '';
    fromPhotos(() => Promise.all(files.slice(0, 4).map(fileToSource)));
  });

  // Depuis le radar : annonce déjà lue par l'IA → liste remplie directement (pas de 2e appel IA), puis estimation.
  async function openListing(u, lines, cost) {
    setMode('lot');
    st.listing = null;
    aiMsg('<span class="spin">↻</span> Lecture de l\'annonce…');
    const l = await loadListing(u);
    aiMsg(l ? '' : 'Annonce introuvable : elle est peut-être déjà vendue.');
    if (!l && cost) { $('lprice').value = String(cost).replace('.', ','); st.askLot = cost; }
    if (lines && lines.length) {
      $('lq').value = lines.join('\n');
      store.set('lotText', $('lq').value);
      syncClear();
      freshLot();
      runLot(false);
    } else if (l) fromPhotos(() => urlToSources(u));
  }
  // Photos venues d'ailleurs (extension navigateur : clic droit sur une photo de lot) → lecture IA puis estimation.
  function fromImages(srcs) { setMode('lot'); st.listing = null; fromPhotos(async () => srcs); }
  VH.lotUI = { openListing, fromImages };

  // ------------------------------------------------------------ événements
  $('lgo').addEventListener('click', () => { document.activeElement.blur(); runLot(false); });
  $('lstop').addEventListener('click', () => { st.stop = true; });
  $('lprice').addEventListener('input', (e) => { st.askLot = VH.stats.money(e.target.value); remember(); render(); });
  $('lbox').value = st.box ? 'etr' : '';
  $('lbox').addEventListener('change', (e) => { st.boxNew = true; if (st.newLot) return; st.box = e.target.value === 'etr'; saveOpt(); remember(); render(); });
  $('lrate').value = String(st.rate);
  $('lrate').addEventListener('change', (e) => { st.rate = LC.rateOf(e.target.value); store.set('lotRate', st.rate); remember(); render(); });
  // Prix à la main et décote : pris en compte à chaque chiffre, affichés en sortant de la case (OK, Entrée ou toucher ailleurs).
  $('lm').addEventListener('input', (e) => {
    if (e.target.id === 'lhand' && st.rows[st.open]) { late = true; setMark(st.rows[st.open], { p: VH.stats.money(e.target.value) }); }
    if (e.target.id === 'lcut') { late = true; st.cut = LC.cutOf(e.target.value); store.set('lotCut', st.cut); remember(); }
  });
  $('lm').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); } });
  $('lm').addEventListener('focusout', () => setTimeout(() => { if (late) soft(); }, 300)); // après le clic qui a fait sortir de la case
  $('lm').addEventListener('click', (e) => {
    const sh = e.target.closest('[data-show]');
    if (sh) { C.show(sh.dataset.show); return; }
    const cp = e.target.closest('[data-lcopy]');
    if (cp) { const k = cp.dataset.lcopy, rows = view(); copyText(k === 'table' ? tableText() : k === 'price' ? LC.priceText(rows, lotTotals(rows)) : LC.listText(rows), 'c' + k); return; }
    const row = st.rows[st.open], hb = e.target.closest('[data-lhand]'), bb = e.target.closest('[data-lbx]');
    if (hb && row) { if (hb.dataset.lhand === 'app') setMark(row, { p: null }); else if (hb.dataset.lhand === 'keep') keepMine(row); render(); return; }
    // Choix égal à ce que dit la liste ou le lot : rien à retenir, la ligne suit le réglage du lot.
    if (bb && row) { const f = bb.dataset.lbx === 'etr'; setMark(row, { f: f === (row.box != null ? row.box : st.box) ? null : f }); render(); return; }
    const lh = e.target.closest('[data-lh]'), lx = e.target.closest('[data-lhx]');
    if (lh) { loadLot(lh.dataset.lh); return; }
    if (lx) {
      const id = lx.dataset.lhx;
      if (st.delLot !== id) st.delLot = id;
      else { st.delLot = null; store.set('lotHist', store.get('lotHist', []).filter((h) => h.id !== id)); if (st.histId === id) st.histId = st.ranText = null; }
      render(); return;
    }
    if (e.target.closest('[data-lforce]')) { runLot(true); return; }
    const mb = e.target.closest('[data-lmsg]');
    if (mb) { copyText(messages(lotTotals())[+mb.dataset.lmsg].text, 'm' + mb.dataset.lmsg); return; }
    const tb = e.target.closest('[data-ltitle]');
    if (tb) { const k = tb.dataset.ltitle, p = currentPlan(); copyText((k[0] === 's' ? p.solo : p.lots)[+k.slice(1)].title, k); return; }
    if (e.target.closest('[data-lplan]')) { copyText(LP.planText(currentPlan()), 'plan'); return; }
    if (e.target.id === 'lstock') { toStock(); return; }
    if (e.target.id === 'lseelot') { VH.stock.openLot(st.lotId); return; }
    if (e.target.closest('a')) return;
    const tr = e.target.closest('tr[data-i]');
    if (tr) { const i = +tr.dataset.i; st.open = st.open === i ? null : i; render(); }
  });
  $('lq').value = store.get('lotText', '');
  // Croix : efface la liste tapée (les résultats affichés restent jusqu'à la prochaine estimation).
  const syncClear = () => { $('lclear').hidden = !$('lq').value; };
  $('lq').addEventListener('input', () => { store.set('lotText', $('lq').value); syncClear(); });
  $('lclear').addEventListener('click', () => { $('lq').value = ''; store.set('lotText', ''); syncClear(); freshLot(); $('lq').focus(); });
  syncClear();
  $('lcond').value = store.get('lcond', 'cib');
  $('lcond').addEventListener('change', async (e) => {
    store.set('lcond', e.target.value);
    // Autre état : cote sauvegardée pour cet état, sinon recalcul (les annonces déjà chargées servent si elles sont là).
    const todo = [];
    for (const r of leads()) { if (fromSave(r)) continue; if (r.saved) { r.saved = null; todo.push(r); } else compute(r); }
    render();
    if (todo.length && !st.busy) { st.busy = true; st.stop = false; for (const r of todo) { if (st.stop) break; await fetchRow(r, IDS, false); } st.busy = false; }
    remember(); soft();
  });
  // Interrupteur « Mes prix d'abord ». Activé : appliqué tout de suite (aucune recherche). Désactivé : au prochain « Estimer ».
  function minePut() {
    const n = G ? G.count() : 0, k = st.rows.filter((r) => r.saved && r.saved.mine).length;
    $('lfirst').checked = first;
    $('lfirstn').textContent = !n ? 'Aucun prix : Catalogue › Mes cotes' : k ? `${k} jeu${k > 1 ? 'x' : ''} sans recherche` : `${n} prix à toi`;
  }
  $('lfirst').addEventListener('change', (e) => {
    first = e.target.checked;
    store.set('mesprix', first);
    if (first && !st.busy) leads().forEach(fromMine);
    remember(); render(); minePut();
  });
  (VH.modeHooks = VH.modeHooks || []).push((m) => { if (m === 'lot') minePut(); });
  setMode(st.mode);
  render();
})();
