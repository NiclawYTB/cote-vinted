// Scénarios synthétiques du score de fiabilité. Aucun appel réseau ni donnée réelle.
const C = require('../app/assets/confidence.js');
const assert = require('node:assert/strict');
const NOW = Date.parse('2026-12-19T12:00:00Z');
const DAY = 86400000;
const title = 'Mario Kart Wii complet boite notice';
const row = (i, price, extra = {}) => ({ id: 'listing-' + i, title, price, at: NOW - 10 * DAY, ...extra });
function fixture(count, options = {}) {
  const rows = Array.from({ length: count }, (_, i) => row(i, options.prices ? options.prices[i] : 29 + (i % 4), options.old ? { at: NOW - 300 * DAY } : {}));
  return C.calculate('Mario Kart Wii', { vinted: rows, lbc: [], ebay: [] }, { vinted: { med: 30, q1: 29, q3: 32, n: count * 5 } }, 'cib', 30, NOW);
}
for (const n of [3, 10, 40, 100]) {
  const r = fixture(n);
  assert.equal(r.rawCount, n); assert.equal(r.comparableCount, n); assert.equal(r.comparableRatio, 1);
  assert.ok(r.score >= 0 && r.score <= 100);
  if (n === 3) { assert.ok(r.score <= 44 && r.level === 'faible'); assert.equal(r.insufficient, true); }
  if (n >= 40) assert.equal(r.parts.volume, 25);
}
assert.ok(fixture(40).score > fixture(3).score, '40 annonces cohérentes > 3 annonces');
const repeated = row('same', 30, { url: 'https://www.vinted.fr/items/12345-game' });
const duplicate = C.calculate('Mario Kart Wii', { vinted: [repeated], lbc: [{ ...repeated }], ebay: [] }, {}, 'cib', 30, NOW);
assert.equal(duplicate.rawCount, 1); assert.equal(duplicate.comparableCount, 1);
// « Mario Kart Wii » contient déjà la console dans son nom : on prend un titre d'annonce qui ne la cite pas.
const unknownPlatform = C.calculate('Zelda Twilight Princess Wii', { vinted: Array.from({ length: 10 }, (_, i) => row(i, 30, { title: 'Zelda Twilight Princess complet' })) }, {}, 'cib', 30, NOW);
assert.equal(unknownPlatform.platformRate, 0); assert.ok(unknownPlatform.reasons.some((x) => /plateforme/.test(x)));
const unknownState = C.calculate('Mario Kart Wii', { vinted: Array.from({ length: 10 }, (_, i) => row(i, 30, { title: 'Mario Kart Wii' })) }, {}, 'cib', 30, NOW);
assert.equal(unknownState.conditionRate, 0); assert.ok(unknownState.reasons.includes('état souvent non précisé'));
const mismatch = C.calculate('Mario Kart Wii', { vinted: Array.from({ length: 3 }, (_, i) => row(i, 30)) }, { vinted: { med: 30, n: 1000 } }, 'cib', 30, NOW);
assert.equal(mismatch.comparableCount, 3); assert.equal(mismatch.rawCount, 3);
const dispersed = C.calculate('Mario Kart Wii', { vinted: [8,12,18,30,55,90,130,180].map((p,i) => row(i,p)) }, {}, 'cib', 30, NOW);
assert.ok(dispersed.score < fixture(10).score);
const aberrant = C.calculate('Mario Kart Wii', { vinted: [29,30,30,31,31,32,30,29,31,500].map((p,i) => row(i,p)) }, {}, 'cib', 30, NOW);
assert.ok(aberrant.outlierRatio > 0); assert.ok(aberrant.reasons.includes('valeurs aberrantes détectées'));
const old = fixture(20, { old: true }); // au-dessous de 12 annonces, le plafond de 69 masque l'effet de l'âge
assert.ok(old.score < fixture(20).score); assert.ok(old.reasons.includes('annonces anciennes ou dates incomplètes'));
console.log('tests confiance OK');
