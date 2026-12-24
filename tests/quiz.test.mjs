// What a buyer sees before the buying plan: prices in the catalogue and quiz picks that respect a small budget, plus the
// way back from a plan. Reads the generated pages, so run node tools/build.mjs first (CI does).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { buildPlan, inStock, soldOut, stockText } from '../assets/plan/plan-core.mjs';

const ROOT = new URL('../', import.meta.url).pathname;
const read = f => fs.readFileSync(ROOT + f, 'utf8');
const W = {};
vm.runInNewContext(read('assets/data.js'), { window: W });
const price = Object.fromEntries(W.PR_ROBOTS.map(r => [r.id, r.price]));

test('every catalogue price is the total its plan opens with, on the card and on the robot page', () => {
  const cat = read('katalog/index.html');
  for (const r of W.PR_ROBOTS) {
    assert.deepEqual([...r.price], buildPlan(JSON.parse(read(`plan/${r.id}/data.json`))).totals.landed_eur, r.id);
    assert.ok(cat.includes(`<span class="parts-price">${W.PR_PRICE(r)}</span>`), r.id + ': card');
    assert.ok(read(`sada/${r.id}/index.html`).includes(`id="p-price">${W.PR_PRICE(r, true)}</p>`), r.id + ': page');
    assert.match(read(`en/kit/${r.id}/index.html`), /id="p-price">Parts €[\d,–]+ with shipping<\/p>/, r.id + ': English page');
  }
});

test('quiz: a small budget gets parts up to 400 €, or the cheapest robot for the goal', () => {
  const src = read('assets/app.js');
  const get = n => vm.runInNewContext('(' + new RegExp(`var ${n} = (\\{[\\s\\S]*?\\});\\n`).exec(src)[1] + ')');
  const M = get('MATRIX'), F = get('FAMILY');
  for (const [goal, rows] of Object.entries(M)) for (const [exp, m] of Object.entries(rows)) {
    const id = typeof m === 'string' ? m : m.small;
    const cheapest = Math.min(...F[goal].map(x => price[x][0]));
    assert.ok(price[id][1] <= 400 || price[id][0] <= cheapest + 10, `${goal}/${exp}/small → ${id} ${price[id]}`);
  }
});

test('every plan links back to its robot page', () => {
  for (const { id } of W.PR_ROBOTS) {
    const crumb = f => /<nav class="wrap crumb doc-crumb"[\s\S]*?<\/nav>/.exec(read(f))[0];
    assert.ok(crumb(`plan/${id}/index.html`).includes(`href="../../sada/${id}/"`), id);
    assert.ok(crumb(`en/plan/${id}/index.html`).includes(`en/kit/${id}/"`), id + ' en');
  }
});

test('stock wording: sold out is never offered, units sold are not availability', () => {
  for (const s of ['Out of stock', 'Sold out', 'Variant sold out; pre-order', 'Sold out, restock about 29 Dec', 'Not in stock, 2–4 weeks']) assert.ok(soldOut({ stock: s }) && !inStock({ stock: s }), s);
  for (const s of ['In stock', 'Available', '>10 pcs', 'In stock (1,731 pcs)', '6 available', 'In store / 1–2 days']) assert.ok(inStock({ stock: s }) && !soldOut({ stock: s }), s);
  for (const s of ['77 sold', 'unverified', '', '—', 'Backorder', 'Not stated']) assert.ok(!inStock({ stock: s }) && !soldOut({ stock: s }), s);
  assert.equal(stockText('77 sold', 'cs'), 'neuvedeno (77 prodáno)');
  for (const { id } of W.PR_ROBOTS) for (const g of buildPlan(JSON.parse(read(`plan/${id}/data.json`))).groups) for (const l of g.lines)
    for (const a of l.alternatives) if (soldOut(a) && a.id !== l.default_source) assert.equal(a.selectable, false, `${id} ${l.component} ${a.id}`);
});

test('fast way: home and the SO-101 page name the shop kit with the total from the plan and link to the comparison', () => {
  const { kits } = buildPlan(JSON.parse(read('plan/so101/data.json')));
  const total = [...new Set(kits.kits.find(k => k.id === kits.best).total_eur)].join('–');
  for (const f of ['index.html', 'en/index.html', 'sada/so101/index.html', 'en/kit/so101/index.html']) {
    const html = read(f);
    assert.ok(html.includes(total) && /Eckstein/.test(html), f);
    assert.match(html, /href="[^"]*plan\/so101\/#plan-kits"/, f);
  }
});
