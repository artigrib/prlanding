// Poseidon assembly guide: both languages have the same structure, every step is short and has a picture, and screws,
// times and key numbers match the buying plan. node --test tests/guide-poseidon.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import guide from '../tools/guides/poseidon.mjs';

const file = (f) => new URL('../' + f, import.meta.url), read = (f) => fs.readFileSync(file(f), 'utf8');
const URLS = { cs: 'navody/poseidon-sestaveni/', en: 'en/guides/poseidon-assembly/' };
const PAGE = { cs: read(URLS.cs + 'index.html'), en: read(URLS.en + 'index.html') };
const SRC = Object.fromEntries(Object.entries(PAGE).map(([L, h]) => [L, h.split('<main')[1].split('</main>')[0]]));
const map = JSON.parse(read('data/components/poseidon.json'));
const all = (s, re) => [...s.matchAll(re)].map((m) => m[1]);

test('cs and en have the same structure', () => {
  for (const re of [/ id="([^"]+)"/g, /<(h2|h3|li|tr|td|figure|sup|details|pre)\b/g, /<sup><a href="#sources">([^<]+)/g, /(img\/assembly\/[^" ]+)/g, /<code>([^<]+)<\/code>/g, /href="(https?:[^"]+)"/g])
    assert.deepEqual(all(SRC.cs, re), all(SRC.en, re), String(re));
});

test('one short step per screen: a picture, a few actions, the details folded', () => {
  assert.equal(guide.steps.length, 22);
  assert.equal(new Set(guide.steps.map((s) => s.id)).size, guide.steps.length);
  for (const s of guide.steps) for (const L of ['cs', 'en']) {
    const c = s[L];
    assert.ok(c.do.length >= 2 && c.do.length <= 5, `${s.id} ${L}: ${c.do.length} actions`);
    assert.ok(c.alt && s.fig, `${s.id} ${L}: picture`);
    const words = [...c.do, c.warn || ''].join(' ').replace(/<[^>]+>|\[[\d,]+\]/g, '').split(/\s+/).length;
    assert.ok(words <= 95, `${s.id} ${L}: ${words} words before the folds`);
  }
});

test('links inside the page have a target, sources exist, figures stay small', () => {
  for (const L of ['cs', 'en']) {
    const list = all(PAGE[L], / id="([^"]+)"/g), ids = new Set(list);
    assert.equal(list.length, ids.size, `${L}: duplicate ids`);
    for (const h of all(SRC[L], /href="#([^"]+)"/g)) assert.ok(ids.has(h), `${L} #${h}`);
    const sources = (SRC[L].split('id="sources"')[1].match(/<li>/g) || []).length;
    for (const s of all(SRC[L], /<sup><a href="#sources">([^<]+)/g)) for (const n of s.split(',')) assert.ok(+n >= 1 && +n <= sources, `source ${n}`);
    assert.doesNotMatch(SRC[L], /\[\d(,\d)*\]/, 'unexpanded source mark');
  }
  for (const f of new Set(all(SRC.en, /(img\/assembly\/poseidon\/[^" ]+)/g))) assert.ok(fs.statSync(file(f)).size < 120 * 1024, f);
  assert.match(read('img/assembly/poseidon/NOTICE.txt'), /BSD-2-Clause/);
});

test('screws of the steps add up to the screw table, jumpers and current match the plan', () => {
  const count = (stages, m) => guide.steps.filter((s) => stages.includes(s.stage)).reduce((n, s) => n + s.en.need.filter(([, p]) => p === m).reduce((a, [q]) => a + parseInt(q, 10), 0), 0);
  const table = all(SRC.en.split('data-testid="screw-table"')[1].split('</table>')[0], /<\/th><td>(\d+)<\/td>/g).map(Number);
  // the M5 nut of the steps "fit" and "cut the rod" is only a tool there
  const m5 = guide.steps.filter((s) => ['nut', 'syringe'].includes(s.id)).length;
  assert.deepEqual([count(['e2'], 'M3×20'), count(['e2'], 'M3 nut'), count(['e4'], 'M5×50'), m5], table);
  const line = (cfg, id) => map.configs[cfg].lines.find((l) => l.component === 'poseidon.' + id).qty;
  assert.equal(line('one', 'jumper'), count(['e3'], 'jumper cap'));
  assert.equal(line('three', 'jumper'), 3 * 3 + 1);
  // DRV8825: current limit = 2 x VREF; the motor of the plan is rated for 0.5 A
  assert.match(JSON.parse(read('data/parts/stepper-nema17-jk42hs40-0504.json')).specs.rated, /0\.5 A/);
  assert.match(SRC.en, /until you see 0\.25 V/);
});

test('stage times equal build_time of the buying plan', () => {
  const st = map.build_time.stages, sum = (i) => st.reduce((n, s) => n + (s.h || s.h_per_unit)[i], 0);
  for (const L of ['cs', 'en']) {
    const n = (x) => String(+x.toFixed(2)).replace('.', L === 'cs' ? ',' : '.');
    for (const s of st) { const [a, b] = s.h || s.h_per_unit; assert.match(SRC[L], new RegExp(`href="#${s.id}"><span>[^<]+</span><small>${n(a)}–${n(b)} h`), `${L} ${s.id}`); }
    assert.ok(SRC[L].includes(`≈ ${n(sum(0))}–${n(sum(1))} h `), `${L} total`);
  }
});

test('published, linked with the guides list and the plan, and it says we have not built it', () => {
  const list = { cs: read('navody/index.html'), en: read('en/guides/index.html') }, plan = { cs: read('plan/poseidon/index.html'), en: read('en/plan/poseidon/index.html') };
  for (const L of ['cs', 'en']) {
    assert.match(PAGE[L], /content="index,follow"/);
    assert.match(SRC[L], /zatím nestavěli|haven’t built it ourselves/);
    for (const html of [list[L], plan[L], read('sitemap.xml')]) assert.ok(html.includes(URLS[L]), L);
  }
});
