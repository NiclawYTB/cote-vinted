// « Forte concurrence » : plus de saut de prix sur un jeu, règle gardée pour les accessoires. Aucune requête réseau.
const L = require('../app/assets/lot.js');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
const Q = 'Mario Kart 8 Deluxe Switch';
const it = (title, price) => ({ title, price, cond: 'Très bon état' });
const prix = [30, 31, 32, 32, 33, 33, 33, 33, 34, 35, 35, 35, 35, 35, 35, 35, 36, 36, 37, 38, 38, 39, 40, 40, 33, 35, 35, 35, 33, 40];
const est = (n, sold) => L.estimate(Q, { vinted: L.strictStats(Q, prix.slice(0, n).map((p) => it(Q, p)), 'cib'), pc: sold ? { med: sold, pc: {} } : null }).est;
// Des ventes 0,10 € plus hautes ne changent jamais la cote de plus d'un euro (arrondi compris).
let saut = 0;
for (let s = 24; s < 40; s = Math.round((s + 0.1) * 100) / 100) saut = Math.max(saut, Math.abs(est(30, s + 0.1) - est(30, s)));
ok(saut <= 1, `30 annonces : plus grand saut de cote pour 0,10 € de ventes en plus = ${saut} € (3 € avant)`);
ok(Math.abs(est(24) - est(25)) <= 1, `sans ventes connues : 24 ou 25 annonces, même cote à l'arrondi près (${est(24)} et ${est(25)} €)`);
ok(L.estimate(Q, { vinted: L.strictStats(Q, prix.map((p) => it(Q, p)), 'cib') }).flags.includes('forte concurrence'), 'mention « forte concurrence » toujours affichée');
const acc = L.strictStats('Wiimote', Array.from({ length: 30 }, (_, k) => it('Wiimote blanche Wii', 10 + (k % 5))), 'loose');
ok(L.estimate('Wiimote', { vinted: acc }).est <= acc.q1 * 0.9, 'accessoire (30 Wiimotes) : toujours sous le bas du marché');
console.log(fails ? `${fails} échec(s)` : 'tout est bon');
process.exit(fails ? 1 : 0);
