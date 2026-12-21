// Classification détaillée des états de jeux : aucune requête réseau.
const L = require('../app/assets/lot.js');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
const cases = [
  ['Mario Kart 8 Deluxe Switch complet avec boîte et notice', 'complete_with_manual'],
  ['Mario Kart 8 Deluxe Switch complet sans notice', 'complete_no_manual'],
  ['Mario Kart 8 Deluxe Switch complet avec notice', 'complete_with_manual'],
  ['Mario Kart 8 Deluxe Switch boxed with manual', 'complete_with_manual'],
  ['Mario Kart 8 Deluxe Switch complete without manual', 'complete_no_manual'],
  ['Mario Kart 8 Deluxe Switch boîte seule', 'box_only'],
  ['Mario Kart 8 Deluxe Switch boîte vide', 'box_empty'],
  ['Mario Kart 8 Deluxe Switch jeu seul', 'game_only'],
  ['Pokémon Noir DS cartouche seule', 'cartridge_only'],
  ['Zelda Twilight Princess Wii disque seul', 'disc_only'],
  ['FIFA 24 PS4 neuf sous blister', 'sealed'],
  ['Mario Kart 8 Deluxe Switch cassé', 'damaged'],
  ['Mario Kart 8 Deluxe Switch sealed', 'sealed'],
  ['Mario Kart 8 Deluxe Switch factory sealed', 'sealed'],
  ['Mario Kart 8 Deluxe Switch HS', 'damaged'],
  ['Mario Kart 8 Deluxe Switch pour pièces', 'damaged'],
  ['Pokémon Noir DS incomplet', 'incomplete'],
  ['Mario Kart 8 Deluxe Switch empty box', 'box_empty'],
  ['Mario Kart 8 Deluxe Switch case only', 'box_only'],
  ['Mario Kart 8 Deluxe Switch complete without notice', 'complete_no_manual'],
  ['Mario Kart 8 Deluxe Switch box only', 'box_only'],
  ['Pokémon Black DS cartridge only', 'cartridge_only'],
  ['Zelda Twilight Princess Wii disc only', 'disc_only'],
  ['FIFA 24 PS4 factory sealed', 'sealed'],
  ['Pokémon Noir DS broken', 'damaged'],
  ['Pokémon Noir DS for parts', 'damaged'],
  ['Pokémon Black DS complete without manual', 'complete_no_manual'],
  ['Mario Kart 8 Deluxe Switch vendido solo', 'unknown'],
  ['Mario Kart 8 Deluxe Switch sold separately', 'unknown'],
  ['Star Wars The Complete Saga Wii', 'unknown'],
  ['Broken Sword PS1', 'unknown'],
  ['Mario Kart 8 Deluxe Switch édition complète', 'unknown'],
  ['Mario Kart 8 Deluxe Switch complet', 'complete'], // « complet » écrit par le vendeur : complet, notice non précisée
  ['La Boîte de Pandore', 'unknown'],
];
for (const [title, expected] of cases) {
  ok(L.classifyCondition(title) === expected, title + ' → ' + L.classifyCondition(title) + ' (attendu ' + expected + ')');
}
ok(L.condOf('Mario Kart 8 Deluxe Switch complet sans notice') === 'cib', 'compatibilité historique : complet sans notice');
ok(L.condOf('Pokémon Noir DS cartouche seule') === 'loose', 'compatibilité historique : cartouche seule');
ok(L.condOf('FIFA 24 PS4 neuf sous blister') === 'neuf', 'compatibilité historique : neuf scellé');

// Faux positifs : « complet » dans un titre de jeu ou une édition ne décrit pas l'état.
// « vendu seul » ne doit pas faire basculer l'annonce en jeu sans boîte.
ok(L.classifyCondition('Mario Kart 8 Deluxe Switch vendu seul') === 'unknown', 'vendu seul reste un état inconnu');
ok(L.classifyCondition('Mario Kart 8 Deluxe Switch sold separately') === 'unknown', 'sold separately reste un état inconnu');
ok(L.classifyCondition('Mario Kart 8 Deluxe Switch', 'Neuf avec étiquette') === 'sealed', 'statut Vinted neuf avec étiquette');
ok(L.classifyCondition('Mario Kart 8 Deluxe Switch', 'Très bon état') === 'unknown', 'statut très bon état ne signifie pas neuf');

// Matrice de cote : les annonces boîte seule/vide, HS et incomplètes sont exclues.
const listings = [
  { title: 'Mario Kart 8 Deluxe Switch complet avec notice', price: 40 },
  { title: 'Mario Kart 8 Deluxe Switch complet avec boîte et notice', price: 42 },
  { title: 'Mario Kart 8 Deluxe Switch boxed with manual', price: 44 },
  { title: 'Mario Kart 8 Deluxe Switch box only', price: 4 },
  { title: 'Mario Kart 8 Deluxe Switch case only', price: 3 },
  { title: 'Mario Kart 8 Deluxe Switch incomplete', price: 2 },
  { title: 'Mario Kart 8 Deluxe Switch missing parts', price: 5 },
];
const st = L.strictStats('Mario Kart 8 Deluxe Switch', listings, 'cib');
ok(st.n === 3 && st.med === 42, 'cote complet : 3 annonces valides, médiane 42 €');
ok(st.out['boîte seule'] === 2, 'box only et case only comptés dans les exclusions');
ok(st.out.incomplet === 2, 'incomplete et missing parts comptés dans les exclusions');

// Cas particuliers demandés : la reconnaissance du nom reste intacte.
ok(L.gameMatch('Mario Kart 8 Deluxe Switch', 'Mario Kart 8 Deluxe Nintendo Switch') > 0, 'Mario Kart 8 Deluxe');
ok(L.gameMatch('Pokémon Noir DS', 'Pokemon Black Nintendo DS') > 0, 'Pokémon Noir / Black');
ok(L.gameMatch('Zelda Twilight Princess Wii', 'The Legend of Zelda Twilight Princess Wii') > 0, 'Zelda Twilight Princess');
ok(L.gameMatch('FIFA 24 PS4', 'EA Sports FIFA 24 PlayStation 4') > 0, 'FIFA PS4');

console.log(fails ? `${fails} échec(s)` : 'tout est bon');
process.exit(fails ? 1 : 0);
