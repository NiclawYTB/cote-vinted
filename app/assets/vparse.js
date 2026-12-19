// core/vparse — lecture des réponses Vinted pour l'onglet Recherche (fonctions pures, testables hors appli).
// Mots-clés : listItems, itemDetail, itemFromHtml, buyerFee, total.
// ⚠️ Formats Vinted non vérifiés en direct : chaque champ a plusieurs noms possibles et des replis.
(function (root) {
  const num = (v) => {
    if (v == null) return null;
    if (typeof v === 'object') return num(v.amount ?? v.value ?? v.price);
    const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.').replace(/[^\d.]/g, ''));
    return Number.isFinite(n) ? n : null;
  };
  const r2 = (n) => Math.round(n * 100) / 100;
  // Protection acheteurs Vinted France : 0,70 € + 5 % du prix (repli si l'API ne donne pas le montant).
  const buyerFee = (price) => r2(0.7 + price * 0.05);
  const abs = (u) => (!u ? null : /^https?:/.test(u) ? u : 'https://www.vinted.fr' + (u.startsWith('/') ? '' : '/') + u);
  const photoUrl = (p, big) => {
    if (!p) return null;
    const th = p.thumbnails || [];
    const want = big ? /full|1024|800|f800/ : /310x430|310|f310/;
    return (th.find((t) => want.test(t.type || '')) || {}).url || (big && p.full_size_url) || p.url || (th[0] || {}).url || null;
  };

  // Dates Vinted : timestamp photo (secondes), created_at_ts (secondes ou ms) ou created_at (ISO / numérique).
  // Les dates invalides, antérieures à 2000 ou futures de plus de 5 minutes sont ignorées.
  const timestampMs = (value, now = Date.now()) => {
    if (value == null || value === '') return null;
    const n = typeof value === 'string' && !/^\\d+(?:\\.\\d+)?$/.test(value.trim()) ? Date.parse(value) : Number(value);
    if (!Number.isFinite(n) || n <= 0) return null;
    const ms = n < 1e12 ? n * 1000 : n;
    return ms >= 946684800000 && ms <= now + 5 * 60000 ? ms : null;
  };
  const when = (it, now = Date.now()) => {
    if (!it || typeof it !== 'object') return null;
    const photos = [it.photo, ...(Array.isArray(it.photos) ? it.photos : [])].filter(Boolean);
    const candidates = photos.flatMap((photo) => [(photo.high_resolution || {}).timestamp, photo.timestamp])
      .concat([it.created_at_ts, it.created_at]);
    for (const value of candidates) {
      const ms = timestampMs(value, now);
      if (ms != null) return ms;
    }
    return null;
  };

  // Liste de résultats (catalogue).
  function listItems(json) {
    const arr = (json && (json.items || (json.data && json.data.items))) || [];
    return arr.map((it) => {
      const price = num(it.price);
      if (!price) return null;
      const fee = num(it.service_fee);
      const tot = num(it.total_item_price);
      return {
        id: it.id, title: it.title || '', price,
        fee: fee ?? (tot ? r2(tot - price) : null),
        withFee: tot ?? (fee != null ? r2(price + fee) : null),
        brand: it.brand_title || (it.brand && it.brand.title) || '',
        size: it.size_title || '',
        cond: it.status || it.item_status || '',
        statusId: it.status_id ?? null,
        img: photoUrl(it.photo || (it.photos && it.photos[0]), false),
        big: photoUrl(it.photo || (it.photos && it.photos[0]), true),
        fav: Number.isFinite(it.favourite_count) ? it.favourite_count : null,
        at: when(it),
        user: (it.user && it.user.login) || '',
        url: abs(it.url || (it.path ? it.path : `/items/${it.id}`)),
      };
    }).filter(Boolean);
  }

  // Cherche dans un objet un montant dont la clé parle de livraison (shipping, shipment, delivery…).
  function findShipping(o, depth = 0) {
    if (!o || typeof o !== 'object' || depth > 6) return null;
    for (const [k, v] of Object.entries(o)) {
      if (/ship|deliver|livraison|postage/i.test(k) && /price|fee|amount|rate|cost/i.test(k)) { const n = num(v); if (n != null && n > 0 && n < 100) return n; }
    }
    for (const [k, v] of Object.entries(o)) {
      if (/ship|deliver|postage/i.test(k) && v && typeof v === 'object') {
        const n = num(v.price ?? v.amount ?? v.fee ?? v.min_price ?? v.value);
        if (n != null && n > 0 && n < 100) return n;
        const deep = findShipping(v, depth + 1); if (deep != null) return deep;
      }
    }
    for (const v of Object.values(o)) if (v && typeof v === 'object') { const d = findShipping(v, depth + 1); if (d != null) return d; }
    return null;
  }

  // Fiche article depuis l'API (/api/v2/items/{id}/details ou /api/v2/items/{id}).
  function itemDetail(json) {
    const it = json && (json.item || json.data || json);
    if (!it || (!it.title && !it.description)) return null;
    const price = num(it.price);
    const fee = num(it.service_fee);
    const tot = num(it.total_item_price);
    const photos = (it.photos || []).map((p) => photoUrl(p, true)).filter(Boolean);
    const u = it.user || {};
    return {
      id: it.id, title: it.title || '', description: it.description || '', price,
      fee: fee ?? (tot && price ? r2(tot - price) : null),
      ship: findShipping(it),
      brand: it.brand_title || (it.brand_dto && it.brand_dto.title) || (it.brand && it.brand.title) || '',
      size: it.size_title || '', cond: it.status || '',
      photos, fav: Number.isFinite(it.favourite_count) ? it.favourite_count : null,
      views: Number.isFinite(it.view_count) ? it.view_count : null,
      user: u.login || '', rating: num(u.feedback_reputation) != null ? r2(num(u.feedback_reputation) * 5) : null,
      reviews: Number.isFinite(u.feedback_count) ? u.feedback_count : null,
      city: u.city || '', url: abs(it.url || (it.id ? `/items/${it.id}` : null)),
      at: when(it),
    };
  }

  // Repli : page HTML de l'article (données JSON-LD « Product » + textes de la page).
  function itemFromHtml(html) {
    const h = String(html || '');
    let prod = null;
    for (const m of h.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
      try {
        const j = JSON.parse(m[1]);
        const list = Array.isArray(j) ? j : j['@graph'] || [j];
        prod = list.find((x) => x && /Product/.test(x['@type'])) || prod;
      } catch (_) {}
    }
    const dec = (s) => String(s || '').replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\u([0-9a-f]{4})/gi, (_, c) => String.fromCharCode(parseInt(c, 16)));
    let desc = prod && prod.description;
    if (!desc) { const m = /"description\\?"\s*:\s*\\?"((?:[^"\\]|\\.){10,4000}?)\\?"/.exec(h); if (m) desc = dec(m[1]); }
    const offer = prod && (Array.isArray(prod.offers) ? prod.offers[0] : prod.offers);
    let ship = offer && offer.shippingDetails ? num((offer.shippingDetails.shippingRate || {}).value) : null;
    if (ship == null) {
      const t = h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;| /g, ' ');
      const m = /(?:livraison|envoi|frais de port|port)[^€]{0,60}?(?:à partir de|dès)\s*(\d{1,3}[.,]\d{2})\s*€/i.exec(t);
      if (m) ship = num(m[1]);
    }
    if (!prod && !desc) return null;
    const imgs = prod ? [].concat(prod.image || []).map((x) => (typeof x === 'string' ? x : x && x.url)).filter(Boolean) : [];
    return {
      title: (prod && prod.name) || '', description: desc || '', price: offer ? num(offer.price) : null,
      fee: null, ship, brand: prod && prod.brand ? (prod.brand.name || prod.brand) : '', size: '', cond: '',
      photos: imgs, fav: null, views: null, user: '', rating: null, reviews: null, city: '', url: offer && offer.url ? abs(offer.url) : null, at: null,
    };
  }

  // Total payé par l'acheteur : prix + protection acheteurs + port (si connu).
  function total(price, fee, ship) {
    const f = fee != null ? fee : buyerFee(price);
    return { fee: f, feeEstimated: fee == null, ship, total: r2(price + f + (ship || 0)), shipKnown: ship != null };
  }

  // Titre d'annonce → requête de cote (retire l'état, les formules de vente…).
  function cleanTitle(t) {
    return String(t || '')
      .replace(/\b(tr[eè]s bon [ée]tat|bon [ée]tat|comme neuf|neuf|tbe|parfait [ée]tat|complet|en boite|avec notice|occasion|vends?|à vendre|urgent|pas cher|envoi rapide|lot de \d+)\b/gi, ' ')
      .replace(/[|•·\-–—_/()[\]!]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  const api = { num, buyerFee, listItems, itemDetail, itemFromHtml, total, cleanTitle, findShipping, when, timestampMs };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).vparse = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
