// Mots interdits de base (croix), catégories, console vendue avec le jeu, lots « et / & », réservé, sauvegarde complète,
// prix de vente non prérempli (v44). Annonces simulées, aucune requête réseau réelle.
const path = require('path'), fs = require('fs'), A = path.join(__dirname, '../app/assets') + '/';
const L = require(A + 'lot.js'), F = require(A + 'filtres.js'), X = require(A + 'exclusions.js'), SV = require(A + 'sauvegarde.js');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
const why = (q, t) => L.matchWhy(q, t, {}).why;
const MK = 'Mario Kart 8 Deluxe Switch';

// 1. Moteur jeux : écartés / gardés.
for (const t of ['Nintendo Switch avec Mario Kart 8 Deluxe', 'Switch + Mario Kart 8 Deluxe', 'Mario Kart 8 Deluxe et Zelda Breath of the Wild Switch', 'Mario Kart 8 Deluxe & Splatoon 2 Switch', 'Mario Kart 8 Deluxe et Minecraft Switch', 'Mario Kart 8 Deluxe Switch réservé Paul', 'Mario Kart 8 Deluxe Switch boîtier vide'])
  ok(why(MK, t), `écarté : « ${t} » (${why(MK, t)})`);
for (const t of [MK, 'Mario Kart 8 Deluxe Switch testé et fonctionnel', 'Mario Kart 8 Deluxe Switch et sa boîte', 'Jeu vidéo Mario Kart 8 Deluxe Switch', 'Switch - Mario Kart 8 Deluxe', 'Nintendo Switch Mario Kart 8 Deluxe', 'Mario Kart 8 Deluxe Switch envoi rapide et soigné', 'Jeu Nintendo Switch et Switch 2 Mario Kart 8 Deluxe'])
  ok(!why(MK, t), `gardé : « ${t} »`);
for (const [q, t] of [['Ratchet et Clank PS4', 'Ratchet & Clank PS4 et sa notice'], ['Mario et Sonic aux jeux olympiques Wii', 'Mario & Sonic aux Jeux Olympiques Wii'], ['La Princesse et la Grenouille Wii', 'La princesse et la grenouille Wii'], ['Zack et Wiki Wii', 'Zack & Wiki : le trésor de barbaros Wii'], ['FIFA 23 PS4', 'FIFA 23 PS4 compatible PS5']])
  ok(!why(q, t), `nom avec « et / & » gardé : « ${t} »`);
ok(why('Ratchet et Clank PS4', 'Ratchet & Clank PS4 et Spiderman PS4') === 'lot', 'Ratchet & Clank + Spiderman : lot');
ok(!X.matches('Jeu vidéo Mario Kart', X.parseWords('vide')) && X.matches('Boîtier vide', X.parseWords('vide')), 'mot « vide » : ne touche pas « jeu vidéo »');

// 2. Mots de base selon la recherche.
const lab = (k, q, o) => F.words(k, q, o).map((w) => w.label);
ok(['PS5', 'Switch', 'vide', 'cassé', 'HS', 'console'].every((w) => lab('jeu', 'FIFA 23 PS4').includes(w)), 'jeu PS4 : PS5, Switch, vide, cassé, HS, console');
ok(!lab('console', 'console ps4').includes('console') && lab('console', 'ps4').includes('manette'), 'console PS4 : « console » pas interdit, « manette » si');
ok(!lab('vet', 'robe zara').some((w) => /PS|Switch|console/.test(w)), 'vêtement : pas de mots de jeux vidéo');
ok(!lab('jeu', 'jeu wii HS').includes('HS'), 'mot écrit dans la recherche : jamais interdit');
ok(F.catOf({}, 'ps4') === 'console' && F.catOf({}, 'manette ps4') === 'acc' && F.catOf({}, MK) === 'jeu' && F.catOf({ type: 'robe' }, 'robe zara') === 'vet', 'catégorie devinée : console, accessoire, jeu, vêtement');
for (const t of ['PS4 Slim 500 Go', 'PS4 noire + 2 manettes', 'Nintendo Switch OLED blanche']) ok(F.isConsole(t), `console : « ${t} »`);
for (const t of ['FIFA 23 PS4', 'Manette PS4', 'Support console PS5', 'Mario Kart 8 Deluxe Switch']) ok(!F.isConsole(t), `pas une console : « ${t} »`);

// 3. Croix : le mot remis n'écarte plus, les autres si.
const ws = F.words('jeu', MK), off = [ws.find((w) => w.label === 'PS5').id, ws.find((w) => w.label === 'HS').id], st = F.stripper(ws, off);
const w2 = (t) => L.withStrip(st, () => why(MK, t) || (L.classifyCondition(t) === 'damaged' ? 'cassé' : null));
ok(!w2('Mario Kart 8 Deluxe PS5') && !w2('Mario Kart 8 Deluxe Switch HS') && w2('Mario Kart 8 Deluxe PS4') && w2('Mario Kart 8 Deluxe Switch cassé'), 'croix sur PS5 et HS : remis ; PS4 et cassé toujours écartés');
ok(why(MK, 'Mario Kart 8 Deluxe PS5') === 'autre console', 'hors du calcul de Prix : règle normale');

// 4. Sauvegarde.
const mem = (o) => { const m = new Map(Object.entries(o).map(([k, v]) => [k, JSON.stringify(v)])); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), json: (k) => JSON.parse(m.get(k) || 'null') }; };
const a = mem({ stock: [{ id: 's1', name: 'Wii Play', buy: 1, sold: null }], mescotes: [{ id: 'm1', name: 'Pokémon', cote: 45, at: 5 }], flash: { m1: { box: 3 } }, excl: 'cassé', aiKey: 'SECRET' });
const txt = SV.make(a);
ok(!/SECRET/.test(txt), 'la clé IA n\'est pas dans la sauvegarde');
const b = mem({}); let r = SV.restore(b, txt);
ok(r.stock === 1 && r.cotes === 1 && r.flash === 1 && b.json('excl') === 'cassé' && b.json('flash').m1.box === 3, 'téléphone vide : tout revient');
const c = mem({ stock: [{ id: 's1', name: 'Wii Play', buy: 1, sold: { price: 5, at: '2026-12-20' } }, { id: 's2', name: 'Zelda' }], mescotes: [{ id: 'm1', name: 'Pokémon', cote: 50, at: 9 }], flash: { m1: { box: 5 } } });
r = SV.restore(c, txt);
ok(c.json('stock').length === 2 && c.json('stock')[0].sold.price === 5, 'vieille sauvegarde : une vente faite depuis n\'est pas perdue');
ok(c.json('mescotes')[0].cote === 50 && c.json('flash').m1.box === 5, 'cote et flashcards plus récentes gardées');
ok(SV.restore(mem({}), '[{"id":"x","name":"Mario","buy":3}]').stock === 1 && SV.restore(mem({}), '{"mescotes":[{"id":"y","name":"Zelda","cote":12,"at":1}]}').cotes === 1, 'anciennes sauvegardes (stock seul, cotes seules) acceptées');
ok(SV.restore(mem({}), 'bla') === null, 'texte illisible refusé');
ok(SV.due(a).due && !SV.due(mem({})).due, 'rappel : jamais sauvegardé oui, rien à sauvegarder non');
const now = Date.now(); a.setItem('svAt', String(now - 6 * 864e5)); ok(!SV.due(a, now).due, 'rappel : pas à 6 jours'); a.setItem('svAt', String(now - 7 * 864e5)); ok(SV.due(a, now).due, 'rappel : à 7 jours');

// 5. Dans l'appli.
const { JSDOM } = require('jsdom');
const html = fs.readFileSync(A + 'index.html', 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => fs.readFileSync(A + m[1], 'utf8'));
const w = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ''), { runScripts: 'outside-only', url: 'https://localhost/' }).window, errors = [];
w.addEventListener('error', (e) => errors.push(String(e.error))); w.scrollTo = () => {};
let copied = ''; w.document.execCommand = () => { copied = w.document.querySelector('body > textarea').value; return true; };
w.localStorage.setItem('stock', JSON.stringify([{ id: 'k1', name: 'Wiimote blanche', plat: 'Wii', buy: 3, buyAt: '2026-12-01', where: 'Vinted', est: 9, note: '', lot: null, sold: null }]));
w.localStorage.setItem('mescotes', JSON.stringify([{ id: 'm1', name: 'Pokémon Noire', plat: 'DS', want: 'cib', cote: 45, at: 1 }]));
let id = 100; const calls = [];
const mk = (title, p) => ({ id: id++, title, price: { amount: String(p), currency_code: 'EUR' }, status: 'Très bon état', favourite_count: 1, url: '/items/' + id, photo: { url: 'x' }, user: { login: 'u' + id } });
const PS4 = [['Console PS4 500 Go', 100], ['PS4 Slim noire', 110], ['PS4 500 Go avec manette', 105], ['Console Playstation 4', 95], ['PS4 + 2 manettes', 115], ['PS4', 100], ['FIFA 23 PS4', 8], ['GTA V PS4', 12], ['Uncharted 4 PS4', 9], ['God of War PS4', 11], ['Manette PS4', 25], ['Boîte vide PS4', 10], ['PS4 HS pour pièces', 30], ['Console PS5', 350]];
const MKI = [...[33, 35, 34, 36, 35, 37].map((p) => [MK, p]), ['Mario Kart 8 Deluxe PS5', 36], [MK + ' HS', 10]];
w.Native = { vinted: (rid, u) => { calls.push(decodeURIComponent(u)); setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, body: JSON.stringify({ items: (/ps4/i.test(u) ? PS4 : MKI).map(([t, p]) => mk(t, p)) }) })), 5); },
  page: (rid, t, url) => setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, url, html: '<html></html>' })), 5), show: () => {} };
scripts.forEach((s) => w.eval(s));
const $ = (x) => w.document.getElementById(x), wait = (ms) => new Promise((f) => setTimeout(f, ms)), T = (x) => $(x).textContent.replace(/\s+/g, ' ');
const until = async (f, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (f()) return true; } catch (_) {} await wait(100); } return false; };
const click = (el) => el.dispatchEvent(new w.Event('click', { bubbles: true }));
(async () => {
  // Prix › Jeux vidéo
  w.document.querySelector('[data-mode="one"]').click();
  $('q').value = MK; $('f').dispatchEvent(new w.Event('submit', { cancelable: true })); await wait(2500);
  const kept = () => +/Vinted\s*(\d+) en vente/.exec(T('m'))[1];
  const k0 = kept(), n0 = calls.length, chip = (root, re) => [...$(root).querySelectorAll('[data-bw]')].find((b2) => re.test(b2.textContent));
  ok(k0 === 6 && chip('m', /^PS5/) && chip('m', /^HS/), `Prix : 6 annonces, mots « PS5 » et « HS » affichés avec leur croix (${k0})`);
  click(chip('m', /^PS5/)); await wait(100);
  ok(kept() === 7 && chip('m', /^\+ PS5/), 'croix sur PS5 : l\'annonce PS5 compte, le mot peut être remis');
  ok(calls.length === n0, 'recalcul sans requête');
  click(chip('m', /^\+ PS5/)); await wait(100);
  ok(kept() === 6 && JSON.parse(w.localStorage.getItem('exclOff')).length === 0, 'mot remis : retour au départ');
  // Tout Vinted
  w.document.querySelector('[data-pm="tout"]').click();
  $('eq').value = 'ps4'; $('ef').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await until(() => !w.VH.estimUI._st.busy && w.VH.estimUI._st.res); await wait(300);
  const S = w.VH.estimUI._st, comps = () => S.res.comps.map((x) => x.title);
  ok(S.res.est >= 85 && S.res.est <= 115, `Tout Vinted « ps4 » : prix d'une console, pas d'un jeu (${S.res.est} €)`);
  ok(comps().includes('PS4 Slim noire') && !comps().some((t) => /FIFA|Manette PS4|vide|HS|PS5/.test(t)), 'comparée aux seules consoles PS4');
  ok(calls.some((u) => /console\+?.?ps4/i.test(u)), 'recherche envoyée : « console PS4 »');
  const n1 = calls.length;
  $('ecat').value = 'jeu'; $('ecat').dispatchEvent(new w.Event('change')); await until(() => !S.busy && S.res); await wait(200);
  ok(comps().length && !comps().some((t) => /Console|500 Go|Manette PS4/.test(t)), 'catégorie « Jeux vidéo » choisie : plus de consoles ni de manettes');
  ok(calls.length - n1 <= 2, `catégorie changée : ${calls.length - n1} recherche au plus`);
  ok($('ecat').options.length === F.CATS.length + 1, 'liste des catégories complète');
  // Recherche
  w.document.querySelector('[data-mode="srch"]').click();
  $('vq').value = 'ps4'; $('vform').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await until(() => $('vm').querySelector('[data-item]')); await wait(200);
  const cards = () => [...$('vm').querySelectorAll('[data-item] .vt')].map((x) => x.textContent), n2 = calls.length;
  ok(cards().includes('FIFA 23 PS4') && cards().includes('PS4') && !cards().some((t) => /PS5|HS|vide/.test(t)), 'Recherche « ps4 » : jeux et consoles visibles, PS5, HS et boîte vide masqués');
  ok(/masquées/.test(T('vm')), 'nombre d\'annonces masquées affiché');
  $('vcat').value = 'console'; $('vcat').dispatchEvent(new w.Event('change'));
  ok(cards().length === 6 && calls.length === n2, `Recherche › Consoles : ${cards().length} consoles, sans requête`);
  click(chip('vm', /^HS/)); ok(true, 'croix dans Recherche');
  // Stock : prix de vente vide, correction, sauvegarde
  w.document.querySelector('[data-mode="stock"]').click(); await wait(100);
  ok(/Aucune sauvegarde/.test(T('sm')), 'rappel de sauvegarde affiché');
  click($('sm').querySelector('[data-act="sell"]'));
  const pr = $('sm').querySelector('[name="price"]');
  ok(pr.value === '' && /Cote : 9 €/.test(T('sm')), 'prix de vente vide, cote rappelée dessous');
  click($('sm').querySelector('[data-act="sold"]')); ok(/Indique le prix de vente/.test(T('sm')), 'prix vide refusé');
  $('sm').querySelector('[name="price"]').value = '6,29'; click($('sm').querySelector('[data-act="sold"]')); await wait(50);
  const s1 = () => JSON.parse(w.localStorage.getItem('stock'))[0];
  ok(s1().sold.price === 6.29, 'vente enregistrée au vrai prix');
  w.document.querySelector('[data-sf="sold"]').click(); click($('sm').querySelector('[data-act="edit"]'));
  $('sm').querySelector('[name="soldPrice"]').value = '7'; click($('sm').querySelector('[data-act="save"]')); await wait(50);
  ok(s1().sold.price === 7 && s1().sold.where === 'Vinted', 'prix de vente corrigé avec « Modifier »');
  click($('sm').querySelector('[data-act="backup"]')); await wait(50);
  const d = JSON.parse(copied);
  ok(d.stock.length === 1 && d.mescotes.length === 1 && /1 article, 1 cote/.test(T('sm')), 'un bouton : stock et cotes copiés ensemble');
  ok(!/Aucune sauvegarde/.test(T('sm')), 'rappel parti après la sauvegarde');
  ok(w.localStorage.getItem('mescotes') === JSON.stringify([{ id: 'm1', name: 'Pokémon Noire', plat: 'DS', want: 'cib', cote: 45, at: 1 }]), 'Mes cotes intact');
  console.log('erreurs', errors); ok(!errors.length, 'aucune erreur JS');
  console.log(fails ? `${fails} échec(s)` : 'tout est bon');
  process.exit(fails ? 1 : 0);
})();
