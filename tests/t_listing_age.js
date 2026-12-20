// Dates d'annonces et comparaison de méthodes — données synthétiques, aucune annonce réelle.
const V = require('../app/assets/vparse.js');
const L = require('../app/assets/lot.js');
const S = require('../app/assets/stats.js');
const DAY = 86400000;
const NOW = Date.parse('2026-12-19T12:00:00Z');
let fails = 0;
const ok = (condition, label) => {
  if (!condition) { fails++; console.log('ÉCHEC', label); }
  else console.log('ok  ', label);
};
const iso = (days) => new Date(NOW - days * DAY).toISOString();
const item = (price, days, extra = {}) => ({ title: 'Mario Kart Wii', price, at: days == null ? null : NOW - days * DAY, ...extra });

// 1. Sources de dates et unités.
ok(V.when({ photo: { high_resolution: { timestamp: Math.floor((NOW - 2 * DAY) / 1000) } } }, NOW) === NOW - 2 * DAY, 'timestamp photo en secondes');
ok(V.when({ created_at_ts: NOW - 3 * DAY }, NOW) === NOW - 3 * DAY, 'created_at_ts en millisecondes');
ok(V.when({ created_at_ts: String(Math.floor((NOW - 4 * DAY) / 1000)) }, NOW) === NOW - 4 * DAY, 'created_at_ts numérique en secondes');
ok(V.when({ created_at: iso(5) }, NOW) === NOW - 5 * DAY, 'created_at ISO');
ok(V.when({ photos: [{ high_resolution: { timestamp: Math.floor((NOW - 6 * DAY) / 1000) } }] }, NOW) === NOW - 6 * DAY, 'date de la première photo');
ok(V.when({ created_at_ts: 'date impossible' }, NOW) === null, 'date invalide ignorée');
ok(V.when({ created_at_ts: NOW + 2 * DAY }, NOW) === null, 'date future ignorée');
ok(V.when({ created_at_ts: NOW + 2 * DAY, created_at: iso(8) }, NOW) === NOW - 8 * DAY, 'repli si le premier champ est invalide');
const list = V.listItems({ items: [{ id: 1, title: 'Jeu', price: '10', created_at_ts: Math.floor((NOW - DAY) / 1000) }] });
ok(list[0].at === NOW - DAY, 'listItems expose at en millisecondes');
const detail = V.itemDetail({ item: { title: 'Jeu', created_at_ts: Math.floor((NOW - DAY) / 1000) } });
ok(detail.at === NOW - DAY, 'itemDetail corrige les timestamps en secondes');

// 2. Scénarios de dates : <7 j, 30 j, 60 j, 90 j, anciennes, absentes, invalides, futures.
for (const days of [2, 30, 60, 90, 180]) {
  const got = L.ageWeightedMedian([item(40, days), item(41, days), item(39, days)], NOW);
  ok(got === 40, 'annonces datées à ' + days + ' jours');
}
ok(L.ageWeightedMedian([item(40, null), item(41, null), item(39, null)], NOW) === null, 'dates absentes → repli');
ok(L.ageWeightedMedian([item(40, null), item(41, null), item(39, null, { at: 'invalid' })], NOW) === null, 'dates invalides → repli');
ok(L.ageWeightedMedian([item(40, 2, { at: NOW + 2 * DAY }), item(41, 3, { at: NOW + 2 * DAY }), item(39, 4, { at: NOW + 2 * DAY })], NOW) === null, 'dates futures → repli');
ok(L.ageWeightedMedian([item(40, 2), item(41, null), item(39, null), item(42, null)], NOW) === null, 'couverture insuffisante → repli');

// 3. Comparaison sur trois marchés synthétiques à prix de référence connus.
// Ce benchmark ne constitue PAS une preuve de gain sur de vraies annonces.
const scenarios = [
  { name: 'prix anciens trop élevés', reference: 50, prices: [50,51,49,52,53,48,56,58,55,60,62,59,70,75,68], ages: [2,4,6,12,20,29,35,48,59,65,78,89,95,120,180] },
  { name: 'marché stable', reference: 30, prices: [30,31,29,30,32,28,31,29,30,31,28,32,30,29,31], ages: [2,4,6,12,20,29,35,48,59,65,78,89,95,120,180] },
  { name: 'prix récents en hausse', reference: 60, prices: [60,61,59,58,57,56,52,50,48,47,45,44,40,38,35], ages: [2,4,6,12,20,29,35,48,59,65,78,89,95,120,180] },
];
const errors = { median: 0, continuous: 0, progressive: 0 };
for (const scenario of scenarios) {
  const rows = scenario.prices.map((price, i) => ({ price, at: NOW - scenario.ages[i] * DAY }));
  const median = S.stats(scenario.prices).med;
  const continuous = L.ageWeightedMedian(rows, NOW, 'continuous');
  const progressive = L.ageWeightedMedian(rows, NOW, 'progressive');
  const abs = (v) => Math.abs(v - scenario.reference);
  errors.median += abs(median);
  errors.continuous += abs(continuous);
  errors.progressive += abs(progressive);
  console.log('BENCH', scenario.name, JSON.stringify({ reference: scenario.reference, median, continuous, progressive, errors: { median: abs(median), continuous: abs(continuous), progressive: abs(progressive) } }));
}
console.log('ERREURS ABSOLUES CUMULÉES', JSON.stringify(errors));
ok(errors.continuous < errors.progressive && errors.continuous < errors.median, 'pondération continue meilleure sur ce benchmark synthétique');
ok(errors.continuous === 5 && errors.progressive === 7 && errors.median === 16, 'tableau d’erreurs synthétiques reproductible');

// 4. Production (v41) : l'âge est pris en compte, avec garde-fous.
const baselineRows = scenarios[0].prices.map((price, i) => ({ title: 'Mario Kart Wii', price, at: NOW - scenarios[0].ages[i] * DAY }));
const plain = S.stats(baselineRows.map((x) => x.price));
const current = L.strictStats('Mario Kart Wii', baselineRows, null);
ok(current.medRaw === plain.med || current.med === plain.med, 'médiane simple gardée pour comparaison (medRaw)');
ok(current.med >= plain.q1 && current.med <= plain.q3, 'prix pondéré par l’âge gardé entre le 1er et le 3e quartile');
const undated = L.strictStats('Mario Kart Wii', baselineRows.map((x) => ({ ...x, at: null })), null);
ok(undated.med === plain.med && undated.method === 'median', 'annonces sans date : médiane simple, inchangée');
const fewDated = L.strictStats('Mario Kart Wii', baselineRows.map((x, i) => ({ ...x, at: i < 2 ? x.at : null })), null);
ok(fewDated.med === plain.med, 'moins de 60 % d’annonces datées : médiane simple');
if (fails) process.exit(1);
console.log('tout est bon');
