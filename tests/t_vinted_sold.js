// Ventes Vinted détectées (suivi vt:/vg:) : délai de 20 min entre deux observations, annonce revenue retirée,
// mots exclus appliqués. Annonces simulées, horloge simulée, aucune requête réseau.
const { JSDOM } = require('jsdom'); const fs = require('fs'); const A = require('path').join(__dirname, '../app/assets') + '/';
const html = fs.readFileSync(A + 'index.html', 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => fs.readFileSync(A + m[1], 'utf8'));
const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ''), { runScripts: 'outside-only', url: 'https://localhost/' });
const w = dom.window, errors = [];
w.addEventListener('error', (e) => errors.push(String(e.error)));
w.scrollTo = () => {};
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };

let clock = Date.parse('2026-12-19T10:00:00Z');
const realNow = w.Date.now;
w.Date.now = () => clock;

const mk = (id, title, p) => ({ id, title, price: { amount: String(p), currency_code: 'EUR' }, status: 'Très bon état', favourite_count: 2, url: '/items/' + id, photo: { url: 'https://img/x.jpg' } });
const ALL = [
  mk(9001, 'Mario Kart 8 Deluxe Switch complet', 35), mk(9002, 'Mario Kart 8 Deluxe Switch complet', 36),
  mk(9003, 'Mario Kart 8 Deluxe Switch complet', 37), mk(9004, 'Mario Kart 8 Deluxe Switch envoi rapide', 30),
  mk(9005, 'Mario Kart 8 Deluxe Switch complet', 38),
];
let shown = ALL;
w.Native = {
  vinted: (rid) => setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, body: JSON.stringify({ items: shown }) })), 5),
  page: (rid, tab, url) => setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, url, html: '<html></html>' })), 5),
  show: () => {},
};
scripts.forEach((c) => w.eval(c));
const $ = (x) => w.document.getElementById(x);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const txt = () => $('m').textContent.replace(/\s+/g, ' ');
const Q = 'Mario Kart 8 Deluxe Switch';
const gone = () => { const k = Object.keys(w.localStorage).find((x) => x.startsWith('vg:')); return k ? JSON.parse(w.localStorage.getItem(k)) : []; };
async function search() {
  for (const k of Object.keys(w.localStorage)) if (k.startsWith('ct:')) w.localStorage.removeItem(k); // cache expiré
  $('q').value = Q;
  $('f').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await wait(1500);
}

(async () => {
  w.document.querySelector('[data-mode="one"]').click();
  await search();
  ok(gone().length === 0, '1re recherche : rien de vendu');

  clock += 5 * 60000; shown = ALL.filter((i) => i.id !== 9002); await search();
  ok(gone().length === 0, 'annonce absente 5 min plus tard : pas comptée (simple glissement possible)');

  clock += 25 * 60000; await search();
  ok(gone().length === 1 && String(gone()[0].id) === '9002', '25 min plus tard, toujours absente : comptée comme vendue');

  clock += 30 * 60000; shown = ALL; await search();
  ok(gone().length === 0, 'annonce revenue : retirée des ventes détectées');

  clock += 30 * 60000; shown = ALL.filter((i) => i.id !== 9004 && i.id !== 9003); await search();
  ok(gone().length === 2, 'deux annonces disparues comptées');
  ok(/2 disparues/.test(txt()), 'fiche : 2 ventes détectées');
  $('exclWords').value = 'envoi';
  $('exclWords').dispatchEvent(new w.Event('change', { bubbles: true }));
  await wait(200);
  ok(/1 disparue/.test(txt()), 'mot exclu « envoi » : la vente détectée correspondante est écartée');

  w.Date.now = realNow;
  console.log('erreurs', errors);
  ok(!errors.length, 'aucune erreur JS');
  console.log(fails ? `${fails} échec(s)` : 'tout est bon');
  process.exit(fails ? 1 : 0);
})();
