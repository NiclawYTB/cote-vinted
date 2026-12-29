// stockapp — onglet « Stock » : achats, ventes, bénéfices, recotation, sauvegarde.
// Mots-clés : load, save, openForm, addMany, sell, recote, render, backup, restore.
(() => {
  const K = VH.stockCore, L = VH.lot, S = VH.stats, C = VH.core;
  const { eur, esc, store } = C;
  const $ = (id) => document.getElementById(id);
  const today = () => new Date().toISOString().slice(0, 10);
  // Format de date créé une fois (toLocaleDateString avec options en recrée un à chaque appel : lent sur téléphone).
  let FR = null;
  const fr = (d) => {
    if (!d) return '';
    const t = new Date(d);
    if (isNaN(t)) return 'Invalid Date'; // comme toLocaleDateString
    if (!FR) FR = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' });
    return FR.format(t);
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const WHERE = ['Vinted', 'Leboncoin', 'Brocante / vide-grenier', 'Lot', 'Magasin', 'eBay', 'Autre'];
  const st = { items: store.get('stock', []), filter: 'stock', q: '', form: null, selling: null, del: null, recote: null, months: false, restore: false, msg: '',
    lot: null, lotDel: null, lotRename: null };
  const save = () => store.set('stock', st.items);
  // Anciens lots (avant v25, sans regroupement) : articles « Lot » achetés le même jour = un lot.
  if (st.items.some((i) => i.where === 'Lot' && !i.lot)) {
    for (const i of st.items) if (i.where === 'Lot' && !i.lot) i.lot = { id: 'ancien-' + (i.buyAt || 'x'), name: `Lot du ${fr(i.buyAt) || 'jour inconnu'}`, url: null };
    save();
  }
  const platOf = (name) => { const p = L.platformOf(name); return p.length ? L.PLAT_NAME[p[0]] : ''; };

  // ------------------------------------------------------------ API pour les autres onglets
  VH.stock = {
    // Formulaire prêt avant l'ouverture de l'onglet : un seul rendu (fait par l'ouverture de l'onglet).
    openForm(pre) { st.form = { id: null, name: '', buy: '', buyAt: today(), where: 'Vinted', est: '', note: '', ...clean(pre) }; stale = true; VH.setMode('stock'); if (stale) render(); window.scrollTo(0, 0); },
    // lot : { name, url } → les articles sont regroupés sous un même lot ; renvoie l'id du lot.
    addMany(list, lot) {
      const L1 = lot ? { id: 'lot' + uid(), name: lot.name || 'Lot', url: lot.url || null } : null;
      for (const p of [...list].reverse()) st.items.unshift({ id: uid(), name: p.name, plat: platOf(p.name), buy: p.buy || 0, buyAt: today(), where: p.where || 'Lot', est: Number.isFinite(p.est) ? p.est : null, estAt: Number.isFinite(p.est) ? today() : null, note: '', lot: L1, sold: null, ...(p.mine ? { mine: 1 } : {}) });
      save(); render();
      return L1 && L1.id;
    },
    openLot(id) { st.filter = 'lots'; st.lot = id || null; st.form = null; stale = true; VH.setMode('stock'); if (stale) render(); window.scrollTo(0, 0); },
  };
  const clean = (p) => Object.fromEntries(Object.entries(p || {}).filter(([, v]) => v != null && v !== ''));

  // ------------------------------------------------------------ recotation du stock (mêmes sources et même calcul que Cote / Lot)
  async function recoteOne(it) {
    const game = L.platformOf(it.name).length > 0;
    const q = game ? it.name.toLowerCase() : S.normQuery(it.name) || it.name.toLowerCase();
    const want = L.wantFor(it.name, store.get('lcond', 'cib'));
    const res = {};
    await Promise.all(['vinted', 'lbc', 'ebay', 'pricecharting', 'micromania'].map(async (id) => {
      const src = C.SOURCES.find((s) => s.id === id);
      res[id] = await C.fetchSrc(src, q, false, 'stock');
    }));
    const ok = (id) => res[id] && res[id].status === 'ok';
    let e;
    if (game) e = L.estimateWant(it.name, Object.fromEntries(['vinted', 'lbc', 'ebay', 'pricecharting', 'micromania'].filter(ok).map((id) => [id, res[id].items])), want).e;
    else {
      const s = {};
      for (const id of ['vinted', 'lbc', 'ebay']) if (ok(id)) { const x = S.sourceStats(q, res[id].items); if (x) s[id] = { ...x, n: x.kept }; }
      if (ok('micromania')) s.mm = L.mmStats(it.name, res.micromania.items);
      e = L.estimate(it.name, s);
    }
    if (e.est != null) { it.est = e.est; it.estAt = today(); it.conf = e.conf; delete it.mine; }
  }
  async function recote() {
    const todo = st.items.filter((i) => !i.sold);
    if (!todo.length || st.recote) return;
    st.recote = { done: 0, n: todo.length };
    render();
    let next = 0;
    const worker = async () => { while (next < todo.length) { const it = todo[next++]; try { await recoteOne(it); } catch (_) {} st.recote.done++; save(); renderSoon(); } };
    await Promise.all([worker(), worker(), worker(), worker()]);
    st.recote = null;
    st.msg = 'Cotes du stock mises à jour';
    render();
  }

  // ------------------------------------------------------------ rendu
  // Onglet caché : pas de rendu (tout le stock à construire coûte cher), il est fait à l'ouverture de l'onglet.
  // Plusieurs rendus demandés dans la même image (recotation) → un seul.
  let stale = false, rq = 0;
  const renderSoon = () => { if (!rq) rq = window.requestAnimationFrame ? requestAnimationFrame(() => { rq = 0; render(); }) : setTimeout(() => { rq = 0; render(); }, 16); };
  (VH.modeHooks = VH.modeHooks || []).push((m) => { if (m === 'stock' && stale) render(); });
  // Précision de la cote jeux sur tes ventes réelles (gamecalib.js, v41).
  function precisionHtml() {
    const G = VH.gamecalib;
    if (!G) return '';
    const c = G.get();
    if (!c.n) return '';
    const pct = (x) => `${x > 0 ? '+' : ''}${Math.round(x * 100)} %`;
    const rows = c.obs.slice(0, 8).map((o) => `<div class="trow"><span>${esc(o.name)}<small class="mu"> · cote ${eur(o.est)}</small></span><b>${eur(o.sold)} <small class="${o.ratio >= 1 ? 'gain' : 'perte'}">${pct(o.ratio - 1)}</small></b></div>`).join('');
    const fix = c.active ? `Cote corrigée de ${pct(c.f - 1)} sur les jeux d'après ces ventes.`
      : c.n < c.minN ? `Pas encore de correction : il faut ${c.minN} ventes de jeux avec une cote (${c.n} pour l'instant).`
      : 'Pas de correction : tes ventes confirment la cote.';
    return VH.fold('prec', 'Précision de la cote jeux', `<div class="tot">
      <div class="trow"><span>Ventes de jeux comparées à leur cote</span><b>${c.n}</b></div>
      <div class="trow"><span>Écart médian entre cote et vente</span><b>${c.medErr} %</b></div>
      <div class="trow"><span>Vendus à ±20 % de la cote</span><b>${c.within20} sur ${c.n}</b></div>
      <div class="trow"><span>Vente / cote (médiane)</span><b>${pct(c.ratio - 1)}</b></div>
      ${rows}
      <div class="p">${fix}</div>
      ${c.exact >= 2 ? `<div class="p mu">${c.exact} ventes au prix exact de la cote. Avant la v44, ce prix était rempli d'avance : si tu as vendu à un autre prix, corrige-le avec « Modifier » dans Vendus.</div>` : ''}
      <div class="p mu">Les articles vendus ensemble au même prix le même jour comptent pour une seule vente.</div>
    </div>`);
  }
  function render() {
    if (rq) { if (window.cancelAnimationFrame) cancelAnimationFrame(rq); else clearTimeout(rq); rq = 0; }
    if ($('sm').hidden) { stale = true; return; }
    stale = false;
    const sum = K.summary(st.items);
    const q = st.q.toLowerCase();
    const list = st.items.filter((i) => (st.filter === 'all' ? true : st.filter === 'sold' ? i.sold : !i.sold) && (!q || i.name.toLowerCase().includes(q)))
      .sort((a, b) => (st.filter === 'sold' ? String(b.sold.at).localeCompare(String(a.sold.at)) : String(b.buyAt).localeCompare(String(a.buyAt))));
    document.querySelectorAll('[data-sf]').forEach((b) => b.classList.toggle('on', b.dataset.sf === st.filter));
    if (st.filter === 'lots') { $('sm').innerHTML = (st.form ? formHtml(st.form) : '') + (st.msg ? `<div class="hint">${esc(st.msg)}</div>` : '') + lotsHtml(q); return; }
    $('sm').innerHTML = `
      ${st.form ? formHtml(st.form) : ''}
      ${st.msg ? `<div class="hint">${esc(st.msg)}</div>` : ''}
      <section class="res">
        <div class="ekpi" style="margin-top:0"><div><span>Payé</span><b>${eur(sum.costStock)}</b><small>${sum.nStock} article${sum.nStock > 1 ? 's' : ''}</small></div><div><span>Valeur</span><b>${eur(sum.estStock)}</b><small>${sum.noEst ? `${sum.noEst} sans cote` : 'à la cote'}</small></div><div><span>Potentiel</span><b class="${sum.potential >= 0 ? 'gain' : 'perte'}">${sum.potential >= 0 ? '+' : ''}${eur(sum.potential)}</b><small>bénéfice</small></div></div>
        ${remindHtml()}
        ${sum.sleeping ? `<div class="alt">${sum.sleeping} article${sum.sleeping > 1 ? 's' : ''} en stock depuis plus de 60 jours</div>` : ''}
        <div class="row"><button class="btn g wide" data-act="recote" ${st.recote ? 'disabled' : ''}>${st.recote ? `<span class="spin">↻</span> ${st.recote.done}/${st.recote.n}` : 'Mettre à jour les cotes'}</button></div>
      </section>
      <div class="folds">${VH.fold('sold', 'Mes ventes', `<div class="tot">
        <div class="trow big"><span>Bénéfice total</span><b>${sign(sum.profit)}</b></div>
        <div class="trow"><span>Ce mois-ci, ${sum.soldMonth} vente${sum.soldMonth > 1 ? 's' : ''}</span><b>${sign(sum.profitMonth)}</b></div>
        <div class="trow"><span>Chiffre d'affaires, ${sum.nSold} vente${sum.nSold > 1 ? 's' : ''}</span><b>${eur(sum.revenue)}</b></div>
        <div class="trow"><span>Marge moyenne</span><b>${sum.margin != null ? sum.margin + ' %' : '—'}</b></div><div class="trow"><span>Délai de vente moyen</span><b>${sum.avgDays != null ? sum.avgDays + ' j' : '—'}</b></div>
        <div class="row" style="margin-top:10px"><button class="btn g wide" data-act="months">${st.months ? 'Masquer' : 'Détail par mois'}</button></div>
        ${st.months ? monthsHtml() : ''}</div>`, sum.nSold ? sign(sum.profit) : '')}${precisionHtml()}</div>
      ${list.length ? list.map(itemHtml).join('') : `<div class="hint">${st.items.length ? 'Aucun article ici.' : 'Ton stock est vide.'}</div>`}
      <div class="folds">${VH.fold('stsave', 'Sauvegarde', `<div class="p">Stock, tes cotes, flashcards et réglages en un seul texte. Désinstaller l'appli efface tout : colle-le dans une note.</div>
        <div class="row" style="margin-top:8px;flex-wrap:wrap">
          <button class="btn g wide" data-act="backup">Tout sauvegarder</button>
          <button class="btn g wide" data-act="restore">Restaurer</button>
          <button class="btn g wide" data-act="csv">Copier en CSV</button>
        </div>
        ${st.restore ? `<textarea id="srest" placeholder="Colle ici ta sauvegarde (nouvelle ou ancienne)"></textarea>
          <div class="row" style="margin-top:8px"><button class="btn wide" data-act="import">Importer</button></div>` : ''}`)}</div>`;
  }

  // ------------------------------------------------------------ Stock › Lots
  const sign = (v) => `${v >= 0 ? '+' : ''}${eur(v)}`;
  function lotsHtml(q) {
    const all = K.lots(st.items);
    if (st.lot) {
      const g = all.find((x) => x.id === st.lot);
      if (g) return lotDetailHtml(g);
      st.lot = null;
    }
    const list = all.filter((g) => !q || g.name.toLowerCase().includes(q) || g.items.some((i) => i.name.toLowerCase().includes(q)));
    if (!all.length) return '<div class="hint">Aucun lot. Ils arrivent ici quand tu touches « J\'achète ce lot » dans Lot.</div>';
    return list.map((g) => `<button class="lotc" data-act="openlot" data-lot="${esc(g.id)}">
        <span class="n">${esc(g.name)}</span>
        <span class="mu">${g.name.includes(fr(g.at)) ? '' : fr(g.at) + ', '}${g.n} article${g.n > 1 ? 's' : ''}, ${g.nSold} vendu${g.nSold > 1 ? 's' : ''}</span>
        <span class="bar"><i style="width:${g.pct}%"></i></span>
        <span class="mu">${g.profit >= 0 ? `Lot remboursé, ${sign(g.profit)} de bénéfice` : `${eur(g.back)} récupérés sur ${eur(g.cost)} payés`}${g.n > g.nSold ? `, potentiel ${sign(g.potential)}` : ''}</span>
      </button>`).join('');
  }
  function lotDetailHtml(g) {
    const items = [...g.items].sort((a, b) => (!!a.sold - !!b.sold) || String(a.name).localeCompare(String(b.name)));
    return `<button class="back" data-act="lotback">‹ Tous les lots</button>
      <div class="cote tot">
        ${st.lotRename === g.id ? `<div class="row"><input id="slotname" value="${esc(g.name)}" aria-label="Nom du lot"><button class="btn" data-act="lotname" data-lot="${esc(g.id)}">OK</button></div>`
          : `<div class="l" style="font-size:18px;margin-top:0">${esc(g.name)}</div>`}
        <div class="p">Acheté le ${fr(g.at)}, ${g.n} article${g.n > 1 ? 's' : ''}</div>
        <div class="bar"><i style="width:${g.pct}%"></i></div>
        <div class="trow"><span>Prix payé</span><b>${eur(g.cost)}</b></div>
        <div class="trow"><span>Récupéré, ${g.nSold} vente${g.nSold > 1 ? 's' : ''}</span><b>${eur(g.back)}</b></div>
        <div class="trow big"><span>Bénéfice actuel</span><b class="${g.profit >= 0 ? 'gain' : 'perte'}">${sign(g.profit)}</b></div>
        ${g.n > g.nSold ? `<div class="trow"><span>Si tout se vend à la cote${g.noEst ? ` <small class="mu">(${g.noEst} sans cote)</small>` : ''}</span><b class="${g.potential >= 0 ? 'gain' : 'perte'}">${sign(g.potential)}</b></div>` : ''}
        <div class="row" style="margin-top:10px;flex-wrap:wrap">
          <button class="btn g wide" data-act="lotadd" data-lot="${esc(g.id)}">Ajouter</button>
          <button class="btn g wide" data-act="lotren" data-lot="${esc(g.id)}">Renommer</button>
          ${g.url ? `<a class="btn g wide" href="${esc(g.url)}" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;text-decoration:none">Voir l'annonce</a>` : ''}
        </div>
        <div class="row" style="margin-top:8px">
          <button class="btn g wide" data-act="lotdel" data-lot="${esc(g.id)}" style="${st.lotDel === g.id ? 'background:var(--loss);color:#fff;border-color:var(--loss)' : 'color:var(--loss);border-color:var(--loss)'}">${st.lotDel === g.id ? `Confirmer : supprimer les ${g.n} articles` : 'Supprimer le lot (achat annulé)'}</button>
        </div>
      </div>
      ${items.map(itemHtml).join('')}`;
  }

  const sel = (name, val, opts) => `<select name="${name}">${opts.map((o) => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  const lotSel = (cur) => {
    const ls = K.lots(st.items);
    if (!ls.length) return '';
    return `<select name="lot" aria-label="Lot"><option value="">Aucun lot</option>${ls.map((g) => `<option value="${esc(g.id)}" ${g.id === cur ? 'selected' : ''}>Lot : ${esc(g.name)}</option>`).join('')}</select>`;
  };
  function formHtml(f) {
    return `<div class="cote tot sform">
      <div class="l">${f.id ? 'Modifier' : 'Nouvel article'}</div>
      <input name="name" placeholder="Nom + console (ex : Zelda BOTW Switch)" value="${esc(f.name)}">
      <div class="row"><input name="buy" inputmode="decimal" placeholder="Prix d'achat" value="${esc(f.buy)}"><input name="buyAt" type="date" value="${esc(f.buyAt)}"></div>
      <div class="row">${sel('where', f.where, WHERE)}<input name="est" inputmode="decimal" placeholder="Cote (optionnel)" value="${esc(f.est)}"></div>
      ${f.sold ? `<div class="row"><input name="soldPrice" inputmode="decimal" placeholder="Prix de vente réel" aria-label="Prix de vente réel" value="${esc(String(f.sold.price).replace('.', ','))}"><input name="soldAt" type="date" aria-label="Date de vente" value="${esc(f.sold.at || '')}"></div>` : ''}
      <input name="note" placeholder="Note (état, emplacement…)" value="${esc(f.note)}">
      ${lotSel(f.lot)}
      <div class="row"><button class="btn wide" data-act="save">Enregistrer</button><button class="btn g" data-act="cancel">Annuler</button></div>
    </div>`;
  }

  function monthsHtml() {
    const m = K.byMonth(st.items);
    if (!m.length) return '<div class="p">Pas encore de ventes.</div>';
    return m.map((x) => `<div class="trow"><span>${new Date(x.month + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })} · ${x.n} vente${x.n > 1 ? 's' : ''}</span><b>${x.profit >= 0 ? '+' : ''}${eur(x.profit)}</b></div>`).join('');
  }

  function itemHtml(i) {
    const p = K.profit(i), d = K.days(i);
    const pot = !i.sold && Number.isFinite(i.est) ? Math.round((i.est - (i.buy || 0)) * 100) / 100 : null;
    const age = !i.sold && i.buyAt ? Math.round((Date.now() - new Date(i.buyAt)) / 86400000) : null;
    return `<div class="src sitem"><div class="sh">
        <span class="n" style="flex:1;min-width:60%">${esc(i.name)}</span>${i.plat ? `<span class="tag">${esc(i.plat)}</span>` : ''}
      </div>
      ${i.lot && !(st.filter === 'lots' && st.lot) ? `<button class="lotlink" data-act="openlot" data-lot="${esc(i.lot.id)}">Lot : ${esc(i.lot.name)}</button>` : ''}
      <div class="pc">
        <span>Achat<b>${eur(i.buy || 0)}</b><small class="mu">${fr(i.buyAt)}, ${esc(i.where || '')}</small></span>
        ${i.sold ? `<span>Vendu<b>${eur(i.sold.price)}</b><small class="mu">${fr(i.sold.at)}${d != null ? `, en ${d} j` : ''}</small></span>
          <span class="on">Bénéfice<b class="${p > 0 ? 'gain' : 'perte'}">${p > 0 ? '+' : ''}${eur(p)}</b></span>`
        : `<span>Cote<b>${Number.isFinite(i.est) ? eur(i.est) : '—'}</b><small class="mu">${i.estAt ? fr(i.estAt) : 'à coter'}</small></span>
          <span class="on">Potentiel<b class="${pot > 0 ? 'gain' : pot != null ? 'perte' : ''}">${pot != null ? (pot > 0 ? '+' : '') + eur(pot) : '—'}</b>${age != null && age > 60 ? '<small class="mu">en stock depuis ' + age + ' j</small>' : ''}</span>`}
      </div>
      ${i.note ? `<div class="hint" style="padding-bottom:6px">${esc(i.note)}</div>` : ''}
      ${st.selling === i.id ? `<div class="items sform">
          <div class="row"><input name="price" inputmode="decimal" placeholder="Prix de vente réel" aria-label="Prix de vente réel" value=""><input name="at" type="date" value="${today()}"></div>
          <div class="row">${sel('where', 'Vinted', WHERE.filter((w) => w !== 'Lot'))}<input name="fees" inputmode="decimal" placeholder="Frais (0 sur Vinted)"></div>
          ${Number.isFinite(i.est) ? `<div class="p mu">Cote : ${eur(i.est)}. Note le prix payé par l'acheteur, même s'il est différent.</div>` : ''}
          <div class="row"><button class="btn wide" data-act="sold" data-id="${i.id}">Valider la vente</button><button class="btn g" data-act="cancel">Annuler</button></div>
        </div>` : ''}
      <div class="acts">
        ${i.sold ? `<button class="mini g" data-act="unsell" data-id="${i.id}">Remettre en stock</button>`
        : `<button class="mini" data-act="sell" data-id="${i.id}">Vendu</button><button class="mini g" data-act="cote" data-id="${i.id}">Coter</button>`}
        <button class="mini g" data-act="edit" data-id="${i.id}">Modifier</button>
        <button class="mini g" data-act="del" data-id="${i.id}">${st.del === i.id ? 'Confirmer la suppression' : 'Supprimer'}</button>
      </div></div>`;
  }

  // ------------------------------------------------------------ copie presse-papiers (WebView)
  function copy(text, okMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    let done = false;
    try { done = document.execCommand('copy') !== false; } catch (_) {}
    st.msg = done ? okMsg : 'Copie impossible';
    ta.remove();
    render();
    return done;
  }
  // ------------------------------------------------------------ sauvegarde complète (sauvegarde.js, v44), utilisée aussi par Mes cotes
  const SV = VH.sauvegarde;
  VH.backupAll = () => {
    const n = st.items.length, m = store.get('mescotes', []).length;
    const done = copy(SV.make(localStorage), `Sauvegarde copiée (${n} article${n > 1 ? 's' : ''}, ${m} cote${m > 1 ? 's' : ''}) : colle-la dans une note.`);
    if (done) { store.set('svAt', Date.now()); render(); }
    return st.msg;
  };
  VH.restoreAll = (text) => {
    const r = SV.restore(localStorage, text, store.set);
    if (r) { st.items = store.get('stock', []); if (VH.reloadMine) VH.reloadMine(); stale = true; }
    return r;
  };
  const remindHtml = () => { const d = SV.due(localStorage); return d.due ? `<div class="alt svr"><span>${d.days == null ? 'Aucune sauvegarde de ton stock et de tes cotes.' : `Dernière sauvegarde il y a ${d.days} jours.`}</span><button class="mini" data-act="backup">Tout sauvegarder</button></div>` : ''; };
  const num = (v) => S.money(v);
  const field = (box, n) => { const el = box.querySelector(`[name="${n}"]`); return el ? el.value.trim() : ''; };

  // ------------------------------------------------------------ événements
  $('sm').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act, it = st.items.find((x) => x.id === b.dataset.id);
    if (act !== 'del') st.del = null;
    if (act !== 'lotdel') st.lotDel = null;
    st.msg = '';
    const lot = b.dataset.lot;
    if (act === 'openlot') { st.filter = 'lots'; st.lot = lot; st.lotRename = null; st.form = null; render(); window.scrollTo(0, 0); return; }
    if (act === 'lotback') { st.lot = null; st.lotRename = null; render(); window.scrollTo(0, 0); return; }
    if (act === 'lotren') { st.lotRename = lot; render(); const el = $('slotname'); if (el) el.focus(); return; }
    if (act === 'lotname') {
      const name = ($('slotname').value || '').trim();
      if (name) for (const i of st.items) if (i.lot && i.lot.id === lot) i.lot = { ...i.lot, name };
      st.lotRename = null; save(); render(); return;
    }
    if (act === 'lotadd') { st.form = { id: null, name: '', buy: '', buyAt: today(), where: 'Lot', est: '', note: '', lot }; render(); window.scrollTo(0, 0); return; }
    if (act === 'lotdel') {
      if (st.lotDel !== lot) { st.lotDel = lot; render(); return; }
      const n = st.items.filter((i) => i.lot && i.lot.id === lot).length;
      st.items = st.items.filter((i) => !(i.lot && i.lot.id === lot));
      st.lotDel = null; st.lot = null; save();
      st.msg = `Lot supprimé (${n} article${n > 1 ? 's' : ''} retiré${n > 1 ? 's' : ''} du stock).`;
      render(); return;
    }
    if (act === 'save') {
      const box = b.closest('.sform'), name = field(box, 'name');
      if (name.length < 2) { st.msg = 'Donne un nom à l\'article.'; render(); return; }
      const est = num(field(box, 'est'));
      const data = { name, plat: platOf(name), buy: num(field(box, 'buy')) || 0, buyAt: field(box, 'buyAt') || today(), where: field(box, 'where'), est: est ?? null, note: field(box, 'note') };
      const lid = field(box, 'lot'), lg = lid ? K.lots(st.items).find((g) => g.id === lid) : null;
      if (box.querySelector('[name="lot"]')) data.lot = lg ? { id: lg.id, name: lg.name, url: lg.url } : null;
      if (st.form.id) {
        const cur = st.items.find((x) => x.id === st.form.id), sp = num(field(box, 'soldPrice'));
        if (cur.mine && est !== cur.est) delete cur.mine;
        Object.assign(cur, data, est != null && est !== cur.est ? { estAt: today() } : {});
        if (cur.sold && sp != null) cur.sold = { ...cur.sold, price: sp, at: field(box, 'soldAt') || cur.sold.at };
      }
      else st.items.unshift({ id: uid(), ...data, estAt: est != null ? today() : null, sold: null, ...(st.form.mine && est === st.form.est ? { mine: 1 } : {}) });
      st.form = null; save();
    } else if (act === 'cancel') { st.form = null; st.selling = null; }
    else if (act === 'edit') setTimeout(() => window.scrollTo(0, 0)), st.form = { id: it.id, name: it.name, buy: it.buy, buyAt: it.buyAt, where: it.where, est: it.est ?? '', note: it.note || '', lot: it.lot ? it.lot.id : '', sold: it.sold };
    else if (act === 'sell') { st.selling = it.id; render(); const el = $('sm').querySelector('.items [name="price"]'); if (el) el.focus(); return; }
    else if (act === 'sold') {
      const box = b.closest('.sform'), price = num(field(box, 'price'));
      if (price == null) { st.msg = 'Indique le prix de vente.'; render(); return; }
      it.sold = { price, at: field(box, 'at') || today(), where: field(box, 'where'), fees: num(field(box, 'fees')) || 0 };
      st.selling = null; save();
      st.msg = `Vendu, ${K.profit(it) >= 0 ? '+' : ''}${eur(K.profit(it))} de bénéfice`;
    } else if (act === 'unsell') { it.sold = null; save(); }
    else if (act === 'del') { if (st.del === it.id) { st.items = st.items.filter((x) => x.id !== it.id); st.del = null; save(); } else st.del = it.id; }
    else if (act === 'cote' && VH.estimUI && !VH.lot.platformOf(it.name).length && !VH.lot.isAcc(it.name)) {
      VH.estimUI.search(it.name, it.buy || null); // vêtement, électronique… : estimateur Tout Vinted
    }
    else if (act === 'cote') {
      VH.setMode('one');
      $('price').value = it.buy || '';
      $('price').dispatchEvent(new Event('input'));
      C.search(it.name);
      return;
    } else if (act === 'recote') { recote(); return; }
    else if (act === 'months') st.months = !st.months;
    else if (act === 'backup') { VH.backupAll(); return; }
    else if (act === 'csv') { copy(K.toCsv(st.items), 'CSV copié : colle-le dans Excel ou Google Sheets.'); return; }
    else if (act === 'restore') st.restore = !st.restore;
    else if (act === 'import') {
      const r = VH.restoreAll($('srest').value);
      if (!r) { st.msg = 'Sauvegarde illisible : colle le texte complet copié avec « Tout sauvegarder ».'; render(); return; }
      st.restore = false; st.msg = SV.summary(r);
    }
    render();
  });
  document.querySelectorAll('[data-sf]').forEach((b) => b.addEventListener('click', () => { st.filter = b.dataset.sf; st.lot = null; st.lotDel = null; render(); }));
  $('sadd').addEventListener('click', () => VH.stock.openForm({}));
  $('ssearch').addEventListener('input', (e) => { st.q = e.target.value; render(); });
  render();
})();
