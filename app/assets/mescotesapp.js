// mescotesapp — Catalogue › Mes cotes (tes cotes à la main + celles trouvées par l'appli) et Catalogue › Flashcards.
// Les vues sont branchées dans catapp (st.view = 'saved' ou 'flash').
// Mots-clés : savedHead, savedBody, listHtml, formHtml, flashBody, start, flip, answer, click.
(() => {
  const M = VH.mesCotes, C = VH.core, CAT = VH.catalog, S = VH.stats;
  const { eur, esc, store } = C;
  const $ = (id) => document.getElementById(id);
  const st = {
    mine: store.get('mescotes', []), filter: 'all', q: '', form: null, del: false, msg: '', restore: false,
    fl: null, flPlat: 'all', flSrc: 'all', flSize: 20,
  };
  const saveMine = () => store.set('mescotes', st.mine);
  const prog = () => store.get('flash', {});
  let FR = null;
  const fr = (t) => { const d = new Date(t); if (isNaN(d)) return ''; if (!FR) FR = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' }); return FR.format(d); };
  const fold = (s) => S.fold(String(s || '')).toLowerCase();

  // Cotes du catalogue (3 états par jeu), pour les flashcards.
  const catCotes = () => CAT.consoles.flatMap((c) => c.games.map((g) => {
    const x = store.get(`cat:${g.id}`, null);
    return x && x.v ? { name: g.name, plat: M.platOf(g.q) || c.short, at: x.at, v: x.v } : null;
  })).filter(Boolean);
  const deck = () => M.deck({ mine: st.mine, auto: VH.cotes.all(), arch: VH.cotes.archived(), cat: catCotes() });

  // ------------------------------------------------------------ Mes cotes
  function rowsAll() {
    const mine = st.mine.map((m) => ({ k: 'm', m, name: m.name, sub: `${m.plat}, ${M.WANT_FR[m.want] || m.want}, ta cote du ${fr(m.at)}`, v: m.cote, at: m.at }));
    const auto = VH.cotes.all().map((c) => ({ k: 'a', name: c.name, want: c.want, v: c.e.est, at: c.at, conf: c.e.conf,
      sub: `${M.WANT_FR[c.want] || c.want}, le ${fr(c.at)}${Date.now() - c.at > VH.cotes.FRESH * 86400000 ? ' (à recalculer)' : ''}` }));
    const arch = VH.cotes.archived().map((c) => ({ k: 'a', name: c.name, want: c.want, v: c.est, at: c.at, sub: `${M.WANT_FR[c.want] || c.want}, le ${fr(c.at)} (ancienne)` }));
    return { mine, app: [...auto, ...arch].sort((a, b) => b.at - a.at) };
  }
  function listHtml() {
    const r = rowsAll();
    let list = st.filter === 'mine' ? r.mine : st.filter === 'app' ? r.app : [...r.mine, ...r.app];
    const q = fold(st.q).trim();
    if (q) list = list.filter((x) => fold(x.name + ' ' + (x.m ? x.m.plat : '')).includes(q));
    if (!list.length) {
      return `<div class="hint">${q ? `Aucune cote pour « ${esc(st.q)} ».` : st.filter === 'mine' ? 'Tu n\'as pas encore ajouté de cote. Touche « Ajouter une cote ».' : 'Aucune cote pour l\'instant. Chaque jeu coté dans Prix, Lot ou Recherche arrive ici.'}</div>`;
    }
    const shown = list.slice(0, 400);
    return `<div class="gl head saved"><span style="text-align:left">Jeu</span><span>Cote</span></div>` + shown.map((x) => x.k === 'm'
      ? `<button class="game gl saved" data-mine="${esc(x.m.id)}"><span><span class="t">${esc(x.name)} <span class="mtag">ta cote</span></span><span class="y">${esc(x.sub)}</span></span><b class="mid">${eur(x.v)}</b></button>`
      : `<button class="game gl saved" data-cq="${esc(x.name)}" data-cw="${esc(x.want)}"><span><span class="t">${esc(x.name)}</span><span class="y">${esc(x.sub)}${x.conf ? `<i class="dot ${x.conf}"></i>` : ''}</span></span><b class="mid">${eur(x.v)}</b></button>`).join('')
      + (list.length > shown.length ? `<div class="hint">${list.length - shown.length} autres : affine la recherche pour les voir.</div>` : '');
  }
  const sel = (name, val, opts) => `<select name="${name}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === val ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  function formHtml(f) {
    return `<div class="sform" id="mcform">
      <div class="l" style="margin:0">${f.id ? 'Modifier ta cote' : 'Nouvelle cote'}</div>
      <input name="name" placeholder="Nom du jeu (ex : Mario Kart Wii)" value="${esc(f.name || '')}" autocomplete="off">
      <div class="row">${sel('plat', f.plat || '', [['', 'Plateforme…'], ...M.PLATS.map((p) => [p, p])])}${sel('want', f.want || 'cib', M.WANTS)}</div>
      <input name="cote" inputmode="decimal" placeholder="Ta cote en €" value="${f.cote != null ? String(f.cote).replace('.', ',') : ''}">
      <div class="row"><button class="btn wide" data-mc="save">Enregistrer</button><button class="btn g" data-mc="cancel">Annuler</button></div>
      ${f.id ? `<button class="btn g wide" data-mc="del" style="color:var(--loss);border-color:var(--loss)">${st.del ? 'Confirmer la suppression' : 'Supprimer cette cote'}</button>` : ''}
    </div>`;
  }
  function savedBody() {
    const r = rowsAll(), n = deck().length;
    const chip = (v, l) => `<button class="chip${st.filter === v ? ' on' : ''}" data-mcf="${v}">${l}</button>`;
    return `<div class="row"><button class="btn wide" data-mc="add">Ajouter une cote</button><button class="btn g wide" data-mc="flash">Flashcards (${n})</button></div>
      ${st.form ? formHtml(st.form) : ''}
      ${st.msg ? `<div class="hint">${esc(st.msg)}</div>` : ''}
      <input id="mcq" type="search" placeholder="Chercher dans mes cotes" aria-label="Chercher dans mes cotes" value="${esc(st.q)}">
      <div class="hist">${chip('all', `Toutes (${r.mine.length + r.app.length})`)}${chip('mine', `Les miennes (${r.mine.length})`)}${chip('app', `Trouvées par l'appli (${r.app.length})`)}</div>
      <div id="mclist">${listHtml()}</div>
      <div class="cote tot">
        <div class="l">Sauvegarde de tes cotes</div>
        <div class="p">Tes cotes sont gardées sur ce téléphone, même après une mise à jour de l'appli. Sauvegarde-les de temps en temps (colle le texte dans une note).</div>
        <div class="row" style="margin-top:8px"><button class="btn g wide" data-mc="backup">Sauvegarder</button><button class="btn g wide" data-mc="restore">Restaurer</button></div>
        ${st.restore ? `<textarea id="mcrest" placeholder="Colle ici ta sauvegarde de cotes"></textarea><div class="row" style="margin-top:8px"><button class="btn wide" data-mc="import">Importer</button></div>` : ''}
      </div>`;
  }

  // ------------------------------------------------------------ Flashcards
  function setupHtml() {
    const all = deck();
    if (!all.length) return '<div class="hint">Pas encore de cotes à réviser. Ajoute tes cotes dans « Mes cotes », ou cote des jeux dans Prix ou Lot : toutes arrivent ici.</div>';
    const p = prog(), cards = filtered(all), s = M.stats(cards, p);
    const plats = Object.entries(all.reduce((a, c) => { const k = c.plat || 'Autre'; a[k] = (a[k] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const chip = (attr, v, cur, l) => `<button class="chip${cur === v ? ' on' : ''}" data-${attr}="${esc(v)}">${esc(l)}</button>`;
    return `<div class="cote tot">
        <div class="trow"><span>Cartes${st.flPlat !== 'all' || st.flSrc !== 'all' ? ' (filtre)' : ''}</span><b>${s.n}</b></div>
        <div class="trow"><span>À revoir aujourd'hui</span><b>${s.due}</b></div>
        <div class="trow"><span>Jamais vues</span><b>${s.fresh}</b></div>
        <div class="trow"><span>Bien connues</span><b>${s.known}</b></div>
      </div>
      <div class="l">Console</div>
      <div class="hist" style="flex-wrap:wrap">${chip('fp', 'all', st.flPlat, 'Toutes')}${plats.map(([k, n]) => chip('fp', k, st.flPlat, `${k} (${n})`)).join('')}</div>
      <div class="l">Cotes</div>
      <div class="hist">${chip('fs', 'all', st.flSrc, 'Toutes')}${chip('fs', 'perso', st.flSrc, 'Seulement les miennes')}</div>
      <div class="l">Cartes par session</div>
      <div class="hist">${[10, 20, 50].map((n) => chip('fz', String(n), String(st.flSize), String(n))).join('')}</div>
      <button class="btn wide" data-fc="start" ${s.n ? '' : 'disabled'}>Commencer</button>
      <div class="hint">Le jeu s'affiche : donne ta cote de tête, puis retourne la carte. À 20 % près (2 € près pour les petits jeux), c'est juste. Les cartes ratées reviennent plus souvent, celles que tu connais de plus en plus rarement.</div>`;
  }
  const filtered = (all) => all.filter((c) => (st.flPlat === 'all' || (c.plat || 'Autre') === st.flPlat) && (st.flSrc === 'all' || c.from === 'perso'));
  function start(only) {
    const cards = only || M.pick(filtered(deck()), prog(), st.flSize);
    if (!cards.length) return;
    st.fl = { cards, i: 0, flipped: false, guess: null, res: [] };
  }
  const FROM = { perso: 'Ta cote', appli: "Cote de l'appli", catalogue: 'Cote du catalogue' };
  function cardHtml() {
    const f = st.fl, c = f.cards[f.i];
    const head = `<div class="fcp"><span>${f.i + 1} / ${f.cards.length}</span><span>${f.res.filter((r) => r.ok).length} juste${f.res.filter((r) => r.ok).length > 1 ? 's' : ''}</span></div>`;
    const top = `<div class="fct">${esc(c.plat || '')}${c.plat ? ', ' : ''}${esc(M.WANT_FR[c.want] || c.want)}</div><div class="fcn">${esc(c.name)}</div>`;
    if (!f.flipped) {
      return `${head}<div class="fc">${top}
        <input id="fcg" inputmode="decimal" enterkeyhint="done" placeholder="Ta cote en € (facultatif)" aria-label="Ta cote en euros" autocomplete="off">
        <button class="btn wide" data-fc="flip">Retourner la carte</button></div>
        <button class="lotlink" data-fc="stop" style="align-self:center">Arrêter la session</button>`;
    }
    const g = M.grade(f.guess, c.cote);
    const line = g.ok == null ? '' : `<div class="fcg ${g.ok ? 'gain' : 'perte'}">Tu as dit ${eur(f.guess)} : ${g.diff === 0 ? 'pile la cote' : `${g.diff > 0 ? '+' : ''}${eur(g.diff)} (${g.pct > 0 ? '+' : ''}${g.pct} %)`}</div>`;
    return `${head}<div class="fc">${top}
      <div class="cote"><div class="v">${eur(c.cote)}</div></div>
      ${line}
      <div class="fcs">${FROM[c.from] || ''} du ${fr(c.at)}</div>
      <div class="row"><button class="btn${g.ok === false ? '' : ' g'} wide" data-fc="no">À revoir</button><button class="btn${g.ok === false ? ' g' : ''} wide" data-fc="yes">Je savais</button></div></div>`;
  }
  function endHtml() {
    const f = st.fl, ok = f.res.filter((r) => r.ok).length, miss = f.res.filter((r) => !r.ok);
    return `<div class="cote tot" style="text-align:center">
        <div class="l">Session terminée</div>
        <div class="cote"><div class="v">${ok} / ${f.res.length}</div></div>
        <div class="p">${ok === f.res.length ? 'Sans faute.' : `${miss.length} carte${miss.length > 1 ? 's' : ''} à revoir : elle${miss.length > 1 ? 's' : ''} reviendr${miss.length > 1 ? 'ont' : 'a'} dès la prochaine session.`}</div>
      </div>
      ${miss.length ? `<div class="gl head saved"><span style="text-align:left">À revoir</span><span>Cote</span></div>${miss.map((r) => `<div class="game gl saved"><span><span class="t">${esc(r.c.name)}</span><span class="y">${esc(r.c.plat || '')}, ${esc(M.WANT_FR[r.c.want] || r.c.want)}</span></span><b class="mid">${eur(r.c.cote)}</b></div>`).join('')}` : ''}
      <div class="row">${miss.length ? '<button class="btn wide" data-fc="again">Revoir les erreurs</button>' : ''}<button class="btn${miss.length ? ' g' : ''} wide" data-fc="new">Nouvelle session</button></div>
      <button class="lotlink" data-fc="stop" style="align-self:center">Retour aux réglages</button>`;
  }
  function flashBody() {
    if (!st.fl) return setupHtml();
    return st.fl.i >= st.fl.cards.length ? endHtml() : cardHtml();
  }
  function flip() {
    const f = st.fl, el = $('fcg');
    f.guess = el ? S.money(el.value) : null;
    f.flipped = true;
  }
  function answer(ok) {
    const f = st.fl, c = f.cards[f.i], p = prog();
    p[c.id] = M.review(p[c.id], ok);
    store.set('flash', p);
    f.res.push({ c, ok });
    f.i++; f.flipped = false; f.guess = null;
  }

  // ------------------------------------------------------------ branchement dans le Catalogue
  const go = (view) => VH.catalogUI.open(view);
  const refocus = () => { if (st.fl && !st.fl.flipped) { const el = $('fcg'); if (el) el.focus(); } };
  const views = {
    saved: { head: '<button class="back" data-back="1">‹ Catalogue</button><h2 class="h2">Mes cotes</h2>', body: savedBody },
    flash: { head: '<button class="back" data-mc="toSaved">‹ Mes cotes</button><h2 class="h2">Flashcards</h2>', body: flashBody },
  };
  function copy(text, ok) {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); st.msg = ok; } catch (_) { st.msg = 'Copie impossible'; }
    ta.remove();
  }
  // Renvoie true si le clic est traité ici (puis le Catalogue redessine).
  function click(t, view) {
    let b;
    if ((b = t.closest('[data-mc]'))) {
      const a = b.dataset.mc;
      if (a !== 'del') st.del = false;
      st.msg = '';
      if (a === 'add') { st.form = { want: 'cib' }; }
      else if (a === 'cancel') st.form = null;
      else if (a === 'flash') { st.fl = null; go('flash'); return true; }
      else if (a === 'toSaved') { go('saved'); return true; }
      else if (a === 'save') {
        const box = $('mcform'), v = (n) => box.querySelector(`[name="${n}"]`).value;
        const r = M.makeCote({ id: st.form.id, name: v('name'), plat: v('plat'), want: v('want'), cote: v('cote') });
        if (r.error) { st.msg = r.error; return true; }
        const i = st.mine.findIndex((m) => m.id === r.cote.id);
        if (i >= 0) st.mine[i] = { ...r.cote, at: st.mine[i].at }; else st.mine.unshift(r.cote);
        saveMine(); st.form = null; st.filter = st.filter === 'app' ? 'all' : st.filter;
        st.msg = `Cote enregistrée : ${r.cote.name}, ${eur(r.cote.cote)}.`;
      } else if (a === 'del') {
        if (!st.del) { st.del = true; return true; }
        st.mine = st.mine.filter((m) => m.id !== st.form.id); saveMine(); st.form = null; st.del = false; st.msg = 'Cote supprimée.';
      } else if (a === 'backup') copy(JSON.stringify({ mescotes: st.mine }), `Sauvegarde copiée (${st.mine.length} cote${st.mine.length > 1 ? 's' : ''}) : colle-la dans une note.`);
      else if (a === 'restore') st.restore = !st.restore;
      else if (a === 'import') {
        let d = null; try { d = JSON.parse($('mcrest').value); } catch (_) {}
        const list = d && Array.isArray(d.mescotes) ? d.mescotes : Array.isArray(d) ? d : null;
        if (!list) { st.msg = 'Sauvegarde illisible : colle le texte complet copié avec « Sauvegarder ».'; return true; }
        const map = new Map(st.mine.map((m) => [m.id, m]));
        let added = 0;
        for (const m of list) if (m && m.id && m.name && Number.isFinite(m.cote)) { if (!map.has(m.id)) added++; map.set(m.id, m); }
        st.mine = [...map.values()].sort((x, y) => y.at - x.at); saveMine(); st.restore = false;
        st.msg = `${added} cote${added > 1 ? 's' : ''} ajoutée${added > 1 ? 's' : ''}.`;
      }
      return true;
    }
    if ((b = t.closest('[data-mcf]'))) { st.filter = b.dataset.mcf; return true; }
    if ((b = t.closest('[data-mine]'))) { const m = st.mine.find((x) => x.id === b.dataset.mine); if (m) { st.form = { ...m }; st.del = false; window.scrollTo(0, 0); } return true; }
    if ((b = t.closest('[data-cq]'))) {
      VH.setMode('one');
      $('pcref').value = b.dataset.cw || 'cib';
      $('pcref').dispatchEvent(new Event('change'));
      C.search(b.dataset.cq);
      return 'done';
    }
    if (view !== 'flash') return false;
    if ((b = t.closest('[data-fp]'))) { st.flPlat = b.dataset.fp; return true; }
    if ((b = t.closest('[data-fs]'))) { st.flSrc = b.dataset.fs; return true; }
    if ((b = t.closest('[data-fz]'))) { st.flSize = +b.dataset.fz; return true; }
    if ((b = t.closest('[data-fc]'))) {
      const a = b.dataset.fc;
      if (a === 'start' || a === 'new') start();
      else if (a === 'again') start(st.fl.res.filter((r) => !r.ok).map((r) => r.c));
      else if (a === 'stop') st.fl = null;
      else if (a === 'flip') flip();
      else if (a === 'yes' || a === 'no') answer(a === 'yes');
      setTimeout(refocus, 0);
      window.scrollTo(0, 0);
      return true;
    }
    return false;
  }
  // Recherche dans Mes cotes : seule la liste est redessinée (le clavier reste ouvert).
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'mcq') return;
    st.q = e.target.value;
    const box = $('mclist'); if (box) box.innerHTML = listHtml();
  });
  // Entrée dans la case de réponse = retourner la carte.
  document.addEventListener('keydown', (e) => {
    if (e.target.id !== 'fcg' || e.key !== 'Enter') return;
    e.preventDefault(); flip(); VH.catalogUI.open('flash', true);
  });

  VH.mesCotesUI = { views, click, count: () => st.mine.length, deckSize: () => deck().length, refocus };
})();
