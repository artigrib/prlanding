// The ExoMy guide (tools/content/exomy.*.html) repeats numbers that live elsewhere: stage hours in
// data/components/exomy.json and screw counts in the group table. Keep them in step.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const data = JSON.parse(read('data/components/exomy.json'));
const pages = { cs: read(data.build_time.guide.cs + 'index.html'), en: read(data.build_time.guide.en + 'index.html') };

test('stage hours match the buying plan', () => {
  const stages = data.build_time.stages.map((s) => [s.id, s.h || s.h_per_unit]);
  const sum = stages.reduce((a, [, h]) => [a[0] + h[0], a[1] + h[1]], [0, 0]);
  for (const [L, html] of Object.entries(pages)) {
    for (const [id, h] of stages) {
      const range = `${h[0]}–${h[1]} h`;
      const row = new RegExp(`<th scope="row"><a href="#${id}">[^<]*</a></th><td>([^<]*)</td>`).exec(html);
      assert.ok(row && row[1].includes(range), `${L} ${id}: overview row should say ${range}`);
      const meta = new RegExp(`id="${id}">[\\s\\S]*?<p class="stage-meta">([\\s\\S]*?)</p>`).exec(html);
      assert.ok(meta && meta[1].includes(range), `${L} ${id}: stage header should say ${range}`);
    }
    assert.ok(html.includes(`≈ ${sum[0]}–${sum[1]} h`), `${L}: total ${sum}`);
    assert.ok(html.includes(`≈ ${data.build_time.printer_h_per_unit} h`), `${L}: print hours`);
  }
});

test('screw groups add up to the total row, the same in both languages', () => {
  const counts = (s) => { const o = {}; for (const [, n, size] of s.replaceAll(',5', '.5').matchAll(/(\d+)×\s(M[\d.]+×\d+)/g)) o[size] = (o[size] || 0) + +n; return o; };
  const totals = Object.values(pages).map((html) => {
    const rows = [.../data-testid="exomy-screws">([\s\S]*?)<\/table>/.exec(html)[1].matchAll(/<tr><th scope="row">[^<]*<\/th><td[^>]*>([^<]*)<\/td>/g)].map((m) => m[1]);
    const total = counts(rows.pop());
    assert.deepEqual(counts(rows.join(', ')), total);
    return total;
  });
  assert.deepEqual(totals[0], totals[1]);
  // release 1.0.2, PI_ExoMy_All_Parts_BoM
  assert.deepEqual(totals[0], { 'M4×10': 54, 'M4×16': 6, 'M5×30': 3, 'M3×8': 51, 'M3×6': 11, 'M3×20': 4, 'M2×5': 4, 'M2.5×6': 3 });
});

test('draft: noindex, out of the sitemap, every in-page link has a target', () => {
  assert.ok(!/exomy-(sestaveni|assembly)/.test(read('sitemap.xml')));
  for (const [L, html] of Object.entries(pages)) {
    assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
    for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes(`id="${id}"`), `${L}: no target for #${id}`);
  }
});
