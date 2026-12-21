// Price and stock tracker (tools/track/): page readers on saved pages, the write rules, robots.txt, freshness and a
// whole run on a copy of the data that must still pass the component checks.
// node --test tests/track.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { extract, fetchUrl, num, availability, shopifyJsUrl, wooCount } from '../tools/track/extract.mjs';
import { decide, freshness, stockStateOf, MAX_JUMP } from '../tools/track/apply.mjs';
import { robotsAllows, politeFetcher } from '../tools/track/fetch.mjs';
import { loadParts, plan, run, freshnessReport, summary, write, fixturePages, HISTORY } from '../tools/track/track.mjs';
import { checkComponents } from '../tools/check-components.mjs';
import { stockText } from '../assets/plan/plan-core.mjs';

const ROOT = new URL('../', import.meta.url).pathname;
const FIX = path.join(ROOT, 'tests/fixtures/track');
const page = (f) => fs.readFileSync(path.join(FIX, f), 'utf8');
const TODAY = '2026-12-18';
const src = (o = {}) => ({ id: 's', supplier: 'eckstein', url: 'https://eckstein-shop.de/x', price: 10, currency: 'EUR', stock: 'Available', checked: '2026-11-07', status: 'verified', recommend: true, ...o });

/** A copy of the frozen SO-101 + SVRN data (tests/fixtures/plan-frozen/: live prices move with every tracker run) with
 *  the live schemas, so a run can write without touching the repository. */
const FROZEN = path.join(ROOT, 'tests/fixtures/plan-frozen');
function sandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'track-'));
  fs.cpSync(path.join(FROZEN, 'data'), path.join(dir, 'data'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'data/components/schema'), path.join(dir, 'data/components/schema'), { recursive: true });
  return dir;
}

test('prices as shops write them', () => {
  assert.equal(num('24.35'), 24.35);
  assert.equal(num('24,35'), 24.35);
  assert.equal(num('1 499,00'), 1499);
  assert.equal(num('1.499,00'), 1499);
  assert.equal(num('1,499.00'), 1499);
  assert.equal(num('1,499'), 1499);
  assert.equal(num('30,86&nbsp;€'), 30.86);
  assert.equal(num(5.95), 5.95);
  assert.equal(num('—'), null);
  assert.equal(availability('https://schema.org/InStock'), 'in_stock');
  assert.equal(availability('http://schema.org/BackOrder'), 'backorder');
  assert.equal(availability('out of stock'), 'out_of_stock');
  assert.equal(availability('PreOrder'), 'backorder');
  assert.equal(availability('whatever'), null);
});

test('readers: JSON-LD (plain and @graph), WooCommerce, microdata, product meta, Shopify', () => {
  let r = extract('eckstein', page('eckstein-c018.html'));
  assert.deepEqual(r.offers, [{ price: 27.1, currency: 'EUR', availability: 'in_stock' }]);
  assert.equal(r.via, 'json-ld');
  r = extract('eckstein', page('eckstein-bus-board.html'));
  assert.deepEqual(r.offers, [{ price: 5.95, currency: 'EUR', availability: 'backorder' }]);
  r = extract('fls', page('fls-malenki-nano.html'));
  assert.deepEqual(r.offers, [{ price: 30.86, currency: 'EUR', availability: 'in_stock' }]);
  assert.equal(r.count, 5);
  r = extract('sigmanortec', page('sigmanortec-sts3215.html'));
  assert.deepEqual(r.offers, [{ price: 289.99, currency: 'RON', availability: 'in_stock' }]);
  assert.equal(r.via, 'microdata');
  r = extract('koptery', page('koptery-fs-i6x.html'));
  assert.deepEqual(r.offers, [{ price: 1499, currency: 'CZK', availability: 'out_of_stock' }]);
  assert.equal(r.via, 'meta');
  r = extract('openelab', page('openelab-printed.js'), { label: 'OpenELAB' });
  assert.deepEqual(r.offers.map((o) => o.price), [38.8, 249]);
  // a page with no structured price is a failure, never a guess from visible text
  r = extract('hornbach', page('hornbach-clamps.html'));
  assert.equal(r.ok, false);
  assert.match(r.error, /no price/);
  assert.equal(extract('aliexpress', '<html></html>').ok, false);
});

test('which URL is read: product pages only', () => {
  assert.equal(shopifyJsUrl('https://openelab.io/pl/products/seeed-kit'), 'https://openelab.io/pl/products/seeed-kit.js');
  assert.equal(shopifyJsUrl('https://openelab.io/products/seeed-kit/'), 'https://openelab.io/products/seeed-kit.js');
  assert.equal(shopifyJsUrl('https://openelab.io/cs/collections/feetech-motor'), null);
  assert.equal(fetchUrl({ supplier: 'fls', url: 'https://www.flsbattlebots.cz/en/obchod/components/controls/malenki-nano' }), 'https://www.flsbattlebots.cz/en/obchod/components/controls/malenki-nano');
  assert.equal(fetchUrl({ supplier: 'fls', url: 'https://www.flsbattlebots.cz/en/obchod' }), null);
  assert.equal(fetchUrl({ supplier: 'fls', url: 'https://www.flsbattlebots.cz/en/kategorie-produktu/components/fasteners' }), null);
  assert.equal(fetchUrl({ supplier: 'aliexpress', url: 'https://www.aliexpress.com/item/1.html' }), null);
  assert.equal(wooCount('<p class="stock in-stock">12 skladem</p>'), 12);
  assert.equal(wooCount('<p class="stock out-of-stock">Out of stock</p>'), null);
});

test('write rules: small price move written, big move / other currency / ambiguous held for a person', () => {
  const ok = (offers, extra = {}) => ({ ok: true, offers, ...extra });
  let d = decide(src(), ok([{ price: 10, currency: 'EUR', availability: 'in_stock' }]), TODAY);
  assert.equal(d.outcome, 'unchanged');
  assert.deepEqual(d.patch, { checked: TODAY }, 'same state keeps the old stock wording');
  d = decide(src(), ok([{ price: 11.5, currency: 'EUR', availability: 'out_of_stock' }]), TODAY);
  assert.equal(d.outcome, 'changed');
  assert.deepEqual(d.patch, { checked: TODAY, price: 11.5, stock: 'Out of stock' });
  d = decide(src(), ok([{ price: 10 * (1 + MAX_JUMP) + 0.5, currency: 'EUR', availability: 'in_stock' }]), TODAY);
  assert.equal(d.outcome, 'review');
  assert.equal(d.patch, null);
  d = decide(src(), ok([{ price: 10, currency: 'CZK', availability: 'in_stock' }]), TODAY);
  assert.equal(d.outcome, 'review');
  assert.match(d.note, /currency/);
  d = decide(src(), ok([{ price: 12, currency: 'EUR' }, { price: 13, currency: 'EUR' }]), TODAY);
  assert.equal(d.outcome, 'review', 'several variants, none ours');
  d = decide(src(), ok([{ price: 12, currency: 'EUR' }, { price: 10, currency: 'EUR' }]), TODAY);
  assert.equal(d.outcome, 'unchanged', 'our variant is among them');
  d = decide(src(), ok([{ price: 11, currency: null }]), TODAY);
  assert.equal(d.outcome, 'review', 'no currency on the page and a different price');
  d = decide(src({ price: null, currency: null }), ok([{ price: 11, currency: 'EUR' }]), TODAY);
  assert.equal(d.outcome, 'manual');
  assert.equal(decide(src(), { ok: false, error: 'HTTP 503' }, TODAY).outcome, 'failed');
  assert.equal(decide(src(), { mode: 'manual', reason: 'x' }, TODAY).patch, null);
});

test('write rules: status, counts and restock dates', () => {
  const ok = (offers, extra = {}) => ({ ok: true, offers, ...extra });
  let d = decide(src({ status: 'carried' }), ok([{ price: 10, currency: 'EUR', availability: 'in_stock' }]), TODAY);
  assert.equal(d.patch.status, 'verified', 'read on the shop page today = verified');
  d = decide(src({ stock: 'In stock (8 pcs)' }), ok([{ price: 10, currency: 'EUR', availability: 'in_stock' }], { count: 5 }), TODAY);
  assert.equal(d.patch.stock, 'In stock (5 pcs)');
  d = decide(src({ stock: 'Backorder: 96 expected 2026-10-30' }), ok([{ price: 10, currency: 'EUR', availability: 'backorder' }]), TODAY);
  assert.equal(d.patch.stock, 'Backorder', 'an old restock date is not confirmed by today\'s page');
  d = decide(src({ stock: 'Backorder: 96 expected 2026-10-30' }), ok([{ price: 10, currency: 'EUR', availability: 'in_stock' }]), TODAY);
  assert.equal(d.patch.stock, 'In stock');
  d = decide(src({ stock: 'Available' }), ok([{ price: 10, currency: 'EUR', availability: null }]), TODAY);
  assert.equal(d.patch.stock, undefined, 'no availability on the page: stock text kept');
  // every text the tracker writes has a Czech form on the plan page
  for (const t of ['In stock', 'In stock (5 pcs)', 'Out of stock', 'Backorder']) assert.notEqual(stockText(t, 'cs'), t, t);
  assert.equal(stockStateOf('>10 pcs'), 'in_stock');
  assert.equal(stockStateOf('77 sold'), null);
});

test('robots.txt: our group wins over *, longest rule wins, Allow on a tie', () => {
  const txt = `User-agent: *\nDisallow: /checkout\nDisallow: /*?sort=\nAllow: /checkout/help\n\nUser-agent: Googlebot\nDisallow: /`;
  const ok = robotsAllows(txt);
  assert.equal(ok('/product/x'), true);
  assert.equal(ok('/checkout/pay'), false);
  assert.equal(ok('/checkout/help'), true);
  assert.equal(ok('/list?sort=price'), false);
  const ours = robotsAllows(`User-agent: *\nDisallow: /\n\nUser-agent: printedrobotics-price-check\nAllow: /p/\nDisallow: /`);
  assert.equal(ours('/p/1'), true);
  assert.equal(ours('/x'), false);
  assert.equal(robotsAllows('User-agent: *\nDisallow:')('/anything'), true);
  assert.equal(robotsAllows('')('/anything'), true);
  assert.equal(robotsAllows('User-agent: *\nDisallow: /*.js$')('/products/a.js'), false);
});

test('polite fetcher: robots.txt first, disallowed pages never requested, one pause per host', async () => {
  const calls = [];
  const fake = async (url) => {
    calls.push(url);
    if (url.endsWith('/robots.txt')) return { ok: true, status: 200, text: async () => 'User-agent: *\nDisallow: /private' };
    return { ok: true, status: 200, text: async () => '<html>ok</html>' };
  };
  const f = politeFetcher({ gapMs: 0, fetchImpl: fake });
  assert.deepEqual(await f('https://shop.example/p/1'), { ok: true, status: 200, body: '<html>ok</html>' });
  assert.match((await f('https://shop.example/private/2')).error, /robots/);
  assert.equal((await f('http://shop.example/p/1')).ok, false);
  assert.deepEqual(calls, ['https://shop.example/robots.txt', 'https://shop.example/p/1'], 'robots.txt read once, private page never fetched');
  const down = politeFetcher({ gapMs: 0, fetchImpl: async () => ({ ok: false, status: 503, text: async () => '' }) });
  assert.match((await down('https://down.example/p')).error, /robots/, 'robots.txt 5xx = everything disallowed');
});

test('every shop source is either read or listed for a person, never silently skipped', () => {
  const parts = loadParts(ROOT);
  const p = plan(parts);
  let n = 0;
  for (const { part } of Object.values(parts)) n += part.sources.filter((s) => s.kind !== 'reference').length;
  assert.equal(p.length, n);
  for (const t of p) assert.ok(t.url || t.reason, `${t.part}/${t.source}`);
  assert.ok(p.some((t) => t.supplier === 'eckstein' && t.url), 'Eckstein product pages are read');
  assert.ok(p.filter((t) => t.supplier === 'aliexpress').every((t) => !t.url), 'AliExpress is manual');
  assert.ok(p.filter((t) => t.reason && /estimate/.test(t.reason)).length >= 1, 'estimates are never re-priced');
});

test('a run on saved pages writes the parts, a snapshot and freshness, and the data still passes the checks', () => {
  const dir = sandbox();
  const parts = loadParts(dir);
  const report = run(parts, fixturePages(FIX), TODAY);
  const fresh = freshnessReport(parts, TODAY, report.results);
  write(dir, parts, report, fresh);
  const r = (part, source) => report.results.find((x) => x.part === part && x.source === source);
  assert.equal(r('feetech-sts3215-c018', 'eckstein').outcome, 'changed');
  assert.deepEqual(r('feetech-sts3215-c018', 'eckstein').before.price, 26.45);
  assert.equal(r('feetech-sts3215-c001', 'sigmanortec').outcome, 'review');
  assert.equal(r('malenki-nano', 'fls').outcome, 'unchanged');
  assert.equal(r('flysky-fs-i6x', 'koptery').after.stock, 'Out of stock');
  assert.equal(r('bus-servo-driver-board', 'eckstein').after.stock, 'Backorder');
  assert.equal(r('table-clamps', 'hornbach').outcome, 'failed');
  assert.equal(r('so101-printed-follower', 'openelab_printed').outcome, 'unchanged');

  const part = (id) => JSON.parse(fs.readFileSync(path.join(dir, 'data/parts', id + '.json'), 'utf8'));
  const c018 = part('feetech-sts3215-c018').sources.find((s) => s.id === 'eckstein');
  assert.equal(c018.price, 27.1);
  assert.equal(c018.checked, TODAY);
  const sig = part('feetech-sts3215-c001').sources.find((s) => s.id === 'sigmanortec');
  assert.equal(sig.price, 197.29, 'held for review: not written');
  assert.equal(sig.checked, '2026-11-07');
  // untouched parts are byte-identical
  assert.equal(fs.readFileSync(path.join(dir, 'data/parts/n10-gearmotor-6v.json'), 'utf8'), fs.readFileSync(path.join(FROZEN, 'data/parts/n10-gearmotor-6v.json'), 'utf8'));

  const snap = JSON.parse(fs.readFileSync(path.join(dir, HISTORY, TODAY + '.json'), 'utf8'));
  assert.equal(snap.date, TODAY);
  assert.equal(snap.results.length, report.results.length);
  const fr = JSON.parse(fs.readFileSync(path.join(dir, HISTORY, 'freshness.json'), 'utf8'));
  const f = (part, source) => fr.sources.find((x) => x.part === part && x.source === source);
  assert.equal(f('feetech-sts3215-c018', 'eckstein').stale, false);
  assert.equal(f('feetech-sts3215-c001', 'sigmanortec').stale, true, 'not re-checked: keeps ageing');
  assert.equal(f('feetech-sts3215-c001', 'sigmanortec').last_outcome, 'review');
  assert.equal(fr.counts.sources, fr.sources.length);
  assert.equal(fr.counts.auto + fr.counts.manual, fr.counts.sources);

  // the tracker writes nothing outside data/parts/
  const touched = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) e.isDirectory() ? walk(path.join(d, e.name)) : touched.push(path.relative(dir, path.join(d, e.name))); };
  walk(dir);
  assert.ok(touched.every((t) => t.startsWith('data/parts/') || t.startsWith('data/components/')));
  for (const id of fs.readdirSync(path.join(dir, 'data/components')).filter((x) => x.endsWith('.json'))) {
    assert.equal(fs.readFileSync(path.join(dir, 'data/components', id), 'utf8'), fs.readFileSync(path.join(FROZEN, 'data/components', id), 'utf8'));
  }
  // and the result is valid data: schema, references and plan checks (checked dates later than a map's own date too)
  assert.deepEqual(checkComponents(dir), []);

  const md = summary(report, fresh);
  assert.match(md, /26\.45 → 27\.1 EUR/);
  assert.match(md, /Needs a person/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('freshness: older than 30 days is stale, a missing date is stale', () => {
  assert.deepEqual(freshness({ checked: '2026-11-18' }, TODAY), { checked: '2026-11-18', age_days: 30, stale: false });
  assert.equal(freshness({ checked: '2026-11-17' }, TODAY).stale, true);
  assert.equal(freshness({}, TODAY).stale, true);
});

test('history files are not parts: the library loader skips _history/', () => {
  const dir = sandbox();
  fs.mkdirSync(path.join(dir, HISTORY), { recursive: true });
  fs.writeFileSync(path.join(dir, HISTORY, 'freshness.json'), '{}');
  assert.ok(!('freshness' in loadParts(dir)));
  assert.deepEqual(checkComponents(dir), []);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('workflow: weekly, pushes to main only after build, checks, every test and the pipeline gate', () => {
  const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/track-prices.yml'), 'utf8');
  assert.match(wf, /schedule:\s*\n\s*- cron: '\d+ \d+ \* \* [0-6]'/, 'once a week');
  assert.match(wf, /contents: write/);
  assert.match(wf, /ref: main/);
  assert.match(wf, /track\.mjs --fetch --dry-run --save-readings/, 'shops are read once, without writing');
  const sh = fs.readFileSync(path.join(ROOT, 'tools/track/commit.sh'), 'utf8');
  const at = (s) => { const i = sh.indexOf(s); assert.ok(i >= 0, s); return i; };
  const push = at('git push -q origin HEAD:main');
  for (const step of ["grep -v '^data/parts/'", 'node tools/build.mjs', 'node tools/check-components.mjs', 'node --test tests/*.test.mjs', 'node tools/pipeline.mjs --check']) assert.ok(at(step) < push, step);
  assert.match(sh, /set -euo pipefail/, 'a failed check stops the script before the push');
  assert.ok(fs.statSync(path.join(ROOT, 'tools/track/commit.sh')).mode & 0o111, 'commit.sh is executable');
});
