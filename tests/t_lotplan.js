// Lot : vendre à l'unité ou en lot (v41). Fonctions pures + affichage dans l'onglet Lot (annonces simulées).
const path = require('path'); const fs = require('fs');
const LP = require(path.join(__dirname, '../app/assets/lotplan.js'));
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
const R = (list) => list.map(([q, e]) => ({ query: q + ' Wii', plat: 'Wii', est: e }));

// La pile de 14 jeux Wii achetée 19 € (cotes du 19/12).
const pile = R([['Samba de Amigo', 6.5], ['Real Stories Vétérinaire', 2.5], ['Sing 4', 3], ['Igor Le Jeu', 5], ['Pikmin 2', 20], ['The Garfield Show', 5], ['Lapins Crétins Show', 2.5], ['Cars Toon', 3], ['Donkey Kong Country Returns', 9.9], ['La Princesse et la Grenouille', 3], ['X Factor', 2], ['Super Paper Mario', 19.99], ['Dance Juniors', 2], ['Bratz Girlz Really Rock', 2.5]]);
const c = LP.compare(pile, 19, 'cib');
const by = Object.fromEntries(c.options.map((o) => [o.id, o]));
ok(by.unit.count === 14 && by.unit.revenue === 86.89, `tout à l'unité : 14 annonces, ${by.unit.revenue} €`);
ok(by.plan.count < by.unit.count && by.plan.revenue <= by.unit.revenue, `plan : ${by.plan.count} annonces, ${by.plan.revenue} €`);
ok(by.whole.count === 1 && by.whole.revenue === Math.floor(86.89 * LP.WHOLE_RATE), `un seul lot : ${by.whole.revenue} €`);
ok(c.best === 'plan' && /11 jeux à moins de 8 €/.test(c.why), 'conseil : plan (petits jeux regroupés) — ' + c.why);
ok(by.plan.profit === Math.round((by.plan.revenue - 19) * 100) / 100, 'bénéfice calculé sur le coût du lot');

ok(LP.compare(R([['Zelda Twilight Princess', 15], ['Mario Galaxy', 14], ['Xenoblade', 20]]), 20).best === 'unit', 'que des jeux à 8 € et plus : tout à l\'unité');
ok(LP.compare(R([['Wii Sports', 2.5], ['Wii Play', 3], ['Just Dance 3', 3], ['Sing 4', 3]]), 5).best === 'whole', 'que des petits jeux : un seul lot');
ok(LP.compare(R([['Inconnu', null]]), 5).best === null, 'pas de cote : pas de conseil');

// Affichage dans l'onglet Lot.
const { JSDOM } = require('jsdom'); const A = path.join(__dirname, '../app/assets') + '/';
const html = fs.readFileSync(A + 'index.html', 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => fs.readFileSync(A + m[1], 'utf8'));
const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ''), { runScripts: 'outside-only', url: 'https://localhost/' });
const w = dom.window, errors = [];
w.addEventListener('error', (e) => errors.push(String(e.error))); w.scrollTo = () => {};
let id = 1;
const PRICE = { 'zelda twilight princess wii': 15, 'super mario galaxy wii': 14, 'wii sports wii': 3, 'wii play wii': 3, 'sing 4 wii': 3 };
w.Native = {
  vinted: (rid, url) => {
    const q = decodeURIComponent((/search_text=([^&]*)/.exec(url) || [])[1] || '').replace(/\+/g, ' ');
    const p = PRICE[q.toLowerCase()] || 5;
    const items = Array.from({ length: 8 }, (_, k) => ({ id: id++, title: `${q} complet`, price: { amount: String(p + (k % 3) - 1), currency_code: 'EUR' }, status: 'Très bon état', favourite_count: 2, url: '/items/' + id, photo: { url: 'x' } }));
    setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, body: JSON.stringify({ items }) })), 5);
  },
  page: (rid, tab, url) => setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, url, html: '<html></html>' })), 5),
  show: () => {},
};
scripts.forEach((s) => w.eval(s));
const $ = (x) => w.document.getElementById(x);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  w.document.querySelector('[data-mode="lot"]').click();
  $('lq').value = ['Zelda Twilight Princess Wii', 'Super Mario Galaxy Wii', 'Wii Sports Wii', 'Wii Play Wii', 'Sing 4 Wii'].join('\n');
  $('lgo').click();
  const t0 = Date.now();
  while (Date.now() - t0 < 40000 && !/Vendre à l'unité ou en lot/.test(w.document.body.textContent)) await wait(200);
  const t = w.document.body.textContent.replace(/\s+/g, ' ');
  ok(/Vendre à l'unité ou en lot \?/.test(t), 'bloc « Vendre à l\'unité ou en lot ? » affiché');
  ok(/Tout à l'unité, 5 annonces/.test(t) && /Tout en un lot, 1 annonce/.test(t) && /Plan conseillé/.test(t), 'les trois façons de revendre sont listées');
  ok(/✓ Plan conseillé/.test(t), 'plan conseillé coché pour 2 gros jeux + 3 petits');
  console.log('erreurs', errors);
  ok(!errors.length, 'aucune erreur JS');
  console.log(fails ? `${fails} échec(s)` : 'tout est bon');
  process.exit(fails ? 1 : 0);
})();
