// Historique local des cotes de jeux. Aucun appel réseau et aucune modification des anciennes clés.
(function (root) {
  const KEY='gj:price-history:v1',DAY=86400000,RETENTION=180*DAY,MAX_POINTS=100,MAX_GAMES=150;
  const CONF={faible:1,moyenne:2,elevee:3};
  const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const identity=(name,condition)=>fold(name)+'|'+String(condition||'cib');
  function load(storage){let raw;try{raw=storage.getItem(KEY)}catch(_){return{v:1,games:{}}}if(raw==null)return{v:1,games:{}};try{const d=JSON.parse(raw);return d&&d.v===1&&d.games&&typeof d.games==='object'&&!Array.isArray(d.games)?d:{v:1,games:{}}}catch(_){return{v:1,games:{}}}}
  function record(storage,name,condition,snapshot,now){
    now=Number.isFinite(now)?now:Date.now();
    if(!name||!snapshot||!Number.isFinite(snapshot.price)||snapshot.price<=0||!Number.isFinite(snapshot.count)||snapshot.count<0)return false;
    const d=load(storage),k=identity(name,condition),g=d.games[k]||{name:String(name).trim(),condition:condition||'cib',points:[]};
    g.points=(Array.isArray(g.points)?g.points:[]).filter(p=>p&&Number.isFinite(p.at)&&p.at>=now-RETENTION&&Number.isFinite(p.price)&&p.price>0);
    const p={at:now,price:Math.round(snapshot.price*100)/100,count:Math.round(snapshot.count),confidence:typeof snapshot.confidence==='string'?snapshot.confidence:null};
    const last=g.points[g.points.length-1];
    if(last&&new Date(last.at).toISOString().slice(0,10)===new Date(now).toISOString().slice(0,10))g.points[g.points.length-1]=p;else g.points.push(p);
    if(g.points.length>MAX_POINTS)g.points=g.points.slice(-MAX_POINTS);d.games[k]=g;
    const keys=Object.keys(d.games);
    if(keys.length>MAX_GAMES)keys.sort((a,b)=>{const aa=d.games[a].points||[],bb=d.games[b].points||[];return(aa.length?aa[aa.length-1].at:0)-(bb.length?bb[bb.length-1].at:0)}).slice(0,keys.length-MAX_GAMES).forEach(x=>delete d.games[x]);
    try{storage.setItem(KEY,JSON.stringify(d));return true}catch(_){return false}
  }
  function listingCount(bySource){return ['vinted','lbc','ebay'].reduce((n,k)=>{const s=bySource&&bySource[k];return n+(s?Number(s.kept??s.n??0):0)},0)}
  function get(storage,name,condition,days,now){now=Number.isFinite(now)?now:Date.now();const g=load(storage).games[identity(name,condition)];if(!g||!Array.isArray(g.points))return[];return g.points.filter(p=>p.at>=now-Math.max(1,Number(days)||30)*DAY&&p.at<=now).slice(-MAX_POINTS)}
  function delta(a,b,field){if(!a||!b||!Number.isFinite(a[field])||!Number.isFinite(b[field]))return null;const value=Math.round((b[field]-a[field])*100)/100;return{value,pct:a[field]?Math.round(value/a[field]*1000)/10:null}}
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const eur=n=>Number.isFinite(n)?new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(n)+' €':'—';
  const confidence=s=>CONF[fold(s)]||null;
  function chart(points,field,label,map){const vals=points.map(p=>map?map(p[field]):p[field]).map(v=>Number.isFinite(v)?v:null),valid=vals.map((v,i)=>v==null?null:[i,v]).filter(Boolean);if(!valid.length)return'<div class="gh-empty">Pas encore assez de relevés.</div>';const all=valid.map(x=>x[1]),lo=Math.min(...all),span=Math.max(...all)-lo||1,x=i=>8+(points.length<=1?142:i*284/(points.length-1)),y=v=>48-(v-lo)/span*38;return'<svg class="gh-chart" viewBox="0 0 300 58" role="img" aria-label="'+esc(label)+'"><line x1="8" y1="49" x2="292" y2="49" class="gh-axis"/><polyline points="'+valid.map(([i,v])=>x(i)+','+y(v)).join(' ')+'" class="gh-line"/>'+valid.map(([i,v])=>'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="3"/>').join('')+'</svg>'}
  function render(storage,name,condition,days,now){const ps=get(storage,name,condition,days,now),all=get(storage,name,condition,180,now),prev=all.length>1?all[all.length-2]:null,first=ps[0],last=ps[ps.length-1],change=ps.length>1?delta(first,last,'price'):null,dc=ps.length>1?delta(first,last,'count'):null,confName=v=>v===3?'Élevée':v===2?'Moyenne':v===1?'Faible':'Non renseignée',confText=ps.length>1?confName(confidence(last.confidence))+' (avant : '+confName(confidence(first.confidence))+')':'—',money=change?(change.value>0?'+':'')+eur(change.value):'—',pct=change&&change.pct!=null?(change.pct>0?'+':'')+String(change.pct).replace('.',',')+' %':'—',count=dc?(dc.value>0?'+':'')+dc.value+' annonce(s)':'—',buttons=[7,30,90].map(d=>'<button type="button" class="chip gh-period '+(Number(days)===d?'on':'')+'" data-gh-days="'+d+'" aria-pressed="'+(Number(days)===d)+'">'+d+' j</button>').join('');
    return'<section class="gh" aria-label="Historique des cotes"><div class="gh-head"><b>Historique de la cote</b><div class="gh-periods">'+buttons+'</div></div>'+(ps.length?'<div class="gh-note">'+ps.length+' relevé(s) sur '+days+' jours · depuis le '+new Date(first.at).toLocaleDateString('fr-FR')+'</div>':'<div class="gh-note">Les relevés commencent après chaque calcul réel. Aucun ancien prix n’est reconstitué.</div>')+
    '<div class="gh-metric"><div><b>Prix estimé</b><span>'+(last?eur(last.price):'—')+'</span><small>Précédent : '+(prev?eur(prev.price):'—')+' · Variation : '+money+' ('+pct+')</small></div>'+chart(ps,'price','Évolution du prix estimé')+'</div>'+
    '<div class="gh-metric"><div><b>Annonces exploitables</b><span>'+(last?last.count:'—')+'</span><small>Variation sur la période : '+count+'</small></div>'+chart(ps,'count','Évolution du nombre d’annonces')+'</div>'+
    '<div class="gh-metric"><div><b>Fiabilité de la cote</b><span>'+(last?esc(last.confidence||'Non renseignée'):'—')+'</span><small>Évolution : '+esc(confText)+'</small></div>'+chart(ps,'confidence','Évolution du niveau de confiance',confidence)+'</div></section>'}
  const api={KEY,identity,load,record,get,delta,listingCount,render,chart};if(typeof module!=='undefined'&&module.exports)module.exports=api;else(root.VH=root.VH||{}).gameHistory=api;
})(typeof globalThis!=='undefined'?globalThis:this);
