// Which shop a link on a purchase-plan page leads to, for the consent-gated shop_click event
// (docs/analytics/events.md). Only the shop's id from the plan data is reported, never the address or the part.
const domain = (u) => { try { return new URL(u).hostname.toLowerCase().split('.').slice(-2).join('.'); } catch { return ''; } };

/** Supplier id of an absolute shop URL, or '' (our own pages, the project's GitHub, authors' documentation…). */
export function shopOf(suppliers, url) {
  const d = /^https?:/i.test(url) ? domain(url) : '';
  if (!d || d === 'github.com') return '';
  return Object.keys(suppliers).find((k) => domain(suppliers[k].url) === d) || '';
}

/** One listener for the whole page: the lists are re-rendered with every change of the configuration. */
export function watchShopClicks(doc, { suppliers, robot, track }) {
  const on = (e) => {
    if (e.type === 'auxclick' && e.button !== 1) return;     // middle click opens a tab; right click only a menu
    const a = e.target.closest && e.target.closest('a[href]');
    const shop = a && shopOf(suppliers, a.href);
    if (shop) track('shop_click', { shop, robot, kind: a.closest('#plan-kits, #plan-alt') ? 'kit' : 'part' });
  };
  for (const t of ['click', 'auxclick']) doc.addEventListener(t, on, true);
}
