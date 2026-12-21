// catapp — onglet « Catalogue » : consoles → jeux avec 3 cotes (jeu seul / complet / neuf).
// Les cotes sont calculées par l'appli (mêmes sources et même calcul que Prix), gardées avec leur date.
// Mots-clés : clean, coteGame, refresh, renderList, renderConsole, open.
(() => {
  const CAT = VH.catalog, L = VH.lot, S = VH.stats, C = VH.core;
  const { eur, esc, store } = C;
  const $ = (id) => document.getElementById(id);
  const TTL = 24 * 3600 * 1000; // une cote du catalogue est recalculée après 24 h
  const IDS = ['vinted', 'lbc', 'ebay', 'pricecharting', 'micromania'];
  const WANTS = [['loose', 'Seul'], ['cib', 'Complet'], ['neuf', 'Neuf']];
  const st = { view: null, q: '', busy: null, blocked: new Set() };
  const all = () => CAT.consoles.flatMap((c) => c.games.map((g) => ({ ...g, c })));
  const cached = (g) => store.get(`cat:${g.id}`, null);
  // Format de date créé une fois (toLocaleDateString avec options en recrée un à chaque appel : lent sur téléphone).
  let FR = null;
  const fr = (t) => {
    const d = new Date(t);
    if (isNaN(d)) return 'Invalid Date'; // comme toLocaleDateString
    if (!FR) FR = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' });
    return FR.format(d);
  };

  // Filtres propres au jeu (need / not) sur le titre en minuscules sans accents.
  const norm = (t) => S.fold(t).replace(/[^a-z0-9]+/g, ' ');
  const keep = (g) => (i) => { const t = norm(i.title || ''); return (!g.need || g.need.test(t)) && !(g.not && g.not.test(t)); };

  // Une recherche par source, trois cotes calculées dessus.
  async function coteGame(g) {
    const res = {};
    await Promise.all(IDS.map(async (id) => { res[id] = await C.fetchSrc(C.SOURCES.find((s) => s.id === id), (g.s || g.q).toLowerCase(), false, 'cat'); }));
    for (const id of IDS) if (['blocked', 'login'].includes(res[id].status)) st.blocked.add(id);
    const items = (id) => (res[id].status === 'ok' ? res[id].items.filter(keep(g)) : null);
    const v = {};
    let conf = null;
    for (const [want] of WANTS) {
      const raw = Object.fromEntries(IDS.map((id) => [id, items(id)]).filter(([, v]) => v));
      const { e } = L.estimateWant(g.q, raw, want); // prix magasin : plafond pour seul / complet ; jeu seul déduit du complet si besoin
      v[want] = e.est;
      if (want === 'cib') conf = e.conf;
    }
    const ok = IDS.some((id) => res[id].status === 'ok');
    if (ok) store.set(`cat:${g.id}`, { at: Date.now(), v, conf });
  }

  async function refresh(games, force) {
    const todo = games.filter((g) => { const c = cached(g); return force || !c || Date.now() - c.at > TTL; });
    if (!todo.length || st.busy) return;
    st.busy = { done: 0, n: todo.length };
    st.blocked.clear();
    render();
    let next = 0;
    const worker = async () => { while (next < todo.length) { const g = todo[next++]; try { await coteGame(g); } catch (_) {} st.busy.done++; renderSoon(); } };
    await Promise.all([worker(), worker(), worker(), worker()]);
    st.busy = null;
    render();
  }

  // ------------------------------------------------------------ rendu
  // Mes cotes : tous les jeux cotés dans l'appli (Prix, Lot, Recherche), du plus récent au plus ancien.
  const WANT_FR = { cib: 'complet', loose: 'jeu seul', neuf: 'neuf' };
  function renderSaved() {
    const list = VH.cotes.all();
    if (!list.length) return '<div class="hint">Aucune cote sauvegardée pour l\'instant. Chaque jeu coté dans Prix, Lot ou Recherche arrive ici.</div>';
    return `<div class="gl head saved"><span style="text-align:left">Jeu</span><span>Cote</span></div>` + list.map((c, k) => {
      const old = Date.now() - c.at > VH.cotes.FRESH * 86400000 || !VH.cotes.upToDate(c); // trop ancienne, ou calcul d'avant
      return `<button class="game gl saved" data-saved="${k}"><span><span class="t">${esc(c.name)}</span><span class="y">${WANT_FR[c.want] || c.want}, le ${fr(c.at)}${old ? ' (à recalculer)' : ''}${c.e.conf ? `<i class="dot ${c.e.conf}"></i>` : ''}</span></span><b class="mid">${eur(c.e.est)}</b></button>`;
    }).join('') + `<div class="hint">Une cote de moins de ${VH.cotes.FRESH} jours est reprise telle quelle, sans refaire la recherche.</div>`;
  }

  // Onglet caché : pas de rendu (il est refait à l'ouverture de l'onglet, voir setMode → open).
  // Plusieurs rendus demandés dans la même image (calcul des cotes) → un seul.
  let rq = 0;
  const renderSoon = () => { if (!rq) rq = window.requestAnimationFrame ? requestAnimationFrame(() => { rq = 0; render(); }) : setTimeout(() => { rq = 0; render(); }, 16); };
  function render() {
    if (rq) { if (window.cancelAnimationFrame) cancelAnimationFrame(rq); else clearTimeout(rq); rq = 0; }
    if ($('cm').hidden) return;
    const con = CAT.consoles.find((c) => c.id === st.view);
    const mv = VH.mesCotesUI && VH.mesCotesUI.views[st.view]; // Mes cotes, Flashcards (mescotesapp.js)
    if (mv || st.view === 'saved') {
      $('catH').innerHTML = mv ? mv.head : '<button class="back" data-back="1">‹ Catalogue</button><h2 class="h2">Mes cotes</h2>';
      if (!$('cm').hidden) document.querySelector('header').classList.add('sub');
      $('cm').innerHTML = mv ? mv.body() : renderSaved();
      return;
    }
    $('catH').innerHTML = con
      ? `<button class="back" data-back="1">‹ Catalogue</button><h2 class="h2">${esc(con.name)}</h2>`
      : `<input id="cq" type="search" placeholder="Chercher une console ou un jeu" aria-label="Chercher dans le catalogue" value="${esc(st.q)}">`;
    if (!$('cm').hidden) document.querySelector('header').classList.toggle('sub', !!con);
    $('cm').innerHTML = con ? renderConsole(con) : st.q.trim().length >= 2 ? renderSearch() : renderList();
  }

  function renderList() {
    const nSaved = VH.cotes.all().length + VH.cotes.archived().length, nMine = VH.mesCotesUI ? VH.mesCotesUI.count() : 0;
    const nDeck = VH.mesCotesUI ? VH.mesCotesUI.deckSize() : 0;
    return `<button class="cons" data-con="saved"><span class="ab">Mes</span><span><span class="nm">Mes cotes</span><span class="sub">${nMine ? `${nMine} à toi, ` : ''}${nSaved} trouvée${nSaved > 1 ? 's' : ''} par l'appli</span></span><span class="go">›</span></button>`
      + `<button class="cons" data-con="flash"><span class="ab">Quiz</span><span><span class="nm">Flashcards</span><span class="sub">${nDeck ? `Entraîne-toi sur tes ${nDeck} cotes` : 'Entraîne-toi à connaître les cotes'}</span></span><span class="go">›</span></button>` + CAT.consoles.map((c) => {
      const dates = c.games.map(cached).filter(Boolean).map((x) => x.at);
      const sub = dates.length ? `${c.games.length} jeux, cotes du ${fr(Math.min(...dates))}` : `${c.games.length} jeux, à coter`;
      return `<button class="cons" data-con="${c.id}"><span class="ab">${esc(c.short)}</span><span><span class="nm">${esc(c.name)}</span><span class="sub">${sub}</span></span><span class="go">›</span></button>`;
    }).join('') + '<div class="hint" style="margin-top:4px">Le catalogue grandira : de nouvelles consoles et de nouveaux jeux seront ajoutés au fur et à mesure.</div>';
  }

  function rows(games, showConsole) {
    return `<div class="gl head"><span style="text-align:left">Jeu</span>${WANTS.map(([, l]) => `<span>${l}</span>`).join('')}</div>` + games.map((g) => {
      const c = cached(g);
      const cell = (k) => (c && c.v[k] != null ? eur(c.v[k]) : '—');
      return `<button class="game gl" data-game="${g.id}"><span><span class="t">${esc(g.name)}</span><span class="y">${showConsole ? esc(g.c.short) + ', ' : ''}${g.year}${c && c.conf ? `<i class="dot ${c.conf}" title="confiance ${c.conf}"></i>` : ''}</span></span>
        <b>${cell('loose')}</b><b class="${c && c.v.cib != null ? 'mid' : ''}">${cell('cib')}</b><b>${cell('neuf')}</b></button>`;
    }).join('');
  }

  function status(games) {
    const dates = games.map(cached).filter(Boolean).map((x) => x.at);
    const blocked = [...st.blocked];
    return `${st.busy ? `<div class="hint"><span class="spin">↻</span> Calcul des cotes : ${st.busy.done} jeux sur ${st.busy.n}</div>` : ''}
      ${blocked.length ? `<div class="warn">${blocked.map((id) => `<button class="mini" data-show="${id}">Débloquer ${C.SOURCES.find((s) => s.id === id).name}</button>`).join('')}</div>` : ''}
      <div class="hint">Touche un jeu pour voir le détail des annonces et l'ajouter au stock.
        ${dates.length ? `Cotes calculées le ${fr(Math.min(...dates))}, recalculées après 24 h.` : ''} Le point indique la confiance de la cote « complet » ; « — » veut dire pas assez d'annonces fiables.</div>
      <div class="row"><button class="btn g wide" data-refresh="1" ${st.busy ? 'disabled' : ''}>Recalculer maintenant</button></div>`;
  }

  function renderConsole(con) {
    const games = con.games.map((g) => ({ ...g, c: con }));
    return rows(games, false) + status(games);
  }

  function renderSearch() {
    const q = norm(st.q).trim();
    const hits = all().filter((g) => norm(g.name + ' ' + g.c.name + ' ' + g.c.short).includes(q));
    if (!hits.length) return `<div class="hint">Aucun jeu du catalogue ne correspond à « ${esc(st.q)} ». Utilise l'onglet Prix pour coter n'importe quel jeu.</div>`;
    return rows(hits, true) + status(hits);
  }

  // ------------------------------------------------------------ navigation
  function open(id, keepScroll) {
    st.view = id;
    render();
    if (!keepScroll) window.scrollTo(0, 0);
    if (VH.mesCotesUI && VH.mesCotesUI.views[id]) VH.mesCotesUI.refocus();
    const con = CAT.consoles.find((c) => c.id === id);
    if (con) refresh(con.games, false);
  }
  const visibleGames = () => {
    const con = CAT.consoles.find((c) => c.id === st.view);
    if (con) return con.games;
    const q = norm(st.q).trim();
    return all().filter((g) => norm(g.name + ' ' + g.c.name + ' ' + g.c.short).includes(q));
  };

  document.addEventListener('click', (e) => {
    if ($('cm').hidden) return;
    const t = e.target;
    if (t.closest('[data-back]')) { open(null); return; }
    if (VH.mesCotesUI) { const r = VH.mesCotesUI.click(t, st.view); if (r === 'done') return; if (r) { render(); return; } }
    const con = t.closest('[data-con]');
    if (con) { open(con.dataset.con); return; }
    if (t.closest('[data-refresh]')) { refresh(visibleGames(), true); return; }
    const sh = t.closest('#cm [data-show]');
    if (sh) { C.show(sh.dataset.show); return; }
    const sv = t.closest('[data-saved]');
    if (sv) {
      const c = VH.cotes.all()[+sv.dataset.saved];
      VH.setMode('one');
      $('pcref').value = c.want;
      $('pcref').dispatchEvent(new Event('change'));
      C.search(c.name);
      return;
    }
    const gm = t.closest('[data-game]');
    if (gm) {
      const g = all().find((x) => x.id === gm.dataset.game);
      VH.setMode('one');
      $('pcref').value = 'cib';
      $('pcref').dispatchEvent(new Event('change'));
      C.search(g.s || g.q); // même recherche que le catalogue : g.q (« Zelda Switch ») seul mélange tous les Zelda
    }
  });
  $('catH').addEventListener('input', (e) => {
    if (e.target.id !== 'cq') return;
    st.q = e.target.value;
    $('cm').innerHTML = st.q.trim().length >= 2 ? renderSearch() : renderList();
  });

  // Retour d'un onglet « Débloquer » : relance le calcul de ce qui est affiché.
  const prevShown = window.NativeShown;
  window.NativeShown = (id) => { if (!$('cm').hidden) refresh(visibleGames(), true); else if (prevShown) prevShown(id); };

  VH.catalogUI = { open };
  render();
})();
