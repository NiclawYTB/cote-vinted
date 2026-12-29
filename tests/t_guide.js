// v45 : « Mes prix » (guide collé + cotes à la main) dans Lot et Prix. Jeux et prix inventés, aucune requête réseau.
const path = require('path'), fs = require('fs'), A = path.join(__dirname, '../app/assets') + '/';
const G = require(A + 'guide.js'), SV = require(A + 'sauvegarde.js'), GC = require(A + 'gamecalib.js');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
const same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}${JSON.stringify(a) === JSON.stringify(b) ? '' : ` : ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`}`);

// Texte au format du guide : une cellule par ligne, console en pied de page.
const HEAD = ['JEUX/CONSOLES', 'PRIX CARTOUCHE', 'PRIX COMPLET', 'VALEUR D’ACHAT'];
const foot = (con, n) => ['A', `PRIX DES JEUX · ${con}`, 'GUIDE AVANCÉ', "L'achat-revente inventée  ·  Guide de test", String(n)];
const page = (rows, con, n) => [...HEAD, ...rows.flat(), ...(con ? foot(con, n) : [])].join('\n\n') + '\n\n\f\n\n\n';
const P3 = [['YOSHI’S WOOLLY WORLD ', '11.00€', '21.00€', 'MOYEN'], ['MARIO KART 7', '9,50€', '16,00€', 'BIEN'], ['INAZUMA ELEVEN GO\nOMBRE', '31.00€', '41.00€', 'PARFAIT'],
  ['RESIDENT EVIL THE MERCENARIES', '8.00€', '13.00€', 'MEDIOCRE'], ['BRAVELY DEFAULT', '22.00€', 'BIEN'], ['THE LEGEND OF ZELDA MAJORA’S MASK 3D', '18.00€', '29.00€', 'BIEN'],
  ['NES SUPER MARIO BROS 2', '7.00€', '12.00€', 'BIEN']];
const P3b = [['3DS XL', '91.00€', '131.00€', 'PARFAIT'], ['3DS', '71.00€', '101.00€', 'BIEN'], ['3DS XL ZELDA MAJORA’S MASK', '211.00€', '311.00€', 'PARFAIT'], ['CHARGEUR', '5.50€', 'BIEN'], ['FIRE EMBLEM ECHOES', '-', '37.00€', 'BIEN']];
const P4 = [['FINAL FANTASY VII REMAKE', '12.00€', '17.00€', 'BIEN'], ['FIFA 14', '1.00€', '2.00€', 'MEDIOCRE'], ['POKEMON', '1200€', '9999€', 'BIEN']];
const txt = page(P3, '3DS', 41) + page(P3b, '3DS', 42) + page(P4.slice(0, 2), 'PS4', 43) + page([['BLOODBORNE', '8.00€', '14.00€', 'BIEN']]);
const r = G.parse(txt), b = G.build(r, {}, 1000), E = (n) => b.entries.find((e) => e.name === n);

// 1. Lecture
same([b.entries.length, b.missing, r.bad.length], [15, 0, 0], 'guide : 15 prix lus, en-têtes, pieds de page et numéros ignorés');
same(E('MARIO KART 7'), { name: 'MARIO KART 7', plat: '3DS', loose: 9.5, cib: 16, note: 'Bien', at: 1000 }, 'deux prix, virgule, note, console du pied de page');
ok(E('INAZUMA ELEVEN GO OMBRE').cib === 41, 'nom sur deux lignes recollé');
ok(E('BRAVELY DEFAULT').one === 22 && E('BRAVELY DEFAULT').cib === null && E('BRAVELY DEFAULT').loose === null, 'un seul prix : gardé comme tel');
ok(E('FIRE EMBLEM ECHOES').cib === 37 && E('FIRE EMBLEM ECHOES').loose === null && E('FIRE EMBLEM ECHOES').one === undefined, 'case « - » : l\'autre prix garde sa colonne');
ok(E('3DS XL').k === 'c' && E('3DS XL ZELDA MAJORA’S MASK').k === 'c' && E('CHARGEUR').k === 'a' && !E('NES SUPER MARIO BROS 2').k, 'consoles et accessoires reconnus, pas pris pour des jeux');
ok(E('BLOODBORNE').plat === 'PS4' && r.ask.length === 1 && r.ask[0].guess && r.ask[0].plat === 'PS4', 'dernière page sans pied : console d\'avant, à confirmer');
ok(G.build(r, { [r.ask[0].id]: 'PS3' }).entries.find((e) => e.name === 'BLOODBORNE').plat === 'PS3', 'console corrigée avant d\'enregistrer');
same(G.build(G.parse(txt.replace(/\n+/g, '\n')), {}, 1000).entries, b.entries, 'mêmes prix sans les lignes vides');
same(G.build(G.parse(txt.replace(/\n/g, '\r\n').replace(/ /g, '\u00a0')), {}, 1000).entries, b.entries, 'mêmes prix avec des espaces spéciaux');
ok(G.parse(page(P4.slice(2), 'GBA', 1)).rows.length === 0 && G.parse(page(P4.slice(2), 'GBA', 1)).bad.length === 1, 'prix absurde : montré comme non compris');
ok(G.parse('JEUX/CONSOLES\n\nTETRIS\n\n1.00€\n\n2.00€\n\nLigne bizarre 12 €€\n\nPRIX DES JEUX · GBA').rows.length === 1, 'ligne illisible après un jeu complet : le jeu est gardé');
ok(/JEU SANS PRIX/.test(G.parse(page([['JEU SANS PRIX'], P3[1]], '3DS', 1)).bad.join()), 'jeu sans prix : montré, pas collé au suivant');
ok(G.parse(page([['TETRIS', 'KIRBY', '5.00€', '6.00€', '7.00€', '8.00€', 'BIEN', 'BIEN']], 'GBA', 1)).rows.length === 0, 'colonnes mélangées : rien n\'est inventé');
ok(G.parse(page([['1942', '4.00€', '6.00€', 'BIEN']], 'NES', 7)).rows[0].name === '1942', 'jeu au nom en chiffres : pas un numéro de page');
const mid = G.build(G.parse(page([P3[0]], '3DS', 1) + page([P3[1]]) + page([P3[3]], 'Wii', 3)), {});
ok(mid.missing === 1, 'page du milieu sans console entre deux consoles : demandée');
const simple = (t) => G.build(G.parse(t), {}, 1).entries.map((e) => [e.name, e.plat, e.loose, e.cib, e.one ?? null]);
same(simple('Mario Kart 7 ; 3DS ; 12\nFIFA 14 PS3 5 €\nWii Party Wii 6€ / 9€'), [['Mario Kart 7', '3DS', null, null, 12], ['FIFA 14 PS3', 'PS3', null, null, 5], ['Wii Party Wii', 'Wii', 6, 9, null]], 'formats simples : « ; », « Nom console prix », deux prix');
same(simple('Nom\tConsole\tPrix complet\tPrix cartouche\nMario Kart 7\t3DS\t15\t10\n'), [['Mario Kart 7', '3DS', 10, 15, null]], 'tableau collé : colonnes suivies d\'après leurs titres');
const noCon = G.parse('Kirby 14 €\nTetris 3 €');
ok(noCon.ask.length === 1 && G.build(noCon, {}).missing === 2 && G.build(noCon, { [noCon.ask[0].id]: 'GBA' }).entries.length === 2, 'console absente : demandée une fois pour toutes les lignes');

// 2. Nouvel import
const m1 = G.merge(b.entries, G.build(G.parse(page([['MARIO KART 7', '10.00€', '18.00€', 'BIEN'], ['KIRBY TRIPLE DELUXE', '9.00€', '15.00€', 'BIEN']], '3DS', 1)), {}, 2000).entries);
ok(m1.list.length === 16 && m1.added === 1 && m1.updated === 1 && m1.list.find((e) => e.name === 'MARIO KART 7').cib === 18, 'nouvel import : le jeu est mis à jour, le reste reste');

// 3. Recherche : jamais un autre jeu
const db = (mine, list) => ({ mine: G.index(mine), guide: G.index((list || b.entries).map((e) => ({ ...e, k: e.k || null }))) });
const D = db([]), F = (q, w, d) => { const h = G.findIn(d || D, q, w || 'cib'); return h && h.v; };
for (const [q, v, w] of [['Yoshi\'s Woolly World 3DS', 21], ['yoshis woolly world 3ds', 21], ['Poochy & Yoshi\'s Woolly World Nintendo 3DS', 21], ['3DS Mario Kart 7', 16], ['Mario Kart 7 3DS sans boîte', 9.5], ['Mario Kart 7 3DS', 9.5, 'loose'],
  ['Inazuma Eleven GO : Ombre 3DS', 41], ['Zelda Majora\'s Mask 3DS', 29], ['Majora\'s Mask 3D 3DS', 29], ['Resident Evil: The Mercenaries 3D 3DS', 13], ['New Super Mario Bros. 2 3DS', 12], ['Fire Emblem Echoes : Shadows of Valentia 3DS', 37],
  ['Final Fantasy 7 Remake PS4', 17], ['Console Nintendo 3DS XL', 131], ['Chargeur 3DS', 5.5], ['Bravely Default 3DS', 22]]) ok(F(q, w) === v, `trouvé : ${q} → ${v} € (${F(q, w)})`);
for (const [q, w] of [['Yoshi\'s New Island 3DS'], ['Mario Kart 8 3DS'], ['Mario Kart 7 Switch'], ['Mario Kart 7'], ['Inazuma Eleven GO Lumière 3DS'], ['Inazuma Eleven GO 3DS'], ['Resident Evil Revelations 3DS'], ['Resident Evil 3DS'], ['Super Mario Bros 2 NES'],
  ['Bravely Second 3DS'], ['Fire Emblem Awakening 3DS'], ['FIFA 15 PS4'], ['Final Fantasy XV PS4'], ['Mario Kart 7 3DS', 'neuf'], ['Boîte vide Mario Kart 7 3DS'], ['Mario Kart 7 3DS HS'], ['3DS XL bleue'], ['New 3DS XL'], ['Manette 3DS'], ['Mario Kart 7 et Bravely Default 3DS'], ['Zelda 3DS'], ['Mario Kart 7 collector 3DS']]) ok(F(q, w) === null, `rien plutôt qu'un autre jeu : ${q}${w ? ` (${w})` : ''}`);
const amb = db([], [{ name: 'KIRBY LAND', plat: 'GBA', loose: 1, cib: 9 }, { name: 'Kirby’s Land', plat: 'GBA', loose: 1, cib: 19 }]);
ok(F('Kirby Land GBA', 'cib', amb) === null && F('Kirby Land GBA', 'loose', amb) === 1, 'deux entrées à des prix différents : rien ; au même prix : ce prix');
const pk = db([], [{ name: 'POKEMON X / Y', plat: '3DS', loose: 14, cib: 24 }]);
ok(F('Pokémon X 3DS', 'cib', pk) === 24 && F('Pokémon Version Y 3DS', 'cib', pk) === 24 && F('Pokémon Soleil 3DS', 'cib', pk) === null && F('Pokémon X et Pokémon Y 3DS', 'cib', pk) === null, '« Pokémon X / Y » : l\'un ou l\'autre, jamais un troisième ni les deux');
const mine = db([{ id: 'a', name: 'Mario Kart 7', plat: '3DS', want: 'cib', cote: 19, at: 1 }, { id: 'b', name: 'mario kart 7', plat: '3DS', want: 'cib', cote: 20, at: 2 }]);
ok(F('Mario Kart 7 3DS', 'cib', mine) === 20 && F('Mario Kart 7 3DS', 'loose', mine) === 9.5, 'ta cote passe avant le guide, pour son état seulement');
// Tout le catalogue de l'appli comme guide : chaque jeu retiré ne doit pas en trouver un autre.
globalThis.VH = globalThis.VH || {}; const mod = require(A + 'catalog.js'), CAT = mod.consoles ? mod : globalThis.VH.catalog, L = require(A + 'lot.js');
const cat = CAT.consoles.flatMap((c) => c.games.map((g, i) => { const p = L.platformOf(g.q)[0] || L.platformOf(c.name)[0]; return p ? { name: g.name, plat: L.PLAT_NAME[p], loose: i + 1, cib: i + 1 } : null; })).filter(Boolean);
const wrong = cat.filter((g) => F(`${g.name} ${g.plat}`, 'cib', db([], cat.filter((x) => x !== g))) !== null);
ok(cat.length > 50 && !wrong.length, `catalogue (${cat.length} jeux) : aucun jeu absent pris pour un autre ${wrong.map((g) => g.name)}`);

// 4. Mélange avec la cote calculée, sauvegarde, précision
const e = (est) => ({ est, flags: [], basis: 'annonces' }), h = G.findIn(D, 'Mario Kart 7 3DS', 'cib'), base = e(30);
ok(G.mix(e(null), h).est === 16 && /prix de ton guide/.test(G.mix(e(null), h).flags.join()), 'pas de cote : prix du guide, avec sa mention');
ok(G.mix(base, h).est === 30 && /guide : 16 €/.test(G.mix(base, h).flags.join()) && !base.flags.length, 'gros écart signalé, cote gardée et pas modifiée sur place');
ok(!G.mix(e(17), h).flags.length && !G.mix({ ...e(4) }, { ...h, v: 2 }).flags.length, 'petit écart (moins de 30 % ou de 3 €) : rien');
ok(!G.usable(G.findIn(D, 'Bravely Default 3DS', 'loose')) && G.usable(G.findIn(D, 'Bravely Default 3DS', 'cib')), 'prix unique : pas pris d\'office pour un jeu sans boîte');
const fake = (o) => ({ d: { ...o }, getItem(k) { return k in this.d ? this.d[k] : null; }, setItem(k, v) { this.d[k] = v; } });
const s1 = fake({ guide: JSON.stringify(b.entries), mesprix: 'true' }), s2 = fake({ guide: JSON.stringify([{ ...E('FIFA 14'), cib: 3, at: 5000 }]) });
const back = SV.restore(s2, SV.make(s1)), g2 = JSON.parse(s2.d.guide);
ok(back.guide === 14 && g2.length === 15 && g2.find((x) => x.name === 'FIFA 14').cib === 3 && s2.d.mesprix === 'true', 'sauvegarde : guide et réglage repris, le prix le plus récent gagne');
const s3 = fake({ guide: JSON.stringify(b.entries) }); SV.restore(s3, JSON.stringify({ cote: 1, stock: [], mescotes: [], flash: {}, reglages: {} }));
ok(s3.d.guide === JSON.stringify(b.entries) && !('guide' in JSON.parse(SV.make(fake({})))), 'ancienne sauvegarde sans guide : acceptée, le guide reste');
const sale = { id: '1', name: 'Mario Kart 7 3DS', plat: '3DS', est: 16, sold: { price: 8, at: '2026-12-01', where: 'Vinted' } };
ok(GC.observations([sale], []).length === 1 && GC.observations([{ ...sale, mine: 1 }], []).length === 0, 'un prix du guide ne compte pas dans la précision des cotes');

// 5. Dans l'appli
const { JSDOM } = require('jsdom');
const html = fs.readFileSync(A + 'index.html', 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => fs.readFileSync(A + m[1], 'utf8'));
const w = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ''), { runScripts: 'outside-only', url: 'https://localhost/', storageQuota: 5000000 }).window, errors = [];
w.addEventListener('error', (x) => errors.push(String(x.error))); w.scrollTo = () => {};
const calls = []; let id = 1, down = false;
const PRICE = { 'mario kart 7 3ds': 40, 'yoshi\'s woolly world 3ds': 21 }; // les autres : aucune annonce
w.Native = {
  vinted: (rid, url) => {
    const q = decodeURIComponent((/search_text=([^&]*)/.exec(url) || [])[1] || '').replace(/\+/g, ' '); calls.push(q);
    const p = PRICE[q.toLowerCase()], items = p ? Array.from({ length: 8 }, (_, k) => ({ id: id++, title: `${q} complet`, price: { amount: String(p + (k % 3) - 1) }, status: 'Très bon état', url: '/items/' + id })) : [];
    setTimeout(() => w.NativeCb(rid, JSON.stringify(down ? { status: 403 } : { status: 200, body: JSON.stringify({ items }) })), 5);
  },
  page: (rid, tab, url) => { calls.push(url); setTimeout(() => w.NativeCb(rid, JSON.stringify(down ? { status: 0, why: 'bloqué' } : { status: 200, url, html: '<html></html>' })), 5); },
  show: () => {},
};
w.localStorage.setItem('mescotes', JSON.stringify([{ id: 'm1', name: 'Bravely Second', plat: '3DS', want: 'cib', cote: 26, at: new Date(2026, 11, 12).getTime() }]));
const keep = w.localStorage.getItem('mescotes');
scripts.forEach((c) => w.eval(c));
const $ = (x) => w.document.getElementById(x), T = (x) => $(x).textContent.replace(/\s+/g, ' '), wait = (ms) => new Promise((f) => setTimeout(f, ms));
const until = async (f, ms = 60000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (f()) return true; } catch (_) {} await wait(50); } return false; };
const click = (el) => el.dispatchEvent(new w.Event('click', { bubbles: true }));
const g = (a) => click($('cm').querySelector(`[data-g="${a}"]`)), paste = (t) => { $('gtext').value = t; $('gtext').dispatchEvent(new w.Event('input', { bubbles: true })); g('read'); };
const lot = async (names, stop) => { w.document.querySelector('[data-mode="lot"]').click(); $('lq').value = names.join('\n'); $('lgo').click(); await until(() => !$('lgo').disabled); await wait(50); };
const line = (re) => { const tr = [...$('lm').querySelectorAll('tr[data-i]')].find((x) => re.test(x.textContent)); return tr ? tr.textContent.replace(/\s+/g, ' ') : ''; };
(async () => {
  // Import
  w.document.querySelector('[data-mode="cat"]').click(); w.VH.catalogUI.open('saved');
  paste('bonjour'); ok(/Aucun prix trouvé/.test(T('cm')), 'texte sans prix : message');
  paste(txt + '\nMA NOTE PERSO À MOI\n');
  ok(/15 prix lus/.test(T('cm')) && /3DS \+ 4 consoles ou accessoires8 jeux/.test(T('cm')) && /1 ligne non comprise/.test(T('cm')) && /MA NOTE PERSO/.test(T('cm')), 'aperçu : jeux par console, lignes non comprises');
  ok(w.localStorage.getItem('guide') === null, 'rien d\'enregistré avant « Enregistrer »');
  const sel = $('cm').querySelector('[data-gsel]'); sel.value = ''; sel.dispatchEvent(new w.Event('change', { bubbles: true }));
  g('save');
  ok(JSON.parse(w.localStorage.getItem('guide') || '[]').length === 15, 'guide enregistré sous « guide »');
  ok(w.localStorage.getItem('mescotes') === keep, '« mescotes » intact');
  $('gq').value = 'woolly'; $('gq').dispatchEvent(new w.Event('input', { bubbles: true }));
  ok(/YOSHI’S WOOLLY WORLD/.test(T('glist')) && !/MARIO KART/.test(T('glist')), 'recherche dans le guide');

  // Lot : prix à la place du « — », écart signalé, totaux
  await lot(['Mario Kart 7 3DS', 'Yoshi\'s Woolly World 3DS', 'Final Fantasy VII Remake PS4', 'Bravely Second 3DS', 'Jeu Inconnu PS4']);
  ok(/guide : 16 €/.test(line(/Mario Kart 7/)) && !/guide/.test(line(/Yoshi/)), 'Lot : écart signalé sur la ligne, rien si les prix sont proches');
  ok(/prix de ton guide.*17 €/.test(line(/Final Fantasy/)) && /ta cote du 12\/12.*26 €/.test(line(/Bravely/)), 'Lot : prix du guide et ta cote à la place du « — »');
  ok(/—\s*$/.test(line(/Inconnu/)) && /1 sans prix/.test(T('lm')), 'Lot : jeu introuvable toujours sans prix, les autres comptent dans le total');
  await wait(2200); w.VH.cotes.flush();
  const saved = JSON.parse(w.localStorage.getItem('cotes') || '{}');
  ok(Object.keys(saved).length === 2 && !JSON.stringify(saved).includes('guide'), 'cotes enregistrées : seulement celles des annonces, sans mention du guide');
  click($('lstock')); await wait(50);
  const stock = JSON.parse(w.localStorage.getItem('stock'));
  ok(stock.find((i) => /Final/.test(i.name)).mine === 1 && !('mine' in stock.find((i) => /Yoshi/.test(i.name))), 'stock : les prix du guide sont marqués, pas les cotes calculées');

  // « Mes prix d'abord »
  ok(!$('lfirst').checked, 'interrupteur désactivé par défaut');
  $('lfirst').checked = true; $('lfirst').dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(w.localStorage.getItem('mesprix') === 'true', 'réglage mémorisé');
  const n0 = calls.length; await lot(['Mario Kart 7 3DS', 'Bravely Second 3DS', '3DS XL', 'Tetris Axis 3DS']);
  const now = calls.slice(n0).map((x) => decodeURIComponent(String(x)).toLowerCase());
  ok(now.length === 5 && now.every((x) => /tetris/.test(x)), `aucun site interrogé pour les jeux trouvés dans tes prix (${now.length} requêtes pour Tetris)`);
  ok(/16 €/.test(line(/Mario Kart 7/)) && /131 €/.test(line(/3DS XL/)) && /3 jeux sans recherche/.test(T('lfirstn')), 'prix pris dans le guide, nombre annoncé');
  w.VH.cotes.flush(); ok(!JSON.stringify(w.localStorage.getItem('cotes')).includes('3DS XL'), 'rien écrit dans les cotes calculées');

  // Prix, sites bloqués
  down = true;
  w.document.querySelector('[data-mode="one"]').click();
  $('q').value = 'Resident Evil The Mercenaries 3DS'; $('f').dispatchEvent(new w.Event('submit', { cancelable: true })); await until(() => /13 €/.test(T('m')));
  ok(/13 €/.test(T('m')) && /Prix de ton guide/.test(T('m')) && !/Prix fiable/.test(T('m')), 'Prix : sites bloqués, prix du guide avec sa mention');
  ok(!Object.keys(w.localStorage).some((k) => /^(ch|gh)/.test(k) && /mercenaries/.test(k + w.localStorage.getItem(k)) && /13/.test(w.localStorage.getItem(k))), 'Prix : le guide n\'entre pas dans l\'historique');
  down = false;

  // Grande échelle : 1 500 lignes, lot de 40
  const W1 = 'ruby amber cobalt violet marble copper silent hidden bright golden frozen crimson'.split(' '), W2 = 'castle harbor canyon temple valley forest bridge tower island desert'.split(' ');
  const N = Array.from({ length: 1500 }, (_, i) => `${W1[i % 12]} ${W2[Math.floor(i / 12) % 10]} quest ${100 + Math.floor(i / 120)}`.toUpperCase());
  let big = ''; for (let i = 0; i < 1500; i += 10) big += page(N.slice(i, i + 10).map((n, k) => [n, `${5 + (i + k) % 40}.00€`, `${50 + (i + k) % 40}.00€`, 'BIEN']), i < 750 ? 'WII' : 'PS2', i);
  w.document.querySelector('[data-mode="cat"]').click(); w.VH.catalogUI.open('saved');
  let t0 = Date.now(); paste(big); const tRead = Date.now() - t0; ok(/1500 prix lus/.test(T('cm')), 'grand guide lu en entier');
  t0 = Date.now(); g('save'); const tSave = Date.now() - t0;
  ok(JSON.parse(w.localStorage.getItem('guide')).length === 1515 && tRead < 3000 && tSave < 3000, `1 500 lignes : lues en ${tRead} ms, enregistrées en ${tSave} ms, l'ancien guide est gardé`);
  const n1 = calls.length; t0 = Date.now(); await lot(N.slice(0, 40).map((x) => `${x} Wii`)); const tLot = Date.now() - t0;
  ok(calls.length === n1 && tLot < 3000 && /40 jeux sans recherche/.test(T('lfirstn')), `lot de 40 jeux : ${tLot} ms, ${calls.length - n1} requête`);

  // Mémoire pleine
  const before = w.localStorage.getItem('guide'), st0 = w.localStorage.getItem('stock');
  let size = 1000000; while (size > 500) { try { w.localStorage.setItem('plein' + size, (w.localStorage.getItem('plein' + size) || '') + 'x'.repeat(size)); } catch (_) { size = Math.floor(size / 2); } }
  w.document.querySelector('[data-mode="cat"]').click(); w.VH.catalogUI.open('saved');
  paste(big.replace(/QUEST/g, 'SAGA')); g('save');
  ok(/Mémoire du téléphone pleine/.test(T('cm')) && $('cm').querySelector('[data-g="save"]'), 'mémoire pleine : message clair, aperçu gardé');
  ok(w.localStorage.getItem('guide') === before && w.localStorage.getItem('stock') === st0 && w.localStorage.getItem('mescotes') === keep, 'mémoire pleine : rien de perdu');
  // Suppression
  g('cancel'); g('del'); ok(w.localStorage.getItem('guide') === before && /Confirmer/.test(T('cm')), 'suppression : confirmation demandée');
  g('del'); ok(w.localStorage.getItem('guide') === null && w.localStorage.getItem('mescotes') === keep, 'guide supprimé, tes cotes restent');
  console.log('erreurs', errors); ok(!errors.length, 'aucune erreur JS');
  console.log(fails ? `${fails} échec(s)` : 'tout est bon');
  process.exit(fails ? 1 : 0);
})();
