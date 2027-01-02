// Buying plan rows in both languages: printed parts in short plans and shop variants in both layouts.
// Usage: node tests/smoke-plan-print.mjs  (needs a server on BASE, default http://127.0.0.1:8123)
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { buildPlan } from '../assets/plan/plan-core.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE || 'http://127.0.0.1:8123';
const T = { cs: { dir: 'plan', files: 'Soubory', quote: 'Poptat tisk', parts: /^(2× |3× )?Tištěné díly/, est: /odhad/ },
  en: { dir: 'en/plan', files: 'Files', quote: 'Request a quote', parts: /^(2× |3× )?Printed parts/, est: /estimate/ } };
const ids = fs.readdirSync('plan').filter((d) => fs.existsSync(`plan/${d}/index.html`) && fs.readFileSync(`plan/${d}/index.html`, 'utf8').includes('data-compact='));
assert.ok(ids.includes('otto') && ids.length >= 10, 'short plans: ' + ids);

const browser = await chromium.launch();
let failed = 0;
async function check(name, L, fn) {
  const page = await browser.newPage({ viewport: { width: 320, height: 800 }, locale: L === 'cs' ? 'cs-CZ' : 'en-GB' });   // no language banner over the form
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  try { await fn(page); } catch (e) { errors.push(e.message); }
  console.log(errors.length ? `FAIL ${name}\n  ${errors.join('\n  ')}` : `ok   ${name}`);
  if (errors.length) failed++;
  await page.close();
}
const open = async (p, id, L) => { await p.goto(`${BASE}/${T[L].dir}/${id}/`); await p.waitForSelector('#plan[data-ready="1"]'); };
const choose = (p, name, value) => p.locator(`input[name="${name}"][value="${value}"]`).check({ force: true });
// the printed-parts row, and the numbers around it
const read = (p) => p.evaluate(() => {
  const row = document.querySelector('.pc-line[id*="-printed"]'), a = row.querySelector('.pc-buy'), box = (e) => e.getBoundingClientRect();
  const more = box(row.querySelector('.pc-more summary')), b = box(a), r = box(row), step = row.querySelector('.pc-step');
  const text = (e) => e.textContent.replace(/\u00a0/g, ' ');   // the page's typography pass adds non-breaking spaces
  return { label: text(row.querySelector('label')), action: text(a.firstChild), link: text(a), href: a.href, price: text(row.querySelector('.pc-price')),
    more: text(row.querySelector('.pc-more summary')), full: text(row.querySelector('.pc-more p')), step: step && step.href, wait: text(document.getElementById('plan-sum')),
    pageWidth: document.documentElement.scrollWidth,
    fits: b.right <= r.right + 1 && b.height < 40 && (b.left >= more.right || b.top >= more.bottom) };
});

for (const L of ['cs', 'en']) for (const id of ids) await check(`${id} ${L}: the row follows the print choice`, L, async (p) => {
  const t = T[L], data = JSON.parse(fs.readFileSync(`plan/${id}/data.json`, 'utf8')), urls = data.printing.service.sources.map((k) => data.suppliers[k].url);
  await open(p, id, L);
  await choose(p, 'print', 'self');
  const self = await read(p);
  assert.equal(self.action, t.files);
  assert.equal(self.href, new URL(data.printing.self.stl_url).href);
  await choose(p, 'print', 'service');
  const svc = await read(p);
  assert.match(svc.label, t.parts);
  assert.doesNotMatch(svc.label + svc.link + svc.more + svc.wait, /filament/i);
  assert.doesNotMatch(svc.label, t.est);                 // the price cell says it
  assert.match(svc.price, t.est);
  assert.equal(svc.action, t.quote);
  assert.ok(svc.link.includes(svc.label.replace(/^\d× /, '')), 'accessible name: ' + svc.link);
  assert.equal(svc.href, new URL(urls[0]).href);
  assert.equal(svc.step, self.step);
  assert.equal(svc.pageWidth, self.pageWidth);
  assert.ok(svc.fits, 'the action does not fit at 320 px');
  await choose(p, 'print', 'self');
  assert.deepEqual(await read(p), self);
});

for (const [L, label, filament] of [['cs', 'Tištěné díly, 1 robot', 'Filament PLA, 100 g'], ['en', 'Printed parts, 1 robot', 'PLA filament, 100 g']])
  await check(`otto ${L}: exact wording, price from the plan data`, L, async (p) => {
    await open(p, 'otto', L);
    assert.equal((await read(p)).label, filament);
    await choose(p, 'print', 'service');
    const r = await read(p), plan = buildPlan(JSON.parse(fs.readFileSync('plan/otto/data.json', 'utf8')), { robot: 'robot', print: 'service' });
    const [lo, hi] = plan.groups.flatMap((g) => g.lines).find((l) => l.source === 'quote').range_eur;
    assert.equal(r.label, label);
    assert.ok(r.price.includes(String(lo)) && r.price.includes(String(hi)), r.price);
  });

for (const L of ['cs', 'en']) await check(`otto ${L}: Tab keeps all five file links above the step controls`, L, async (p) => {
  await p.setViewportSize({ width: 320, height: 680 });
  await open(p, 'otto', L);
  await p.locator('#pl-otto-printed .pc-step').press('Enter');
  await p.locator('#print.cur h3').focus();
  const files = p.locator('#print .gs-need a');
  assert.equal(await files.count(), 5);
  for (let i = 0; i < 5; i++) {
    await p.keyboard.press('Tab');
    assert.ok(await files.nth(i).evaluate(a => a === document.activeElement &&
      a.getBoundingClientRect().bottom <= document.querySelector('.gs-go').getBoundingClientRect().top), 'hidden or skipped file ' + (i + 1));
  }
});

// how many: once, never "2× Printed parts, 2 arms"
for (const [id, L, label] of [['so101', 'cs', 'Tištěné díly, 2 ruce'], ['so101', 'en', 'Printed parts, 2 arms'], ['koch', 'cs', '2× Tištěné díly na jednu ruku'], ['koch', 'en', '2× Printed parts per arm']])
  await check(`${id} ${L}: a pair is counted once`, L, async (p) => {
    await open(p, id, L);
    await choose(p, 'robot', 'pair');
    await choose(p, 'print', 'service');
    assert.equal((await read(p)).label, label);
  });

// one service name for every LeKiwi configuration: it must not promise arms to somebody who builds only the base
for (const [L, label] of [['cs', 'Tištěné díly pro LeKiwi'], ['en', 'Printed parts for LeKiwi']])
  await check(`lekiwi ${L}: the quote names no arms, whatever you build`, L, async (p) => {
    await open(p, 'lekiwi', L);
    await choose(p, 'print', 'service');
    for (const robot of ['full', 'robot', 'base']) {
      await choose(p, 'robot', robot);
      assert.equal((await read(p)).label, label, robot);
      assert.equal(await p.getByRole('link', { name: `${T[L].quote} (${label})`, exact: true }).count(), 1, `${robot}: link by role and name`);
    }
  });

// Variant hints (#219). Every source with "pick" that a buyer can select today, in every plan, is checked where the
// buyer meets it: in the plan as it opens, in another configuration or module, or after the row is switched to that
// source. The view comes from the plan's own data, so a new part, plan or configuration needs no entry here. The
// reference is the source itself, independently of the fields buildPlan passes to the row. Several SO-102 sizes
// share the same shop URL.
const optionSets = (data) => Object.entries(data.options || {}).reduce((acc, [k, o]) => acc.flatMap((a) => Object.keys(o.values).map((v) => ({ ...a, [k]: v }))), [{}]);
function hintViews(data) {
  const views = new Map(), hidden = [];
  for (const c of data.components) for (const source of c.sources.filter((s) => s.pick)) {
    let best = null;
    for (const [ci, config] of Object.keys(data.configs).entries()) for (const all of optionSets(data)) {
      // the page leaves out the parts that come with other parts (supplier "none")
      const line = buildPlan(data, { config, ...all }).groups.filter((g) => g.supplier !== 'none').flatMap((g) => g.lines).find((l) => l.component === c.id);
      if (!line) continue;
      const swap = line.source !== source.id;
      if (swap && !line.alternatives.some((a) => a.id === source.id && a.selectable)) continue;
      const options = Object.fromEntries(Object.entries(all).filter(([k, v]) => v !== data.options[k].default));
      const steps = (swap ? 4 : 0) + (ci ? 1 : 0) + Object.keys(options).length;   // the fewest clicks from the plan as it opens
      if (!best || steps < best.steps) best = { steps, config: ci ? config : null, options, swap: swap ? [c.id, source.id] : null };
    }
    if (!best) { hidden.push(`${c.id} / ${source.id}`); continue; }
    const key = JSON.stringify([best.config, best.options, best.swap]);
    if (!views.has(key)) views.set(key, { ...best, rows: [] });
    views.get(key).rows.push([c.id, source]);
  }
  return { views: [...views.values()], hidden };
}
// The configuration radios are one group, or two on SO-101 (arms and voltage): try them until the rows are that configuration's.
async function showConfig(p, config) {
  const shown = () => p.evaluate((c) => [...document.querySelectorAll('.plan-line input[data-k]')].some((i) => i.dataset.k.startsWith(c + '|')), config);
  const values = (name) => p.locator(`input[name="${name}"]`).evaluateAll((els) => els.map((e) => e.value));
  const volts = await values('fv');
  for (const robot of await values('robot')) for (const fv of volts.length ? volts : [null]) {
    if (await shown()) return;
    await choose(p, 'robot', robot);
    if (fv) await choose(p, 'fv', fv);
  }
  assert.ok(await shown(), `the page cannot show the configuration "${config}"`);
}
const hinted = new Set();   // part/source pairs with a hint, as the data has them: stock does not change this number
for (const id of fs.readdirSync('plan').filter((d) => fs.existsSync(`plan/${d}/data.json`))) {
  const data = JSON.parse(fs.readFileSync(`plan/${id}/data.json`, 'utf8'));
  for (const c of data.components) for (const source of c.sources) if (source.pick) hinted.add(`${c.part}/${source.id}`);
  const { views, hidden } = hintViews(data);
  // A sold-out second offer cannot be selected today: that is stock, not a fault, and the price tracker changes stock
  // on its own. tests/plan-library.test.mjs fails when a hint can never be shown.
  for (const h of hidden) console.log(`note ${id}: ${h} cannot be selected on the page today, its hint is not checked`);
  for (const view of views) {
    const where = [view.config, ...Object.entries(view.options).map(([k, v]) => `${k} ${v}`), view.swap && `row switched to ${view.swap[1]}`].filter(Boolean).join(', ');
    for (const L of ['cs', 'en']) await check(`${id} ${L}: shop variants are visible before opening details${where && ` (${where})`}`, L, async (p) => {
      await open(p, id, L);
      if (view.config) await showConfig(p, view.config);
      for (const [k, v] of Object.entries(view.options)) await choose(p, k, v);
      if (view.swap) {
        const [component, to] = view.swap;
        const row = p.locator(`.plan-line:has(input[data-k*="|${component}|"])`).first();
        await row.locator('.plan-alts > summary, .pc-more > summary').click();
        await row.locator(`button[data-swap="${component}"][data-src="${to}"]`).click();
      }
      for (const [component, source] of view.rows) {
        const rows = p.locator(`.plan-line:has(input[data-k$="|${component}|${source.id}"])`);
        await rows.first().waitFor({ timeout: 5000 }).catch(() => assert.fail(view.swap && view.swap[0] === component
          ? `${component}: the row did not switch to ${source.id} after its "use this source" button` : `${component}: no row buys from ${source.id}`));
        for (const row of await rows.all()) {
          const hint = row.locator('.pl-pick');
          assert.ok(await hint.isVisible(), `${component}: the row shows no hint`);
          const text = (await hint.innerText()).replace(/\u00a0/g, ' ');
          assert.equal(text, source.pick[L], `${component}: the hint reads "${text}", the source says "${source.pick[L]}"`);
          const link = row.locator('.pc-buy, .pl-src a');
          assert.equal(await link.getAttribute('aria-describedby'), await hint.evaluate((el) => el.id), `${component}: the shop link is not described by the hint`);
          // the long note is optional: a full row without one has no Details of its own
          const details = row.locator('.pc-more, .pl-more');
          if (await details.count()) assert.equal(await details.getAttribute('open'), null, `${component}: Details is open`);
          if (source.note_cs) assert.ok((await details.textContent()).replace(/\u00a0/g, ' ').includes(L === 'cs' ? source.note_cs : source.note), `${component}: the longer note is not in Details`);
        }
      }
    });
  }
}
// the 16 hints of #219, counted in the generated data: fewer means that hints were lost on the way to
// plan/<id>/data.json, or removed on purpose
if (hinted.size < 16) { console.log(`FAIL sources with a variant hint in plan/*/data.json: ${hinted.size}, at least 16 expected`); failed++; }

await browser.close();
if (failed) { console.log(`${failed} failed`); process.exit(1); }
