// core/parse — extracteurs d'annonces par source (texte HTML/JSON → [{title, price, url, img}]).
// Fonctions pures, sans DOM (testées sous Node). Repris de Vinted Price Helper v2.1 + secours JSON-LD.
// ⚠️ Balisages externes non revérifiés sur page réelle : à recaler avec des pages enregistrées.
(function (root) {
  const S = typeof module !== 'undefined' && module.exports ? require('./stats.js') : root.VH.stats;
  const money = S.money;
  const USD_EUR = 0.93;
  const txt = (h) => String(h || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const attr = (h, name) => { const m = new RegExp(`${name}="([^"]+)"`).exec(h); return m ? m[1].replace(/&amp;/g, '&') : null; };
  const priceIn = (h) => { const m = /([$€]?\s*\d[\d\s.,  ]*)\s*(EUR|€)?/.exec(txt(h)); return m ? money(m[1]) : null; };

  // JSON-LD Product / ItemList → annonces (secours générique).
  function jsonLd(html) {
    const out = [];
    const re = /<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g;
    let m;
    while ((m = re.exec(html))) {
      let j;
      try { j = JSON.parse(m[1]); } catch (_) { continue; }
      const walk = (x) => {
        if (!x || typeof x !== 'object') return;
        if (Array.isArray(x)) return x.forEach(walk);
        const off = Array.isArray(x.offers) ? x.offers[0] : x.offers;
        if (x.name && off && off.price != null) {
          out.push({ title: String(x.name), price: money(off.price), url: x.url || off.url || null, img: [].concat(x.image || [])[0] || null });
        }
        Object.values(x).forEach(walk);
      };
      walk(j);
    }
    return out.filter((i) => i.price);
  }

  // eBay ventes réussies : blocs « s-item » (ancien) ou « s-card » (nouveau).
  function ebay(html) {
    const items = [];
    for (const blk of String(html).split(/<li\b/).slice(1)) {
      if (!/s-item|s-card/.test(blk.slice(0, 400))) continue;
      const t = /class="[^"]*(?:s-item__title|s-card__title)[^"]*"[^>]*>([\s\S]*?)<\/(?:div|span|h3)>/.exec(blk);
      const p = /class="[^"]*(?:s-item__price|s-card__price)[^"]*"[^>]*>([\s\S]*?)<\/(?:span|div)>/.exec(blk);
      if (!t || !p) continue;
      const title = txt(t[1]).replace(/^(Nouvelle annonce|New listing)\s*/i, '');
      if (!title || /^shop on ebay$/i.test(title)) continue;
      const u = /href="(https:\/\/www\.ebay\.[a-z.]+\/itm\/[^"]+)"/.exec(blk);
      const im = /<img[^>]+(?:data-src|src)="(https:\/\/i\.ebayimg\.com\/[^"]+)"/.exec(blk);
      items.push({ title, price: priceIn(p[1]), url: u ? u[1].replace(/&amp;/g, '&') : null, img: im ? im[1] : null });
    }
    if (items.length) return items.filter((i) => i.price);
    // Secours (tracker v2.1) : prix seuls.
    const out = [];
    const re = /su-styled-text[^"]*"[^>]*>\s*([\d\s., ]+)\s*(?:EUR|€)/g;
    let m;
    while ((m = re.exec(html)) && out.length < 80) { const v = money(m[1]); if (v) out.push({ title: '', price: v, url: null, img: null }); }
    return out.length ? out : jsonLd(html);
  }

  // PriceCharting : page produit (ids) ou tableau de résultats (classes). Prix $ → €.
  const pcPrice = (h) => { const m = /([$€])\s*([\d.,]+)/.exec(txt(h)); if (!m) return null; const v = money(m[1] === '$' ? m[2].replace(/,/g, '') : m[2]); return v == null ? null : m[1] === '$' ? Math.round(v * USD_EUR * 100) / 100 : v; };
  function pricecharting(html) {
    const h = String(html);
    const byId = (id) => { const m = new RegExp(`id="${id}"[\\s\\S]{0,400}?class="price[^"]*"[^>]*>([^<]+)<`).exec(h); return m ? pcPrice(m[1]) : null; };
    const single = { loose: byId('used_price'), cib: byId('complete_price'), neuf: byId('new_price') };
    if (single.loose != null || single.cib != null || single.neuf != null) {
      const name = /<h1[^>]*id="product_name"[^>]*>([\s\S]*?)<\/h1>/.exec(h);
      return [{ title: name ? txt(name[1]) : '', ...single, price: single.cib ?? single.loose ?? single.neuf, url: null, img: null }];
    }
    const rows = [];
    for (const row of h.split(/<tr\b/).slice(1)) {
      const a = /<td[^>]*class="[^"]*title[^"]*"[^>]*>[\s\S]*?<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(row);
      if (!a) continue;
      const cell = (cls) => { const m = new RegExp(`class="[^"]*(?:${cls})[^"]*"[^>]*>([\\s\\S]{0,160}?)<\\/td>`).exec(row); return m ? pcPrice(m[1]) : null; };
      const console_ = /<td[^>]*class="[^"]*console[^"]*"[^>]*>([\s\S]*?)<\/td>/.exec(row);
      const it = { title: txt(a[2]) + (console_ ? ' ' + txt(console_[1]) : ''), loose: cell('used_price'), cib: cell('cib_price|complete_price'), neuf: cell('new_price') };
      it.price = it.cib ?? it.loose ?? it.neuf;
      it.url = a[1].startsWith('http') ? a[1] : 'https://www.pricecharting.com' + a[1];
      it.img = null;
      if (it.price) rows.push(it);
    }
    return rows;
  }

  // Rakuten : offres en JSON ("salePrice") + JSON-LD.
  function rakuten(html) {
    const ld = jsonLd(html);
    if (ld.length) return ld;
    const out = [];
    const re = /"salePrice"\s*:\s*"?([\d.]+)"?/g;
    let m;
    while ((m = re.exec(html)) && out.length < 80) { const v = parseFloat(m[1]); if (v > 0) out.push({ title: '', price: v, url: null, img: null }); }
    return out;
  }

  // Leboncoin : annonces dans __NEXT_DATA__ (objets avec subject + price), sinon price_cents.
  function lbc(html) {
    const out = [];
    const nd = /<script[^>]+id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
    if (nd) {
      let j;
      try { j = JSON.parse(nd[1]); } catch (_) { j = null; }
      const seen = new Set();
      const walk = (x) => {
        if (!x || typeof x !== 'object') return;
        if (Array.isArray(x)) return x.forEach(walk);
        if (typeof x.subject === 'string' && x.price != null) {
          const price = Array.isArray(x.price) ? x.price[0] : x.price_cents ? x.price_cents / 100 : x.price;
          const key = x.list_id || x.url || x.subject;
          if (!seen.has(key)) {
            seen.add(key);
            const im = x.images || {};
            out.push({ title: x.subject, price: Number(price) || null, url: x.url || null, img: im.thumb_url || (im.urls && im.urls[0]) || im.small_url || null });
          }
          return;
        }
        Object.values(x).forEach(walk);
      };
      walk(j);
    }
    if (out.length) return out.filter((i) => i.price);
    const re = /"price_cents"\s*:\s*(\d{2,8})/g;
    let m;
    while ((m = re.exec(html)) && out.length < 80) out.push({ title: '', price: parseInt(m[1], 10) / 100, url: null, img: null });
    return out;
  }

  // Vinted : réponse JSON de api.vinted.fr/svc-catalogue/items (relevée le 2026-10-10).
  function vinted(json, origin) {
    return ((json && json.items) || []).map((it) => {
      const amount = it.price && typeof it.price === 'object' ? it.price.amount : it.price;
      const th = it.photo && (it.photo.thumbnails || []);
      const img = (th && (th.find((t) => /310|150/.test(t.type || '')) || th[0]) || {}).url || (it.photo && it.photo.url) || null;
      const url = it.url ? (/^https?:/.test(it.url) ? it.url : (origin || 'https://www.vinted.fr') + it.url) : null;
      const o = { title: it.title || '', price: money(amount), url, img, id: it.id, cond: it.status || null, fav: Number.isFinite(it.favourite_count) ? it.favourite_count : undefined };
      if (it.size_title) o.size = String(it.size_title); // taille d'un vêtement (même champ que vparse.listItems) : écarte les produits dérivés
      return o;
    }).filter((i) => i.price);
  }

  // Micromania (Salesforce Commerce Cloud) : tuiles produit, sinon données GTM, sinon JSON-LD.
  // ⚠️ Balisage non vérifié sur page réelle : plusieurs stratégies, à recaler avec une page enregistrée.
  // Les jeux d'occasion sont des fiches à part (« … - Occasion »), ou un prix « Occasion » dans la tuile.
  function micromania(html) {
    const h = String(html);
    const abs = (u) => (!u ? null : /^https?:/.test(u) ? u : 'https://www.micromania.fr' + (u.startsWith('/') ? '' : '/') + u);
    const out = [];
    const seen = new Set();
    const push = (it) => {
      if (!it.title || !it.price) return;
      const k = it.title.toLowerCase() + '|' + it.price;
      if (seen.has(k)) return;
      seen.add(k);
      it.used = it.used || /occasion/i.test(it.title);
      out.push(it);
    };
    const parts = h.split(/<div[^>]+class="[^"]*\bproduct-tile\b[^"]*"/).slice(1);
    const tiles = parts.length ? parts : h.split(/(?=<[^>]+\bdata-pid=")/).slice(1);
    for (const raw of tiles) {
      const blk = raw.slice(0, 8000);
      const t = /class="[^"]*(?:pdp-link|product-name|tile-title|product-title|name-link)[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div|h2|h3|span|p)>/.exec(blk)
        || /<a[^>]+class="[^"]*link[^"]*"[^>]*>([\s\S]*?)<\/a>/.exec(blk);
      let title = t ? txt(t[1]) : '';
      if (!title) { const a = /<img[^>]+alt="([^"]{3,200})"/.exec(blk) || /<a[^>]+title="([^"]{3,200})"/.exec(blk); title = a ? txt(a[1]) : ''; }
      const u = /href="([^"]+\.html[^"]*)"/.exec(blk);
      const im = /<img[^>]+(?:data-src|src)="([^"]+)"/.exec(blk);
      const text = txt(blk);
      const occ = /occasion[^0-9€]{0,40}(\d{1,4}[.,]\d{2})\s*€/i.exec(text);
      const cont = /class="[^"]*\bvalue\b[^"]*"[^>]*content="(\d+(?:\.\d+)?)"/.exec(blk) || /content="(\d+\.\d{2})"/.exec(blk);
      const any = /(\d{1,4}[.,]\d{2})\s*€/.exec(text);
      const price = occ ? money(occ[1]) : cont ? parseFloat(cont[1]) : any ? money(any[1]) : null;
      push({ title, price, url: abs(u && u[1].replace(/&amp;/g, '&')), img: im ? abs(im[1]) : null, used: !!occ });
    }
    if (out.length) return out;
    // Secours : objets GTM / dataLayer { name, price } dans les attributs ou scripts.
    const d = h.replace(/&quot;/g, '"');
    const re = /"(?:name|item_name)"\s*:\s*"([^"]{3,160})"[^{}]{0,600}?"(?:price|item_price)"\s*:\s*"?(\d+(?:\.\d+)?)/g;
    let m;
    while ((m = re.exec(d)) && out.length < 80) push({ title: m[1], price: parseFloat(m[2]), url: null, img: null });
    if (out.length) return out;
    return jsonLd(h).map((i) => ({ ...i, used: /occasion/i.test(i.title) }));
  }

  // Page de défi anti-bot (servie parfois en 200).
  const isChallenge = (html) => /pardon our interruption|captcha-delivery|geo\.captcha|datadome|cf-chl|just a moment/i.test(String(html).slice(0, 60000)) && String(html).length < 80000;

  const api = { ebay, pricecharting, rakuten, lbc, vinted, micromania, jsonLd, isChallenge, txt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else (root.VH = root.VH || {}).parse = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
