// Annonce prête à coller (annonce.js, v45) : titre, description honnête, prix. Articles inventés.
const path = require('path'), A0 = path.join(__dirname, '../app/assets') + '/';
const A = require(A0 + 'annonce.js'), LP = require(A0 + 'lotplan.js'), SV = require(A0 + 'sauvegarde.js');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
const T = (name, plat, want) => { const t = A.titre({ name, plat }); ok(t === want, `« ${name} »${plat ? ' [' + plat + ']' : ''} → « ${t} »${t === want ? '' : ' au lieu de « ' + want + ' »'}`); };

// 1. Titres de jeux : nom complet de la console, deux-points, jeu sans la console.
T('Mario Kart 8 Deluxe Switch', 'Switch', 'Nintendo Switch : Mario Kart 8 Deluxe');
T('mario kart deluxe 8 cartouche', 'Switch', 'Nintendo Switch : Mario Kart 8 Deluxe');
T('luigi\'s mansion 3 switch', 'Switch', 'Nintendo Switch : Luigi\'s Mansion 3');
T('fifa 14 ps3', 'PS3', 'PlayStation 3 : FIFA 14');
T('Pokémon Émeraude GBA', 'GBA', 'Game Boy Advance : Pokémon Émeraude');
T('Halo Infinite Xbox Series S', '', 'Xbox Series X|S : Halo Infinite');
T('Super Mario Galaxy (Wii)', '', 'Nintendo Wii : Super Mario Galaxy');
T('Wii Sports Resort', '', 'Nintendo Wii : Wii Sports Resort');
T('1-2-Switch', '', 'Nintendo Switch : 1-2-Switch');
T('Zelda BOTW Switch complet', '', 'Nintendo Switch : Zelda BOTW complet'); // dit par l'article, sans puce : reste dans le titre
T('Manette PS4 noire', 'PS4', 'PlayStation 4 : Manette noire');
// Console inconnue : pas inventée, seulement proposée.
T('Mario kart deluxe 8 cartouche', '', 'Mario Kart 8 Deluxe');
ok(A.consolesPossibles({ name: 'Mario kart deluxe 8 cartouche' }).join() === 'switch', 'console proposée : Switch');
ok(A.searchName({ name: 'Mario kart deluxe 8', plat: 'Switch' }) === 'Mario kart deluxe 8 Switch' && A.searchName({ name: 'FIFA 14 PS3', plat: 'PS3' }) === 'FIFA 14 PS3', 'console choisie ajoutée à la recherche de cote, jamais en double');
// Pas des jeux : le nom, rien d'autre.
T('doudoune noire taille M', '', 'Doudoune noire taille M');
T('Disque dur externe 1 To', '', 'Disque dur externe 1 To');
T('Chemise dolce vita', 'PS Vita', 'Chemise dolce vita');
T('console ps4 500 go', 'PS4', 'Console ps4 500 go');

// 2. Description honnête.
const D = (name, note) => { const it = { name, note }; return A.description([it], A.pucesDites([it]), A.FIN); };
ok(D('Mario Kart 8 Deluxe Switch') === A.FIN, 'rien de dit sur l\'état : seulement la phrase de fin');
ok(!/test|fonctionne|complet/i.test(A.FIN), 'la phrase de fin par défaut ne promet aucun état');
ok(/^Vendu sans boîte\./.test(D('Zelda Switch cartouche')), 'cartouche : « Vendu sans boîte »');
for (const n of ['pas testé', 'à tester', 'non testé', 'ne fonctionne pas', 'incomplet, notice perdue', 'complet mais sans notice', 'pas complet, notice abîmée', 'étagère 2, payé cher'])
  ok(D('Zelda Switch', n) === A.FIN, `note « ${n} » : aucune promesse, note pas recopiée`);
ok(/Testé, fonctionne très bien\./.test(D('Zelda Switch', 'testé ok')) && /Complet, avec boîte et notice\./.test(D('Zelda DS', 'complet avec notice')), 'note « testé », « complet avec notice » : repris');
ok(A.puces([{ name: 'doudoune noire' }]).length === 0 && A.puces([{ name: 'disque dur 1 to' }]).map((p) => p.id).join() === 'teste', 'puces utiles seulement : aucune pour un vêtement, « testé » pour un disque dur');

// 3. Puces : la phrase va avant la fin, s'enlève, et garde le texte écrit à la main.
let r = A.basculer('Très beau jeu.\n' + A.FIN, [], 'teste', false, A.FIN);
ok(r.txt === 'Très beau jeu.\nTesté, fonctionne très bien.\n' + A.FIN, 'puce touchée : phrase ajoutée avant la fin');
r = A.basculer(r.txt, r.on, 'complet', false, A.FIN); r = A.basculer(r.txt, r.on, 'sansboite', false, A.FIN);
ok(r.on.join() === 'teste,sansboite' && !/Complet/.test(r.txt) && /Vendu sans boîte\./.test(r.txt), 'sans boîte enlève complet');
r = A.basculer(r.txt, r.on, 'teste', false, A.FIN); r = A.basculer(r.txt, r.on, 'sansboite', false, A.FIN);
ok(r.txt === 'Très beau jeu.\n' + A.FIN, 'puces enlevées : texte de départ retrouvé');

// 4. Mini-lot.
const lot = ['just dance 2015', 'sing 4', 'wii sports', 'Pikmin 2', 'Pikmin 2'].map((name) => ({ name, plat: 'Wii', est: 4, buy: 1 }));
const tl = A.titreLot(lot), dl = A.description(lot, [], A.FIN).split('\n');
ok(/^Nintendo Wii : lot de 5 jeux \(Just Dance 2015/.test(tl) && tl.length <= 60, `titre de lot court : « ${tl} » (${tl.length})`);
ok(dl[0] === 'Lot de 5 jeux Nintendo Wii :' && dl.includes('- Just Dance 2015') && dl.includes('- 2 × Pikmin 2') && dl[dl.length - 1] === A.FIN, 'description de lot : un jeu par ligne, doublons comptés');
const mix = [{ name: 'Zelda Switch cartouche' }, { name: 'FIFA 14 PS3' }];
ok(A.titreLot(mix).startsWith('Lot de 2 jeux Switch, PS3') && /- Nintendo Switch : Zelda, sans boîte\n- PlayStation 3 : FIFA 14\n/.test(A.description(mix, A.pucesDites(mix), A.FIN)), 'consoles mélangées : console sur chaque ligne, « sans boîte » seulement où c\'est vrai');
ok(/^Lot de 2 articles/.test(A.titreLot([{ name: 'doudoune' }, { name: 'FIFA 14 PS3' }])), 'jeu + vêtement : « articles »');

// 5. Prix.
ok(A.prixAppel(20, 10) === 22 && A.prixAppel(3, 10) === 3.5 && A.prixAppel(2, 5) === 2.5 && A.prixAppel(12.4, 0) === 12.4 && A.prixAppel(null, 10) === null, 'prix d\'appel : cote + marge, arrondi, toujours au-dessus de la cote');
const R = A.reglages(null), pl = A.prix(lot, R);
ok(pl.cote === 20 && pl.base === 17 && pl.appel === 19 && pl.achat === 5, 'lot : cotes 20 €, −15 %, +10 % → 19 €, payé 5 €');
ok(A.prix([lot[0], { name: 'x', buy: 2 }], R).appel === null, 'un article sans cote : pas de prix inventé');
ok(A.reglages({ marge: 'x', fin: '', autre: 1 }).marge === 10 && A.reglages({ fin: '' }).fin === '', 'réglage abîmé ignoré, phrase vide acceptée');

// 6. Plan de revente (Lot) : même style, liste des jeux gardée.
const plan = LP.plan([['Zelda Twilight Princess Wii', 15], ['Just Dance 3 Wii', 3], ['Sing 4 Wii', 3], ['Wii Play Wii', 2]].map(([query, est]) => ({ query, plat: 'Wii', est })), 10, 'cib');
ok(plan.solo[0].title === 'Nintendo Wii : Zelda Twilight Princess' && !/complet/i.test(plan.solo[0].title), `plan : « ${plan.solo[0].title} », sans « Complet »`);
ok(/^Nintendo Wii : lot de 3 jeux/.test(plan.lots[0].title) && plan.lots[0].title.length <= 60 && plan.lots[0].games.join() === 'Just Dance 3,Sing 4,Wii Play' && /   Sing 4/.test(LP.planText(plan)), 'plan : mini-lot court, jeux listés dans le plan copié');

// 7. Phrase de fin sauvegardée et restaurée.
const mem = (o) => { const m = new Map(Object.entries(o).map(([k, v]) => [k, JSON.stringify(v)])); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const s2 = mem({}); SV.restore(s2, SV.make(mem({ stock: [], annonce: { fin: 'Remise en main propre à Paris.', marge: 15 } })));
ok(JSON.parse(s2.getItem('annonce')).fin === 'Remise en main propre à Paris.', 'réglages d\'annonce dans la sauvegarde');

console.log(fails ? `${fails} échec(s)` : 'tout est bon');
process.exit(fails ? 1 : 0);
