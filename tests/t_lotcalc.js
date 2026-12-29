// Lot (v45), fonctions pures : langue de la boîte et quantités lues dans la liste, prix final d'une ligne, achat max réglable,
// jeux qui font la valeur, copies, derniers lots, sauvegarde.
const path = require('path'); const A = path.join(__dirname, '../app/assets') + '/';
const C = require(A + 'lotcalc.js'), L = require(A + 'lot.js'), LP = require(A + 'lotplan.js'), SV = require(A + 'sauvegarde.js');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m} → ${JSON.stringify(a)}${JSON.stringify(a) === JSON.stringify(b) ? '' : ' au lieu de ' + JSON.stringify(b)}`);

// 1. Boîte étrangère : mot enlevé de la recherche, ligne marquée.
for (const [s, t] of [['Mario Kart 7 3DS allemand', 'Mario Kart 7 3DS'], ['Mario Kart 7 3DS (DE)', 'Mario Kart 7 3DS'], ['Mario Kart 7 (DE) 3DS complet', 'Mario Kart 7 3DS complet'],
  ['Mario Kart 7 3DS version anglaise', 'Mario Kart 7 3DS'], ['Mario Kart 7 3DS import', 'Mario Kart 7 3DS'], ['Mario Kart 7 italien 3DS', 'Mario Kart 7 3DS'], ['Mario Kart 7 3DS DE', 'Mario Kart 7 3DS'],
  ['Mario Kart 7 3DS version DE', 'Mario Kart 7 3DS'], ['Mario Kart 7 3DS, UK', 'Mario Kart 7 3DS'], ['Wii Sports import', 'Wii Sports'], ['Zelda PS2 (import US)', 'Zelda PS2'],
  ['Professeur Layton et l\'étrange village DS allemand', 'Professeur Layton et l\'étrange village DS'], ['Mario Kart 7 3DS (boîte étrangère)', 'Mario Kart 7 3DS']]) {
  const r = C.readBox(s); ok(r.box === true && r.text === t, `« ${s} » → « ${r.text} », étrangère : ${r.box}`);
}
// Faux positifs : la ligne ne change pas.
for (const s of ['Allemagne 2006 PS2', 'Coupe du monde Allemagne 2006 PS2', 'Professeur Layton et l\'étrange village DS', 'Englisch macht Spass DS', 'The Last of Us PS4', 'PS4 The Last of Us', 'Among Us Switch',
  'Import Tuner Challenge Xbox 360', 'The Italian Job PS2', 'Anglais facile DS', 'J\'apprends l\'anglais DS', 'My English Coach DS', 'Nintendogs Berger Allemand DS', 'Pokémon Version Or DS', 'English DS',
  'MARIO KART 7 3DS EN BOITE', 'MARIO KART 7 3DS EN TBE', 'De Blob Wii', 'Mario Kart 7 3DS']) {
  const r = C.readBox(s); ok(r.box === null && r.text === s, `« ${s} » : rien de changé`);
}
eq(C.readBox('Mario Kart 7 3DS version française').box, false, '« version française » : boîte française, même dans un lot étranger');
const gb = C.readBox('Pokémon Rouge Game Boy boîte allemande');
ok(gb.box && L.wantFor(gb.text, 'cib') === 'cib', `Game Boy « boîte allemande » : reste coté avec sa boîte (« ${gb.text} »)`);

// 2. Quantités et doublons.
eq(['2x Mario Kart Wii', 'x3 Wii Sports', '3 x Mario Kart Wii', '- 2x Zelda Wii', 'Mario Kart Wii x2', 'Mario Kart Wii (x2)'].map((s) => C.readQty(s).qty), [2, 3, 3, 2, 2, 2], 'quantités lues');
eq(['2 Mario Kart Wii', 'X2 Wolverine\'s Revenge PS2', '4x4 Evolution PS2', 'Mega Man X4 PS1', 'SNES Mega Man X2', '007 Nightfire PS2'].map((s) => C.readQty(s).qty), [1, 1, 1, 1, 1, 1], 'pas de quantité inventée');
eq(C.readLines('Mario Kart 7 3DS\nmario kart 7 3ds\n2x Mario Kart 7 3DS\nMario Kart 7 3DS allemand\n\n1. Zelda Wii').map((l) => [l.query, l.qty, l.box]),
  [['Mario Kart 7 3DS', 4, null], ['Mario Kart 7 3DS', 1, true], ['Zelda Wii', 1, null]], 'même jeu regroupé, version étrangère à part');

// 3. Prix final.
const e = Object.freeze({ est: 25, flags: [] });
eq([C.price(e, { want: 'cib' }).est, C.price(e, { want: 'cib', foreign: true, cut: 20 }).est, C.price(e, { want: 'loose', foreign: true, cut: 20 }).est, C.price(e, { want: 'cib', foreign: true, cut: 20, acc: true }).est], [25, 20, 25, 25], 'décote de 20 %, sauf sans boîte ou accessoire');
const h = C.price(e, { want: 'cib', foreign: true, cut: 20, hand: 12.5 });
ok(h.est === 12.5 && h.hand && h.cut === 0 && h.auto === 20 && h.app === 25, 'prix à la main : il gagne, sans décote en plus, et le prix de l\'appli reste connu');
eq([C.price(null, { hand: 8 }).est, C.price(null, { foreign: true, want: 'cib', cut: 20 }).est, C.price({ est: 0.5 }, { foreign: true, want: 'cib', cut: 50 }).est], [8, null, 0.5], 'jeu sans cote');
eq([C.cutOf('0'), C.cutOf('35 %'), C.cutOf(''), C.cutOf('200')], [0, 35, 20, 20], 'décote réglable');

// 4. Achat max.
const ests = [30, 20, 10, 3, 2, null];
eq(L.totals(ests, 20), L.totals(ests, 20, 0.4), 'achat max : 40 % par défaut');
eq([0.3, 0.4, 0.5].map((r) => [L.totals(ests, 20, r).maxBuy, L.totals(ests, 20, r).nego]), [[18, 13], [25, 18], [31, 23]], '30 / 40 / 50 %, l\'offre de départ suit');

// 5. Jeux qui font la valeur et message au vendeur.
const R = (list) => list.map(([q, est, qty]) => ({ query: q, est, qty: qty || 1 }));
const lot = R([['Zelda 3DS', 30], ['Mario Kart 7 3DS', 20], ['Pokémon X 3DS', 20], ['Sing 3DS', 4], ['Cars 3DS', 4], ['Igor 3DS', 4], ['Bratz 3DS', 3], ['Truc 3DS', null]]);
const t = C.top(lot);
ok(t.big && t.list.length === 3 && t.pct === 82, `3 jeux font ${t.pct} % de la valeur`);
ok(!C.top(R([['A Wii', 5], ['B Wii', 5], ['C Wii', 5], ['D Wii', 5], ['E Wii', 5]])).big && !C.top([]).list.length, 'valeur bien répartie, ou lot vide : pas de phrase');
const m = C.checkText(t.list, false);
ok(/- Zelda 3DS\n- Mario Kart 7 3DS/.test(m) && /La cartouche est-elle bien dans chaque boîte/.test(m) && /langue/.test(m) && /état/.test(m), 'message : cartouche, langue, état');
ok(/Le disque est-il bien dans la boîte/.test(C.checkText(R([['Mario Kart Wii', 30]]), false)) && !/boîte/.test(C.checkText(R([['Pokémon Rouge Game Boy', 30]]), true)), 'message adapté aux disques et aux jeux sans boîte');

// 6. Copies : la liste copiée est relue pareil.
eq(['Mario Kart 7 3DS', 'DS Pokémon Platine', 'Mario Kart Wii', 'Nintendo 3DS Mario'].map((q) => C.lineName({ query: q })), ['Mario Kart 7 3DS', 'Pokémon Platine DS', 'Mario Kart Wii', 'Mario 3DS'], 'console à la fin');
const rows = [{ query: 'Mario Kart 7 3DS', est: 12, qty: 2, foreign: true }, { query: 'Zelda Wii', est: null, qty: 1 }];
eq(C.listText(rows), '2x Mario Kart 7 3DS (boîte étrangère)\nZelda Wii', 'liste sans prix');
eq(C.readLines(C.listText(rows)).map((l) => [l.query, l.qty, l.box]), [['Mario Kart 7 3DS', 2, true], ['Zelda Wii', 1, null]], 'liste recollée');
eq(C.priceText(rows, { sum: 24, maxBuy: 9 }), '2x Mario Kart 7 3DS (boîte étrangère) : 12 € pièce\nZelda Wii : pas de prix\n\nTotal : 24 €\nAchat max : 9 €', 'liste + prix');

// 7. Plan : la boîte étrangère est dite dans le titre.
const p = LP.plan([{ query: 'Zelda 3DS', plat: '3DS', est: 20, foreign: true }, { query: 'Cars 3DS', plat: '3DS', est: 4, foreign: true }, { query: 'Igor 3DS', plat: '3DS', est: 4 }], 5, 'cib');
ok(/\(boîte étrangère\)$/.test(p.solo[0].title) && /\(dont 1 en boîte étrangère\)$/.test(p.lots[0].title), `titres : « ${p.solo[0].title} », « ${p.lots[0].title} »`);

// 8. Derniers lots : 10 au plus, le même lot est mis à jour.
const H = (id, ...q) => ({ id, at: +id.slice(1), g: q.map((x) => ({ q: x, n: 1 })) });
let hl = [];
for (let i = 1; i <= 12; i++) hl = C.histPut(hl, H('l' + i, 'Jeu ' + i + ' Wii')).list;
ok(hl.length === 10 && hl[0].id === 'l12' && hl[9].id === 'l3', '10 lots gardés, les plus récents');
const again = C.histPut(hl, H('l99', 'jeu 5 wii'));
ok(again.id === 'l5' && again.list.length === 10 && again.list[0].id === 'l5', 'même liste : lot mis à jour, pas de doublon');

// 9. Mes cotes : pas de doublon.
const key = (n, pl, w) => n.toLowerCase() + w;
const u = C.upsertMine([{ id: 'a', name: 'Zelda Wii', want: 'cib', cote: 10, at: 1 }], { id: 'b', name: 'zelda wii', want: 'cib', cote: 15, at: 2 }, key);
ok(u.list.length === 1 && u.list[0].id === 'a' && u.list[0].cote === 15 && !u.added, 'cote déjà là : mise à jour');
ok(C.upsertMine(u.list, { id: 'c', name: 'Zelda Wii', want: 'loose', cote: 5, at: 3 }, key).list.length === 2, 'autre état : cote ajoutée');

// 10. Sauvegarde.
const box = (o) => { const mm = new Map(Object.entries(o).map(([k, v]) => [k, JSON.stringify(v)])); return { getItem: (k) => (mm.has(k) ? mm.get(k) : null), setItem: (k, v) => mm.set(k, v) }; };
const txt = SV.make(box({ stock: [], mescotes: [], lotHist: [H('l1', 'A Wii'), H('l2', 'B Wii')], lotCut: 30, lotRate: 50 }));
const to = box({ lotHist: [H('l2', 'B Wii'), H('l3', 'C Wii')] });
SV.restore(to, txt);
eq([JSON.parse(to.getItem('lotHist')).map((x) => x.id), to.getItem('lotCut'), to.getItem('lotRate')], [['l3', 'l2', 'l1'], '30', '50'], 'derniers lots et réglages restaurés sans doublon');

console.log(fails ? `${fails} échec(s)` : 'tout est bon');
process.exit(fails ? 1 : 0);
