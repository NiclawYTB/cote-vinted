// Moteur statistique : fixtures synthétiques, aucune requête réseau.
const S = require('../app/assets/stats.js');
const L = require('../app/assets/lot.js');
let fails = 0;
const ok = (condition, label) => { if (!condition) { fails++; console.error('ÉCHEC', label); } else console.log('ok  ', label); };
const scenarios = [
  { name: '10 annonces cohérentes', prices: [29,30,31,30,29,30,31,30,30,30], ref: 30 },
  { name: '8 normales + 2 à 1 €', prices: [28,29,30,30,30,31,32,30,1,1], ref: 30 },
  { name: '8 normales + 2 à 999 €', prices: [28,29,30,30,30,31,32,30,999,999], ref: 30 },
  { name: 'Peu d’annonces', prices: [28,32], ref: 30 },
  { name: 'Forte dispersion', prices: [10,15,20,25,30,35,40,45,50], ref: 30 },
  { name: 'Annonces presque identiques', prices: [30,30,30,30,30,30,30,31,29], ref: 30 },
];
const avg = (a) => a.reduce((x,y)=>x+y,0)/a.length;
const median = (a) => { const s=[...a].sort((x,y)=>x-y), m=s.length>>1; return s.length%2?s[m]:(s[m-1]+s[m])/2; };
const weighted = (a) => { const m=median(a), q1=quantile(a,.25), q3=quantile(a,.75), scale=Math.max(q3-q1,m*.08,.01); const w=a.map(p=>1/(1+Math.pow((p-m)/scale,2))); return a.reduce((s,p,i)=>s+p*w[i],0)/w.reduce((s,v)=>s+v,0); };
function quantile(a,q){const s=[...a].sort((x,y)=>x-y),p=(s.length-1)*q,b=Math.floor(p);return s[b+1]!==undefined?s[b]+(p-b)*(s[b+1]-s[b]):s[b];}
const errors = { mean: 0, median: 0, weighted: 0, adaptive: 0 };
for (const x of scenarios) {
  const result = S.robustStats(x.prices);
  const candidates = { mean: avg(x.prices), median: median(x.prices), weighted: weighted(x.prices), adaptive: result ? result.med : median(x.prices) };
  for (const k of Object.keys(errors)) errors[k] += Math.abs(candidates[k] - x.ref);
  if (x.prices.length >= 3) ok(result && result.n === x.prices.length, x.name + ' : toutes les annonces restent comptées');
  else ok(result === null, x.name + ' : moteur robuste indisponible sous 3 annonces');
  console.log('BENCH', JSON.stringify({ scenario:x.name, reference:x.ref, candidates, method:result ? result.method : 'fallback-median' }));
}
const low = S.robustStats(scenarios[1].prices);
const high = S.robustStats(scenarios[2].prices);
ok(low.method === 'median' && low.outliers.count === 2, 'prix à 1 € signalés, non supprimés');
ok(high.method === 'median' && high.outliers.count === 2, 'prix à 999 € signalés, non supprimés');
ok(low.n === 10 && high.n === 10, 'les annonces extrêmes restent dans l’échantillon');
const identical = S.robustStats(scenarios[5].prices);
ok(identical.method === 'mean', 'distribution homogène : moyenne choisie');
const wide = S.robustStats(scenarios[4].prices);
ok(wide.method === 'median', 'forte dispersion : médiane choisie');
const comparable = L.strictStats('Mario Kart 8 Deluxe Switch', [
  ...scenarios[1].prices.map(price => ({ title:'Mario Kart 8 Deluxe Switch', price })),
  { title:'Mario Kart 7 DS', price:1 }
], null);
ok(comparable.n === 10 && comparable.med === 30, 'filtre métier : autre jeu écarté avant statistiques');
ok(comparable.outliers.count === 2, 'prix inhabituel comparable conservé et simplement signalé');
const mae = Object.fromEntries(Object.entries(errors).map(([k,v])=>[k,Math.round(v/scenarios.length*100)/100]));
ok(mae.mean === 33.27 && mae.median === 0 && mae.weighted === 0.01 && mae.adaptive === 0, 'MAE reproductible : ' + JSON.stringify(mae));
console.log('MAE', JSON.stringify(mae));
console.log(fails ? fails + ' échec(s)' : 'tout est bon');
process.exit(fails ? 1 : 0);
