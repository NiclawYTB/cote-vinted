// Test d'interface : Prix › Tout Vinted (texte, lien d'annonce, photo), fiche Recherche, et données existantes intactes.
const { JSDOM } = require('jsdom'); const fs = require('fs'); const A = require('path').join(__dirname, '../app/assets') + '/';
const html = fs.readFileSync(A + 'index.html', 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => fs.readFileSync(A + m[1], 'utf8'));
const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ''), { runScripts: 'outside-only', url: 'https://localhost/' });
const w = dom.window, errors = [];
w.addEventListener('error', (e) => errors.push(String(e.error)));
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };

// Données existantes de l'utilisateur (doivent rester identiques)
const before = {
  cotes: JSON.stringify({ 'ps5 god of war ragnarok|cib': { at: Date.now(), q: 'God of War Ragnarok PS5', e: { est: 19.5 }, s: {} } }),
  mescotes: JSON.stringify([{ id: 'a1', name: 'Pokémon Noire', plat: 'DS', want: 'cib', cote: 45, at: 1 }]),
  stock: JSON.stringify([{ id: 's1', name: 'Mario Kart Wii', buy: 5, est: 13, buyAt: '2026-11-01', where: 'Vinted', lot: 'Lot Wii' }]),
  flash: JSON.stringify({ a1: { box: 3, next: 0 } }),
  cotesV: '29',
};
for (const [k, v] of Object.entries(before)) w.localStorage.setItem(k, v);

let id = 1000;
const mk = (title, p, brand, status, fav = 5) => ({ id: id++, title, price: { amount: String(p), currency_code: 'EUR' }, brand_title: brand, status, favourite_count: fav, size_title: '42', url: '/items/' + id, photo: { url: 'https://img/x.jpg' } });
const AM = [
  ...[55, 58, 60, 62, 50, 65, 57, 59, 61, 54, 63, 56].map((p) => mk('Nike Air Max 90 blanc', p, 'Nike', 'Très bon état', 9)),
  ...[85, 90, 88, 92, 95, 87, 89].map((p) => mk('Nike Air Max 90 neuve', p, 'Nike', 'Neuf avec étiquette', 12)),
  mk('Nike Air Max 270 noire', 70, 'Nike', 'Très bon état'), mk('Lot 2 paires Air Max 90', 110, 'Nike', 'Bon état'),
];
const urls = [];
w.Native = {
  vinted: (rid, url) => {
    urls.push(url);
    setTimeout(() => {
      if (/\/api\/v2\/items\/777/.test(url)) {
        w.NativeCb(rid, JSON.stringify({ status: 200, body: JSON.stringify({ item: { id: 777, title: 'Baskets Nike Air Max 90 blanches', description: 'Portées 3 fois', price: { amount: '30.00' }, service_fee: { amount: '2.20' }, brand_title: 'Nike', size_title: '42', status: 'Très bon état', photos: [{ url: 'https://img/777.jpg' }], user: { login: 'bob' } } }) }));
        return;
      }
      w.NativeCb(rid, JSON.stringify({ status: 200, body: JSON.stringify({ items: AM }) }));
    }, 5);
  },
  page: (rid, tab, url) => setTimeout(() => {
    let h = '<html></html>';
    if (/ebay/.test(url)) h = ['52,00 EUR', '54,00 EUR', '50,00 EUR', '53,00 EUR', '51,00 EUR', '55,00 EUR'].map((p) => `<li class="s-card"><div class="s-card__title">Nike Air Max 90 blanc</div><span class="s-card__price">${p}</span></li>`).join('');
    w.NativeCb(rid, JSON.stringify({ status: 200, url, html: h }));
  }, 5),
  show: () => {},
};
scripts.forEach((c) => w.eval(c));
const $ = (x) => w.document.getElementById(x);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Attend qu'une condition soit vraie (les requêtes Vinted sont espacées de 1,5 s depuis la v41).
const until = async (f, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (f()) return true; } catch (_) {} await wait(100); } return false; };
const txt = (x) => $(x).textContent.replace(/\s+/g, ' ');

(async () => {
  w.document.querySelector('[data-mode="one"]').click();
  ok(!$('m').hidden && $('em').hidden && !$('oneG').hidden && $('oneT').hidden, 'Prix ouvre « Jeux vidéo » par défaut');
  w.document.querySelector('[data-pm="tout"]').click();
  ok($('m').hidden && !$('em').hidden && $('oneG').hidden && !$('oneT').hidden, 'bascule « Tout Vinted »');
  ok(/Dernières|photo/.test(txt('em')), 'écran d\'accueil de l\'estimateur');

  // 1. Texte tapé
  $('eq').value = 'Nike Air Max 90 blanche 42';
  $('econd').value = 'tbe';
  $('ef').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await wait(1500);
  const t1 = txt('em');
  console.log('     ', t1.slice(0, 420));
  ok(/Prix conseillé sur Vinted/.test(t1) && /5[5-9] €/.test(t1), 'estimation affichée (55–59 €)');
  ok(!/270/.test(t1) && !/Lot 2 paires/.test(t1), 'Air Max 270 et lot absents des comparables');
  ok(/eBay vendus/.test(t1), 'ligne eBay vendus');
  ok(/Vente rapide/.test(t1) && /Prix d'achat max/.test(t1), 'vente rapide et achat max');
  $('eprice').value = '25'; $('eprice').dispatchEvent(new w.Event('input'));
  ok(/Bonne affaire/.test(txt('em')), 'verdict avec prix d\'achat 25 €');
  // changement d'état sans nouvelle recherche
  const n0 = urls.length;
  $('econd').value = 'nwt'; $('econd').dispatchEvent(new w.Event('change'));
  ok(/8[5-9] €|9[0-2] €/.test(txt('em')) && urls.length === n0, 'neuf avec étiquette recalculé sans requête : ' + (/Prix conseillé sur Vinted (\d+) €/.exec(txt('em')) || [])[1]);
  const hist = JSON.parse(w.localStorage.getItem('estH') || '[]');
  ok(hist.length === 1 && hist[0].est > 0, 'historique à part (estH)');

  // 2. Lien d'annonce Vinted
  $('econd').value = '';
  $('eq').value = 'https://www.vinted.fr/items/777-baskets-nike';
  $('ef').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await until(() => /Coût de l'annonce/.test(txt('em')) && !w.VH.estimUI.state?.busy);
  await wait(300);
  const t2 = txt('em');
  console.log('     ', t2.slice(0, 380));
  ok(/Annonce : Baskets Nike Air Max 90/.test(t2) && $('eprice').value === '32,2', 'annonce lue, coût total 32,20 € (protection comprise)');
  ok(/Coût de l'annonce/.test(t2) && /très bon état/.test(t2), 'calcul sur le coût réel, état de l\'annonce');

  // 3. Photo (IA simulée)
  w.VH.ai.key = () => 'AIzaTEST_______________________';
  w.VH.ai.identifyItem = async () => ({ ok: true, item: { categorie: 'chaussures', type: 'baskets', marque: 'Nike', modele: 'Air Max 90', genre: 'homme', taille: '', couleur: 'blanc', matiere: '', etat: 'très bon état', defauts: '', recherche: 'Nike Air Max 90', titre: 'Nike Air Max 90 blanches homme', confiance: 'haute', autres: ['Chaussettes Nike'] } });
  w.VH.estimUI.fromImages([{ type: 'base64', media_type: 'image/jpeg', data: 'AAAA' }]);
  await until(() => /Titre d'annonce proposé/.test(txt('em')));
  await wait(300);
  const t3 = txt('em');
  console.log('     ', t3.slice(0, 300));
  ok(/Article reconnu/.test(t3) && /Titre d'annonce proposé/.test(t3) && /Chaussettes Nike/.test(t3), 'article reconnu, titre proposé, autres articles');
  ok($('eq').value === 'Nike Air Max 90', 'nom recherché remis dans le champ (corrigeable)');

  // 4. Jeu vidéo détecté → proposition de la cote jeux
  $('eq').value = 'Mario Kart 8 Deluxe Switch';
  $('ef').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await wait(800);
  ok(/Coter « Mario Kart 8 Deluxe Switch » en jeu vidéo/.test(txt('em')), 'jeu vidéo : renvoi vers la cote jeux');

  // 5. Fiche d'annonce (Recherche) pour un objet : estimateur utilisé
  w.document.querySelector('[data-mode="srch"]').click();
  ok($('em').hidden, 'estimateur caché hors de Prix');
  w.VH.vsearch.open({ id: 4242, title: 'Nike Air Max 90 blanc', price: 40, brand: 'Nike', cond: 'Très bon état', url: 'https://www.vinted.fr/items/4242', img: '' });
  await wait(1200);
  w.document.querySelector('[data-vest]').click();
  await until(() => /annonces Vinted comparables/.test($('vsheet').textContent));
  await wait(300);
  const t5 = $('vsheet').textContent.replace(/\s+/g, ' ');
  ok(/Revente estimée|Prix conseillé/.test(t5) && /annonces Vinted comparables/.test(t5), 'fiche Recherche : estimation Tout Vinted');

  // 6. Données existantes intactes
  for (const [k, v] of Object.entries(before)) ok(w.localStorage.getItem(k) === v, `« ${k} » inchangé`);
  console.log('erreurs', errors);
  ok(!errors.length, 'aucune erreur JS');
  console.log(fails ? `${fails} échec(s)` : 'tout est bon');
  process.exit(fails ? 1 : 0);
})();
