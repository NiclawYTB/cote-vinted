// Banc d'essai de la cote jeux : 90 jeux, 1 498 titres d'annonces étiquetés à la main (banc_jeux_data.js).
// ⚠️ Titres et prix SIMULÉS (aucun accès à Vinted) : les taux disent si le moteur trie bien ces titres-là, pas sa précision sur le vrai marché.
// Garde-fou : échoue si un taux devient moins bon que la référence SEUIL ci-dessous (à resserrer quand le moteur progresse, jamais à relâcher sans l'expliquer
// dans JEUX_BASELINE.md). Détail des erreurs du groupe de travail : BANC=1 node tests/t_banc_jeux.js
// Le groupe « mis de côté » (un jeu sur trois des 78 premiers) n'affiche que ses totaux : ne pas régler le moteur dessus.
const path = require('node:path');
const L = require(path.join(__dirname, '../app/assets/lot.js'));
const Q = require(path.join(__dirname, '../app/assets/query.js'));
const DATA = require('./banc_jeux_data.js');

const med = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const REJECT = new Set(['box_empty', 'box_only', 'damaged', 'incomplete']); // mêmes états écartés que strictStats
const games = DATA.split(/^# /m).slice(1).map((b, i) => {
  const [q, ...ls] = b.trim().split('\n');
  return { q: q.trim(), g: i >= 78 ? 'tardif' : i % 3 === 2 ? 'cote' : 'travail', rows: ls.filter(Boolean).map((l) => { const m = /^([culnxf~]) (\d+(?:\.\d+)?) (.+)$/.exec(l); if (!m) throw new Error('ligne illisible : ' + l); return { k: m[1], price: +m[2], title: m[3] }; }) };
});

const detail = process.env.BANC === '1';
function measure(list) {
  const r = { games: list.length, good: 0, bad: 0, wrongIn: 0, wrongOut: 0, wrongState: 0, errs: [], none: 0 };
  for (const g of list) {
    const carton = L.isCarton(g.q), log = [];
    // Même tri que strictStats : état écarté, titre, puis tri d'ensemble (L.sift : « Doom Eternal » dans une recherche « Doom »).
    const first = new Map(g.rows.map((it) => [it, REJECT.has(L.classifyCondition(it.title)) ? L.classifyCondition(it.title) : L.matchWhy(g.q, it.title, it).why]));
    const kept = g.rows.filter((it) => !first.get(it)), after = new Set(L.sift ? L.sift(g.q, kept) : kept);
    for (const it of g.rows) {
      const why = first.get(it) || (after.has(it) ? null : 'autre jeu ou édition');
      const st = why ? 'x' : { cib: 'c', loose: 'l', neuf: 'n', null: 'u' }[String(L.stateOf(g.q, it.title))];
      if (it.k === 'f' || it.k === '~') continue;
      if (it.k === 'x') { r.bad++; if (!why) { r.wrongIn++; log.push(`   FAUX ACCEPTÉ  « ${it.title} »`); } continue; }
      r.good++;
      if (why) { r.wrongOut++; log.push(`   BON REJETÉ    « ${it.title} » (${why})`); continue; }
      // Non précisé : « complet » ou inconnu reviennent au même (cote complète) ; boîte en carton : cartouche seule.
      const okState = it.k === 'u' ? (carton ? st === 'l' : st === 'u' || st === 'c') : it.k === 'c' ? st === 'c' || (!carton && st === 'u') : st === it.k;
      if (!okState) { r.wrongState++; log.push(`   MAUVAIS ÉTAT  « ${it.title} » (lu ${st}, attendu ${it.k})`); }
    }
    // Cote : médiane rendue par strictStats sur toutes les annonces, contre la médiane des seuls titres valables de l'état coté.
    const want = L.wantFor(g.q, 'cib');
    const ref = med(g.rows.filter((i) => (want === 'loose' ? 'ul' : 'uc').includes(i.k)).map((i) => i.price));
    const got = L.strictStats(g.q, g.rows.map((i) => ({ ...i })), want).med;
    if (got == null) r.none++;
    const e = got == null ? 1 : Math.abs(got - ref) / ref;
    r.errs.push(e);
    if (detail && g.g !== 'cote' && (log.length || e > 0.05)) console.log(`${g.q} : cote ${got} €, référence ${ref} €\n${log.join('\n')}`);
  }
  const pc = (a, b) => Math.round((a / b) * 1000) / 10;
  const n = r.good + r.bad;
  return { jeux: r.games, titres: n, ok: pc(n - r.wrongIn - r.wrongOut - r.wrongState, n), fauxAcceptes: pc(r.wrongIn, r.bad), bonsRejetes: pc(r.wrongOut, r.good), mauvaisEtat: pc(r.wrongState, r.good),
    ecartMoyen: pc(r.errs.reduce((a, v) => a + v, 0), r.errs.length), ecartMax: pc(Math.max(...r.errs), 1), jeuxFaux: r.errs.filter((e) => e > 0.1).length, sansCote: r.none, brut: `${r.wrongIn}/${r.bad} faux acceptés, ${r.wrongOut}/${r.good} bons rejetés, ${r.wrongState} mauvais états` };
}
const t0 = Date.now();
const GROUPS = { travail: 'Groupe de travail', cote: 'Groupe mis de côté', tardif: 'Groupe tardif' };
const RES = Object.fromEntries(Object.keys(GROUPS).map((k) => [k, measure(games.filter((g) => g.g === k))]));
const ms = Date.now() - t0;
// Référence v45 : [bien classés min, faux acceptés max, bons rejetés max, mauvais état max, écart de cote moyen max] en %.
const SEUIL = { travail: [99.1, 0, 1.9, 0, 0.6], cote: [97.9, 1.8, 2.5, 0, 0.6], tardif: [97.6, 1.1, 3.9, 0, 1.3] };
let fails = 0;
for (const [k, l] of Object.entries(GROUPS)) {
  const m = RES[k], [ok, fa, br, me, ec] = SEUIL[k];
  console.log(`${l} (${m.jeux} jeux, ${m.titres} titres) : ${m.ok} % bien classés | faux acceptés ${m.fauxAcceptes} % | bons rejetés ${m.bonsRejetes} % | mauvais état ${m.mauvaisEtat} % | écart de cote moyen ${m.ecartMoyen} %, max ${m.ecartMax} % | ${m.jeuxFaux} jeu(x) à plus de 10 % | ${m.brut}`);
  if (m.ok < ok || m.fauxAcceptes > fa || m.bonsRejetes > br || m.mauvaisEtat > me || m.ecartMoyen > ec || m.sansCote) { fails++; console.log(`ÉCHEC ${l} : moins bon que la référence (${SEUIL[k].join(' / ')})${m.sansCote ? `, ${m.sansCote} jeu(x) sans cote` : ''}`); }
}
if (ms > 5000) { fails++; console.log(`ÉCHEC banc trop lent (${ms} ms)`); }
console.log(fails ? `${fails} échec(s)` : `tout est bon (${ms} ms)`);
process.exit(fails ? 1 : 0);
