// Koch v1.1 assembly guide: both languages have the same steps, sources and figures, the stage times and parts match
// the buying plan, and the screws of the steps add up to the screw table. node --test tests/guide-koch.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import guide, { SCREWS } from '../tools/guides/koch.mjs';

const file = (f) => new URL('../' + f, import.meta.url), read = (f) => fs.readFileSync(file(f), 'utf8');
const URLS = { cs: 'navody/koch-sestaveni/', en: 'en/guides/koch-assembly/' };
const PAGE = { cs: read(URLS.cs + 'index.html'), en: read(URLS.en + 'index.html') };
const SRC = Object.fromEntries(Object.entries(PAGE).map(([L, h]) => [L, h.split('<main')[1].split('</main>')[0]]));
const map = JSON.parse(read('data/components/koch.json'));
const all = (s, re) => [...s.matchAll(re)].map((m) => m[1]);

test('cs and en have the same structure', () => {
  for (const re of [/ id="([^"]+)"/g, /<(h2|h3|li|tr|td|figure|sup|details)\b/g, /<sup><a href="#sources">([^<]+)/g, /(img\/assembly\/[^" ]+)/g, /<code>([^<]+)<\/code>/g, /<pre[^>]*>([\s\S]*?)<\/pre>/g, /href="(https?:[^"]+)"/g])
    assert.deepEqual(all(SRC.cs, re), all(SRC.en, re), String(re));
});

test('one short step per screen: a picture, a few actions, the details folded', () => {
  assert.equal(new Set(guide.steps.map((s) => s.id)).size, guide.steps.length);
  for (const s of guide.steps) for (const L of ['cs', 'en']) {
    const c = s[L];
    assert.ok(c.do.length >= 3 && c.do.length <= 5, `${s.id} ${L}: ${c.do.length} actions`);
    assert.ok(c.alt && (s.fig || s.pic), `${s.id} ${L}: picture`);
    const words = [...c.do, c.warn || ''].join(' ').replace(/<[^>]+>|\[[\d,]+\]/g, '').split(/\s+/).length;
    assert.ok(words <= 95, `${s.id} ${L}: ${words} words before the folds`);
  }
});

test('links inside the page have a target, figures exist and stay small', () => {
  for (const L of ['cs', 'en']) {
    const ids = new Set(all(PAGE[L], / id="([^"]+)"/g));
    for (const h of all(SRC[L], /href="#([^"]+)"/g)) assert.ok(ids.has(h), `${L} #${h}`);
    const sources = (SRC[L].split('id="sources"')[1].match(/<li>/g) || []).length;
    for (const s of all(SRC[L], /<sup><a href="#sources">([^<]+)/g)) for (const n of s.split(',')) assert.ok(+n >= 1 && +n <= sources, `source ${n}`);
    assert.doesNotMatch(SRC[L], /\[\d(,\d)*\]/, 'unexpanded source mark');
  }
  const used = new Set(all(SRC.en, /(img\/assembly\/[^" ]+)/g));
  for (const f of used) assert.ok(fs.statSync(file(f)).size < 120 * 1024, f);
  for (const f of fs.readdirSync(file('img/assembly/koch/'))) if (f !== 'NOTICE.txt') assert.ok(used.has('img/assembly/koch/' + f), `unused ${f}`);
  assert.match(read('img/assembly/koch/NOTICE.txt'), /Apache License 2\.0/);
});

test('stage times equal build_time of the buying plan, for a pair', () => {
  const st = map.build_time.stages.map((s) => ({ id: s.id, h: s.h || s.h_per_unit.map((x) => x * 2) }));
  assert.deepEqual(st.map((s) => s.id), guide.stages.map((s) => s.id));
  for (const L of ['cs', 'en']) for (const s of st) {
    const [a, b] = s.h.map((x) => String(x).replace('.', L === 'cs' ? ',' : '.'));
    const sec = SRC[L].split(`id="${s.id}"`)[1].split('<section')[0];
    assert.ok(sec.split('stage-meta')[1].split('</p>')[0].includes(`${a}–${b} h`), `${L} ${s.id}`);
  }
});

test('the screws of the steps add up to the screw table and the boxes cover it', () => {
  const sum = { f: {}, l: {} };
  // the idler step serves both arms: three XL330 idlers each, the XL430 idler only in the follower
  for (const s of guide.steps) for (const [q, what] of s.en.need) {
    const size = (what.match(/^M\d(?:\.\d)?×\d+/) || [])[0]; if (!size) continue;
    const n = +q.replace('×', '');
    if (s.id === 'idlers') { if (size === 'M2.6×6') { sum.f[size] = n / 2; sum.l[size] = n / 2; } else sum.f[size] = n; continue; }
    const arm = s.id.slice(0, 2) === 'f-' ? sum.f : sum.l;
    arm[size] = (arm[size] || 0) + n;
  }
  for (const [name, f, l, box] of SCREWS) {
    const size = name.replace(' TAP', '');
    assert.equal(sum.f[size] || 0, f, `follower ${size}`);
    assert.equal(sum.l[size] || 0, l, `leader ${size}`);
    if (size === 'M2×5') assert.equal(f + l, box + 1, 'one short: the page and the plan say so'); else assert.ok(f + l <= box, size);
  }
  for (const s of guide.steps) for (const L of ['cs', 'en']) {
    const count = (x) => (x.match(/(\d+)× (?:<b>)?M2×8/g) || []).reduce((t, m) => t + parseInt(m, 10), 0);
    const need = s[L].need.filter(([, w]) => /^M2×8/.test(w)).reduce((t, [q]) => t + parseInt(q, 10), 0);
    if (need) assert.equal(count(s[L].do.join(' ')), need, `${s.id} ${L}: M2×8 in the actions`);
  }
});

test('published: indexed, in the sitemap, linked from the list and the plan, every part has its step, and we say we have not built it', () => {
  const list = { cs: read('navody/index.html'), en: read('en/guides/index.html') };
  const plan = { cs: read('plan/koch/index.html'), en: read('en/plan/koch/index.html') };
  const steps = new Set(guide.steps.flatMap((s) => s.parts || []));
  for (const id of [...map.components.map((c) => c.id), 'koch.printed']) {
    assert.ok(steps.has(id), `no step uses ${id}`);
    assert.ok(map.page.short[id], `no short name of ${id}`);
  }
  for (const L of ['cs', 'en']) {
    assert.match(PAGE[L], /content="index,follow"/);
    assert.match(SRC[L], /Sami jsme ji zatím nestavěli|We haven’t built it ourselves yet/);
    for (const html of [list[L], plan[L]]) assert.ok(html.includes(URLS[L]), L);
    assert.ok(read('sitemap.xml').includes(URLS[L]), L);
  }
});
