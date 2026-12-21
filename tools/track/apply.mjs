// What the tracker does with a reading of a shop page (pure: no fs, no network).
//
// decide(source, reading, today) → one result per source:
//   unchanged  the page shows the price we have: checked = today (stock text updated if the state changed)
//   changed    the page shows a new price within MAX_JUMP of the old one, in the same currency: price, stock, checked
//   review     the page was read but cannot be trusted without a person (price jump, other currency, several prices
//              and none is ours, our price is missing): nothing is written, the observation goes to the history
//   failed     the page could not be fetched or read: nothing is written, the source keeps ageing until it is stale
//   manual     the supplier is not read automatically (MANUAL_REASON), or the source has no price to compare
//
// The tracker never changes recommend, flags, URLs or labels and never sets estimate: those stay human decisions.
// A source read by the tracker counts as seen on the page that day, so carried / unverified become verified.

export const MAX_JUMP = 0.35;        // a bigger price move is held for review: more often a wrong variant than a real change
export const STALE_DAYS = 30;        // plan, section 3.2: a source older than this is stale

const round2 = (x) => Math.round(x * 100) / 100;

/** The stock state a stock text describes. */
export function stockStateOf(text) {
  const t = String(text || '').toLowerCase();
  if (!t || t === '—' || t === 'unverified' || t === 'not shown') return null;
  if (/^backorder|pre-?order|na objednávku/.test(t)) return 'backorder';
  if (/out of stock|vyprodáno|sold out|not available/.test(t)) return 'out_of_stock';
  if (/in stock|available|skladem|in store|>\d+ pcs/.test(t)) return 'in_stock';
  return null;
}

/** Stock text in the forms plan-core translates (assets/plan/plan-core.mjs stockText). */
export function stockTextOf(state, count = null) {
  if (state === 'in_stock') return count != null ? `In stock (${count} pcs)` : 'In stock';
  if (state === 'out_of_stock') return 'Out of stock';
  if (state === 'backorder') return 'Backorder';
  return null;
}

/** The source's new stock text: keep the old wording when the state is the same and the shop gave no new count. */
function nextStock(old, state, count) {
  if (!state) return old;
  const oldState = stockStateOf(old);
  if (oldState === state) {
    if (state === 'in_stock' && count != null) return stockTextOf(state, count);
    // an old restock date ("Backorder: 96 expected 2026-10-30") is not confirmed by today's page: plain Backorder
    if (state === 'backorder' && /expected/.test(old || '')) return stockTextOf(state);
    return old;
  }
  return stockTextOf(state, count);
}

/** Pick the offer that is ours from what the page shows. */
function pickOffer(source, offers) {
  const same = offers.filter((o) => !o.currency || !source.currency || o.currency.toUpperCase() === source.currency);
  const exact = same.find((o) => o.price === source.price);
  if (exact) return { offer: exact };
  if (same.length === 1 && !same[0].price_high) return { offer: same[0] };
  if (!same.length) return { why: `page currency ${[...new Set(offers.map((o) => o.currency))].join('/')} ≠ ${source.currency}` };
  return { why: `${same.length} prices on the page (${same.map((o) => o.price).join(', ')}), none is ours (${source.price})` };
}

/**
 * @param {object} source   a source of data/parts/<part>.json (not modified)
 * @param {object} reading  { mode: 'manual', reason } | { ok: false, error } | { ok: true, offers, count }
 * @param {string} today    YYYY-MM-DD
 * @returns {{ outcome: string, patch: object|null, observed: object|null, note: string|null }}
 *          patch = fields to write into the source (null = write nothing)
 */
export function decide(source, reading, today) {
  if (reading.mode === 'manual') return { outcome: 'manual', patch: null, observed: null, note: reading.reason || null };
  if (!reading.ok) return { outcome: 'failed', patch: null, observed: null, note: reading.error };
  if (source.price == null || !source.currency) return { outcome: 'manual', patch: null, observed: { offers: reading.offers }, note: 'no price in our data to compare: set it by hand' };
  const { offer, why } = pickOffer(source, reading.offers);
  if (!offer) return { outcome: 'review', patch: null, observed: { offers: reading.offers }, note: why };
  const observed = { price: offer.price, currency: offer.currency || null, availability: offer.availability || null, ...(reading.count != null ? { count: reading.count } : {}) };
  if (offer.price !== source.price && !offer.currency) return { outcome: 'review', patch: null, observed, note: 'the page gives no currency and the price differs' };
  const jump = Math.abs(offer.price - source.price) / (source.price || 1);
  if (offer.price !== source.price && jump > MAX_JUMP) return { outcome: 'review', patch: null, observed, note: `price ${source.price} → ${offer.price} ${source.currency} (${Math.round(jump * 100)} %): check the variant by hand` };
  const patch = { checked: today };
  if (offer.price !== source.price) patch.price = round2(offer.price);
  const stock = nextStock(source.stock, offer.availability, reading.count ?? null);
  if (stock != null && stock !== source.stock) patch.stock = stock;
  if (source.status === 'carried' || source.status === 'unverified') patch.status = 'verified';
  return { outcome: 'price' in patch ? 'changed' : 'unchanged', patch, observed, note: null };
}

/** Days from a to b (YYYY-MM-DD). */
export const days = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);

/** Freshness of one source on `today`. */
export function freshness(source, today, maxDays = STALE_DAYS) {
  const age = source.checked ? days(source.checked, today) : null;
  return { checked: source.checked || null, age_days: age, stale: age == null || age > maxDays };
}
