// Cote jeux face au marché : vraies annonces Leboncoin relevées entre septembre et décembre 2026 (prix demandés, pas des ventes).
// Aucune requête réseau.
const L = require('../app/assets/lot.js');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
const ads = (rows) => rows.map(([title, ...prices]) => prices.map((price) => ({ title, price, cond: 'Très bon état' }))).flat();
const est = (q, items, want) => L.estimateWant(q, { lbc: items }, want).e.est;

// 1. Console à boîte en carton : une annonce sans précision est la cartouche seule.
const EMERAUDE = ads([['Pokémon émeraude', 90, 230, 165, 125], ['Pokemon Emeraude - Officiel', 95], ['Pokémon émeraude GBA', 80], ['Pokémon émeraude original', 120], ['Pokémon émeraude gameboy advance', 140],
  ['Pokemon Emeraude GBA', 110], ['Pokemon Emeraude', 95], ['Pokémon Version Emeraude', 110], ['Pokemon version Emeraude', 110, 100], ['Pokémon version émeraude', 90, 450],
  ['Pokémon Émeraude GBA Complet', 350], ['Pokémon Émeraude - Game Boy Advance - Complet', 350], ['Pokémon émeraude en boite', 400], ['Boite pokemon emeraude', 160]]);
const ROUGE = ads([['Pokémon rouge', 35, 50, 35, 50, 30, 40], ['Pokemon Rouge', 35], ['Pokemon rouge', 35, 40, 40], ['Pokémon Rouge', 39, 40], ['Pokemon Rouge Gameboy', 35], ['Pokémon rouge authentique pile neuve', 49]]);
const MARIO64 = ads([['Super Mario 64', 25, 15, 25], ['Super mario 64', 20], ['Super Mario 64 Nintendo 64', 90, 15, 10, 20, 20, 20], ['Jeu n64 Super Mario 64', 25], ['Super Mario 64 Nintendo 64 complet', 70]]);
const q = { em: 'Pokémon Émeraude GBA', ro: 'Pokémon Rouge Game Boy', m64: 'Super Mario 64 N64', mk8: 'Mario Kart 8 Deluxe Switch' };
let c = est(q.em, EMERAUDE, 'cib'), s = est(q.em, EMERAUDE, 'loose');
ok(c >= 280 && c <= 350, `Émeraude complète : ${c} € (demandée 350 €)`);
ok(s >= 80 && s <= 110, `Émeraude sans boîte : ${s} € (demandée 110 €)`);
c = est(q.m64, MARIO64, 'cib'); s = est(q.m64, MARIO64, 'loose');
ok(c >= 55 && c <= 70, `Super Mario 64 complet : ${c} € (demandé 70 €)`);
ok(s >= 15 && s <= 20, `Super Mario 64 sans boîte : ${s} € (demandé 20 €)`);
c = L.estimateWant(q.ro, { lbc: ROUGE }, 'cib').e; s = est(q.ro, ROUGE, 'loose');
ok(c.est === null && c.flags.includes('aucune annonce fiable'), 'Pokémon Rouge complet : pas de prix quand aucune annonce ne dit que la boîte est là (demandé 230 €)');
ok(s >= 30 && s <= 40, `Pokémon Rouge sans boîte : ${s} € (demandé 40 €)`);

// 2. État de l'annonce selon la console.
ok(L.stateOf(q.em, 'Pokémon émeraude') === 'loose' && L.condOf('Pokémon émeraude') === null, 'sans précision, boîte en carton : sans boîte');
ok(['Pokémon émeraude en boite', 'Pokémon Émeraude GBA Complet', 'Pokémon émeraude avec sa boîte'].every((t) => L.stateOf(q.em, t) === 'cib'), '« en boîte », « complet », « avec sa boîte » : complet');
ok(L.stateOf(q.em, 'Pokémon émeraude avec notice') === 'loose', 'boîte en carton : une notice sans boîte ne fait pas un complet');
ok(L.stateOf(q.em, 'Pokémon Émeraude GBA pokédex complet') === 'loose', '« pokédex complet » ne dit rien de la boîte');
ok(L.stateOf(q.em, 'Pokémon Émeraude GBA neuf sous blister') === 'neuf', 'neuf scellé reconnu');
ok(L.stateOf(q.mk8, 'Mario Kart 8 Deluxe') === null && L.stateOf('Pokémon Noire DS', 'Pokemon noire') === null, 'boîte en plastique (Switch, DS) : reste « non précisé »');
ok(!L.isCarton('Manette N64') && L.isCarton(q.m64) && !L.isCarton(q.mk8), 'accessoires et consoles à boîte en plastique non concernés');

// 3. État par défaut (Lot, Stock, Recherche) : jamais le prix avec la boîte si le nom n'en parle pas.
ok(L.wantFor(q.em, 'cib') === 'loose' && L.wantFor(q.em, undefined) === 'loose', 'Émeraude, réglage « complet » : cotée sans boîte');
ok(L.wantFor(q.em + ' complet', 'cib') === 'cib' && L.wantFor('Pokémon Émeraude GBA avec boîte', 'cib') === 'cib', '« complet » ou « avec boîte » dans le nom : cotée avec la boîte');
ok(L.wantFor(q.mk8, 'cib') === 'cib' && L.wantFor(q.em, 'neuf') === 'neuf' && L.wantFor(q.mk8, 'loose') === 'loose', 'autres consoles et autres états : réglage gardé');

// 4. Rapport sans boîte / complet.
ok(L.looseRatio(q.em, null).r === 0.3 && L.looseRatio(q.mk8, null).r === 0.6 && L.looseRatio('FIFA 23 PS4', null).r === 0.5, 'rapport par défaut : 0,3 carton, 0,6 autre cartouche, 0,5 disque');
ok(L.looseRatio(q.em, { pc: { pc: { loose: 20, cib: 100 } } }).r === 0.2, 'rapport PriceCharting de 0,2 gardé tel quel');

// 5. Disques et Switch : quelques annonces bon marché ne sont pas des jeux sans boîte.
const SA = ads([['GTA San Andreas PS2', 20, 25, 15, 20, 10, 15, 30, 10, 20, 12, 19, 15, 10, 9], ['GTA San Andreas PS2 complet', 22, 15, 20, 30]]);
ok(!L.strictStats('GTA San Andreas PS2', SA, 'cib').out['sans doute sans boîte'], 'PS2 : aucune annonce écartée comme « sans doute sans boîte »');

// 6. Autre jeu ou version japonaise au nom proche.
ok(L.gameMatch('Super Mario World Super Nintendo', 'Super Mario 3D World') === 0 && L.gameMatch('Super Mario World Super Nintendo', 'Super Mario World SNES') > 0, 'Super Mario World ≠ Super Mario 3D World');
ok(L.gameMatch('Super Mario 3D World Wii U', 'Super Mario 3D World Wii U') > 0, 'Super Mario 3D World toujours reconnu quand on le cherche');
ok(L.matchWhy('Super Mario World Super Nintendo', 'Super Mario World Super Famicom').why === 'version étrangère', 'Super Famicom : version japonaise écartée');

// Comparaisons gardées en mémoire : même réponse deux fois de suite, et la taille d'un vêtement compte toujours.
ok(L.matchWhy(q.mk8, 'Mario Kart 8 Deluxe Switch').score > 0 && L.matchWhy(q.mk8, 'Mario Kart 8 Deluxe Switch', { size: 'M' }).why === 'produit dérivé' && L.matchWhy(q.mk8, 'Mario Kart 8 Deluxe Switch').score > 0, 'même titre avec une taille de vêtement : produit dérivé, sans gêner le vrai jeu');
ok(L.classifyCondition('Mario Kart Wii', 'Neuf avec étiquette') === 'sealed' && L.classifyCondition('Mario Kart Wii', 'Bon état') === 'unknown', 'même titre, deux états Vinted : deux classements');

// 7. PriceCharting : prix à quatre chiffres.
const P = require('../app/assets/parse.js');
const row = '<table><tr><td class="title"><a href="/game/x">Pokemon Emerald</a></td><td class="console">PAL GBA</td><td class="price used_price">$110.00</td><td class="price cib_price">$1,234.56</td><td class="price new_price">$2,000.00</td></tr></table>';
const pc = P.pricecharting(row)[0];
ok(pc && pc.cib > 1000 && pc.neuf > 1800, `« $1,234.56 » lu ${pc && pc.cib} € (1,15 € avant)`);

// 8. Radar : une cartouche sans précision n'est pas comparée au prix du complet.
globalThis.VH = { lot: L };
require('../app/assets/radar.js');
const R = globalThis.VH.radar;
ok(R.wantOf({ title: 'Pokémon émeraude' }, q.em) === 'loose', 'radar : « Pokémon émeraude » cotée sans boîte');
ok(R.wantOf({ title: 'Pokémon Émeraude GBA Complet' }) === 'cib' && R.wantOf({ title: 'Mario Kart 8 Deluxe' }, q.mk8) === 'cib', 'radar : complet et jeux Switch inchangés');
console.log(fails ? `${fails} échec(s)` : 'tout est bon');
process.exit(fails ? 1 : 0);
