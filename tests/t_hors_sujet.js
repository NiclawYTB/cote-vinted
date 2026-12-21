// Annonces d'achat (« Je recherche… ») écartées ; sur Switch, les versions européennes comptent. Aucune requête réseau.
const L = require('../app/assets/lot.js');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
const MK = 'Mario Kart 8 Deluxe Switch';
for (const t of ['Je recherche Mario Kart 8 Deluxe Switch', 'Cherche Mario Kart 8 Deluxe Switch', 'Achète Mario Kart 8 Deluxe Switch', 'Cerco Mario Kart 8 Deluxe Switch', 'Échange Mario Kart 8 Deluxe contre Zelda'])
  ok(L.matchWhy(MK, t).why === 'annonce de recherche', `écartée : « ${t} »`);
ok(L.gameMatch(MK, 'Mario Kart 8 Deluxe Switch échange possible') > 0, '« échange possible » : annonce de vente gardée');
ok(L.gameMatch('Cherche et trouve DS', 'Cherche et trouve Nintendo DS') > 0, 'jeu dont le nom commence par « Cherche » : gardé');
for (const t of ['Mario Kart 8 Deluxe Nintendo Switch PAL ITA completo', 'Mario Kart 8 Deluxe Switch version anglaise', 'Mario Kart 8 Deluxe Switch UK']) ok(L.gameMatch(MK, t) > 0, `Switch, gardée : « ${t} »`);
for (const t of ['Mario Kart 8 Deluxe japonais Switch', 'Mario Kart 8 Deluxe Switch NTSC USA']) ok(L.matchWhy(MK, t).why, `Switch, écartée : « ${t} »`);
ok(L.matchWhy('Pokemon Noir DS', 'Pokemon Black DS anglais').why === 'version étrangère', 'DS : la langue compte toujours');
console.log(fails ? `${fails} échec(s)` : 'tout est bon');
process.exit(fails ? 1 : 0);
