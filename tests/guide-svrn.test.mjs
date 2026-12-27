// Project SVRN build guide (draft, unlinked): stage times equal data/components/svrn.json build_time, both languages have
// the same structure, every internal anchor, source and image exists, and the page stays noindex and out of the sitemap
// while places that need the author's PDF are open.
// Run: node --test tests/guide-svrn.test.mjs   (part of npm run test:unit; run node tools/build.mjs first)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import guide from '../tools/guides/svrn.mjs';

const at = f => new URL('../' + f, import.meta.url);
const read = f => fs.readFileSync(at(f), 'utf8');
const MAP = JSON.parse(read('data/components/svrn.json'));
const PAGES = { cs: 'navody/svrn-sestaveni/index.html', en: 'en/guides/svrn-assembly/index.html' };
const HTML = Object.fromEntries(Object.entries(PAGES).map(([L, f]) => [L, read(f)]));
const SRC = Object.fromEntries(Object.entries(HTML).map(([L, h]) => [L, h.split('<main')[1].split('</main>')[0]]));
const all = (s, re) => [...s.matchAll(re)].map(m => m[1]);

test('one short step per screen: a picture, a few actions, the details folded', () => {
  assert.equal(guide.steps.length, 20);
  assert.equal(new Set(guide.steps.map(s => s.id)).size, guide.steps.length);
  for (const s of guide.steps) for (const L of ['cs', 'en']) {
    const c = s[L], words = [...c.do, c.warn || ''].join(' ').replace(/<[^>]+>|\[[\d,]+\]/g, '').split(/\s+/).length;
    assert.ok(c.do.length >= 3 && c.do.length <= 5, `${s.id} ${L}: ${c.do.length} actions`);
    assert.ok(c.alt && (s.fig || s.pic), `${s.id} ${L}: picture`);
    assert.ok(words <= 95, `${s.id} ${L}: ${words} words before the folds`);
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
    const old = ['e0', 'e1', 'e2', 'e3', 'e4', ...(L === 'cs' ? ['prehled', 'sparovani', 'nastaveni', 'problemy', 'zdroje'] : ['overview', 'binding', 'settings', 'troubleshooting', 'sources'])];
    for (const h of old) assert.ok(set.has(h), 'old #' + h);
    const sources = (SRC[L].split('id="sources"')[1].match(/<li>/g) || []).length;
    for (const s of all(SRC[L], /<sup><a href="#sources">([^<]+)/g)) for (const x of s.split(',')) assert.ok(+x >= 1 && +x <= sources, 'source ' + x);
    assert.doesNotMatch(SRC[L], /\[\d+(,\d+)*\]/, 'unexpanded source mark');
    const figs = new Set(all(SRC[L], /(img\/assembly\/svrn\/[^" ]+)/g));
    assert.equal(figs.size, 7 * 4 + 13 + 1);
    for (const f of figs) assert.ok(fs.statSync(at(f)).size < 120 * 1024, f);
  });
  test(`${L}: a draft that is not indexed or linked while it waits for the author's PDF`, () => {
    assert.match(html, L === 'cs' ? /<b>Koncept, mějte po ruce i/ : /<b>Draft: keep the/);
    assert.match(html, /printables\.com\/model\/1272536/);
    assert.equal(html.split('data-todo="pdf"').length - 1, 3);
    assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
    assert.ok(!read('sitemap.xml').includes(PAGES[L].replace('index.html', '')));
    assert.match(MAP.build_time.guide[L], /^https:\/\/www\.printables\.com/, 'the plan links the author’s guide');
  });
}

test('every part of the recommended plan is used in a step and has a short name; the short plan folds the full safety list', () => {
  const used = new Set(guide.steps.flatMap(s => s.parts || []));
  const parts = MAP.components.map(x => x.id).filter(id => id !== 'svrn.ctrl.malenki_nano');   // the board not to buy for four motors
  for (const c of [...parts, 'svrn.printed']) { assert.ok(used.has(c), c); assert.ok(MAP.page.short[c], 'short name ' + c); }
  for (const f of ['plan/svrn/index.html', 'en/plan/svrn/index.html']) {
    const h = read(f);
    assert.match(h, /<p class="gs-warn"><b>[^<]+<\/b>[^<]+<a href="#bezpecnost">/);
    assert.match(h, /<details class="gs-x" id="bezpecnost">.*id="plan-safety"/);
  }
});

test('cs and en have the same structure', () => {
  for (const re of [/<(h2|h3|li|tr|td|figure|sup|details)\b/g, /<sup><a href="#sources">([^<]+)/g, /(img\/assembly\/[^" ]+)/g, /<code>([^<]+)<\/code>/g, /href="(https?:[^"]+)"/g])
    assert.deepEqual(all(SRC.cs, re), all(SRC.en, re), String(re));
});
