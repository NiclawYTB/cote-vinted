// core/guide — « Mes prix » : guide de prix collé en texte + cotes saisies à la main, utilisés dans Lot et Prix (v45).
// Guide gardé sous « guide » : [{ name, plat, loose, cib, one, note, at, k }]. one = un seul prix donné (on ne sait pas s'il est
// pour le jeu seul ou complet) ; k = 'c' console, 'a' accessoire, absent = jeu. Jamais mélangé avec « mescotes ».
// Règle : se tromper de jeu est pire que ne rien trouver. Au moindre doute, find() ne renvoie rien.
// Mots-clés : parse, build, merge, byPlat, index, find, mix, usable, toEst.
(function (root) {
  const node = typeof module !== 'undefined' && module.exports;
  const L = () => (root.VH && root.VH.lot) || (node ? require('./lot.js') : null);
  const Q = () => (root.VH && root.VH.query) || (node ? require('./query.js') : null);
  const S = () => (root.VH && root.VH.stats) || (node ? require('./stats.js') : null);
  const uniq = (a) => [...new Set(a)];
  const plain = (s) => S().fold(String(s || '')).toLowerCase().replace(/[^a-z0-9+]+/g, ' ').trim();

  // ------------------------------------------------------------ consoles
  let CODES = null;
  const codeOf = (plat) => { if (!CODES) CODES = new Map(Object.entries(L().PLAT_NAME).map(([c, n]) => [n, c])); return CODES.get(plat) || null; };
  const plats = (s) => uniq(L().platformOf(s));
  // Console écrite dans le nom d'un jeu. « NES Super Mario Bros » = faute courante pour « New Super Mario Bros », pas la NES.
  const platIn = (s) => { const p = plats(String(s || '').replace(/^\s*nes\s+(?=super\s+mario\s+bros)/i, 'new ')); return p.length === 1 ? L().PLAT_NAME[p[0]] : null; };

  // ------------------------------------------------------------ lecture du texte collé
  const NUM = '(?:\\d{1,3}(?:[ .]\\d{3})+|\\d+)(?:[.,]\\d{1,2})?';
  const CUR = '(?:€|euros?\\b|eur\\b)';
  const PRICE = new RegExp(`^(?:${CUR}\\s*(${NUM})|(${NUM})\\s*${CUR}|(\\d+)\\s*€\\s*(\\d{2})|(\\d+[.,]\\d{2}))$`, 'i');
  const NOTE = /^(tres bien|bien|moyen|mediocre|parfait|excellent|mauvais|nul|a eviter)$/;
  const DASH = /^(?:[-–—/x]|n ?\/? ?a)$/i;
  // Titres de colonnes, un par ligne ou tous sur la même ligne.
  const HEADS = /\b(jeux? ?\/ ?consoles?|valeur d'? ?achat|prix (?:cartouches?|completes?|complets?|loose|jeu seul|seule?s?|disques?|cd|sans boite|avec boite|en boite|boite|cib))(?= |$)/g;
  const headOf = (f) => { if (/^(jeux|jeu|nom|titre|plateforme|valeur|note|etat|prix)$/.test(f)) return [f]; const m = f.match(HEADS); return m && !f.replace(HEADS, '').trim() ? m : null; };
  const FOOT = /^prix des (jeux|consoles|accessoires)\b(.*)$/;
  const FOOT2 = /^(guide avancee?|l ?.?achat.?revente\b.*)$/;
  const low = (s) => S().fold(String(s || '')).toLowerCase().replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim();
  const num = (s) => { const t = String(s).replace(/[ .](?=\d{3}(?:\D|$))/g, '').replace(',', '.'); const n = parseFloat(t); return Number.isFinite(n) ? Math.round(n * 100) / 100 : null; };
  function price(s) {
    const m = PRICE.exec(String(s).trim());
    if (!m) return null;
    const v = m[3] ? num(`${m[3]}.${m[4]}`) : num(m[1] || m[2] || m[5]);
    return v > 0 && v <= 5000 ? v : null;
  }
  // Nature d'une colonne de prix d'après son titre.
  const colKind = (h) => (/cartouche|loose|seul|disque|\bcd\b|sans boite/.test(h) ? 'loose' : /complet|cib|boite/.test(h) ? 'cib' : 'one');

  // prix lus dans l'ordre des colonnes → { loose, cib, one } ou null (illisible). null dans la liste = case vide « - ».
  function assign(list, order, labelled) {
    const o = { loose: null, cib: null, one: null }, v = list.filter((x) => x != null);
    if (!v.length || list.length > 2) return null;
    const cols = order && order.length ? order : ['loose', 'cib'];
    if (list.length === 1) { if (labelled && cols.length === 1) o[cols[0]] = v[0]; else o.one = v[0]; return o; }
    if (!labelled && v.length === 2) { o.loose = Math.min(...v); o.cib = Math.max(...v); return o; }
    if (cols.length < 2 || cols[0] === cols[1] || cols.includes('one')) { if (v.length === 1) o.one = v[0]; else { o.loose = Math.min(...v); o.cib = Math.max(...v); } return o; }
    list.forEach((x, i) => { o[cols[i]] = x; });
    return o;
  }

  // Une ligne = un jeu : « Nom ; console ; prix », tableau collé (tabulations, |) ou « Nom 3DS 12 € ».
  function cells(line) {
    const sep = line.includes('\t') ? /\t/ : line.includes(';') ? /;/ : /\|/.test(line) ? /\|/ : null;
    if (!sep) return null;
    const c = line.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split(sep).map((x) => x.trim());
    return c.length > 1 ? c : null;
  }
  const cellPrice = (s) => price(s) ?? (/^\d+(?:[.,]\d{1,2})?$/.test(s) ? price(s + ' €') : null);
  const ONE = '\\d+(?:[.,]\\d{1,2})?';
  const END = new RegExp(`(${ONE})\\s*${CUR}$`, 'i'), END2 = new RegExp(`(${ONE})\\s*(?:${CUR}\\s*[/–—-]?|/)$|(\\d+[.,]\\d{2})$`, 'i');
  function oneLine(line) {
    const note = /\s(tr[eè]s bien|bien|moyen|m[eé]diocre|parfait|excellent|mauvais|nul)$/i.exec(line);
    const t = note ? line.slice(0, note.index).trim() : line, m = END.exec(t) || /[:=]\s*(\d+(?:[.,]\d{1,2})?)$/.exec(t);
    if (!m) return null;
    let name = t.slice(0, m.index).trim();
    // Deux prix seulement s'ils sont écrits comme deux prix : dans « FIFA 14 5 € », 14 fait partie du nom.
    const a = END2.exec(name), p = [m[1]];
    if (a) { name = name.slice(0, a.index).trim(); p.unshift(a[1] || a[2]); }
    name = name.replace(/[\s:=–—-]+$/, '');
    const v = p.map((x) => price(x + ' €'));
    if (name.length < 2 || !/[a-z]/i.test(S().fold(name)) || v.includes(null) || /€/.test(name)) return null;
    return { name, prices: v, note: note ? note[1] : null };
  }

  function parse(text) {
    const lines = String(text || '').normalize('NFKC').replace(/[\u200b-\u200d\ufeff\u00ad]/g, '').replace(/[\f\v]/g, '\n\n').split(/\r\n|\r|\n/).map((x) => x.replace(/ +/g, ' ').trim());
    const seen = {};
    for (const l of lines) if (l) seen[l] = (seen[l] || 0) + 1;
    const isHead = (l) => !!headOf(low(l));
    const paged = lines.some((l) => FOOT.test(low(l)) || /^jeux? ?\/ ?consoles?\b/.test(low(l)));
    const rows = [], bad = [], groups = [];
    let page = [], order = [], cur = null, blank = false, foot = false, want = false, section = null, last = null, lastByNote = null, cols = null;
    const miss = (l) => { const t = String(l).trim(); if (t && !/^\W*[a-z]?\W*$/i.test(t) && !/^\d{1,4}$/.test(t) && !((seen[t] || 0) >= 3 && !price(t))) bad.push(t); };
    const push = (r) => { page.push(r); return r; };
    const flush = () => {
      const c = cur; cur = null;
      if (!c) return;
      if (!c.prices.length) {
        const n = c.names.join(' ');
        if (!paged && c.names.length === 1 && platIn(n) && !L().nameToks(n).length) { section = platIn(n); return; } // titre de console au-dessus d'une liste
        miss(n); return;
      }
      const p = c.names.length && c.names.length <= 3 ? assign(c.prices, order, order.length > 0 || paged) : null;
      const name = c.names.join(' ').replace(/\s+/g, ' ').trim();
      if (!p || name.length < 2) { miss([...c.names, ...c.prices.map((x) => (x == null ? '-' : `${x} €`))].join(' ')); return; }
      lastByNote = c.note ? c : null;
      c.row = push({ name, ...p, note: c.note, strict: paged, sec: section });
    };
    // Fin de page : la console est donnée après les lignes. Sans pied de page : celle de la page d'avant, à confirmer.
    const closePage = (plat, label) => {
      if (page.length) {
        const id = groups.length;
        const g = { id, plat: plat || null, guess: false, label: label || '', n: page.length, first: page[0].name, last: page[page.length - 1].name };
        for (const r of page) { r.g = id; rows.push(r); }
        groups.push(g);
      }
      if (plat) last = plat;
      page = []; lastByNote = null;
    };
    for (const l of lines) {
      if (!l) { blank = true; continue; }
      const gap = blank, f = low(l);
      blank = false;
      if (want && !isHead(l)) { want = false; const p = platIn(l); if (p && !L().nameToks(l).length) { closePage(p); foot = true; continue; } closePage(null); }
      const m = FOOT.exec(f);
      if (m) {
        flush();
        const p = platIn(m[2]), rest = m[2].replace(/[^a-z0-9]+/g, ' ').trim();
        if (p) closePage(p); else if (rest) closePage(null, l.replace(/^.*?[·:–—-]\s*/, '')); else want = true;
        foot = true; continue;
      }
      if (FOOT2.test(f)) { flush(); foot = true; continue; }
      if (foot && /^\d{1,4}$/.test(l)) { foot = false; continue; } // numéro de page
      if (isHead(l)) {
        flush();
        for (const h of headOf(f)) {
          if (/^jeux? ?\//.test(h)) { if (page.length) closePage(null); order = []; }
          else if (/^prix/.test(h)) { if (order.length >= 2) { if (page.length) closePage(null); order = []; } order.push(colKind(h)); }
        }
        foot = false; continue;
      }
      foot = false;
      const cs = cells(l);
      if (cs) {
        flush();
        if (cs.every((c) => !c || /^:?-+:?$/.test(c))) continue; // trait d'un tableau
        if (cs.filter(Boolean).every((c) => headOf(low(c)) || /^(prix|cote|console|plateforme|etat|note|complet|cartouche|loose|cib|sans boite)\b/.test(low(c)))) { cols = cs.map((c) => (/^(prix|cote)\b/.test(low(c)) || /^(cartouche|complet|loose|cib|sans boite)/.test(low(c)) ? colKind(low(c)) : null)); continue; }
        const name = cs[0], r = { loose: null, cib: null, one: null }, ps = [];
        let plat = null, note = null, ko = !name || cellPrice(name) != null && cs.length < 3;
        cs.slice(1).forEach((c, i) => {
          if (!c || DASH.test(c)) return;
          const v = cellPrice(c), p = v == null ? platIn(c) : null;
          if (v != null) ps.push([v, cols && cols[i + 1]]);
          else if (p && !L().nameToks(c).length && !plat) plat = p;
          else if (NOTE.test(low(c))) note = c;
          else if (/€/.test(c)) ko = true;
        });
        if (ko || !ps.length || ps.length > 2) { miss(l); continue; }
        if (ps.length === 2 && !(ps[0][1] && ps[1][1] && ps[0][1] !== ps[1][1] && ps.every((x) => x[1] !== 'one'))) Object.assign(r, assign(ps.map((x) => x[0]), null, false));
        else for (const [v, k] of ps) r[k || 'one'] = v;
        push({ name, ...r, note, plat, sec: section, strict: false });
        continue;
      }
      const v = price(l);
      if (v != null || DASH.test(l)) {
        if (!cur || !cur.names.length || (cur.note)) { flush(); if (v != null) miss(l); continue; }
        cur.prices.push(v); continue;
      }
      if (NOTE.test(f)) {
        if (cur && cur.prices.length) { cur.note = l; flush(); }
        else if (lastByNote && lastByNote.row && page[page.length - 1] === lastByNote.row) { page.pop(); miss(lastByNote.names.join(' ')); lastByNote = null; } // deux notes de suite : colonnes mélangées
        continue;
      }
      const o = oneLine(l);
      if (o) {
        let name = o.name;
        if (cur && !cur.prices.length && !gap && (paged || !L().nameToks(name).length)) { name = [...cur.names, name].join(' '); cur = null; } else flush();
        const p = assign(o.prices, order, paged);
        if (p) push({ name, ...p, note: o.note, strict: paged, sec: section }); else miss(l);
        continue;
      }
      if (/€/.test(l)) { if (cur && cur.prices.length > 1) flush(); if (cur && cur.names.length) { miss([...cur.names, l].join(' ')); cur = null; } else miss(l); continue; } // prix illisible : toute la ligne est écartée
      if (cur && !cur.prices.length && !gap) { cur.names.push(l); continue; } // nom sur deux lignes
      flush();
      cur = { names: [l], prices: [], note: null };
    }
    flush();
    if (page.length) {
      const guess = paged && last;
      closePage(guess ? last : null);
      if (guess) groups[groups.length - 1].guess = true;
    }
    // Page du milieu sans pied : même console si les pages d'avant et d'après sont d'accord.
    groups.forEach((g, i) => { const a = groups[i - 1], b = groups[i + 1]; if (!g.plat && !g.label && a && b && a.plat && a.plat === b.plat && !b.guess) g.plat = a.plat; });
    // Pas de guide paginé : la console vient de la ligne, sinon du titre au-dessus. Les lignes sans console forment un seul groupe.
    if (!paged) for (const r of rows) r.plat = r.plat || platIn(r.name) || r.sec || null;
    for (const r of rows) { r.plat = r.plat || (groups[r.g].guess ? null : groups[r.g].plat) || null; r.note = r.note ? noteFr(r.note) : null; delete r.sec; }
    for (const g of groups) g.n = rows.filter((r) => r.g === g.id && !r.plat).length;
    const open = groups.filter((g) => g.n);
    return { rows, bad: uniq(bad), ask: paged ? open : mergeAsk(rows, open) };
  }
  function mergeAsk(rows, open) {
    if (!open.length) return [];
    const ids = new Set(open.map((g) => g.id)), l = rows.filter((r) => ids.has(r.g) && !r.plat);
    l.forEach((r) => { r.g = open[0].id; });
    return [{ ...open[0], n: l.length, first: l[0].name, last: l[l.length - 1].name }];
  }
  const NOTE_FR = { mediocre: 'Médiocre', 'tres bien': 'Très bien', 'a eviter': 'À éviter' };
  const noteFr = (n) => { const f = low(n); return NOTE_FR[f] || f.charAt(0).toUpperCase() + f.slice(1); };

  // Lignes lues + consoles choisies (picks = { groupe: console }) → entrées à enregistrer. missing = lignes sans console.
  function build(parsed, picks, now) {
    const at = now || Date.now(), entries = [];
    let missing = 0;
    const guess = Object.fromEntries((parsed.ask || []).filter((g) => g.guess).map((g) => [g.id, g.plat]));
    for (const r of parsed.rows) {
      const plat = r.plat || (picks && picks[r.g]) || guess[r.g] || null;
      if (!plat) { missing++; continue; }
      const k = kindOf(r.name, codeOf(plat), r.strict);
      const e = { name: r.name, plat, loose: r.loose, cib: r.cib, note: r.note, at };
      if (r.one != null) e.one = r.one;
      if (k) e.k = k;
      entries.push(e);
    }
    return { entries, missing };
  }

  // ------------------------------------------------------------ jeu, console ou accessoire ?
  const CON = '3ds|2ds|dsi|ds lite|ds|switch 2|switch|ps ?[1-5]|ps ?one|ps ?x|playstation(?: ?[1-5]| one)?|ps ?vita|vita|psp|wii u|wii|xbox series(?: [xs])?|xbox one|xbox 360|xbox|game ?cube|n64|nintendo 64|game ?boy advance|game ?boy colou?r|game ?boy|gba|gbc|super nintendo|super nes|snes|nes|mega ?drive|master system|dreamcast|saturn|game gear';
  const CON_HEAD = new RegExp(`^(?:(?:new|nintendo|sony|microsoft|sega|la|pack) )*(${CON})\\b(.*)$`);
  const CON_TITLE = /^ (sports?|fit|party|play|music|land|remix|collection|all stars|wars|gallery|camera|world|chess|move)\b/; // « Wii Sports », « NES Remix »
  const CON_MODEL = /\b(xl|lite|oled|slim|pro|fat|sp|micro|edition|pack|bundle|collector|limitee?|\d+ ?(go|gb|to|tb))\b/;
  const COLOR = new Set('noir noire blanc blanche rouge bleu bleue rose vert verte jaune gris grise argent violet violette orange turquoise neon corail or dore doree et'.split(' '));
  // → 'c' console, 'a' accessoire, null jeu. strict : ligne d'une page du guide (« 3DS … » = une console, pas un jeu).
  function kindOf(name, code, strict) {
    const t = plain(name);
    if (/\bconsoles?\b/.test(t)) return 'c';
    if (L().isAcc(name)) return 'a';
    const m = CON_HEAD.exec(t);
    if (!m) return null;
    const c = L().platformOf(m[1])[0], rest = m[2];
    if (!rest.trim()) return 'c';
    if ((code && c && c !== code) || CON_TITLE.test(rest)) return null;
    return strict || CON_MODEL.test(rest) || rest.trim().split(' ').every((w) => COLOR.has(w)) ? 'c' : null;
  }

  // ------------------------------------------------------------ reconnaître le même jeu
  // Sous-titres et mots facultatifs, seulement là où le reste du nom suffit (« Fire Emblem Echoes » = « … Shadows of Valentia »).
  // Pas de règle générale : « Inazuma Eleven GO » n'est pas « Inazuma Eleven GO Chrono Stone ». jeu | mots facultatifs | consoles.
  const SUBS = `fire emblem echoes|shadows valentia
    layton aventure|katrielle conspiration millionnaires
    layton mystery journey|katrielle millionaires conspiracy
    yoshi woolly world|poochy
    kid icarus|uprising|3ds
    witcher 3|wild hunt
    skyrim|the elder scrolls 5
    uncharted 4|a thief's end
    uncharted 2|among thieves
    luigi's mansion 2|dark moon
    style boutique 3|new styling star styliste stars
    nintendogs cats|golden retriever french bulldog bouledogue toy poodle caniche friends amis nouveaux
    super mario bros|new|ds/3ds/wii/wiiu/switch
    mario galaxy|super
    mario odyssey|super
    mario sunshine|super
    mario maker|super
    mario 3d land|super
    smash bros|super
    mario kart 8|deluxe|switch
    modern warfare|call of duty
    black ops|call of duty
    kawashima|docteur dr`;
  let SUB = null;
  // « Yoshis » (sans apostrophe) = « Yoshi's » = « Yoshi » : même « s » final enlevé des deux côtés.
  const cut = (w) => (/^[a-z]{4,}s$/.test(w) && !w.endsWith('ss') ? w.slice(0, -1) : w);
  const words = (s) => { const l = L(); return Q().analyze(l.canon(s), l.PLATS, l.NOISE).names.map(cut); };
  function subs() {
    if (!SUB) SUB = SUBS.split('\n').map((x) => { const [w, d, p] = x.trim().split('|'); return { when: words(w), drop: new Set(words(d)), plats: p ? p.split('/') : null }; });
    return SUB;
  }
  const STATE = /\b(jeu|cartouche|disque|cd) seule?\b|\bloose\b|\ben vrac\b|\btr[eè]s bon [eé]tat\b/gi;
  // Nom → mots utiles, comparables d'une écriture à l'autre (accents, ordre, abréviations, chiffres romains : voir query.js).
  function prep(name, code) {
    const l = L(), n = Q().stripLabel(String(name || '')).replace(STATE, ' ');
    const an = Q().analyze(l.canon(n), l.PLATS, l.NOISE), all = uniq(an.names.map(cut));
    const has = new Set(all), drop = new Set(['for']);
    for (const s of subs()) if ((!s.plats || s.plats.includes(code)) && s.when.every((w) => has.has(w))) s.drop.forEach((w) => drop.add(w));
    if (code === '3ds') drop.add('3d');
    if (code === 'wiiu') drop.add('hd');
    for (const g of an.mem.values()) g.opt.forEach((w) => drop.add(w)); // « Breath of the Wild » = « Zelda Breath of the Wild »
    return { an, names: all.filter((w) => !drop.has(w)) };
  }
  const setKey = (names) => [...names].sort().join(' ');
  const conKey = (name) => plain(name).split(' ').filter((w) => !/^(consoles?|nintendo|sony|microsoft|sega|la|le|de|et|avec|sans|boite|complete?|seule?)$/.test(w)).sort().join(' ');
  // 2 = mêmes mots, 1 = un mot facultatif (« Professeur ») ou une faute de frappe, 0 = autre jeu.
  function same(a, b) {
    if (!a.names.length || !b.names.length) return 0;
    const A = a.names.filter((w) => !b.names.includes(w)), B = b.names.filter((w) => !a.names.includes(w)), common = a.names.length - A.length;
    if (!A.length && !B.length) return 2;
    // Deux mots différents de chaque côté : autre jeu (les mots facultatifs ne sont que d'un côté). Évite le reste du calcul.
    if (A.length > 1 && B.length > 1) return 0;
    const opt = new Set([...Q().optional(a.an, b.an), ...Q().optional(b.an, a.an)]);
    opt.delete('dr');
    const A2 = A.filter((w) => !opt.has(w)), B2 = B.filter((w) => !opt.has(w));
    if (!A2.length && !B2.length) return common ? 1 : 0;
    return A2.length === 1 && B2.length === 1 && (common || A2[0].length >= 8) && Q().near(A2[0], B2[0]) ? 1 : 0;
  }

  // Entrée rangée pour la recherche : console, nature, mots. Versions Pokémon « X / Y » sur une ligne = l'une ou l'autre.
  function ready(e) {
    const code = codeOf(e.plat) || (plats(e.name).length === 1 ? plats(e.name)[0] : null);
    const kind = e.k !== undefined ? e.k : kindOf(e.name, code, false);
    if (kind === 'c') return [{ e, code, kind, key: conKey(e.name) }];
    const p = prep(e.name, code), v = [...p.an.ver];
    if (v.length > 1 && /\/|\bou\b/i.test(e.name)) {
      return v.map((x) => { const out = new Set(v.filter((y) => y !== x)), names = p.names.filter((w) => !out.has(w)); return { e, code, kind, p: { an: { ...p.an, names, ver: new Set([x]) }, names }, key: setKey(names) }; });
    }
    return [{ e, code, kind, p, key: setKey(p.names) }];
  }
  const slot = (code, kind) => `${code}|${kind || ''}`;
  function index(list) {
    const m = new Map();
    for (const e of list || []) for (const r of ready(e)) { if (!r.code || !r.key) continue; const k = slot(r.code, r.kind); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
    return m;
  }
  // Même jeu déjà dans le guide : remplacé par la nouvelle ligne. Le reste ne bouge pas.
  // Deux écritures différentes du même nom dans un même texte : gardées toutes les deux (find() se tait si les prix diffèrent).
  function merge(old, add) {
    const id = (e) => { const r = ready({ ...e, k: e.k || null }); return `${e.plat}|${r[0].kind || ''}|${r.map((x) => x.key || plain(e.name)).join('/')}`; };
    const fresh = new Map(), ids = new Set();
    for (const e of add || []) { const k = id(e); ids.add(k); fresh.set(k + '|' + plain(e.name), e); }
    let updated = 0;
    const keep = (old || []).filter((e) => { const hit = ids.has(id(e)); if (hit) updated++; return !hit; });
    return { list: [...keep, ...fresh.values()], added: Math.max(0, fresh.size - updated), updated: Math.min(updated, fresh.size) };
  }
  // Nombre de jeux, de consoles / accessoires et de prix uniques par console.
  function byPlat(list) {
    const m = new Map();
    for (const e of list || []) { const g = m.get(e.plat) || { plat: e.plat, jeux: 0, autres: 0, un: 0 }; if (e.k) g.autres++; else g.jeux++; if (e.one != null && !e.k) g.un++; m.set(e.plat, g); }
    return [...m.values()].sort((a, b) => b.jeux + b.autres - a.jeux - a.autres);
  }

  // ------------------------------------------------------------ recherche
  // Meilleure entrée d'une liste, ou null au moindre doute (deux entrées aussi proches, à des prix différents).
  function pick(rows, q, val) {
    const list = [...(rows || [])], exact = list.filter((r) => r.key === q.key);
    let best = 0, hits = [];
    for (const r of exact.length || q.kind === 'c' ? exact : list) {
      const s = r.key === q.key ? 2 : same(q.p, r.p);
      if (!s || s < best) continue;
      if (s > best) { best = s; hits = []; }
      hits.push(r.e);
    }
    if (!hits.length) return null;
    return hits.every((e) => val(e) === val(hits[0])) ? hits[0] : null;
  }
  // db = { mine: index(mescotes), guide: index(guide) }. want = 'cib' | 'loose' | 'neuf'.
  // → { v, from: 'mine' | 'guide', at, name, plat, note, one, loose, cib } ou null.
  function findIn(db, name, want) {
    const l = L(), codes = plats(String(name || ''));
    if (codes.length !== 1) return null; // sans console, ou plusieurs : on ne sait pas laquelle
    const code = codes[0], cls = l.classifyCondition(name);
    if (['box_empty', 'box_only', 'damaged', 'incomplete'].includes(cls)) return null;
    const t = plain(name);
    // État écrit dans le nom : il compte plus que le réglage.
    const w = /\b(neuf|neuve|blister|scelle|scellee)\b/.test(t) && l.condOf(name) === 'neuf' ? 'neuf' : /\b(seule?|loose|vrac)\b|\bsans (sa |la )?(boite|boitier)\b/.test(t) && l.condOf(name) === 'loose' ? 'loose' : want || 'cib';
    const kind = kindOf(name, code, false), q = { kind };
    if (kind === 'c') q.key = conKey(name);
    else {
      q.p = prep(name, code); q.key = setKey(q.p.names);
      if (q.p.an.ver.size > 1) return null; // « Pokémon Soleil et Lune » : deux jeux
    }
    if (!q.key) return null;
    const rows = (ix) => ix && ix.get(slot(code, kind));
    // Tes cotes : même état seulement ; la plus récente si tu as noté deux fois le même jeu.
    const mine = new Map();
    for (const r of rows(db.mine) || []) if ((r.e.want || 'cib') === w && r.e.cote > 0) { const o = mine.get(r.key); if (!o || (r.e.at || 0) > (o.e.at || 0)) mine.set(r.key, r); }
    const m = pick(mine.values(), q, (e) => e.cote);
    if (m) return { v: m.cote, from: 'mine', at: m.at, name: m.name, plat: m.plat, want: w };
    if (w === 'neuf') return null;
    const val = (e) => (e.one != null ? e.one : e[w]);
    const g = pick(rows(db.guide), q, val);
    return g && val(g) > 0 ? { v: val(g), from: 'guide', at: g.at, name: g.name, plat: g.plat, note: g.note, one: g.one != null, loose: g.loose, cib: g.cib, want: w, k: g.k || null } : null;
  }

  // ------------------------------------------------------------ dans l'appli (lit « mescotes » et « guide », n'écrit rien)
  let raw = [], db = { mine: null, guide: null, n: 0 }, memo = new Map();
  function load() {
    const now = ['mescotes', 'guide'].map((k) => { try { return localStorage.getItem(k); } catch (_) { return null; } });
    if (now[0] === raw[0] && now[1] === raw[1] && db.mine) return db;
    const [mine, guide] = now.map((x) => { try { const v = JSON.parse(x); return Array.isArray(v) ? v.filter((e) => e && e.name) : []; } catch (_) { return []; } });
    raw = now; memo = new Map();
    return (db = { mine: index(mine), guide: index(guide.map((e) => ({ ...e, k: e.k || null }))), n: mine.length + guide.length });
  }
  function find(name, want) {
    const d = load();
    if (!d.n) return null;
    const k = `${name}\n${want || 'cib'}`;
    if (!memo.has(k)) memo.set(k, findIn(d, name, want));
    return memo.get(k);
  }
  const count = () => load().n;

  // ------------------------------------------------------------ prix affiché
  const eur = (n) => String(n % 1 ? n.toFixed(2) : n).replace('.', ',') + ' €';
  const day = (at) => { const d = new Date(at); return isNaN(d) ? '' : ` du ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const label = (h) => (h.from === 'mine' ? `ta cote${h.at ? day(h.at) : ''}` : `prix de ton guide${h.one && !h.k ? ' (un seul prix)' : ''}`);
  // Prix à toi à la place d'une cote. mine : ce prix ne vient pas des annonces (jamais enregistré comme cote, jamais pris pour la précision).
  const toEst = (h) => ({ est: h.v, basis: h.from === 'mine' ? 'cotes que tu as saisies' : 'prix de ton guide', sold: null, ask: null, flags: [label(h)], sources: 0, conf: null, confWhy: [], nAsk: 0, mine: h.from, tip: label(h) });
  // e = cote calculée, h = ton prix (ou null). Pas de cote : ton prix la remplace. Écart de 30 % et 3 € ou plus : il est signalé.
  // e n'est jamais modifiée : elle peut venir des cotes enregistrées.
  function mix(e, h) {
    if (!h || !e) return e;
    if (e.est == null) return toEst(h);
    if (!usable(h)) return e;
    const d = Math.round(Math.abs(e.est - h.v) * 100) / 100;
    if (d < 3 || d / e.est < 0.3) return e;
    const tip = `${h.from === 'mine' ? 'ta cote' : 'guide'} : ${eur(h.v)}`;
    return { ...e, flags: [...e.flags, tip], tip };
  }
  // « Mes prix d'abord » : prix pris sans chercher. Un prix unique peut être celui du jeu complet : refusé pour un jeu sans boîte.
  const usable = (h) => !!h && !(h.one && !h.k && h.want === 'loose');

  const api = { parse, build, merge, byPlat, kindOf, index, findIn, find, count, mix, toEst, usable, codeOf, plain };
  if (node) module.exports = api;
  else (root.VH = root.VH || {}).guide = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
