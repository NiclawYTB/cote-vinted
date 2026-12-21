// État lu dans le titre : boîte présente = complet, « complet » reconnu, « loose » = jeu seul. Aucune requête réseau.
const L = require('../app/assets/lot.js');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
const T = {
  cib: ['Mario Kart 8 Deluxe - Nintendo Switch avec boîte', 'Mario Kart 8 Deluxe avec boîtier Nintendo Switch', 'Mario Kart 8 Deluxe Switch + boîtier', 'Mario Kart 8 Deluxe Switch dans sa boîte',
    'Mario Kart 8 Deluxe Switch complet', 'Mario Kart 8 Deluxe Nintendo Switch Completo', 'Zelda Wind Waker GameCube avec boite', 'Super Mario 64 N64 en boite', 'Pokemon Noir DS complet'],
  loose: ['Pokemon Emeraude GBA loose', 'Super Mario 64 N64 en loose', 'Pokemon Noir DS sans notice ni boite', 'Pokemon Noir DS sans sa boite', 'Pokemon Noir DS pas de boite', 'Pokemon Noir DS jeu uniquement'],
  null: ['Mario Kart 8 Deluxe Switch', 'Professeur Layton et la boîte de Pandore DS', 'Skyrim édition complète PS3', 'Pokemon Noir DS boite'],
};
for (const [want, list] of Object.entries(T)) for (const t of list) ok(String(L.condOf(t, 'Très bon état')) === want, `« ${t} » → ${L.condOf(t)} (attendu ${want})`);
ok(L.classifyCondition('Boîte set Mario Kart 8 Deluxe') === 'box_only', 'titre qui commence par « Boîte » : boîte seule');
ok(L.classifyCondition('Boitier + jeu Mario Kart Wii') !== 'box_only', '« Boitier + jeu… » : pas une boîte seule');
// Effet sur la cote : les annonces « avec boîte » comptent.
const it = (title, price) => ({ title, price, cond: 'Très bon état' });
const s = L.strictStats('Mario Kart 8 Deluxe Switch', [it('Mario Kart 8 Deluxe Switch avec boîte', 34), it('Mario Kart 8 Deluxe avec boîtier Switch', 36), it('Mario Kart 8 Deluxe Switch', 35), it('Boîte set Mario Kart 8 Deluxe', 8)], 'cib');
ok(s.n === 3 && s.med === 35, `3 jeux complets gardés, boîte seule écartée (${s.n}, ${s.med} €)`);
console.log(fails ? `${fails} échec(s)` : 'tout est bon');
process.exit(fails ? 1 : 0);
