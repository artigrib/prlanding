// SO-ARM 102 assembly guide: both languages have the same structure, every step is short and has a picture, the screws
// of the steps add up to the authors' bill of materials, and every bought part links to a step.
// node --test tests/guide-so102.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import guide from '../tools/guides/so102.mjs';
import { partSteps } from '../tools/guides/steps.mjs';

const file = (f) => new URL('../' + f, import.meta.url), read = (f) => fs.readFileSync(file(f), 'utf8');
const PAGE = { cs: read('navody/so102-sestaveni/index.html'), en: read('en/guides/so102-assembly/index.html') };
const SRC = Object.fromEntries(Object.entries(PAGE).map(([L, h]) => [L, h.split('<main')[1].split('</main>')[0]]));
const map = JSON.parse(read('data/components/so102.json'));
const all = (s, re) => [...s.matchAll(re)].map((m) => m[1]);

test('cs and en have the same structure', () => {
  for (const re of [/ id="([^"]+)"/g, /<(h2|h3|li|tr|td|figure|sup|details|pre)\b/g, /<sup><a href="#sources">([^<]+)/g, /(img\/assembly\/[^" ]+)/g, /<b>(\d+×)<\/b>/g, /<pre class="gs-code"[^>]*><code>([^<]+)/g])
    assert.deepEqual(all(SRC.cs, re), all(SRC.en, re), String(re));
});

test('one short step per screen: a picture, a few actions, the details folded', () => {
  assert.equal(guide.steps.length, 36);
  assert.equal(new Set(guide.steps.map((s) => s.id)).size, guide.steps.length);
  for (const s of guide.steps) for (const L of ['cs', 'en']) {
    const c = s[L];
    assert.ok(c.do.length >= 3 && c.do.length <= 5, `${s.id} ${L}: ${c.do.length} actions`);
    assert.ok(c.alt && (s.fig || s.pic), `${s.id} ${L}: picture`);
    const words = [...c.do, c.warn || ''].join(' ').replace(/<[^>]+>|\[[\d,]+\]/g, '').split(/\s+/).length;
    assert.ok(words <= 95, `${s.id} ${L}: ${words} words before the folds`);
  }
});

test('links inside the page have a target, sources exist, figures exist, stay small and are credited', () => {
  for (const L of ['cs', 'en']) {
    const list = all(PAGE[L], / id="([^"]+)"/g), ids = new Set(list);
    assert.equal(list.length, ids.size, `${L}: duplicate ids`);
    for (const h of all(SRC[L], /href="#([^"]+)"/g)) assert.ok(ids.has(h), `${L} #${h}`);
    const sources = (SRC[L].split('id="sources"')[1].match(/<li>/g) || []).length;
    for (const s of all(SRC[L], /<sup><a href="#sources">([^<]+)/g)) for (const n of s.split(',')) assert.ok(+n >= 1 && +n <= sources, `source ${n}`);
    assert.doesNotMatch(SRC[L], /\[\d(,\d)*\]/, 'unexpanded source mark');
    assert.match(SRC[L].split('class="gs-note"')[1], /Robonine<\/a>, <a href="https:\/\/creativecommons\.org\/licenses\/by\/4\.0\//);
  }
  const figs = new Set(all(SRC.en, /(img\/assembly\/so10[12]\/[^" ]+)/g));
  for (const f of figs) assert.ok(fs.statSync(file(f)).size < 120 * 1024, f);
  const own = fs.readdirSync(file('img/assembly/so102/')).filter((f) => f !== 'NOTICE.txt');
  for (const f of own) assert.ok(figs.has('img/assembly/so102/' + f), `unused ${f}`);
  assert.match(read('img/assembly/so102/NOTICE.txt'), /Creative Commons Attribution 4\.0/);
});

test('the screws of the steps add up to the screw table and to the authors’ kit totals', () => {
  // docs/bom.md: quantities for one leader + one follower
  const KIT = [['M2×6', 28], ['M2×8', 12], ['M3×10', 64], ['M3×16', 36], ['M3×4 set screw', 4], ['M2 nut', 12], ['M3 nut', 36], ['M3×6 (servo pack)', 20], ['2×6 (servo pack)', 48]];
  const count = (stage, p) => guide.steps.filter((s) => s.stage === stage).flatMap((s) => s.en.need).filter(([, n]) => n === p).reduce((a, [q]) => a + parseInt(q, 10), 0);
  for (const L of ['cs', 'en']) {
    const rows = [...SRC[L].split('data-testid="screw-table"')[1].split('</table>')[0].matchAll(/<td>(\d+)<\/td><td>(\d+)<\/td><td><b>(\d+)<\/b><\/td>/g)].map((r) => r.slice(1).map(Number));
    assert.deepEqual(rows, KIT.map(([p, n]) => [count('e2', p), count('e3', p), n]));
    for (const [f, l, n] of rows) assert.equal(f + l, n);
  }
});

test('stage times are those of the buying plan for a pair', () => {
  for (const L of ['cs', 'en']) {
    for (const s of map.build_time.stages) {
      const [a, b] = s.h || s.h_per_unit.map((x) => x * 2);
      assert.match(SRC[L], new RegExp(`href="#${s.id}"><span>[^<]+</span><small>${a}–${b} h`), `${L} ${s.id}`);
    }
    assert.ok(SRC[L].includes(`≈ ${map.build_time.printer_h_per_unit * 2} h`), `${L} print time`);
  }
});

test('every part of the buying plan has a short name and links to a step', () => {
  const steps = partSteps(guide, 'en');
  for (const id of [...map.components.map((c) => c.id), 'so102.printed']) {
    assert.ok(map.page.short[id], `short name of ${id}`);
    assert.ok(steps[id], `step of ${id}`);
  }
});

test('published, linked from the guides list and the plan, and it says we have not built it', () => {
  const url = { cs: 'navody/so102-sestaveni/', en: 'en/guides/so102-assembly/' };
  const list = { cs: read('navody/index.html'), en: read('en/guides/index.html') }, plan = { cs: read('plan/so102/index.html'), en: read('en/plan/so102/index.html') };
  for (const L of ['cs', 'en']) {
    assert.match(PAGE[L], /content="index,follow"/);
    assert.match(SRC[L], /jsme zatím sami nestavěli|haven’t built this arm ourselves/);
    for (const html of [list[L], plan[L], read('sitemap.xml')]) assert.ok(html.includes(url[L]), L);
  }
});
