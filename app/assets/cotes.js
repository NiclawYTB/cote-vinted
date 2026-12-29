// core/cotes — cotes sauvegardées sur le téléphone : un jeu déjà coté ressort tout de suite la fois suivante.
// Clé = mots du nom triés (accents, ordre et majuscules ignorés) + état voulu. Valable FRESH jours.
// Mots-clés : key, get, put, all, remove, slim.
(function (root) {
  const FRESH = 7; // jours
  const MAX = 800; // cotes gardées au plus (les plus anciennes partent)
  let mem = null, memRaw = null, dirty = false, timer = 0, since = 0; // cotes en mémoire (voir load)
  // Date d'une entrée du cache : lue au début du texte (« {"at":… » : c'est le premier champ écrit), sans tout décoder.
  // Avant : JSON.parse de chaque entrée, plusieurs fois par entrée pendant le tri (des centaines de ms au démarrage).
  const atOf = (k) => {
    const s = localStorage.getItem(k);
    const m = /^\{"at":(\d+)[,}]/.exec(s);
    if (m) return +m[1];
    try { return JSON.parse(s).at || 0; } catch (_) { return 0; }
  };
  // Écriture sûre dans la mémoire du téléphone (localStorage, ~5 Mo). Si elle est pleine, on libère d'abord
  // le cache des recherches (« ct: », re-téléchargeable), le plus ancien d'abord, puis on réessaie.
  // Les données de l'utilisateur (stock, cotes sauvegardées) ne sont jamais effacées.
  function purge(all) {
    const now = Date.now(), ks = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^(ct:|vt:)/.test(k)) ks.push(k); }
    const at = new Map(ks.map((k) => [k, atOf(k)])); // une lecture par entrée
    ks.sort((a, b) => at.get(a) - at.get(b));
    let n = 0;
    for (const k of ks) { if (all || now - at.get(k) > 6 * 3600 * 1000 || n < ks.length / 2) { localStorage.removeItem(k); n++; } }
    return n;
  }
  function setRaw(k, s) {
    for (let t = 0; t < 3; t++) {
      try { localStorage.setItem(k, s); return true; } catch (_) { if (!purge(t > 0)) break; }
    }
    return false;
  }
  function safeSet(k, v) {
    if (k === 'cotes') drop(); // écriture directe des cotes : la copie en mémoire est oubliée
    return setRaw(k, JSON.stringify(v));
  }
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } },
    set: safeSet,
  };
  // Lectures IA (« ai:<annonce> ») : jamais effacées avant, elles finissaient par remplir la mémoire avec le radar.
  // Au démarrage : celles de plus de 14 jours partent ; au-delà de 600, les plus anciennes (sans date = anciennes).
  function purgeAi() {
    const ks = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('ai:')) ks.push(k); }
    if (ks.length < 300) return;
    const at = (k) => { const m = /"at":(\d+)/.exec(localStorage.getItem(k) || ''); return m ? +m[1] : 0; };
    const now = Date.now(), list = ks.map((k) => [k, at(k)]).sort((a, b) => b[1] - a[1]);
    list.forEach(([k, t], i) => { if (i >= 600 || now - t > 14 * 86400000) localStorage.removeItem(k); });
  }
  try { purgeAi(); } catch (_) {}
  // Au démarrage : seulement ce qui est vraiment périmé. Avant, purge(false) effaçait tout ce qui avait plus de 6 h et au moins
  // la moitié du reste : cote de 24 h à refaire (une requête Vinted de plus) et suivi des ventes (« vt: ») perdu à chaque ouverture.
  function purgeOld() {
    const now = Date.now(), ks = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^(ct:|vt:)/.test(k)) ks.push(k); }
    for (const k of ks) if (now - atOf(k) > (k.startsWith('ct:') ? 1 : 60) * 86400000) localStorage.removeItem(k);
  }
  try { purgeOld(); } catch (_) {}
  const L = () => root.VH.lot;
  const oldKey = (q, want) => [...new Set(L().toks(q))].sort().join(' ') + '|' + (want || 'cib');
  // Lettre seule qui distingue deux jeux (Pokémon X / Y, Final Fantasy X, GTA V) : elle manquait dans la clé, la cote de l'un ressortait
  // pour l'autre (v45). Les autres clés ne changent pas ; une cote déjà enregistrée sous l'ancienne clé sert encore si c'est bien ce jeu.
  const letters = (q) => [...new Set(L().canon(q).split(' ').filter((w) => /^[vxyz]$/.test(w)))].sort().join(' ');
  const key = (q, want) => { const l = letters(q); return (l ? l + ' ' : '') + oldKey(q, want); };
  const oldOf = (all, q, want) => { const o = oldKey(q, want), c = all[o]; return o !== key(q, want) && c && key(c.name, want) === key(q, want) ? o : null; };

  // Cotes gardées en mémoire (jusqu'à 800, ~0,5 Mo de texte) : avant, chaque get() / put() relisait et décodait
  // tout le texte (~10 ms sur téléphone, des dizaines de fois par lot ou par passage du radar).
  // Le texte stocké sert de témoin : s'il a changé (écriture par un autre chemin), on relit.
  // Écriture groupée : plusieurs put() rapprochés → une seule écriture, faite aussi dès que l'appli passe en arrière-plan
  // (au pire, si l'appli est tuée sans passer en arrière-plan, les cotes des 2 dernières secondes sont à refaire).
  function drop() { mem = null; memRaw = null; dirty = false; if (timer) { clearTimeout(timer); timer = 0; } }
  function load() {
    if (dirty) return mem; // écriture en attente : la mémoire est la version à jour
    let raw = null;
    try { raw = localStorage.getItem('cotes'); } catch (_) {}
    if (mem && raw === memRaw) return mem;
    let v = null;
    try { v = JSON.parse(raw); } catch (_) {}
    mem = v && typeof v === 'object' ? v : {};
    memRaw = raw;
    return mem;
  }
  function flush() {
    if (timer) { clearTimeout(timer); timer = 0; }
    if (!dirty) return;
    dirty = false;
    if (!setRaw('cotes', JSON.stringify(mem))) { mem = null; memRaw = null; return; } // mémoire pleine : comme avant, la cote n'est pas gardée
    try { memRaw = localStorage.getItem('cotes'); } catch (_) { memRaw = null; } // texte tel que relu (comparaison rapide ensuite)
  }
  // Écrite 0,6 s après le dernier put() (2 s au plus après le premier) : un lot ou un passage du radar = 1 ou 2 écritures.
  function save() {
    const now = Date.now();
    if (!dirty) since = now;
    dirty = true;
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, Math.max(0, Math.min(600, since + 2000 - now)));
  }
  if (root.addEventListener) {
    root.addEventListener('pagehide', flush);
    if (root.document) root.document.addEventListener('visibilitychange', () => { if (root.document.visibilityState === 'hidden') flush(); });
  }

  // Statistiques sans les listes d'annonces (pour tenir dans la mémoire du téléphone).
  const PICK = ['med', 'q1', 'q3', 'n', 'kept', 'total', 'weak', 'out', 'fav', 'used', 'pal', 'pc', 'title'];
  const slim = (s) => Object.fromEntries(Object.entries(s || {}).filter(([, v]) => v).map(([k, v]) => [k, Object.fromEntries(PICK.filter((f) => v[f] !== undefined).map((f) => [f, v[f]]))]));

  // Version du calcul des cotes. Une cote sauvegardée par un calcul plus ancien reste dans Mes cotes et les révisions,
  // mais n'est plus reprise telle quelle pour coter (Lot, Recherche, radar) : elle est recalculée à la prochaine recherche.
  // 2 : Vinted compte double face à Leboncoin, source isolée écartée, complet ≠ cartouches non précisées, confiance revue.
  // 4 (v42) : cartouches seules plus comptées comme complètes sur Game Boy, GBA, NES, Super Nintendo et N64. Seules ces cotes-là
  // sont refaites : les autres cotes de la version 3 restent valables (pas de recherches Vinted en plus).
  const MODEL = 4;
  const upToDate = (c) => (c.m || 1) === MODEL || ((c.m || 1) === 3 && !L().isCarton(c.name));
  function get(q, want, maxDays = FRESH) {
    let c = load()[key(q, want)] || load()[oldOf(load(), q, want)];
    if (c && letters(c.name) !== letters(q)) c = null;
    return c && upToDate(c) && Date.now() - c.at < maxDays * 86400000 ? c : null;
  }
  function put(q, want, e, s) {
    if (!e || e.est == null) return;
    const all = load(), old = oldOf(all, q, want);
    if (old) delete all[old]; // même jeu, ancienne clé : remplacée par la nouvelle cote
    // Copie JSON : l'entrée est exactement celle qu'on relirait du stockage (et l'appelant peut modifier ses objets).
    all[key(q, want)] = JSON.parse(JSON.stringify({ name: String(q).trim(), want: want || 'cib', at: Date.now(), m: MODEL, e, s: slim(s) }));
    const keys = Object.keys(all);
    if (keys.length > MAX) {
      const gone = keys.sort((a, b) => all[a].at - all[b].at).slice(0, keys.length - MAX);
      archive(gone.map((k) => [k, all[k]]));
      gone.forEach((k) => delete all[k]);
    }
    save();
  }
  const all = () => Object.values(load()).sort((a, b) => b.at - a.at);
  // Archive des anciennes cotes (au-delà des 800 gardées en entier) : juste nom, état, date et prix, pour les flashcards.
  // Une cote archivée ne sert plus aux estimations ; elle reste dans Mes cotes et dans les révisions.
  function archive(list) {
    if (!list.length) return;
    let a = {};
    try { a = JSON.parse(localStorage.getItem('cotesArch') || '{}') || {}; } catch (_) { a = {}; }
    for (const [k, c] of list) if (c && c.e && c.e.est != null) a[k] = { name: c.name, want: c.want, at: c.at, est: c.e.est };
    const ks = Object.keys(a);
    if (ks.length > 5000) ks.sort((x, y) => a[x].at - a[y].at).slice(0, ks.length - 5000).forEach((k) => delete a[k]);
    setRaw('cotesArch', JSON.stringify(a));
  }
  const archived = () => { try { return Object.values(JSON.parse(localStorage.getItem('cotesArch') || '{}') || {}); } catch (_) { return []; } };
  function remove(q, want) { const a = load(), o = oldOf(a, q, want); delete a[key(q, want)]; if (o) delete a[o]; save(); }

  // v23-24 : accessoires (copies « compatibles » écartées en v24) (packs écartés, prix sans boîte) et forte concurrence (sous le bas du marché) calculés autrement.
  // Les cotes déjà sauvegardées concernées sont recalculées à la prochaine recherche.
  try {
    const v0 = store.get('cotesV', 1) || 1;
    if (v0 < 24 && root.VH.lot) for (const c of all()) if (root.VH.lot.isAcc(c.name) || (c.e && c.e.nAsk >= 25)) remove(c.name, c.want);
    // v27 : cote « jeu seul » déduite du complet quand peu d'annonces disent « seul » → anciennes cotes « seul » recalculées,
    // cotes du catalogue (24 h) aussi.
    if (v0 < 27) for (const c of all()) if (c.want === 'loose') remove(c.name, c.want);
    // v29 : la règle « forte concurrence » ne baisse plus les jeux qui se vendent bien → ces cotes sont recalculées.
    if (v0 < 29) {
      if (root.VH.lot) for (const c of all()) if (c.e && c.e.nAsk >= 25 && !root.VH.lot.isAcc(c.name)) remove(c.name, c.want);
      const ks = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('cat:')) ks.push(k); }
      ks.forEach((k) => localStorage.removeItem(k));
    }
    if (v0 < 29) store.set('cotesV', 29);
  } catch (_) {}
  const api = { FRESH, MODEL, upToDate, key, get, put, all, archived, remove, slim, safeSet, flush };
  (root.VH = root.VH || {}).cotes = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
