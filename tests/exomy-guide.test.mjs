// ExoMy build guide (draft, noindex): stage times equal data/components/exomy.json build_time, screws of the steps equal
// the group table, both languages have the same structure, every internal anchor and image exists, the plan links to it.
// Run: node --test tests/exomy-guide.test.mjs   (part of npm run test:unit; run node tools/build.mjs first)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import guide from '../tools/guides/exomy.mjs';

const at = f => new URL('../' + f, import.meta.url);
const read = f => fs.readFileSync(at(f), 'utf8');
const MAP = JSON.parse(read('data/components/exomy.json'));
const PAGES = { cs: 'navody/exomy-sestaveni/index.html', en: 'en/guides/exomy-assembly/index.html' };
const HTML = Object.fromEntries(Object.entries(PAGES).map(([L, f]) => [L, read(f)]));
const SRC = Object.fromEntries(Object.entries(HTML).map(([L, h]) => [L, h.split('<main')[1].split('</main>')[0]]));
const all = (s, re) => [...s.matchAll(re)].map(m => m[1]);

test('one short step per screen: a picture, a few actions, the details folded', () => {
  assert.equal(guide.steps.length, 29);
  assert.equal(new Set(guide.steps.map(s => s.id)).size, guide.steps.length);
  for (const s of guide.steps) for (const L of ['cs', 'en']) {
    const c = s[L], words = [...c.do, c.warn || ''].join(' ').replace(/<[^>]+>|\[[\d,]+\]/g, '').split(/\s+/).length;
    assert.ok(c.do.length >= 3 && c.do.length <= 5, `${s.id} ${L}: ${c.do.length} actions`);
    assert.ok(c.alt && (s.fig || s.pic), `${s.id} ${L}: picture`);
    assert.ok(words <= 95, `${s.id} ${L}: ${words} words before the folds`);
  }
});

const TOTAL = { 'M4×10': 54, 'M4×16': 6, 'M5×30': 3, 'M3×8': 51, 'M3×6': 11, 'M3×20': 4, 'M2×5': 4, 'M2.5×6': 3 };  // release 1.0.2, PI_ExoMy_All_Parts_BoM
const counts = s => { const o = {}; for (const [, n, size] of s.replaceAll(',5', '.5').matchAll(/(\d+)×\s(M[\d.]+×\d+)/g)) o[size] = (o[size] || 0) + +n; return o; };

test('screws: the steps, the groups of the table and its total row all equal the authors’ parts list', () => {
  for (const L of ['cs', 'en']) {
    const rows = all(/data-testid="exomy-screws">([\s\S]*?)<\/table>/.exec(HTML[L])[1], /<tr><th scope="row">[^<]*<\/th><td[^>]*>([^<]*)<\/td>/g);
    assert.deepEqual(counts(rows.pop()), TOTAL, L + ' total');
    assert.deepEqual(counts(rows.join(', ')), TOTAL, L + ' groups');
    assert.deepEqual(counts(guide.steps.flatMap(s => s[L].need).filter(([, p]) => !/sloup|standoff/.test(p)).map(([q, p]) => q + ' ' + p).join(', ')), TOTAL, L + ' steps');
  }
});

for (const L of ['cs', 'en']) {
  const html = HTML[L], n = x => String(x).replace('.', L === 'cs' ? ',' : '.');
  test(`${L}: stage times equal build_time of the buying plan`, () => {
    const st = MAP.build_time.stages, [lo, hi] = st.reduce((a, s) => { const h = s.h || s.h_per_unit; return [a[0] + h[0], a[1] + h[1]]; }, [0, 0]);
    for (const s of st) {
      const [a, b] = s.h || s.h_per_unit, sec = SRC[L].split(`id="${s.id}"`)[1].split('<section')[0];
      assert.ok(sec.split('stage-meta')[1].split('</p>')[0].includes(`${n(a)}–${n(b)} h`), `${s.id} stage`);
      assert.match(SRC[L], new RegExp(`href="#${s.id}"><span>[^<]+</span><small>${n(a)}–${n(b)} h`), `${s.id} step list`);
    }
    assert.ok(SRC[L].includes(`≈ ${lo}–${hi} h `), 'total');
    assert.ok(SRC[L].includes(`≈ ${MAP.build_time.printer_h_per_unit} h`), 'print time');
  });
  test(`${L}: links inside the page have a target, sources and pictures exist, old anchors work`, () => {
    const ids = all(html, / id="([^"]+)"/g), set = new Set(ids);
    assert.equal(ids.length, set.size, 'duplicate id');
    for (const h of all(SRC[L], /href="#([^"]+)"/g)) assert.ok(set.has(h), '#' + h);
    const old = ['e0', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'software', 'hat', ...(L === 'cs' ? ['prehled', 'co-vytisknout', 'napeti', 'sroubky', 'podvozky', 'problemy', 'zdroje'] : ['overview', 'what-to-print', 'voltages', 'screws', 'bogies', 'troubleshooting', 'sources'])];
    for (const h of old) assert.ok(set.has(h), 'old #' + h);
    const sources = (SRC[L].split('id="sources"')[1].match(/<li>/g) || []).length;
    for (const s of all(SRC[L], /<sup><a href="#sources">([^<]+)/g)) for (const x of s.split(',')) assert.ok(+x >= 1 && +x <= sources, 'source ' + x);
    assert.doesNotMatch(SRC[L], /\[\d+(,\d+)*\]/, 'unexpanded source mark');
    const figs = new Set(all(SRC[L], /(img\/assembly\/exomy\/[^" ]+)/g));
    assert.equal(figs.size, 20 * 4 + 8 + 1);
    for (const f of figs) assert.ok(fs.statSync(at(f)).size < 120 * 1024, f);
  });
  test(`${L}: says it is an untested draft, stays out of search, credits the authors, and the plan links to it`, () => {
    assert.match(html, L === 'cs' ? /Tohle je koncept/ : /This is a draft/);
    assert.match(html, /GPL-3\.0/);
    assert.match(html, /https:\/\/github\.com\/esa-prl\/ExoMy\/wiki/);
    assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
    assert.doesNotMatch(read('sitemap.xml'), /exomy-(sestaveni|assembly)/);
    assert.equal(MAP.build_time.guide[L] + 'index.html', PAGES[L]);
    for (const a of MAP.arrivals) assert.ok(html.includes(`id="${a.guide_stage}"`), a.id);
  });
}

test('every part of the plan is used in a step, and the short plan keeps the safety note', () => {
  const used = new Set(guide.steps.flatMap(s => s.parts || []));
  for (const c of [...MAP.components.map(x => x.id), 'exomy.printed']) { assert.ok(used.has(c), c); assert.ok(MAP.page.short[c], 'short name ' + c); }
  for (const f of ['plan/exomy/index.html', 'en/plan/exomy/index.html']) assert.match(read(f), /class="gs-warn" role="note"[^>]*><ul class="plan-safety" id="plan-safety">/);
});

test('cs and en have the same structure', () => {
  for (const re of [/<(h2|h3|li|tr|td|figure|sup|details)\b/g, /<sup><a href="#sources">([^<]+)/g, /(img\/assembly\/[^" ]+)/g, /<code>([^<]+)<\/code>/g, /href="(https?:[^"]+)"/g])
    assert.deepEqual(all(SRC.cs, re).map(x => x.replace('ADRESA', 'ADDRESS')), all(SRC.en, re), String(re));
});
