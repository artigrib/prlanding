// What a shop page says about price and stock (pure: no fs, no network).
//
// Most shops publish the offer as structured data for search engines, so one reader covers them: schema.org Product
// JSON-LD, then microdata (itemprop="price"), then Open Graph product meta. A supplier in SUPPLIERS can add its own
// stock reader (e.g. a WooCommerce "8 in stock" line) or a different document (Shopify's product .js JSON).
//
// extract(supplier, body, source) → { ok: true, offers: [{ price, currency, availability }], count, stock_text }
//                                  | { ok: false, error }
// availability: 'in_stock' | 'out_of_stock' | 'backorder' | null (not stated)

/** Suppliers the tracker reads. Anything else is checked by hand (mode "manual"). */
export const SUPPLIERS = {
  eckstein: { reader: 'html' },
  // product pages only: /obchod/<category>/<product>; the shop root and /kategorie-produktu/ list many products
  fls: { reader: 'html', count: wooCount, url: (u) => (/\/obchod\/[^/]+\/[^/]+\/[^/]+\/?$/.test(new URL(u).pathname) ? u : null) },
  sigmanortec: { reader: 'html' },
  koptery: { reader: 'html' },
  emotors: { reader: 'html' },
  airsoftshop: { reader: 'html' },
  gensace_de: { reader: 'html' },
  fingertech: { reader: 'html' },
  rotorama: { reader: 'html' },
  hornbach: { reader: 'html' },
  alza: { reader: 'html' },
  botland: { reader: 'html' },
  // Shopify: a product page has a JSON twin at <product url>.js; a collection page lists many products and is not read
  openelab: { reader: 'shopify', url: shopifyJsUrl }
};

/** Why a supplier is not read automatically (shown in the freshness report). */
export const MANUAL_REASON = {
  aliexpress: 'variant prices are rendered by script on the page: check by hand',
  prusa: 'quote form, no listed price', craftcloud: 'quote form, no listed price',
  readme: 'documentation reference, not a shop', none: 'included with another part'
};

/** The URL the tracker fetches for a source, or null when that page cannot be read automatically. */
export function fetchUrl(source) {
  const s = SUPPLIERS[source.supplier];
  if (!s) return null;
  return s.url ? s.url(source.url) : source.url;
}

export function shopifyJsUrl(url) {
  const u = new URL(url);
  const m = /^(\/[a-z]{2}(?:-[a-z]{2})?)?\/products\/([^/?#]+)\/?$/i.exec(u.pathname);
  if (!m) return null;   // collection or search page: many products, no single offer
  return `${u.origin}${m[1] || ''}/products/${m[2]}.js`;
}

export function extract(supplier, body, source = {}) {
  const s = SUPPLIERS[supplier];
  if (!s) return { ok: false, error: `no reader for supplier "${supplier}"` };
  try {
    const r = s.reader === 'shopify' ? readShopify(body, source) : readHtml(body);
    if (!r.offers.length) return { ok: false, error: 'no price on the page (no Product JSON-LD, microdata or product meta)' };
    if (s.count) { const n = s.count(body); if (n != null) r.count = n; }
    return { ok: true, ...r };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* ---------------- generic HTML ---------------- */

export function readHtml(html) {
  let offers = jsonLdOffers(html);
  let via = 'json-ld';
  if (!offers.length) { offers = microdataOffers(html); via = 'microdata'; }
  if (!offers.length) { offers = metaOffers(html); via = 'meta'; }
  return { offers, via };
}

const decode = (s) => String(s).replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');

/** A price as the shop wrote it: 24.35, "24,35", "1 499,00", "1.499,00", "1,499.00" → number. */
export function num(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v == null) return null;
  let s = decode(v).replace(/[^\d.,-]/g, '');
  if (!/\d/.test(s)) return null;
  const lastDot = s.lastIndexOf('.'), lastComma = s.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    // the later separator is the decimal one
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (lastComma >= 0) {
    s = /,\d{1,2}$/.test(s) ? s.replace(/\.(?=.*,)/g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if ((s.match(/\./g) || []).length > 1) {
    s = s.replace(/\.(?=.*\.)/g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** schema.org availability (URL or bare word) → our three states. */
export function availability(v) {
  if (v == null) return null;
  const w = String(Array.isArray(v) ? v[0] : v).replace(/^https?:\/\/schema\.org\//i, '').replace(/^schema:/i, '').trim().toLowerCase();
  if (['instock', 'instoreonly', 'onlineonly', 'limitedavailability', 'in stock', 'in_stock'].includes(w)) return 'in_stock';
  if (['outofstock', 'soldout', 'discontinued', 'out of stock', 'out_of_stock'].includes(w)) return 'out_of_stock';
  if (['backorder', 'preorder', 'presale', 'madetoorder'].includes(w)) return 'backorder';
  return null;
}

function* jsonLdBlocks(html) {
  const re = /<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  for (let m; (m = re.exec(html));) {
    const txt = m[1].trim().replace(/^<!\[CDATA\[|\]\]>$/g, '');
    try { yield JSON.parse(txt); } catch { /* a broken block on the page: skip it, others may be fine */ }
  }
}

function* walk(node) {
  if (Array.isArray(node)) { for (const x of node) yield* walk(x); return; }
  if (!node || typeof node !== 'object') return;
  yield node;
  for (const k of ['@graph', 'mainEntity', 'itemListElement', 'item', 'hasVariant']) if (node[k]) yield* walk(node[k]);
}

const isType = (n, t) => [].concat(n['@type'] || []).some((x) => String(x).toLowerCase() === t);

function jsonLdOffers(html) {
  const out = [];
  for (const block of jsonLdBlocks(html)) {
    for (const n of walk(block)) {
      if (!isType(n, 'product') && !isType(n, 'productgroup')) continue;
      for (const o of [].concat(n.offers || [])) {
        if (!o || typeof o !== 'object') continue;
        const avail = availability(o.availability);
        const cur = o.priceCurrency || (o.priceSpecification && o.priceSpecification.priceCurrency) || null;
        if (isType(o, 'aggregateoffer')) {
          const lo = num(o.lowPrice), hi = num(o.highPrice);
          if (lo != null) out.push({ price: lo, currency: cur, availability: avail, ...(hi != null && hi !== lo ? { price_high: hi } : {}) });
          for (const sub of [].concat(o.offers || [])) pushOffer(out, sub);
          continue;
        }
        pushOffer(out, o, cur, avail);
      }
    }
  }
  return dedupe(out);
}

function pushOffer(out, o, cur = o.priceCurrency, avail = availability(o.availability)) {
  let p = num(o.price);
  if (p == null && o.priceSpecification) p = num([].concat(o.priceSpecification)[0].price);
  if (p != null) out.push({ price: p, currency: cur || null, availability: avail });
}

const dedupe = (offers) => {
  const seen = new Set();
  return offers.filter((o) => { const k = `${o.price}|${o.currency}|${o.availability}`; return seen.has(k) ? false : (seen.add(k), true); });
};

const attr = (tag, name) => { const m = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag); return m ? decode(m[2] ?? m[3] ?? m[4]) : null; };

function microdataOffers(html) {
  const tags = (prop) => [...html.matchAll(new RegExp(`<[^>]*\\bitemprop\\s*=\\s*["']?${prop}["']?[^>]*>`, 'gi'))].map((m) => ({ tag: m[0], at: m.index }));
  const prices = tags('price');
  if (!prices.length) return [];
  const cur = tags('priceCurrency')[0];
  const av = tags('availability')[0];
  const out = [];
  for (const { tag, at } of prices) {
    let v = attr(tag, 'content');
    if (v == null) { const m = /^[^<]*/.exec(html.slice(at + tag.length)); v = m && m[0]; }
    const p = num(v);
    if (p != null) out.push({ price: p, currency: cur ? attr(cur.tag, 'content') : null, availability: av ? availability(attr(av.tag, 'href') || attr(av.tag, 'content')) : null });
  }
  return dedupe(out);
}

function metaOffers(html) {
  const meta = {};
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const k = (attr(m[0], 'property') || attr(m[0], 'name') || '').toLowerCase();
    if (k) meta[k] = attr(m[0], 'content');
  }
  const p = num(meta['product:price:amount'] ?? meta['og:price:amount']);
  if (p == null) return [];
  return [{ price: p, currency: meta['product:price:currency'] || meta['og:price:currency'] || null, availability: availability(meta['product:availability'] || meta['og:availability']) }];
}

/* ---------------- shop specific ---------------- */

/** WooCommerce prints the stock count as `<p class="stock in-stock">8 in stock</p>` (or "8 skladem"). */
export function wooCount(html) {
  const m = /<p[^>]*class=["'][^"']*\bstock\b[^"']*["'][^>]*>\s*(?:<[^>]+>\s*)*(\d+)\s*(?:in stock|ks|skladem|na skladě)/i.exec(html);
  return m ? Number(m[1]) : null;
}

/** Shopify /products/<handle>.js: prices in cents, one entry per variant; the source label names the variant. */
export function readShopify(body, source = {}) {
  const j = JSON.parse(body);
  const variants = j.variants || [];
  const want = variantHint(source);
  const pick = want ? variants.filter((v) => want.test(`${v.title} ${v.name || ''} ${v.sku || ''}`)) : variants;
  const list = pick.length ? pick : variants;
  const offers = dedupe(list.map((v) => ({ price: typeof v.price === 'number' ? v.price / 100 : num(v.price), currency: null, availability: v.available ? 'in_stock' : 'out_of_stock' })));
  return { offers, via: 'shopify' };
}

function variantHint(source) {
  const m = /\bC0\d\d\b/i.exec(`${source.label || ''} ${source.part || ''}`);
  return m ? new RegExp(`\\b${m[0]}\\b`, 'i') : null;
}
