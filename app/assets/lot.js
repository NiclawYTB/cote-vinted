// core/lot — estimation prudente d'un lot de jeux vidéo (fonctions pures, testables hors appli).
// Mots-clés : canon, platformOf, gameMatch, strictStats, mmStats, pcPick, estimate, totals.
(function (root) {
  const S = typeof module !== 'undefined' && module.exports ? require('./stats.js') : root.VH.stats;
  // Langues, fautes de frappe, abréviations, suites numérotées, produits dérivés : voir query.js.
  const Q = typeof module !== 'undefined' && module.exports ? require('./query.js') : root.VH.query;
  const E = typeof module !== 'undefined' && module.exports ? require('./editions.js') : root.VH.editions;
  const fold = S.fold;

  // Plateformes : expressions → code canonique (ordre = plus long d'abord).
  const PLAT = [
    [/\b(switch\s*2|ns2)\b/g, 'switch2'], [/\bnintendo\s*switch\b|\bswitch\b/g, 'switch'],
    [/\bwii\s*u\b/g, 'wiiu'], [/\bwii\b/g, 'wii'],
    [/\bnew\s*(3|2)ds(\s*xl)?\b|\b[32]ds(\s*xl)?\b|\bnintendo\s*3ds\b|\bn3ds\b/g, '3ds'],
    [/\bnintendo\s*ds(i)?\b|\bds(i|\s*lite)?\b|\bnds\b/g, 'ds'],
    [/\bgame\s*boy\s*advance\b|\bgba\b/g, 'gba'], [/\bgame\s*boy\s*colou?r\b|\bgbc\b/g, 'gbc'], [/\bgame\s*boy\b|\bgameboy\b/g, 'gb'],
    [/\bgame\s*cube\b|\bgamecube\b|\bngc\b/g, 'gamecube'], [/\bnintendo\s*64\b|\bn64\b/g, 'n64'],
    [/\bsuper\s*nintendo\b|\bsnes\b|\bsuper\s*nes\b/g, 'snes'], [/\bnes\b/g, 'nes'],
    [/\b(playstation|ps)\s*5\b/g, 'ps5'], [/\b(playstation|ps)\s*4\b/g, 'ps4'], [/\b(playstation|ps)\s*3\b/g, 'ps3'],
    [/\b(playstation|ps)\s*2\b/g, 'ps2'], [/\b(playstation\s*(1|one)|ps\s*1|psx|ps\s*one|psone)\b/g, 'ps1'],
    [/\bps\s*vita\b|\bpsvita\b|\bvita\b/g, 'vita'], [/\bpsp\b/g, 'psp'],
    [/\bxbox\s*series?(\s*[xs])?(\s*[xs])?\b|\bseries\s*[xs]\b/g, 'xseries'], [/\bxbox\s*one\b/g, 'xone'], [/\bxbox\s*360\b|\bx360\b/g, 'x360'], [/\bxbox\b/g, 'xbox'],
    [/\bmega\s*drive\b|\bmegadrive\b|\bgenesis\b/g, 'megadrive'], [/\bmaster\s*system\b/g, 'mastersystem'],
    [/\bdreamcast\b/g, 'dreamcast'], [/\bsaturn\b/g, 'saturn'], [/\bgame\s*gear\b/g, 'gamegear'],
  ];
  const PLAT_NAME = { switch2: 'Switch 2', switch: 'Switch', wiiu: 'Wii U', wii: 'Wii', '3ds': '3DS', ds: 'DS', gba: 'GBA', gbc: 'GB Color', gb: 'Game Boy',
    gamecube: 'GameCube', n64: 'N64', snes: 'Super Nintendo', nes: 'NES', ps5: 'PS5', ps4: 'PS4', ps3: 'PS3', ps2: 'PS2', ps1: 'PS1', vita: 'PS Vita',
    psp: 'PSP', xseries: 'Xbox Series', xone: 'Xbox One', x360: 'Xbox 360', xbox: 'Xbox', megadrive: 'Mega Drive', mastersystem: 'Master System',
    dreamcast: 'Dreamcast', saturn: 'Saturn', gamegear: 'Game Gear' };
  const PLATS = new Set(Object.keys(PLAT_NAME));
  // Mots sans rapport avec le jeu : ignorés pour reconnaître les annonces et pour la clé des cotes sauvegardées.
  const NOISE = new Set(('nintendo playstation sony microsoft sega jeu jeux video videos game games pal fr fra francais francaise version vf complet complete ' +
    'cib boite boitier notice manuel cartouche cart disque cd dvd blister scelle sous etat tres bon tbe neuf neuve occasion the and de du des la le les un une et ' +
    'ou en sur avec sans pour edition').split(' '));
  // Annonces à écarter (sauf si la recherche les demande).
  // (pluriels compris : « Mario Kart Wii + 2 volants »)
  const JUNK = /\b(lot|lots|consoles?|manettes?|volants?|wiimote|nunchuk|balanceboard|motionplus|boitier vide|boite vide|jaquettes?|notice seule|guides?|artbook|amiibos?|figurines?|posters?|steelbook seul|dlc|code de telechargement|carte cadeau|reparation|hs|pour pieces)\b/;
  // Accessoires et consoles (« Nunchuk Wii », « Manette PS4 »…) : chaque mot → sa famille.
  // Une annonce d'accessoire qui contient une AUTRE famille (« Wiimote + Nunchuk ») est un pack : écartée.
  const ACC_KIND = [
    [/\bnunchuk\b/, 'nunchuk'], [/\bwiimote\b|\btelecommande\b/, 'wiimote'], [/\bjoycon\b/, 'joycon'], [/\bmotionplus\b/, 'motionplus'],
    [/\bmanettes?\b|\bcontroll?ers?\b|\bcontroleurs?\b|\bdualshock\b|\bdualsense\b|\bgamepad\b/, 'manette'],
    [/\bconsoles?\b/, 'console'], [/\bvolants?\b/, 'volant'], [/\bbalanceboard\b/, 'board'],
    [/\bchargeurs?\b|\bstation de (charge|recharge)\b|\bdock\b|\bbatteries?\b/, 'charge'],
    [/\bcables?\b|\balimentation\b|\bbloc secteur\b|\badaptateur\b|\bhdmi\b|\bperitel\b/, 'cable'],
    [/\bcapteur\b|\bsensor\b|\bbarre\b/, 'capteur'], [/\bcarte memoire\b|\bmemory card\b/, 'memoire'],
    [/\bcamera\b|\beye ?toy\b/, 'camera'], [/\bzapper\b|\bpistolet\b/, 'zapper'], [/\bmicros?\b|\bmicrophone\b/, 'micro'],
    [/\bguitare\b|\bbatterie rock\b/, 'guitare'], [/\bhousses?\b|\bsacoche\b|\betui\b/, 'housse'], [/\bstylets?\b/, 'stylet'],
    [/\bdragonnes?\b|\b(wrist )?straps?\b|\bsangles?\b|\blaniere\b|\bcordon\b/, 'dragonne'], [/\bcoques?\b|\bcache\b|\bcouvercle\b|\bstickers?\b|\bskins?\b|\bjoysticks? de remplacement\b/, 'piece'],
  ];
  const kindsOf = (ct) => new Set(ACC_KIND.filter(([re]) => re.test(ct)).map(([, k]) => k));
  const isAcc = (q) => kindsOf(canon(q)).size > 0;
  // Accessoire : HS, pièces, plusieurs exemplaires → écartés aussi.
  const ACC_BAD = /\b(lot|lots|hs|pour pieces|reparation|defectueux|en panne|ne fonctionne pas|ne marche pas)\b/;
  // Copies et modèles « compatibles » (souvent 5 € neufs) : ils tirent la cote des originaux vers le bas.
  const CLONE = /\b(compatibles?|non officiel(le)?s?|pas officiel(le)?|non originale?s?|generique|copie|replique|replica|sans marque|third party|tierce|de type|style|freaks and geeks|freaks geeks|under control|subsonic|bigben|big ben|steelplay|kqp|gammac|qumox|zedlabz)\b/;
  const MANY = /\b(x ?[2-9]|[2-9] ?x|[2-9] (nunchuk|wiimote|joycon|manettes?)|paire|nunchuks|manettes|wiimotes)\b/;
  // Versions étrangères : écartées sauf si la recherche les demande (une version FR se vend mieux en France).
  // Mots de langue courts des annonces européennes (« PAL ITA », « ENG ») compris. Une annonce qui dit aussi « FR » / « multi » reste gardée.
  const words = (list) => new RegExp('\\b(' + list.join('|') + ')\\b');
  const FAR = ['jap', 'famicom', 'japonais', 'japonaise', 'japan', 'japanese', 'jp', 'jpn', 'import', 'ntsc', 'version us', 'us version', 'usa', 'americaine?', 'asia', 'asiatique', 'chinois', 'chinoise',
    'coreen(ne)?', 'korean'];
  const FOREIGN = words([...FAR, 'anglais', 'anglaise', 'english', 'uk', 'allemand', 'allemande', 'deutsch', 'german', 'italien', 'italienne', 'italian', 'italiano', 'espagnol', 'espagnole',
    'spanish', 'espanol', 'tedesco', 'inglese', 'ingles', 'aleman', 'ita', 'esp', 'eng', 'ger', 'deu']);
  // Switch : une cartouche européenne contient toutes les langues (« PAL ITA » = même jeu). Seules les versions
  // japonaises, américaines ou asiatiques restent écartées.
  const FOREIGN_SWITCH = words(FAR), onSwitch = (p) => p === 'switch' || p === 'switch2';
  // Annonces d'achat ou d'échange (« Je recherche… ») : leur prix ne veut rien dire.
  const WANTED = /\b(je|on) (re)?cherche\b|^(re)?cherche\b|^(j )?achete\b|^(suche|cerco|busco|looking for|wanted)\b|^echange\b.*\bcontre\b/;
  const FRENCH = /\b(fr|fra|francais|francaise|vf|multi|multilingue|multilangues?)\b/;
  const RARE = /\b(collector|collectors|limit[ée]e?|limited|big ?box|steelbook|edition speciale|special edition|premium|deluxe box|day ?one|neuf sous blister|scelle)\b/;
  const BUDGET = /\b(platinum|essentials|player'?s? choice|nintendo selects|classics|best of|budget)\b/;

  const canonOf = (s) => {
    let t = ' ' + fold(s).replace(/ß/g, 'ss').replace(/[’`´]/g, "'").replace(/'s\b/g, '').replace(/[^a-z0-9+ ]+/g, ' ') + ' ';
    t = t.replace(/\b(parfait|excellent) etat\b|\bcomme neuf\b/g, ' '); // état de l'annonce, pas le nom du jeu
    t = t.replace(/\bnunch?u(c?k|nk|c)s?\b/g, 'nunchuk').replace(/\bwii ?remote\b|\bwiimotes?\b|\bwii ?motes?\b/g, 'wiimote').replace(/\bjoy ?cons?\b/g, 'joycon')
      .replace(/\bmotion ?plus\b/g, 'motionplus').replace(/\bbalance ?board\b|\bwii ?fit ?board\b/g, 'balanceboard');
    t = t.replace(/\bnes classics\b/g, 'classics'); // gamme « NES Classics » sur GBA : pas une cartouche NES
    for (const [re, code] of PLAT) t = t.replace(re, ' ' + code + ' ');
    return t.replace(/(\d)\+(?=\d)/g, '$1 + ').replace(/\s+/g, ' ').trim();
  };
  // Résultats gardés en mémoire : une comparaison annonce / recherche normalise 3 fois chacun des deux textes,
  // et chaque nouvelle réponse d'un site refait les calculs de la ligne (≈ 30 expressions par appel, coûteux sur téléphone).
  const CANON = new Map();
  const canon = (s) => {
    if (typeof s !== 'string') return canonOf(s);
    let t = CANON.get(s);
    if (t === undefined) { if (CANON.size >= 4000) CANON.clear(); t = canonOf(s); CANON.set(s, t); }
    return t;
  };
  const toks = (s) => canon(s).split(' ').filter((w) => w && (w.length > 1 || /\d/.test(w)) && !NOISE.has(w));
  // Accessoire propre à une seule console, écrit sans la console (« Wiimote blanche ») : la console est déduite. Sans ça,
  // l'article était coté comme un objet quelconque, avec les consoles entières et les dragonnes.
  const ONLY = [[/\b(wiimote|nunchuk|motionplus|balanceboard)\b/, 'wii'], [/\bjoycon\b/, 'switch'], [/\bdualsense\b/, 'ps5'], [/\bdual ?shock ?([234])\b/, 'ps']];
  const platformOf = (s) => {
    const p = toks(s).filter((w) => PLATS.has(w));
    if (p.length) return p;
    const t = canon(s);
    for (const [re, c] of ONLY) { const m = re.exec(t); if (m) return [c === 'ps' ? 'ps' + m[1] : c]; }
    return p;
  };
  const nameToks = (s) => toks(s).filter((w) => !PLATS.has(w));

  // Une annonce correspond-elle vraiment au jeu cherché ? → { score 0..1, why } (score 0 = rejetée, why = raison).
  // item : l'annonce entière si on l'a (taille Vinted d'un vêtement → produit dérivé).
  // Les deux textes passent par Q.analyze : pluriel / féminin (noir = noire), abréviations (GTA, MK8, BOTW), chiffres romains
  // (VII = 7), noms de versions Pokémon en 5 langues (Noire = Black = Nera…), titres français / anglais (Lapins Crétins = Rabbids).
  // Faute de frappe dans la recherche (« Minceaft ») : si rien ne correspond, on réessaie avec la recherche corrigée (Q.fix).
  // Résultat gardé en mémoire : la même annonce est comparée plusieurs fois (tri des états, cote complet, cote jeu seul, et à
  // chaque nouvelle réponse d'un site). Le résultat n'est jamais modifié par ceux qui le lisent.
  const MATCH = new Map();
  // Mots interdits remis par l'utilisateur (croix, voir filtres.js) : pendant fn, ces mots sont enlevés des titres avant le tri.
  let STRIP = null;
  function withStrip(strip, fn) { const old = STRIP; STRIP = strip || null; try { return fn(); } finally { STRIP = old; } }
  const T0 = (t) => (STRIP && typeof t === 'string' ? STRIP(t) : t);
  function matchWhy(query, title, item) {
    if (STRIP) return matchNow(query, T0(title), item);
    if (typeof query !== 'string' || typeof title !== 'string') return matchNow(query, title, item);
    const k = query + '\n' + title + '\n' + ((item && item.size) || '');
    let r = MATCH.get(k);
    if (!r) { if (MATCH.size >= 4000) MATCH.clear(); r = matchNow(query, title, item); MATCH.set(k, r); }
    return r;
  }
  function matchNow(query, title, item) {
    if (typeof query === 'string' && Q.stripLabel) { query = Q.stripLabel(query); if (typeof title === 'string') title = Q.stripLabel(title); }
    const r = matchOne(query, title, item);
    if (r.score || r.why !== 'autre jeu' || typeof query !== 'string') return r;
    const fx = Q.fix(query);
    return fx.fixed.length ? matchOne(fx.q, title, item) : r;
  }
  const VIDE = /\bvides?\b(?! (grenier|poche|dressing|maison))/, RESERVED = /\breserve(e|s|es)?\b/;
  // La console en tête du titre, suivie de « avec », « + », « et », « & » puis d'autre chose qu'une console ; ou une capacité de console.
  const CON_HEAD = /^(?:(?:pack|bundle|nintendo|sony|microsoft|belle|superbe) )*(?:switch(?: 2)?|playstation \d|ps ?\d|wii(?: u)?|xbox(?: (?:one|series|360))?(?: [xs])?|(?:new )?[23]ds|ds|psp|ps vita|gamecube|nintendo 64|n64|game ?boy(?: (?:color|advance))?|gba)(?: (?:slim|pro|fat|oled|lite|xl|digital|edition|noire?|blanche?|bleue?|rouge|grise?|neon|v[12]|\d+ ?(?:go|gb|to|tb)))* ?(?:avec|\+|et|&|with|con|mit) ?(?!(?:nintendo |sony )?(?:switch|ps ?\d|playstation|wii|xbox|[23]?ds|psp)\b)/;
  const CON_CAP = /\b(?:32|64|120|160|250|320|500|825) ?(?:go|gb)\b|\b[12] ?(?:to|tb)\b/;
  // Tous les noms de console en tête : « Super Nintendo + … », « DS Lite rose avec … », « Switch OLED … », « Pack Switch 2 … », « Nintendo Switch édition Animal Crossing ».
  const HW = '(?:(?:console|belle|superbe|vends?|nintendo|sony|sega|microsoft) )*(?:switch(?: [12])?|playstation(?: \\d| one)?|ps ?\\d|psone|psx|wii(?: u)?|xbox(?: (?:one|series?|360))?(?: [xs])?|(?:new )?(?:nintendo )?[23]ds|ds|psp|ps ?vita|game ?cube|nintendo 64|n64|64|' +
    'game ?boy(?: (?:color|advance|pocket))?|gba|gbc|super ?(?:nintendo|nes)|snes|nes|mega ?drive(?: [12i]+)?|master system(?: [12i]+)?|saturn|dreamcast|game ?gear)';
  const HW_MODEL = new RegExp('^' + HW + ' (?:(?:noire?|blanche?|rose|bleue?|rouge|grise?) )?(?:slim|fat|phat|oled|lite|xl|sp|pro(?! (?:evolution|cycling|rugby|fishing|race|skater|beach|foot))|[123]00\\d)\\b(?! jeu\\b)');
  const HW_PLUS = new RegExp('^' + HW + '(?: (?:noire?|blanche?|bleue?|rouge|grise?|rose|jaune|violette?|verte?|orange|argent|turquoise|corail|transparente?|neon|mini|classic|v[12]))* ?(?:avec|\\+|et|&|with|con|mit) ?(?!(?:nintendo |sony )?(?:switch|ps ?\\d|playstation|wii|xbox|[23]?ds|psp)\\b)');
  const HW_EDIT = new RegExp('^(?:(?:pack|bundle) ' + HW + '|' + HW + ' edition (?!(?:standard|platin|essential|classic|limit|collector|special|fr|pal|goty|game|complet|steelbook|simple|deluxe|gold|premium|ultimate|original|de luxe)))\\b');
  const HW_MINI = /\b(?:nes|snes|super nintendo|mega ?drive|playstation)(?: classic)? mini\b/;
  function withConsole(title, tp) {
    const t = fold(title).replace(/[^a-z0-9+&]+/g, ' ').trim();
    if (CON_HEAD.test(t) || HW_MODEL.test(t) || HW_PLUS.test(t) || HW_EDIT.test(t) || HW_MINI.test(t)) return true;
    return CON_CAP.test(t) && tp.some((p) => /^(ps[345]|switch2?|xone|xseries|x360|wiiu)$/.test(p));
  }
  function matchOne(query, title, item) {
    if (!title) return { score: 0, why: 'sans titre' };
    const qc = canon(query), ct = Q.glue(qc, canon(title));
    const qa = Q.analyze(qc, PLATS, NOISE), ta = Q.analyze(ct, PLATS, NOISE);
    const qn = qa.names, qp = platformOf(query);
    if (!qn.length) return { score: 0, why: 'autre jeu' };
    // « Game Boy » écrit pour une cartouche Game Boy Color, ou « Game Boy Color » pour Pokémon Rouge : même cartouche. GBA : seulement un Pokémon nommé.
    const tp0 = platformOf(title), one = (l, p) => l.length === 1 && l[0] === p;
    const tp = (one(tp0, 'gb') && (one(qp, 'gbc') || (one(qp, 'gba') && qa.ver.size))) || (one(tp0, 'gbc') && one(qp, 'gb') && qa.ver.size) ? qp : tp0;
    if (qp.length && tp.length && !tp.some((p) => qp.includes(p))) return { score: 0, why: 'autre console' };
    const edition = E.compare(query, title, (s) => (s === title ? tp : platformOf(s)));
    if (!edition.ok) return { score: 0, why: edition.why };
    if (isAcc(query)) return accWhy(qc, ct, nameToks(query), new Set(toks(title)), tp, title);
    // Console vendue avec le jeu sans le mot « console » (« Nintendo Switch avec Mario Kart 8 », « PS4 500 Go + FIFA »), v44.
    if (withConsole(title, tp)) return { score: 0, why: 'accessoire / console' };
    const junk = ct.replace(/\bsans (les? |la |l )?\w+|\bavec (le |son )?poster\b/g, ' ').match(JUNK); // « jeu seul sans manette »
    if (junk && !qc.includes(junk[1])) return { score: 0, why: /^lots?$/.test(junk[1]) ? 'lot' : 'accessoire / console' };
    const off = Q.offTopic(qc, ct, item, tp); // vêtement, carte Pokémon, peluche, boîte vide, HS, copie, accessoire
    if (off) return { score: 0, why: off };
    if (VIDE.test(ct) && !VIDE.test(qc)) return { score: 0, why: 'boîte seule' };
    if (RESERVED.test(ct) && !RESERVED.test(qc)) return { score: 0, why: 'réservé' };
    if (WANTED.test(ct) && !WANTED.test(qc)) return { score: 0, why: 'annonce de recherche' };
    const foreign = ct.match(qp.length && qp.every(onSwitch) ? FOREIGN_SWITCH : FOREIGN);
    if (foreign && !qc.includes(foreign[1]) && !FRENCH.test(ct)) return { score: 0, why: 'version étrangère' };
    // Nom italien / espagnol / allemand d'un Pokémon GB, GBA ou DS (cartouche dans une seule langue).
    if (ta.foreign && !qa.foreign && (tp.length ? tp : qp).some((p) => Q.ONE_LANG.has(p))) return { score: 0, why: 'version étrangère' };
    // Numéros d'épisode obligatoires (FIFA 14 ≠ FIFA 15, Black Ops 2 ≠ Black Ops), et pas de numéro en plus
    // (« Pokémon Noire 2 », « Kingdom Hearts II » ne sont pas « Pokémon Noire », « Kingdom Hearts »).
    if (qa.nums.some((n) => !ta.nums.includes(n)) || Q.sequel(qa, ta)) return { score: 0, why: 'autre épisode' };
    // Autre version (Noire ≠ Blanche, Lune ≠ Ultra-Lune), autre sous-titre (Twilight Princess ≠ Skyward Sword), jeu dérivé.
    if (Q.otherVersion(qa, ta) || Q.spinOff(qa, ta)) return { score: 0, why: 'autre jeu' };
    if (/\bmario 3d\b/.test(ct) && /\bmario world\b/.test(qc)) return { score: 0, why: 'autre jeu' }; // « Super Mario World » ≠ « Super Mario 3D World »
    if (Q.bundle(qa, ct, PLATS, NOISE)) return { score: 0, why: 'lot' }; // « Minecraft + Mario Kart 8 »
    if (Q.pair(qa, title, canon, PLATS, NOISE)) return { score: 0, why: 'lot' }; // « Mario Kart 8 et Zelda », « FIFA 22 & FIFA 23 »
    if (Q.several(qa, title, query)) return { score: 0, why: 'lot' }; // « Crash Bandicoot 1 2 3 », « Uncharted 2 et 3 »
    // Mots du nom retrouvés (à une faute de frappe près : « Mincraft », « Twiligth ») ; préfixes de série facultatifs.
    const opt = Q.optional(qa, ta);
    const req = qn.filter((w) => !opt.has(w));
    const want = req.length ? req : qn;
    const tset = new Set(ta.names), got = new Set();
    let hit = 0;
    for (const w of want) {
      let m = tset.has(w) ? w : null;
      if (!m && !/^\d+$/.test(w)) m = ta.names.find((x) => !got.has(x) && Q.near(w, x)) || null;
      if (m) { hit++; got.add(m); }
    }
    const need = want.length <= 2 ? 1 : want.length <= 4 ? 0.75 : 0.8;
    if (hit / want.length < need) return { score: 0, why: 'autre jeu' };
    // Un mot du nom manque et un autre mot, inconnu, est à sa place : « Alex Kidd in Shinobi World » pour « … Miracle World » (v45).
    if (hit < want.length && Q.strangers(qa, ta).length) return { score: 0, why: 'autre jeu' };
    // Pénalise les titres beaucoup plus longs (autre jeu de la série, compilation…).
    const extra = [...tset].filter((w) => !got.has(w) && !qn.includes(w) && !opt.has(w)).length;
    const sub = Q.subtitle(qa, ta, NOISE), r = { score: Math.max(0.5, 1 - extra * 0.05), why: null };
    return sub ? { ...r, sub } : r;
  }
  // « Doom Eternal » dans une recherche « Doom » : l'annonce convient prise seule (la recherche peut être raccourcie), mais si au moins 3 autres
  // annonces n'ont pas ce mot en plus, c'est qu'il s'agit d'un autre jeu ou d'une autre édition → écartée. Sinon tout est gardé, comme avant (v45).
  const PLAIN = 3;
  const plain = (query, rows) => rows.filter((i) => !matchWhy(query, i.title, i).sub);
  function sift(query, rows, sure) {
    const ok = plain(query, rows);
    return sure || ok.length >= PLAIN ? ok : rows;
  }
  // Accessoire / console : bonne famille, pas de pack, pas d'autre console ; la langue de l'annonce importe peu.
  function accWhy(qc, ct, qn, tt, tp, title) {
    ct = ct.replace(/(?:\bavec|\+|\bet)( la| sa| une)? (dragonne|sangle|laniere|strap|housse|coque)s?\b/g, ' '); // « Wiimote avec dragonne » = une Wiimote
    if (ACC_BAD.test(ct) && !ACC_BAD.test(qc)) return { score: 0, why: 'lot / HS' };
    if (MANY.test(ct) && !MANY.test(qc)) return { score: 0, why: 'plusieurs' };
    if (CLONE.test(ct) && !CLONE.test(qc)) return { score: 0, why: 'copie / compatible' };
    const kq = kindsOf(qc), kt = kindsOf(ct);
    // « manette » seul est un synonyme (« manette nunchuk ») sauf s'il est relié à autre chose (« manette + nunchuk »).
    // « Manette Wii » tout court = une Wiimote.
    if (kq.has('wiimote') && kt.has('manette') && !kt.has('nunchuk') && !/[+&]|\b(et|avec)\b/.test(ct)) { kt.delete('manette'); kt.add('wiimote'); }
    if (!kq.has('manette') && kt.has('manette') && !/[+&]|\b(et|avec)\b/.test(ct)) kt.delete('manette');
    if (withConsole(title, tp.length ? tp : ['x']) && !kq.has('console')) return { score: 0, why: 'console entière' };
    const extra = [...kt].filter((k) => !kq.has(k));
    if (extra.length) return { score: 0, why: 'pack / autre accessoire' };
    if (![...kq].every((k) => kt.has(k))) return { score: 0, why: 'autre accessoire' };
    const words = qn.filter((w) => !ACC_KIND.some(([re]) => re.test(w)));
    if (words.length && words.filter((w) => tt.has(w)).length / words.length < 0.75) return { score: 0, why: 'autre modèle' };
    return { score: 1, why: null };
  }
  const gameMatch = (query, title) => matchWhy(query, title).score;

  // Classification détaillée indépendante des 3 catégories historiques utilisées par l'estimateur.
  // « vendu seul » signifie vendu à l'unité : cela ne prouve PAS l'absence de boîte.
  const NEUF = /\b(blister|scelle|scellee|sous film|jamais ouvert|sealed|factory sealed|sigillato|precintado|versiegelt|geseald|selado|zafoliowana)\b/;
  const BOX_EMPTY = /\b(boite vide|boitier vide|caja vacia|empty box|empty case|just the box)\b/;
  const BOX_ONLY = /\b((notice|manuel|livret|jaquette)( de jeu| du jeu)? seule?|boite seule|boitier seul|boite uniquement|boitier uniquement|caja sola|(boite|boitier)( \w+){0,8} sans (les? )?(cd|disque|umd|cartouche)|box only|case only|box alone|case alone|box without game|case without game|empty packaging|boite sans jeu|case no game|solo scatola|solo caja|sin juego|sans jeu|nur hulle)\b/;
  const DAMAGE = /\b(casse|cassee|casses|broken|damaged|faulty|defectueux|defectueuse|hs|hors service|ne fonctionne pas|does not work|not working|for parts|pour pieces|a reparer|to repair)\b/;
  const INCOMPLETE = /\b(incomplet|incomplete|missing parts|(cd|disque|dvd|jeu|cartouche)( \d)? manquante?|pieces manquantes|manque (la )?(boite|notice|cartouche|disque)|sans (la )?(notice|manuel)|no manual|without manual|manual missing)\b/;
  const LOOSE = /\b(jeu seul|cartouche seule|cartouche seul|disques? (seuls?|nus?)|cds? seuls?|dvds? seuls?|umd seul|game only|loose game|cart only|cartridge only|disc only|loose cart|sans boite|sans boitier|sans jaquette|sans notice ni boite|en vrac|no box|no case|without box|without case|unboxed|solo cartuccia|solo gioco|solo disco|solo cd|senza scatola|senza custodia|sciolto|solo cartucho|solo juego|sin caja|sin caratula|suelto|nur modul|nur spiel|nur cartridge|nur disc|nur cd|ohne ovp|ohne hulle|ohne verpackung|alleen cartridge|alleen spel|alleen disc|zonder doos|zonder hoes|apenas cartucho|sem caixa|sam kartridz|bez pudelka)\b/;
  const CARTRIDGE = /\b(cartouche seule|cartouche seul|cartridge only|cart only|loose cart|solo cartuccia|solo cartucho|nur cartridge|nur modul|alleen cartridge|apenas cartucho|sam kartridz)\b/;
  const DISC = /\b(disques? seuls?|cds? seuls?|dvds? seuls?|umd seul|disc only|loose disc|solo disco|solo cd|nur disc|nur cd|nur die cd|alleen disc)\b/;
  const GAME_ONLY = /\b(jeu seul|game only|loose game|solo gioco|solo juego|nur spiel|alleen spel|apenas o jogo)\b/;
  const SUPPORT = /\b(umd|cds|disques|cartouche|cartridge|cartuccia|cartucho|modul|kartridz|cd|disque|disc|disco|dvd|game card|carte de jeu)\b/;
  const BOX = /\b(boite|boitier|notice|jaquette|ovp|box|boxed|case|caja|scatola|custodia|hulle|doos|caixa|manuel|manual|livret|booklet|pudelko)\b/;
  const CIB = /\b(complet|complete|completo|completa|komplett|compleet|cib|boxed|in box|avec notice|boite et notice|boite notice|en boite|con scatola|con caja|mit ovp|in ovp|met doos|com caixa|with manual|with booklet|complete in box)\b/;
  const NO_MANUAL = /\b(complet sans notice|complet sans manuel|boite sans notice|boite sans manuel|complete without notice|complete without manual|complete no manual|without manual|no manual|manual not included|sans notice)\b/;
  const WITH_MANUAL = /\b(boite et notice|boite notice|avec notice|avec (son |le )?livret|avec manuel|with manual|with booklet|complete in box|cib)\b/;
  // Sans sa boîte, quelle que soit la tournure (« loose », « sans notice ni boîte », « sans sa boîte », « jeu uniquement »).
  const NO_BOX = /\b(sans|pas de|without|no)( (la|sa|le|son|the|notice|manuel|jaquette|et|ni|sans))* (boite|boitier|box|case)\b|\b(loose|jeu uniquement)\b|\b(juste|seulement|uniquement) (le |la )?(jeu|cartouche|cd|disque)\b/;
  // Titre qui commence par « Boîte… » sans parler du jeu : la boîte vendue seule (« Boîte set Mario Kart 8 Deluxe », 8 €).
  const BOX_FIRST = /^ (la |une )?(boite|boitier)\b(?!.*\b(jeu|cartouche|cd|disque|dvd|complet|complete|game)\b)/;
  // Vendu dans sa boîte (« avec boîtier », « + boîte », « dans sa boîte ») : complet, une boîte Switch n'a pas de notice.
  const IN_BOX = /(\+|\b(avec|dans|en|et|with|in|con|mit|met|com)) ((sa|son|la|le|the|its|originale?) )*(boite|boitier|box|case|caja|scatola|custodia|hulle|ovp|originalhulle|doos|caixa)\b|\b(boite|boitier) (inclus|incluse|compris|comprise|d origine)\b/;
  const NOT_COND = /\b(boite de pandore|(saga|edition|collection|trilogie|version) complete|complete (saga|edition|collection|trilogy)|broken sword|vendue?s? seule?s?|seule?s? (defaut|bemol|hic|souci|probleme|rayure)s?|un seul|une seule|pokedex( national)? complete?)\b/g;
  const COND_SEEN = new Map(); // même raison que MATCH
  function classifyCondition(title, status) {
    if (STRIP) return classifyNow(T0(title), status);
    if (typeof title !== 'string') return classifyNow(title, status);
    const k = title + '\n' + (status || '');
    let c = COND_SEEN.get(k);
    if (!c) { if (COND_SEEN.size >= 4000) COND_SEEN.clear(); c = classifyNow(title, status); COND_SEEN.set(k, c); }
    return c;
  }
  function classifyNow(title, status) {
    const raw = ' ' + fold(title).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').replace(NOT_COND, ' ') + ' ';
    const st = fold(status || '');
    const t = raw + ' ' + st.replace(/[^a-z0-9 ]+/g, ' ') + ' ';
    if (BOX_EMPTY.test(t)) return 'box_empty';
    if (BOX_ONLY.test(t) || BOX_FIRST.test(raw)) return 'box_only';
    if (DAMAGE.test(t)) return 'damaged';
    if (NO_BOX.test(t)) return CARTRIDGE.test(t) ? 'cartridge_only' : DISC.test(t) ? 'disc_only' : 'game_only';
    if (NO_MANUAL.test(t)) return 'complete_no_manual';
    if (INCOMPLETE.test(t)) return 'incomplete';
    if (NEUF.test(t) || /neuf avec etiquette/.test(st) || /\bneuf\b/.test(raw.replace(/\b(comme|etat|quasi|presque|tres bon etat|tbe) neuf\b/g, ' '))) return 'sealed';
    if (WITH_MANUAL.test(t)) return 'complete_with_manual';
    if (CARTRIDGE.test(t)) return 'cartridge_only';
    if (DISC.test(t)) return 'disc_only';
    if (GAME_ONLY.test(t)) return 'game_only';
    if (LOOSE.test(t)) return 'game_only';
    const t2 = t.replace(/\b\d{1,2} ?(cds?|disques?|discs?|dvd|disco)\b/g, ' ');
    if (SUPPORT.test(t2)) return BOX.test(t2) ? 'complete_no_manual' : 'game_only';
    // « complet » seul ou boîte présente : complet, sans savoir s'il y a la notice. « boîte » sans autre précision : on ne sait pas.
    if (CIB.test(t2) || IN_BOX.test(' ' + fold(title).replace(/\+/g, ' + ').replace(/[^a-z0-9+]+/g, ' ').replace(NOT_COND, ' ') + ' ')) return 'complete';
    if (BOX.test(t2) && !/\b(boite|boitier|box|case)\b/.test(t2)) return 'incomplete';
    return 'unknown';
  }
  // Adaptateur historique : l'estimateur continue à recevoir cib / loose / neuf / null.
  function condOf(title, status) {
    const c = classifyCondition(title, status);
    if (c === 'sealed') return 'neuf';
    if (['game_only', 'cartridge_only', 'disc_only'].includes(c)) return 'loose';
    if (['complete', 'complete_with_manual', 'complete_no_manual'].includes(c)) return 'cib';
    return null;
  }
  const CONDITION_REJECT = { box_empty: 'boîte vide', box_only: 'boîte seule', damaged: 'cassé / HS / pour pièces', incomplete: 'incomplet' };
  // Garder l'annonce pour l'état voulu ? (non précisé = gardé pour « complet », écarté pour « seul » et « neuf »)
  const condOk = (want, c) => (!want ? true : want === 'cib' ? c !== 'loose' && c !== 'neuf' : c === want);

  // Consoles à boîte en carton : la boîte a le plus souvent disparu, une annonce sans précision est la cartouche seule.
  // Prix demandés sur Leboncoin (sept. à déc. 2026), sans précision contre « complet » : Pokémon Émeraude 110 / 350 €,
  // Pokémon Rouge 40 / 230 €, Super Mario 64 20 / 70 €, Mario Kart 64 30 / 80 €. Avant, ces annonces comptaient comme
  // complètes : la cote du complet était celle de la cartouche, et la cote « sans boîte » n'en gardait encore que 60 %.
  // Game Gear ajoutée en v45, même boîte en carton, par analogie (pas de relevé de prix) : une cartouche à 9 € ressortait à 20 €, prix du complet.
  const CARTON = new Set(['gb', 'gbc', 'gba', 'nes', 'snes', 'n64', 'gamegear']);
  const isCarton = (q) => platformOf(q).some((x) => CARTON.has(x)) && !isAcc(q);
  const SAYS_BOX = /\b(complete?|completo|cib|boite|boitier|boxed|ovp|scatola|caja)\b/;
  // État d'une annonce pour le jeu cherché : comme condOf, mais jamais « non précisé » sur ces consoles.
  function stateOf(query, title, status) {
    title = T0(title);
    const c = condOf(title, status);
    if (c === 'neuf' || c === 'loose' || !isCarton(query)) return c;
    return SAYS_BOX.test(fold(title).replace(/[^a-z0-9]+/g, ' ').replace(NOT_COND, ' ')) ? 'cib' : 'loose';
  }
  // État à coter quand il vient du réglage par défaut (Lot, Stock, Recherche) : sur ces consoles, « complet » seulement si
  // le nom parle de la boîte. Sinon une cartouche à 90 € serait cotée 315 € et le lot payé trop cher.
  function wantFor(query, want) {
    return (want || 'cib') === 'cib' && isCarton(query) && stateOf(query, query) !== 'cib' ? 'loose' : want || 'cib';
  }

  const med = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const r2 = (n) => Math.round(n * 100) / 100;

  // Méthodes expérimentales de pondération temporelle, utilisées uniquement par les simulations.
  // La cote de production reste inchangée tant qu'un benchmark sur des références réelles n'est pas disponible.
  const DAY = 86400000;
  function listingAge(item, now) {
    let at = Number(item && item.at);
    if (!Number.isFinite(at) || at <= 0) return null;
    if (at < 1e12) at *= 1000; // secondes ou millisecondes
    if (at < 946684800000 || at > now + 5 * 60000) return null;
    return Math.max(0, now - at);
  }
  function ageWeightedMedian(items, now = Date.now(), mode = 'continuous') {
    const rows = (items || []).filter((i) => Number.isFinite(i.price) && i.price > 0);
    if (!rows.length) return null;
    const dated = rows.map((item) => listingAge(item, now)).filter((age) => age != null);
    if (dated.length < 3 || dated.length / rows.length < 0.6) return null;
    const values = rows.map((item) => {
      const age = listingAge(item, now);
      let weight = 1;
      if (age != null) {
        if (mode === 'progressive') weight = age < 30 * DAY ? 1 : age < 60 * DAY ? 0.8 : age < 90 * DAY ? 0.6 : 0.4;
        else weight = Math.pow(0.5, age / (45 * DAY));
      }
      return { price: item.price, weight };
    }).sort((a, b) => a.price - b.price);
    const total = values.reduce((sum, x) => sum + x.weight, 0);
    let cumulative = 0;
    for (let i = 0; i < values.length; i++) {
      cumulative += values[i].weight;
      if (cumulative > total / 2) return r2(values[i].price);
      if (Math.abs(cumulative - total / 2) < 1e-10) return r2((values[i].price + (values[i + 1] ? values[i + 1].price : values[i].price)) / 2);
    }
    return r2(values[values.length - 1].price);
  }

  // Âge des annonces (v41). Une annonce en ligne depuis longtemps sans trouver preneur est souvent trop chère :
  // elle compte moins (poids divisé par 2 tous les 45 jours). Garde-fous : au moins 60 % d'annonces datées
  // (sinon médiane simple), valeurs aberrantes déjà écartées, résultat gardé entre le 1er et le 3e quartile.
  function ageInfo(items, now) {
    const ages = items.map((i) => listingAge(i, now)).filter((a) => a != null).sort((a, b) => a - b);
    if (!ages.length) return null;
    const days = (ms) => Math.round(ms / DAY);
    return { dated: ages.length, of: items.length, medDays: days(ages[Math.floor(ages.length / 2)]), old: ages.filter((a) => a >= 90 * DAY).length };
  }
  // Mêmes bornes que S.stats pour écarter les valeurs aberrantes (1 €, 999 €).
  function bounds(prices) {
    const s = prices.slice().sort((a, b) => a - b);
    const q = (p) => { const i = (s.length - 1) * p, a = Math.floor(i), b = Math.ceil(i); return s[a] + (s[b] - s[a]) * (i - a); };
    const q1 = q(0.25), q3 = q(0.75), m = q(0.5), iqr = q3 - q1;
    return { lo: Math.max(q1 - 1.5 * iqr, m * 0.3), hi: Math.min(q3 + 1.5 * iqr, m * 3) };
  }
  function ageAdjust(good, st, now = Date.now()) {
    const b = bounds(good.map((i) => i.price));
    const kept = good.filter((i) => i.price >= b.lo && i.price <= b.hi);
    const w = ageWeightedMedian(kept, now);
    if (w == null) return null;
    const med = r2(Math.min(st.q3, Math.max(st.q1, w)));
    return { ...ageInfo(kept, now), med, used: true };
  }

  // Annonces Vinted / LBC / eBay : uniquement celles qui correspondent (pas de repli sur tout).
  // want = état voulu ('cib' | 'loose' | 'neuf' | null). Renvoie aussi les raisons d'exclusion.
  // refs = annonces de tous les sites qui disent leur état (condRefs) ; sans refs, celles de cette liste.
  function strictStats(query, items, want, noGuess, refs) {
    const all = (items || []).filter((i) => Number.isFinite(i.price) && i.price > 0);
    const out = {}, good = [], acc = isAcc(query), seq = [];
    for (const i of all) {
      const m = matchWhy(query, i.title, i);
      const detail = classifyCondition(i.title, i.cond);
      const c = stateOf(query, i.title, i.cond);
      const why = CONDITION_REJECT[detail] || m.why || ((acc ? (want === 'neuf' ? c === 'neuf' : c !== 'neuf') : condOk(want, c)) ? null : 'autre état');
      if (why) { out[why] = (out[why] || 0) + 1; if (why === 'autre épisode') seq.push(i.title); }
      else good.push({ ...i, rel: m.score, c });
    }
    // Numéro oublié : « Mario Kart switch » → presque toutes les annonces sont « Mario Kart 8 ». Si rien ne correspond
    // et qu'au moins 3 annonces écartées comme « autre épisode » portent le même numéro (70 % d'entre elles),
    // on refait le tri avec ce numéro (« Mario Kart switch 8 »). Pokémon Noire garde ses annonces : pas de repli.
    if (!noGuess && good.length < 2 && seq.length >= 3) {
      const qn = new Set((canon(query).match(/\b\d{1,2}\b/g) || []));
      const cnt = {};
      for (const t of seq) for (const n of new Set((canon(t).replace(/\b(3ds|n64|ps[1-5]|x360|switch2)\b/g, ' ').match(/\b\d{1,2}\b/g) || []))) if (!qn.has(n)) cnt[n] = (cnt[n] || 0) + 1;
      const best = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
      if (best && best[1] >= 3 && best[1] >= seq.length * 0.7) {
        const r = strictStats(`${query} ${best[0]}`, items, want, true);
        if (r.n >= 2) return { ...r, guessed: best[0] };
      }
    }
    if (!acc && good.some((i) => matchWhy(query, i.title, i).sub)) {
      const keep = sift(query, good, refs && refs.plain >= PLAIN);
      if (keep.length < good.length) { out['autre jeu ou édition'] = good.length - keep.length; good.splice(0, good.length, ...keep); }
    }
    if (want === 'cib' && !acc) cibSplit(query, good, out, refs || condRefs(query, [items]));
    good.sort((a, b) => a.price - b.price);
    const favs = good.map((i) => i.fav).filter(Number.isFinite);
    const extra = { total: all.length, out, fav: favs.length ? r2(favs.reduce((a, v) => a + v, 0) / favs.length) : null };
    if (!good.length) return { n: 0, items: [], ...extra };
    const p = good.map((i) => i.price);
    // Prix : médiane après retrait des valeurs aberrantes (S.stats), comme avant. Le moteur adaptatif (S.robustStats)
    // n'a pas prouvé de meilleure précision : ses mesures sont jointes dans « robust » pour comparaison, sans changer le prix.
    const st = good.length >= 3 ? S.stats(p) : null;
    if (st) {
      const rb = S.robustStats(p);
      const robust = rb ? { method: rb.method, methods: rb.methods, dispersion: rb.dispersion, outliers: rb.outliers, distribution: rb.distribution } : null;
      const age = ageAdjust(good, st);
      const out = { ...st, method: age ? 'median-age' : 'median', robust, items: good.slice(0, 12), weak: false, ...extra };
      if (age) { out.medRaw = st.med; out.med = age.med; out.age = age; }
      else { const a = ageInfo(good, Date.now()); if (a) out.age = { ...a, used: false }; }
      return out;
    }
    // Moins de 3 annonces : comportement historique conservé, sans prétendre à une robustesse statistique.
    return { med: r2(med(p)), q1: Math.min(...p), q3: Math.max(...p), n: good.length, items: good, weak: true, method: 'fallback', ...extra };
  }
  // Complet voulu : une annonce sans état précisé compte comme complète… sauf si son prix est celui d'un jeu seul.
  // En rétro surtout, « Super Mario 64 N64 » tout court est le plus souvent la cartouche seule (35 € contre 100 € complet) :
  // ces annonces tiraient la cote du complet vers le prix du jeu seul. On écarte les non précisées sous une limite tirée des
  // annonces qui disent leur état, sur tous les sites : 70 % des complètes, ou à mi-chemin entre complètes et jeux seuls si
  // les jeux seuls valent moins de la moitié. Sans aucune complète : 1,3 fois le jeu seul, vieilles cartouches seulement
  // (sur Switch, un jeu seul vaut presque un complet).
  // Les complètes « collector / édition limitée… » ne servent pas de référence (sauf si on cherche cette édition).
  // good est modifiée sur place ; les annonces retirées sont comptées dans out (« Annonces écartées » de l'appli).
  const CIB_SPLIT = 0.7, OLD_CART = new Set(['nes', 'snes', 'n64', 'gb', 'gbc', 'gba', 'ds', 'megadrive', 'mastersystem', 'gamegear']);
  // Prix des annonces du jeu qui disent leur état : ex = « complet », lo = « jeu seul ». top = au-delà, prix absurde
  // (8 fois le prix courant du jeu) : une seule annonce « complet » à 999 € suffirait sinon à fausser la limite.
  function condRefs(query, lists) {
    const rare = RARE.test(canon(query));
    const all = lists.flatMap((l) => l || []).filter((i) => i.price > 0 && gameMatch(query, i.title));
    const rows = sift(query, all).slice().sort((a, b) => a.price - b.price);
    const top = rows.length ? rows[(rows.length - 1) >> 1].price * 8 : 0;
    const of = (c) => rows.filter((i) => i.price <= top && stateOf(query, i.title, i.cond) === c);
    return { ex: of('cib').filter((i) => rare || !RARE.test(canon(i.title))).map((i) => i.price), lo: of('loose').map((i) => i.price), top, plain: plain(query, all).length };
  }
  function cibSplit(query, good, out, refs) {
    const old = platformOf(query).some((p) => OLD_CART.has(p)); // ailleurs (Switch, disques), presque tout est complet : 3 références au moins
    const E = refs.ex.length >= (old ? 1 : 3) ? med(refs.ex) : null, X = refs.lo.length >= 2 ? med(refs.lo) : null;
    let lim = 0;
    if (E) lim = E * Math.min(CIB_SPLIT, X && X < E ? Math.sqrt(X / E) : 1);
    else if (X && old) lim = X * 1.3;
    const un = good.filter((i) => i.c == null).map((i) => i.price);
    if (!old && un.length && med(un) >= lim) return; // Switch, disques : quelques annonces bon marché ne sont pas des jeux sans boîte
    const keep = good.filter((i) => i.c != null || i.price >= lim);
    if (keep.length === good.length) return;
    out['sans doute sans boîte'] = (out['sans doute sans boîte'] || 0) + good.length - keep.length;
    good.splice(0, good.length, ...keep.filter((i) => i.price <= refs.top));
  }

  // Micromania : prix d'occasion de préférence (magasin pro = point de comparaison, pas un prix de revente).
  function mmStats(query, items) {
    const good = (items || []).map((i) => ({ ...i, rel: gameMatch(query, String(i.title || '').replace(/occasion/ig, '')) })).filter((i) => i.rel > 0 && i.price > 0);
    const used = good.filter((i) => i.used);
    const pick = used.length ? used : good;
    if (!pick.length) return { n: 0, total: (items || []).length, items: [] };
    const p = pick.map((i) => i.price);
    return { med: r2(med(p)), q1: Math.min(...p), q3: Math.max(...p), n: pick.length, used: !!used.length, total: items.length, items: pick.slice(0, 8) };
  }

  // PriceCharting : la fiche qui correspond, version PAL de préférence.
  function pcPick(query, rows, ref) {
    const good = (rows || []).map((r) => ({ ...r, rel: rows.length > 1 ? gameMatch(query, r.title.replace(/\bpal\b/i, '')) : 1 })).filter((r) => r.rel > 0);
    if (!good.length) return null;
    good.sort((a, b) => (/\bpal\b/i.test(b.title) - /\bpal\b/i.test(a.title)) || b.rel - a.rel);
    const b = good[0];
    const k = isAcc(query) && ref !== 'neuf' ? 'loose' : ref; // accessoire : on revend sans boîte
    const v = b[k] ?? b.cib ?? b.loose;
    return Number.isFinite(v) ? { med: v, title: b.title, pal: /\bpal\b/i.test(b.title), pc: { loose: b.loose, cib: b.cib, neuf: b.neuf }, url: b.url } : null;
  }

  // Arrondi prudent (à 0,50 € sous 10 €, à l'euro au-dessus). Le 1e-6 corrige les erreurs de calcul en virgule flottante :
  // 4,70 × (3 / 4,70) donnait 2,9999… → 2,50 € au lieu de 3 €.
  const floorStep = (v) => (v < 10 ? Math.floor(v * 2 + 1e-6) / 2 : Math.floor(v + 1e-6));

  // Source isolée : sa médiane est à plus de ×2,2 de celle des autres sources, qui s'accordent entre elles (à ×1,6 près).
  // Ex. 2 annonces Leboncoin dont une à 250 € pour un jeu vendu 30 €, ou des cartouches seules non précisées comptées
  // en « complet ». Il faut au moins 3 sources ; une seule est écartée (la plus éloignée).
  // Sans accord possible (2 sources) : une source de 1–2 annonces à plus de ×2,2 d'une source de 3 annonces ou plus
  // est écartée (ex. une seule annonce Leboncoin à 1 € face à 15 annonces Vinted vers 30 €).
  // vals = [[clé, médiane, faible (moins de 3 annonces), annonces ?]] → clé de la source ou null.
  const ODD = 2.2, AGREE = 1.6;
  const gap = (a, b) => Math.max(a / b, b / a);
  function oddSource(all) {
    const vals = all.filter((x) => x[1] > 0);
    let worst = null, wr = ODD;
    if (vals.length >= 3) {
      for (const [k, v] of vals) {
        const o = vals.filter((x) => x[0] !== k).map((x) => x[1]);
        if (Math.max(...o) / Math.min(...o) > AGREE) continue;
        const r = gap(v, med(o));
        if (r > wr) { wr = r; worst = k; }
      }
      if (worst) return worst;
    }
    const strong = vals.filter((x) => x[3] && !x[2]).map((x) => x[1]);
    if (!strong.length) return null;
    for (const [k, v, weak, listing] of vals) {
      if (!listing || !weak) continue;
      const r = gap(v, med(strong));
      if (r > wr) { wr = r; worst = k; }
    }
    return worst;
  }
  const SRC_NAME = { vinted: 'Vinted', lbc: 'Leboncoin', ebay: 'eBay', pc: 'PriceCharting' };
  // Poids des prix demandés : Vinted compte double (c'est là qu'on revend ; Leboncoin affiche souvent plus cher,
  // prix « à négocier »). Moins de 3 annonces : moitié moins.
  const ASK_W = { vinted: 2, lbc: 1 };

  // Prix de revente réaliste pour un particulier (prudent).
  // s = { vinted, lbc, ebay, pc, mm } (sorties de strictStats / pcPick / mmStats).
  function estimate(query, s) {
    const ok = (x) => x && Number.isFinite(x.med) && x.n !== 0;
    const pcOk = !!(s.pc && Number.isFinite(s.pc.med));
    const odd = oddSource([...['vinted', 'lbc', 'ebay'].filter((k) => ok(s[k])).map((k) => [k, s[k].med, !!s[k].weak, true]), ...(pcOk ? [['pc', s.pc.med, false, false]] : [])]);
    const askers = ['vinted', 'lbc'].filter((k) => ok(s[k]) && k !== odd);
    // Prix « compétitif » : entre le bas du marché (Q1) et la médiane des prix demandés.
    const askW = askers.map((k) => ({ v: s[k].weak ? s[k].med : (s[k].q1 + s[k].med) / 2, w: ASK_W[k] * (s[k].weak ? 0.5 : 1) }));
    const ask = askW.length ? askW.reduce((a, x) => a + x.v * x.w, 0) / askW.reduce((a, x) => a + x.w, 0) : null;
    const solds = [];
    const ebayOk = ok(s.ebay) && odd !== 'ebay', pcIn = pcOk && odd !== 'pc';
    if (ebayOk) solds.push(s.ebay.med);
    if (pcIn) solds.push(s.pc.med);
    const sold = solds.length ? med(solds) : null;

    let est = null, basis = '';
    if (sold != null && ask != null) { est = 0.5 * sold + 0.5 * ask; basis = 'ventes réussies et annonces'; }
    else if (ask != null) { est = ask * 0.9; basis = 'annonces seulement (−10 %)'; }
    else if (sold != null) { est = sold * 0.85; basis = 'ventes réussies seulement (−15 %)'; }
    if (est != null && ask != null) est = Math.min(est, ask); // on ne vend pas plus cher que la concurrence
    if (est != null && ok(s.mm) && s.mm.used) est = Math.min(est, s.mm.med * 0.8); // un particulier vend sous le prix magasin
    // Accessoires très nombreux (25 annonces ou plus : Wiimotes, Nunchuks…) : passer sous le bas du marché Vinted (Q1 −10 %).
    // Plus appliqué aux jeux : la cote sautait d'un coup (Mario Kart 8 Deluxe : 32 € avec des ventes à 31,40 €, 29 € à 31,30 €),
    // et 25 annonces ne veulent pas dire que le jeu se vend mal. « Forte concurrence » reste affiché, sans changer le prix.
    const nAsk0 = askers.reduce((a, k) => a + s[k].n, 0);
    const lowSrc = askers.includes('vinted') && !s.vinted.weak ? [s.vinted] : askers.map((k) => s[k]).filter((x) => !x.weak);
    const low = lowSrc.length ? Math.min(...lowSrc.map((x) => x.q1)) : null;
    const saturated = isAcc(query) || sold == null || (low != null && sold < low * 0.95);
    if (est != null && nAsk0 >= 25 && low != null && isAcc(query)) est = Math.min(est, low * 0.9);

    const flags = [];
    const sources = askers.length + solds.length;
    // Correction d'après les ventes réelles de l'utilisateur (gamecalib.js, v41) : seulement à partir de 5 ventes,
    // facteur borné 0,8–1,2. Absente hors de l'appli (tests, Node) : cote inchangée.
    const GC = root.VH && root.VH.gamecalib;
    if (est != null && GC && typeof GC.apply === 'function') { const c = GC.apply(est); if (c) { est = c.est; flags.push(c.flag); } }
    if (est == null) flags.push('aucune annonce fiable');
    else {
      est = Math.max(0.5, floorStep(est));
      if (sources < 2 || askers.every((k) => s[k].weak)) flags.push('données faibles');
      if (est <= 3) flags.push('1 à 3 € seulement');
    }
    const guess = ['vinted', 'lbc', 'ebay'].map((k) => s[k] && s[k].guessed).find(Boolean);
    if (guess && est != null) flags.push(`numéro ${guess} supposé (précise-le dans la recherche)`);
    const q = canon(query);
    if (RARE.test(q)) flags.push('édition spéciale');
    if (BUDGET.test(q)) flags.push('réédition éco (vaut moins)');
    if (est != null && est >= 40) flags.push('recherché');
    const nAsk = askers.reduce((a, k) => a + s[k].n, 0);
    if (est != null && nAsk >= 25) flags.push(saturated ? 'forte concurrence' : 'beaucoup d\'annonces mais ça se vend');
    if (est != null && sold != null && nAsk > 0 && nAsk <= 3) flags.push('peu d\'offres');
    if (s.pc && s.pc.pc && s.pc.pc.neuf && s.pc.pc.cib && s.pc.pc.neuf > s.pc.pc.cib * 2.5) flags.push('neuf scellé ≫ occasion');

    // Indice de confiance : volume d'annonces, ventes réussies, dispersion des prix, accord entre sources.
    // Ventes réussies : eBay (3 ventes ou plus) = 2 points ; PriceCharting seul (cote américaine) ou 1–2 ventes eBay = 1 point
    // (avant : 2 points dans tous les cas → « moyenne » avec 1 seule annonce et la seule cote PriceCharting).
    let conf = null, why = [];
    if (est != null) {
      let pts = 0;
      const sp = Math.min(2, (ebayOk ? (s.ebay.weak ? 1 : 2) : 0) + (pcIn ? 1 : 0));
      pts += sp;
      why.push(sp >= 2 ? 'ventes réussies' : sp ? 'peu de ventes réussies' : 'pas de ventes réussies');
      if (nAsk >= 8) { pts += 2; why.push(`${nAsk} annonces`); } else if (nAsk >= 3) { pts += 1; why.push(`${nAsk} annonces`); } else why.push(`${nAsk} annonce${nAsk > 1 ? 's' : ''}`);
      const main = askers.map((k) => s[k]).find((x) => !x.weak);
      if (main) { const d = (main.q3 - main.q1) / main.med; if (d < 0.4) { pts += 1; why.push('prix homogènes'); } else if (d > 0.8) { pts -= 1; why.push('prix très dispersés'); } }
      const meds = [...askers.map((k) => s[k].med), ...solds].filter((v) => v > 0);
      if (meds.length >= 2) { const r = Math.max(...meds) / Math.min(...meds); if (r <= 1.4) { pts += 1; why.push('sources d\'accord'); } else if (r > 2) { pts -= 1; why.push('sources en désaccord'); } }
      if (odd) why.push(`${SRC_NAME[odd]} écarté (prix trop différents)`);
      conf = pts >= 5 && nAsk >= 5 ? 'élevée' : pts >= 3 ? 'moyenne' : 'faible';
    }
    return { est, basis, sold, ask: ask == null ? null : r2(ask), flags, sources, conf, confWhy: why, nAsk };
  }

  // ------------------------------------------------------------ jeu seul ↔ complet
  // Les annonces disent rarement « jeu seul » : avec peu d'annonces explicites, la cote « seul » se retrouvait calculée
  // sur des annonces complètes (eBay, Leboncoin) et sortait aussi chère que le complet.
  // Règle : jeu seul = cote complet × rapport seul/complet (celui de PriceCharting pour ce jeu s'il donne les deux prix,
  // sinon 0,3 pour une console à boîte en carton, 0,6 pour une autre cartouche, 0,5 pour un disque). Avec beaucoup
  // d'annonces « seul » explicites, leur cote est gardée, mais jamais au-dessus de 90 % du complet.
  const CART = new Set(['ds', '3ds', 'gba', 'gbc', 'gb', 'switch', 'switch2', 'n64', 'snes', 'nes', 'megadrive', 'mastersystem', 'gamegear', 'vita']);
  function looseRatio(query, sCib) {
    const pc = sCib && sCib.pc && sCib.pc.pc;
    if (pc && pc.loose > 0 && pc.cib > 0) return { r: Math.min(0.85, Math.max(0.15, pc.loose / pc.cib)), from: 'PriceCharting' };
    if (isCarton(query)) return { r: 0.3, from: 'cartouche, boîte en carton' };
    return platformOf(query).some((x) => CART.has(x)) ? { r: 0.6, from: 'cartouche' } : { r: 0.5, from: 'disque' };
  }
  const LOOSE_MIN = 6; // annonces « jeu seul » explicites pour se fier à leur seule cote
  const LOOSE_MIN_CARTON = 3; // boîte en carton : le rapport seul / complet varie trop (0,17 à 0,38), 3 annonces valent mieux
  function fixLoose(query, eL, sL, eC, sC) {
    if (!eC || eC.est == null) return eL;
    const n = ['vinted', 'lbc', 'ebay'].reduce((a, k) => a + ((sL[k] && sL[k].n) || 0), 0);
    const { r, from } = looseRatio(query, sC);
    const derived = Math.max(0.5, floorStep(eC.est * r));
    const cap = floorStep(eC.est * 0.9);
    if (eL.est != null && n >= (isCarton(query) ? LOOSE_MIN_CARTON : LOOSE_MIN)) return eL.est > cap ? { ...eL, est: cap, flags: [...eL.flags, 'plafonné à 90 % du complet'] } : eL;
    const pct = Math.round(r * 100);
    // Cote déduite : un cran de confiance en moins que le complet (« élevée » → « moyenne » ; « moyenne » → « faible »
    // si le rapport est celui par défaut, pas celui du jeu chez PriceCharting).
    const conf = eC.conf === 'élevée' ? 'moyenne' : eC.conf === 'moyenne' && from !== 'PriceCharting' ? 'faible' : eC.conf;
    return { ...eL, est: derived, basis: `cotes du complet (${String(eC.est).replace('.', ',')} €) ramenées au jeu seul (${pct} %)`, sold: null, ask: null, conf, confWhy: [...(eC.confWhy || []), `jeu seul ≈ ${pct} % du complet (${from})`],
      flags: [`déduit du complet (${n} annonce${n > 1 ? 's' : ''} « jeu seul » seulement)`, ...eC.flags.filter((f) => ['édition spéciale', 'réédition éco (vaut moins)', 'données faibles'].includes(f))] };
  }
  // Stats d'un état à partir des annonces brutes des sites (raw = { vinted, lbc, ebay, pricecharting, micromania } : listes d'annonces).
  function statsFor(query, raw, want) {
    const s = {};
    const refs = condRefs(query, ['vinted', 'lbc', 'ebay'].map((id) => raw[id]));
    for (const id of ['vinted', 'lbc', 'ebay']) if (raw[id]) s[id] = strictStats(query, raw[id], want, false, refs);
    if (raw.pricecharting) s.pc = pcPick(query, raw.pricecharting, want);
    if (raw.micromania && want !== 'neuf') s.mm = mmStats(query, raw.micromania);
    return s;
  }
  // Cote d'un état, avec la règle jeu seul ↔ complet. → { e, s }
  function estimateWant(query, raw, want) {
    const s = statsFor(query, raw, want);
    let e = estimate(query, s);
    if (want === 'loose' && !isAcc(query)) {
      const sC = statsFor(query, raw, 'cib');
      e = fixLoose(query, e, s, estimate(query, sC), sC);
    }
    if (e.est != null && isCarton(query)) e.flags.push(want === 'loose' ? 'cartouche sans boîte' : want === 'cib' ? 'avec sa boîte en carton' : '');
    e.flags = e.flags.filter(Boolean);
    return { e, s };
  }

  // Totaux du lot. rate = part de la valeur à payer au plus (0,4 par défaut ; moitié moins pour les jeux à 3 € ou moins).
  function totals(ests, askLot, rate = 0.4) {
    const priced = ests.filter((e) => e != null);
    const sum = priced.reduce((a, v) => a + v, 0);
    const big = priced.filter((v) => v > 3).reduce((a, v) => a + v, 0);
    const small = sum - big;
    const quick = Math.floor(sum * 0.6);
    const maxBuy = Math.floor(big * rate + small * (rate / 2) + 1e-9);
    let verdict = null;
    if (Number.isFinite(askLot) && askLot > 0) {
      verdict = askLot <= maxBuy ? 'bon' : askLot <= quick ? 'juste' : 'cher';
    }
    return { sum: r2(sum), quick, maxBuy, nego: Math.floor(maxBuy * 0.75), priced: priced.length, missing: ests.length - priced.length, small: r2(small), verdict };
  }

  // Ligne de saisie → { query, label, plat }.
  function parseLine(line) {
    const q = String(line || '').replace(/^\s*(?:[-*•]+\s*)?(?:\d{1,3}\s*[.)-]\s+|(?!(?:51 worldwide|13 sentinels|18 wheeler|50 cent|24 heures|7 days|9 hours|999|1 2 switch|10 yard|99 vidas)\b)\d{1,2}\s+(?=\S))?/i, '').replace(/\s+/g, ' ').trim();
    if (q.length < 3) return null;
    const p = platformOf(q);
    return { query: q, plat: p.length ? PLAT_NAME[p[0]] : '?' };
  }

  const api = { withStrip, estimateWant, statsFor, condRefs, fixLoose, looseRatio, isAcc, canon, toks, platformOf, nameToks, gameMatch, matchWhy, classifyCondition, condOf, condOk, stateOf, isCarton, wantFor, sift, strictStats, mmStats, pcPick, estimate, totals, parseLine, PLAT_NAME, PLATS, NOISE, ageWeightedMedian, listingAge, ageInfo, ageAdjust };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).lot = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
