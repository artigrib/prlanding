# Price and stock tracker

Pipeline area C (`docs/pipeline/PLAN.md`). Re-checks every shop source already in the parts library
(`data/parts/<part>.json`), keeps a history and marks what is stale. It never adds sources, never changes a robot map,
`recommend`, flags, URLs or labels, and never sets `estimate`: those stay human decisions. We are not a seller and
there are no affiliate links.

## When it runs

`.github/workflows/track-prices.yml`, every Monday 04:23 UTC, and by hand (Actions → track-prices → Run workflow,
with an optional dry run). Shops are not reachable from the cloud sessions that develop the site, so the real checks
run only in GitHub Actions; locally the tracker reads saved pages.

1. **Read** each product page once: robots.txt first (a disallowed page is never requested, robots.txt answering 5xx
   means all disallowed), one request per host every 8 s, User-Agent `printedrobotics-price-check/1.0`.
2. **Apply** the readings to the newest `main` (`tools/track/commit.sh`). The tracker may change only `data/parts/`;
   anything else fails the run.
3. **Check**: `node tools/build.mjs` (regenerates plan data and pages, the bridge copies, the home page facts),
   `tools/check-components.mjs`, every `tests/*.test.mjs`, `tools/pipeline.mjs --check`. Any failure: nothing is
   pushed and the workflow fails.
4. **Commit and push to `main`** as `github-actions[bot]` (owner's decision: no PR for price data). If `main` moved
   meanwhile, the readings are applied again to the new `main` (up to 3 times; shops are not asked twice).

The job summary lists what changed, what needs a person and what could not be read. The fetched pages are kept as
an artifact for 14 days, to refresh the test fixtures.

## What it writes

| Outcome | When | Written |
|---|---|---|
| `unchanged` | the page shows our price | `checked` = today; `stock` if the state changed; `carried`/`unverified` → `verified` |
| `changed` | a new price ≤ 35 % away, same currency | `price`, `stock`, `checked`, status as above |
| `review` | bigger price move, other currency, no currency, several prices and none is ours | nothing: the observation goes to the history |
| `failed` | page not fetched (HTTP error, timeout, robots.txt) or no structured price on it | nothing: the source keeps ageing |
| `manual` | shop without a reader, category page, quote form, `estimate`, source without a price | nothing |

Stock texts it writes: `In stock`, `In stock (N pcs)`, `Out of stock`, `Backorder` (the plan page translates them).
When the state is the same and the shop gives no count, the old wording stays.

- `data/parts/_history/<date>.json`: every source of a run with its outcome, before/after and what the page showed.
- `data/parts/_history/freshness.json`: every source with `mode` (auto/manual), `checked`, `age_days` and `stale`
  (older than 30 days, plan 3.2), plus the last outcome. This is the input for the "freshness" shown on the site
  (area H) and for a person going through the manual sources.

## Shops

Readers are in `extract.mjs` (`SUPPLIERS`). Most shops publish the offer for search engines, so one reader covers
them: schema.org Product JSON-LD, then microdata (`itemprop="price"`), then `product:price:*` meta. Shop specifics:
FLS (WooCommerce stock count, product pages only), OpenELAB (Shopify `<product>.js`; collection pages are manual).
AliExpress, print services and documentation references are manual (`MANUAL_REASON`).

A new shop: add it to `SUPPLIERS` (usually `{ reader: 'html' }`), save one of its product pages to
`tests/fixtures/track/` with the URL in `index.json`, add an assertion in `tests/track.test.mjs`.

## Locally

```sh
node tools/track/track.mjs --fixtures tests/fixtures/track --dry-run   # report for the saved pages
node tools/track/track.mjs --freshness                                 # rewrite freshness.json for today
node --test tests/track.test.mjs
```

`tests/fixtures/track/` holds pages shaped like each shop platform's markup (JTL-Shop JSON-LD, WooCommerce,
PrestaShop microdata, product meta, Shopify product JSON); they are not byte copies of the live pages. Replace them
with pages from the workflow's artifact (`shop-pages-<run>`, `readings.json`: URL → body) when a run shows a reader
miss.

`tests/fixtures/plan-frozen/` is a frozen copy of the SO-101 and SVRN data for the tests that pin totals: live prices
move with every run. Refresh it only on purpose (`node tools/track/freeze-plan-fixture.mjs`) and fix the pinned values.
