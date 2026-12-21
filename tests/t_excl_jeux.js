// Test d'interface : mots exclus dans Prix › Jeux vidéo (PR #5).
// Annonces simulées, aucune requête réseau. Vérifie le filtrage, le recalcul sans nouvelle requête et les données intactes.
const { JSDOM } = require('jsdom'); const fs = require('fs'); const A = require('path').join(__dirname, '../app/assets') + '/';
const html = fs.readFileSync(A + 'index.html', 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => fs.readFileSync(A + m[1], 'utf8'));
const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ''), { runScripts: 'outside-only', url: 'https://localhost/' });
const w = dom.window, errors = [];
w.addEventListener('error', (e) => errors.push(String(e.error)));
w.scrollTo = () => {};
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };

const before = {
  cotes: JSON.stringify({}),
  mescotes: JSON.stringify([{ id: 'a1', name: 'Pokémon Noire', plat: 'DS', want: 'cib', cote: 45, at: 1 }]),
  stock: JSON.stringify([{ id: 's1', name: 'Mario Kart Wii', buy: 5, est: 13, buyAt: '2026-11-01', where: 'Vinted', lot: 'Lot Wii' }]),
  flash: JSON.stringify({ a1: { box: 3, next: 0 } }),
  cotesV: '29',
};
for (const [k, v] of Object.entries(before)) w.localStorage.setItem(k, v);

let id = 5000;
// Date de mise en ligne lue comme sur Vinted (timestamp de la photo, en secondes) : annonces de 1 à 12 jours.
const mk = (title, p) => ({ id: id++, title, price: { amount: String(p), currency_code: 'EUR' }, status: 'Très bon état', favourite_count: 4, url: '/items/' + id, photo: { url: 'https://img/x.jpg', high_resolution: { timestamp: Math.round((Date.now() - (1 + (id % 12)) * 86400000) / 1000) } } });
const GOOD = [34, 35, 36, 37, 38, 35, 36, 37].map((p) => mk('Mario Kart 8 Deluxe Switch complet', p));
// (28 à 30 € : à 24–26 €, sous 70 % des « complet », elles sont déjà écartées comme « sans doute sans boîte » avant les mots exclus)
const RAYE = [28, 29, 30, 29].map((p) => mk('Mario Kart 8 Deluxe Switch envoi rapide', p));
let vintedCalls = 0;
w.Native = {
  vinted: (rid) => { vintedCalls++; setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, body: JSON.stringify({ items: [...GOOD, ...RAYE] }) })), 5); },
  page: (rid, tab, url) => setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, url, html: '<html></html>' })), 5),
  show: () => {},
};
scripts.forEach((c) => w.eval(c));
const $ = (x) => w.document.getElementById(x);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const txt = () => $('m').textContent.replace(/\s+/g, ' ');
const vintedRow = () => { const t = txt(); const m = /Annonces Vinted\s*\d+ en vente\s*(\d+(?:,\d+)?)\s*€/.exec(t); return m ? Number(m[1].replace(',', '.')) : null; };

(async () => {
  w.document.querySelector('[data-mode="one"]').click();
  $('q').value = 'Mario Kart 8 Deluxe Switch';
  $('f').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await wait(2500);
  const calls0 = vintedCalls;
  const p0 = vintedRow();
  ok($('exclWords'), 'champ « Mots exclus » affiché pour un jeu');
  ok(/Fiabilité \d+\/100/.test(txt()), 'score de fiabilité affiché (PR #8)');
  ok(/en ligne depuis \d+ j en médiane/.test(txt()), 'âge des annonces affiché (v41) : ' + (/en ligne depuis \d+ j en médiane/.exec(txt()) || [''])[0]);
  ok(/0 annonce écartée/.test(txt()), 'aucune annonce écartée au départ');

  $('exclWords').value = 'envoi, cassé';
  $('exclWords').dispatchEvent(new w.Event('change', { bubbles: true }));
  await wait(300);
  const p1 = vintedRow();
  ok(/4 annonces écartées/.test(txt()), 'mot « envoi » : 4 annonces écartées → ' + (/(\d+) annonces? écartées?/.exec(txt()) || [''])[0]);
  ok(p0 != null && p1 != null && p1 > p0, `prix Vinted remonte sans les « envoi rapide » (${p0} → ${p1} €)`);
  ok(vintedCalls === calls0, 'recalcul sans nouvelle requête Vinted');
  ok(JSON.parse(w.localStorage.getItem('excl')) === 'envoi, cassé', 'mots exclus enregistrés');

  $('exclEnabled').checked = false;
  $('exclEnabled').dispatchEvent(new w.Event('change', { bubbles: true }));
  await wait(300);
  ok(vintedRow() === p0 && /0 annonce écartée/.test(txt()), 'interrupteur coupé : prix d\'origine');

  for (const [k, v] of Object.entries(before)) {
    if (k === 'cotes') continue; // la cote du jeu affiché est mise en cache normalement
    ok(w.localStorage.getItem(k) === v, `« ${k} » inchangé`);
  }
  console.log('erreurs', errors);
  ok(!errors.length, 'aucune erreur JS');
  console.log(fails ? `${fails} échec(s)` : 'tout est bon');
  process.exit(fails ? 1 : 0);
})();
