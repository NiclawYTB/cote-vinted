// Précision de la cote jeux sur les ventes réelles et correction (gamecalib.js, v41).
// Ventes inventées (pas le vrai stock de l'utilisateur : ce dépôt est public).
const path = require('path'); const fs = require('fs');
const A = path.join(__dirname, '../app/assets') + '/';
const G = require(A + 'gamecalib.js');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
let n = 0;
const sale = (name, est, price, o = {}) => ({ id: 'i' + n++, name, plat: o.plat || '', buy: 2, buyAt: o.buyAt || '2026-11-20', where: 'Vinted', est, estAt: o.estAt || '2026-11-20', note: '', lot: o.lot || null, sold: { price, at: o.at || '2026-11-28', where: o.where || 'Vinted', fees: 0 } });

// 1. Reconnaître les jeux.
ok(G.isGameItem({ name: 'Mario kart deluxe 8 cartouche' }), '« Mario kart deluxe 8 cartouche » = jeu (mot cartouche)');
ok(G.isGameItem({ name: 'Mario kart deluxe 8' }), '« Mario kart deluxe 8 » = jeu (catalogue, mots dans le désordre)');
ok(G.isGameItem({ name: 'Just Dance 2015', lot: { id: 'l1' } }), 'article venu d\'un lot = jeu');
ok(G.isGameItem({ name: 'Wiimote blanche' }), 'Wiimote = accessoire de console');
ok(G.isGameItem({ name: 'Luigi\'s mansion 3 switch' }), 'console dans le nom');
ok(!G.isGameItem({ name: 'Doudou noire blauer' }), 'doudou : pas un jeu');
ok(!G.isGameItem({ name: 'Veste Carhartt Detroit' }), 'veste : pas un jeu');

// 2. Ventes groupées : 4 articles du même lot vendus 6,29 € chacun le même jour = une vente.
const lot = { id: 'lotA', name: 'Lot Wii' };
const grouped = [sale('Just Dance 2015', 4, 6.29, { lot }), sale('Wiimote blanche', 9, 6.29, { lot }), sale('Wiimote blanche', 9, 6.29, { lot }), sale('Nunchuk blanc', 4.5, 6.29, { lot })];
const m0 = G.measure(grouped, []);
ok(m0.n === 1 && m0.obs[0].est === 26.5 && m0.obs[0].sold === 25.16, `vente groupée : 1 vente, cote 26,5 € → vendu 25,16 € (${m0.obs[0].est} → ${m0.obs[0].sold})`);

// 3. Moins de 5 ventes : mesure affichée, pas de correction.
const few = [sale('Mario Kart Wii', 13, 13, { plat: 'Wii' }), sale('Minecraft Switch', 17, 19, { plat: 'Switch' }), sale('Doudou', 20, 30)];
const m1 = G.measure(few, []);
ok(m1.n === 2 && !m1.active && m1.f === 1, 'moins de 5 ventes de jeux : pas de correction (doudou ignoré)');

// 4. 8 ventes à 80 % de la cote : correction tirée vers 1 (8 / 13 du chemin), bornée.
const under = Array.from({ length: 8 }, (_, k) => sale(`Jeu ${k} Wii`, 10, 8, { plat: 'Wii', at: `2026-11-${10 + k}` }));
const m2 = G.measure(under, []);
ok(m2.active && m2.f === 0.87, `8 ventes à −20 % : facteur 0,87 (${m2.f})`);
ok(m2.medErr === 20 && m2.within20 === 8, 'écart médian 20 %, 8 ventes à ±20 %');
const way = Array.from({ length: 30 }, (_, k) => sale(`Jeu ${k} DS`, 10, 4, { plat: 'DS', at: `2026-10-${10 + (k % 18)}` }));
ok(G.measure(way, []).f === 0.8, 'facteur borné à 0,8 même si les ventes sont à −60 %');

// 5. Pas d'emballement : une cote déjà corrigée (0,87) est ramenée à sa valeur brute.
const hist = [{ at: Date.parse('2026-12-01'), f: 0.87 }];
const after = Array.from({ length: 8 }, (_, k) => sale(`Jeu ${k} Wii`, 8.7, 8, { plat: 'Wii', estAt: '2026-12-05', at: `2026-12-${10 + k}` }));
const m3 = G.measure(after, hist);
ok(Math.abs(m3.obs[0].est - 10) < 0.01 && m3.f === 0.87, `cote corrigée 8,70 € ramenée à 10 € : facteur stable (${m3.f})`);

// 6. Dans l'appli : cote corrigée affichée dans Prix, carte « Précision » dans Stock, calib.js ignore les jeux.
const { JSDOM } = require('jsdom');
const html = fs.readFileSync(A + 'index.html', 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => fs.readFileSync(A + m[1], 'utf8'));
function app(stock) {
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ''), { runScripts: 'outside-only', url: 'https://localhost/' });
  const w = dom.window, errors = [];
  w.addEventListener('error', (e) => errors.push(String(e.error))); w.scrollTo = () => {};
  if (stock) w.localStorage.setItem('stock', JSON.stringify(stock));
  let id = 1;
  w.Native = {
    vinted: (rid, url) => {
      const items = Array.from({ length: 10 }, (_, k) => ({ id: id++, title: 'Zelda Twilight Princess Wii complet', price: { amount: String(18 + (k % 5)), currency_code: 'EUR' }, status: 'Très bon état', favourite_count: 2, url: '/items/' + id, photo: { url: 'x' } }));
      setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, body: JSON.stringify({ items }) })), 5);
    },
    page: (rid, tab, url) => setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, url, html: '<html></html>' })), 5),
    show: () => {},
  };
  scripts.forEach((s) => w.eval(s));
  return { w, errors };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function cote(w) {
  w.document.querySelector('[data-mode="one"]').click();
  w.document.getElementById('q').value = 'Zelda Twilight Princess Wii';
  w.document.getElementById('f').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await wait(2500);
  const t = w.document.getElementById('m').textContent.replace(/\s+/g, ' ');
  const m = /Conseillé[^0-9]*(\d+(?:,\d+)?) €/.exec(t) || /Prix conseillé[^0-9]*(\d+(?:,\d+)?) €/.exec(t) || /(\d+(?:,\d+)?) €/.exec(t);
  return { t, price: m ? Number(m[1].replace(',', '.')) : null };
}
(async () => {
  const a = app(null), b = app(under);
  const ra = await cote(a.w), rb = await cote(b.w);
  ok(rb.price != null && ra.price != null && rb.price < ra.price, `Prix : cote corrigée d'après les ventes (${ra.price} → ${rb.price} €)`);
  ok(/corrigé d'après tes 8 ventes \(-13 %\)/i.test(rb.t), 'Prix : mention « corrigé d\'après tes 8 ventes (-13 %) »');
  b.w.document.querySelector('[data-mode="stock"]').click();
  await wait(200);
  const st = b.w.document.body.textContent.replace(/\s+/g, ' ');
  ok(/Précision de la cote jeux/.test(st) && /Écart médian entre cote et vente\s*20 %/.test(st), 'Stock : carte « Précision de la cote jeux »');
  ok(JSON.parse(b.w.localStorage.getItem('stock')).length === under.length, 'stock non modifié');
  const C = b.w.VH.calib;
  if (C && C.build) {
    const cal = C.build([...under, sale('Mario kart deluxe 8 cartouche', 30, 20)], null, Date.now());
    ok(!cal || !cal.n, 'calib.js (Tout Vinted) ignore les jeux, même sans console dans le nom');
  }
  console.log('erreurs', a.errors, b.errors);
  ok(!a.errors.length && !b.errors.length, 'aucune erreur JS');
  console.log(fails ? `${fails} échec(s)` : 'tout est bon');
  process.exit(fails ? 1 : 0);
})();
