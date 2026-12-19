// Scénarios synthétiques du score de fiabilité. Aucune donnée Vinted réelle.
const C = require('../app/assets/confidence.js');
const assert = require('node:assert/strict');
const NOW = Date.parse('2026-12-19T12:00:00Z');
const DAY = 86400000;
const title = 'Mario Kart Wii complet boite notice';
const row = (price, extra = {}) => ({ title, price, ...extra });
function fixture(prices, options = {}) {
  const rows = prices.map((p) => ({ title: options.unknown ? 'Mario Kart Wii' : title, price: p, ...(options.old ? { at: NOW - 300 * DAY } : options.dated ? { at: NOW - 10 * DAY } : {}) }));
  const raw = { vinted: rows, lbc: [], ebay: [] };
  if (options.wrong) raw.lbc = Array.from({ length: options.wrong }, () => ({ title: 'Mario Kart Wii U complet', price: 25 }));
  const med = prices.slice().sort((a,b)=>a-b)[Math.floor(prices.length/2)] || 0;
  const stats = { vinted: prices.length ? { med, q1: Math.min(...prices), q3: Math.max(...prices), n: prices.length } : null };
  return C.calculate('Mario Kart Wii', raw, stats, 'cib', med || null, NOW);
}
const few = fixture([30, 31, 32]);
const many = fixture(Array.from({ length: 40 }, (_, i) => 29 + (i % 4)));
assert.equal(few.count, 3);
assert.equal(few.level, 'faible', '3 annonces ne doivent pas être classées élevées');
assert.equal(few.insufficient, true, '3 annonces déclenchent un avertissement');
assert.ok(many.score > few.score, '40 annonces cohérentes doivent être plus fiables que 3');
const unknownState = fixture([29, 30, 30, 31, 31, 32, 30, 29, 31, 30], { unknown: true });
assert.ok(unknownState.score < fixture([29, 30, 30, 31, 31, 32, 30, 29, 31, 30]).score, 'états non identifiés pénalisés');
assert.ok(unknownState.reasons.includes('état souvent non précisé'));
assert.equal(many.level, 'élevé');

const dispersed = fixture([8, 12, 18, 30, 55, 90, 130, 180]);
assert.ok(dispersed.score < fixture([29, 30, 30, 31, 32, 30, 29, 31]).score, 'forte dispersion pénalisée');

const aberrant = fixture([29, 30, 30, 31, 31, 32, 30, 29, 31, 500]);
assert.ok(aberrant.outlierRatio > 0, 'valeur aberrante détectée');
assert.ok(aberrant.reasons.includes('valeurs aberrantes détectées'));

const old = fixture([29, 30, 30, 31, 31, 32, 30, 29, 31, 30], { old: true });
const recent = fixture([29, 30, 30, 31, 31, 32, 30, 29, 31, 30], { dated: true });
assert.ok(old.score < recent.score, 'annonces anciennes pénalisées');
assert.ok(old.reasons.includes('annonces anciennes ou dates incomplètes'));

const mixed = fixture([29, 30, 30, 31, 31, 32, 30, 29, 31, 30], { wrong: 8 });
assert.ok(mixed.comparableRatio < 1, 'annonces non comparables comptées');
assert.ok(mixed.platformRate < 1, 'plateformes incohérentes pénalisées');
assert.ok(mixed.reasons.includes('peu d’annonces réellement comparables'));

console.log('tout est bon');
