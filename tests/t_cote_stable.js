// Même jeu = même cote : cache complet, démarrage de l'appli, onglet Prix = onglet Lot, catalogue → Prix.
// Annonces simulées, aucune requête réseau.
const { JSDOM } = require('jsdom'); const fs = require('fs'); const A = require('path').join(__dirname, '../app/assets') + '/';
const html = fs.readFileSync(A + 'index.html', 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => fs.readFileSync(A + m[1], 'utf8'));
const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ''), { runScripts: 'outside-only', url: 'https://localhost/' });
const w = dom.window, errors = [];
w.addEventListener('error', (e) => errors.push(String(e.error)));
w.scrollTo = () => {};
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Mémoire du téléphone avant l'ouverture de l'appli.
const H = 3600000, mem = { 'ct:lbc:jeu a': 20, 'ct:lbc:jeu b': 30, 'vt:zelda wii': 72, 'vt:vieux jeu': 24 * 70 };
for (const [k, h] of Object.entries(mem)) w.localStorage.setItem(k, JSON.stringify({ at: Date.now() - h * H, items: {}, res: { status: 'ok', items: [] } }));

// 96 annonces : les 40 plus récentes vers 30 €, les autres vers 36 €. Neuf vers 50 €, occasion Micromania à 40 €.
let id = 9000, calls = 0; const urls = [];
const mk = (title, p, status = 'Très bon état') => ({ id: id++, title, price: { amount: String(p), currency_code: 'EUR' }, status, favourite_count: 2, url: '/items/' + id, photo: { url: 'https://img/x.jpg' } });
const items = Array.from({ length: 96 }, (_, k) => (k % 12 === 11 ? mk('Mario Kart 8 Deluxe Switch', 48 + (k % 5), 'Neuf avec étiquette') : mk('Mario Kart 8 Deluxe Switch', (k < 40 ? 29 : 35) + (k % 3))));
const micro = '<div class="product-tile"><a class="pdp-link">Mario Kart 8 Deluxe Switch - Occasion</a><span>Occasion 39,99 €</span></div>';
w.Native = {
  vinted: (rid, url) => { calls++; urls.push(decodeURIComponent(url)); setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, body: JSON.stringify({ items }) })), 5); },
  page: (rid, tab, url) => setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, url, html: /micromania/.test(url) ? micro : '<html></html>' })), 5),
  show: () => {},
};
scripts.forEach((c) => w.eval(c));
const $ = (x) => w.document.getElementById(x);
const Q = 'Mario Kart 8 Deluxe Switch';
const prix = () => { const m = /Prix conseillé sur Vinted\s*(\d+(?:,\d+)?)\s*€/.exec($('m').textContent.replace(/\s+/g, ' ')); return m ? Number(m[1].replace(',', '.')) : null; };
async function coter(q) { $('q').value = q; $('f').dispatchEvent(new w.Event('submit', { cancelable: true })); await wait(1800); return prix(); }
const etat = (v) => { $('pcref').value = v; $('pcref').dispatchEvent(new w.Event('change')); };

(async () => {
  // 1. Démarrage : le cache de moins de 24 h et le suivi des ventes restent.
  const left = Object.keys(w.localStorage);
  ok(left.includes('ct:lbc:jeu a') && !left.includes('ct:lbc:jeu b'), 'démarrage : cache de 20 h gardé, cache de 30 h supprimé');
  ok(left.includes('vt:zelda wii') && !left.includes('vt:vieux jeu'), 'démarrage : suivi des ventes gardé (3 jours), abandonné après 60 jours');

  // 2. Rouvrir le même jeu donne la même cote, sans nouvelle requête.
  w.document.querySelector('[data-mode="one"]').click();
  const p1 = await coter(Q), c1 = calls, p2 = await coter(Q);
  ok(p1 != null && p1 === p2, `cote identique depuis le cache (${p1} € puis ${p2} €)`);
  ok(calls === c1, 'aucune requête Vinted de plus');
  const saved = JSON.parse(w.localStorage.getItem('ct:vinted:' + Q.toLowerCase())).res.items;
  ok(saved.length === 96 && saved.every((i) => !('img' in i)), `96 annonces gardées, sans photo (${saved.length})`);

  // 3. Prix = Lot, dans les trois états (neuf : le prix d'occasion de Micromania ne plafonne plus la cote).
  for (const want of ['cib', 'loose', 'neuf']) {
    etat(want); await wait(100);
    const raw = {}; for (const s of ['vinted', 'lbc', 'ebay', 'pricecharting', 'micromania']) { const c = JSON.parse(w.localStorage.getItem(`ct:${s}:${Q.toLowerCase()}`) || 'null'); if (c && c.res.status === 'ok') raw[s] = c.res.items; }
    const lot = w.VH.lot.estimateWant(Q, raw, want).e.est;
    ok(raw.micromania && prix() === lot, `${want} : Prix ${prix()} € = Lot ${lot} €`);
  }
  etat('cib');

  // 4. Catalogue → Prix : la recherche porte sur le bon jeu.
  const g = w.VH.catalog.consoles.find((c) => c.id === 'switch').games.find((x) => /Breath/.test(x.name));
  w.document.querySelector('[data-mode="cat"]').click();
  w.VH.catalogUI.open('switch'); await wait(200);
  const b = w.document.querySelector(`[data-game="${g.id}"]`);
  b.dispatchEvent(new w.Event('click', { bubbles: true })); await wait(200);
  ok($('q').value === g.s, `catalogue « ${g.name} » → Prix cherche « ${$('q').value} »`);

  console.log('erreurs', errors);
  ok(!errors.length, 'aucune erreur JS');
  console.log(fails ? `${fails} échec(s)` : 'tout est bon');
  process.exit(fails ? 1 : 0);
})();
