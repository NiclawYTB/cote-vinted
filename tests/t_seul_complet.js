// Cote « complet » d'un jeu rétro : les cartouches seules qui ne le disent pas ne doivent plus la tirer vers le bas.
// Prix inventés, aucune requête réseau.
const L = require('../app/assets/lot.js');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
const it = (title, price) => ({ title, price, cond: 'Très bon état' });
// DS : boîte en plastique, les annonces sans précision mélangent complets et cartouches seules (N64, GBA… : voir t_marche.js).
const Q = 'Pokemon Platine DS';
const seules = [33, 34, 35, 36, 38, 40].map((p) => it('Pokemon Platine Nintendo DS', p)); // cartouches seules, sans le dire
const vinted = [...seules, it('Pokemon Platine DS complet', 63), it('Pokemon Platine DS en boîte', 59)];
const st = L.strictStats(Q, vinted, 'cib');
ok(st.n === 2 && st.out['sans doute sans boîte'] === 6, `6 cartouches seules écartées de la cote complet (${st.n} gardées)`);
const e = L.estimateWant(Q, { vinted }, 'cib').e.est;
ok(e >= 50 && e <= 63, `cote complet proche du prix des complets (${e} €), plus celle de la cartouche (35 €)`);
// Les annonces d'un site aident à trier celles d'un autre.
const lbc = [it('Pokemon Platine DS', 36), it('Pokemon Platine DS', 65), it('Pokemon Platine Nintendo DS', 34)];
ok(L.statsFor(Q, { vinted, lbc }, 'cib').lbc.med === 65, 'Leboncoin trié grâce aux complets de Vinted');
// Aucun complet annoncé, mais des « loose » : les annonces au même prix sont des cartouches seules.
const loose = L.strictStats(Q, [it('Pokemon Platine DS loose', 35), it('Pokemon Platine DS en loose', 37), it('Pokemon Platine DS', 36), it('Pokemon Platine DS', 60)], 'cib');
ok(loose.n === 1 && loose.med === 60, `sans complet annoncé : seule l'annonce à 60 € compte (${loose.n}, ${loose.med} €)`);
// Switch : un jeu seul vaut presque un complet, on ne coupe rien.
const MK = 'Mario Kart 8 Deluxe Switch';
const sw = L.strictStats(MK, [it(MK, 33), it(MK, 35), it(MK, 36), it(`${MK} loose`, 30), it(`${MK} loose`, 31), it(`${MK} complet`, 38)], 'cib');
ok(sw.n === 4 && !sw.out['sans doute sans boîte'], `Switch : aucune annonce normale écartée (${sw.n})`);
// Une annonce « complet » à un prix absurde ne sert pas de référence.
const fou = L.estimateWant('Pokemon Platine DS', { vinted: [it('Pokemon Platine DS complet', 999), it('Pokemon Platine DS complet', 33), it('Pokemon Platine DS', 36), it('Pokemon Platine DS', 21)] }, 'cib').e.est;
ok(fou >= 25 && fou <= 40, `annonce « complet » à 999 € sans effet (cote ${fou} € pour un jeu à 33 €)`);
// Jeu seul : cote inchangée par ce tri.
ok(L.strictStats(Q, vinted, 'loose').n === 0, 'jeu seul : seulement les annonces qui le disent');
console.log(fails ? `${fails} échec(s)` : 'tout est bon');
process.exit(fails ? 1 : 0);
