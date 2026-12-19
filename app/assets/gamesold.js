// Suivi local des annonces de jeux disparues. Aucune requête réseau n'est déclenchée ici.
(function (root) {
  const KEY = 'gs:seen', VERSION = 1, MAX_AGE = 60 * 86400000, MAX_ITEMS = 120, MAX_GONE = 40, MAX_QUERIES = 8, MAX_BYTES = 30000;
  const read = (storage) => {
    try {
      const value = JSON.parse(storage.getItem(KEY) || 'null');
      return value && value.v === VERSION && value.q && typeof value.q === 'object' ? value : { v: VERSION, q: {} };
    } catch (_) { return { v: VERSION, q: {} }; }
  };
  const cleanQuery = (q) => String(q || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  function observe(storage, query, result, keep, now) {
    if (!query || !result || result.status !== 'ok' || result.cached || !Array.isArray(result.items) || !result.items.length) return [];
    now = Number.isFinite(now) ? now : Date.now();
    const key = cleanQuery(query);
    if (!key) return [];
    const data = read(storage);
    const previous = data.q[key] || { at: 0, items: {}, gone: [] };
    const ids = new Set(result.items.filter((item) => item && item.id != null).map((item) => String(item.id)));
    const numericIds = [...ids].map(Number).filter(Number.isFinite);
    // Sans identifiants exploitables, on ne peut pas savoir si l'ancienne annonce est encore dans la fenêtre.
    if (!numericIds.length) return previous.gone || [];
    const minId = Math.min(...numericIds);
    const nextGone = (previous.gone || []).filter((item) => now - item.lastSeenMissingAt <= MAX_AGE && !ids.has(String(item.id))).map((item) => {
      if (previous.at && now - item.lastSeenMissingAt >= 20 * 60000) return { ...item, misses: (item.misses || 1) + 1, lastSeenMissingAt: now };
      return item;
    });
    if (previous.at && now - previous.at >= 20 * 60000) {
      for (const [id, old] of Object.entries(previous.items || {})) {
        if (ids.has(id) || !Number.isFinite(Number(id)) || Number(id) < minId) continue;
        const prior = nextGone.find((item) => String(item.id) === id);
        if (prior) {
          prior.misses = (prior.misses || 1) + 1;
          prior.lastSeenMissingAt = now;
        } else {
          nextGone.push({ id: /^\\d+$/.test(id) ? Number(id) : id, price: old.price, title: old.title, firstMissingAt: now, lastSeenMissingAt: now, misses: 1, status: 'unknown' });
        }
      }
    }
    // Une réapparition efface le signal, même si l'annonce avait déjà été absente une fois.
    const current = {};
    result.items.forEach((item, rank) => {
      if (!item || item.id == null || !Number.isFinite(item.price)) return;
      let accepted = false;
      try { accepted = !!keep(item); } catch (_) {}
      if (!accepted) return;
      current[String(item.id)] = { price: item.price, title: String(item.title || '').slice(0, 100), rank };
    });
    const gone = nextGone.filter((item) => !ids.has(String(item.id))).slice(-MAX_GONE);
    const tracked = Object.entries(current).sort((a, b) => (a[1].rank || 0) - (b[1].rank || 0)).slice(0, MAX_ITEMS);
    data.q[key] = { at: now, items: Object.fromEntries(tracked), gone };
    for (const [q, value] of Object.entries(data.q)) if (!value || now - (value.at || 0) > MAX_AGE) delete data.q[q];
    let queries = Object.keys(data.q).sort((a, b) => data.q[b].at - data.q[a].at);
    queries.slice(MAX_QUERIES).forEach((q) => delete data.q[q]);
    let serialized = JSON.stringify(data);
    while (serialized.length > MAX_BYTES && queries.length) {
      delete data.q[queries.pop()];
      serialized = JSON.stringify(data);
    }
    try { storage.setItem(KEY, serialized); } catch (_) {}
    return gone.map((item) => ({ ...item, status: item.misses >= 2 ? 'probably_removed' : 'unknown' }));
  }
  function list(storage, query, now) {
    const key = cleanQuery(query);
    const value = key && read(storage).q[key];
    now = Number.isFinite(now) ? now : Date.now();
    return value && Array.isArray(value.gone) ? value.gone.filter((item) => now - item.lastSeenMissingAt <= MAX_AGE).map((item) => ({ ...item, status: item.misses >= 2 ? 'probably_removed' : 'unknown' })) : [];
  }
  root.VH = root.VH || {};
  root.VH.gameSold = { key: KEY, observe, list };
})(typeof window !== 'undefined' ? window : globalThis);
