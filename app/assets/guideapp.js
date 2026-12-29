// guideapp — Catalogue › Mes cotes › volet « Mon guide de prix » : coller, vérifier, enregistrer, chercher, supprimer.
// Rien n'est enregistré avant l'aperçu. Clé « guide », jamais « mescotes ». Branché dans mescotesapp.js.
// Mots-clés : html, preview, listHtml, click, save.
(() => {
  const G = VH.guide, C = VH.core;
  const { eur, esc, store } = C;
  const $ = (id) => document.getElementById(id);
  const st = { text: '', read: null, picks: {}, q: '', del: false, msg: '' };
  const get = () => store.get('guide', []);
  const pl = (n, w, s) => `${n} ${n > 1 ? s || w + 's' : w}`;
  const redraw = () => VH.catalogUI.open('saved', true);
  const PLATS = () => [...new Set([...VH.mesCotes.PLATS.filter((p) => p !== 'Autre'), ...Object.values(VH.lot.PLAT_NAME)])];

  const prices = (e) => (e.one != null ? `${eur(e.one)}${e.k ? '' : ' (un seul prix)'}` : [e.loose != null ? `sans boîte ${eur(e.loose)}` : '', e.cib != null ? `complet ${eur(e.cib)}` : ''].filter(Boolean).join(', '));
  const row = (e) => `<div class="trow gr"><span>${esc(e.name)}<small class="mu"> ${esc([e.plat, e.note].filter(Boolean).join(', '))}</small></span><span class="gp">${prices(e)}</span></div>`;
  const perPlat = (list) => G.byPlat(list).map((g) => `<div class="trow"><span>${esc(g.plat)}${g.autres ? `<small class="mu"> + ${pl(g.autres, 'console ou accessoire', 'consoles ou accessoires')}</small>` : ''}</span><b>${pl(g.jeux, 'jeu', 'jeux')}</b></div>`).join('');

  function listHtml() {
    const list = get(), q = G.plain(st.q);
    if (!q) return perPlat(list);
    const hits = list.filter((e) => { const t = G.plain(`${e.name} ${e.plat}`); return q.split(' ').every((w) => t.includes(w)); });
    return hits.slice(0, 60).map(row).join('') + (hits.length > 60 ? `<div class="p">${hits.length - 60} autres : précise la recherche.</div>` : '') || '<div class="p">Pas dans ton guide.</div>';
  }
  function preview() {
    const r = st.read, b = G.build(r, st.picks);
    const un = b.entries.filter((e) => e.one != null && !e.k).length;
    const ask = r.ask.map((g) => `<div class="p">${g.guess ? 'Fin du texte sans console. ' : ''}${pl(g.n, 'ligne', 'lignes')}, ${g.n > 1 ? `de « ${esc(g.first)} » à « ${esc(g.last)} »` : `« ${esc(g.first)} »`}${g.label ? ` (${esc(g.label)})` : ''} : quelle console ?</div>
      <select data-gsel="${g.id}" aria-label="Console de ces lignes"><option value="">Choisis la console…</option>${PLATS().map((p) => `<option ${p === (st.picks[g.id] ?? g.plat) ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>`).join('');
    return `<div class="tot"><div class="l">${pl(r.rows.length, 'prix lu', 'prix lus')}</div>${perPlat(b.entries)}
      ${un ? `<div class="p">${pl(un, 'jeu', 'jeux')} avec un seul prix : l'appli ne sait pas s'il est pour le jeu seul ou complet.</div>` : ''}${ask}</div>
      ${b.entries.length ? VH.fold('gseen', 'Voir les prix lus', b.entries.slice(0, 80).map(row).join('') + (b.entries.length > 80 ? `<div class="p">Et ${b.entries.length - 80} autres.</div>` : '')) : ''}
      ${r.bad.length ? VH.fold('gbad', pl(r.bad.length, 'ligne non comprise', 'lignes non comprises'), r.bad.slice(0, 40).map((l) => `<div class="p">${esc(l.slice(0, 120))}</div>`).join('') + (r.bad.length > 40 ? `<div class="p">Et ${r.bad.length - 40} autres.</div>` : '')) : ''}
      <div class="row" style="margin-top:10px"><button class="btn wide" data-g="save" ${b.entries.length && !b.missing ? '' : 'disabled'}>Enregistrer</button><button class="btn g" data-g="cancel">Annuler</button></div>
      ${b.missing ? '<div class="p">Choisis d\'abord la console.</div>' : ''}`;
  }
  function html() {
    const n = get().length;
    return VH.fold('guide', 'Mon guide de prix', `${st.msg ? `<div class="p" role="status">${esc(st.msg)}</div>` : ''}
      ${st.read ? preview() : `<div class="p">Colle le texte de ton guide, ou une liste « Nom ; console ; prix ». Lot et Prix s'en servent ensuite.</div>
        <textarea id="gtext" aria-label="Texte du guide" placeholder="Colle ici le texte du guide" style="margin-top:8px">${esc(st.text)}</textarea>
        <div class="row" style="margin-top:8px"><button class="btn wide" data-g="read">Lire le texte</button></div>
        ${n ? `<input id="gq" type="search" placeholder="Chercher dans le guide" aria-label="Chercher dans le guide" value="${esc(st.q)}" style="margin-top:14px"><div id="glist" class="tot">${listHtml()}</div>
        <button class="btn g wide" data-g="del" style="width:100%;margin-top:12px;color:var(--loss);border-color:var(--loss)">${st.del ? `Confirmer : effacer ${pl(n, 'prix', 'prix')}` : 'Supprimer le guide'}</button>` : ''}`}`, n ? pl(n, 'prix', 'prix') : 'vide');
  }

  function save() {
    const b = G.build(st.read, st.picks);
    if (!b.entries.length || b.missing) return;
    const m = G.merge(get(), b.entries);
    // Mémoire pleine : l'écriture échoue sans toucher à l'ancien guide, et l'aperçu reste ouvert pour réessayer.
    if (store.set('guide', m.list) === false) { st.msg = 'Mémoire du téléphone pleine : rien n\'a été enregistré, tes prix d\'avant sont toujours là. Importe le guide en plusieurs fois, console par console.'; return; }
    st.msg = `Enregistré : ${pl(m.added, 'nouveau prix', 'nouveaux prix')}, ${m.updated} mis à jour.`;
    st.read = null; st.text = ''; st.picks = {};
  }
  // Renvoie true si le clic est traité ici (puis le Catalogue redessine).
  function click(t) {
    const b = t.closest('[data-g]');
    if (!b) return false;
    const a = b.dataset.g, was = st.del;
    st.del = false; st.msg = '';
    if (a === 'read') {
      st.text = $('gtext').value;
      const r = G.parse(st.text);
      if (r.rows.length) { st.read = r; st.picks = {}; } else st.msg = st.text.trim() ? 'Aucun prix trouvé dans ce texte.' : 'Colle d\'abord le texte du guide.';
    } else if (a === 'cancel') st.read = null;
    else if (a === 'save') save();
    else if (a === 'del') {
      if (!was) st.del = true;
      else { localStorage.removeItem('guide'); st.q = ''; st.msg = 'Guide supprimé. Tes cotes à toi sont toujours là.'; }
    }
    return true;
  }
  document.addEventListener('input', (e) => {
    if (e.target.id === 'gtext') st.text = e.target.value;
    else if (e.target.id === 'gq') { st.q = e.target.value; const box = $('glist'); if (box) box.innerHTML = listHtml(); }
  });
  document.addEventListener('change', (e) => { const g = e.target.dataset && e.target.dataset.gsel; if (g != null) { st.picks[g] = e.target.value; redraw(); } });
  VH.guideUI = { html, click };
})();
