// Onglet Lot (v45) à l'écran : une seule recherche par jeu, boîte étrangère, prix à la main, achat max, bénéfice, copies,
// derniers lots repris sans requête, lot de 40 jeux. Annonces simulées, aucune requête réseau.
const { JSDOM } = require('jsdom'); const fs = require('fs'); const A = require('path').join(__dirname, '../app/assets') + '/';
const html = fs.readFileSync(A + 'index.html', 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => fs.readFileSync(A + m[1], 'utf8'));
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [];
let calls = [], renders = 0;
const PRICE = { 'mario kart 7 3ds': 25, 'zelda ocarina of time 3ds': 40, 'pokemon x 3ds': 30, 'sing 3ds': 6, 'cars 3ds': 5, 'igor 3ds': 5, 'bratz 3ds': 4 };
// store : contenu du téléphone, gardé d'un lancement à l'autre.
function launch(store) {
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ''), { runScripts: 'outside-only', url: 'https://localhost/' });
  const w = dom.window;
  w.addEventListener('error', (e) => errors.push(String(e.error))); w.scrollTo = () => {};
  for (const [k, v] of Object.entries(store || {})) w.localStorage.setItem(k, v);
  let id = 1;
  w.Native = {
    vinted: (rid, url) => {
      const q = decodeURIComponent((/search_text=([^&]*)/.exec(url) || [])[1] || '').replace(/\+/g, ' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      calls.push(q);
      const p = PRICE[q];
      const items = p ? Array.from({ length: 9 }, (_, k) => ({ id: id++, title: `${q} complet`, price: { amount: String(p + (k % 3) - 1), currency_code: 'EUR' }, status: 'Très bon état', favourite_count: 2, url: '/items/' + id, photo: { url: 'x' } })) : [];
      setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, body: JSON.stringify({ items }) })), 5);
    },
    page: (rid, tab, url) => setTimeout(() => w.NativeCb(rid, JSON.stringify({ status: 200, url, html: '<html></html>' })), 5),
    show: () => {},
  };
  w.document.execCommand = () => { const ta = [...w.document.querySelectorAll('body > textarea')].pop(); w.copied = ta && ta.value; return true; };
  scripts.forEach((s) => w.eval(s));
  const $ = (x) => w.document.getElementById(x), q = (s) => w.document.querySelector(s);
  const change = (x, v) => { $(x).value = v; $(x).dispatchEvent(new w.Event('change', { bubbles: true })); };
  const input = (x, v) => { $(x).value = v; $(x).dispatchEvent(new w.Event('input', { bubbles: true })); };
  const click = (s) => (typeof s === 'string' ? q(s) : s).dispatchEvent(new w.Event('click', { bubbles: true }));
  const text = () => $('lm').textContent.replace(/\s+/g, ' ');
  const cells = () => [...$('lm').querySelectorAll('td.c')].map((x) => { const m = /(\d+(?:,\d+)?)\s*€/.exec(x.textContent); return m ? +m[1].replace(',', '.') : null; });
  const run = async (list) => { if (list) input('lq', list); click('#lgo'); await wait(50); const t0 = Date.now(); while ($('lgo').disabled && Date.now() - t0 < 60000) await wait(50); await wait(50); };
  const get = (k) => JSON.parse(w.localStorage.getItem(k) || 'null');
  return { w, $, q, change, input, click, text, cells, run, get };
}
const num = (t, re) => { const m = re.exec(t); return m ? +m[1].replace(',', '.') : null; };

(async () => {
  let a = launch();
  a.click('[data-mode="lot"]');
  // 1. Doublons, quantités, langue écrite : une recherche par jeu, même quand le site ne trouve rien.
  await a.run(['Mario Kart 7 3DS', 'Jeu Introuvable 3DS', 'Zelda Ocarina of Time 3DS', 'Pokémon X 3DS', 'Sing 3DS', 'Cars 3DS', 'Igor 3DS', 'Bratz 3DS', 'Mario Kart 7 3DS allemand', 'mario kart 7 3ds', 'Jeu Introuvable 3DS (DE)'].join('\n'));
  ok(calls.length === 8 && new Set(calls).size === 8, `11 lignes, 8 jeux différents : ${calls.length} recherches Vinted`);
  ok(calls.every((c) => !/allemand|\bde\b/.test(c)), 'le mot de langue n\'est pas envoyé au site');
  const names = [...a.$('lm').querySelectorAll('td.g')].map((x) => x.textContent), c0 = a.cells();
  ok(/^Mario Kart 7 3DS x2/.test(names[0]) && /2 exemplaires/.test(names[0]), `doublon : « ${names[0]} »`);
  const fr = c0[0], de = c0[8];
  ok(fr > 15 && de === Math.floor(fr * 0.8) && /boîte étrangère, -20 %/.test(names[8]), `boîte allemande : ${de} € au lieu de ${fr} €, mention affichée`);
  const val = () => num(a.text(), /Valeur(\d+(?:,\d+)?) €/);
  ok(val() === c0.reduce((s, v) => s + (v || 0), 0) + fr, `valeur : le doublon compte deux fois (${val()} €)`);
  const K = a.w.VH.cotes;
  ok(K.get('Mario Kart 7 3DS', 'cib').e.est === fr, 'la cote enregistrée reste celle de la version française');
  ok(!/Bénéfice prévu/.test(a.text()) && /Achat max du lot : 40 % de la valeur/.test(a.text()), 'sans prix demandé : pas de bénéfice, règle d\'achat écrite');

  // 2. Prix demandé.
  a.input('lprice', '19,50 €');
  const plan = a.w.VH.lotplan, t1 = a.text();
  const ben = num(t1, /\+(\d+(?:,\d+)?) €, x/), rev = num(t1, /revente à (\d+(?:,\d+)?) €/), mult = num(t1, /, x(\d+,\d)/);
  ok(ben != null && Math.abs(ben - (rev - 19.5)) < 0.01 && rev < val() && Math.abs(mult - rev / 19.5) < 0.051, `bénéfice ${ben} €, x${mult}, sur le plan conseillé (${rev} €), pas la somme (${val()} €)`);
  ok(/3 jeux font \d+ % de la valeur/.test(t1) || /4 jeux font \d+ % de la valeur/.test(t1), 'jeux qui font la valeur : ' + (/\d jeux font[^:]*:[^.]*/.exec(t1) || [''])[0]);
  a.input('lprice', '');
  ok(!/Bénéfice prévu/.test(a.text()), 'prix effacé : bénéfice retiré');
  a.input('lprice', '19,50 €');

  // 3. Achat max réglable.
  const max = () => num(a.text(), /Achat max du lot[^€]*€ ou moins\)(\d+) €/) ?? num(a.text(), /de la valeur(\d+) €/);
  const nego = () => num(a.text(), /1re offre(\d+(?:,\d+)?) €/);
  const m40 = max(), n40 = nego();
  a.change('lrate', '50');
  ok(max() > m40 && nego() > n40 && /50 % de la valeur/.test(a.text()) && a.get('lotRate') === 50, `50 % : achat max ${m40} → ${max()} €, 1re offre ${n40} → ${nego()} €, mémorisé`);
  a.change('lrate', '40');

  // 4. Tout le lot en boîtes étrangères, sauf une ligne.
  const n0 = calls.length;
  a.change('lbox', 'etr');
  const c1 = a.cells();
  ok(c1[0] === de && c1[2] < c0[2], 'lot « boîtes étrangères » : toutes les lignes baissent');
  a.click('tr[data-i="2"]'); a.click('[data-lbx="fr"]');
  ok(a.cells()[2] === c0[2], 'une ligne remise en boîte française dans le détail');
  a.input('lcut', '30'); a.$('lcut').blur(); a.$('lcut').dispatchEvent(new a.w.Event('focusout', { bubbles: true })); await wait(400);
  ok(a.cells()[0] === Math.floor(fr * 0.7) && a.get('lotCut') === 30, `décote réglée à 30 % : ${a.cells()[0]} €`);
  a.input('lcut', '20'); a.$('lcut').dispatchEvent(new a.w.Event('focusout', { bubbles: true })); await wait(400);
  a.change('lbox', '');
  a.change('lcond', 'loose'); await wait(100);
  ok(!/boîte étrangère, -/.test([...a.$('lm').querySelectorAll('td.g')].map((x) => x.textContent).join()), 'sans boîte : pas de décote');
  a.change('lcond', 'cib'); await wait(100);
  ok(a.cells()[0] === fr, 'retour à « Complets » : mêmes prix');

  // 5. Prix à la main.
  a.click('tr[data-i="1"]');
  a.$('lhand').focus(); a.input('lhand', '12,5');
  ok(a.w.document.activeElement === a.$('lhand') && a.$('lhand').value === '12,5', 'la case reste ouverte pendant la saisie');
  a.click('[data-lhand="ok"]');
  ok(a.cells()[1] === 12.5 && /ton prix/.test(a.$('lm').querySelectorAll('td.g')[1].textContent), 'jeu sans cote : ton prix est utilisé');
  a.click('tr[data-i="0"]'); a.input('lhand', '10'); a.click('[data-lhand="ok"]');
  const v2 = val();
  ok(v2 === c0.slice(1).reduce((s, v) => s + (v || 0), 0) + 20 + 12.5, `valeur avec tes prix : ${v2} €`);
  a.click('[data-lhand="keep"]');
  const mine = a.get('mescotes');
  ok(mine.length === 1 && mine[0].name === 'Mario Kart 7 3DS' && mine[0].cote === 10 && mine[0].plat === '3DS' && mine[0].want === 'cib', 'gardé dans Mes cotes');
  a.input('lhand', '11'); a.click('[data-lhand="ok"]'); a.click('[data-lhand="keep"]');
  ok(a.get('mescotes').length === 1 && a.get('mescotes')[0].cote === 11 && a.get('mescotes')[0].id === mine[0].id, 'déjà dans Mes cotes : mis à jour, pas de doublon');
  a.click('tr[data-i="8"]'); a.input('lhand', '9'); a.click('[data-lhand="ok"]'); a.click('[data-lhand="keep"]');
  ok(a.get('mescotes').length === 2 && a.get('mescotes').some((m) => m.name === 'Mario Kart 7 3DS' && m.cote === 11), 'prix d\'une boîte étrangère gardé à part de la version française');
  a.click('[data-lhand="app"]');
  ok(a.cells()[8] === de, 'retour au prix de l\'appli');
  ok(K.get('Mario Kart 7 3DS', 'cib').e.est === fr, 'cote enregistrée toujours intacte');
  ok(calls.length === n0, 'aucune requête pour tous ces réglages');

  // 6. Copies et message.
  a.click('[data-lcopy="list"]');
  ok(/^2x Mario Kart 7 3DS\nJeu Introuvable 3DS\n/.test(a.w.copied) && !/€/.test(a.w.copied), 'copier la liste, sans prix');
  a.click('[data-lcopy="price"]');
  ok(/2x Mario Kart 7 3DS : 11 € pièce/.test(a.w.copied) && new RegExp(`Total : ${String(val()).replace('.', ',')}0? €`).test(a.w.copied) && /Achat max : \d+ €/.test(a.w.copied), 'copier liste + prix');
  a.click('[data-lcopy="table"]');
  ok(/\| 2x Mario Kart 7 3DS \| 3DS \|.*11 € — ton prix/.test(a.w.copied), 'copier le tableau');
  a.click('[data-lmsg="0"]');
  ok(/confirmer pour ces jeux/.test(a.w.copied) && /Zelda Ocarina of Time 3DS/.test(a.w.copied) && /quelle langue/.test(a.w.copied), 'message : confirmer les jeux qui comptent');

  // 7. Mise en stock.
  const v3 = val();
  a.click('#lstock');
  const stock = a.get('stock');
  ok(stock.length === 11 && Math.round(stock.reduce((s, i) => s + (i.est || 0), 0) * 100) / 100 === v3 && Math.abs(stock.reduce((s, i) => s + i.buy, 0) - 19.5) < 0.1, `11 articles au stock, valeur ${v3} €, coût réparti`);
  ok(stock.filter((i) => i.note === 'Boîte étrangère').length === 2, 'boîte étrangère notée dans le stock');

  // 8. Derniers lots : relance de l'appli, cotes encore en mémoire puis perdues.
  a.w.VH.cotes.flush();
  ok(a.get('lotHist').length === 1 && a.get('lotHist')[0].ask === 19.5, 'le lot est gardé une seule fois, avec son prix demandé');
  const dump = Object.fromEntries(Object.keys(a.w.localStorage).map((k) => [k, a.w.localStorage.getItem(k)]));
  const before = a.cells();
  for (const lost of [false, true]) {
    const s = { ...dump }; delete s.lotText;
    if (lost) for (const k of Object.keys(s)) if (k === 'cotes' || k.startsWith('ct:')) delete s[k];
    const b = launch(s), n = calls.length;
    b.click('[data-mode="lot"]');
    b.click('[data-lh]'); await wait(300);
    ok(JSON.stringify(b.cells()) === JSON.stringify(before) && b.$('lprice').value === '19,5' && calls.length === n, `dernier lot rouvert ${lost ? 'sans cotes en mémoire' : 'avec les cotes en mémoire'} : mêmes prix, 0 requête`);
    if (lost) {
      b.click('[data-lhx]'); ok(b.get('lotHist').length === 1, 'suppression : demande confirmation');
      b.click('[data-lhx]'); ok(b.get('lotHist').length === 0, 'puis supprime');
      b.w.close();
    } else {
      // Nouveau lot après la croix : prix à la main et langue oubliés, l'ancien lot reste dans la liste.
      b.click('#lclear'); await b.run('Mario Kart 7 3DS\nSing 3DS');
      ok(b.cells()[0] === fr && b.get('lotHist').length === 2, 'nouveau lot : les prix à la main du précédent ne sont pas repris');
      b.w.close();
    }
  }

  // 9. Lot de 40 jeux, tout en mémoire : rapide.
  const f = {}, now = Date.now();
  const big = Array.from({ length: 40 }, (_, i) => `Grand Jeu Numero${String.fromCharCode(97 + (i % 26))}${i < 26 ? 'x' : 'y'} 3DS`);
  big.forEach((n, i) => { f[a.w.VH.cotes.key(n, 'cib')] = { name: n, want: 'cib', at: now, m: a.w.VH.cotes.MODEL, e: { est: 2 + i, basis: 'annonces', flags: [], conf: 'moyenne', confWhy: [] }, s: {} }; });
  const g = launch({ cotes: JSON.stringify(f) }), n9 = calls.length;
  g.click('[data-mode="lot"]'); await g.run(big.join('\n'));
  g.input('lprice', '100'); // chauffe
  const t0 = Date.now(); for (let i = 0; i < 10; i++) g.input('lprice', String(100 + i));
  const ms = (Date.now() - t0) / 10;
  ok(g.cells().length === 40 && calls.length === n9 && ms < 150, `40 jeux : un rendu complet en ${Math.round(ms)} ms (simulé), 0 requête`);

  console.log('erreurs', errors);
  ok(!errors.length, 'aucune erreur JS');
  console.log(fails ? `${fails} échec(s)` : 'tout est bon');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log('ÉCHEC', e); process.exit(1); });
