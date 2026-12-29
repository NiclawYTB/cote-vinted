// core/annonce — annonce prête à coller : titre, description, prix (fonctions pures, v45).
// Titre : « Nintendo Switch : Mario Kart 8 Deluxe » (nom complet de la console, deux-points, jeu sans la console).
// Honnête : aucun état n'est écrit s'il n'est pas dit par l'article (nom ou note) ou touché par l'utilisateur (puces).
// La note n'est jamais recopiée dans l'annonce : elle peut contenir un emplacement ou un prix.
// Article : { name, plat, note, buy, est } (stock.js) ; une ligne du plan de revente (lotplan.js) marche aussi.
// Mots-clés : titre, titreLot, description, basculer, puces, dit, prixAppel, prix, searchName, reglages.
(function (root) {
  const need = (k, f) => (root.VH && root.VH[k]) || (typeof require !== 'undefined' ? (() => { try { return require(f); } catch (_) { return null; } })() : null);
  const L = () => need('lot', './lot.js'), CAT = () => need('catalog', './catalog.js'), GC = () => need('gamecalib', './gamecalib.js');
  const r2 = (n) => Math.round(n * 100) / 100;
  const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’`´]/g, "'");
  const set = (s) => [...new Set(fold(s).replace(/'s\b/g, '').split(/[^a-z0-9]+/).filter(Boolean))].sort().join(' ');

  // Nom complet des consoles (codes de lot.js).
  const FULL = { switch2: 'Nintendo Switch 2', switch: 'Nintendo Switch', wiiu: 'Nintendo Wii U', wii: 'Nintendo Wii', '3ds': 'Nintendo 3DS', ds: 'Nintendo DS',
    gba: 'Game Boy Advance', gbc: 'Game Boy Color', gb: 'Game Boy', gamecube: 'Nintendo GameCube', n64: 'Nintendo 64', snes: 'Super Nintendo', nes: 'Nintendo NES',
    ps5: 'PlayStation 5', ps4: 'PlayStation 4', ps3: 'PlayStation 3', ps2: 'PlayStation 2', ps1: 'PlayStation 1', vita: 'PlayStation Vita', psp: 'PlayStation Portable (PSP)',
    xseries: 'Xbox Series X|S', xone: 'Xbox One', x360: 'Xbox 360', xbox: 'Xbox', megadrive: 'Sega Mega Drive', mastersystem: 'Sega Master System',
    dreamcast: 'Sega Dreamcast', saturn: 'Sega Saturn', gamegear: 'Sega Game Gear' };
  // Console écrite dans un nom (texte d'origine, accents gardés). Du plus long au plus court.
  const CON = /\b(?:(?:nintendo\s*)?switch(?:\s*2)?|(?:nintendo\s*)?wii(?:\s*u)?|(?:nintendo\s*)?(?:new\s*)?[23]ds(?:\s*xl)?|n3ds|(?:nintendo\s*)?ds(?:i|\s*lite)?|nds|(?:nintendo\s*)?game\s*boy(?:\s*(?:advance|colou?r))?|gba|gbc|(?:nintendo\s*)?game\s*cube|ngc|nintendo\s*64|n64|super\s*(?:nintendo|nes)|snes|(?:nintendo\s*)?nes|(?:sony\s*)?(?:playstation|ps)\s*(?:[1-5]|one|vita)|psx|psone|psvita|vita|psp|xbox\s*(?:series\s*[xs](?:\s*[|\/]\s*[xs])?|one|360)|x360|xbox|(?:sega\s*)?(?:mega\s*drive|master\s*system|dreamcast|saturn|game\s*gear))(?![\wÀ-ÿ])/gi;
  // Jeux dont le nom contient celui de la console.
  const KEEP = /^(?:wii\s+(?:sports|play|fit|party|music|chess)|nintendo\s+(?:switch\s+sports|land)|1[\s-]*2[\s-]*switch)(?:\s+(?:resort|plus|u|motion|deluxe))*/i;
  const VET = /\b(doudounes?|vestes?|manteaux?|blousons?|parkas?|pulls?|sweats?|hoodies?|t ?shirts?|tee ?shirts?|polos?|chemises?|jeans?|pantalons?|joggings?|shorts?|jupes?|robes?|survetements?|maillots?|baskets?|sneakers?|chaussures?|bottes|sandales|sacs?|casquettes?|bonnets?|echarpes?|ceintures?)\b/;

  // 'vet' (vêtement), 'console', 'acc' (accessoire), 'jeu', 'objet' (le reste).
  function genre(it) {
    const t = fold(it.name).replace(/[^a-z0-9]+/g, ' ');
    if (VET.test(t)) return 'vet';
    if (/\bconsoles?\b/.test(t)) return 'console';
    if (L() && L().isAcc(it.name)) return 'acc';
    const g = GC();
    return (g ? g.isGameItem(it) : code(it)) ? 'jeu' : 'objet';
  }
  // Code de la console : dite dans le nom, sinon celle de l'article. Jamais devinée.
  function code(it) {
    const p = L() ? L().platformOf(String(it.name || '')) : [];
    if (p.length) return p[0];
    const names = L() ? L().PLAT_NAME : {};
    return Object.keys(names).find((k) => names[k] === it.plat) || null;
  }

  // Ce que l'article dit de lui-même (nom et note) → puces déjà touchées. « pas testé », « sans notice » ne comptent pas.
  function dit(it) {
    const t = ' ' + fold(`${it.name || ''} . ${it.note || ''}`).replace(/[^a-z0-9.]+/g, ' ') + ' ', out = [];
    if (/ (sans( la| sa)? boite|cartouches?|loose|jeu seul|disque seul|cd seul)[ .]/.test(t) && !/ (avec( la| sa)?|en|et( sa)?) boite[ .]/.test(t)) out.push('sansboite');
    else if (/ complete?s?[ .]/.test(t) && / (notice|manuel)[ .]/.test(t) && !/ (pas|non) complet| (sans|manque)( la| sa)? (notice|manuel)/.test(t)) out.push('complet');
    if (!out.includes('sansboite')) {
      if (/ boite (etrangere|allemande|italienne|espagnole|anglaise|japonaise|us|uk)[ .]/.test(t)) out.push('etrangere');
      if (/ boite( (un peu|tres))? (abimee|cassee|fendue|fissuree)[ .]/.test(t)) out.push('abimee');
    }
    if (/ (testee?s?|fonctionnels?|fonctionnelles?|fonctionne(nt)?)[ .]/.test(t) && !/ (pas|non|jamais) (ete )?(testee?s?|fonctionn\w*)| a tester| ne fonctionne| pas pu /.test(t)) out.push('teste');
    return out;
  }

  // Puces : phrase ajoutée à la description (un article / un lot).
  const PUCES = [
    { id: 'complet', label: 'Complet avec notice', un: 'Complet, avec boîte et notice.', lot: 'Tous complets, avec boîte et notice.', non: ['sansboite'], pour: ['jeu'] },
    { id: 'sansboite', label: 'Sans boîte', un: 'Vendu sans boîte.', lot: 'Vendus sans boîte.', non: ['complet', 'etrangere', 'abimee'], pour: ['jeu', 'acc', 'console'] },
    { id: 'etrangere', label: 'Boîte étrangère', un: 'Boîte étrangère.', lot: 'Certaines boîtes sont étrangères.', non: ['sansboite'], pour: ['jeu'] },
    { id: 'teste', label: 'Testé, fonctionne', un: 'Testé, fonctionne très bien.', lot: 'Tout est testé et fonctionne très bien.', non: [], pour: ['jeu', 'acc', 'console', 'objet'] },
    { id: 'abimee', label: 'Boîte abîmée', un: 'Boîte abîmée, voir photos.', lot: 'Certaines boîtes sont abîmées, voir photos.', non: ['sansboite'], pour: ['jeu', 'acc', 'console'] },
  ];
  const puce = (id) => PUCES.find((p) => p.id === id);
  const phrase = (id, lot) => (lot ? puce(id).lot : puce(id).un);
  // Puces proposées : celles qui ont un sens pour tous les articles.
  const puces = (items) => { const g = [...new Set(items.map(genre))]; return PUCES.filter((p) => g.every((x) => p.pour.includes(x))); };
  // Puces déjà touchées : ce que disent tous les articles.
  const pucesDites = (items) => { const d = items.map(dit), ok = puces(items).map((p) => p.id); return ok.filter((id) => d.length && d.every((x) => x.includes(id))); };

  // « mario kart » → « Mario Kart ». Un nom déjà écrit avec des majuscules n'est pas touché.
  const PETITS = new Set('de du des la le les l d et ou en sur à au aux of the and a an in on to for vs'.split(' '));
  const SIGLES = new Set('fifa gta nba wwe nfl nhl pes ufc ii iii iv vi vii viii ix xi xii xiii xiv xv hd dlc usb ssd hdd go to'.split(' '));
  function propre(s) {
    s = s.trim();
    if (!s) return s;
    if (/[A-ZÀ-Þ]/.test(s.slice(1))) return s[0].toUpperCase() + s.slice(1);
    return s.toLowerCase().split(' ').map((w, i) => (SIGLES.has(w) ? w.toUpperCase() : i && PETITS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
  }
  // Jeux du catalogue qui ont exactement les mêmes mots (« mario kart deluxe 8 » = Mario Kart 8 Deluxe).
  function auCatalogue(nom, plat) {
    const c = CAT(), k = set(nom);
    if (!c || !k) return [];
    const out = [];
    for (const con of c.consoles) {
      if (plat && con.id !== plat) continue;
      for (const g of con.games) if (set(g.name) === k || (set(g.q.replace(CON, ' ')) === k && (!g.need || g.need.test(fold(nom).replace(/[^a-z0-9]+/g, ' '))))) out.push({ nom: g.name, plat: con.id });
    }
    return out;
  }
  const sansConsole = (n) => { const m = KEEP.exec(n); return m ? m[0] + n.slice(m[0].length).replace(CON, ' ') : n.replace(CON, ' '); };
  // Nom du jeu seul : sans la console, ni les mots d'état déjà pris en compte par une puce.
  function nomJeu(it) {
    const d = dit(it);
    let n = sansConsole(String(it.name || '')).replace(/^\s*jeu(?:\s+vid[ée]o)?\s+(?=\S)/i, ' ');
    if (d.includes('sansboite')) n = n.replace(/\b(?:en\s+)?(?:cartouches?(?:\s+seules?)?|sans(?:\s+(?:la|sa))?\s+bo[iî]te|loose|jeu\s+seul|disque\s+seul|cd\s+seul)(?![\wÀ-ÿ])/gi, ' ');
    if (d.includes('complet')) n = n.replace(/\bcompl[eè]te?s?\b(?:\s*(?:,|et|avec)?\s*(?:sa\s+)?(?:bo[iî]te|notice|manuel)\b)*/gi, ' ');
    if (d.includes('teste')) n = n.replace(/\btest[ée]e?s?(?![\wÀ-ÿ])/gi, ' ');
    n = n.replace(/\(\s*\)|\[\s*\]/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–—:,./|+]+|[\s\-–—:,/|+]+$/g, '').trim();
    const cat = [...new Set(auCatalogue(n, code(it)).map((x) => x.nom))];
    if (cat.length === 1) return sansConsole(cat[0]).replace(/\s+/g, ' ').trim();
    return genre(it) === 'acc' ? n.charAt(0).toUpperCase() + n.slice(1) : propre(n);
  }

  // ------------------------------------------------------------ titre
  function titre(it) {
    const g = genre(it), brut = String(it.name || '').replace(/\s+/g, ' ').trim();
    const maj = brut.charAt(0).toUpperCase() + brut.slice(1);
    if (g === 'vet' || g === 'objet' || g === 'console') return maj;
    const c = code(it), n = nomJeu(it);
    return !n ? maj : c ? `${FULL[c]} : ${n}` : n;
  }
  const MAX = 60; // Vinted coupe les titres dans les résultats : l'utile tient dans les 60 premiers signes
  function titreLot(items) {
    const gs = items.map(genre), quoi = `${items.length} ${gs.every((g) => g === 'jeu') ? 'jeux' : 'articles'}`;
    const cs = items.map((it, i) => (gs[i] === 'vet' || gs[i] === 'objet' ? null : code(it))), u = [...new Set(cs)];
    let t = u.length === 1 && u[0] ? `${FULL[u[0]]} : lot de ${quoi}` : `Lot de ${quoi}`;
    if (u.length > 1 && u.every(Boolean)) { const s = u.map((c) => L().PLAT_NAME[c]).join(', '); if (t.length + s.length < MAX) t += ' ' + s; }
    const noms = [...new Set(items.map((it, i) => (gs[i] === 'jeu' || gs[i] === 'acc' ? nomJeu(it) : titre(it))))].filter(Boolean);
    const mis = [];
    for (const n of noms) { const fini = mis.length + 1 === noms.length; if (`${t} (${[...mis, n].join(', ')}${fini ? '' : '…'})`.length > MAX) break; mis.push(n); }
    return mis.length ? `${t} (${mis.join(', ')}${mis.length < noms.length ? '…' : ''})` : t;
  }

  // ------------------------------------------------------------ description
  const FIN = 'Envoi rapide Mondial Relay / Chronopost. Pas de Vinted Go.';
  function description(items, on, fin) {
    const lot = items.length > 1, out = [];
    if (lot) {
      const cs = [...new Set(items.map((it) => (['vet', 'objet'].includes(genre(it)) ? null : code(it))))], une = cs.length === 1 && cs[0];
      const n = new Map();
      for (const it of items) {
        const k = (une ? nomJeu(it) || titre(it) : titre(it)) + (dit(it).includes('sansboite') && !on.includes('sansboite') ? ', sans boîte' : '');
        n.set(k, (n.get(k) || 0) + 1);
      }
      out.push(`Lot de ${items.length} ${items.every((i) => genre(i) === 'jeu') ? 'jeux' : 'articles'}${une ? ' ' + FULL[cs[0]] : ''} :`, ...[...n].map(([k, x]) => `- ${x > 1 ? x + ' × ' : ''}${k}`));
    }
    const e = PUCES.filter((p) => on.includes(p.id)).map((p) => phrase(p.id, lot)).join(' ');
    if (e) out.push(e);
    if (fin) out.push(fin);
    return out.join('\n');
  }
  // Puce touchée : ajoute ou enlève sa phrase sans perdre ce que l'utilisateur a écrit dans la description.
  function basculer(txt, on, id, lot, fin) {
    const off = on.includes(id) ? [id] : puce(id).non.filter((x) => on.includes(x));
    const next = on.includes(id) ? on.filter((x) => x !== id) : [...on.filter((x) => !off.includes(x)), id];
    let t = txt;
    for (const x of off) t = t.replace(phrase(x, lot), '').replace(/ {2,}/g, ' ').replace(/^ +| +$/gm, '').replace(/\n{2,}/g, '\n').trim();
    if (next.includes(id)) {
      const p = phrase(id, lot), end = fin && t.endsWith(fin) ? fin : '';
      const head = (end ? t.slice(0, -end.length) : t).trim();
      const sep = head && !on.some((x) => !off.includes(x) && head.endsWith(phrase(x, lot))) ? '\n' : ' ';
      t = [head ? head + sep + p : p, end].filter(Boolean).join('\n');
    }
    return { on: next, txt: t };
  }

  // ------------------------------------------------------------ prix
  const REG = { fin: FIN, marge: 10, remise: 15, baisse: 10 }; // réglables dans l'appli (clé « annonce »)
  const reglages = (o) => ({ ...REG, ...(o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k, v]) => k in REG && typeof v === typeof REG[k])) : {}) });
  const pas = (v) => (v < 10 ? 0.5 : 1);
  const rond = (v) => { const p = pas(v); return Math.round(v / p) * p; };
  // Prix d'appel : cote + marge, arrondi (50 centimes sous 10 €, 1 € au-dessus), toujours au-dessus de la cote.
  function prixAppel(cote, marge) {
    if (!(cote > 0)) return null;
    if (!(marge > 0)) return r2(cote);
    let v = rond(cote * (1 + marge / 100));
    while (v <= cote) v += pas(v);
    return r2(v);
  }
  // → { cote (null si un article n'est pas coté), base (cote, moins la remise pour un lot), appel, achat }
  function prix(items, reg) {
    const ok = items.length > 0 && items.every((i) => i.est > 0);
    const cote = ok ? r2(items.reduce((s, i) => s + i.est, 0)) : null;
    const base = cote == null ? null : items.length > 1 ? r2(cote * (1 - reg.remise / 100)) : cote;
    return { cote, base, appel: prixAppel(base, reg.marge), achat: r2(items.reduce((s, i) => s + (i.buy || 0), 0)) };
  }

  // Nom envoyé aux sites pour coter : ajoute la console choisie quand le nom ne la dit pas.
  const COURT = { gbc: 'GBC', xseries: 'Xbox Series X' };
  function searchName(it) {
    if (!it.plat || !L() || L().platformOf(it.name).length) return it.name;
    const c = code(it);
    return c ? `${it.name} ${COURT[c] || L().PLAT_NAME[c]}` : it.name;
  }
  // Jeu sans console : celles du catalogue où ce nom existe (à proposer, jamais à écrire d'office).
  const consolesPossibles = (it) => (genre(it) !== 'jeu' || code(it) ? [] : [...new Set(auCatalogue(nomJeu(it), null).map((x) => x.plat))]);

  const api = { FULL, FIN, PUCES, MAX, genre, code, dit, puces, pucesDites, nomJeu, titre, titreLot, description, basculer, reglages, rond, pas, prixAppel, prix, searchName, consolesPossibles };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).annonce = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
