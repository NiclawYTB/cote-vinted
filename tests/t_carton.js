// Game Boy, GBA, NES, Super Nintendo, N64 : « sans boîte » par défaut dans Prix, Lot et Recherche, prix complet si le nom le dit.
// Annonces simulées à partir de vrais prix Leboncoin, aucune requête réseau.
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

const EM = [['Pokémon émeraude', 90], ['Pokémon émeraude', 125], ['Pokemon Emeraude', 95], ['Pokémon émeraude GBA', 80], ['Pokemon Emeraude GBA', 110], ['Pokémon Version Emeraude', 110], ['Pokemon version Emeraude', 100], ['Pokémon émeraude original', 120],
  ['Pokémon Émeraude GBA Complet', 350], ['Pokémon Émeraude Game Boy Advance complet', 350], ['Pokémon émeraude en boite', 400]];
const MK = [33, 35, 35, 36, 32, 35, 38].map((p) => ['Mario Kart 8 Deluxe Switch', p]);
let id = 7000;
const mk = ([title, p]) => ({ id: id++, title, price: { amount: String(p), currency_code: 'EUR' }, status: 'Très bon état', favourite_count: 2, url: '/items/' + id, photo: { url: 'https://img/x.jpg' } });
const vin = { em: EM.map(mk), mk: MK.map(mk) };
let calls = 0;
w.Native = {
  vinted: (rid, url) => { calls++; setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, body: JSON.stringify({ items: /meraude/i.test(decodeURIComponent(url)) ? vin.em : vin.mk }) })), 5); },
  page: (rid, tab, url) => setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, url, html: '<html></html>' })), 5),
  show: () => {},
};
// Cotes gardées par la v41 : celle d'Émeraude (fausse) doit être refaite, celle de Mario Kart reprise sans nouvelle recherche.
const old = (name, est) => ({ name, want: 'cib', at: Date.now() - 3600000, m: 3, e: { est, basis: 'annonces', flags: [], conf: 'moyenne', confWhy: [] }, s: {} });
w.localStorage.setItem('cotes', '{}');
scripts.forEach((c) => w.eval(c));
const K = w.VH.cotes, L = w.VH.lot, $ = (x) => w.document.getElementById(x);
w.localStorage.setItem('cotes', JSON.stringify({ [K.key('Mario Kart 8 Deluxe Switch', 'cib')]: old('Mario Kart 8 Deluxe Switch', 31), [K.key('Pokémon Émeraude GBA complet', 'cib')]: old('Pokémon Émeraude GBA complet', 92) }));
const txt = (x) => $(x).textContent.replace(/\s+/g, ' ');
const prix = () => { const m = /Prix conseillé sur Vinted\s*(\d+(?:,\d+)?)\s*€/.exec(txt('m')); return m ? Number(m[1].replace(',', '.')) : null; };
async function coter(q) { $('q').value = q; $('f').dispatchEvent(new w.Event('submit', { cancelable: true })); await wait(1800); return prix(); }
const etat = async (v) => { $('pcref').value = v; $('pcref').dispatchEvent(new w.Event('change')); await wait(100); };

(async () => {
  // 1. Prix
  w.document.querySelector('[data-mode="one"]').click();
  const p1 = await coter('Pokémon Émeraude GBA');
  ok($('pcref').value === 'loose' && p1 >= 80 && p1 <= 110, `Prix : Émeraude cotée sans boîte par défaut (${p1} €)`);
  const m1 = /Avec sa boîte en carton : (\d+) €/.exec(txt('m'));
  ok(m1 && +m1[1] >= 280, `le prix avec la boîte est affiché à côté (${m1 && m1[1]} €)`);
  ok(JSON.parse(w.localStorage.getItem('pcref') || '"cib"') === 'cib', 'le réglage « Complet » de l’utilisateur n’est pas modifié');
  await etat('cib');
  const p2 = prix(), m2 = /Cartouche sans sa boîte : (\d+) €/.exec(txt('m'));
  ok(p2 >= 280 && m2 && +m2[1] === p1, `« Complet » choisi à la main : ${p2} €, cartouche rappelée à ${m2 && m2[1]} €`);
  await coter('Mario Kart 8 Deluxe Switch');
  ok($('pcref').value === 'cib' && !/Cartouche sans sa boîte|boîte en carton/.test(txt('m')), 'jeu Switch ensuite : « Complet », sans mention de la boîte');
  const p3 = await coter('Pokémon Émeraude GBA complet');
  ok($('pcref').value === 'cib' && p3 === p2, `« complet » dans le nom : ${p3} €`);
  await coter('Pokémon Émeraude GBA');
  ok($('pcref').value === 'loose', 'nouvelle recherche sans précision : retour à « Sans boîte »');

  // 2. Lot
  w.document.querySelector('[data-mode="lot"]').click();
  w.localStorage.setItem('cotes', JSON.stringify({ [K.key('Mario Kart 8 Deluxe Switch', 'cib')]: old('Mario Kart 8 Deluxe Switch', 31), [K.key('Pokémon Émeraude GBA complet', 'cib')]: old('Pokémon Émeraude GBA complet', 92) }));
  $('lcond').value = 'cib';
  $('lq').value = 'Pokémon Émeraude GBA\nPokémon Émeraude GBA complet\nMario Kart 8 Deluxe Switch';
  const c0 = calls;
  $('lgo').click(); await wait(4500);
  const cells = [...$('lm').querySelectorAll('td.c')].map((x) => Number((/(\d+(?:,\d+)?)/.exec(x.textContent) || [])[1]));
  ok(cells[0] === p1 && cells[1] === p2, `Lot : ${cells[0]} € sans précision, ${cells[1]} € avec « complet » (l'ancienne cote à 92 € n'est plus reprise)`);
  ok(cells[2] === 31, `Lot : cote Switch de la v41 reprise telle quelle (${cells[2]} €)`);
  ok(calls === c0, 'aucune requête Vinted de plus pour ces trois lignes');
  ok(/cotés sans boîte/.test(txt('lm')), 'le Lot explique pourquoi ces jeux sont cotés sans boîte');
  const names = [...$('lm').querySelectorAll('td.g')].map((x) => x.textContent);
  ok(/cartouche sans boîte/.test(names[0]) && /avec sa boîte/.test(names[1]) && !/boîte/.test(names[2]), 'Lot : l’état retenu est écrit sous chaque jeu concerné');
  // Titres du plan de revente : ne pas annoncer « Complet » pour une cartouche.
  const plan = w.VH.lotplan.plan([{ query: 'Pokémon Émeraude GBA', plat: 'GBA', est: 92, want: L.wantFor('Pokémon Émeraude GBA', 'cib') }, { query: 'Mario Kart 8 Deluxe Switch', plat: 'Switch', est: 31 }], 50, 'cib');
  ok(/^Game Boy Advance : Pokémon Émeraude \(sans boîte\)$/.test(plan.solo[0].title) && plan.solo[1].title === 'Nintendo Switch : Mario Kart 8 Deluxe', `plan de revente : « ${plan.solo[0].title} » et « ${plan.solo[1].title} »`);

  // 3. Recherche : fiche d'une annonce. État proposé d'après le titre, choix à la main respecté, fiche suivante remise à zéro.
  w.document.querySelector('[data-mode="srch"]').click();
  const fiche = async (search, re) => {
    $('vq').value = search; $('vq').closest('form').dispatchEvent(new w.Event('submit', { cancelable: true })); await wait(2500);
    const b = [...$('vm').querySelectorAll('[data-item]')].find((x) => re.test(x.textContent)); if (!b) return null;
    b.dispatchEvent(new w.Event('click', { bubbles: true })); await wait(2500);
    return $('vwant') && $('vwant').value;
  };
  const estimer = async (v) => { if (v) $('vwant').value = v; $('vsheet').querySelector('[data-vest]').dispatchEvent(new w.Event('click', { bubbles: true })); await wait(3500); const m = /(\d+(?:,\d+)?) €/.exec(txt('vsheet').split('Estimer')[2] || txt('vsheet').split('Estimer').pop()); return { want: $('vwant').value, prix: m && +m[1].replace(',', '.') }; };
  ok(await fiche('pokemon emeraude gba', /Pokémon émeraude GBA/) === 'loose', 'Recherche : « Pokémon émeraude GBA » proposée sans boîte');
  const r1 = await estimer(), r2 = await estimer('cib');
  ok(r1.want === 'loose' && r2.want === 'cib', `Recherche : estimation sans boîte puis « Complet » choisi à la main (${r1.prix} € puis ${r2.prix} €)`);
  $('vsheet').querySelector('[data-vclose]').dispatchEvent(new w.Event('click', { bubbles: true }));
  ok(await fiche('mario kart 8 deluxe switch', /Mario Kart/) === 'cib', 'Recherche : fiche Switch suivante en « Complet »');

  console.log('erreurs', errors);
  ok(!errors.length, 'aucune erreur JS');
  console.log(fails ? `${fails} échec(s)` : 'tout est bon');
  process.exit(fails ? 1 : 0);
})();
