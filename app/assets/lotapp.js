// lotapp — mode « Lot » : une liste de jeux → tableau Vinted / LBC / Micromania / prix conseillé + totaux.
// Mots-clés : setMode, runLot, worker, compute, render, details, copyTable, NativeShown.
(() => {
  const L = VH.lot, C = VH.core;
  const $ = (id) => document.getElementById(id);
  const { eur, esc, store } = C;
  const src = (id) => C.SOURCES.find((s) => s.id === id);
  const IDS = ['vinted', 'lbc', 'ebay', 'pricecharting', 'micromania'];
  const POOL = 6; // jeux traités en parallèle (chaque site a plusieurs voies, voir app.js)
  const st = { rows: [], busy: false, stop: false, open: null, askLot: null, mode: store.get('mode', 'one'), listing: null, bought: false, copied: null };
  const LP = VH.lotplan;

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
  function compute(row) {
    if (row.saved) return;
    const r = row.res, q = row.query, ok = (id) => r[id] && r[id].status === 'ok';
    const want = wantOf(row);
    const raw = Object.fromEntries(IDS.filter(ok).map((id) => [id, r[id].items]));
    const { e, s } = L.estimateWant(q, raw, want); // jeu seul : déduit du complet si peu d'annonces « seul »
    row.s = s;
    row.e = e;
    // Toutes les sources ont répondu → la cote est sauvegardée pour la prochaine fois.
    if (IDS.every((id) => r[id] && r[id].status !== 'loading') && IDS.some(ok)) K.put(q, want, row.e, s);
  }
  // Cote sauvegardée récente → reprise telle quelle, sans interroger les sites.
  function fromSave(row) {
    const c = K.get(row.query, wantOf(row));
    if (!c) return false;
    row.saved = c; row.e = c.e; row.s = c.s; row.res = {};
    return true;
  }

  async function fetchRow(row, ids, force) {
    if (!force && fromSave(row)) { renderSoon(); return; }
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

  async function runLot(force) {
    const text = $('lq').value;
    store.set('lotText', text);
    const lines = text.split(/\n|;/).map(L.parseLine).filter(Boolean);
    if (!lines.length || st.busy) return;
    st.rows = lines.map((l) => ({ ...l, search: l.query.toLowerCase(), res: {}, s: {}, e: null }));
    st.busy = true; st.stop = false; st.open = null; st.bought = false; st.lotId = null;
    render();
    let next = 0;
    const worker = async () => { while (!st.stop && next < st.rows.length) await fetchRow(st.rows[next++], IDS, !!force); };
    await Promise.all(Array.from({ length: POOL }, worker));
    st.busy = false;
    render();
  }

  async function retrySource(id) {
    const bad = st.rows.filter((r) => r.res[id] && ['blocked', 'login', 'error'].includes(r.res[id].status));
    if (!bad.length) return;
    st.busy = true; st.stop = false;
    for (const row of bad) { if (st.stop) break; await fetchRow(row, [id], true); }
    st.busy = false;
    render();
  }

  // ------------------------------------------------------------ rendu
  const ICON = { loading: '<span class="spin">↻</span>', blocked: '<span class="mu">bloqué</span>', login: '<span class="mu">connexion</span>', error: '<span class="mu">erreur</span>', empty: '—' };
  function cell(row, id, stats) {
    const r = row.res[id];
    if (!r && !row.saved) return '<span class="mu">·</span>';
    if (r && r.status !== 'ok') return ICON[r.status] || '—';
    if (!stats || !stats.n && !Number.isFinite(stats.med)) return '<span class="mu">—</span>';
    if (stats.n === 0) return '<span class="mu">—</span>';
    return `${eur(stats.med)}${stats.weak ? '<sup>*</sup>' : ''}${id === 'micromania' && !stats.used ? '<sup>neuf</sup>' : ''}`;
  }
  const CONF = { 'élevée': '<i class="dot élevée"></i>', moyenne: '<i class="dot moyenne"></i>', faible: '<i class="dot faible"></i>' };
  const FLAG = { 'recherché': 'recherché', 'édition spéciale': 'édition spéciale', '1 à 3 € seulement': '1 à 3 €', 'données faibles': 'peu de données', 'aucune annonce fiable': 'pas de prix',
    'forte concurrence': 'concurrence', 'peu d\'offres': 'rare en vente', 'réédition éco (vaut moins)': 'réédition', 'neuf scellé ≫ occasion': 'neuf ≫ occasion' };
  // Mentions d'une ligne. Boîte en carton : l'état retenu est toujours écrit, même pour une cote reprise de la sauvegarde.
  const rowFlags = (r, e) => {
    const fl = e.flags.map((f) => FLAG[f] || f), w = wantOf(r);
    if (e.est != null && L.isCarton(r.query) && w !== 'neuf' && !fl.some((f) => /boîte/.test(f))) fl.push(w === 'loose' ? 'cartouche sans boîte' : 'avec sa boîte en carton');
    return fl;
  };
  const flagHtml = (f) => `<span class="flag">${esc(FLAG[f] || f)}</span>`;

  // Rendus groupés : les réponses des sites arrivent en rafale (cache, plusieurs voies) → un rendu par image au plus.
  // render() reste immédiat (clics, fin d'estimation) ; onglet caché → rendu fait à son ouverture.
  let rq = 0, stale = false;
  const renderSoon = () => { if (!rq) rq = window.requestAnimationFrame ? requestAnimationFrame(() => { rq = 0; render(); }) : setTimeout(() => { rq = 0; render(); }, 16); };
  (VH.modeHooks = VH.modeHooks || []).push((m) => { if (m === 'lot' && stale) render(); });
  function render() {
    if (rq) { if (window.cancelAnimationFrame) cancelAnimationFrame(rq); else clearTimeout(rq); rq = 0; }
    if ($('lm').hidden) { stale = true; return; }
    stale = false;
    const rows = st.rows;
    $('lgo').disabled = st.busy;
    $('lgo').innerHTML = st.busy ? '<span class="spin">↻</span>' : 'Estimer';
    $('lstop').hidden = !st.busy;
    if (!rows.length) return;
    const done = rows.filter((r) => r.saved || IDS.every((id) => r.res[id] && r.res[id].status !== 'loading')).length;
    const nSaved = rows.filter((r) => r.saved).length;
    const tot = L.totals(rows.map((r) => (r.e ? r.e.est : null)), st.askLot);
    const blocked = IDS.filter((id) => rows.some((r) => r.res[id] && ['blocked', 'login'].includes(r.res[id].status)));

    $('lm').innerHTML = `
      ${st.busy ? `<div class="hint">Recherche : ${done} jeux sur ${rows.length} (5 à 15 secondes par jeu, instantané pour les jeux déjà cotés)</div>` : ''}
      ${nSaved && !st.busy ? `<div class="hint">${nSaved} cote${nSaved > 1 ? 's' : ''} reprise${nSaved > 1 ? 's' : ''} de la sauvegarde (moins de ${K.FRESH} jours). <button class="linkb" data-lforce="1">Tout recalculer</button></div>` : ''}
      ${blocked.length ? `<div class="hint warn">${blocked.map((id) => `<button class="mini" data-show="${id}">${rows.some((r) => r.res[id] && r.res[id].status === 'login') ? 'Se connecter à' : 'Débloquer'} ${src(id).name}</button>`).join(' ')}</div>` : ''}
      ${listingHtml()}
      <div class="tw"><table class="lt">
        <thead><tr><th>Jeu</th><th>Vinted</th><th>LBC</th><th>Micro.</th><th>Conseillé</th></tr></thead>
        <tbody>${rows.map((r, i) => {
          const e = r.e || { flags: [] };
          return `<tr data-i="${i}" class="${st.open === i ? 'sel' : ''}">
            <td class="g">${esc(r.query)}${(() => { const fl = rowFlags(r, e); return fl.length ? `<span class="fl">${esc(fl.join(', '))}</span>` : ''; })()}</td>
            <td>${cell(r, 'vinted', r.s.vinted)}</td><td>${cell(r, 'lbc', r.s.lbc)}</td><td>${cell(r, 'micromania', r.s.mm)}</td>
            <td class="c">${e.est != null ? `${CONF[e.conf] || ''}<b>${eur(e.est)}</b>` : '<span class="mu">—</span>'}</td></tr>
            ${st.open === i ? `<tr class="det"><td colspan="5">${details(r)}</td></tr>` : ''}`;
        }).join('')}</tbody></table></div>
      ${rows.some((r) => wantOf(r) !== $('lcond').value) ? '<div class="hint">Game Boy, GBA, NES, Super Nintendo et N64 : cotés sans boîte. Si la boîte en carton est là, ajoute « complet » après le nom.</div>' : ''}
      <div class="hint">Le point devant le prix indique la confiance : vert élevée, jaune moyenne, rouge faible. Une astérisque signale moins de 3 annonces, « neuf » qu'aucune fiche d'occasion n'a été trouvée chez Micromania. Touche une ligne pour le détail.</div>
      ${tot.priced ? `<div class="cote tot">
        <div class="l">Prix d'achat maximum du lot</div><div class="v">${eur(tot.maxBuy)}</div>
        <div class="trow"><span>Valeur totale (vendus séparément)</span><b>${eur(tot.sum)}</b></div>
        <div class="trow"><span>Prix du lot pour vendre vite</span><b>${eur(tot.quick)}</b></div>
        <div class="trow"><span>Offre de départ conseillée</span><b>${eur(tot.nego)}</b></div>
        ${tot.verdict ? `<span class="vd ${{ bon: 'affaire', juste: 'ok', cher: 'cher' }[tot.verdict]}">${{ bon: 'Bon prix, la marge est correcte', juste: 'Marge faible, négocie', cher: 'Trop cher pour revendre avec bénéfice' }[tot.verdict]} (${eur(st.askLot)} demandés)</span>` : ''}
        <div class="p">${tot.priced} jeux estimés sur ${rows.length}${tot.missing ? `, ${tot.missing} sans prix fiable comptés 0 €` : ''}${tot.small ? `, dont ${eur(tot.small)} de jeux à 1–3 €` : ''}.</div>
        <div class="p">Le lot rapide vaut 60 % de la valeur, l'achat maximum 40 % (20 % pour les jeux à 1–3 €) : ×2,5 en revendant au détail, +50 % en revendant le lot.</div>
      </div>
      ${!st.busy ? sellHtml() + negoHtml(tot) : ''}
      <div class="row"><button class="btn g wide" id="lcopy">Copier le tableau</button>${st.bought && st.lotId ? '<button class="btn g wide" id="lseelot">Voir le lot dans le stock</button>' : `<button class="btn wide" id="lstock" ${st.bought ? 'disabled' : ''}>${st.bought ? 'Lot acheté, en stock' : "J'achète ce lot"}</button>`}</div>
      ${st.bought ? planHtml() : ''}` : ''}`;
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

  // Messages au vendeur, prêts à copier.
  function negoHtml(tot) {
    const msgs = LP.messages(tot, st.askLot);
    if (!msgs.length) return '';
    return `<div class="tot nego"><div class="l">Message au vendeur</div>
      ${msgs.map((m, k) => `<div class="msg"><div class="p"><b>${esc(m.label)}</b></div><div class="mtext">${esc(m.text)}</div>
        <button class="linkb" data-lmsg="${k}">${st.copied === 'm' + k ? 'Copié' : 'Copier'}</button></div>`).join('')}
      <div class="p">Sur Vinted, tu peux aussi faire l'offre avec « Faire une offre » et envoyer ce message en même temps.</div></div>`;
  }

  // Vendre à l'unité ou en lot (v41) : trois façons de revendre, la conseillée en premier plan.
  function sellHtml() {
    const c = LP.compare(st.rows.map((r) => ({ query: r.query, plat: r.plat, est: r.e ? r.e.est : null, want: wantOf(r) })), st.askLot, $('lcond').value);
    if (!c.best) return '';
    const line = (o) => `<div class="trow${o.id === c.best ? ' big' : ''}"><span>${o.id === c.best ? '✓ ' : ''}${esc(o.label)}, ${o.count} annonce${o.count > 1 ? 's' : ''}<small class="mu"> · ${eur(o.perListing)} par annonce${o.profit != null ? ` · ${o.profit >= 0 ? '+' : ''}${eur(o.profit)}` : ''}</small></span><b>${eur(o.revenue)}</b></div>`;
    const order = [c.options.find((o) => o.id === c.best), ...c.options.filter((o) => o.id !== c.best)];
    return `<div class="tot sell"><div class="l">Vendre à l'unité ou en lot ?</div>
      ${order.map(line).join('')}
      <div class="p">${esc(c.why)}</div>
      <div class="p mu">Estimations : un mini-lot se vend environ ${Math.round((1 - LP.LOT_RATE) * 100)} % sous la somme de ses jeux, un lot complet environ ${Math.round((1 - LP.WHOLE_RATE) * 100)} % dessous. Le détail jeu par jeu apparaît dans le plan de revente une fois le lot acheté.</div>
    </div>`;
  }

  // Plan de revente (une fois le lot acheté).
  function currentPlan() {
    return LP.plan(st.rows.map((r) => ({ query: r.query, plat: r.plat, est: r.e ? r.e.est : null, want: wantOf(r) })), st.askLot, $('lcond').value);
  }
  function planHtml() {
    const p = currentPlan();
    const row = (x, k, kind) => `<div class="trow"><span>${esc(x.title)} <button class="linkb" data-ltitle="${kind}${k}">${st.copied === kind + k ? 'copié' : 'copier le titre'}</button></span><b>${eur(x.price)}</b></div>`;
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

  function details(r) {
    const e = r.e || { flags: [] }, s = r.s;
    const line = (label, x, extra) => (x && x.n ? `<div><b>${label}</b> : médiane ${eur(x.med)}, de ${eur(x.q1)} à ${eur(x.q3)}, ${x.n} annonce${x.n > 1 ? 's' : ''} sur ${x.total}${extra || ''}</div>` : '');
    const items = (x) => (x && x.items ? x.items.slice(0, 4).map((i) => `<a class="it" ${i.url ? `href="${esc(i.url)}"` : ''}><span class="t">${esc(i.title)}</span><span class="pr">${eur(i.price)}</span></a>`).join('') : '');
    return `<div class="dd">
      ${r.saved ? `<div class="mu">Cote sauvegardée le ${new Date(r.saved.at).toLocaleDateString('fr-FR')}.</div>` : ''}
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
  function copyTable() {
    const rows = st.rows;
    const v = (x) => (x && x.n ? eur(x.med) + (x.weak ? '*' : '') : '—');
    const lines = ['| Jeu | Plateforme | Prix Vinted | Prix Leboncoin | Prix Micromania | Prix de revente conseillé |', '|---|---|---|---|---|---|'];
    for (const r of rows) {
      const e = r.e || { flags: [] };
      lines.push(`| ${r.query} | ${r.plat} | ${v(r.s.vinted)} | ${v(r.s.lbc)} | ${v(r.s.mm)}${r.s.mm && r.s.mm.n && !r.s.mm.used ? ' (neuf)' : ''} | ${e.est != null ? eur(e.est) : 'pas de prix fiable'}${e.flags.length ? ' — ' + e.flags.join(', ') : ''} |`);
    }
    const t = L.totals(rows.map((r) => (r.e ? r.e.est : null)), st.askLot);
    lines.push('', `Valeur totale (vendus séparément) : ${eur(t.sum)}`, `Prix du lot pour vendre vite : ${eur(t.quick)}`, `Prix d'achat max du lot : ${eur(t.maxBuy)} (offre de départ ${eur(t.nego)})`);
    const ta = document.createElement('textarea');
    ta.value = lines.join('\n');
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); $('lcopy').textContent = 'Tableau copié'; } catch (_) { $('lcopy').textContent = 'Copie impossible'; }
    ta.remove();
  }

  // Lot acheté → chaque jeu entre au stock, le prix du lot réparti au prorata des prix conseillés.
  function toStock() {
    if (!VH.stock) return;
    const rows = st.rows;
    const cost = Number.isFinite(st.askLot) ? st.askLot : 0;
    const w = rows.map((r) => (r.e && r.e.est != null ? r.e.est : 1));
    const W = w.reduce((a, v) => a + v, 0) || 1;
    const items = rows.map((r, i) => ({ name: r.query, buy: Math.round((cost * w[i]) / W * 100) / 100, est: r.e ? r.e.est : null, where: 'Lot' }));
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
      runLot(false);
    } else if (l) fromPhotos(() => urlToSources(u));
  }
  // Photos venues d'ailleurs (extension navigateur : clic droit sur une photo de lot) → lecture IA puis estimation.
  function fromImages(srcs) { setMode('lot'); st.listing = null; fromPhotos(async () => srcs); }
  VH.lotUI = { openListing, fromImages };

  // ------------------------------------------------------------ événements
  $('lgo').addEventListener('click', () => { document.activeElement.blur(); runLot(false); });
  $('lstop').addEventListener('click', () => { st.stop = true; });
  $('lprice').addEventListener('input', (e) => { st.askLot = VH.stats.money(e.target.value); render(); });
  $('lm').addEventListener('click', (e) => {
    const sh = e.target.closest('[data-show]');
    if (sh) { C.show(sh.dataset.show); return; }
    if (e.target.id === 'lcopy') { copyTable(); return; }
    if (e.target.closest('[data-lforce]')) { runLot(true); return; }
    const mb = e.target.closest('[data-lmsg]');
    if (mb) { copyText(LP.messages(L.totals(st.rows.map((r) => (r.e ? r.e.est : null)), st.askLot), st.askLot)[+mb.dataset.lmsg].text, 'm' + mb.dataset.lmsg); return; }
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
  $('lclear').addEventListener('click', () => { $('lq').value = ''; store.set('lotText', ''); syncClear(); $('lq').focus(); });
  syncClear();
  $('lcond').value = store.get('lcond', 'cib');
  $('lcond').addEventListener('change', async (e) => {
    store.set('lcond', e.target.value);
    // Autre état : cote sauvegardée pour cet état, sinon recalcul (les annonces déjà chargées servent si elles sont là).
    const todo = [];
    for (const r of st.rows) { if (fromSave(r)) continue; if (r.saved) { r.saved = null; todo.push(r); } else compute(r); }
    render();
    if (todo.length && !st.busy) { st.busy = true; for (const r of todo) { if (st.stop) break; await fetchRow(r, IDS, false); } st.busy = false; render(); }
  });
  setMode(st.mode);
})();
