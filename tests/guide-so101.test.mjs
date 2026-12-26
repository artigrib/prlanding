// SO-101 assembly guide: both languages have the same structure, every step is short and has a picture, old links
// keep working, and screws and times match the data the buying plan uses. node --test tests/guide-so101.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import guide from '../tools/guides/so101.mjs';

const file = (f) => new URL('../' + f, import.meta.url), read = (f) => fs.readFileSync(file(f), 'utf8');
const PAGE = { cs: read('navody/so101-sestaveni/index.html'), en: read('en/guides/so101-assembly/index.html') };
const SRC = Object.fromEntries(Object.entries(PAGE).map(([L, h]) => [L, h.split('<main')[1].split('</main>')[0]]));
const all = (s, re) => [...s.matchAll(re)].map((m) => m[1]);

test('cs and en have the same structure', () => {
  for (const re of [/<article class="gs-step" id="([^"]+)"/g, /<(h2|h3|li|tr|td|figure|sup|details|pre)\b/g, /<sup><a href="#sources">([^<]+)/g, /(img\/assembly\/[^" ]+)/g, /href="(https?:[^"]+)"/g])
    assert.deepEqual(all(SRC.cs, re), all(SRC.en, re), String(re));
});

test('one short step per screen: a picture, a few actions, the details folded', () => {
  assert.equal(guide.steps.length, 25);
  assert.equal(new Set(guide.steps.map((s) => s.id)).size, guide.steps.length);
  for (const s of guide.steps) for (const L of ['cs', 'en']) {
    const c = s[L];
    assert.ok(c.do.length >= 2 && c.do.length <= 5, `${s.id} ${L}: ${c.do.length} actions`);
    assert.ok(c.alt && (s.fig || s.pic), `${s.id} ${L}: picture`);
    const words = [...c.do, c.warn || ''].join(' ').replace(/<[^>]+>|\[[\d,]+\]/g, '').split(/\s+/).length;
    assert.ok(words <= 95, `${s.id} ${L}: ${words} words before the folds`);
  }
});

test('links inside the page have a target, old anchors work, figures exist and stay small', () => {
  const old = { cs: ['prehled', 'sroubky', 'co-vytisknout', 'instalace', 'jen-follower', 'problemy', 'zdroje'], en: ['overview', 'screws', 'what-to-print', 'install', 'follower-only', 'troubleshooting', 'sources'] };
  for (const L of ['cs', 'en']) {
    const list = all(PAGE[L], / id="([^"]+)"/g), ids = new Set(list);
    assert.equal(list.length, ids.size, `${L}: duplicate ids`);
    for (const h of [...all(SRC[L], /href="#([^"]+)"/g), ...old[L], 'e0', 'e1', 'e2', 'e3', 'e4', 'e5', 'e6']) assert.ok(ids.has(h), `${L} #${h}`);
    assert.doesNotMatch(SRC[L], /\[\d(,\d)*\]|\{(bt|sc):/, 'unexpanded mark');
  }
  for (const f of new Set(all(SRC.en, /(img\/assembly\/so101\/[^" ]+)/g))) assert.ok(fs.statSync(file(f)).size < 120 * 1024, f);
});

test('the screws of the steps add up to the screw table', () => {
  const count = (ids, m) => guide.steps.filter((s) => ids(s.id)).reduce((n, s) => n + s.en.need.filter(([, p]) => p === m).reduce((a, [q]) => a + parseInt(q, 10), 0), 0);
  const table = all(SRC.en.split('data-testid="screw-table"')[1].split('</table>')[0], /<td><b>(\d+)<\/b><\/td>/g).map(Number);
  assert.equal(table.length, 4);
  const e3 = guide.steps.filter((s) => s.stage === 'e3').map((s) => s.id), follower = (id) => e3.includes(id) && id !== 'leader', leader = (id) => e3.includes(id) && !['gripper', 'jaw'].includes(id);
  assert.deepEqual([count(follower, 'M2×6'), count(follower, 'M3×6'), count(leader, 'M2×6'), count(leader, 'M3×6')], table);
});

test('published, linked with the buying plan, and it says we have not built it', () => {
  const plan = { cs: read('plan/so101/index.html'), en: read('en/plan/so101/index.html') }, url = { cs: 'navody/so101-sestaveni/', en: 'en/guides/so101-assembly/' };
  for (const L of ['cs', 'en']) {
    assert.match(PAGE[L], /content="index,follow"/);
    assert.match(SRC[L], /zatím nestavěli|haven’t built it ourselves/);
    assert.ok(plan[L].includes(url[L]) && read('sitemap.xml').includes(url[L]), L);
    assert.ok(SRC[L].includes(L === 'cs' ? 'plan/so101/' : 'en/plan/so101/'), L);
  }
});
