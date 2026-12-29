// core/lotcalc — ce qui entoure la cote dans l'onglet Lot (v45, fonctions pures) : lecture de la liste (langue de boîte, « 2x »),
// prix final d'une ligne (prix à la main, décote boîte étrangère), jeux qui font la valeur, copies, derniers lots.
// La cote elle-même (row.e, clé « cotes ») n'est jamais modifiée ici : elle reste celle de la version française.
// Mots-clés : readBox, readQty, readLines, price, units, top, checkText, listText, priceText, histPut, upsertMine.
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const L = node ? require('./lot.js') : root.VH.lot;
  const S = node ? require('./stats.js') : root.VH.stats;
  const CUT = 20;                // décote « boîte étrangère » par défaut, en % : une estimation, réglable à l'écran
  const RATES = [30, 40, 50];    // achat max en % de la valeur
  const HIST_MAX = 10;
  const set = (s) => new Set(s.split(' '));
  const eur = (n) => (Number.isInteger(n) ? n : n.toFixed(2).replace('.', ',')) + ' €';
  const r2 = (n) => Math.round(n * 100) / 100;

  // ------------------------------------------------------------ langue de la boîte écrite dans la liste
  // Langues en toutes lettres, codes (« US », « JAP »), codes qui sont aussi des mots français (« DE », « EN »…), pays.
  const LANG = set('allemand allemande anglais anglaise italien italienne espagnol espagnole portugais portugaise neerlandais neerlandaise hollandais hollandaise polonais polonaise ' +
    'russe suedois suedoise japonais japonaise americain americaine coreen coreenne chinois chinoise deutsch deutsche german english englisch italian italiano spanish espanol dutch japanese');
  const CODE = set('us usa uk gb ger deu ita esp eng jap jp jpn ntsc');
  const CODE_FR = set('de it es en nl');
  const LAND = set('allemagne angleterre italie espagne portugal japon japan usa etranger etrangere etrangeres import');
  const FR = set('fr fra francais francaise vf french');
  // Mots qui introduisent une langue, et mots d'état qu'on peut trouver après le nom du jeu.
  const PRE = set('version vers boite boitier jaquette notice import en langue edition');
  const STATE = set('complet complete cib neuf neuve loose tbe bon tres etat sans avec boite boitier jaquette notice en jeu seul seule blister sous scelle scellee cartouche disque cd pal comme occasion version import et');
  const PLATW = set('nintendo sony microsoft sega switch wii u 3ds 2ds ds dsi xl lite new playstation ps ps1 ps2 ps3 ps4 ps5 psx psp vita psvita xbox one 360 series x s game boy gameboy advance color colour gba gbc gamecube cube ngc ' +
    'n64 64 snes nes super mega drive megadrive dreamcast saturn master system gear 1 2 3 4 5');
  // Jeux pour apprendre une langue et noms communs : « Anglais facile DS », « Berger allemand », « Roulette russe ».
  const TEACH = /\b(apprend\w*|apprent\w*|learn\w*|cours|coach|facile|lecons?|train\w*|entrain\w*|vocabulaire|parler?|parlez|speak\w*|langues?|language|macht|lernen|berlitz|assimil|traducteur|dictionnaire|practi[cs]e|detective|bescherelle)\b/;
  const NOT_AFTER = set('l d de du des le la un une a au the my mon berger jardin cocker roulette empire football foot rugby');
  const f = (w) => S.fold(w).replace(/[^a-z0-9]+/g, '');
  const hasPlat = (s) => L.platformOf(s).length > 0;
  const tidy = (s) => s.replace(/\s+/g, ' ').replace(/[\s,;:/–-]+$/, '').trim();

  // → { text, box } : box = true (étrangère), false (française, écrit en toutes lettres) ou null (rien de dit).
  // Les mots de langue sont enlevés seulement quand box = true ; dans le doute, la ligne reste telle quelle.
  function readBox(line) {
    const src = String(line || '');
    let box = null, boxWord = false;
    const isLang = (w) => LANG.has(w) || CODE.has(w) || LAND.has(w);
    // 1. Entre parenthèses ou crochets : « (DE) », « [version anglaise] », « (import US) ».
    let t = src.replace(/[([]([^()[\]]*)[)\]]/g, (m, inner) => {
      const w = S.fold(inner).replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
      if (w.some((x) => FR.has(x)) || !w.every((x) => isLang(x) || CODE_FR.has(x) || STATE.has(x) || PRE.has(x))) return m;
      const code = w.length === 1 && CODE_FR.has(w[0]);
      if (!code && !w.some(isLang) && !(w.length === 2 && /^(version|pal|import)$/.test(w[0]) && CODE_FR.has(w[1]))) return m;
      box = true;
      if (w.some((x) => /^boiti?e?r?$/.test(x))) boxWord = true;
      return ' ' + w.filter((x) => /^(complete?|cib|neuf|neuve|loose|tbe|blister|sans|seule?)$/.test(x) || (w.includes('sans') && /^boiti?e?r?$/.test(x))).join(' ') + ' ';
    });
    let w = t.split(/\s+/).filter(Boolean), k = w.map(f);
    const teach = TEACH.test(S.fold(src));
    const drop = new Set();
    // 2. « version allemande », « boîte italienne », « import US », « English version », n'importe où dans la ligne.
    for (let i = 0; i < k.length; i++) {
      if (PRE.has(k[i]) && (LANG.has(k[i + 1]) || CODE.has(k[i + 1]) || (k[i] !== 'en' && k[i] !== 'import' && LAND.has(k[i + 1]) && k[i + 1] !== 'import')) && !(k[i] === 'en' && teach)) {
        drop.add(i); drop.add(i + 1);
        if (/^boiti?e?r?$/.test(k[i])) boxWord = true;
      } else if ((LANG.has(k[i]) || CODE.has(k[i])) && k[i + 1] === 'version') { drop.add(i); drop.add(i + 1); }
    }
    // 3. Mot seul, après le nom du jeu : on remonte depuis la fin tant que ce sont des mots d'état, de console ou de langue.
    let i = k.length - 1;
    for (; i >= 0; i--) if (k[i] && !drop.has(i) && !STATE.has(k[i]) && !PLATW.has(k[i]) && !LANG.has(k[i]) && !CODE.has(k[i]) && !CODE_FR.has(k[i]) && !FR.has(k[i])) break;
    const from = i + 1;
    let french = false;
    for (let j = from; j < k.length; j++) {
      if (drop.has(j)) continue;
      const x = k[j], next = k.slice(j + 1).find(Boolean), after = hasPlat(w.slice(from, j).join(' '));
      if (FR.has(x)) french = true;
      else if (LANG.has(x)) { if (!teach && !NOT_AFTER.has(k[j - 1])) drop.add(j); }
      else if (x === 'import') { if (hasPlat(w.slice(0, j).join(' '))) drop.add(j); }
      else if (CODE.has(x)) { if (after) drop.add(j); }
      // « DE », « EN »… en majuscules, après la console, et pas « EN BOITE », « DE BASE », « EN TBE ».
      else if (CODE_FR.has(x) && after && /^[^a-z]+$/.test(w[j]) && (!next || (x !== 'en' && /^(complete?|cib|loose|sans)$/.test(next)))) { drop.add(j); if (k[j - 1] === 'version') drop.add(j - 1); }
    }
    if (french && !drop.size && !box) return { text: src, box: false };
    if (french) return { text: src, box: null }; // « FR / DE » : on ne tranche pas
    if (!drop.size && !box) return { text: src, box: null };
    t = tidy(w.filter((_, j) => !drop.has(j)).join(' '));
    if (!L.nameToks(t).length) return { text: src, box: null }; // « English DS » : c'est le nom du jeu
    // Consoles à boîte en carton : « boîte allemande » dit aussi que la boîte est là (sinon le jeu serait coté sans boîte).
    if (boxWord && L.isCarton(t) && L.wantFor(t, 'cib') !== 'cib') t += ' en boîte';
    return { text: t, box: true };
  }

  // ------------------------------------------------------------ quantité : « 2x Mario Kart », « x3 Wii Sports », « Mario Kart Wii x2 »
  // Pas « 2 Mario Kart » (impossible à distinguer d'une liste numérotée), ni les jeux nommés X2, X3, X4.
  const QMAX = 20;
  function readQty(line) {
    const s = String(line || '').replace(/^\s*(?:[-*•]+\s*|\d+[.)]\s+)/, '').trim();
    let m = /^(?:[x×](\d{1,2})|(\d{1,2})\s?[x×])\s+(?=\S)/i.exec(s);
    if (m && !(m[1] && /^(wolverine|the threat|la menace|reunion|terran|albion|foundations|la vengeance)/i.test(S.fold(s.slice(m[0].length))))) {
      const n = +(m[1] || m[2]);
      if (n >= 1 && n <= QMAX) return { text: s.slice(m[0].length), qty: n };
    }
    // « 2 Wiimotes blanches Wii » : un accessoire au pluriel précédé d'un nombre = une quantité (paire de Joy-Con exceptée).
    m = /^(\d{1,2})\s+((?:wiimotes|t[ée]l[ée]commandes|nunch[a-z]+s|manettes|volants|micros|c[âa]bles|chargeurs|cartes m[ée]moires?|consoles)\b.*)$/i.exec(s);
    if (m && +m[1] >= 1 && +m[1] <= QMAX) {
      const one = m[2].replace(/\b(wiimote|t[ée]l[ée]commande|nunch[a-z]+?|manette|volant|micro|c[âa]ble|chargeur|carte|m[ée]moire|console|blanche|blanc|noire|noir|bleue|bleu|rouge|rose|verte|vert|jaune|grise|officielle|officiel|originale|filaire)s(?=\s|$)/gi, '$1');
      return { text: one, qty: +m[1] };
    }
    m = /\s(?:\(\s*[x×]\s?(\d{1,2})\s*\)|[x×](\d{1,2}))$/i.exec(s);
    if (m) {
      const n = +(m[1] || m[2]), rest = s.slice(0, m.index).trim(), last = L.toks(rest).slice(-1)[0];
      if (n >= 1 && n <= QMAX && (m[1] || (last && L.PLAT_NAME[last]))) return { text: rest, qty: n };
    }
    return { text: String(line || ''), qty: 1 };
  }

  const nameKey = (q) => S.fold(q).replace(/[^a-z0-9+]+/g, ' ').trim();
  // Liste tapée → lignes { query, plat, qty, box, key }. Même jeu écrit plusieurs fois = une ligne, comptée autant de fois.
  function readLines(text) {
    const out = new Map();
    for (const line of String(text || '').split(/\n|;/)) {
      const n = readQty(line), b = readBox(n.text), p = L.parseLine(b.text);
      if (!p) continue;
      const key = nameKey(p.query) + (b.box === true ? '|etr' : b.box === false ? '|fr' : '');
      const old = out.get(key);
      if (old) old.qty += n.qty; else out.set(key, { ...p, qty: n.qty, box: b.box, key });
    }
    return [...out.values()];
  }

  // ------------------------------------------------------------ prix final d'une ligne
  const cutOf = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 && n <= 90 ? n : CUT; };
  const rateOf = (v) => (RATES.includes(+v) ? +v : 40);
  const floorStep = (v) => (v < 10 ? Math.floor(v * 2 + 1e-6) / 2 : Math.floor(v + 1e-6)); // même arrondi prudent que lot.js
  // e = cote de l'appli (jamais modifiée) ; o = { hand, foreign, cut, want, acc }.
  // Prix à la main > cote avec décote > cote. Pas de décote sans boîte, ni sur une manette ou une console.
  function price(e, o) {
    const app = e && e.est != null ? e.est : null, hand = Number.isFinite(o.hand) && o.hand > 0 ? o.hand : null;
    const foreign = !!o.foreign && o.want !== 'loose' && !o.acc;
    const pct = foreign && app != null ? cutOf(o.cut) : 0;
    const auto = pct ? Math.max(0.5, floorStep(app * (1 - pct / 100))) : app;
    return { est: hand != null ? hand : auto, app, auto, hand: hand != null, foreign, cut: hand != null ? 0 : pct };
  }
  // Lignes { …, qty } → un élément par exemplaire.
  const units = (rows) => rows.flatMap((r) => Array.from({ length: r.qty || 1 }, () => r));

  // ------------------------------------------------------------ jeux qui font la valeur
  // rows = [{ query, est, qty }]. big = vrai si peu de jeux portent 70 % de la valeur ; list = jeux à vérifier avant d'acheter.
  function top(rows) {
    const p = rows.filter((r) => r.est != null).map((r) => ({ ...r, val: r.est * (r.qty || 1) })).sort((a, b) => b.val - a.val);
    const sum = p.reduce((s, r) => s + r.val, 0);
    if (!sum) return { big: false, list: [], pct: 0 };
    let k = 0, acc = 0;
    while (k < p.length && acc < sum * 0.7 - 1e-9) acc += p[k++].val;
    const big = p.length >= 4 && k <= 6 && k <= p.length / 2;
    const list = big ? p.slice(0, k) : p.slice(0, 5);
    return { big, list, pct: Math.round((list.reduce((s, r) => s + r.val, 0) / sum) * 100) };
  }
  const DISCS = set('ps1 ps2 ps3 ps4 ps5 wii wiiu gamecube xbox x360 xone xseries dreamcast saturn psp');
  // Message : faire confirmer par le vendeur les jeux qui comptent (dans la boîte ? langue ? état ?).
  function checkText(list, loose) {
    if (!list.length) return '';
    const kinds = new Set(list.map((r) => { const p = L.platformOf(r.query)[0]; return !p ? 'jeu' : DISCS.has(p) ? 'disque' : 'cartouche'; }));
    const obj = kinds.size > 1 || kinds.has('jeu') ? 'Le jeu' : kinds.has('disque') ? 'Le disque' : 'La cartouche', is = obj === 'La cartouche' ? 'elle' : 'il';
    const many = list.length > 1;
    const names = list.map((r) => `- ${r.query}`).join('\n');
    const ask = loose ? `${obj} fonctionne-t-${is} bien ? En quelle langue, et dans quel état ?`
      : `${obj} est-${is} bien dans ${many ? 'chaque' : 'la'} boîte ? ${many ? 'Les boîtes sont' : 'La boîte est'} en quelle langue ? Et l'état ?`;
    return `Bonjour ! Votre lot m'intéresse. Avant de me décider, pouvez-vous me confirmer pour ${many ? 'ces jeux' : 'ce jeu'} :\n${names}\n\n${ask} Une photo ${loose ? 'de près' : many ? 'des boîtes ouvertes' : 'de la boîte ouverte'} m'aiderait. Merci !`;
  }

  // ------------------------------------------------------------ copies
  // « DS Pokémon Platine » → « Pokémon Platine DS » ; « Wii Sports » reste entier (« Wii » fait partie du nom).
  function lineName(r) {
    const q = r.query, tk = L.toks(q), plat = L.platformOf(q)[0];
    if (!plat || tk[tk.length - 1] === plat) return q;
    const w = q.split(' ');
    if (plat !== 'wii') for (let n = 1; n <= 3 && n < w.length; n++) {
      const rest = tidy(w.slice(n).join(' ')).replace(/^[\s:–-]+/, '');
      if (hasPlat(w.slice(0, n).join(' ')) && !hasPlat(rest)) return `${rest} ${L.PLAT_NAME[plat]}`;
    }
    return `${q} ${L.PLAT_NAME[plat]}`;
  }
  // La liste copiée peut être recollée dans le Lot : « 2x » et « (boîte étrangère) » sont relus.
  const lineOf = (r) => `${(r.qty || 1) > 1 ? r.qty + 'x ' : ''}${lineName(r)}${r.foreign ? ' (boîte étrangère)' : ''}`;
  const listText = (rows) => rows.map(lineOf).join('\n');
  const priceText = (rows, tot) => [...rows.map((r) => `${lineOf(r)} : ${r.est != null ? eur(r.est) + ((r.qty || 1) > 1 ? ' pièce' : '') : 'pas de prix'}`),
    '', `Total : ${eur(tot.sum)}`, `Achat max : ${eur(tot.maxBuy)}`].join('\n');

  // ------------------------------------------------------------ derniers lots
  // { id, at, t: titre, c: état, b: boîtes étrangères, ask, sum, max, n, g: [{ q, n, x: langue écrite, e: cote, p: prix à la main, f: langue choisie, v: prix final }] }
  const histKeys = (h) => new Set(h.g.map((g) => nameKey(g.q)));
  function sameLot(a, b) {
    const A = histKeys(a), B = histKeys(b), both = [...A].filter((x) => B.has(x)).length;
    return both === A.size && both === B.size;
  }
  // Même lot (id en cours, ou mêmes jeux) : mis à jour et remonté ; sinon ajouté. Les 10 plus récents restent.
  function histPut(list, h) {
    const old = (list || []).find((x) => x.id === h.id) || (list || []).find((x) => sameLot(x, h));
    const cur = old ? { ...h, id: old.id, t: h.t || old.t || '' } : h;
    return { id: cur.id, list: [cur, ...(list || []).filter((x) => x !== old && !sameLot(x, h))].slice(0, HIST_MAX) };
  }
  const histText = (h) => h.g.map((g) => `${g.n > 1 ? g.n + 'x ' : ''}${g.q}${g.x === true ? ' (boîte étrangère)' : ''}`).join('\n');

  // ------------------------------------------------------------ garder un prix dans Mes cotes, sans doublon
  // cote = résultat de mesCotes.makeCote ; keyOf = mesCotes.cardKey (même jeu, même état → même clé).
  function upsertMine(mine, cote, keyOf) {
    const solo = (n) => (' ' + S.fold(n).toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ').match(/ [vxyz](?= )/g) || []; // Pokémon X ≠ Pokémon Y
    const key = (m) => keyOf(m.name, m.plat, m.want) + solo(m.name).join(''), k = key(cote);
    const i = mine.findIndex((m) => key(m) === k);
    if (i < 0) return { list: [cote, ...mine], added: true };
    return { list: mine.map((m, j) => (j === i ? { ...m, cote: cote.cote, at: cote.at } : m)), added: false };
  }

  const api = { CUT, RATES, HIST_MAX, readBox, readQty, readLines, nameKey, cutOf, rateOf, price, units, top, checkText, lineName, listText, priceText, histPut, histText, upsertMine };
  if (node) module.exports = api;
  else (root.VH = root.VH || {}).lotcalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
