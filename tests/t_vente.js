// Vendre le stock (vente.js + stockapp.js, v45) : À faire, prix affiché, vente groupée, bilan. Stock inventé, aucune requête réelle.
const path = require('path'), fs = require('fs'), A0 = path.join(__dirname, '../app/assets') + '/';
const V = require(A0 + 'vente.js'), K = require(A0 + 'stock.js'), A = require(A0 + 'annonce.js'), G = require(A0 + 'gamecalib.js'), SV = require(A0 + 'sauvegarde.js'), CAL = require(A0 + 'calib.js');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
const DAY = 864e5, now = Date.now(), ago = (n) => new Date(now - n * DAY).toISOString().slice(0, 10), R = A.reglages(null);
let n = 0;
const it = (name, o = {}) => ({ id: 'a' + n++, name, plat: '', buy: 5, buyAt: ago(5), where: 'Vinted', est: null, estAt: null, note: '', lot: null, sold: null, ...o });

// 1. Baisse et liste À faire.
ok(V.baisse(12, 29, 10) === null && V.baisse(12, 34, 10).price === 11 && V.baisse(20, 65, 10).price === 16 && V.baisse(20, 400, 10).price === 14, 'baisse : rien avant 30 jours, 10 % par tranche, 30 % au plus');
ok(V.baisse(1, 90, 10) === null && V.baisse(2, 31, 5).price === 1.5, 'petits prix : jamais sous 1 €, toujours une vraie baisse');
const S = [
  it('Zelda Switch', { buy: 10, buyAt: ago(80), est: 30, estAt: ago(3), ask: { price: 12, at: ago(34) } }),
  it('FIFA 14 PS3', { buy: 9, buyAt: ago(40), est: 9, estAt: ago(3) }),
  it('Doudoune noire', { buy: 25, buyAt: ago(70) }),
  it('Sing 4 Wii', { buy: 1 }),
  it('Pikmin 2 Wii', { buy: 3, est: 20, estAt: ago(45) }),
  it('Wii Play', { buy: 2, buyAt: ago(90), est: 5, estAt: ago(2), ask: { price: 6, at: ago(4) } }),
  it('Mario Kart Wii', { buy: 7, est: 15, estAt: ago(1) }),
  it('Halo 3 Xbox 360', { buy: 4, buyAt: ago(200), est: 6, estAt: ago(1), ask: { price: 8, at: ago(130) } }),
  it('Vendu PS4', { buy: 50, buyAt: ago(100), sold: { price: 60, at: ago(1), where: 'Vinted', fees: 0 } }),
  it('Vieil article', { buyAt: undefined, est: 5, estAt: undefined }),
];
const T = V.aFaire(S, R, now), by = Object.fromEntries(T.map((t) => [t.it.name, t]));
ok(T.map((t) => t.it.name).join() === 'Doudoune noire,Zelda Switch,FIFA 14 PS3,Halo 3 Xbox 360,Sing 4 Wii,Pikmin 2 Wii', 'ordre : ceux qui dorment par argent immobilisé, puis sans cote, puis vieilles cotes');
ok(by['Zelda Switch'].jours === 34 && by['Zelda Switch'].to === 11 && by['Zelda Switch'].act === 'annonce', 'en vente 12 € depuis 34 jours : 11 €');
ok(by['FIFA 14 PS3'].to === 8 && by['FIFA 14 PS3'].perte === 1, 'baisse sous le prix d\'achat : perte calculée');
ok(by['Doudoune noire'].act === 'recote1' && by['Pikmin 2 Wii'].act === 'recote1' && by['Halo 3 Xbox 360'].act === 'sell', 'une seule action par ligne : Coter, Vendu');
ok(!by['Wii Play'] && !by['Mario Kart Wii'] && !by['Vendu PS4'] && !by['Vieil article'], 'prix changé il y a 4 jours, article récent, vendu, sans date : rien à faire');
ok(V.aFaire([], R, now).length === 0, 'stock vide : liste vide');

// 2. Prix affiché : facultatif, date gardée si le prix ne change pas.
const a1 = it('x'); V.setAsk(a1, null); ok(!('ask' in a1), 'pas de prix affiché : champ absent');
V.setAsk(a1, 12, ago(34)); V.setAsk(a1, 12); ok(a1.ask.at === ago(34), 'même prix : la date reste'); V.setAsk(a1, 10); ok(a1.ask.at === ago(0), 'prix changé : date du jour');
const csv = K.toCsv([a1, it('vieux')]).split('\n');
ok(csv.every((l) => l.split(';').length === csv[0].split(';').length) && /;10;/.test(csv[1]) && /^Jeu;Console;Achat;Date achat;Acheté sur;Cote;Vendu;Date vente;Vendu sur;Frais;Bénéfice;Jours;Lot;/.test(csv[0]), 'CSV : colonnes ajoutées à la fin');
const old = { ...a1 }; delete old.ask;
ok(K.merge([a1], [old]).items[0].ask.price === 10 && K.merge([a1], [{ ...a1, ask: null }]).items[0].ask === null, 'fusion : vieille sauvegarde sans le champ, prix gardé');
const mem = (o) => { const m = new Map(Object.entries(o).map(([k, v]) => [k, JSON.stringify(v)])); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const s1 = mem({ stock: [a1] }); SV.restore(s1, JSON.stringify([old])); ok(JSON.parse(s1.getItem('stock'))[0].ask.price === 10, 'restauration d\'une vieille sauvegarde : prix affiché gardé');
const s2 = mem({}); SV.restore(s2, SV.make(s1)); ok(JSON.parse(s2.getItem('stock'))[0].ask.price === 10, 'sauvegarde complète : prix affiché dedans');

// 3. Vente groupée : partage au centime, calibration juste.
const cents = (a) => Math.round(a.reduce((x, y) => x + y, 0) * 100);
ok(V.partage([{ est: 10 }, { est: 10 }, { est: 10 }], 10).join() === '3.34,3.33,3.33', 'partage au centime près');
for (const t of [0.05, 7.77, 19.99, 123.45]) ok(cents(V.partage([{ est: 3 }, { est: 7.5 }, { buy: 2 }, {}], t)) === Math.round(t * 100), `somme des parts = ${t} €`);
const g = V.vendreEnsemble([it('Zelda Wii', { est: 20 }), it('Sing 4 Wii', { est: 5 }), it('Wii Play', { est: 5 })], { price: 24, at: ago(1), where: 'Vinted', fees: 0 }, 'g1');
ok(g.map((x) => x.sold.price).join() === '16,4,4' && g.every((x) => x.sold.grp.n === 3), '24 € partagés 16 / 4 / 4');
const one = G.measure(g, []);
ok(one.n === 1 && one.obs[0].est === 30 && one.obs[0].sold === 24 && one.obs[0].grouped, 'précision : une seule vente, 24 € pour 30 € de cotes');
const twice = V.vendreEnsemble([it('FIFA 14 PS3', { est: 4 }), it('FIFA 15 PS3', { est: 4 })], { price: 6, at: ago(1), where: 'Vinted' }, 'g2');
const third = V.vendreEnsemble([it('NBA 2K14 PS3', { est: 4 }), it('GTA 5 PS3', { est: 4 })], { price: 6, at: ago(1), where: 'Vinted' }, 'g3');
ok(G.measure([...twice, ...third], []).n === 2, 'deux ventes groupées le même jour au même prix : deux ventes');
ok(G.measure(g.slice(1), []).n === 0, 'article manquant : vente groupée ignorée');
ok(G.measure(V.vendreEnsemble([it('Zelda Wii', { est: 20 }), it('Doudoune noire', { est: 30 })], { price: 40, at: ago(1), where: 'Vinted' }, 'g4'), []).n === 0
  && G.measure(V.vendreEnsemble([it('Zelda Wii', { est: 20 }), it('Sing 4 Wii')], { price: 20, at: ago(1), where: 'Vinted' }, 'g5'), []).n === 0, 'jeu + vêtement, ou article sans cote : la correction n\'est pas faussée');
const vets = Array.from({ length: 8 }, (_, k) => it('Doudoune noire ' + k, { est: 30 }));
ok(CAL.build(V.vendreEnsemble(vets, { price: 80, at: ago(1), where: 'Vinted' }, 'g6'), null, now).n === 0, 'Tout Vinted : vente groupée hors calibration');

// 4. Aperçu et bilan.
ok(V.apercu([{ buy: 5, est: 20 }], 15, 1).profit === 9 && V.apercu([{ buy: 5, est: 20 }], 15, 1).ecart === -25 && V.apercu([{ buy: 5 }], 15).ecart === null && V.apercu([{ buy: 5 }], null) === null, 'aperçu : bénéfice et écart avec la cote');
const so = (plat, buy, price, d, o = {}) => it('J ' + plat, { plat, buy, buyAt: ago(d + 1), sold: { price, at: ago(1), where: 'Vinted', fees: 0 }, ...o });
const B = V.bilan([so('Switch', 10, 20, 4), so('Switch', 10, 25, 10), so('Switch', 10, 5, 30), so('PS4', 2, 9, 3), ...g], V.parConsole);
ok(B.ok.length === 1 && B.ok[0].nom === 'Switch' && B.ok[0].profit === 20 && B.ok[0].jours === 10, 'bilan Switch : 3 ventes, +20 €, 10 jours (médiane)');
ok(B.peu.length === 2 && B.peu.find((x) => x.nom !== 'PS4').ventes === 1, 'une vente groupée de 3 articles compte pour une vente : pas de bilan');

// 5. Dans l'appli.
const { JSDOM } = require('jsdom');
const html = fs.readFileSync(A0 + 'index.html', 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => fs.readFileSync(A0 + m[1], 'utf8'));
const w = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ''), { runScripts: 'outside-only', url: 'https://localhost/' }).window, errors = [];
w.addEventListener('error', (e) => errors.push(String(e.error))); w.scrollTo = () => {};
let copied = '', calls = 0, id = 1;
w.document.execCommand = () => { copied = w.document.querySelector('body > textarea').value; return true; };
w.localStorage.setItem('stock', JSON.stringify([
  it('Mario kart deluxe 8 cartouche', { id: 'mk', buy: 15, buyAt: ago(40), est: 30, estAt: ago(3) }),
  it('Doudoune noire', { id: 'dd', buy: 25 }),
  it('Sing 4 Wii', { id: 's4', plat: 'Wii', buy: 1, est: 4, estAt: ago(1) }), it('Just Dance 3 Wii', { id: 'jd', plat: 'Wii', buy: 1, est: 8, estAt: ago(1) }),
]));
w.Native = { vinted: (rid) => { calls++; setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, body: JSON.stringify({ items: [40, 42, 45, 44].map((p) => ({ id: id++, title: 'Doudoune noire', price: { amount: String(p) }, status: 'Très bon état', url: '/items/' + id })) }) })), 5); },
  page: (rid, t, url) => setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, url, html: '<html></html>' })), 5), show: () => {} };
scripts.forEach((s) => w.eval(s));
const $ = (x) => w.document.getElementById(x), q = (s) => $('sm').querySelector(s), txt = () => $('sm').textContent.replace(/\s+/g, ' ').replace(/ /g, ' ');
const wait = (ms) => new Promise((f) => setTimeout(f, ms)), click = (el) => el.dispatchEvent(new w.Event('click', { bubbles: true }));
const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
const stock = () => Object.fromEntries(JSON.parse(w.localStorage.getItem('stock')).map((x) => [x.id, x]));
(async () => {
  w.document.querySelector('[data-mode="stock"]').click(); await wait(50);
  ok(/À faire/.test(txt()) && /En stock depuis 40 jours, cote 30 €\. Essaie 27 €/.test(txt()) && !/plus de 60 jours/.test(txt()), 'volet « À faire » avec baisse proposée, ancienne phrase partie');
  ok(calls === 0, 'aucune requête à l\'ouverture');
  // Annonce
  click(q('[data-todo][data-id="mk"]'));
  ok($('annt').value === 'Mario Kart 8 Deluxe' && /Console pas notée/.test(txt()) && $('annp').value === '27', 'annonce : console non inventée, prix baissé repris');
  click(q('[data-act="anncon"][data-v="switch"]'));
  ok($('annt').value === 'Nintendo Switch : Mario Kart 8 Deluxe' && stock().mk.plat === 'Switch' && stock().mk.name === 'Mario kart deluxe 8 cartouche', 'console touchée : titre complété, nom de l\'article intact');
  type($('annd'), 'Ma phrase.\n' + $('annd').value); click(q('[data-v="teste"]'));
  ok(/^Ma phrase\.\nVendu sans boîte\. Testé, fonctionne très bien\.\nEnvoi rapide/.test($('annd').value), 'puce « Testé » : phrase ajoutée, texte tapé gardé');
  click(q('[data-k="title"]')); ok(copied === 'Nintendo Switch : Mario Kart 8 Deluxe' && q('[data-k="title"]').textContent === 'Copié', 'bouton Copier : titre seul');
  type($('annp'), '12'); ok(/À ce prix, tu perds 3 €/.test(txt()), 'sous le prix d\'achat : perte écrite en clair');
  type($('annp'), '26,5'); click(q('[data-k="price"]')); ok(copied === '26,5', 'prix copié sans le signe €');
  click(q('[data-act="annask"]')); ok(stock().mk.ask.price === 26.5 && stock().mk.ask.at === ago(0), 'mise en vente notée');
  type($('annfin'), 'Envoi le lendemain.'); click(q('[data-act="annfin"]:not(textarea)'));
  ok(JSON.parse(w.localStorage.getItem('annonce')).fin === 'Envoi le lendemain.' && /Envoi le lendemain\.$/.test($('annd').value) && !/Vinted Go/.test($('annd').value), 'phrase de fin changée et mémorisée');
  click(q('[data-act="annback"]'));
  ok(/En vente 26,50 € depuis aujourd'hui/.test(txt()) && !q('[data-todo][data-id="mk"]'), 'retour : prix affiché sur l\'article, plus rien à faire pour lui');
  // Coter depuis À faire
  click(q('[data-todo][data-id="dd"]')); await wait(3000);
  ok(calls <= 2 && stock().dd.est > 0 && !q('[data-todo][data-id="dd"]'), `Coter : cote notée sur l'article (${stock().dd.est} €), ${calls} recherche(s)`);
  // Vente : aperçu
  click(q('.sitem [data-act="sell"][data-id="jd"]')); type(q('.sitem [name="price"]'), '6');
  ok(/Bénéfice \+5 €25 % sous la cote \(8 €\)/.test(txt()) && q('.sitem [name="price"]').value === '6', 'vente : bénéfice et écart en direct');
  click(q('[data-act="cancel"]'));
  // Vente groupée
  click(q('[data-act="pick"]')); click(q('[data-act="pickone"][data-id="s4"]'));
  ok(q('[data-act="bundle"]').disabled, 'un seul article : pas de vente groupée');
  click(q('[data-act="pickone"][data-id="jd"]')); ok(/2 articles, cote 12 €/.test(txt()), 'deux articles choisis');
  click(q('[data-act="annlot"]')); ok(/^Nintendo Wii : lot de 2 jeux/.test($('annt').value) && /- Sing 4/.test($('annd').value), 'annonce du lot'); click(q('[data-act="annsold"]'));
  click(q('[data-act="bundlesold"]')); ok(/Indique le prix total/.test(txt()) && !stock().s4.sold, 'prix vide refusé');
  type(q('.bundle [name="price"]'), '9'); ok(q('[data-part="s4"]').textContent.replace(/\s/g, ' ') === '3 €' && /Bénéfice \+7 €25 % sous la cote/.test(txt()), 'partage affiché pendant la frappe');
  click(q('[data-act="bundlesold"]'));
  ok(stock().s4.sold.price === 3 && stock().jd.sold.price === 6 && stock().s4.sold.grp.id === stock().jd.sold.grp.id, 'vente groupée enregistrée : 3 € + 6 €');
  ok(/Moins de 3 ventes, trop peu pour juger : Wii \(1\)/.test(txt()), 'bilan : dit qu\'il n\'y a pas assez de ventes');
  w.document.querySelector('[data-sf="sold"]').click(); click(q('[data-act="unsell"][data-id="s4"]'));
  ok(!stock().s4.sold && !stock().jd.sold, 'vente groupée annulée : tous les articles reviennent');
  // Formulaire
  w.document.querySelector('[data-sf="stock"]').click(); click(q('.sitem [data-act="edit"][data-id="mk"]'));
  q('[name="ask"]').value = '20'; q('[name="askAt"]').value = ago(35); click(q('[data-act="save"]'));
  ok(stock().mk.ask.price === 20 && stock().mk.ask.at === ago(35) && stock().mk.plat === 'Switch' && /En vente 20 € depuis 35 jours/.test(txt()), 'Modifier : prix affiché et date, console choisie gardée');
  console.log('erreurs', errors); ok(!errors.length, 'aucune erreur JS');
  console.log(fails ? `${fails} échec(s)` : 'tout est bon');
  process.exit(fails ? 1 : 0);
})();
