// Benchmark statistique déterministe. Fixtures artificielles uniquement : aucun prix réel revendiqué.
const assert = require('node:assert/strict');
const S = require('../app/assets/stats.js');

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const median = (a) => {
  const s = [...a].sort((x, y) => x - y), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const quantile = (a, p) => {
  const s = [...a].sort((x, y) => x - y), pos = (s.length - 1) * p, lo = Math.floor(pos);
  return s[lo + 1] === undefined ? s[lo] : s[lo] + (pos - lo) * (s[lo + 1] - s[lo]);
};
const weighted = (a) => {
  const m = median(a), scale = Math.max(quantile(a, .75) - quantile(a, .25), m * .08, .01);
  const weights = a.map((p) => 1 / (1 + ((p - m) / scale) ** 2));
  return a.reduce((sum, p, i) => sum + p * weights[i], 0) / weights.reduce((sum, w) => sum + w, 0);
};
const close = (actual, expected, label, epsilon = .011) =>
  assert.ok(Math.abs(actual - expected) <= epsilon, label + ': attendu ' + expected + ', reçu ' + actual);
const fixtures = [];
const add = (name, prices, reference, target = 'typical') => fixtures.push({ name, prices, reference, target });

// Plusieurs tailles et plusieurs niveaux de prix : distribution symétrique autour de la référence.
for (const n of [3, 5, 10, 25, 100]) {
  for (const base of [12.5, 30, 75, 120]) {
    const prices = Array.from({ length: n }, (_, i) => base + (i - (n - 1) / 2) * .2);
    add('taille ' + n + ' / référence ' + base, prices, base, 'mean');
  }
}

// Asymétrie positive : la moyenne est pertinente si la référence recherchée est bien la moyenne arithmétique.
add('asymétrie positive / moyenne cible 15.1', [10,11,12,13,14,15,16,17,18,25], 15.1, 'mean');
add('asymétrie positive / moyenne cible 25.1', [20,21,22,23,24,25,26,27,28,35], 25.1, 'mean');
// Même distribution, mais objectif différent : prix typique = médiane, pas moyenne.
add('asymétrie positive / prix typique', [10,11,12,13,14,15,16,17,18,25], 14.5, 'typical');
add('asymétrie négative / moyenne cible', [5,12,13,14,15,16,17,18,19,20], 14.9, 'mean');
add('distribution bimodale / référence moyenne', [10,10,10,10,20,20,20,20,30,30], 18, 'mean');

// Valeurs extrêmes isolées et groupées. Elles restent toutes dans l'échantillon statistique.
add('extrême bas isolé', [28,29,30,30,30,31,32,30,1], 30, 'typical');
add('extrême haut isolé', [28,29,30,30,30,31,32,30,999], 30, 'typical');
add('extrêmes bas groupés', [28,29,30,30,30,31,32,30,1,1], 30, 'typical');
add('extrêmes hauts groupés', [28,29,30,30,30,31,32,30,999,999], 30, 'typical');
add('trois extrêmes bas groupés', [28,29,30,30,30,31,32,30,1,1,1], 30, 'typical');
add('deux groupes extrêmes opposés', [1,1,28,29,30,30,30,31,999,999], 30, 'typical');

const errors = { mean: {}, median: {}, weighted: {}, adaptive: {} };
const rows = [];
for (const fixture of fixtures) {
  const result = S.robustStats(fixture.prices);
  assert.ok(result, fixture.name + ': robustStats doit répondre à partir de 3 annonces');
  assert.equal(result.n, fixture.prices.length, fixture.name + ': aucune annonce supprimée');
  const estimates = {
    mean: mean(fixture.prices),
    median: median(fixture.prices),
    weighted: weighted(fixture.prices),
    adaptive: result.med
  };
  for (const method of Object.keys(estimates)) {
    const group = errors[method][fixture.target] || (errors[method][fixture.target] = []);
    group.push(Math.abs(estimates[method] - fixture.reference));
  }
  rows.push({
    scenario: fixture.name, n: fixture.prices.length, reference: fixture.reference,
    target: fixture.target, selected: result.method,
    mean: estimates.mean, median: estimates.median, weighted: estimates.weighted, adaptive: estimates.adaptive
  });
}

// Cas à faible volume : null sous 3 annonces, sans casser le fallback métier.
for (const prices of [[], [30], [28, 32]]) assert.equal(S.robustStats(prices), null);

// Prix extrêmes détectés mais jamais supprimés.
for (const fixture of fixtures.filter((f) => /extrême|extrêmes/.test(f.name))) {
  const result = S.robustStats(fixture.prices);
  assert.ok(result.outliers.count >= 1, fixture.name + ': extrême signalé');
  assert.equal(result.n, fixture.prices.length, fixture.name + ': effectif conservé');
}

// Le complément MAD doit aussi repérer un groupe qui élargit les quartiles IQR.
const clusteredLow = S.robustStats([28,29,30,30,30,31,32,30,1,1,1]);
assert.equal(clusteredLow.outliers.count, 3, 'MAD repère les trois extrêmes bas groupés');
const clusteredBoth = S.robustStats([1,1,28,29,30,30,30,31,999,999]);
assert.equal(clusteredBoth.outliers.count, 4, 'MAD repère les groupes extrêmes aux deux extrémités');

// La moyenne est exactement la meilleure méthode lorsque la référence est définie comme la moyenne.
const meanTarget = fixtures.filter((f) => f.target === 'mean');
for (const f of meanTarget) close(mean(f.prices), f.reference, f.name + ': moyenne égale à la référence');
assert.ok(meanTarget.some((f) => Math.abs(mean(f.prices) - f.reference) < Math.abs(median(f.prices) - f.reference)),
  'au moins un cas démontre que la moyenne est plus pertinente que la médiane pour une cible moyenne');

// Compatibilité de l'ancien contrat public stats(): mêmes clés et mêmes types.
const legacy = S.stats([28, 29, 30, 31, 32]);
assert.deepEqual(Object.keys(legacy).sort(), ['med', 'n', 'q1', 'q3']);
for (const key of ['med', 'q1', 'q3', 'n']) assert.equal(typeof legacy[key], 'number');
const compatible = S.robustStats([28, 29, 30, 31, 32]);
for (const key of ['med', 'q1', 'q3', 'n']) assert.equal(typeof compatible[key], 'number');

// Contrat des statistiques utilisées par strictStats : les champs historiques restent disponibles.
for (const key of ['med', 'q1', 'q3', 'n']) {
  assert.ok(Object.prototype.hasOwnProperty.call(compatible, key), 'robustStats expose la clé historique ' + key);
  assert.equal(typeof compatible[key], 'number');
}

// MAE par type d'objectif : publication descriptive, sans seuil de réussite ni promesse de gain.
const mae = {};
for (const method of Object.keys(errors)) {
  mae[method] = {};
  for (const target of Object.keys(errors[method])) {
    const values = errors[method][target];
    mae[method][target] = Number((values.reduce((s, v) => s + v, 0) / values.length).toFixed(3));
  }
}
console.log('BENCHMARK_FIXTURES', JSON.stringify(rows));
console.log('MAE_PAR_OBJECTIF', JSON.stringify(mae));
console.log('OK - ' + fixtures.length + ' scénarios, tailles 3/5/10/25/100, références 12.5/30/75/120, asymétries, extrêmes isolés/groupés et compatibilité.');
