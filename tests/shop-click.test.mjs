// Shop links on the buying plans: which shop a link leads to, and what the shop_click event says.
// node --test tests/shop-click.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { shopOf, watchShopClicks } from '../assets/plan/shop-click.mjs';

const read = (p) => JSON.parse(fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const robots = fs.readdirSync(new URL('../plan/', import.meta.url)).filter((d) => fs.existsSync(new URL(`../plan/${d}/data.json`, import.meta.url)));
const event = read('analytics/schema.json').events.shop_click;
const slug = new RegExp(read('analytics/schema.json').types.slug.pattern);

test('every shop offer in every plan is recognised as its own shop, with an id the api accepts', () => {
  let n = 0;
  for (const r of robots) {
    const { suppliers, components } = read(`plan/${r}/data.json`);
    for (const c of components) for (const s of c.sources) {
      if (['none', 'readme'].includes(s.supplier) || !s.url) continue;
      assert.equal(shopOf(suppliers, s.url), s.supplier, `${r}: ${s.url}`);
      assert.match(s.supplier, slug);
      n++;
    }
  }
  assert.ok(robots.length === 28 && n > 200, `${robots.length} plans, ${n} offers`);
});

test('our pages, GitHub and other sites are not shops', () => {
  const { suppliers } = read('plan/so101/data.json');
  for (const u of ['https://github.com/TheRobotStudio/SO-ARM100', 'https://printedrobotics.cz/plan/so101/', 'mailto:a@b.cz', '', 'https://example.com/x']) assert.equal(shopOf(suppliers, u), '');
});

test('left and middle clicks count, right clicks do not; the event carries only schema properties', () => {
  const on = {}, sent = [];
  watchShopClicks({ addEventListener: (t, f) => { on[t] = f; } }, { suppliers: { alza: { url: 'https://www.alza.cz/' } }, robot: 'otto', track: (e, p) => sent.push([e, p]) });
  const link = (href, inKit) => { const a = { href, closest: (q) => (q === 'a[href]' ? a : inKit ? {} : null) }; return a; };
  on.click({ type: 'click', button: 0, target: link('https://www.alza.cz/x.htm', false) });
  on.auxclick({ type: 'auxclick', button: 1, target: link('https://www.alza.cz/x.htm', true) });
  on.auxclick({ type: 'auxclick', button: 2, target: link('https://www.alza.cz/x.htm', false) });
  on.click({ type: 'click', button: 0, target: link('https://printedrobotics.cz/', false) });
  assert.deepEqual(sent, [['shop_click', { shop: 'alza', robot: 'otto', kind: 'part' }], ['shop_click', { shop: 'alza', robot: 'otto', kind: 'kit' }]]);
  for (const [, p] of sent) { assert.deepEqual(Object.keys(p), Object.keys(event.props)); assert.ok(event.props.kind.enum.includes(p.kind)); }
});
