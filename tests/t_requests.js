// Nombre et rythme des requêtes vers Vinted (v41). Le compte Vinted de l'utilisateur a reçu un avertissement pour
// activité automatisée : ce test empêche de remettre des recherches automatiques ou des rafales.
// Annonces simulées, aucune requête réseau réelle.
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
const until = async (f, ms = 30000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { if (f()) return true; } catch (_) {} await wait(100); } return false; };

// Une veille radar active, avec l'ancien réglage « arrière-plan » allumé : rien ne doit partir tout seul.
w.localStorage.setItem('radar', JSON.stringify([{ id: 'w1', q: 'lot jeux wii', max: 30, kind: 'lot', on: true, at: 1, n: 0 }]));
w.localStorage.setItem('rbg', 'true');
w.localStorage.setItem('revery', '1');

const calls = []; // { url, start, end }
let open = 0, maxOpen = 0;
const radarCalls = [];
let id = 100;
const mk = (title, p) => ({ id: id++, title, price: { amount: String(p), currency_code: 'EUR' }, status: 'Très bon état', favourite_count: 1, url: '/items/' + id, photo: { url: 'https://img/x.jpg' }, user: { login: 'x' } });
w.Native = {
  vinted: (rid, url) => {
    const c = { url: String(url), start: Date.now(), end: 0 }; calls.push(c);
    open++; maxOpen = Math.max(maxOpen, open);
    const q = decodeURIComponent((/search_text=([^&]*)/.exec(url) || [])[1] || '').replace(/\+/g, ' ');
    const items = Array.from({ length: 10 }, (_, k) => mk(`${q} complet`, 20 + k));
    setTimeout(() => { open--; c.end = Date.now(); w.NativeCb(rid, JSON.stringify({ status: 200, body: JSON.stringify({ items }) })); }, 30);
  },
  page: (rid, tab, url) => setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, url, html: '<html></html>' })), 5),
  show: () => {},
  radar: (v) => { radarCalls.push(v); return true; },
  notifOk: () => true, batteryOk: () => true, deal: () => {},
};
scripts.forEach((c) => w.eval(c));
const $ = (x) => w.document.getElementById(x);
const vintedSearches = () => calls.filter((c) => /search_text=/.test(c.url));

(async () => {
  // 1. Radar : aucune recherche automatique, service d'arrière-plan coupé.
  await wait(6000);
  ok(calls.length === 0, `radar : aucune requête Vinted en 6 s avec une veille active (${calls.length})`);
  ok(radarCalls.length && radarCalls.every((v) => v === 0), 'service « Radar actif » coupé au démarrage (Native.radar(0))');

  // 2. Prix : 1 requête Vinted par jeu, et 0 pour le même jeu relancé (cache 24 h).
  w.document.querySelector('[data-mode="one"]').click();
  $('q').value = 'Mario Kart 8 Deluxe Switch';
  $('f').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await until(() => vintedSearches().length >= 1 && !open);
  await wait(1500);
  ok(vintedSearches().length === 1, `Prix : une seule recherche Vinted pour un jeu (${vintedSearches().length})`);
  $('q').value = 'Mario Kart 8 Deluxe Switch';
  $('f').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await wait(2500);
  ok(vintedSearches().length === 1, 'Prix : même jeu relancé = cote réutilisée, aucune requête');

  // 3. Lot de 6 jeux : une requête à la fois, au moins 1,5 s entre deux.
  const before = calls.length;
  w.document.querySelector('[data-mode="lot"]').click();
  $('lq').value = ['Zelda Twilight Princess Wii', 'Super Mario Galaxy Wii', 'Wii Sports Wii', 'Pikmin 2 Wii', 'Just Dance 3 Wii', 'Sing 4 Wii'].join('\n');
  $('lgo').click();
  await until(() => calls.length - before >= 6 && !open, 60000);
  await wait(500);
  const lot = calls.slice(before);
  const gaps = lot.slice(1).map((c, k) => c.start - lot[k].end);
  ok(lot.length === 6, `Lot : 6 requêtes pour 6 jeux (${lot.length})`);
  ok(maxOpen === 1, `jamais deux requêtes Vinted en même temps (max ${maxOpen})`);
  ok(gaps.every((g) => g >= 1450), `au moins 1,5 s entre deux requêtes (min ${Math.min(...gaps)} ms)`);

  // 4. Radar à la main : une recherche par appui, pas deux dans la même minute.
  w.document.querySelector('[data-mode="srch"]').click();
  w.document.querySelector('[data-src="radar"]').click();
  const b2 = vintedSearches().length;
  $('rscan').click();
  await until(() => vintedSearches().length > b2 && !open);
  await wait(2000);
  const afterFirst = vintedSearches().length;
  ok(afterFirst - b2 === 1, `radar : « Chercher maintenant » = 1 recherche (${afterFirst - b2})`);
  $('rscan').click();
  await wait(300);
  ok(/Attends \d+ s/.test($('rm').textContent), 'radar : message « Attends … s »');
  await wait(2200);
  ok(vintedSearches().length === afterFirst, 'radar : second appui dans la minute refusé');

  // 5. Tout Vinted : au plus 2 recherches (la première + une élargie), plus de pages 2 et 3.
  w.document.querySelector('[data-mode="one"]').click();
  const tv = w.document.querySelector('[data-pmode="tout"]');
  if (tv) tv.click();
  const b3 = vintedSearches().length;
  $('eq').value = 'veste Carhartt Detroit';
  $('ef').dispatchEvent(new w.Event('submit', { cancelable: true }));
  await until(() => vintedSearches().length > b3 && !open, 20000);
  await wait(6000);
  const n3 = vintedSearches().length - b3;
  ok(n3 >= 1 && n3 <= 2, `Tout Vinted : ${n3} recherche(s) Vinted (2 au plus)`);
  ok(!vintedSearches().slice(b3).some((c) => /[?&]page=[23]\b/.test(c.url)), 'Tout Vinted : pas de pages 2 ou 3');

  console.log('erreurs', errors);
  ok(!errors.length, 'aucune erreur JS');
  console.log(fails ? `${fails} échec(s)` : 'tout est bon');
  process.exit(fails ? 1 : 0);
})();
