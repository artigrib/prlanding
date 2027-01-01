// Pipeline block on every kit page (docs/pipeline/PLAN.md area H): Simulation · Purchase plan · Prices checked, from the
// same computed status as data/pipeline/status.json, and the catalogue's sim data (r.sim, r.simLevel) from that status.
// Reads the generated pages, so run node tools/build.mjs first (CI does).   node --test tests/kit-pipeline.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { computeStatus, SMALL_PARTS } from '../tools/pipeline.mjs';
import { buildPlan } from '../assets/plan/plan-core.mjs';

const ROOT = new URL('../', import.meta.url).pathname;
const read = f => fs.readFileSync(ROOT + f, 'utf8');
const status = computeStatus(ROOT);
const W = {};
vm.runInNewContext(read('assets/data.js'), { window: W });
const byId = Object.fromEntries(W.PR_ROBOTS.map(r => [r.id, r]));
const block = html => { const m = /<section class="pipe" id="pipeline"[\s\S]*?<\/section>/.exec(html); return m && m[0]; };
const czDay = iso => { const [y, m, d] = iso.split('-'); return `${+d}. ${+m}. ${y}`; };

test('every catalogue robot has the block on both kit pages, matching the computed status', () => {
  assert.equal(status.robots.length, 28);
  for (const st of status.robots) {
    const r = byId[st.id];
    assert.ok(r, st.id + ' in data.js');
    for (const [L, page] of [['cs', `sada/${st.id}/index.html`], ['en', `en/kit/${st.id}/index.html`]]) {
      const b = block(read(page));
      assert.ok(b, `${page}: no pipeline block`);
      assert.match(b, new RegExp(`data-sim="${st.sim}"`), `${page}: sim level`);
      // simulation link iff the robot moves in a sim; it points where the catalogue's sim link points
      const simA = /href="([^"]*)" data-pipe="sim"/.exec(b);
      if (st.sim === 'S0' || st.sim === 'none') assert.equal(simA, null, `${page}: no sim link without a sim`);
      else {
        assert.ok(simA, `${page}: sim link`);
        assert.ok(simA[1].endsWith(W.PR_SIM_HREF(r) + (L === 'en' ? (W.PR_SIM_HREF(r).includes('?') ? '&' : '?') + 'lang=en' : '')), `${page}: ${simA[1]}`);
      }
      // purchase plan in the page's language, with a price
      assert.match(b, new RegExp(`href="[./]*${L === 'en' ? 'en/' : ''}plan/${st.id}/" data-pipe="plan"`), `${page}: plan link`);
      assert.match(b, L === 'en' ? /<b>(≈\u00a0)?€[\d,]+(–[\d,]+)?<\/b>/ : /<b>(≈\u00a0)?[\d\u00a0 ]+(–[\d\u00a0 ]+)?\u00a0€<\/b>/, `${page}: plan price`);
      // freshness: the oldest price the default plan uses, the date the plan page shows (the browser adds the age)
      const { oldest } = buildPlan(JSON.parse(read(`plan/${st.id}/data.json`))).checked;
      const c = st.component_map;
      assert.ok(c && c.oldest_checked, st.id + ': component map with check dates');
      assert.match(b, new RegExp(`data-checked="${oldest}"`), `${page}: oldest check`);
      if (L === 'cs') assert.ok(b.includes(`<time datetime="${oldest}">${czDay(oldest)}</time>`), `${page}: date`);
      assert.ok(b.includes(L === 'en' ? `${c.verified_rows} of ${c.buyable_rows} items` : `${c.verified_rows} z ${c.buyable_rows} položek`), `${page}: verified rows`);
      if (L === 'en') assert.doesNotMatch(b, /[ěřůčšžťďň]/i, `${page}: Czech text in the English block`);
    }
  }
});

test('a robot with a public build guide links to it from its page, with the hours', () => {
  for (const [id, cs, en] of [['otto', 'navody/otto-sestaveni/', 'en/guides/otto-assembly/'], ['so101', 'navody/so101-sestaveni/', 'en/guides/so101-assembly/']]) {
    for (const [page, to] of [[`sada/${id}/index.html`, cs], [`en/kit/${id}/index.html`, en]]) {
      const m = /<div data-k="build">.*? h (?:práce|of work)<.*?href="([^"]*)" data-pipe="guide"/.exec(block(read(page)));
      assert.ok(m, page);
      assert.equal(new URL(m[1], 'http://x/' + page).pathname, '/' + to, page);
    }
  }
  assert.doesNotMatch(block(read('sada/svrn/index.html')), /data-pipe="guide"/, 'the hidden SVRN draft is not linked');
});

test('catalogue sim data comes from the status, not a hand-kept list', () => {
  for (const st of status.robots) {
    const r = byId[st.id];
    assert.equal(r.simLevel, st.sim, st.id + ': simLevel');
    const card = JSON.parse(read(`data/robots/${st.id}.json`));
    if (card.sim) assert.equal(r.sim, card.sim, st.id + ': own sim kept');
    else if (st.sim_page && st.sim_page.startsWith('sim/robot/')) assert.equal(r.sim, 'robot', st.id + ': shared engine');
    else assert.equal(r.sim, undefined, st.id + ': no sim');
    if (r.sim) assert.ok(W.PR_SIMS[r.sim], st.id + ': PR_SIMS has ' + r.sim);
  }
  // robots kept without a moving sim (CAD licence pending) stay in the catalogue and out of the "with simulation" filter
  const without = W.PR_ROBOTS.filter(r => !r.sim).map(r => r.id);
  for (const id of without) assert.equal(byId[id].simLevel, 'S0', id);
  assert.equal(W.PR_SIM_HREF(byId.lekiwi), 'sim/robot/?id=lekiwi');
  assert.equal(W.PR_SIM_HREF(byId.svrn, 'blue', 'en'), 'sim/arena/?robot=svrn&color=blue&lang=en');
  assert.equal(W.PR_SIM_HREF(byId.so101), 'sim/so101/');
});

test('every simulation level has a cs and an en description', () => {
  const E = {};
  vm.runInNewContext(read('assets/data.js') + read('assets/data.en.js') + ';window.PR_EN_APPLY();', { window: E });
  for (const k of ['S0', 'S1', 'S2', 'S3', 'arena']) {
    assert.ok(W.PR_SIM_LEVELS[k] && W.PR_SIM_LEVELS[k].length === 2, 'cs ' + k);
    assert.ok(E.PR_SIM_LEVELS[k] && E.PR_SIM_LEVELS[k].length === 2 && !/[ěřůčšžťďň]/i.test(E.PR_SIM_LEVELS[k].join(' ')), 'en ' + k);
  }
});

test('"complete plan" robots: simulation at target and every part except screws, wire and tools seen in a shop', () => {
  const ready = status.robots.filter(st => st.ready);
  assert.ok(ready.length > 0 && ready.length < 28, 'some robots, not all');
  for (const st of status.robots) {
    const r = byId[st.id];
    if (st.ready) assert.deepEqual([st.component_map.open_rows, st.done], [[], { components: true, plan: true, sim: true }], st.id);
    assert.equal(!!r.ready, st.ready && !r.preparing, st.id + ': r.ready in data.js');
    for (const page of [`sada/${st.id}/index.html`, `en/kit/${st.id}/index.html`]) assert.equal(/data-ready/.test(block(read(page))), !!r.ready, page);
  }
  // a part that is only an estimate holds the robot back; every exemption names a part that exists
  assert.equal(status.robots.find(st => st.id === 'sawppy').ready, false);
  for (const id of ['lekiwi', 'hand', 'stackchan']) assert.equal(status.robots.find(st => st.id === id).ready, true, id);
  for (const id of SMALL_PARTS) assert.ok(fs.existsSync(`${ROOT}data/parts/${id}.json`), id);
});
