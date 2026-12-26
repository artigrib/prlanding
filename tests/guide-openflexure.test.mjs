// OpenFlexure assembly guide: both languages have the same stages, sources and figures, and the stage times and
// the bag of bits match the data the buying plan uses. node --test tests/guide-openflexure.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import guide from '../tools/guides/openflexure.mjs';

const file = (f) => new URL('../' + f, import.meta.url), read = (f) => fs.readFileSync(file(f), 'utf8');
const PAGE = { cs: read('navody/openflexure-sestaveni/index.html'), en: read('en/guides/openflexure-assembly/index.html') };
const SRC = Object.fromEntries(Object.entries(PAGE).map(([L, h]) => [L, h.split('<main')[1].split('</main>')[0]]));
const map = JSON.parse(read('data/components/openflexure.json'));
const all = (s, re) => [...s.matchAll(re)].map((m) => m[1]);

test('cs and en have the same structure', () => {
  for (const re of [/ id="([^"]+)"/g, /<(h2|h3|li|tr|td|figure|sup|details)\b/g, /<sup><a href="#sources">([^<]+)/g, /(img\/assembly\/[^" ]+)/g, /<code>([^<]+)<\/code>/g, /href="(https?:[^"]+)"/g])
    assert.deepEqual(all(SRC.cs, re), all(SRC.en, re), String(re));
});

test('one short step per screen: a picture, a few actions, the details folded', () => {
  assert.equal(guide.steps.length, 21);
  assert.equal(new Set(guide.steps.map((s) => s.id)).size, guide.steps.length);
  for (const s of guide.steps) for (const L of ['cs', 'en']) {
    const c = s[L];
    assert.ok(c.do.length >= 3 && c.do.length <= 5, `${s.id} ${L}: ${c.do.length} actions`);
    assert.ok(c.alt && s.fig, `${s.id} ${L}: picture`);
    const words = [...c.do, c.warn || ''].join(' ').replace(/<[^>]+>|\[[\d,]+\]/g, '').split(/\s+/).length;
    assert.ok(words <= 95, `${s.id} ${L}: ${words} words before the folds`);
  }
});

test('links inside the page have a target, figures exist and stay small', () => {
  for (const L of ['cs', 'en']) {
    const ids = new Set(all(PAGE[L], / id="([^"]+)"/g));
    for (const h of all(SRC[L], /href="#([^"]+)"/g)) assert.ok(ids.has(h), `${L} #${h}`);
    // anchors of the first version of this guide keep working
    for (const h of ['e0', 'e1', 'e2', 'e3', 'e4', 'e5', 'screws', 'what-to-print', 'nuts', 'low-cost', 'sd', 'troubleshooting', 'sources']) assert.ok(ids.has(h), `${L} old #${h}`);
    const sources = (SRC[L].split('id="sources"')[1].match(/<li>/g) || []).length;
    for (const s of all(SRC[L], /<sup><a href="#sources">([^<]+)/g)) for (const n of s.split(',')) assert.ok(+n >= 1 && +n <= sources, `source ${n}`);
    assert.doesNotMatch(SRC[L], /\[\d(,\d)*\]/, 'unexpanded source mark');
  }
  const figs = new Set(all(SRC.en, /(img\/assembly\/openflexure\/[^" ]+)/g));
  assert.equal(figs.size, 19 * 4 + 1);
  for (const f of figs) assert.ok(fs.statSync(file(f)).size < 120 * 1024, f);
  assert.match(read('img/assembly/openflexure/NOTICE.txt'), /CERN-OHL-S-2\.0/);
});

test('stage times equal build_time of the buying plan', () => {
  const st = map.build_time.stages, sum = (i) => st.reduce((t, s) => t + (s.h || s.h_per_unit)[i], 0);
  for (const L of ['cs', 'en']) {
    const n = (x) => String(x).replace('.', L === 'cs' ? ',' : '.');
    for (const s of st) {
      const [a, b] = s.h || s.h_per_unit, sec = SRC[L].split(`id="${s.id}"`)[1].split('<section')[0];
      assert.ok(sec.split('stage-meta')[1].split('</p>')[0].includes(`${n(a)}–${n(b)} h`), `${L} ${s.id} stage`);
      assert.match(SRC[L], new RegExp(`href="#${s.id}"><span>[^<]+</span><small>${n(a)}–${n(b)} h`), `${L} ${s.id} step list`);
    }
    assert.ok(SRC[L].includes(`≈ ${n(sum(0))}–${n(sum(1))} h `), `${L} total`);
    assert.ok(SRC[L].includes(`≈ ${map.build_time.printer_h_per_unit} h`), `${L} print time`);
  }
});

test('the screw table adds up and the bag of bits covers it', () => {
  const bag = JSON.parse(read('data/parts/ofm-bag-of-bits.json')).specs.contents;
  const inBag = [/(\d+)× M3 nut/, /(\d+)× M3×10/, /(\d+)× M3×25/, /(\d+)× M3 brass/, /(\d+)× M3 washer/, /(\d+)× No 2/, /(\d+)× Viton/].map((re) => +bag.match(re)[1]);
  for (const L of ['cs', 'en']) {
    const rows = [...SRC[L].split('data-testid="screw-table"')[1].split('</table>')[0].matchAll(/<td>(\d+)<\/td><td>(\d+)<\/td><td>([^<]+)<\/td>/g)];
    assert.deepEqual(rows.map((r) => +r[2]), inBag);
    for (const [, need, have, where] of rows) {
      assert.ok(+need <= +have);
      const parts = all(where.replace(/\([^)]*\)/g, ''), /(\d+)(?=,|$|\s*,)/g).map(Number);
      if (parts.length) assert.equal(parts.reduce((a, b) => a + b, 0), +need, where);
    }
  }
});

test('published: indexed, in the sitemap, linked from the guides list and the plan, and it says we have not built it', () => {
  const url = { cs: 'navody/openflexure-sestaveni/', en: 'en/guides/openflexure-assembly/' };
  const list = { cs: read('navody/index.html'), en: read('en/guides/index.html') };
  const plan = { cs: read('plan/openflexure/index.html'), en: read('en/plan/openflexure/index.html') };
  for (const L of ['cs', 'en']) {
    assert.match(PAGE[L], /content="index,follow"/);
    assert.match(SRC[L], /jsme zatím sami nestavěli|haven’t built this microscope ourselves/);
    for (const html of [list[L], plan[L]]) assert.ok(html.includes(url[L]), L);
    assert.ok(read('sitemap.xml').includes(url[L]), L);
  }
});
