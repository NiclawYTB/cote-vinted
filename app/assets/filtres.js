// core/filtres — mots interdits de base (avec une croix pour les retirer) et catégories de Tout Vinted / Recherche (v44).
// Fonctions pures. Les mots dépendent de ce qui est cherché : « ps4 » → PS5, PS3, Switch, Xbox One, vide, cassé, HS, console…
// Un mot retiré avec la croix est gardé dans la clé « exclOff » (liste de « groupe>mot »), propre à la catégorie et à la console.
// Mots-clés : CATS, catOf, isConsole, words, active, clean, stripper, count, panel.
(function (root) {
  const req = (n, f) => (root.VH && root.VH[n]) || (typeof require !== 'undefined' ? (() => { try { return require(f); } catch (_) { return null; } })() : null);
  const L = () => req('lot', './lot.js'), E = () => req('estim', './estim.js');
  const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const norm = (s) => fold(s).replace(/[^a-z0-9+&]+/g, ' ').replace(/\s+/g, ' ').trim();

  // Mots généraux : ce que le vendeur écrit → une seule étiquette. « vide » ne touche pas « vidéo », « casse » pas « casse-tête ».
  const W = {
    vide: ['vide', /\bvides?\b(?! (grenier|poche|dressing|maison))/g],
    casse: ['cassé', /\b(casse|casses|cassee|cassees|brisee?s?|fissuree?s?|broken|damaged)\b(?! (tete|noisettes?|briques?|cou|croute))/g],
    hs: ['HS', /\b(hs|h s|hors service|en panne|defectueu(x|se|ses)|ne (fonctionne|marche|s allume|lit|charge|se lance)( pas| plus)|a reparer|not working|faulty)\b/g],
    pieces: ['pour pièces', /\b(pour (les )?pieces?|for parts|pieces detachees)\b/g],
    reserve: ['réservé', /\breserve(e|s|es)?\b/g],
    abime: ['abîmé', /\b(abimee?s?|tres usee?s?|dechiree?s?)\b/g],
    tache: ['taché', /\btachee?s?\b/g],
    troue: ['troué', /\btrouee?s?\b/g],
    lot: ['lot', /\blots?\b/g],
    incomplet: ['incomplet', /\bincomplete?s?\b/g],
    bloque: ['bloqué', /\b(bloquee?s?|icloud|verrouillee?s?)\b/g],
    echantillon: ['échantillon', /\b(echantillons?|miniatures?|sample)\b/g],
    testeur: ['testeur', /\b(testeurs?|tester)\b/g],
  };
  // Accessoire vendu seul : le mot est au début du titre (« Manette PS4 »), pas après « avec » ou « + » (« PS4 avec manette »).
  const LEAD = { manette: ['manette', 'manettes?|joy ?cons?|dualshock|dualsense|controll?er'], jeu: ['jeu', 'jeux?'], housse: ['housse', 'housses?|sacoches?|etuis?|coques?|pochettes?|supports?|protections?|films?'],
    boite: ['boîte seule', 'boites?|boitiers?|emballages?|cartons?'], chargeur: ['chargeur', 'chargeurs?|cables?|alimentations?|docks?|station'], lacets: ['lacets', 'lacets?|semelles?'], dustbag: ['dustbag', 'dust ?bags?|bandoulieres?'] };
  const lead = (k) => new RegExp(`^(?:(?:un|une|la|le|les|lot|de|du|\\d+|belle|petite?|nintendo|sony|original\\w*) )*(?:${LEAD[k][1]})\\b`);

  // Catégories. types = groupes de estim.js (TYPES) ; words = mots de base.
  const GEN = ['vide', 'casse', 'hs', 'pieces', 'reserve'];
  const CATS = [
    { k: 'jeu', l: 'Jeux vidéo', types: ['jeu'], words: [...GEN, 'console', '>manette'], plats: true },
    { k: 'console', l: 'Consoles', types: ['console'], words: [...GEN, '>jeu', '>manette', '>housse', '>boite', '>chargeur'], plats: true },
    { k: 'acc', l: 'Manettes, accessoires', types: ['manette'], words: [...GEN, 'console', '>jeu'], plats: true },
    { k: 'vet', l: 'Vêtements', types: ['jean', 'pantalon', 'short', 'jupe', 'robe', 'combinaison', 't-shirt', 'polo', 'chemise', 'top', 'pull', 'sweat', 'veste', 'manteau', 'survetement', 'maillot', 'maillot de bain', 'lingerie', 'casquette', 'echarpe'],
      words: ['abime', 'tache', 'troue', 'lot', 'reserve'] },
    { k: 'chau', l: 'Chaussures', types: ['baskets', 'chaussures', 'sandales', 'bottes'], words: ['abime', 'troue', '>boite', '>lacets', 'lot', 'reserve'] },
    { k: 'sac', l: 'Sacs, montres, bijoux', types: ['sac', 'portefeuille', 'ceinture', 'lunettes', 'montre', 'bijou', 'casquette', 'echarpe'], words: ['abime', 'casse', '>boite', '>dustbag', 'lot', 'reserve'] },
    { k: 'tech', l: 'Téléphones, high-tech', types: ['telephone', 'ecouteurs', 'enceinte', 'tablette', 'ordinateur', 'appareil photo', 'montre', 'velo'], words: [...GEN, 'bloque', '>housse', '>boite', '>chargeur'] },
    { k: 'beaute', l: 'Beauté, parfums', types: ['parfum', 'maquillage'], words: ['vide', 'echantillon', 'testeur', 'lot', 'reserve'] },
    { k: 'livre', l: 'Livres, BD', types: ['livre'], words: ['abime', 'incomplet', 'lot', 'reserve'] },
    { k: 'jouet', l: 'Jouets, jeux de société', types: ['jouet', 'jeu de societe', 'jeu', 'poussette'], words: ['vide', 'casse', 'incomplet', '>boite', 'lot', 'reserve'] },
    { k: 'maison', l: 'Maison, déco', types: ['lampe', 'vase'], words: ['casse', 'hs', 'lot', 'reserve'] },
  ];
  const AUTRE = { k: 'autre', l: 'Autre', types: null, words: ['vide', 'casse', 'hs', 'pieces', 'reserve'] };
  const cat = (k) => CATS.find((c) => c.k === k) || AUTRE;

  // Autres consoles proposées pour celle cherchée : les plus proches, celles que Vinted mélange.
  const NEAR = { ps5: ['ps4', 'ps3', 'switch', 'xseries', 'xone'], ps4: ['ps5', 'ps3', 'switch', 'xone', 'x360'], ps3: ['ps4', 'ps2', 'x360', 'wii'], ps2: ['ps1', 'ps3', 'xbox', 'gamecube'], ps1: ['ps2', 'ps3', 'n64'],
    psp: ['vita', 'ps3', 'ds'], vita: ['psp', 'ps4', '3ds'], switch: ['switch2', 'wiiu', 'wii', 'ps4', 'ps5', 'xone'], switch2: ['switch', 'ps5'], wiiu: ['wii', 'switch', '3ds'], wii: ['wiiu', 'gamecube', 'switch', 'ps3', 'ds'],
    gamecube: ['wii', 'n64', 'ps2'], n64: ['gamecube', 'snes', 'nes'], snes: ['nes', 'n64', 'megadrive'], nes: ['snes', 'gb'], ds: ['3ds', 'gba', 'wii', 'psp'], '3ds': ['ds', 'switch', 'wiiu'], gba: ['gb', 'gbc', 'ds'], gbc: ['gb', 'gba'], gb: ['gbc', 'gba'],
    xseries: ['xone', 'ps5', 'x360'], xone: ['xseries', 'x360', 'ps4'], x360: ['xone', 'xbox', 'ps3'], xbox: ['x360', 'ps2'], megadrive: ['mastersystem', 'gamegear', 'snes'], mastersystem: ['megadrive', 'gamegear'],
    dreamcast: ['saturn', 'ps2'], saturn: ['dreamcast', 'megadrive'], gamegear: ['megadrive', 'mastersystem', 'gb'] };
  const platsOf = (s) => [...new Set(L() ? L().platformOf(s) : [])];

  // Annonce de console : « Console PS4 », « PS4 Slim 500 Go », « PS4 noire + 2 manettes ». Pas « FIFA 23 PS4 » ni « Manette PS4 ».
  const CONSOLE_OK = new Set(('sony nintendo microsoft playstation slim pro fat oled lite digital edition numerique standard noire noir blanche blanc bleue bleu rouge grise gris rose verte vert violet violette argent neuve neuf occasion comme tres bon bonne etat ' +
    'parfait superbe complete complet fonctionnelle fonctionnel testee teste modele version v1 v2 xl new pal fr francaise originale original go gb to tb en la une un de couleur neon jaune turquoise corail retro xl avec').split(' '));
  function isConsole(title) {
    if (!L()) return false;
    const t = norm(title);
    if (Object.keys(LEAD).some((k) => lead(k).test(t))) return false;
    const p = platsOf(title);
    if (/\bconsoles?\b/.test(t)) return !/\b(jeux?|pour|sur|compatible)\b.*\bconsoles?\b/.test(t);
    if (!p.length) return false;
    if (/\b(16|32|64|120|128|160|250|256|320|500|825) ?(go|gb)\b|\b[12] ?(to|tb)\b/.test(t)) return !/\b(carte|disque|ssd|sd|cle)\b/.test(t);
    const head = L().canon(title).split(/ (?:avec|et|with|con) | ?\+ ?/)[0].split(' ').filter(Boolean);
    return p.includes(head.find((w) => !CONSOLE_OK.has(w))) && !head.some((w) => !p.includes(w) && !CONSOLE_OK.has(w) && !/^\d+$/.test(w));
  }

  // Catégorie de ce qui est cherché : type reconnu, sinon console citée, sinon ce que dit l'IA.
  function catOf(info, text) {
    const q = [text, info && info.typed, info && info.modele, info && info.recherche].filter(Boolean).join(' ');
    const p = platsOf(q);
    if (p.length && L()) {
      if (isConsole(q) || !L().nameToks(q).some((w) => !CONSOLE_OK.has(w))) return 'console';
      return L().isAcc(q) ? 'acc' : 'jeu';
    }
    const t = E() && (E().typeOf((info && info.type) || '') || E().typeOf(q));
    const c = t && CATS.find((x) => x.types.includes(t.k));
    if (c) return c.k;
    const ai = fold(info && info.categorie);
    const m = [[/console/, 'console'], [/jeu.*video|video.*jeu/, 'jeu'], [/vetement|mode/, 'vet'], [/chauss/, 'chau'], [/sac|bijou|montre|accessoire/, 'sac'], [/electron|telephone|high|informat/, 'tech'], [/beaute|parfum|cosmet/, 'beaute'], [/livre|bd|manga/, 'livre'], [/jouet|jeu/, 'jouet'], [/maison|deco|meuble/, 'maison']].find(([re]) => re.test(ai));
    return m ? m[1] : 'autre';
  }

  // Mots de base pour une catégorie et une recherche : [{ id, label, hit(title), strip(title) }]. Un mot tapé dans la recherche n'est jamais interdit.
  // light : catégorie non choisie dans Recherche (on regarde, on ne cote pas) → ni « console » ni « jeu », seulement les mots sûrs.
  function words(k, query, opt = {}) {
    const c = cat(k), q = norm(query), qp = platsOf(query), out = [];
    if (qp.length && (c.plats || opt.light)) {
      const g = qp[0];
      for (const p of NEAR[g] || []) {
        if (qp.includes(p)) continue;
        out.push({ id: `${g}>${p}`, label: L().PLAT_NAME[p], plat: p,
          hit: (t) => { const x = platsOf(t); return x.includes(p) && !x.some((y) => qp.includes(y)); }, // « PS4 compatible PS5 » reste
          strip: (t) => L().canon(t).split(' ').filter((w) => w !== p).join(' ') });
      }
    }
    for (const w of opt.light ? GEN : c.words) {
      if (w === 'console') {
        if (/\bconsoles?\b/.test(q)) continue;
        out.push({ id: `${c.k}>console`, label: 'console', hit: isConsole, strip: (t) => norm(t).replace(/\bconsoles?\b/g, ' ').replace(/^ ?(?:(?:nintendo|sony) )?(?:switch|ps ?\d|wii u|wii|xbox(?: \w+)?|3ds|2ds|ds) (?:avec|et|with|\+|&) /, ' ') + ' ' + platsOf(t).map((p) => L().PLAT_NAME[p]).join(' ') });
      } else if (w[0] === '>') {
        const x = w.slice(1), re = lead(x);
        if (new RegExp(`\\b(?:${LEAD[x][1]})\\b`).test(q)) continue;
        out.push({ id: `${c.k}>${x}`, label: LEAD[x][0], hit: (t) => re.test(norm(t)), strip: (t) => norm(t).replace(re, ' ').trim() });
      } else {
        const [label, re] = W[w];
        if (q.search(re) >= 0) continue;
        out.push({ id: `${opt.light ? 'tout' : c.k}>${w}`, label, hit: (t) => norm(t).search(re) >= 0, strip: (t) => norm(t).replace(re, ' ').replace(/\s+/g, ' ').trim() });
      }
    }
    return out;
  }
  const active = (list, off) => list.filter((w) => !(off || []).includes(w.id));
  // Titre sans les mots que l'utilisateur a remis : le moteur de cote ne les voit plus, donc ne les écarte plus. null si rien n'a été remis.
  function stripper(list, off) {
    const on = list.filter((w) => (off || []).includes(w.id));
    return on.length ? (t) => on.reduce((s, w) => (w.hit(s) ? w.strip(s) : s), t) : null;
  }
  const count = (list, items) => Object.fromEntries(list.map((w) => [w.id, (items || []).filter((i) => i && i.title && w.hit(i.title)).length]));
  // Annonces gardées. chosen = catégorie choisie à la main (ou devinée pour coter) : les autres types d'article partent aussi.
  function clean(items, k, list, off, chosen) {
    const use = active(list, off), c = cat(k), offIds = off || [], out = {};
    const kept = (items || []).filter((i) => {
      const t = (i && i.title) || '';
      const w = use.find((x) => x.hit(t));
      let why = w ? w.label : '';
      if (!why && chosen && c.types) {
        if (k === 'console') { if (!isConsole(t) && !list.some((x) => offIds.includes(x.id) && x.hit(t))) why = 'autre catégorie'; }
        else if (E() && E().typesIn) { const T = [...E().typesIn(' ' + norm(t) + ' ')]; if (T.length && !T.some((x) => c.types.includes(x)) && !(k === 'jeu' || k === 'acc')) why = 'autre catégorie'; }
      }
      if (why) out[why] = (out[why] || 0) + 1;
      return !why;
    });
    return { items: kept, removed: (items || []).length - kept.length, out };
  }

  // ------------------------------------------------------------ affichage (commun à Prix, Tout Vinted et Recherche)
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function panel(list, off, n) {
    const back = list.filter((w) => (off || []).includes(w.id));
    return `<div class="bw">${active(list, off).map((w) => `<button type="button" class="chip bwx" data-bw="${esc(w.id)}" aria-label="Ne plus interdire « ${esc(w.label)} »">${esc(w.label)}${n && n[w.id] ? ` <small>${n[w.id]}</small>` : ''}<i aria-hidden="true">×</i></button>`).join('')}</div>` +
      (back.length ? `<div class="bw"><span class="p">Remettre :</span>${back.map((w) => `<button type="button" class="chip bwo" data-bw="${esc(w.id)}">+ ${esc(w.label)}</button>`).join('')}</div>` : '');
  }
  // Croix touchée : le mot passe d'un côté à l'autre. Renvoie la nouvelle liste.
  const toggle = (off, id) => ((off || []).includes(id) ? off.filter((x) => x !== id) : [...(off || []), id].slice(-200));

  const api = { CATS, cat, catOf, isConsole, words, active, stripper, count, clean, panel, toggle };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).filtres = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
