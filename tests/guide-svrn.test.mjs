// SVRN build guide (draft): stage times equal data/components/svrn.json build_time, both languages have the same stages
// and settings, every internal anchor exists, and the page stays noindex and out of the sitemap while places that need
// the author's PDF are open.
// Run: node --test tests/guide-svrn.test.mjs   (part of npm run test:unit; run node tools/build.mjs first)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTime } from '../assets/plan/plan-core.mjs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const T = buildTime(JSON.parse(read('data/components/svrn.json')), 1, 'self');
const PAGES = { cs: 'navody/svrn-sestaveni/index.html', en: 'en/guides/svrn-assembly/index.html' };
const range = (h, L) => h.map(x => L === 'cs' ? String(x).replace('.', ',') : String(x)).join('–') + ' h';

for (const [L, file] of Object.entries(PAGES)) {
  const html = read(file);
  test(`${L}: stage times match the build plan`, () => {
    const cell = id => new RegExp(`data-stage="${id}">([^<]+)<`).exec(html)[1];
    for (const st of T.stages) {
      assert.ok(cell(st.id).includes(range(st.hours, L)), `${st.id}: ${cell(st.id)} ≠ ${range(st.hours, L)}`);
      const meta = new RegExp(`id="${st.id}">[\\s\\S]*?class="stage-meta">([\\s\\S]*?)</p>`).exec(html)[1];
      assert.ok(meta.includes(range(st.hours, L)), `${st.id}: stage line ${meta}`);
    }
    assert.ok(cell('total').includes(range(T.work_hours, L)), cell('total'));
    for (const id of ['e1', 'total']) assert.ok(cell(id).includes(`≈ ${T.print_hours[0]} h`), cell(id));
  });
  test(`${L}: in-page links have a target, cited sources exist`, () => {
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
    for (const [, a] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(a), '#' + a);
    const n = (html.split(/id="(?:zdroje|sources)"/)[1].match(/<li>/g) || []).length;
    for (const [, s] of html.matchAll(/<sup><a href="#(?:zdroje|sources)">([\d, ]+)<\/a>/g)) for (const x of s.split(', ')) assert.ok(+x >= 1 && +x <= n, 'source ' + x);
  });
  test(`${L}: not indexable while it waits for the author's PDF`, () => {
    if (!html.includes('data-todo="pdf"')) return;
    assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
    assert.ok(!read('sitemap.xml').includes(file.replace('index.html', '')));
  });
}

test('cs and en have the same structure', () => {
  const shape = f => { const h = read(f).split('<main')[1]; return Object.fromEntries(['<section', '<h3', '<li', '<tr', '<sup>', 'data-todo="pdf"', 'class="fix"'].map(t => [t, h.split(t).length - 1])); };
  assert.deepEqual(shape(PAGES.cs), shape(PAGES.en));
});
