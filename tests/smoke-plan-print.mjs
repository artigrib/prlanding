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

// All 16 variant hints occur in these default plans. Check the source itself, independently of
// the fields buildPlan passes to the row. Several SO-102 sizes share the same shop URL.
const HINTS = { otto: 3, lekiwi: 1, so102: 7, svrn: 2, exomy: 1, vert150: 2 };
// A plan that gets its first hint has to join the table: without this line its rows would go unchecked.
const hinted = fs.readdirSync('plan').filter((d) => fs.existsSync(`plan/${d}/data.json`)
  && JSON.parse(fs.readFileSync(`plan/${d}/data.json`, 'utf8')).components.some((c) => c.sources.some((s) => s.pick)));
const unlisted = hinted.filter((d) => !(d in HINTS));
if (unlisted.length) { console.log(`FAIL plans with a variant hint that HINTS does not list: ${unlisted.join(', ')}`); failed++; }
for (const [id, count] of Object.entries(HINTS)) {
  const { components } = JSON.parse(fs.readFileSync(`plan/${id}/data.json`, 'utf8'));
  const picks = components.flatMap(c => c.sources.filter(s => s.pick).map(s => [c.id, s]));
  for (const L of ['cs', 'en']) await check(`${id} ${L}: shop variants are visible before opening details`, L, async p => {
    assert.equal(picks.length, count);
    await open(p, id, L);
    for (const [component, source] of picks) {
      const row = p.locator(`.plan-line:has(input[data-k$="|${component}|${source.id}"])`);
      const hint = row.locator('.pl-pick');
      assert.ok(await hint.isVisible(), component);
      assert.equal((await hint.innerText()).replace(/\u00a0/g, ' '), source.pick[L], component);
      const link = row.locator('.pc-buy, .pl-src a');
      assert.equal(await link.getAttribute('aria-describedby'), await hint.evaluate(el => el.id), component);
      const details = row.locator('.pc-more, .pl-more');
      assert.equal(await details.getAttribute('open'), null, component);
      assert.ok((await details.textContent()).replace(/\u00a0/g, ' ').includes(L === 'cs' ? source.note_cs : source.note), component);
    }
  });
}

await browser.close();
if (failed) { console.log(`${failed} failed`); process.exit(1); }
