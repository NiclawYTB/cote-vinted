// Filet de sécurité de la cote jeux : caractérisation des fonctions pures de lot.js.
// Fixtures locales uniquement : aucune requête réseau ni accès à Vinted.
const assert = require('node:assert/strict');
const path = require('node:path');
const L = require(path.join(__dirname, '../app/assets/lot.js'));

let checks = 0;
function test(condition, label) {
  assert.ok(condition, label);
  checks++;
  console.log('ok  ', label);
}
function item(title, price, extra = {}) {
  return { title, price, cond: extra.cond, fav: extra.fav ?? 3, id: extra.id ?? title };
}

// 1. Identité du jeu, plateforme et produits qui ne sont pas le jeu.
test(L.gameMatch('Mario Kart 8 Deluxe Switch', 'Mario Kart 8 Deluxe Nintendo Switch') > 0, 'Mario Kart 8 Deluxe Switch reconnu');
test(L.gameMatch('Mario Kart 8 Deluxe Switch', 'Mario Kart 8 Deluxe boîte vide Switch') === 0, 'boîte vide écartée');
test(L.gameMatch('Mario Kart 8 Deluxe Switch', 'Lot de Mario Kart 8 Deluxe et Zelda Switch') === 0, 'lot de plusieurs jeux écarté');
test(L.gameMatch('Mario Kart 8 Deluxe Switch', 'Console Nintendo Switch vendue avec Mario Kart 8 Deluxe') === 0, 'console vendue avec le jeu écartée');
test(L.gameMatch('Mario Kart 8 Deluxe Switch', 'Mario Kart 8 Deluxe japonais Switch') === 0, 'version japonaise écartée pour une recherche française');
test(L.gameMatch('Mario Kart 8 Deluxe Switch', 'Mario Kart 8 Deluxe PS4') === 0, 'mauvaise plateforme écartée');
test(L.gameMatch('Zelda Twilight Princess Wii', 'The Legend of Zelda Twilight Princess Wii') > 0, 'Zelda Twilight Princess Wii reconnu');
test(L.gameMatch('Pokémon Noir DS', 'Pokémon Noire DS') > 0, 'Pokémon Noir / Noire DS reconnu');

// 2. État de l'annonce : on documente ce que le moteur sait réellement déduire.
// « Boîte seule » n'est pas assimilé à « jeu complet » ni à « jeu seul » sans preuve explicite.
test(L.condOf('Mario Kart 8 Deluxe boîte vide Switch') === null, 'boîte vide : état non déduit du titre');
test(L.condOf('Mario Kart 8 Deluxe cartouche seule Switch') === 'loose', 'cartouche seule classée jeu seul');
test(L.condOf('Mario Kart 8 Deluxe complet boîte et notice Switch') === 'cib', 'boîte + notice classées complètes');
test(L.condOf('Mario Kart 8 Deluxe boîte seule Switch') === null, 'boîte seule : plus étiquetée « jeu seul » (PR #3)');
const boxOnlyAsComplete = L.strictStats('Mario Kart 8 Deluxe Switch', [item('Mario Kart 8 Deluxe boîte seule Switch', 8)], 'cib');
test(boxOnlyAsComplete.n === 0 && boxOnlyAsComplete.out['boîte seule'] === 1, 'boîte seule écartée du calcul (motif « boîte seule »)');
const boxOnlyAsLoose = L.strictStats('Mario Kart 8 Deluxe Switch', [item('Mario Kart 8 Deluxe boîte seule Switch', 8)], 'loose');
test(boxOnlyAsLoose.n === 0, 'boîte seule écartée aussi de la cote jeu seul');
test(L.condOf('Mario Kart 8 Deluxe Switch', 'Neuf avec étiquette') === 'neuf', 'statut neuf scellé reconnu');

// 3. Prix aberrants : vérifier les prix réellement retenus par strictStats.
const fifa = [
  12, 13, 14, 15, 16, 17, 999, 1
].map((price, i) => item('FIFA 23 PS4 complet', price, { id: 'fifa-' + i }));
const fifaStats = L.strictStats('FIFA 23 PS4', fifa, 'cib');
console.log('     référence FIFA PS4', JSON.stringify({
  med: fifaStats.med, q1: fifaStats.q1, q3: fifaStats.q3, n: fifaStats.n,
  retained: fifaStats.items.map((x) => x.price), out: fifaStats.out
}));
test(fifaStats.n === 6, 'FIFA PS4 : les deux prix aberrants ne sont pas retenus');
test(fifaStats.med === 14.5, 'FIFA PS4 : médiane de référence à 14,50 €');
test(fifaStats.items.some((x) => x.price === 999) && fifaStats.items.some((x) => x.price === 1), 'FIFA PS4 : liste détaillée actuelle conserve les annonces aberrantes malgré leur exclusion des statistiques');

// 4. État et filtrage des annonces : annonces de recherche, titre absent et prix invalide.
const noisy = [
  item('Mario Kart 8 Deluxe Switch complet', 15),
  item('Je recherche Mario Kart 8 Deluxe Switch', 8),
  item('', 12),
  item('Mario Kart 8 Deluxe Switch complet', 0),
  item('Mario Kart 8 Deluxe Switch complet', '15'),
  { price: 16, id: 'missing-title' },
  null,
];
const validNoisy = noisy.filter(Boolean);
const noisyStats = L.strictStats('Mario Kart 8 Deluxe Switch', validNoisy, 'cib');
console.log('     référence annonces inexploitables', JSON.stringify({
  n: noisyStats.n, out: noisyStats.out,
  retained: noisyStats.items.map((x) => ({ title: x.title, price: x.price }))
}));
test(noisyStats.total === 4, 'annonces cassées / prix invalides ignorés avant comparaison');
test(noisyStats.out['annonce de recherche'] === 1 && !noisyStats.items.some((x) => /je recherche/i.test(x.title)), 'annonce « Je recherche… » écartée (son prix ne veut rien dire)');
test(noisyStats.out['sans titre'] === 2, 'titres absents comptabilisés comme sans titre');
test(noisyStats.items.every((x) => Number.isFinite(x.price) && x.price > 0), 'aucun prix non numérique ou nul retenu');

// 5. Données absentes ou mal formées : comportement actuel explicite.
test(L.strictStats('Mario Kart 8 Deluxe Switch', [], 'cib').n === 0, 'liste vide sans erreur');
test(L.strictStats('Mario Kart 8 Deluxe Switch', null, 'cib').n === 0, 'source null sans erreur');
assert.throws(() => L.strictStats('Mario Kart 8 Deluxe Switch', [null], 'cib'), TypeError);
checks++;
console.log('ok  ', 'élément null dans une liste : limite actuelle explicitement relevée');
test(L.matchWhy('Mario Kart 8 Deluxe Switch', '').why === 'sans titre', 'titre vide signalé sans titre');
test(L.parseLine('') === null, 'ligne vide ignorée');
test(L.parseLine('Mario Kart 8 Deluxe Switch').plat === 'Switch', 'plateforme extraite de la ligne');

// Mention « Nouvelle façon de jouer » (rééditions Wii) : facultative dans la recherche comme dans les annonces.
{
  const q = 'Pikmin 2 Nouvelle façon de jouer Wii';
  for (const t of ['Pikmin 2 Wii', 'Pikmin 2 Wii complet', 'Jeu Wii Pikmin 2', 'Pikmin 2 New Play Control! Wii']) test(L.gameMatch(q, t) > 0, 'Pikmin 2 NFDJ : « ' + t + ' » gardé');
  for (const t of ['Pikmin 2 GameCube', 'Pikmin Wii nouvelle façon de jouer', 'Pikmin 3 Wii U']) test(L.gameMatch(q, t) === 0, 'Pikmin 2 NFDJ : « ' + t + ' » écarté');
  const Q = require(path.join(__dirname, '../app/assets/query.js'));
  test(Q.forSource('vinted', q) === 'Pikmin 2 Wii', 'recherche envoyée à Vinted sans la mention');
}

// 6. Les calculs de cote ne doivent pas muter les clés de stockage protégées.
const storage = new Map();
const protectedExact = ['cotes', 'mescotes', 'stock', 'flash', 'cotesV'];
const protectedPrefixes = ['ct:', 'vt:', 'vg:'];
for (const key of protectedExact) storage.set(key, JSON.stringify({ sentinel: key }));
for (const key of ['ct:vinted:mario-kart', 'vt:mario kart', 'vg:mario kart']) {
  storage.set(key, JSON.stringify({ at: Date.now(), sentinel: key }));
}
global.localStorage = {
  get length() { return storage.size; },
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); },
  key(index) { return [...storage.keys()][index] ?? null; },
};
global.VH = { lot: L };
require(path.join(__dirname, '../app/assets/cotes.js'));
const C = global.VH.cotes; // cotes.js s'enregistre dans VH, sans module.exports
const snapshot = () => [...storage.entries()]
  .filter(([key]) => protectedExact.includes(key) || protectedPrefixes.some((prefix) => key.startsWith(prefix)))
  .sort(([a], [b]) => a.localeCompare(b));
const before = JSON.stringify(snapshot());

// Exécuter plusieurs chemins de calcul, sans put() qui est précisément l'opération d'écriture du cache de cotes.
L.strictStats('Mario Kart 8 Deluxe Switch', fifa, 'cib');
L.estimateWant('Mario Kart 8 Deluxe Switch', { vinted: fifa }, 'cib');
L.totals([12, null, 8], 10);
C.get('Mario Kart 8 Deluxe Switch', 'cib');
test(JSON.stringify(snapshot()) === before, 'clés localStorage protégées strictement identiques après calculs');
test(C.MODEL === 4 && C.upToDate({ m: 3, name: 'Mario Kart 8 Deluxe Switch' }) && !C.upToDate({ m: 3, name: 'Pokémon Émeraude GBA' }), 'cache des cotes : seules celles des consoles à boîte en carton sont refaites en v42');

console.log(checks + ' vérifications de caractérisation réussies');
