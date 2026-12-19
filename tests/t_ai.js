// Gemini simulé : modèle qui ne répond pas, serveur saturé, réponse coupée. La reconnaissance doit aboutir quand même.
const mem = {};
global.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
mem.aiKey = JSON.stringify('AIzaTEST_____________________');
mem.gemModels = JSON.stringify({ at: Date.now(), list: ['gemini-9-flash', 'gemini-9-flash-lite', 'gemini-8-flash-lite'] });
const A = require(require('path').join(__dirname, '../app/assets/ai.js'));
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('ÉCHEC', m); } else console.log('ok  ', m); };
const ITEM = { categorie: 'vêtement', type: 'pull', marque: '', modele: '', genre: 'homme', taille: 'L', couleur: 'noir', matiere: 'laine', etat: 'très bon état', defauts: '', recherche: 'pull jacquard laine homme', titre: 'Pull jacquard vintage laine homme L', confiance: 'haute', autres: [] };
const reply = (text, finish = 'STOP') => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] }, finishReason: finish }] }) });
let plan, calls;
global.fetch = (url, opt = {}) => {
  calls.push(url.split('/models/')[1] ? url.split('/models/')[1].split(':')[0] : url);
  const model = (/models\/([^:]+):/.exec(url) || [])[1];
  const what = plan[model] || 'ok';
  if (what === 'hang') return new Promise((_, ko) => { opt.signal && opt.signal.addEventListener('abort', () => { const e = new Error('aborted'); e.name = 'AbortError'; ko(e); }); });
  if (what === '503') return Promise.resolve({ ok: false, status: 503, json: async () => ({ error: { message: 'The model is overloaded' } }) });
  if (what === 'think400') { plan[model] = 'ok'; return Promise.resolve({ ok: false, status: 400, json: async () => ({ error: { message: 'thinking_level minimal is not supported' } }) }); }
  if (what === 'cut') return Promise.resolve(reply(JSON.stringify(ITEM).slice(0, 260), 'MAX_TOKENS'));
  return Promise.resolve(reply(JSON.stringify(ITEM)));
};
const img = [{ type: 'base64', media_type: 'image/jpeg', data: 'AAAA' }];
(async () => {
  // 1. premier modèle muet → le suivant répond, avant la limite de 40 s
  plan = { 'gemini-9-flash': 'hang' }; calls = [];
  let t0 = Date.now();
  let r = await A.identifyItem(img, '');
  const dt = (Date.now() - t0) / 1000;
  ok(r.ok && r.item.type === 'pull' && r.model === 'gemini-9-flash-lite', `modèle muet → modèle suivant (${dt.toFixed(1)} s, ${r.model})`);
  ok(dt < 40, 'réponse avant 40 s');
  // 2. serveur saturé (503) → modèle suivant tout de suite
  plan = { 'gemini-9-flash': '503' }; calls = [];
  t0 = Date.now(); r = await A.identifyItem(img, '');
  ok(r.ok && Date.now() - t0 < 1000, 'saturé (503) → modèle suivant immédiatement');
  // 3. réponse coupée → champs complets gardés
  plan = { 'gemini-9-flash': 'cut' }; calls = [];
  r = await A.identifyItem(img, '');
  ok(r.ok && r.item.type === 'pull' && r.item.recherche === 'pull jacquard laine homme', 'réponse coupée réparée (' + r.model + ')');
  // 4. réglage de réflexion refusé → réglage suivant, même modèle
  plan = { 'gemini-9-flash': 'think400' }; calls = [];
  r = await A.identifyItem(img, '');
  ok(r.ok && r.model === 'gemini-9-flash' && JSON.parse(mem.gemThink)['gemini-9-flash'] === 1, 'réflexion « minimal » refusée → « low » retenu');
  // 5. tous les modèles muets → message clair, pas d'attente sans fin
  plan = { 'gemini-9-flash': 'hang', 'gemini-9-flash-lite': 'hang', 'gemini-8-flash-lite': 'hang' }; calls = [];
  t0 = Date.now(); r = await A.identifyItem(img, '');
  ok(!r.ok && /ne répond pas/.test(r.why) && Date.now() - t0 <= 61000, `tout est muet → « ${r.why} » après ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  console.log(fails ? `${fails} échec(s)` : 'tout est bon');
  process.exit(fails ? 1 : 0);
})();
