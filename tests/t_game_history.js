const H = require('../app/assets/gamehistory.js');
const DAY = 86400000, now = Date.UTC(2026, 11, 19, 12), data = new Map();
const storage = { getItem: (k) => data.has(k) ? data.get(k) : null, setItem: (k, v) => data.set(k, String(v)) };
const legacy = ['cotes', 'mescotes', 'stock', 'flash', 'cotesV', 'ct:test', 'vt:test', 'vg:test'];
legacy.forEach((k) => storage.setItem(k, JSON.stringify({ untouched: true })));
const ok = (condition, message) => { if (!condition) throw new Error('ÉCHEC : ' + message); console.log('ok  ', message); };

ok(H.record(storage, 'Mario Kart 8 Deluxe Switch', 'cib', { price: 35, count: 12, confidence: 'moyenne' }, now - 30 * DAY), 'premier relevé historique sans score numérique');
ok(H.record(storage, 'Mario Kart 8 Deluxe Switch', 'cib', { price: 38, count: 15, confidence: 'élevée', confidenceScore: 82 }, now - 2 * DAY), 'deuxième relevé avec score numérique');
ok(H.record(storage, 'Mario Kart 8 Deluxe Switch', 'cib', { price: 39, count: 16, confidence: 'élevé', confidenceScore: 87 }, now - 2 * DAY + 3600000), 'mise à jour du relevé du même jour');
const points = H.get(storage, 'Mario Kart 8 Deluxe Switch', 'cib', 90, now);
ok(points.length === 2 && points[1].price === 39 && points[1].count === 16, 'restauration localStorage et déduplication quotidienne');
ok(points[0].confidence === 'moyenne' && points[0].confidenceScore === null, 'ancien libellé préservé sans fabriquer de score');
ok(points[1].confidenceScore === 87, 'score numérique borné et restauré');
ok(H.get(storage, 'Mario Kart 8 Deluxe Switch', 'loose', 90, now).length === 0, 'états séparés');
ok(H.get(storage, 'Mario Kart 8 Deluxe Switch', 'cib', 7, now).length === 1, 'filtre 7 jours');
ok(H.get(storage, 'Mario Kart 8 Deluxe Switch', 'cib', 30, now).length === 2, 'filtre 30 jours');
ok(H.get(storage, 'Mario Kart 8 Deluxe Switch', 'cib', 90, now).length === 2, 'filtre 90 jours');
ok(H.listingCount({ vinted: { kept: 5 }, lbc: { n: 2 }, ebay: { kept: 3 }, pricecharting: { kept: 1 }, micromania: { n: 10 } }) === 10, 'compte uniquement les annonces Vinted, Leboncoin et eBay');
const seven = H.render(storage, 'Mario Kart 8 Deluxe Switch', 'cib', 7, now);
ok(/Précédent : 35/.test(seven), 'prix précédent conservé même hors de la période du graphique');
const d = H.delta(points[0], points[1], 'price');
ok(d.value === 4 && d.pct === 11.4, 'variation euros et pourcentage');
const html = H.render(storage, 'Mario Kart 8 Deluxe Switch', 'cib', 90, now);
ok(/Prix estimé/.test(html) && /Annonces exploitables/.test(html) && /Fiabilité de la cote/.test(html), 'trois métriques séparées');
ok(/data-gh-days="7"/.test(html) && /data-gh-days="30"/.test(html) && /data-gh-days="90"/.test(html), 'périodes 7, 30, 90 jours');
ok(/Précédent :/.test(html) && /11,4 %/.test(html), 'prix précédent et variation affichés');
ok(/87\/100/.test(html), 'score numérique affiché');
ok(H.scoreOf(points[0]) === null && H.scoreOf(points[1]) === 87, 'graphique numérique ignore les anciens relevés non convertibles');
ok(H.confidenceLabel(points[0]).includes('ancien relevé'), 'restauration du libellé de confiance historique');

const migration = { v: 1, games: { [H.identity('Zelda DS', 'cib')]: { name: 'Zelda DS', condition: 'cib', points: [{ at: now - DAY, price: 22, count: 4, confidence: 'faible' }] } } };
storage.setItem(H.KEY, JSON.stringify(migration));
const restored = H.get(storage, 'Zelda DS', 'cib', 30, now);
ok(restored.length === 1 && restored[0].confidence === 'faible' && restored[0].confidenceScore === undefined, 'migration douce d’un ancien format v1 sans altérer les points');
ok(H.record(storage, 'Zelda DS', 'cib', { price: 23, count: 5, confidence: 'moyen', confidenceScore: 54 }, now), 'ajout d’un relevé numérique après restauration ancienne');
ok(H.get(storage, 'Zelda DS', 'cib', 30, now).length === 2, 'ancien et nouveau relevés cohabitent');

ok(H.identity('Mario Kart 8 Deluxe Switch', 'cib') !== H.identity('Mario Kart 8 Switch', 'cib'), 'changement de nom crée une identité distincte');
ok(H.identity('Mario Kart 8 Deluxe Switch', 'cib') !== H.identity('Mario Kart 8 Deluxe Switch', 'loose'), 'changement d’état crée une identité distincte');
ok(H.identity('Mario Kart 8 Deluxe Switch', 'cib') !== H.identity('Mario Kart 8 Deluxe Wii U', 'cib'), 'changement de plateforme crée une identité distincte');
ok(!H.record(storage, 'Mario Kart 8 Deluxe Switch', 'cib', { price: null, count: 1 }, now), 'relevé invalide ignoré');
ok(H.record(storage, 'Bad score Switch', 'cib', { price: 10, count: 1, confidenceScore: NaN }, now) && H.get(storage, 'Bad score Switch', 'cib', 7, now)[0].confidenceScore === null, 'score absent accepté sans bloquer le relevé');

legacy.forEach((k) => ok(JSON.parse(storage.getItem(k)).untouched, 'clé historique préservée ' + k));
for (let i = 0; i < 105; i++) H.record(storage, 'Retention Test Switch', 'cib', { price: 10 + i, count: 3, confidence: 'faible', confidenceScore: 30 }, now - (104 - i) * DAY);
ok(H.get(storage, 'Retention Test Switch', 'cib', 180, now).length === 100, 'limite de 100 relevés par jeu/état');
for (let i = 0; i < 151; i++) H.record(storage, 'Jeu ' + i + ' Switch', 'cib', { price: 10, count: 3, confidence: 'moyenne', confidenceScore: 60 }, now);
ok(Object.keys(H.load(storage).games).length <= 150, 'limite de 150 jeux/états');

// Taille bornée : 300 jeux × 100 jours ne dépassent pas 120 Ko, le jeu en cours est gardé.
{
  const big = new Map(); const st2 = { getItem: (k) => big.get(k) ?? null, setItem: (k, v) => big.set(k, String(v)) };
  const t0 = Date.parse('2026-12-19T12:00:00Z');
  const games = {};
  for (let g = 0; g < 300; g++) games['jeu-' + g] = { name: 'Jeu ' + g + ' Switch', condition: 'cib', points: Array.from({ length: 100 }, (_, d) => ({ at: t0 - (100 - d) * 86400000, price: 20 + d % 7, count: 9, confidence: 'moyen', confidenceScore: 55 })) };
  big.set(H.KEY, JSON.stringify({ v: 1, games }));
  ok(big.get(H.KEY).length > 1000000, 'historique de départ volumineux (' + big.get(H.KEY).length + ' octets)');
  H.record(st2, 'Dernier jeu Switch', 'cib', { price: 31, count: 9 }, t0);
  const size = big.get(H.KEY).length;
  ok(size <= 120000, 'historique borné à 120 Ko (' + size + ' octets)');
  ok(H.get(st2, 'Dernier jeu Switch', 'cib', 30, t0).length === 1, 'le jeu qu’on vient de coter est toujours gardé');
}
console.log('tout est bon');
