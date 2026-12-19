// Tests de l'estimateur Tout Vinted (estim.js) sur des annonces fabriquées.
const E = require(require('path').join(__dirname, '../app/assets/estim.js'));
let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('ÉCHEC', msg); } else console.log('ok  ', msg); };
let id = 1;
const it = (title, price, brand = '', cond = 'Très bon état', extra = {}) => ({ id: id++, title, price, brand, cond, fav: extra.fav ?? 4, size: extra.size || '' });

// 1. parseQuery
const am = [it('Nike Air Max 90 blanche', 60, 'Nike'), it('Air max 90 essential', 55, 'Nike')];
const p1 = E.parseQuery('Nike Air Max 90 blanche 42', am);
ok(p1.marque === 'Nike' && p1.modele.toLowerCase() === 'air max 90' && p1.couleur === 'blanche', 'parseQuery Nike Air Max 90 → ' + JSON.stringify(p1));
const p2 = E.parseQuery('robe longue zara fleurie taille S', [it('Robe Zara', 12, 'Zara')]);
ok(p2.marque === 'Zara' && p2.type === 'robe', 'parseQuery robe Zara → ' + JSON.stringify(p2));
const p3 = E.parseQuery("jean levi's 501 homme", [it("Jean Levi's 501", 25, "Levi's")]);
ok(p3.marque === "Levi's" && p3.type === 'jean' && /501/.test(p3.modele) && p3.genre === 'homme', 'parseQuery Levis 501 → ' + JSON.stringify(p3));
ok(E.typeOf('Sac à main Longchamp').k === 'sac', 'type sac à main');
ok(E.typeOf('Tee shirt Carhartt').k === 't-shirt', 'type tee shirt');
ok(E.condOf('Neuf avec étiquette').k === 'nwt' && E.condOf('Très bon état').k === 'tbe' && E.condOf('Bon état').k === 'be' && E.condOf('neuf sans étiquette').k === 'nwot', 'états');

// 2. Air Max 90 : autres modèles, enfant, lot, boîte vide écartés
const items = [
  ...[55, 58, 60, 62, 50, 65, 57, 59, 61, 54, 63, 56].map((p) => it('Nike Air Max 90 blanc', p, 'Nike', 'Très bon état', { fav: 9 })),
  ...[85, 90, 88, 92, 95, 87, 89].map((p) => it('Nike Air Max 90 neuve', p, 'Nike', 'Neuf avec étiquette', { fav: 12 })),
  it('Nike Air Max 270 noire', 70, 'Nike'), it('Nike Air Max 90 enfant 33', 30, 'Nike', 'Très bon état', { size: '33' }),
  it('Lot 3 paires Nike Air Max 90', 120, 'Nike'), it('Boîte vide Nike Air Max 90', 5, 'Nike'), it('Air Max 90 Adidas copie', 20, 'Adidas'),
  it('Nike Air Max 90 Ultra', 75, 'Nike'), it('Nike Air Max 90 avec boîte', 64, 'Nike'),
];
const info = { marque: 'Nike', modele: 'Air Max 90', type: 'baskets', etat: 'très bon état', recherche: 'Nike Air Max 90' };
const e1 = E.estimate(info, items);
console.log('     ', e1.est, e1.quick, e1.patient, e1.buyMax, e1.n, e1.conf, e1.basis, e1.flags, e1.byCond, e1.demand);
ok(e1.est >= 55 && e1.est <= 62, 'Air Max 90 TBE vers 55–62 € : ' + e1.est);
ok(!e1.comps.some((c) => /270|enfant|Lot|Boîte vide|Adidas|Ultra/.test(c.title)), 'mauvais modèles écartés');
ok(e1.comps.some((c) => /avec boîte/.test(c.title)), '« avec boîte » gardé');
ok(e1.quick <= e1.est && e1.patient >= e1.est, 'rapide ≤ conseillé ≤ patient');
ok(e1.buyMax != null && e1.buyMax < e1.quick, 'achat max sous la vente rapide : ' + e1.buyMax);
ok(e1.demand === 'forte', 'demande forte (favoris)');
const e1n = E.estimate({ ...info, etat: 'neuf avec étiquette' }, items);
ok(e1n.est >= 85 && e1n.est <= 92, 'Air Max 90 neuve avec étiquette vers 85–92 € : ' + e1n.est);
const e1s = E.estimate({ ...info, etat: 'satisfaisant' }, items);
ok(e1s.est < e1.est * 0.8, 'état satisfaisant plus bas : ' + e1s.est);

// 3. Robe Zara sans modèle : type exigé, autres marques écartées
const robes = [
  ...[8, 10, 12, 9, 11, 10, 7, 13, 10, 12].map((p) => it('Robe longue Zara fleurie', p, 'Zara')),
  it('Robe H&M', 6, 'H&M'), it('Jupe Zara', 9, 'Zara'), it('Lot de 5 robes Zara', 30, 'Zara'),
];
const e2 = E.estimate({ marque: 'Zara', type: 'robe', etat: 'bon état', recherche: 'Zara robe longue' }, robes);
console.log('     ', e2.est, e2.quick, e2.buyMax, e2.n, e2.conf, e2.flags);
ok(e2.n === 10 && e2.est >= 6 && e2.est <= 10, 'robe Zara bon état : ' + e2.est + ' sur ' + e2.n);
ok(e2.buyMax == null || e2.buyMax <= 4, 'petit prix : peu de marge');

// 4. Électronique : numéro de modèle (JBL Flip 5 ≠ Flip 6), accessoires écartés
const jbl = [
  ...[45, 50, 48, 52, 47, 49, 51].map((p) => it('JBL Flip 5 bleue', p, 'JBL')),
  ...[70, 75, 72].map((p) => it('JBL Flip 6', p, 'JBL')), it('Housse pour JBL Flip 5', 8, ''), it('JBL Flip 5 avec housse', 50, 'JBL'),
];
const e3 = E.estimate({ marque: 'JBL', modele: 'Flip 5', type: 'enceinte', etat: 'très bon état' }, jbl);
ok(e3.est >= 46 && e3.est <= 50 && !e3.comps.some((c) => /Flip 6|Housse pour/.test(c.title)), 'JBL Flip 5 : ' + e3.est);

// 5. Texte tapé, sans IA
const e4 = E.estimate({ ...E.parseQuery('Nike Air Max 90 42', items), typed: 'Nike Air Max 90 42' }, items);
ok(e4.est != null && !e4.comps.some((c) => /270|Ultra/.test(c.title)), 'texte tapé : ' + e4.est + ' (' + e4.flags.join(', ') + ')');

// 6. Trop peu d'annonces → pas de prix
const e5 = E.estimate({ marque: 'Hermès', type: 'sac', modele: 'Kelly 28' }, [it('Sac Hermès Kelly 28', 9000, 'Hermès')]);
ok(e5.est == null && e5.flags.length, 'trop peu d\'annonces → pas de prix');
ok(E.fakeRisk({ marque: 'Louis Vuitton' }) && !E.fakeRisk({ marque: 'Zara' }), 'marques copiées');

// 7. eBay vendus pris en compte
const eb = [52, 54, 50, 53, 51, 55].map((p) => ({ title: 'Nike Air Max 90 blanc', price: p }));
const e6 = E.estimate(info, items, { ebay: eb });
ok(e6.ebay && e6.ebay.n >= 5 && /eBay/.test(e6.basis), 'eBay vendus : ' + e6.est + ' (' + e6.basis + ')');
// 8. annonce exclue
const e7 = E.estimate(info, items, { exclude: items[0].id });
ok(!e7.comps.some((c) => c.id === items[0].id), 'annonce estimée exclue de ses comparables');
// 9. verdict
const v = E.verdict(30, e1);
ok(v.cls === 'affaire' && v.gain > 0, 'verdict achat 30 € : ' + JSON.stringify(v));
ok(E.verdict(70, e1).cls === 'cher', 'verdict achat 70 € trop cher');
ok(JSON.stringify(E.searchQueries({ marque: 'Zara', type: 'robe', recherche: 'Zara robe longue' }, '')) === '["Zara robe longue","Zara robe"]', 'requêtes ' + JSON.stringify(E.searchQueries({ marque: 'Zara', type: 'robe', recherche: 'Zara robe longue' }, '')));
console.log(fails ? `${fails} échec(s)` : 'tout est bon');
process.exit(fails ? 1 : 0);
