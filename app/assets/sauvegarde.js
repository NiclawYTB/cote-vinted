// core/sauvegarde — tout sauvegarder en un texte (stock, tes cotes, flashcards, réglages) et le restaurer sans rien perdre (v44).
// Fonctions pures sur un « storage » (localStorage ou faux storage de test). Rien n'est jamais effacé ni renommé.
// Lit aussi les anciennes sauvegardes : liste du stock seule ([…]) ou { mescotes: […] }.
// Mots-clés : make, restore, due, summary.
(function (root) {
  const DAY = 86400000, EVERY = 7;
  // Réglages repris seulement s'ils manquent sur ce téléphone. La clé IA n'est pas copiée : le texte finit dans une note.
  const SETTINGS = ['excl', 'exclOn', 'exclT', 'exclOff', 'radar', 'lcond', 'pcref', 'gc:hist', 'lotRate', 'lotCut', 'annonce', 'mesprix'];
  const read = (s, k, d) => { try { const v = JSON.parse(s.getItem(k)); return v == null ? d : v; } catch (_) { return d; } };

  function make(s, now = Date.now()) {
    const out = { cote: 1, at: new Date(now).toISOString().slice(0, 10), stock: read(s, 'stock', []), mescotes: read(s, 'mescotes', []), flash: read(s, 'flash', {}), lots: read(s, 'lotHist', []), reglages: {} };
    for (const k of SETTINGS) { const v = read(s, k, null); if (v != null) out.reglages[k] = v; }
    const guide = read(s, 'guide', []);
    if (Array.isArray(guide) && guide.length) out.guide = guide; // guide de prix (v45)
    return JSON.stringify(out);
  }
  function parse(text) {
    let d = null;
    try { d = JSON.parse(String(text || '').trim()); } catch (_) { return null; }
    if (Array.isArray(d)) return d.length && d.every((x) => x && x.id && Number.isFinite(x.cote)) ? { mescotes: d } : { stock: d };
    return d && typeof d === 'object' && (Array.isArray(d.stock) || Array.isArray(d.mescotes) || Array.isArray(d.guide)) ? d : null;
  }
  // Fusion : ce qui manque est ajouté. Article déjà là : la version sauvegardée est reprise, sauf si elle ferait perdre une vente
  // enregistrée depuis. Cote déjà là : la plus récente gagne. Flashcards : la progression actuelle reste.
  function restore(s, text, set) {
    const d = parse(text);
    if (!d) return null;
    const put = set || ((k, v) => s.setItem(k, JSON.stringify(v)));
    const r = { stock: 0, maj: 0, cotes: 0, flash: 0 };
    if (Array.isArray(d.stock)) {
      const map = new Map(read(s, 'stock', []).map((i) => [i.id, i]));
      for (const i of d.stock) {
        if (!i || !i.id || !i.name) continue;
        const cur = map.get(i.id);
        if (!cur) r.stock++; else if (cur.sold && !i.sold) continue; else r.maj++;
        map.set(i.id, cur && cur.ask && !('ask' in i) ? { ...i, ask: cur.ask } : i); // sauvegarde d'avant la v45 : prix affiché gardé
      }
      put('stock', [...map.values()]);
    }
    if (Array.isArray(d.mescotes)) {
      const map = new Map(read(s, 'mescotes', []).map((m) => [m.id, m]));
      for (const m of d.mescotes) {
        if (!m || !m.id || !m.name || !Number.isFinite(m.cote)) continue;
        const cur = map.get(m.id);
        if (cur && (cur.at || 0) > (m.at || 0)) continue;
        if (!cur) r.cotes++;
        map.set(m.id, m);
      }
      put('mescotes', [...map.values()].sort((a, b) => (b.at || 0) - (a.at || 0)));
    }
    // Guide : même nom et même console, le prix le plus récent gagne. full = mémoire pleine, l'ancien guide reste.
    if (Array.isArray(d.guide)) {
      const id = (e) => `${e.plat}|${e.name}`, map = new Map(read(s, 'guide', []).map((e) => [id(e), e]));
      let n = 0;
      for (const e of d.guide) {
        if (!e || !e.name || !e.plat) continue;
        const cur = map.get(id(e));
        if (cur && (cur.at || 0) >= (e.at || 0)) continue;
        if (!cur) n++;
        map.set(id(e), e);
      }
      if (map.size && put('guide', [...map.values()]) === false) r.full = true; else r.guide = n;
    }
    if (d.flash && typeof d.flash === 'object' && !Array.isArray(d.flash)) {
      const cur = read(s, 'flash', {});
      for (const k of Object.keys(d.flash)) if (!(k in cur)) { cur[k] = d.flash[k]; r.flash++; }
      if (r.flash) put('flash', cur);
    }
    // Derniers lots estimés (v45) : les 10 plus récents des deux côtés.
    if (Array.isArray(d.lots) && d.lots.length) {
      const cur = read(s, 'lotHist', []), ids = new Set(cur.map((h) => h.id));
      const add = d.lots.filter((h) => h && h.id && Array.isArray(h.g) && !ids.has(h.id));
      if (add.length) put('lotHist', [...cur, ...add].sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 10));
    }
    for (const k of SETTINGS) if (d.reglages && d.reglages[k] != null && read(s, k, null) == null) put(k, d.reglages[k]);
    return r;
  }
  const pl = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
  const summary = (r) => `Restauré : ${pl(r.stock, 'article')} ajouté${r.stock > 1 ? 's' : ''}, ${r.maj} mis à jour, ${pl(r.cotes, 'cote')} ajoutée${r.cotes > 1 ? 's' : ''}.${r.guide ? ` Guide : ${r.guide} prix.` : ''}${r.full ? ' Mémoire pleine : guide pas restauré.' : ''}`;
  // Rappel : jours depuis la dernière sauvegarde (null = jamais) et faut-il la refaire ? Rien à rappeler si rien n'est enregistré.
  function due(s, now = Date.now()) {
    const at = read(s, 'svAt', 0), n = read(s, 'stock', []).length + read(s, 'mescotes', []).length;
    const days = at ? Math.floor((now - at) / DAY) : null;
    return { days, due: n > 0 && (days == null || days >= EVERY) };
  }
  const api = { make, parse, restore, summary, due, EVERY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).sauvegarde = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
