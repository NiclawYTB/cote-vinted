// mescotes — cotes ajoutées à la main + paquet de flashcards (fonctions sans affichage, testables à part).
// Cote perso : { id, name, plat, want, cote, at }, gardée sous « mescotes » (jamais effacée automatiquement).
// Paquet : cotes perso + cotes trouvées par l'appli (y compris les anciennes archivées) + cotes du catalogue.
// Révision type Leitner : boîte 1 à 5, une bonne réponse fait monter d'une boîte (révision plus espacée),
// une erreur renvoie en boîte 1.
// Mots-clés : PLATS, WANTS, makeCote, deck, grade, review, pick, stats.
(function (root) {
  const L = () => root.VH.lot;
  const DAY = 86400000;
  const GAP = [0, 0, 1, 3, 7, 14]; // jours avant la prochaine révision, par boîte
  const PLATS = ['Switch 2', 'Switch', 'PS5', 'PS4', 'PS3', 'PS2', 'PS1', 'PSP', 'PS Vita', 'Wii U', 'Wii', 'GameCube', 'N64', '3DS', 'DS',
    'GBA', 'GB Color', 'Game Boy', 'Super Nintendo', 'NES', 'Xbox Series', 'Xbox One', 'Xbox 360', 'Xbox', 'Mega Drive', 'Dreamcast', 'Autre'];
  const WANTS = [['cib', 'Complet'], ['loose', 'Sans boîte'], ['neuf', 'Neuf scellé']];
  const WANT_FR = { cib: 'complet', loose: 'sans boîte', neuf: 'neuf' };
  const r2 = (n) => Math.round(n * 100) / 100;

  // Plateforme lisible d'un nom (« Mario Kart Wii » → « Wii »).
  const platOf = (name) => { const p = L().platformOf(name); return p.length ? L().PLAT_NAME[p[0]] : ''; };
  // Même jeu, même état → même carte (accents, ordre des mots et console écrite autrement ignorés).
  const cardKey = (name, plat, want) => {
    const n = String(name || '');
    const withPlat = plat && !platOf(n) ? `${n} ${plat}` : n;
    return [...new Set(L().toks(withPlat))].sort().join(' ') + '|' + (want || 'cib');
  };

  function makeCote(f, now) {
    const name = String(f.name || '').replace(/\s+/g, ' ').trim();
    const cote = root.VH.stats.money(f.cote);
    if (name.length < 2) return { error: 'Donne le nom du jeu.' };
    if (cote == null || cote <= 0) return { error: 'Indique la cote en euros.' };
    return { cote: { id: f.id || 'm' + (now || Date.now()).toString(36) + Math.random().toString(36).slice(2, 6), name,
      plat: f.plat || platOf(name) || 'Autre', want: f.want || 'cib', cote: r2(cote), at: now || Date.now() } };
  }

  // Toutes les cotes connues → une carte par jeu et par état. Priorité : la tienne, puis la plus récente de l'appli.
  // src.mine : cotes perso ; src.auto : cotes sauvegardées ({ name, want, at, e: { est } }) ;
  // src.arch : anciennes cotes archivées ({ name, want, at, est }) ; src.cat : cotes du catalogue ({ name, plat, at, v: { loose, cib, neuf } }).
  function deck(src) {
    const cards = new Map();
    const add = (c, rank) => {
      if (!c.name || !Number.isFinite(c.cote) || c.cote <= 0) return;
      const k = cardKey(c.name, c.plat, c.want);
      const cur = cards.get(k);
      if (!cur || rank < cur.rank || (rank === cur.rank && c.at > cur.at)) cards.set(k, { ...c, key: k, rank });
    };
    for (const m of src.mine || []) add({ id: 'm:' + m.id, name: m.name, plat: m.plat || platOf(m.name), want: m.want, cote: m.cote, at: m.at, from: 'perso' }, 0);
    for (const a of src.auto || []) if (a && a.e) add({ name: a.name, plat: platOf(a.name), want: a.want, cote: a.e.est, at: a.at, from: 'appli' }, 1);
    for (const a of src.arch || []) add({ name: a.name, plat: platOf(a.name), want: a.want, cote: a.est, at: a.at, from: 'appli' }, 1);
    for (const g of src.cat || []) for (const [w] of WANTS) if (g.v && g.v[w] != null) add({ name: g.name, plat: g.plat, want: w, cote: g.v[w], at: g.at, from: 'catalogue' }, 2);
    return [...cards.values()].map((c) => ({ ...c, id: c.id || 'c:' + c.key }));
  }

  // Ta réponse est juste si elle tombe à 20 % près (2 € près pour les petits jeux).
  function grade(guess, cote) {
    if (!Number.isFinite(guess)) return { ok: null, diff: null, pct: null };
    const diff = r2(guess - cote);
    return { ok: Math.abs(diff) <= Math.max(2, cote * 0.2), diff, pct: cote > 0 ? Math.round((diff / cote) * 100) : null };
  }
  // Après une carte : boîte suivante si tu savais, retour en boîte 1 sinon.
  function review(p, ok, now) {
    const box = ok ? Math.min(5, ((p && p.box) || 1) + 1) : 1;
    return { box, due: (now || Date.now()) + GAP[box] * DAY, seen: ((p && p.seen) || 0) + 1, ok: ((p && p.ok) || 0) + (ok ? 1 : 0) };
  }
  // Session : d'abord les cartes à revoir (les plus mal connues en premier), puis des nouvelles, puis le reste.
  function pick(cards, prog, n, now, rnd) {
    const t = now || Date.now(), R = rnd || Math.random;
    const mix = (a) => a.map((x) => [R(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
    const due = [], fresh = [], later = [];
    for (const c of cards) { const p = prog[c.id]; (!p ? fresh : p.due <= t ? due : later).push(c); }
    const box = (c) => prog[c.id].box;
    const out = [...mix(due).sort((a, b) => box(a) - box(b)), ...mix(fresh), ...later.sort((a, b) => prog[a.id].due - prog[b.id].due)].slice(0, n);
    return mix(out);
  }
  function stats(cards, prog, now) {
    const t = now || Date.now();
    let due = 0, fresh = 0, known = 0;
    for (const c of cards) { const p = prog[c.id]; if (!p) fresh++; else { if (p.due <= t) due++; if (p.box >= 4) known++; } }
    return { n: cards.length, due, fresh, known };
  }

  const api = { PLATS, WANTS, WANT_FR, platOf, cardKey, makeCote, deck, grade, review, pick, stats };
  (root.VH = root.VH || {}).mesCotes = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
