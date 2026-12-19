// core/ai — identifier les jeux d'une annonce à partir de ses photos (API Claude, clé de l'utilisateur).
// La clé reste sur le téléphone (localStorage) ; chaque appel coûte une fraction de centime avec Haiku.
// Mots-clés : key, setKey, isVague, identify, parseAnswer, toQuery.
(function (root) {
  const MODEL = 'claude-haiku-5-5';
  const ENDPOINT = 'https://api.anthropic.com/v1/messages';
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
  };
  const key = () => store.get('aiKey', '');
  // Clé Claude (sk-ant-…, payante) ou Gemini (AIza…, offre gratuite de Google AI Studio).
  // Les clés Google AI Studio commencent par « AIza » ou, pour les plus récentes, « AQ. ».
  const provider = () => (/^sk-/.test(key()) ? 'claude' : 'gemini');
  const validKey = (k) => { k = String(k || '').trim(); return /^sk-/.test(k) || (/^(AIza|AQ\.)/.test(k) && k.length > 20); };
  const setKey = (k) => store.set('aiKey', String(k || '').trim());

  // Requête avec délai maximum : sans réponse (réseau faible, serveur saturé), on abandonne au lieu d'attendre sans fin.
  const TIMEOUT = 'timeout';
  async function fetchT(url, opt, ms) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ctl ? setTimeout(() => ctl.abort(), ms) : null;
    try { return await fetch(url, { ...(opt || {}), ...(ctl ? { signal: ctl.signal } : {}) }); }
    catch (e) { if (e && e.name === 'AbortError') throw new Error(TIMEOUT); throw e; }
    finally { if (t) clearTimeout(t); }
  }
  const SLOW = 'L\'IA ne répond pas (réseau faible ou serveur saturé). Réessaie, ou tape le nom de l\'article';

  // Titre trop vague pour coter (« jeux ps5 », « lot jeux », « jeu switch »…).
  const GENERIC = /^(jeux?|lot|lots|games?|video|videos|console|cd|disque|cartouche|boite|divers|bundle|pack|enfant|enfants|famille|occasion|bon|etat|tres|neuf|complet|vends?)$/;
  function isVague(title, L) {
    const name = L.nameToks(title).filter((w) => !GENERIC.test(w) && !/^\d+$/.test(w));
    return name.length < 2 || /\b(lot|jeux)\b/i.test(title);
  }

  const PROMPT = (title, desc) => `Tu aides un revendeur de jeux vidéo d'occasion en France.
Regarde les photos de cette annonce Vinted et identifie précisément chaque jeu vidéo visible (jaquette, tranche, cartouche ou disque).
Titre de l'annonce : « ${title || ''} »
${desc ? `Description : « ${String(desc).slice(0, 600)} »\n` : ''}
Réponds uniquement avec un objet JSON, sans texte autour :
{"jeux":[{"titre":"nom officiel du jeu en version française","console":"PS5|PS4|PS3|PS2|PS1|PSP|PS Vita|Switch 2|Switch|Wii U|Wii|3DS|DS|GameCube|N64|Game Boy Advance|Game Boy|Xbox Series|Xbox One|Xbox 360|Xbox|autre","edition":"édition particulière visible (collector, GOTY, Platinum…) ou vide","etat":"complet|jeu seul|neuf scellé|inconnu","confiance":"haute|moyenne|faible"}],"objet":"si ce n'est pas un jeu vidéo : nom précis de l'objet, sinon vide"}
N'invente rien : si un titre est illisible, mets confiance "faible". Une seule entrée par jeu visible, même s'il y en a plusieurs exemplaires.`;

  // Photo d'un lot (étalé sur une table, tranches empilées…) : un exemplaire = une entrée.
  const PROMPT_LOT = `Tu aides un revendeur de jeux vidéo d'occasion en France. Ces photos montrent un lot de jeux vidéo (boîtes, tranches, cartouches) et parfois des consoles ou accessoires.
Liste tout ce qui est visible et identifiable. Si un même jeu apparaît en plusieurs exemplaires, indique le nombre.
Réponds uniquement avec un objet JSON, sans texte autour :
{"jeux":[{"titre":"nom officiel en version française","console":"PS5|PS4|PS3|PS2|PS1|PSP|PS Vita|Switch 2|Switch|Wii U|Wii|3DS|DS|GameCube|N64|Game Boy Advance|Game Boy|Xbox Series|Xbox One|Xbox 360|Xbox|autre","exemplaires":1,"etat":"complet|jeu seul|neuf scellé|inconnu","confiance":"haute|moyenne|faible"}],"materiel":["console ou accessoire visible, ex. Console Wii blanche, Volant Wii"],"objet":""}
N'invente rien : si un titre est illisible, ne le mets pas. Pour un numéro d'épisode, écris-le en chiffres (Black Ops 3, pas III).`;

  // Réponse texte → { jeux:[…], objet }
  function parseAnswer(text) {
    const m = /\{[\s\S]*\}/.exec(String(text || ''));
    if (!m) return null;
    try {
      const j = JSON.parse(m[0]);
      const jeux = (Array.isArray(j.jeux) ? j.jeux : []).filter((g) => g && g.titre).map((g) => ({
        titre: String(g.titre).trim(), console: String(g.console || '').trim(), edition: String(g.edition || '').trim(),
        etat: String(g.etat || 'inconnu').trim(), confiance: String(g.confiance || 'moyenne').trim(),
        exemplaires: Math.max(1, Math.min(20, parseInt(g.exemplaires, 10) || 1)),
      }));
      const materiel = (Array.isArray(j.materiel) ? j.materiel : []).map((m) => String(m).trim()).filter(Boolean);
      return { jeux, materiel, objet: String(j.objet || '').trim() };
    } catch (_) { return null; }
  }

  // Jeu reconnu → requête de cote (« God of War Ragnarök PS5 ») + état pour le filtre.
  const ETAT = { complet: 'cib', 'jeu seul': 'loose', 'neuf scellé': 'neuf' };
  function toQuery(g) {
    const plat = g.console && g.console !== 'autre' && !String(g.titre).toLowerCase().includes(g.console.toLowerCase()) ? ' ' + g.console : '';
    return { q: (g.titre + plat).replace(/\s+/g, ' ').trim(), want: ETAT[g.etat] || null };
  }

  // photos : URLs d'images (3 au plus). → { ok, jeux, objet } ou { ok:false, why }
  const identify = (photos, title, desc) =>
    ask((photos || []).filter(Boolean).slice(0, 3).map((url) => ({ type: 'url', url })), PROMPT(title, desc), 700, parseAnswer, 40000);
  // Lot : images = [{type:'url',url}] ou [{type:'base64',media_type,data}] (4 au plus).
  // context : titre + description d'une annonce (aide à lire les titres flous).
  const identifyLot = (images, context) => ask((images || []).slice(0, 4),
    PROMPT_LOT + (context ? `\nTexte de l'annonce (peut lister les jeux) : « ${String(context).slice(0, 1500)} »` : ''), 1500, parseAnswer, 60000);

  // Modèle Claude introuvable (404) ou saturé (5xx, 529) : on passe au suivant tant qu'il reste du temps.
  const CMODELS = [MODEL, 'claude-haiku-4-5'];
  async function ask(sources, prompt, maxTokens, parse = parseAnswer, ms = 45000) {
    const k = key();
    if (!k) return { ok: false, why: 'nokey' };
    if (provider() === 'gemini') return askGemini(k, sources, prompt, maxTokens, parse, ms);
    const imgs = sources.map((source) => ({ type: 'image', source }));
    if (!imgs.length) return { ok: false, why: 'Pas de photo à analyser' };
    const t0 = Date.now();
    let last = 'Erreur Claude';
    for (const model of CMODELS) {
      const left = ms - (Date.now() - t0);
      if (left < 4000) { last = SLOW; break; }
      let r;
      try {
        r = await fetchT(ENDPOINT, {
          method: 'POST',
          headers: { 'x-api-key': k, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' },
          body: JSON.stringify({ model, max_tokens: maxTokens, messages: [{ role: 'user', content: [...imgs, { type: 'text', text: prompt }] }] }),
        }, left);
      } catch (e) { return { ok: false, why: e.message === TIMEOUT ? SLOW : 'Pas de connexion à l\'API' }; }
      let j = null;
      try { j = await r.json(); } catch (_) {}
      if (r.status === 401 || r.status === 403) return { ok: false, why: 'Clé API refusée : vérifie-la' };
      if (r.status === 429) return { ok: false, why: 'Trop de demandes à la suite, réessaie dans une minute' };
      const msg = (j && j.error && j.error.message) || `Erreur API ${r.status}`;
      if (r.status === 404 || r.status === 529 || r.status >= 500) { last = r.status === 404 ? `Modèle Claude indisponible (${model})` : 'Claude est saturé, réessaie dans un instant'; continue; }
      if (!r.ok) return { ok: false, why: /credit|balance|billing/i.test(msg) ? 'Crédit Claude épuisé : recharge ton compte' : /image/i.test(msg) ? 'Photo illisible pour Claude' : msg };
      const text = ((j && j.content) || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n');
      const a = parse(text);
      return a ? { ok: true, ...a, model } : { ok: false, why: 'Réponse illisible' };
    }
    return { ok: false, why: last };
  }

  // ------------------------------------------------------------ Gemini (Google)
  const GBASE = 'https://generativelanguage.googleapis.com/v1beta';
  // Les noms de modèles changent souvent : on prend le meilleur « flash » proposé par la clé (gardé 7 jours).
  async function geminiModels(k) {
    const c = store.get('gemModels', null);
    if (c && Date.now() - c.at < (c.guess ? 3600000 : 7 * 86400000) && c.list.length) return c.list;
    let list = [];
    try {
      const r = await fetchT(`${GBASE}/models?pageSize=200&key=${encodeURIComponent(k)}`, {}, 10000);
      const j = await r.json();
      const ver = (n) => parseFloat((/gemini-(\d+(?:\.\d+)?)/.exec(n) || [])[1] || 0);
      list = (j.models || [])
        .filter((m) => /flash/.test(m.name) && (m.supportedGenerationMethods || []).includes('generateContent') && !/image|tts|live|audio|embed|preview|exp|thinking|8b/.test(m.name))
        .map((m) => m.name.replace(/^models\//, ''))
        .sort((a, b) => (/lite/.test(a) - /lite/.test(b)) || ver(b) - ver(a));
    } catch (_) {}
    const guess = !list.length;
    // liste devinée (pas de réseau) : gardée 1 h seulement, pour retrouver la vraie liste ensuite
    if (guess) list = ['gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'];
    store.set('gemModels', { at: Date.now(), list, guess });
    return list;
  }
  // Gemini ne lit pas les liens d'images : on télécharge l'image et on l'envoie (réduite à 1568 px).
  // Lire des titres ou une étiquette ne demande pas de « réflexion » : la couper rend la réponse 2 à 5 fois plus rapide.
  // Gemini 2.5 : budget 0 ; Gemini 3 et + : niveau « minimal », sinon « low ». Un réglage refusé est retenu pour ce modèle.
  // (Sans réglage, la réflexion par défaut est lente et consomme les jetons de la réponse, qui arrive coupée.)
  const thinkStep = (m) => {
    const s = store.get('gemThink', {}) || {};
    if (s[m] != null) return s[m];
    return (store.get('gemNoThink', []) || []).includes(m) ? 2 : 0;
  };
  const think = (model) => {
    const v = parseFloat((/gemini-(\d+(?:\.\d+)?)/.exec(model) || [])[1] || 0), k = thinkStep(model);
    if (v >= 3) return k === 0 ? { thinkingConfig: { thinkingLevel: 'minimal' } } : k === 1 ? { thinkingConfig: { thinkingLevel: 'low' } } : {};
    if (v >= 2.5) return k === 0 ? { thinkingConfig: { thinkingBudget: 0 } } : {};
    return {};
  };
  const noThink = (model) => { const s = store.get('gemThink', {}) || {}; s[model] = thinkStep(model) + 1; store.set('gemThink', s); };
  // Modèle muet deux fois de suite (délai dépassé) : essayé en dernier pendant 30 min, pour ne pas faire attendre à chaque photo.
  const slowOrder = (models) => {
    const s = store.get('gemSlow', {}) || {}, now = Date.now();
    const bad = (m) => s[m] && s[m].n >= 2 && now - s[m].at < 1800000;
    return [...models.filter((m) => !bad(m)), ...models.filter(bad)];
  };
  const slowMark = (model, ok) => {
    const s = store.get('gemSlow', {}) || {};
    if (ok) { if (s[model]) { delete s[model]; store.set('gemSlow', s); } return; }
    s[model] = { n: ((s[model] && s[model].n) || 0) + 1, at: Date.now() };
    store.set('gemSlow', s);
  };
  // Modèle retiré par Google (404) : oublié jusqu'à la prochaine liste.
  const dropModel = (model) => {
    const c = store.get('gemModels', null);
    if (c && c.list && c.list.length > 1) store.set('gemModels', { ...c, list: c.list.filter((m) => m !== model) });
  };
  async function urlToInline(url) {
    const r = await fetchT(url, {}, 15000);
    if (!r.ok) throw new Error('image');
    const bmp = await createImageBitmap(await r.blob());
    const k = Math.min(1, 1568 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return { mime_type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.85).split(',')[1] };
  }
  // Photos réduites (640 px) : 3 à 4 fois plus légères à envoyer. Hors navigateur (tests), inchangées.
  async function smaller(parts) {
    try {
      return await Promise.all(parts.map(async (p) => {
        if (!p.inline_data || typeof Image === 'undefined') return p;
        const img = new Image();
        await new Promise((ok, ko) => { img.onload = ok; img.onerror = ko; img.src = `data:${p.inline_data.mime_type};base64,${p.inline_data.data}`; });
        const k = Math.min(1, 640 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        return { inline_data: { mime_type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.75).split(',')[1] } };
      }));
    } catch (_) { return parts; }
  }
  // Petite requête (liste des modèles, 6 s au plus) pour savoir si Google répond encore.
  async function online(k) {
    try { const r = await fetchT(`${GBASE}/models?pageSize=1&key=${encodeURIComponent(k)}`, {}, 6000); return r.status > 0; } catch (_) { return false; }
  }
  // ms : temps total accordé. Chaque modèle a une part de ce temps ; trop lent, saturé (503), sans quota (429)
  // ou réponse illisible → on passe au modèle suivant tant qu'il reste du temps.
  async function askGemini(k, sources, prompt, maxTokens, parse = parseAnswer, ms = 45000) {
    // Photos téléchargées en même temps (et non l'une après l'autre).
    let parts;
    try {
      parts = await Promise.all(sources.map(async (s) => ({ inline_data: s.type === 'base64' ? { mime_type: s.media_type, data: s.data } : await urlToInline(s.url) })));
    } catch (_) { return { ok: false, why: 'Gemini ne peut pas télécharger cette image depuis ce lien. Enregistre la photo et choisis-la avec « Photo »' }; }
    if (!parts.length) return { ok: false, why: 'Pas de photo à analyser' };
    parts.push({ text: prompt });
    const t0 = Date.now();
    let last = 'Erreur Gemini', netErr = 0, small = false;
    const tries = []; // diagnostic affiché en cas d'échec : modèle essayé et ce qui s'est passé
    const fail = (why) => ({ ok: false, why, detail: tries.join(' ; ') });
    const models = slowOrder(await geminiModels(k));
    for (let mi = 0; mi < models.length; mi++) {
      const model = models[mi];
      const left = ms - (Date.now() - t0);
      if (left < 4000) { last = SLOW; break; }
      // premier modèle : 40 % du temps ; s'il ne répond pas, le suivant a le reste
      const per = mi === 0 ? Math.max(12000, left * 0.4) : left;
      const ts = Date.now();
      const send = () => fetchT(`${GBASE}/models/${model}:generateContent?key=${encodeURIComponent(k)}`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { maxOutputTokens: maxTokens * 2, responseMimeType: 'application/json', ...think(model) } }),
      }, per);
      let r, j = null;
      try {
        r = await send();
        j = await r.json().catch(() => null);
        // Réglage de réflexion refusé par ce modèle : noté, et on redemande avec le réglage suivant.
        for (let n = 0; n < 2 && r.status === 400 && think(model).thinkingConfig && /think/i.test(JSON.stringify(j)); n++) {
          noThink(model);
          r = await send();
          j = await r.json().catch(() => null);
        }
      } catch (e) {
        if (e.message === TIMEOUT) {
          tries.push(`${model} : pas de réponse en ${Math.round((Date.now() - ts) / 1000)} s`);
          last = SLOW; slowMark(model, false);
          // Envoi trop lent (réseau mobile faible) : photos réduites à 640 px pour l'essai suivant.
          if (!small) { small = true; parts = await smaller(parts); }
          // Le réseau répond-il encore ? Sinon inutile d'attendre les autres modèles.
          if (!(await online(k))) { tries.push('réseau : Google injoignable'); return fail('Pas de réseau vers Gemini (connexion mobile coupée ou trop faible). Réessaie avec du Wi-Fi ou plus de réseau, ou tape le nom de l\'article'); }
          continue;
        }
        tries.push(`${model} : coupure réseau`);
        // coupure réseau passagère : une seconde chance avec le modèle suivant
        if (++netErr < 2) { last = 'Pas de connexion à Gemini'; continue; }
        return fail('Pas de connexion à Gemini');
      }
      tries.push(`${model} : ${r.status} en ${Math.round((Date.now() - ts) / 1000)} s`);
      if (r.ok && j) {
        slowMark(model, true);
        const cand = (j.candidates || [])[0] || {};
        const text = ((cand.content && cand.content.parts) || []).map((p) => p.text || '').join('\n');
        const a = parse(text);
        if (a) return { ok: true, ...a, model };
        last = cand.finishReason === 'SAFETY' || (j.promptFeedback && j.promptFeedback.blockReason) ? 'Photo refusée par Gemini' : 'Réponse illisible';
        continue;
      }
      const msg = (j && j.error && j.error.message) || `Erreur ${r.status}`;
      if (r.status === 400 && /api key/i.test(msg)) return fail('Clé Gemini refusée : vérifie-la');
      if (r.status === 403) return fail('Clé Gemini refusée : vérifie-la');
      if (r.status === 400 && /location|region|country/i.test(msg)) return { ok: false, why: 'Gemini n\'est pas disponible depuis ce pays' };
      if (r.status === 404) dropModel(model);
      last = r.status === 429 ? 'Limite gratuite de Gemini atteinte, réessaie dans une minute' : r.status >= 500 ? 'Gemini est saturé, réessaie dans un instant'
        : r.status === 400 ? (/size|large|payload/i.test(msg) ? 'Photo trop lourde pour Gemini' : /image/i.test(msg) ? 'Photo illisible pour Gemini' : 'Gemini a refusé la demande') : msg;
      // modèle indisponible, sans quota gratuit, saturé ou qui refuse la demande (400) → on essaie le suivant
      if (![400, 404, 429, 500, 502, 503, 504].includes(r.status)) break;
    }
    return fail(last);
  }

  // ------------------------------------------------------------ n'importe quel article (estimateur Tout Vinted)
  // Court exprès (chaque mot coûte du temps) ; l'ordre des champs suit le raisonnement : ce qu'on lit, puis la recherche et le titre.
  const PROMPT_ITEM = (context) => `Tu aides un revendeur Vinted (France) à estimer un article d'occasion.
Décris l'article principal des photos. Lis étiquettes, logos, semelles et inscriptions (marque, taille, composition). N'invente rien : laisse vide ce que tu ne vois pas.
Modèle exact, variante seulement si visible (Air Force 1 Low ou Mid, iPhone 12 ou 12 Pro).
Capture d'écran d'annonce : décris l'article vendu (pas le téléphone) avec le titre, la marque, la taille et l'état affichés ; prix affiché dans prix_vu.
Plusieurs articles différents : les autres dans autres. Lot d'articles semblables : recherche commençant par « lot ».
${context ? `Texte de l'annonce : « ${String(context).slice(0, 1200)} »\n` : ''}Réponds uniquement avec ce JSON :
{"categorie":"vêtement|chaussures|sac|accessoire|bijou|beauté|électronique|jeu vidéo|console|jouet|livre|maison|sport|autre","type":"1 ou 2 mots courants sur Vinted (jean, robe, baskets, sweat, sac à main…)","marque":"lue ou reconnue","modele":"modèle ou gamme (Air Max 90, 501, Le Pliage, Flip 5…)","capacite":"stockage ou contenance (128 Go, 100 ml)","genre":"femme|homme|enfant|mixte ou vide","taille":"lue sur l'étiquette","couleur":"principale","matiere":"lue ou évidente","style":"2 ou 3 mots distinctifs : motif, coupe, col (jacquard, col roulé, oversize…)","etat":"neuf avec étiquette|neuf sans étiquette|très bon état|bon état|satisfaisant|inconnu","defauts":"visibles","copie":"indices de contrefaçon visibles","recherche":"3 à 5 mots qu'un acheteur taperait sur Vinted, le plus important d'abord : marque, modèle exact, capacité ; sans marque ni modèle : type, style ou matière ; ni taille, ni couleur, ni état, ni mot répété","titre":"titre d'annonce court","prix_vu":"","confiance":"haute|moyenne|faible","autres":["2 à 4 mots par article"]}
Jeu vidéo : titre du jeu dans modele, console dans type.`;
  const ITEM_KEYS = ['categorie', 'type', 'marque', 'modele', 'capacite', 'genre', 'taille', 'couleur', 'matiere', 'style', 'etat', 'defauts', 'copie', 'recherche', 'titre', 'confiance'];

  // Texte → objet ou tableau JSON : entouré de texte ou de ```json, virgules en trop, guillemets typographiques,
  // ou coupé en route (réponse trop longue) : on garde les champs complets et on referme.
  function looseJson(text) {
    let s = String(text || '').replace(/```[a-z]*\s*/gi, '').replace(/[“”]/g, '"');
    const i = s.search(/[{[]/);
    if (i < 0) return null;
    s = s.slice(i);
    const parse = (x) => { try { return JSON.parse(x); } catch (_) {} try { return JSON.parse(x.replace(/,\s*([}\]])/g, '$1')); } catch (_) { return undefined; } };
    // fin de la première valeur complète, et virgules hors des chaînes (points de coupe)
    const st = [], cuts = [];
    let inS = false, esc = false, end = -1;
    for (let k = 0; k < s.length && end < 0; k++) {
      const ch = s[k];
      if (inS) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inS = false; continue; }
      if (ch === '"') inS = true;
      else if (ch === '{' || ch === '[') st.push(ch === '{' ? '}' : ']');
      else if (ch === '}' || ch === ']') { st.pop(); if (!st.length) end = k + 1; }
      else if (ch === ',') cuts.push(k);
    }
    if (end > 0) { const v = parse(s.slice(0, end)); if (v !== undefined) return v; }
    // coupée : on recule jusqu'à la dernière valeur complète, puis on referme ce qui est ouvert
    const close = (pre) => {
      const z = [];
      let q = false, e = false;
      for (const ch of pre) {
        if (q) { if (e) e = false; else if (ch === '\\') e = true; else if (ch === '"') q = false; continue; }
        if (ch === '"') q = true; else if (ch === '{' || ch === '[') z.push(ch === '{' ? '}' : ']'); else if (ch === '}' || ch === ']') z.pop();
      }
      return q ? null : z.reverse().join('');
    };
    for (const c of [s.length, ...cuts.reverse()]) {
      const pre = s.slice(0, c).replace(/[,:\s]+$/, '');
      const cl = close(pre);
      if (cl == null) continue;
      const v = parse(pre + cl);
      if (v !== undefined && v !== null && typeof v === 'object') return v;
    }
    return null;
  }

  // ------------------------------------------------------------ nettoyage de la réponse « article »
  const EST = () => (root.VH && root.VH.estim) || (typeof require === 'function' ? (() => { try { return require('./estim.js'); } catch (_) { return null; } })() : null);
  const BRD = () => (root.VH && root.VH.brands) || (typeof require === 'function' ? (() => { try { return require('./brands.js'); } catch (_) { return null; } })() : null);
  const fz = (x) => String(x == null ? '' : x).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  // « inconnu », « N/A », « non visible »… = vide
  const EMPTY = /^(inconnu|inconnue|aucun|aucune|vide|n\/?a|nd|null|none|nil|undefined|unknown|non|no|false|rien|non visible|non lisible|illisible|pas visible|non precise|non precisee|non renseigne|non renseignee|non indique|non indiquee|indetermine|indeterminee|sans objet|aucun defaut|aucun defaut visible|pas de defaut|pas de defauts|aucun indice|pas d indice|-+|—|\?+|\/|\.+)$/;
  const KEYMAP = { brand: 'marque', model: 'modele', modele_gamme: 'modele', size: 'taille', pointure: 'taille', color: 'couleur', colour: 'couleur',
    search: 'recherche', query: 'recherche', requete: 'recherche', title: 'titre', confidence: 'confiance', category: 'categorie', gender: 'genre',
    material: 'matiere', composition: 'matiere', condition: 'etat', state: 'etat', defects: 'defauts', defaut: 'defauts', others: 'autres',
    other_items: 'autres', autres_articles: 'autres', price: 'prix_vu', prix: 'prix_vu', prix_affiche: 'prix_vu', capacity: 'capacite',
    storage: 'capacite', stockage: 'capacite', fake: 'copie', contrefacon: 'copie', counterfeit: 'copie', motif: 'style', details: 'style' };
  const val = (v) => {
    if (v == null) return '';
    if (Array.isArray(v)) v = v.filter((x) => x != null && typeof x !== 'object').join(', ');
    else if (typeof v === 'object') return '';
    const s = String(v).replace(/\s+/g, ' ').trim().replace(/^["'«\s]+|["'»\s.]+$/g, '').trim();
    const f = fz(s).replace(/[.!]+$/, '').replace(/['’]/g, ' ');
    return !f || EMPTY.test(f) || (f.length < 30 && /^(non|pas|aucune?)\b/.test(f) && /visible|lisible|indique|precise|connu|defaut|indice|copie|contrefacon|signe/.test(f)) ? '' : s;
  };
  const CATS = ['vêtement', 'chaussures', 'sac', 'accessoire', 'bijou', 'beauté', 'électronique', 'jeu vidéo', 'console', 'jouet', 'livre', 'maison', 'sport', 'autre'];
  const sing = (x) => fz(x).split(/\s+/).map((w) => w.replace(/(s|x)$/, '')).join(' ');
  const GENRE = { femme: 'femme', femmes: 'femme', woman: 'femme', women: 'femme', fille: 'enfant', filles: 'enfant', homme: 'homme', hommes: 'homme', man: 'homme', men: 'homme',
    enfant: 'enfant', enfants: 'enfant', kids: 'enfant', bebe: 'enfant', garcon: 'enfant', mixte: 'mixte', unisexe: 'mixte', unisex: 'mixte' };
  const ETATS = ['neuf avec étiquette', 'neuf sans étiquette', 'très bon état', 'bon état', 'satisfaisant'];
  const titleCase = (x) => x.toLowerCase().replace(/(^|[\s\-'’&])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

  // Marque : « NIKE » → « Nike », « levis » → « Levi's », « Sans marque » / « style Chanel » → vide.
  function cleanBrand(v) {
    let m = val(v).replace(/\([^)]*\)/g, ' ').replace(/^(marque|brand)\s*:?\s*/i, '').replace(/\s+/g, ' ').trim();
    m = m.replace(/^(probablement|possiblement|peut[- ]etre|peut[- ]être|sans doute|semble etre|semble être|logo)\s+/i, '').split(/\s*(?:\/|,|;|\bou\b)\s*/)[0].trim();
    if (!m || /^(style|type|fa[cç]on|genre|inspir\w*|imitation|copie|replique|réplique|dans le style)\b/i.test(m)) return '';
    const B = BRD();
    if (B && B.isNoBrand(m)) return '';
    if (/^(sans marque|aucune marque|no brand|marque inconnue|generique|générique|fait main|vintage)$/i.test(m)) return '';
    const c = B ? B.canon(m) : '';
    if (c) return c;
    return m.length > 4 && m === m.toUpperCase() ? titleCase(m) : m;
  }
  // Modèle : sans la marque devant (« Nike Air Max 90 » → « Air Max 90 »), sans mots d'édition (« '07 », « OG », « Retro »).
  // S'il ne contient que du style (« jacquard nordique ») : ce n'est pas un modèle.
  function cleanModel(o) {
    const B = BRD(), E = EST();
    let mo = val(o.modele).replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    if (!mo) return;
    let words = mo.split(' ');
    if (B) {
      const T = [];
      words.forEach((w, wi) => B.toks(w).forEach((t) => T.push({ t, wi, w })));
      const f = B.scan(T)[0];
      if (f && f.i === 0 && (f.j === T.length || T[f.j].wi !== T[f.j - 1].wi)) {
        const name = f.b.name;
        // même marque, ou marque plus précise de la même famille (« Air Jordan » chez Nike → Jordan)
        if (!o.marque || B.same(o.marque, name)) {
          const mb = B.get(o.marque);
          if (!o.marque || (mb && f.b !== mb && f.b.fam === mb.name)) o.marque = name;
          words = words.slice(T[f.j - 1].wi + 1);
        }
      }
    }
    const SOFTW = /^(og|retro|rétro|premium|essential|essentials|edition|édition|special|spécial|limited|limitee|limitée|collector|classic|classique|vintage|original|originale|'?0\d)$/i;
    words = words.filter((w) => !SOFTW.test(w.replace(/^['’]/, '')));
    const left = words.join(' ').trim();
    const voc = E && E.analyse ? E.analyse(left) : null;
    // que du style, de la couleur ou le type : pas un modèle
    if (voc && voc.T.length && !voc.marque && !voc.model && voc.T.every((x) => ['sty', 'col', 'ty', 'g', 'f', 'soft', 'sz'].includes(x.c) && !x.guess) && !voc.T.some((x) => /\d/.test(x.t))) {
      o.style = [o.style, voc.T.filter((x) => x.c === 'sty').map((x) => x.t).join(' ')].filter(Boolean).join(' ');
      o.modele = '';
      return;
    }
    if (fz(left) === fz(o.type)) { o.modele = ''; return; }
    o.modele = left;
  }
  function cleanSearchText(o) {
    const E = EST(), B = BRD();
    const clean = (x) => (E && E.cleanSearch ? E.cleanSearch(x, { keepColor: true })
      : String(x || '').split(/\s+/).filter((w, i, a) => w && a.findIndex((y) => y.toLowerCase() === w.toLowerCase()) === i).slice(0, 6).join(' '));
    const toks = (x) => (B ? B.toks(x) : fz(x).split(/[^a-z0-9]+/).filter(Boolean));
    let r = clean(o.recherche);
    const rt = new Set(toks(r));
    const mt = toks(o.modele).filter((t) => t.length > 1 || /\d/.test(t));
    // le modèle doit être dans la recherche, la capacité aussi
    if (o.modele && mt.length && !mt.some((t) => rt.has(t))) r = clean([o.marque, o.modele, o.capacite].join(' '));
    else if (o.capacite && !toks(o.capacite).every((t) => rt.has(t) || toks(r.replace(/(\d)([a-z])/gi, '$1 $2')).includes(t))) r = clean(`${r} ${o.capacite}`);
    // la marque aussi, sauf pour un modèle reconnaissable seul (« iPhone 12 », « Galaxy S21 »)
    if (o.marque && r) {
      const A = E && E.analyse ? E.analyse(r) : null;
      const km = E && E.knownModel ? E.knownModel(r) : null;
      const inR = A ? !!A.marque : toks(r).join(' ').includes(toks(o.marque).join(' '));
      if (!inR && !(km && km.alone && B && B.same(km.brand, o.marque))) r = clean(`${o.marque} ${r}`);
    }
    // sans marque ni modèle, le type doit y être (« jacquard nordique » seul : tous les articles jacquard de Vinted)
    if (r && !o.marque && !o.modele && o.type && E && E.analyse) {
      const A = E.analyse(r);
      if (!A.type && !A.marque && !A.model) r = clean(`${o.type} ${r}`);
    }
    if (!r) {
      const sty = (o.style || '').split(/[,;]\s*|\s+/).filter(Boolean).slice(0, 2).join(' ');
      // sans recherche (réponse coupée) : marque + modèle, sinon type + style, sinon le titre proposé
      r = clean([o.marque, o.modele, o.capacite].join(' ')) || (o.type && sty ? clean(`${o.type} ${sty}`) : '') || clean(o.titre) || clean([o.marque, o.type].join(' '));
    }
    o.recherche = r;
  }

  let TPL = null;
  function parseItem(text) {
    let j0 = looseJson(text);
    if (!j0) return null;
    try {
      // plusieurs articles (tableau, ou { articles: [...] }) : le premier est le principal, les autres vont dans « autres »
      let more = [];
      if (!Array.isArray(j0) && typeof j0 === 'object') {
        const ks = Object.keys(j0);
        const list = ks.find((k) => /^(articles|items|objets|resultats|results)$/i.test(fz(k)) && Array.isArray(j0[k]));
        if (list && !j0.type && !j0.marque) j0 = j0[list];
        else if (ks.length === 1 && j0[ks[0]] && typeof j0[ks[0]] === 'object' && !Array.isArray(j0[ks[0]])) j0 = j0[ks[0]];
      }
      if (Array.isArray(j0)) {
        const objs = j0.filter((x) => x && typeof x === 'object' && !Array.isArray(x));
        if (!objs.length) return null;
        [j0, ...more] = objs;
      }
      // clés en anglais ou accentuées (« modèle », « brand ») → nos clés
      const j = {};
      for (const [k, v] of Object.entries(j0)) { const f = fz(k).replace(/[^a-z_]+/g, '_').replace(/^_|_$/g, ''); const n = KEYMAP[f] || f; if (!(n in j)) j[n] = v; }
      // consigne recopiée telle quelle (« lue sur l'étiquette », « femme|homme|… ») : vide
      if (!TPL) { const t = looseJson(/\{"categorie"[\s\S]*\}/.exec(PROMPT_ITEM(''))[0]) || {}; TPL = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, fz(Array.isArray(v) ? v[0] : v)])); }
      for (const k of Object.keys(j)) {
        if (typeof j[k] === 'string' && (fz(j[k]) === TPL[k] || (j[k].split('|').length > 2))) j[k] = '';
        if (Array.isArray(j[k])) j[k] = j[k].filter((x) => fz(typeof x === 'string' ? x : '') !== TPL[k]);
      }
      const o = {};
      for (const k of ITEM_KEYS) o[k] = val(j[k]);
      // catégorie → une des valeurs attendues (« Vêtements » → « vêtement », « jeux vidéo » → « jeu vidéo »)
      if (o.categorie) { const c = CATS.find((x) => sing(x) === sing(o.categorie) || fz(o.categorie).startsWith(fz(x))); o.categorie = c || o.categorie.toLowerCase(); }
      o.type = o.type.replace(/^type\s*:?\s*/i, '').toLowerCase().split(/\s*[,/;]\s*/)[0].trim();
      o.marque = cleanBrand(j.marque);
      if (o.marque) { const mt = fz(o.marque); o.type = o.type.split(' ').filter((w) => !mt.split(/\s+/).includes(fz(w))).join(' '); }
      cleanModel(o);
      const g = fz(o.genre).split(/[\s,/]+/)[0];
      o.genre = GENRE[g] || (/femme|women/.test(fz(o.genre)) ? 'femme' : /homme|\bmen\b/.test(fz(o.genre)) ? 'homme' : /enfant|bebe|kid|junior|ado/.test(fz(o.genre)) ? 'enfant' : '');
      o.taille = o.taille.replace(/^(taille|size|pointure|t\.?)\s*:?\s*/i, '').replace(/\s*\b(eu|fr|europe)\b\.?\s*/gi, ' ').trim();
      if (/^(xxs|xs|s|m|l|xl|xxl|xxxl|\dxl|tu)$/i.test(o.taille)) o.taille = o.taille.toUpperCase();
      o.couleur = o.couleur.toLowerCase();
      o.matiere = o.matiere ? o.matiere[0].toLowerCase() + o.matiere.slice(1) : '';
      const E = EST();
      // capacité : « 128GB » → « 128 Go »
      if (o.capacite && E && E.capOf) o.capacite = E.capOf(o.capacite) || o.capacite;
      // style : mots uniques, sans le type, la marque ni la couleur
      const sty = Array.isArray(j.style) ? j.style.map(val).join(' ') : o.style;
      const skip = new Set([...fz(o.type).split(/\s+/), ...fz(o.marque).split(/\s+/), ...fz(o.couleur).split(/\s+/), 'style', 'motif', 'coupe', 'detail', 'details']);
      o.style = String(sty || '').toLowerCase().split(/[,;]\s*|\s+/).filter((w, i, a) => w && !skip.has(fz(w)) && a.findIndex((x) => fz(x) === fz(w)) === i).slice(0, 5).join(' ');
      // état : une des valeurs de Vinted
      const ef = fz(o.etat);
      o.etat = /avec etiquette|neuf etiquete/.test(ef) ? ETATS[0] : /comme neuf|tres bon|excellent|parfait/.test(ef) ? ETATS[2] : /neuf/.test(ef) ? ETATS[1]
        : /bon/.test(ef) ? ETATS[3] : /satisf|correct|use|abime|moyen/.test(ef) ? ETATS[4] : '';
      o.copie = /^(oui|yes|true|probable|possible|probablement)$/i.test(fz(o.copie)) ? 'copie possible' : o.copie;
      const cf = fz(o.confiance);
      const num = parseFloat(cf.replace(',', '.'));
      o.confiance = /haut|elev|fort|high|sur/.test(cf) ? 'haute' : /moy|medium|moder/.test(cf) ? 'moyenne' : /faibl|bas|low|incert/.test(cf) ? 'faible'
        : Number.isFinite(num) ? ((num > 1 ? num / 100 : num) >= 0.8 ? 'haute' : (num > 1 ? num / 100 : num) >= 0.5 ? 'moyenne' : 'faible') : '';
      o.titre = o.titre.replace(/\s+/g, ' ').slice(0, 90).trim();
      // prix affiché sur une capture d'annonce : nombre (« 12,50 € » → 12.5)
      const pm = /(\d+(?:[.,]\d{1,2})?)/.exec(String(j.prix_vu ?? '').replace(/\s/g, ''));
      const pv = pm ? parseFloat(pm[1].replace(',', '.')) : NaN;
      o.prix_vu = Number.isFinite(pv) && pv > 0 && pv < 100000 ? pv : null;
      // autres articles : textes courts, sans doublon ni l'article principal
      const lab = (x) => (x && typeof x === 'object' ? [x.marque || x.brand, x.modele || x.model, x.type || x.nom || x.titre || x.recherche].map(val).filter(Boolean).join(' ') : val(x));
      const main = new Set([fz(o.recherche), fz(o.titre)]);
      o.autres = [...more.map(lab), ...(Array.isArray(j.autres) ? j.autres : j.autres ? [j.autres] : []).map(lab)]
        .map((x) => x.slice(0, 60).trim()).filter((x, i, a) => x && !main.has(fz(x)) && a.findIndex((y) => fz(y) === fz(x)) === i).slice(0, 6);
      if (!o.type && !o.marque && !o.modele && !o.recherche) return null;
      cleanSearchText(o);
      if (!o.recherche) return null;
      return { item: o };
    } catch (_) { return null; }
  }
  // images = [{type:'url',url}] ou [{type:'base64',media_type,data}] (3 au plus). → { ok, item } ou { ok:false, why }
  const identifyItem = (images, context) => ask((images || []).slice(0, 3), PROMPT_ITEM(context), 1200, parseItem, 60000);

  // Résultat d'un lot → lignes pour l'onglet Lot (un exemplaire par ligne, matériel en fin de liste).
  function toLines(a) {
    const out = [];
    for (const g of a.jeux || []) for (let n = 0; n < (g.exemplaires || 1); n++) out.push(toQuery(g).q);
    for (const m of a.materiel || []) out.push(m);
    return out;
  }

  const api = { MODEL, key, setKey, provider, validKey, isVague, identify, identifyLot, identifyItem, parseAnswer, parseItem, looseJson, toQuery, toLines, PROMPT_ITEM };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).ai = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
