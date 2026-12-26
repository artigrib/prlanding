// Otto build guide (draft, public): stage times equal data/components/otto.json build_time, both languages have the same
// structure, every internal anchor and image exists, the page says it is an untested draft, and the plan links to it.
// Run: node --test tests/guide-otto.test.mjs   (part of npm run test:unit; run node tools/build.mjs first)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildTime } from '../assets/plan/plan-core.mjs';

const at = f => new URL('../' + f, import.meta.url);
const read = f => fs.readFileSync(at(f), 'utf8');
const MAP = JSON.parse(read('data/components/otto.json'));
const T = buildTime(MAP, 1, 'self');
const PAGES = { cs: 'navody/otto-sestaveni/index.html', en: 'en/guides/otto-assembly/index.html' };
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
  test(`${L}: in-page links, cited sources and step images exist`, () => {
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
    for (const [, a] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(a), '#' + a);
    const n = (html.split(/id="(?:zdroje|sources)"/)[1].match(/<li>/g) || []).length;
    for (const [, s] of html.matchAll(/<sup><a href="#(?:zdroje|sources)">([\d, ]+)<\/a>/g)) for (const x of s.split(', ')) assert.ok(+x >= 1 && +x <= n, 'source ' + x);
    const imgs = [...html.matchAll(/src="[./]*(img\/assembly\/otto\/[^"]+)"/g)].map(m => m[1]);
    assert.equal(imgs.length, 6);
    for (const i of imgs) assert.ok(fs.existsSync(at(i)), i);
  });
  test(`${L}: says it is an untested draft, credits the authors, and the plan links to it`, () => {
    assert.match(html, L === 'cs' ? /Tohle je koncept/ : /This is a draft/);
    assert.match(html, /CC BY-SA 4\.0/);
    assert.match(html, /https:\/\/www\.ottodiy\.com/);
    assert.equal(MAP.build_time.guide[L] + 'index.html', file);
    for (const a of MAP.arrivals) assert.ok(html.includes(`id="${a.guide_stage}"`), a.id);
  });
}

test('the plan buys a passive buzzer and the stacked battery holder the guide describes', () => {
  assert.equal(MAP.components.find(c => c.id === 'otto.buzzer').part, 'buzzer-passive-5v');
  assert.match(JSON.parse(read('data/parts/battery-holder-4xaa-leads.json')).sources[0].note, /2×2/);
});

test('cs and en have the same structure', () => {
  const shape = f => { const h = read(f).split('<main')[1]; return Object.fromEntries(['<section', '<h3', '<li', '<tr', '<sup>', '<img', 'class="fix"'].map(t => [t, h.split(t).length - 1])); };
  assert.deepEqual(shape(PAGES.cs), shape(PAGES.en));
});
