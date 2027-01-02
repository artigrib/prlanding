// Playwright smoke test. Usage: node tests/smoke.mjs  (needs a server on BASE, default http://127.0.0.1:8123)
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { buildPlan } from '../assets/plan/plan-core.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const BASE = process.env.BASE || 'http://127.0.0.1:8123';
const IGNORE = /fonts\.(googleapis|gstatic)\.com/i;
let failed = 0;

// Chromium cannot read back a PDF that it streamed to a temp folder with ".." in its path: page.pdf() then fails
// with "IO.read: Read failed" (the checklist check below). Hand it the same folder under its real path.
if (process.env.TMPDIR) process.env.TMPDIR = fs.realpathSync(process.env.TMPDIR);
const browser = await chromium.launch();

async function check(name, path, fn) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !IGNORE.test(m.location().url || '') && !IGNORE.test(m.text())
    && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  page.on('response', r => { if (r.status() >= 400 && !IGNORE.test(r.url())) errors.push(`HTTP ${r.status()} ${r.url()}`); });
  try {
    const res = await page.goto(BASE + path, { waitUntil: 'load', timeout: 30000 });
    if (!res || !res.ok()) errors.push('navigation status ' + (res && res.status()));
    await fn(page);
  } catch (e) { errors.push('failed: ' + e.message.split('\n')[0]); }
  if (errors.length) { failed++; console.log(`FAIL ${name}\n  ` + errors.join('\n  ')); }
  else console.log(`ok   ${name}`);
  await ctx.close();
}
// A buying plan draws itself from data.json, which can still be on its way when the page fires load. A check that
// leaves or reloads a plan has to wait for the plan first: otherwise the browser aborts that request and plan.js
// reports "Failed to fetch" as a page error of the check. CI's Chromium 141 does this when the answer is a few
// milliseconds late; Chromium 159 drops the error together with the page.
const planReady = p => p.waitForSelector('#plan[data-ready="1"]');

// home = the SO-101 path only (try -> buy -> build); everything else is one click away in the footer
await check('home carries only the path', '/', async p => {
  const ids = await p.locator('main > section[id]').evaluateAll(ss => ss.map(s => s.id));
  if (ids.join(',') !== 'top,vyzkousejte,stavba') throw new Error('home sections: ' + ids.join(','));
  const nav = await p.locator('.nav a').evaluateAll(as => as.map(a => new URL(a.href).pathname));
  if (nav.join(',') !== '/katalog/,/katalog/,/navody/,/pro-skoly/') throw new Error('header menu: ' + nav.join(','));
  if (await p.locator('.hero-new').count()) throw new Error('news strip back in the hero');
  const foot = await p.locator('.site-f .foot-links a').evaluateAll(as => as.map(a => new URL(a.href).pathname));
  for (const u of ['/katalog/', '/pro-skoly/', '/navody/', '/novinky/', '/sim/arena/', '/navody/licence-open-source-hardwaru/'])
    if (!foot.includes(u)) throw new Error('footer link missing: ' + u);
});

// an English browser (Playwright's default locale) following the Czech home's link must get the Czech sim,
// and the sim's way back is the home path, not the catalogue kit page
await check('sim opened from the Czech home stays Czech', '/', async p => {
  await Promise.all([p.waitForURL('**/sim/so101/**'), p.locator('[data-cta="hero-sim"]').first().click()]);
  await p.waitForFunction(() => window.PRI18N && document.documentElement.lang);
  // Both values in one evaluation: while the simulator starts, its page is busy for seconds at a time, and a
  // locator makes several trips into the page, each of which waits for a free moment (30 s in all were not
  // enough on a loaded machine, #239).
  const { lang, back } = await p.evaluate(() => { const a = document.querySelector('a.pill'); return { lang: PRI18N.lang, back: a && new URL(a.href).pathname }; });
  if (lang !== 'cs') throw new Error('sim language ' + lang);
  if (back !== '/') throw new Error('sim back link ' + back);
});

// the header belongs to the whole catalogue: its button is the next step for the robot of the page, the menu marks the section
for (const [path, pill, cur] of [['/', '/kviz.html', ''], ['/sada/koch/', '/plan/koch/', 'roboti'], ['/plan/koch/', '/navody/koch-sestaveni/', 'roboti'], ['/navody/koch-sestaveni/', '/plan/koch/', 'navody'], ['/plan/lekiwi/', '/navody/lekiwi-sestaveni/', 'roboti'], ['/navody/lekiwi-sestaveni/', '/plan/lekiwi/', 'navody'], ['/plan/hand/', '/navody/amazinghand-sestaveni/', 'roboti'], ['/navody/amazinghand-sestaveni/', '/plan/hand/', 'navody'], ['/plan/thor/', '/sim/robot/', 'roboti'], ['/plan/so101/', '/navody/so101-sestaveni/', 'roboti'],
  ['/navody/so101-sestaveni/', '/plan/so101/', 'navody'], ['/plan/otto/', '/navody/otto-sestaveni/', 'roboti'], ['/navody/otto-sestaveni/', '/plan/otto/', 'navody'], ['/plan/openflexure/', '/navody/openflexure-sestaveni/', 'roboti'], ['/navody/openflexure-sestaveni/', '/plan/openflexure/', 'navody'], ['/plan/poseidon/', '/navody/poseidon-sestaveni/', 'roboti'], ['/navody/poseidon-sestaveni/', '/plan/poseidon/', 'navody'], ['/plan/so102/', '/navody/so102-sestaveni/', 'roboti'], ['/navody/so102-sestaveni/', '/plan/so102/', 'navody'], ['/katalog/', '/kviz.html', 'roboti'], ['/katalog/?typ=sim', '/kviz.html', 'sim'], ['/en/kit/koch/', '/en/plan/koch/', 'roboti']])
  await check('header ' + path, path, async p => {
    const to = await p.locator('.site-h a.pill').evaluate(a => new URL(a.href).pathname);
    if (to !== pill) throw new Error('header button ' + to);
    const on = await p.locator('.nav a[aria-current]').evaluateAll(as => as.map(a => a.getAttribute('data-nav')).join());
    if (on !== cur) throw new Error('menu mark ' + on);
    for (const w of [1280, 861, 390, 320]) {
      await p.setViewportSize({ width: w, height: 800 });
      const bad = await p.evaluate(() => {
        const n = [...document.querySelectorAll('.nav a')].map(a => a.getBoundingClientRect());
        const h = [...document.querySelectorAll('.hbar a, .hbar .lang-sw')].map(a => a.getBoundingClientRect());
        const mid = s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top + r.height / 2; };
        if (Math.abs(mid('.site-h a.pill') - mid('.brand')) > 4) return 'button not on the brand row';
        return n.some(r => r.top !== n[0].top) ? 'menu wraps' : h.some(r => r.left < 0 || r.right > innerWidth) ? 'cut off' : '';
      });
      if (bad) throw new Error(`header at ${w} px: ${bad}`);
    }
  });

// every robot's plan lists its shops (a page without the part checker must not stop the script)
await check('every plan page renders', '/plan/so101/', async p => {
  const ids = fs.readdirSync('plan').filter(d => fs.existsSync(`plan/${d}/index.html`)), empty = [];
  await p.waitForSelector('.plan-grp');   // leaving while the start page still loads data.json is an aborted fetch, not a page error
  for (const id of ids) {
    await p.goto(`${BASE}/plan/${id}/`);
    await p.waitForSelector('.plan-grp', { timeout: 5000 }).catch(() => empty.push(id));
  }
  if (ids.length < 28 || empty.length) throw new Error(`${ids.length} plans, empty: ${empty.join(', ')}`);
});

await check('plan header points forward, shop names not doubled', '/plan/so101/', async p => {
  const pill = await p.locator('a.pill').first().evaluate(a => new URL(a.href).pathname);
  if (pill !== '/navody/so101-sestaveni/') throw new Error('plan pill ' + pill);
  await p.waitForSelector(':is(h2, h3)[id^="g-"]');
  const dup = await p.locator(':is(h2, h3)[id^="g-"]').evaluateAll(hs => hs.map(h => h.textContent.replace(/\s+/g, ' ').trim()).filter(t => /\b([A-Z]{2}) \1$/.test(t)));
  if (dup.length) throw new Error('doubled country: ' + dup.join(', '));
});

await check('3d flow cards', '/3d/', async p => {
  await p.waitForFunction(() => window.ready === true, null, {timeout: 20000});
  if (await p.locator('#c').count()) throw new Error('sticky canvas still present');
  if ((await p.locator('.t .pv img').count()) < 8) throw new Error('too few posters');
  const pos = await p.evaluate(() => getComputedStyle(document.querySelector('.t')).position);
  if (pos === 'fixed' || pos === 'sticky') throw new Error('thesis not in flow');
  const ev = await p.locator('#ev .ev').count();
  if (ev < 6 || ev > 8) throw new Error(`evidence cards ${ev}`);
  if ((await p.content()).includes('[doplnit]')) throw new Error('[doplnit] visible');
});

await check('catalog filter', '/katalog/', async p => {
  await p.waitForSelector('#filters .filter');
  const before = await p.locator('#cards .card:visible').count();
  const btns = p.locator('#filters .filter');
  const n = await btns.count();
  if (n < 2) throw new Error('no filter buttons');
  await btns.nth(1).click();
  await p.waitForTimeout(300);
  const after = await p.locator('#cards .card:visible').count();
  if (after === 0) throw new Error('filter left zero cards');
  if (after >= before) throw new Error(`filter did not narrow (${before} -> ${after})`);
});

// home v4: the hook is "build an open-source robot": pick a robot (primary, first screen) → cards that open each robot's sim;
// the SO-101 sim stays one click away. The preview never pulls the sims' engines onto the home page
for (const vp of [{ width: 360, height: 780 }, { width: 1440, height: 900 }]) {
  await check(`home CTAs ${vp.width}px`, '/', async p => {
    await p.setViewportSize(vp);
    const pick = p.locator('a[data-cta="hero-pick"]'), sim = p.locator('a[data-cta="hero-sim"]');
    const txt = async l => (await l.innerText()).replace(/\s+/g, ' ');  // app.js glues short words with nbsp
    if (!/Vybrat robota/.test(await txt(pick))) throw new Error('primary CTA text');
    if (!/Vyzkoušejte SO-101 v prohlížeči/.test(await txt(sim))) throw new Error('secondary CTA text');
    if ((await pick.getAttribute('href')) !== '#roboti' || !(await p.locator('#roboti .hx-card').count())) throw new Error('primary CTA does not lead to the robot cards');
    if ((await sim.evaluate(a => new URL(a.href).pathname)) !== '/sim/so101/') throw new Error('SO-101 CTA target');
    const box = await pick.boundingBox();
    if (!box || box.y + box.height > vp.height) throw new Error('primary CTA below the first screen');
    if ((await p.evaluate(() => document.documentElement.scrollWidth)) > vp.width) throw new Error('horizontal scroll');
  });
}
// every robot card opens a simulation that exists on the site
await check('home robot cards open sims', '/', async p => {
  const hrefs = await p.locator('#roboti .hx-card').evaluateAll(as => as.map(a => a.href));
  if (hrefs.length < 8) throw new Error('cards: ' + hrefs.length);
  for (const h of hrefs) {
    const u = new URL(h);
    if (!/^\/sim\/(so101|robot|arena|origin)\/$/.test(u.pathname)) throw new Error('card target ' + u.pathname);
    const id = u.searchParams.get('id');
    if (id && !(await p.request.get(BASE + '/sim/models/' + id + '/meta.json')).ok()) throw new Error('no sim model for ' + id);
  }
  // "all robots with a simulation" opens the catalogue on its sim filter, with as many cards as the link promises
  const all = p.locator('a[data-cta="pick-all"]'), n = +(/\d+/.exec(await all.innerText()) || [0])[0];
  await Promise.all([p.waitForURL('**/katalog/?typ=sim**'), all.click()]);
  await p.waitForSelector('#cards .card');
  const shown = await p.locator('#cards .card:visible:not(.card-show)').count();
  if (!n || shown !== n) throw new Error(`sim filter shows ${shown} robots, the home link says ${n}`);
});

await check('home preview stays light', '/', async p => {
  const heavy = [];
  p.on('request', r => { if (/mujoco|three|rapier|\.wasm|\/sim\//i.test(r.url())) heavy.push(r.url()); });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => { const v = document.querySelector('.hero-video'); return v && v.querySelector('source'); }, null, { timeout: 10000 });
  const poster = await p.locator('.hero-media img').evaluate(i => i.complete && i.naturalWidth);
  if (!poster) throw new Error('poster not loaded');
  await p.waitForTimeout(500);
  if (heavy.length) throw new Error('home loaded sim assets: ' + heavy.join(', '));
});

await check('home reduced motion shows poster only', '/', async p => {
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(800);
  if (await p.locator('.hero-video source').count()) throw new Error('video loaded despite reduced motion');
});

await check('waitlist form (no send)', '/novinky/', async p => {
  const f = p.locator('form#waitlist');
  await f.locator('input[type=email]').fill('neplatny');
  await f.locator('button[type=submit]').click();
  await p.waitForFunction(() => /e-mailovou adresu/.test(document.querySelector('#waitlist .soft-msg').textContent));
  if ((await f.locator('input[type=email]').getAttribute('aria-invalid')) !== 'true') throw new Error('invalid e-mail not flagged');
});

// kit pages: static box matches the default tier, structured data without fake offers/ratings
await check('kit so101 static box + structured data', '/sada/so101/', async p => {
  const html = await (await p.request.get(BASE + '/sada/so101/')).text();
  if (!/<ol class="box" id="box">[^]*STS3215[^]*<\/ol>/.test(html)) throw new Error('static box lists no servos');
  const lds = [...html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map(m => JSON.parse(m[1]));
  if (!lds.some(l => l['@type'] === 'Product') || !lds.some(l => l['@type'] === 'FAQPage' && l.mainEntity.length >= 3)) throw new Error('Product/FAQPage missing');
  if (/"(offers|aggregateRating|review|price)"/.test(html)) throw new Error('fake commerce data in JSON-LD');
});

// purchase plan: configuration, totals, variant guard, local-only ticks, arrival checklist → servo wizard, axe
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
// one step per screen: next / back, progress kept in the browser, old anchors, and the plan's parts link to their step
await check('guide openflexure: one step at a time', '/navody/openflexure-sestaveni/', async p => {
  const at = () => p.locator('.gs-step:visible').evaluateAll(els => els.map(e => e.id).join());
  if (await at() !== 'prepare') throw new Error('first step ' + await at());
  await p.click('.gs-next');
  if (await at() !== 'test-print' || !p.url().endsWith('#test-print')) throw new Error('next step');
  await p.goBack(); if (await at() !== 'prepare') throw new Error('browser back');
  if (await p.locator('.gs-nav a.done').count() !== 1) throw new Error('progress');
  for (const [hash, id] of [['e3', 'optics'], ['sd', 'sd'], ['low-cost', 'optics']]) {
    await p.goto(`${BASE}/navody/openflexure-sestaveni/#${hash}`);
    if (await at() !== id) throw new Error(`#${hash} opens ${await at()}`);
  }
  if (!(await p.locator('#low-cost').evaluate(d => d.open))) throw new Error('anchor in a folded part stays closed');
  await p.goto(`${BASE}/navody/`); await p.goto(`${BASE}/navody/openflexure-sestaveni/`);
  if (await at() !== 'optics') throw new Error('last step not remembered');
});
await check('guide so101: old links open the right step', '/navody/so101-sestaveni/', async p => {
  for (const [hash, id] of [['e2', 'install'], ['instalace', 'install'], ['sroubky', 'horns'], ['co-vytisknout', 'print'], ['jen-follower', 'teleop'], ['e6', 'sim']]) {
    await p.goto(`${BASE}/navody/so101-sestaveni/#${hash}`);
    const at = await p.locator('.gs-step:visible').evaluateAll(els => els.map(e => e.id).join());
    if (at !== id) throw new Error(`#${hash} opens ${at}`);
  }
  await p.goto(`${BASE}/navody/so101-sestaveni/#zdroje`);
  if (!(await p.locator('#sources').evaluate(d => d.open))) throw new Error('#zdroje does not open the sources');
});
await check('guide otto: old links open the right step', '/navody/otto-sestaveni/', async p => {
  for (const [hash, id] of [['e3', 'eyes'], ['dily', 'prepare'], ['zapojeni', 'wire-servos'], ['pin-10', 'buzzer-pin']]) {
    await p.goto(`${BASE}/navody/otto-sestaveni/#${hash}`);
    const at = await p.locator('.gs-step:visible').evaluateAll(els => els.map(e => e.id).join());
    if (at !== id) throw new Error(`#${hash} opens ${at}`);
  }
  if (await p.goto(`${BASE}/navody/otto-sestaveni/#zapojeni`), !(await p.locator('#wiring').evaluate(d => d.open))) throw new Error('#zapojeni does not open the wiring table');
});
await check('guide otto: the "built it" form opens after the last step and sends', '/navody/otto-sestaveni/', async p => {
  let sent = '';
  await p.route(/script\.google\.com/, r => { sent = r.request().postData(); return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"ok":true}' }); });
  await p.goto(`${BASE}/navody/otto-sestaveni/#close`);
  if (await p.locator('#gs-fin').isVisible()) throw new Error('shown before the end');
  await p.locator('.gs-next').click();
  await p.locator('#gf-done-q').fill('test'); await p.locator('#gf-done-m').fill('a@example.com');
  await p.locator('#gs-fin button').click();
  await p.locator('#gs-fin').getByText('Odesláno').waitFor();
  const d = JSON.parse(sent);
  if (d.type !== 'question' || d.robot !== 'Otto DIY (postaveno)' || d.question !== 'test') throw new Error(sent);
});
await check('guide otto: a question is sent once, about the step it was written at', '/navody/otto-sestaveni/', async p => {
  const sent = [];
  await p.route(/script\.google\.com/, async r => { sent.push(JSON.parse(r.request().postData())); await new Promise(f => setTimeout(f, 600)); return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"ok":true}' }); });
  await p.goto(`${BASE}/navody/otto-sestaveni/#wire-buzzer`);
  await p.locator('#gs-help summary').click();
  await p.locator('#gf-help-q').fill('nepípá'); await p.locator('#gf-help-m').fill('a@example.com');
  await p.locator('.gs-next').click();
  await p.locator('#gs-help button').focus();
  await p.keyboard.press('Enter'); await p.keyboard.press('Enter');
  await p.locator('#gf-help-m').fill('b@example.com');
  await p.locator('#gs-help .soft-msg', { hasText: 'a@example.com' }).waitFor();
  if (sent.length !== 1 || sent[0].email !== 'a@example.com' || !sent[0].page.endsWith('#wire-buzzer') || !/kroku\s14\s–\sZapojit bzučák\nnepípá$/.test(sent[0].question)) throw new Error(JSON.stringify(sent));
  if (!/kroku\s15/.test(await p.locator('.gs-at').innerText())) throw new Error('the next question is about the current step');
  if (await p.evaluate(() => document.activeElement.id) !== 'gf-help-m') throw new Error('focus lost');
  // an erased draft no longer holds the old step
  await p.locator('#gf-help-q').fill('x'); await p.locator('.gs-next').click();
  if (!/kroku\s15/.test(await p.locator('.gs-at').innerText())) throw new Error('a draft keeps its step');
  await p.locator('#gf-help-q').fill('');
  if (!/kroku\s16/.test(await p.locator('.gs-at').innerText())) throw new Error('an erased draft keeps the old step');
  // a step opened by a link survives the trip through Parts
  await p.goto(`${BASE}/plan/otto/`); await planReady(p); await p.goto(`${BASE}/navody/otto-sestaveni/#wire-buzzer`);
  await p.goto(`${BASE}/plan/otto/`); await planReady(p); await p.goto(`${BASE}/navody/otto-sestaveni/`);
  if (!p.url().endsWith('#wire-buzzer')) throw new Error('step not remembered: ' + p.url());
});
await check('guide otto: every step shows when steps.js fails to load', '/plan/otto/', async p => {
  await planReady(p);
  await p.route('**/assets/guide/steps.js', r => r.abort());
  await p.goto(`${BASE}/navody/otto-sestaveni/`);
  if (!await p.locator('#wire-buzzer-h').isVisible()) throw new Error('steps hidden');
});
for (const file of ['app.js', 'guide/steps.js']) await check(`guide otto: no form without ${file}`, '/plan/otto/', async p => {
  await planReady(p);
  await p.route(`**/assets/${file}`, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
  await p.goto(`${BASE}/navody/otto-sestaveni/#close`);
  if (file !== 'guide/steps.js') await p.locator('.gs-next').click();
  if (await p.locator('#gs-help').isVisible() || await p.locator('#gs-fin').isVisible()) throw new Error('a form that cannot be sent is shown');
});
await check('plan otto: compact list with the safety note', '/plan/otto/', async p => {
  await p.waitForSelector('#plan[data-ready="1"]');
  if (await p.locator('.pc-line').count() !== 10 || await p.locator('.pc-step[href*="otto-sestaveni/#"]').count() !== 10) throw new Error('parts with their step');   // 10 since #247: the mini USB cable is a row
  if (!/dospělého/.test(await p.locator('.pc-top #plan-safety').innerText())) throw new Error('safety note');
});
await check('guide exomy: old links open the right step', '/navody/exomy-sestaveni/', async p => {
  for (const [hash, id, fold] of [['e2', 'harness'], ['napeti', 'voltages'], ['podvozky', 'steer'], ['co-vytisknout', 'print', 'what-to-print'], ['sroubky', 'bearings', 'screws'], ['hat', 'servo-board', 'hat']]) {
    await p.goto(`${BASE}/navody/exomy-sestaveni/#${hash}`);
    const at = await p.locator('.gs-step:visible').evaluateAll(els => els.map(e => e.id).join());
    if (at !== id) throw new Error(`#${hash} opens ${at}`);
    if (fold && !(await p.locator('#' + fold).evaluate(d => d.open))) throw new Error(`#${hash} does not open #${fold}`);
  }
});
await check('guide svrn: old links open the right step', '/navody/svrn-sestaveni/', async p => {
  for (const [hash, id] of [['e2', 'motor-wires'], ['sparovani', 'binding'], ['nastaveni', 'settings']]) {
    await p.goto(`${BASE}/navody/svrn-sestaveni/#${hash}`);
    const at = await p.locator('.gs-step:visible').evaluateAll(els => els.map(e => e.id).join());
    if (at !== id) throw new Error(`#${hash} opens ${at}`);
  }
});
await check('plan exomy: compact list with the safety note', '/plan/exomy/', async p => {
  await p.waitForSelector('#plan[data-ready="1"]');
  if (await p.locator('.pc-line').count() !== 13 || await p.locator('.pc-step[href*="exomy-sestaveni/#"]').count() !== 13) throw new Error('parts with their step');
  if (!/LiPo/.test(await p.locator('.pc-top #plan-safety').innerText())) throw new Error('safety note');
});
for (const vp of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) for (const path of ['/navody/openflexure-sestaveni/', '/navody/so101-sestaveni/', '/navody/so102-sestaveni/', '/navody/otto-sestaveni/', '/navody/exomy-sestaveni/', '/navody/svrn-sestaveni/', '/navody/poseidon-sestaveni/', '/navody/koch-sestaveni/', '/navody/lekiwi-sestaveni/', '/navody/amazinghand-sestaveni/', '/plan/lekiwi/', '/plan/hand/', '/plan/openflexure/', '/plan/so102/', '/plan/poseidon/', '/plan/otto/', '/plan/exomy/', '/plan/svrn/', '/plan/koch/'])
  await check(`${path} axe ${vp.width}px`, path, async p => {
    await p.setViewportSize(vp);
    if (path.startsWith('/plan')) await p.waitForSelector('#plan[data-ready="1"]');
    await p.evaluate(() => document.querySelectorAll('main details').forEach(d => { d.open = true; }));
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error('page scrolls sideways');
    await p.evaluate(AXE);
    const r = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
    const bad = r.violations.filter(v => ['critical', 'serious'].includes(v.impact));
    if (bad.length) throw new Error('axe: ' + bad.map(v => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; '));
  });
await check('plan openflexure: compact list', '/plan/openflexure/', async p => {
  await p.waitForSelector('#plan[data-ready="1"]');
  const total = () => p.locator('[data-testid=plan-total-eur]').innerText(), before = await total();
  if (await p.locator('.pc-line').count() !== 10 || await p.locator('.pc-step[href*="openflexure-sestaveni/#"]').count() !== 10) throw new Error('parts with their step');
  await p.locator('.pc-line input').first().check();
  // \s: the typography pass (assets/app.js, on the next animation frame) glues "z" to the number with a no-break
  // space, and this line reads the count sometimes before that pass and sometimes after it
  if (!/1 z\s10/.test(await p.locator('#plan-count').innerText())) throw new Error('bought count');
  await p.locator('input[value=low_cost]').check();
  if (await p.locator('.pc-line').count() !== 8 || await total() === before) throw new Error('low-cost optics');
});
await check('plan koch: compact list', '/plan/koch/', async p => {
  await p.waitForSelector('#plan[data-ready="1"]');
  if (await p.locator('.pc-line').count() !== 15 || await p.locator('.pc-step[href*="koch-sestaveni/#"]').count() !== 15) throw new Error('parts with their step');
  await p.locator('input[value=leader]').check();
  if (await p.locator('.pc-line').count() !== 7) throw new Error('leader only');
});
await check('plan hand: compact list', '/plan/hand/', async p => {
  await p.waitForSelector('#plan[data-ready="1"]');
  if (await p.locator('.pc-line').count() !== 11 || await p.locator('.pc-step[href*="amazinghand-sestaveni/#"]').count() !== 11) throw new Error('parts with their step');
});
await check('plan lekiwi: compact list', '/plan/lekiwi/', async p => {
  await p.waitForSelector('#plan[data-ready="1"]');
  if (await p.locator('.pc-line').count() !== 21 || await p.locator('.pc-step[href*="lekiwi-sestaveni/#"]').count() !== 21) throw new Error('parts with their step');
  await p.locator('input[value=base]').check();
  if (await p.locator('.pc-line').count() !== 14) throw new Error('base only');
});
await check('plan poseidon: compact list, safety visible', '/plan/poseidon/', async p => {
  await p.waitForSelector('#plan[data-ready="1"]');
  if (await p.locator('.pc-line').count() !== 13 || await p.locator('.pc-step[href*="poseidon-sestaveni/#"]').count() !== 13) throw new Error('parts with their step');
  if (!(await p.locator('#plan-safety li').first().isVisible())) throw new Error('safety note hidden');
  await p.locator('input[value=three]').check();
  if (!/10× /.test(await p.locator('.pc-line', { hasText: 'Propojka' }).innerText())) throw new Error('three pumps: jumpers');
});
// Keep the alternative selectable and its price distinct even when the next shop update changes stock.
async function mockExomyOffer(p, currency) {
  await planReady(p);
  const data = JSON.parse(fs.readFileSync('plan/exomy/data.json', 'utf8'));
  const offer = data.components.find(c => c.id === 'exomy.pwm').sources.find(s => s.id === 'berrybase');
  Object.assign(offer, { stock: 'In stock', flag: null, recommend: true, price: 99, currency });
  if (currency === 'RON') {
    delete data.meta.fx_ron_per_eur;
    // Keep one working choice and exercise the thousands separator in the recovered total.
    const drive = data.components.find(c => c.id === 'exomy.drive').sources.find(s => s.id === 'robotshop_eu');
    Object.assign(drive, { stock: 'In stock', flag: null, recommend: true, price: 120, currency: 'EUR' });
  }
  await p.route('**/plan/exomy/data.json', r => r.fulfill({ json: data }));
  return data;
}
// ExoMy has no robot radio group. A swap must use the same configuration on click and on reload.
for (const path of ['/plan/exomy/', '/en/plan/exomy/']) await check(`single-configuration source swap ${path}`, path, async p => {
  await p.setViewportSize({ width: 320, height: 800 });
  await mockExomyOffer(p, 'EUR');
  await p.reload(); await planReady(p);
  assert.equal(await p.locator('#plan-form input[name=robot]').count(), 0, 'expected a single configuration');
  const row = p.locator('#pl-exomy-pwm');
  const read = async () => ({
    key: await row.locator('input').getAttribute('data-k'),
    shop: await row.locator('.pc-buy').getAttribute('href'),
    price: await row.locator('.pc-price').innerText(),
    total: await p.locator('[data-testid=plan-total-eur]').innerText(),
    notice: await row.locator('[data-testid=plan-swapped]').isVisible()
  });
  const choose = async src => {
    await row.locator('summary').click();
    await row.locator(`button[data-src="${src}"]`).click();
  };
  const before = await read();
  assert.equal(before.key, 'rover|exomy.pwm|digikey');
  await choose('berrybase');
  const after = await read();
  assert.equal(after.key, 'rover|exomy.pwm|berrybase', 'source did not switch to BerryBase');
  assert.ok(after.notice, 'source change hidden in Details');
  for (const k of ['shop', 'price', 'total']) assert.notEqual(after[k], before[k], k + ' did not change');
  await p.reload(); await planReady(p);
  assert.deepEqual(await read(), after, 'source choice lost on reload');
  await choose('');
  assert.deepEqual(await read(), before, 'could not restore the recommended source');
  await p.reload(); await planReady(p);
  assert.deepEqual(await read(), before, 'recommended source lost on reload');
});
await check('an unpriceable offer cannot break the saved plan', '/plan/exomy/', async p => {
  await mockExomyOffer(p, 'RON');
  await p.evaluate(() => localStorage.setItem('pr-plan-exomy', JSON.stringify({
    src: { rover: { 'exomy.pwm': 'berrybase' }, other: { part: 'shop' } }
  })));
  await p.reload(); await planReady(p);
  const row = p.locator('#pl-exomy-pwm');
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('pr-plan-exomy')).src);
  assert.equal(await row.locator('input').getAttribute('data-k'), 'rover|exomy.pwm|digikey');
  assert.ok(await p.locator('#plan-groups > [role=alert]').isVisible(), 'silent reset');
  assert.deepEqual(await saved(), { other: { part: 'shop' } }, 'reset only the broken configuration');
  await row.locator('summary').click();
  const failed = row.locator('button[data-src="berrybase"]');
  await failed.press('Enter');
  assert.ok(await failed.isDisabled());
  assert.deepEqual(await failed.evaluate(b => [getComputedStyle(b).cursor, getComputedStyle(b).textDecorationLine]), ['default', 'none']);
  assert.ok(await row.locator('[role=alert]').isVisible(), 'silent failed swap');
  assert.ok(await row.locator('summary:focus').count(), 'focus lost after a failed swap');
  assert.deepEqual(await saved(), { other: { part: 'shop' } }, 'saved a broken offer');
});
for (const path of ['/plan/exomy/', '/en/plan/exomy/']) await check(`keep working sources after a failed price lookup ${path}`, path, async p => {
  const data = await mockExomyOffer(p, 'RON');
  const drive = { 'exomy.drive': 'robotshop_eu' }, other = { part: 'shop' };
  const ordered = { 'rover|exomy.drive|robotshop_eu': 1 }, tracking = { 'rover|robotshop_eu': 'parcel-1' };
  await p.evaluate(state => localStorage.setItem('pr-plan-exomy', JSON.stringify(state)), {
    src: { rover: { 'exomy.pwm': 'berrybase', ...drive }, other }, ordered, tracking
  });
  const total = buildPlan(data, { sources: drive }).totals.landed_eur.join('–');
  const alert = p.locator('#plan-groups > [role=alert]');
  for (const first of [true, false]) {
    await p.reload(); await planReady(p);
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('pr-plan-exomy')));
    assert.deepEqual(saved.src, { rover: drive, other });
    assert.deepEqual(saved.ordered, ordered);
    assert.deepEqual(saved.tracking, tracking);
    assert.ok(await p.locator('#pl-exomy-drive input[data-k="rover|exomy.drive|robotshop_eu"]').isChecked());
    assert.equal(await p.locator('#pl-exomy-pwm input').getAttribute('data-k'), 'rover|exomy.pwm|digikey');
    assert.equal((await p.locator('[data-testid=plan-total-eur]').innerText()).replace(/[€,\s]/g, ''), total);
    assert.equal(await alert.count(), first ? 1 : 0);
    if (first) {
      assert.ok(await alert.isVisible());
      assert.equal(await alert.locator('b').innerText(), await p.locator('#pl-exomy-pwm label').innerText());
    }
  }
});
await check('plan so101: totals, variant guard, checker, local state', '/plan/so101/', async p => {
  const offsite = [];
  p.on('request', r => { const u = new URL(r.url()); if (u.origin !== new URL(BASE).origin && !IGNORE.test(r.url())) offsite.push(r.url()); });
  await p.waitForSelector('#plan[data-ready="1"]');
  const total = async () => (await p.locator('[data-testid=plan-total-eur]').innerText()).trim();
  if (await p.locator('.pc details[open]').count()) throw new Error('details open at load');
  await p.locator('.pc-top a[href="#varianta"]').click();
  if (!(await p.locator('#varianta').evaluate(d => d.open))) throw new Error('variant link does not open the fold');
  const unfold = () => p.evaluate(() => document.querySelectorAll('.pc details').forEach(d => { d.open = true; }));
  await unfold();
  // default: the standard pair (7.4 V follower); the follower-voltage group switches to the 12 V pair
  if (await total() !== '369–390 €') throw new Error('default pair total ' + await total());
  if (!(await p.locator('[data-testid=plan-screws]').count()) || !/49× M2×6[\s\S]*96× M3×6/.test(await p.locator('#plan-screws').innerText())) throw new Error('screw table');
  if ((await p.locator('[data-testid=plan-alt]').count()) < 1) throw new Error('kit alternatives');
  if (await p.locator('.pc-step[href*="so101-sestaveni/#"]').count() !== await p.locator('.pc-line').count()) throw new Error('every part links the step that uses it');
  if (await p.locator('#upozorneni a[href*="sada/so101"]').count()) throw new Error('own-kit waitlist line still on the plan');
  if (/nepodařilo přečíst/.test(await p.locator('#plan-groups').innerText())) throw new Error('unreadable review line shown');
  // each line says what it is for; servo lines per arm (C001 is both the 7.4 V follower and leader joint 2)
  const roles = (await p.locator('[data-testid=plan-role]').allInnerTexts()).join(' | ').replace(/\s/g, ' ');
  if (!/Follower 7,4 V, klouby 1–6/.test(roles) || !/Leader 7,4 V, kloub 2 \(rameno\)/.test(roles) || !/Leader 7,4 V, klouby 1 a 3 \(základna, loket\)/.test(roles)) throw new Error('line roles: ' + roles);
  if (/zatím žádné recenze/.test(await p.locator('#plan-groups').innerText())) throw new Error('empty review line shown');
  if (await p.locator('.plan-line > .pl-name > .plan-flag-no').count()) throw new Error('recommended source styled as not recommended');
  // ready-made kit vs. parts: self-printed parts are cheaper; with a print service the kit wins
  const rec = p.locator('[data-testid=plan-kit-rec]');
  if ((await rec.getAttribute('data-choice')) !== 'parts' || !/levněji/.test(await rec.innerText())) throw new Error('kit rec (self print): ' + await rec.innerText());
  await p.check('input[name=print][value=service]');
  const recText = async () => (await rec.innerText()).replace(/\s+/g, ' ');
  if ((await rec.getAttribute('data-choice')) !== 'kit' || !/Pro většinu lidí doporučujeme hotovou sadu Eckstein/.test(await recText())) throw new Error('kit rec (service): ' + await rec.getAttribute('data-choice') + ' ' + JSON.stringify(await rec.innerText()));
  if (!/^\d+–\d+ €$/.test((await p.locator('[data-testid=plan-kit-total]').innerText()).trim())) throw new Error('kit total');
  await p.check('input[name=fv][value="12v"]');
  if ((await rec.getAttribute('data-kit')) !== 'eckstein_pro_pair' || (await p.locator('[data-testid=plan-kit]').count()) < 4) throw new Error('12 V pair kits');
  if (!/vyprodáno/.test(await p.locator('[data-testid=plan-kit][data-kit=seeed_pro_openelab]').textContent())) throw new Error('sold-out kit not marked');
  await p.check('input[name=fv][value="74v"]'); await p.check('input[name=print][value=self]');
  await p.check('input[name=robot][value=follower]'); await p.check('input[name=fv][value="12v"]');
  if (await total() !== '206–224 €') throw new Error('follower total ' + await total());
  if (!(await p.locator('#plan-cfgnote').isVisible()) || !/lerobot-replay/.test(await p.locator('#plan-cfgnote').innerText())) throw new Error('follower-only note');
  await unfold();
  // "pick another source" only where one of the other sources is known to be in stock (plan-core inStock)
  if (/vyprodáno[^<]*<\/span>(?:(?!<li)[\s\S])*data-swap/.test(await p.locator('#plan-groups').innerHTML())) throw new Error('sold-out source offered');
  if (!/^\d\d\.\d\d\.20\d\d$/.test(await p.locator('#stamp-date').innerText())) throw new Error('price stamp date');
  if (!/Než objednáte serva: zkontrolujte variantu/.test((await p.locator('#varianta summary').innerText()).replace(/\s+/g, ' '))) throw new Error('variant warning');
  await p.check('input[name=robot][value=pair]');
  if (await total() !== '384–405 €') throw new Error('pair total ' + await total());
  // a backordered line can be swapped to another recommended source and back
  await p.locator('.plan-line', { hasText: 'C018' }).locator('.pc-more summary').click();
  await p.locator('.plan-line', { hasText: 'C018' }).locator('button[data-swap]').first().click();
  if (!(await p.locator('[data-testid=plan-swapped]').count())) throw new Error('source swap');
  await p.locator('.plan-line', { hasText: 'C018' }).locator('.pc-more summary').click();
  await p.locator('.plan-line', { hasText: 'C018' }).locator('button[data-swap][data-src=""]').click();
  if (await p.locator('[data-testid=plan-swapped]').count() || await total() !== '384–405 €') throw new Error('swap back');
  if (!/OpenELAB[\s\S]*1\/191/.test(await p.locator('#variant-flags').innerText()) || !(await p.locator('#variant-flags .pb-no').count())) throw new Error('OpenELAB C001 not flagged nedoporučujeme');
  if ((await p.locator('.plan-grp').count()) < 4) throw new Error('supplier groups');
  if (!/\/navody\/so101-sestaveni\/$/.test(await p.locator('[data-testid=plan-guide-link]').evaluate(a => a.href))) throw new Error('build time not linked to the guide');
  if ((await p.locator('#plan-stages a[href*="so101-sestaveni/#e"]').count()) !== 7) throw new Error('guide stage links');
  if (!/10–19 h/.test((await p.locator('#plan-time').innerText()).replace(/\s+/g, ' '))) throw new Error('pair work hours differ from the guide');
  if ((await p.locator('#plan-arrivals a[href*="so101-sestaveni/#e"]').count()) !== 6) throw new Error('arrival → guide stage links');
  if (await p.locator('.plan-grp a[rel~=sponsored]').count()) throw new Error('no link is affiliate/sponsored yet');
  await p.selectOption('#chk-exp', 'leader:2');
  await p.fill('#chk-text', 'Feetech STS3215 C001 7.4V 1/191');
  await p.click('#chk-btn');
  if ((await p.locator('[data-testid=chk-verdict]').getAttribute('data-verdict')) !== 'inconsistent') throw new Error('checker verdict');
  // ticks and tracking numbers stay in this browser and survive a reload
  await p.locator('.plan-line input[type=checkbox]').first().check();
  await p.fill('#trk-0', 'TEST123');
  if (await p.locator('#plan-next').isVisible()) throw new Error('next step shown too early');
  await p.check('#arr-servos'); await p.check('#arr-board');
  if (await p.locator('#plan-next').isVisible()) throw new Error('next step shown without power supply and USB cable');
  await p.check('#arr-psu'); await p.check('#arr-usb');
  if (!(await p.locator('#plan-next').isVisible())) throw new Error('next step not shown after servos+board+psu+usb');
  const next = await p.locator('#plan-next a').evaluateAll(as => as.map(a => new URL(a.href).pathname + new URL(a.href).hash));
  if (next[0] !== '/navody/so101-sestaveni/#e2' || next[1] !== '/sim/so101/nastaveni/' || next[2] !== '/navody/so101-lerobot-prvni-kroky/') throw new Error('next links ' + next);
  await p.reload(); await p.waitForSelector('#plan[data-ready="1"]');
  if (!(await p.locator('input[name=robot][value=pair]').isChecked())) throw new Error('config not restored');
  if (!(await p.locator('.plan-line input[type=checkbox]').first().isChecked()) || (await p.inputValue('#trk-0')) !== 'TEST123') throw new Error('local state not restored');
  if (offsite.length) throw new Error('off-site requests: ' + offsite.join(', '));
});
await check('plan so101 works without storage', '/plan/so101/', async p => {
  await planReady(p);
  await p.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); });
  await p.reload(); await p.waitForSelector('#plan[data-ready="1"]');
  await p.check('input[name=robot][value=pair]');
  await p.locator('.plan-line input[type=checkbox]').first().check();
});
for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  await check(`plan so101 axe ${vp.width}px`, '/plan/so101/', async p => {
    await p.setViewportSize(vp);
    await p.waitForSelector('#plan[data-ready="1"]');   // an aborted data.json fetch is not a page error
    await p.check('input[name=robot][value=pair]');
    await p.evaluate(() => document.querySelectorAll('.pc details').forEach(d => { d.open = true; }));
    await p.addScriptTag({ content: AXE });
    const r = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
    const bad = r.violations.filter(v => v.impact === 'critical' || v.impact === 'serious');
    if (bad.length) throw new Error('axe: ' + bad.map(v => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; '));
    if ((await p.evaluate(() => document.documentElement.scrollWidth)) > vp.width) throw new Error('horizontal scroll');
  });
}
// SVRN prices are read from the shops every week: the page must show the total of the live data, not a pinned number
const svrnTotal = (robot, module = 'flipper') => buildPlan(JSON.parse(fs.readFileSync('plan/svrn/data.json', 'utf8')), { robot, module, print: 'self' }).totals.landed_eur.join('–') + ' €';
await check('plan svrn: totals, module, part check, safety, notes, local state', '/plan/svrn/', async p => {
  const offsite = [];
  p.on('request', r => { const u = new URL(r.url()); if (u.origin !== new URL(BASE).origin && !IGNORE.test(r.url())) offsite.push(r.url()); });
  await p.waitForSelector('#plan[data-ready="1"]');
  if (!/hračka/.test(await p.locator('.pc-top .gs-warn').innerText())) throw new Error('safety note above the list');
  await p.click('.pc-top .gs-warn a');
  if (!(await p.locator('#plan-safety').isVisible())) throw new Error('the note does not open the full safety list');
  await p.evaluate(() => document.querySelectorAll('main details').forEach(d => { d.open = true; }));   // short layout: the rest is folded
  const total = async () => (await p.locator('[data-testid=plan-total-eur]').innerText()).trim();
  if (await total() !== svrnTotal('robot_only')) throw new Error('robot-only total ' + await total());
  if (!/^\d\d\.\d\d\.20\d\d$/.test(await p.locator('#stamp-date').innerText())) throw new Error('price stamp date');
  if (!/není\sto\shračka/.test(await p.locator('#safety-h').textContent())) throw new Error('not-a-toy heading');
  if ((await p.locator('#plan-safety li').count()) !== 6) throw new Error('safety items');
  if (!(await p.locator('#plan-safety [data-safety=lipo_shipping] a[href*="zasilkovna.cz"]').count())) throw new Error('LiPo shipping source');
  if (!(await p.locator('#plan-notes [data-note=esc_hv] a[href*="bristolbotbuilders"]').count())) throw new Error('HV note with source');
  if (!(await p.locator('#plan-notes [data-note=servo_bec]').count())) throw new Error('servo/BEC verify note');
  if (!/Malenki Nano HV/.test(await p.locator('#plan-groups').innerText())) throw new Error('HV controller line');
  // every SVRN listing had 0 reviews when checked: no empty "no reviews yet" lines
  if (/zatím žádné recenze/.test(await p.locator('#plan-groups').innerText())) throw new Error('empty review lines shown');
  await p.check('input[name=module][value=wedge]');
  if (await total() !== svrnTotal('robot_only', 'wedge')) throw new Error('wedge total ' + await total());
  if (await p.locator('#plan-notes [data-note=servo_bec]').count()) throw new Error('servo note shown for the wedge');
  await p.check('input[name=robot][value=starter]'); await p.check('input[name=module][value=flipper]');
  if (await total() !== svrnTotal('starter')) throw new Error('starter total ' + await total());
  if ((await p.locator('#plan-arrivals a[href*="printables.com/model/1272536"]').count()) < 4) throw new Error('arrivals → original guide');
  if (!/printables\.com/.test(await p.locator('[data-testid=plan-guide-link]').evaluate(a => a.href))) throw new Error('guide link');
  await p.selectOption('#chk-exp', 'esc');
  await p.fill('#chk-text', 'Malenki Nano 1-2S, 1.8A');
  await p.click('#chk-btn');
  if ((await p.locator('[data-testid=chk-verdict]').getAttribute('data-verdict')) !== 'mismatch') throw new Error('esc verdict');
  await p.selectOption('#chk-exp', 'servo');
  await p.fill('#chk-text', '<img src=x onerror=alert(1)> PTK 7462W servo 4.8-8.4V');
  await p.click('#chk-btn');
  if ((await p.locator('[data-testid=chk-verdict]').getAttribute('data-verdict')) !== 'match') throw new Error('servo verdict');
  if (await p.locator('#chk-out img').count()) throw new Error('checker output not escaped');
  await p.locator('.plan-line input[type=checkbox]').first().check();
  if (await p.locator('#plan-next').isVisible()) throw new Error('next step shown too early');
  await p.check('#arr-ctrl'); await p.check('#arr-motors'); await p.check('#arr-lipo');
  if (!(await p.locator('#plan-next').isVisible())) throw new Error('next step not shown');
  await p.reload(); await p.waitForSelector('#plan[data-ready="1"]');
  if (!(await p.locator('input[name=robot][value=starter]').isChecked()) || !(await p.locator('input[name=module][value=flipper]').isChecked())) throw new Error('config not restored');
  if (!(await p.locator('.plan-line input[type=checkbox]').first().isChecked())) throw new Error('local state not restored');
  if (offsite.length) throw new Error('off-site requests: ' + offsite.join(', '));
});
for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  await check(`plan svrn axe ${vp.width}px`, '/plan/svrn/', async p => {
    await p.setViewportSize(vp);
    await p.waitForSelector('#plan[data-ready="1"]');
    await p.check('input[name=robot][value=starter]');
    await p.addScriptTag({ content: AXE });
    const r = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
    const bad = r.violations.filter(v => v.impact === 'critical' || v.impact === 'serious');
    if (bad.length) throw new Error('axe: ' + bad.map(v => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; '));
    if ((await p.evaluate(() => document.documentElement.scrollWidth)) > vp.width) throw new Error('horizontal scroll');
  });
}
await check('kit svrn links the buying plan', '/sada/svrn/', async p => {
  if ((await p.locator('#plan-cta').getAttribute('href')) !== '../../plan/svrn/') throw new Error('kit plan link');
});
await check('kit so101 + home link the buying plan, waitlist stays', '/sada/so101/', async p => {
  if ((await p.locator('#plan-cta').getAttribute('href')) !== '../../plan/so101/') throw new Error('kit plan link');
  if (!(await p.locator('#predobjednavka form, #predobjednavka').count())) throw new Error('waitlist gone');
  // referral model: no configurator or tiers, "what you'll need" links the plan, the form is interest in a future kit
  if (await p.locator('#tiers').count() || await p.locator('#colors').isVisible()) throw new Error('kit configurator still offered');
  // CTA hierarchy: the buying plan is the primary button, the kit waitlist only a text link; parts list comes before the form
  if (!/btn-act/.test(await p.locator('#plan-cta').getAttribute('class')) || /btn/.test(await p.locator('#top-cta').getAttribute('class'))) throw new Error('CTA hierarchy');
  if (!(await p.evaluate(() => document.querySelector('#obsah').compareDocumentPosition(document.querySelector('#predobjednavka')) & 4))) throw new Error('what-you-need must come before the kit form');
  if ((await p.locator('#box-plan').getAttribute('href')) !== '../../plan/so101/') throw new Error('what-you-need → plan link');
  if (!/Co budete potřebovat/.test(await p.locator('#obsah summary').innerText()) || !/Dejte mi vědět/.test(await p.locator('#po-btn').innerText())) throw new Error('kit page copy');
  const home = await (await p.request.get(BASE + '/')).text();
  if (!/href="plan\/so101\/" data-cta="plan">Otevřít plán nákupu</.test(home) || /href="sada\/so101\/">Stránka SO-101</.test(home)) throw new Error('home step 03 links');
});
// pipeline block (Simulation · Purchase plan · Prices checked) on robots of different classes: an arm with its own S3 sim,
// a combat robot in the arena, an arm and a lab device, both in the shared engine
const PIPE = [['so101', 'S3', '../../sim/so101/'], ['svrn', 'arena', '../../sim/arena/?robot=svrn'], ['aira', 'S3', '../../sim/robot/?id=aira'], ['uc2', 'S3', '../../sim/robot/?id=uc2']];
for (const [id, lvl, simHref] of PIPE) await check(`kit ${id}: pipeline block (${lvl})`, `/sada/${id}/`, async p => {
  const b = p.locator('[data-testid="kit-pipeline"]');
  if ((await b.getAttribute('data-sim')) !== lvl) throw new Error('sim level: ' + await b.getAttribute('data-sim'));
  if ((await b.locator('dt').allInnerTexts()).join('|') !== (id === 'so101' ? 'Simulace|Plán nákupu|Sestavení|Ověření cen' : 'Simulace|Plán nákupu|Ověření cen')) throw new Error('rows');
  const sim = b.locator('[data-pipe="sim"]');
  if ((await sim.getAttribute('href')) !== simHref) throw new Error('sim link: ' + await sim.getAttribute('href'));
  if ((await b.locator('[data-pipe="plan"]').getAttribute('href')) !== `../../plan/${id}/`) throw new Error('plan link');
  if (!/\d\u00a0€/.test(await b.locator('[data-k="plan"] dd').innerText())) throw new Error('plan price');
  // the age of the oldest check is added in the browser; past the threshold the row says so
  const checked = await b.locator('[data-k="fresh"]').getAttribute('data-checked');
  const days = Math.floor((Date.now() - Date.parse(checked + 'T00:00:00Z')) / 864e5);
  if (!new RegExp(`nejstarší před ${days} (dnem|dny)`).test(await b.locator('.pipe-age').innerText())) throw new Error('age: ' + await b.locator('.pipe-age').innerText());
  if ((await b.locator('.pipe-stale').isVisible()) !== days > 30) throw new Error('stale note for ' + days + ' days');
  if (await b.locator('a[href]').evaluateAll(as => as.some(a => !a.href.startsWith(location.origin)))) throw new Error('external link in the block');
  for (const a of await b.locator('a[href]').evaluateAll(as => as.map(a => a.href))) if (!(await p.request.get(a.split('?')[0])).ok()) throw new Error('broken link ' + a);
});
await check('catalogue filter: with simulation', '/katalog/?typ=sim', async p => {
  await p.waitForSelector('#filters .filter[data-f="sim"][aria-pressed="true"]');
  const ids = await p.locator('#cards a.card').evaluateAll(as => as.map(a => (/sada\/([^/]+)\//.exec(a.getAttribute('href')) || [])[1]).filter(Boolean));
  const want = await p.evaluate(() => window.PR_ROBOTS.filter(r => r.sim).map(r => r.id));
  if (ids.join() !== want.join() || !ids.includes('aira') || !ids.includes('lekiwi') || !ids.includes('svrn')) throw new Error('sim cards: ' + ids.join(','));
  if (!(await p.locator('#cards a.card[data-showcase="origin"]').count())) throw new Error('origin showcase (has a sim) missing');
});
await check('legacy sada.html redirects', '/sada.html?r=svrn', async p => {
  await p.waitForURL(/\/sada\/svrn\/$/);
  await p.goto(BASE + '/sada.html'); await p.waitForURL(/\/katalog\/$/);
});

for (const id of ['so101', 'svrn', 'vert150', 'uc2', 'sidekick', 'poseidon', 'openflexure']) {
  await check('product ' + id, `/sada/${id}/`, async p => {
    await p.waitForSelector('h1');
    if (!(await p.locator('h1').first().innerText()).trim()) throw new Error('empty h1');
  });
}
// lab category (Laboratoř): its own filter, UC2 card, a kit page in the lab crumb without a simulation, no serious axe issues
await check('catalog lab filter', '/?typ=lab', async p => {
  await p.waitForURL(/\/katalog\/\?typ=lab/);
  await p.waitForSelector('#filters .filter[data-f="lab"][aria-pressed="true"]');
  const hrefs = await p.locator('#cards a.card').evaluateAll(as => as.map(a => a.getAttribute('href')));
  const LAB = /sada\/(uc2|sidekick|poseidon|openflexure)\/$/;
  if (!hrefs.length || !hrefs.every(h => LAB.test(h) || !/sada\//.test(h)) || !['uc2', 'sidekick', 'poseidon', 'openflexure'].every(id => hrefs.some(h => h.endsWith('sada/' + id + '/')))) throw new Error('lab cards: ' + hrefs.join(', '));
});
await check('kit uc2: lab crumb, model in the shared engine, axe', '/sada/uc2/', async p => {
  await p.waitForSelector('h1');
  if ((await p.locator('#crumb-cat').innerText()).trim() !== 'Laboratoř') throw new Error('crumb');
  if ((await p.locator('#sim-cta').getAttribute('href')) !== '../../sim/robot/?id=uc2') throw new Error('lab device links its model');
  await p.addScriptTag({ content: AXE });
  const r = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
  const bad = r.violations.filter(v => v.impact === 'critical' || v.impact === 'serious');
  if (bad.length) throw new Error('axe: ' + bad.map(v => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; '));
});
await check('kit openflexure: lab crumb, model in the shared engine, axe', '/sada/openflexure/', async p => {
  await p.waitForSelector('h1');
  if ((await p.locator('#crumb-cat').innerText()).trim() !== 'Laboratoř') throw new Error('crumb');
  if ((await p.locator('#sim-cta').getAttribute('href')) !== '../../sim/robot/?id=openflexure') throw new Error('lab device links its model');
  await p.addScriptTag({ content: AXE });
  const r = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
  const bad = r.violations.filter(v => v.impact === 'critical' || v.impact === 'serious');
  if (bad.length) throw new Error('axe: ' + bad.map(v => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; '));
});
await check('parol6 keeps the pneumatic-gripper warning', '/sada/parol6/', async p => {
  await p.waitForSelector('h1');
  if (!/stlačeným vzduchem/.test(await p.locator('body').textContent())) throw new Error('gripper warning missing');
});
// RC cars: product page, licence + battery safety visible, axe clean at phone width
for (const id of ['rc128', 'zcar2', 'lizard']) {
  await check(`product ${id}: safety note, axe 390px`, `/sada/${id}/`, async p => {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForSelector('h1');
    if (!/LiPo/.test(await p.locator('body').textContent())) throw new Error('battery safety note missing');
    if (id === 'lizard' && !/954\s?EUR/.test(await p.locator('body').textContent())) throw new Error('Lizard BOM cost missing');
    // tyres ("pneumatiky") must not trigger the compressed-air gripper warning
    if (/stlačeným vzduchem/.test(await p.locator('body').textContent())) throw new Error('false pneumatic-gripper warning');
    await p.addScriptTag({ content: AXE });
    const r = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
    const bad = r.violations.filter(v => v.impact === 'critical' || v.impact === 'serious');
    if (bad.length) throw new Error('axe: ' + bad.map(v => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; '));
    if ((await p.evaluate(() => document.documentElement.scrollWidth)) > 390) throw new Error('horizontal scroll');
  });
}

// content pages: schools + guides. Structured data matches the page, no prices, nav link from every header
const ldOf = html => [...html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map(m => JSON.parse(m[1]));
await check('pro-skoly: lesson, missions, FAQ, nav', '/pro-skoly/', async p => {
  const html = await (await p.request.get(BASE + '/pro-skoly/')).text();
  const faq = ldOf(html).find(l => l['@type'] === 'FAQPage');
  if (!faq || faq.mainEntity.length !== await p.locator('#faq details').count()) throw new Error('FAQPage JSON-LD does not match the visible questions');
  if (/"(offers|price|aggregateRating|review)"|\d\s?Kč/.test(html)) throw new Error('prices on the schools page');
  const missions = await p.locator('a[href*="sim/so101/?mise="]').evaluateAll(as => [...new Set(as.map(a => new URL(a.href).searchParams.get('mise')))]);
  for (const id of ['bowl', 'stack', 'sort', 'ball', 'trace', 'line', 'breakfast', 'tidy', 'workshop', 'lab']) if (!missions.includes(id)) throw new Error('mission link missing: ' + id);
  if (/trida=1/.test(html)) throw new Error('links a class mode that does not exist');
  if (!(await p.locator('.site-f a[href="../pro-skoly/"]').count())) throw new Error('footer: no Pro školy link');
  if (!(await p.locator('a[href="pro-skoly/pracovni-list/"], a[href$="/pracovni-list/"]').count())) throw new Error('no worksheet link');
});
await check('pro-skoly: pilot form validates and sends type=school', '/pro-skoly/', async p => {
  let sent = null;
  await p.route(/script\.google\.com|formspree/, r => { sent = JSON.parse(r.request().postData() || '{}'); r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  const f = p.locator('#pilot-form');
  await f.locator('[name=email]').fill('ucitel@example.cz');
  await f.locator('button[type=submit]').click();
  await p.waitForFunction(() => /školu nebo kroužek/.test(document.querySelector('#pilot-form .soft-msg').textContent));
  if (sent) throw new Error('sent without a school');
  await f.locator('[name=school]').fill('ZŠ Test'); await f.locator('[name=pupils]').fill('8. ročník, 20 žáků');
  await f.locator('button[type=submit]').click();
  await p.waitForFunction(() => /Děkujeme/.test(document.querySelector('#pilot-form').textContent), null, { timeout: 10000 });
  if (!sent || sent.type !== 'school' || sent.school !== 'ZŠ Test' || !/20 žáků/.test(sent.note)) throw new Error('payload ' + JSON.stringify(sent));
});
await check('worksheet prints without site chrome', '/pro-skoly/pracovni-list/', async p => {
  if ((await p.locator('.ws-box').count()) < 5) throw new Error('worksheet tasks missing');
  await p.emulateMedia({ media: 'print' });
  for (const sel of ['.site-h', '.site-f', '[data-print]']) if (await p.locator(sel).first().isVisible()) throw new Error(sel + ' visible in print');
});
for (const [path, nSrc] of [['/navody/', 0], ['/navody/so101-lerobot-prvni-kroky/', 3], ['/navody/bojovi-roboti-150-g/', 2], ['/navody/licence-open-source-hardwaru/', 4], ['/navody/so101-sestaveni/', 5], ['/navody/otto-sestaveni/', 6]]) {
  await check('guide ' + path, path, async p => {
    const html = await (await p.request.get(BASE + path)).text();
    if (!(await p.locator('h1').innerText()).trim()) throw new Error('empty h1');
    const lds = ldOf(html);
    if (nSrc && !lds.some(l => l['@type'] === 'Article' && l.datePublished)) throw new Error('Article JSON-LD missing');
    if (!lds.some(l => l['@type'] === 'BreadcrumbList')) throw new Error('BreadcrumbList missing');
    if ((await p.locator(':is(#zdroje, #sources) a[href^="https://"]').count()) < nSrc) throw new Error('too few cited sources');
    if (/Kassow|investor/i.test(html)) throw new Error('forbidden mention');
  });
}
// SO-101 build path: seven stages, each with a time estimate, a checklist and troubleshooting; no horizontal scroll at 360 px
await check('assembly guide: stages, estimates, 360 px', '/navody/so101-sestaveni/', async p => {
  await p.setViewportSize({ width: 360, height: 780 });
  for (let i = 0; i <= 6; i++) {
    const sec = p.locator('#e' + i);
    if (!/odhad/.test(await sec.locator('.stage-meta').textContent())) throw new Error(`stage ${i}: time not marked as an estimate`);
    if (i < 6 && !(await sec.locator('ul.chk li').count())) throw new Error(`stage ${i}: no checklist`);
    if (i < 6 && !(await sec.locator('.fix').count())) throw new Error(`stage ${i}: no troubleshooting`);
  }
  if (!(await p.locator('a[href$="sim/so101/nastaveni/"]').count())) throw new Error('no link to the setup wizard');
  if (!(await p.locator('a[href$="kontrolni-seznam/"]').count())) throw new Error('no link to the checklist');
  if ((await p.evaluate(() => document.documentElement.scrollWidth)) > 360) throw new Error('horizontal scroll at 360 px');
});
await check('bench checklist prints on one A4 page', '/navody/so101-sestaveni/kontrolni-seznam/', async p => {
  if ((await p.locator('.ws-box ul.chk').count()) < 6) throw new Error('checklist blocks missing');
  await p.emulateMedia({ media: 'print' });
  for (const sel of ['.site-h', '.site-f', '[data-print]']) if (await p.locator(sel).first().isVisible()) throw new Error(sel + ' visible in print');
  const pdf = await p.pdf({ format: 'A4', margin: { top: '14mm', bottom: '14mm', left: '14mm', right: '14mm' }, preferCSSPageSize: true });
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  if (pages !== 1) throw new Error('checklist prints on ' + pages + ' pages');
});
// forge demo: guide draft and /lab/ replay are noindex, not in the sitemap, not linked from public pages
await check('forge flashlight draft: noindex, labelled, unlinked', '/navody/so101-baterka/', async p => {
  if ((await p.locator('meta[name="robots"]').getAttribute('content')) !== 'noindex,nofollow') throw new Error('not noindex');
  const txt = await p.locator('main').innerText();
  if (!/komunitní\s+návrh\s+–\s+ověřeno\s+pouze\s+v\s+simulaci/i.test(txt)) throw new Error('missing simulation-only label');
  if (!/ověřit\s+na\s+tisku/.test(txt)) throw new Error('missing "ověřit na tisku"');
  const imgs = await p.locator('main figure img').evaluateAll((els) => els.map((e) => e.complete && e.naturalWidth > 0 ? 1 : 0));
  await p.evaluate(() => Promise.all([...document.images].map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}); })));
  const ok = await p.locator('main figure img').evaluateAll((els) => els.filter((e) => e.naturalWidth > 0).length);
  if (imgs.length < 5 || ok < 5) throw new Error(`renders missing (${ok}/${imgs.length})`);
  const sm = await (await p.request.get(BASE + '/sitemap.xml')).text();
  if (/so101-baterka|so101-flashlight|\/lab\//.test(sm)) throw new Error('forge draft in the sitemap');
  for (const path of ['/', '/navody/', '/navody/so101-sestaveni/', '/sada/so101/', '/en/', '/en/guides/'])
    if (/so101-baterka|so101-flashlight|href="[^"]*lab\//.test(await (await p.request.get(BASE + path)).text())) throw new Error('forge draft linked from ' + path);
  await p.setViewportSize({ width: 360, height: 740 });
  if ((await p.evaluate(() => document.documentElement.scrollWidth)) > 360) throw new Error('horizontal scroll at 360 px');
});
await check('forge lab replay', '/lab/', async p => {
  if ((await p.locator('meta[name="robots"]').getAttribute('content')) !== 'noindex,nofollow') throw new Error('not noindex');
  await p.locator('#fast').check();
  await p.locator('#play').click();
  await p.waitForFunction(() => window.__lab && window.__lab.done, null, { timeout: 20000 });
  const st = await p.locator('.step').evaluateAll((els) => els.map((e) => e.dataset.s));
  if (st.length !== 7 || st.some((s) => !['ok', 'warn', 'skipped'].includes(s))) throw new Error('steps: ' + st.join(','));
  if ((await p.locator('.shots img').count()) < 5) throw new Error('render thumbnails missing');
});
// forge lab live panel against a MOCKED api (no server, no LLM): token only in the Authorization header, never in a URL;
// SSE progress, CAD attempts, cost so far, downloads; the "AI draft, simulation only" label is shown
await check('forge lab live (mocked api)', '/lab/', async p => {
  const TOKEN = 'pr_forge_smoke_token_0123456789abcdef';
  const ID = 'ab'.repeat(16);
  const seen = [];
  const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) });
  const steps = [['parse', 'Parse request', 'Rozbor zadání'], ['mount', 'Pick mount point', 'Výběr místa uchycení'], ['cad', 'CAD in sandbox', 'CAD v sandboxu'],
    ['checks', 'Checks (simulation)', 'Kontroly (simulace)'], ['parts', 'Parts and power', 'Díly a napájení'], ['render', 'Renders', 'Vizualizace'], ['guide', 'Guide draft', 'Koncept návodu']]
    .map(([id, title, title_cs]) => ({ id, title, title_cs }));
  let seq = 0;
  const ev = (o, usd) => `id: ${++seq}\nevent: forge\ndata: ${JSON.stringify({ seq, ...o, cost: { cost_usd: usd, tokens: seq * 1000 } })}\n\n`;
  let sse = ev({ type: 'start', steps }, 0);
  for (const [id, st, sum] of [['parse', 'ok', 'robot so101'], ['mount', 'ok', '3 mount points'], ['cad', 'warn', 'cad-01: failed at policy'], ['cad', 'ok', 'cad-02: 33×12×20 mm'],
    ['checks', 'warn', 'cad-02 on gripper_cam_face'], ['parts', 'ok', '1 component'], ['render', 'ok', 'render spec written'], ['guide', 'ok', 'draft guide CZ + EN']]) {
    sse += ev({ type: 'step', step: id, status: 'running' }, seq * 0.01) + ev({ type: 'step', step: id, status: st, summary: sum }, seq * 0.01);
  }
  sse += ev({ type: 'end', status: 'done', message: 'finished', artifacts: ['bundle.zip', 'part.stl'] }, 0.42);
  await p.route('https://api.printedrobotics.cz/**', async (route) => {
    const r = route.request(), u = new URL(r.url());
    seen.push({ url: r.url(), method: r.method(), auth: r.headers()['authorization'] || '' });
    if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST' } });
    if (u.pathname === '/forge/me') return json(route, { label: 'smoke', jobs_today: 0, jobs_per_day: 5, active: null, spent_today_usd: 0, daily_usd: 5 });
    if (u.pathname === '/forge/jobs' && r.method() === 'POST') {
      const b = JSON.parse(r.postData() || '{}');
      if (!/baterk/.test(b.request) || b.lang !== 'cs') return json(route, { error: 'request' }, 400);
      return json(route, { id: ID, status: 'queued' }, 202);
    }
    if (u.pathname === `/forge/jobs/${ID}/events`) return route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'text/event-stream' }, body: sse });
    if (u.pathname === `/forge/jobs/${ID}/artifacts`) return json(route, { id: ID, artifacts: ['bundle.zip', 'checks.json', 'part.step', 'part.stl'] });
    if (u.pathname === `/forge/jobs/${ID}/artifacts/bundle.zip`) return route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/zip' }, body: 'PK' });
    return json(route, { error: 'not_found' }, 404);
  });
  if (!/návrh AI, ověřeno pouze v simulaci/.test(await p.locator('main').innerText())) throw new Error('missing AI/simulation label');
  await p.fill('#tok', TOKEN);
  await p.click('#tok-save');
  await p.waitForSelector('#jobform:not([hidden])');
  await p.fill('#prompt', 'SO-101 s baterkou na chapadle');
  await p.click('#go');
  await p.waitForFunction(() => window.__forgeLive && window.__forgeLive.ended, null, { timeout: 15000 });
  const st = await p.locator('#lsteps .lstep').evaluateAll((els) => els.map((e) => e.dataset.s));
  if (st.join(',') !== 'ok,ok,ok,warn,ok,ok,ok') throw new Error('live steps: ' + st.join(','));
  if (!/CAD pokusy: 2/.test(await p.locator('#cad-n').innerText())) throw new Error('CAD attempts not counted');
  if (!/\$0\.42/.test(await p.locator('#cost').innerText())) throw new Error('cost so far not shown');
  await p.waitForSelector('#arts button.main');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#arts button.main')]);
  if (dl.suggestedFilename() !== 'bundle.zip') throw new Error('bundle download name ' + dl.suggestedFilename());
  if (seen.some((x) => x.url.includes(TOKEN))) throw new Error('token in a URL');
  if (seen.filter((x) => x.method !== 'OPTIONS').some((x) => x.auth !== 'Bearer ' + TOKEN)) throw new Error('api call without the token header');
  if (!seen.some((x) => x.url.endsWith('/events') && x.auth === 'Bearer ' + TOKEN)) throw new Error('SSE without the token header');
  if ((await p.locator('.step').count()) !== 7) throw new Error('replay disturbed by the live panel');
});
// build log template: draft, noindex, not in the sitemap and not linked from any page
await check('build log draft: noindex, unlinked', '/stavba/so101/', async p => {
  if ((await p.locator('meta[name="robots"]').getAttribute('content')) !== 'noindex,nofollow') throw new Error('not noindex');
  if ((await p.locator('article.log-entry').count()) < 7) throw new Error('log entries missing');
  if (/TODO/.test(await p.locator('body').innerText())) throw new Error('visible TODO');
  const sm = await (await p.request.get(BASE + '/sitemap.xml')).text();
  if (/stavba\/|en\/build\//.test(sm)) throw new Error('build log in the sitemap');
  for (const path of ['/', '/navody/', '/navody/so101-sestaveni/', '/sada/so101/', '/en/guides/so101-assembly/'])
    if (/stavba\/so101|en\/build\/so101/.test(await (await p.request.get(BASE + path)).text())) throw new Error('build log linked from ' + path);
});
await check('home footer links the schools page', '/', async p => {
  const a = p.locator('.site-f a[href="pro-skoly/"]');
  if (!(await a.count())) throw new Error('no Pro školy in the home footer');
});

await check('sim so101', '/sim/so101/?test=1', async p => {
  await p.waitForFunction(() => window.__sim, null, { timeout: 90000 });
  const err = await p.evaluate(() => window.__sim.error);
  if (err) throw new Error('sim error: ' + err);
  await p.waitForFunction(() => window.__sim.ready, null, { timeout: 90000 });
  // "Připojit AI": page API + entry button (the relay connects only when the panel is opened)
  if (!(await p.evaluate(() => !!window.so101 && window.so101.version === 1))) throw new Error('window.so101 missing');
  if ((await p.locator('#ai-open').count()) !== 1) throw new Error('"Připojit AI" button missing');
  // every stage toolbar button has an accessible name (the visible labels are hidden on phones)
  const unnamed = await p.evaluate(() => [...document.querySelectorAll('.ux-tb')].filter((b) => !(b.getAttribute('aria-label') || '').trim()).map((b) => b.id));
  if (unnamed.length) throw new Error('toolbar buttons without aria-label: ' + unnamed.join(', '));
  // the panel's lazy import chain resolves on a static host serving the repo root (GitHub Pages):
  // src/agent/panel.js -> /backend/bridge-client/agent-bridge.js -> schemas.js, validate.js (no relay connection)
  const mods = await p.evaluate(async () => {
    const panel = await import('/sim/so101/src/agent/panel.js');
    const bridge = await import('/backend/bridge-client/agent-bridge.js');
    return [typeof panel.mountAgentPanel, typeof bridge.createAgentBridge, panel.RELAY_URL];
  });
  if (mods[0] !== 'function' || mods[1] !== 'function' || mods[2] !== 'wss://relay.printedrobotics.cz/tab') throw new Error('AI panel imports: ' + mods.join(', '));
});

await check('sim so101 ?real=1 has no AI panel', '/sim/so101/?test=1&real=1', async p => {
  await p.waitForFunction(() => window.__sim && (window.__sim.ready || window.__sim.error), null, { timeout: 90000 });
  if (await p.evaluate(() => !!window.so101 || !!document.getElementById('ai-open'))) throw new Error('AI panel / window.so101 present with ?real=1');
});

await check('arena svrn', '/sim/arena/?robot=svrn', async p => {
  await p.waitForSelector('#pick > *', { timeout: 60000 });
  await p.waitForSelector('#maps > *', { timeout: 60000 });
  if ((await p.locator('#pick > *').count()) < 2) throw new Error('robot menu not rendered');
});

// PR-Bench leaderboard draft: noindex, unlinked, renders the results JSON, mock data labelled, axe clean
for (const vp of [{ width: 360, height: 780 }, { width: 1440, height: 900 }]) {
  await check(`bench leaderboard draft ${vp.width}px`, '/bench/', async p => {
    await p.setViewportSize(vp);
    if ((await p.locator('meta[name="robots"]').getAttribute('content')) !== 'noindex,nofollow') throw new Error('not noindex');
    await p.waitForSelector('#prb-table tbody th code');
    const rows = await p.locator('#prb-table tbody tr').count();
    if (rows < 3) throw new Error('leaderboard rows: ' + rows);
    const first = await p.locator('#prb-table tbody tr').first().locator('td').allInnerTexts();
    if (!/^\d+\/\d+ \(\d+ %\)$/.test(first[1]) || !/\$|US/.test(first[2])) throw new Error('row cells: ' + first.join(' | '));
    if (!(await p.locator('#prb-mock').isVisible()) || !/ukázková\s+data\s+–\s+mock/i.test(await p.locator('#prb-mock').innerText())) throw new Error('mock data not labelled');
    if (!/github\.com\/artigrib\/prlanding\/blob\/main\/bench\/SPEC\.md/.test(await p.locator('#metodika a').first().getAttribute('href'))) throw new Error('methodology link');
    if (vp.width === 1440) {
      const sm = await (await p.request.get(BASE + '/sitemap.xml')).text();
      if (/\/bench\//.test(sm)) throw new Error('bench draft in the sitemap');
      for (const path of ['/', '/navody/', '/sim/so101/', '/en/'])
        if (/href="[^"]*bench\/"/.test(await (await p.request.get(BASE + path)).text())) throw new Error('bench draft linked from ' + path);
    }
    await p.addScriptTag({ content: AXE });
    const r = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
    const bad = r.violations.filter(v => v.impact === 'critical' || v.impact === 'serious');
    if (bad.length) throw new Error('axe: ' + bad.map(v => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; '));
    if ((await p.evaluate(() => document.documentElement.scrollWidth)) > vp.width) throw new Error('horizontal scroll');
  });
}

// ROBOTO ORIGIN showcase sim (published): loads with the policy, indexable, in the sitemap, linked from the catalogue
// card and the news list, honest notes, axe clean, no horizontal scroll
for (const vp of [{ width: 360, height: 780 }, { width: 1440, height: 900 }]) {
  await check(`origin sim ${vp.width}px`, '/sim/origin/?test=1', async p => {
    await p.setViewportSize(vp);
    await p.waitForFunction(() => window.__origin && (window.__origin.ready || window.__origin.error), null, { timeout: 90000 });
    if (await p.evaluate(() => window.__origin.error)) throw new Error('sim error');
    if (!(await p.evaluate(() => window.__origin.policy))) throw new Error('walking policy did not load');
    if ((await p.locator('meta[name="robots"]').getAttribute('content')) !== 'index,follow') throw new Error('not indexable');
    if (!/origin_poster\.jpg$/.test(await p.locator('meta[property="og:image"]').getAttribute('content'))) throw new Error('og:image');
    if ((await p.locator('#joints input[type=range]').count()) !== 23) throw new Error('joint sliders');
    const panel = (await p.locator('.panel').innerText()).replace(/\s+/g, ' ');
    for (const t of ['neprodáváme', 'S RoboParty nejsme nijak spojeni', 'Fyzika je přibližná', 'natrénovala a zveřejnila RoboParty', 'grafickou kartou'])
      if (!panel.includes(t)) throw new Error('honest note missing: ' + t);
    // simplified mode is offered on slow devices; the toggle itself must work
    if (await p.evaluate(() => window.__origin.slow()) && !(await p.locator('#simple').isVisible())) throw new Error('slow device but no simplified-mode toggle');
    if (!(await p.evaluate(() => window.__origin.simple(true)))) throw new Error('simplified mode');
    await p.evaluate(() => window.__origin.simple(false));
    await p.addScriptTag({ content: AXE });
    const r = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
    const bad = r.violations.filter(v => v.impact === 'critical' || v.impact === 'serious');
    if (bad.length) throw new Error('axe: ' + bad.map(v => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; '));
    if ((await p.evaluate(() => document.documentElement.scrollWidth)) > vp.width) throw new Error('horizontal scroll');
    if (vp.width > 400) {
      const sm = await (await p.request.get(BASE + '/sitemap.xml')).text();
      if (!/sim\/origin\//.test(sm) || !/en\/sim\/origin\//.test(sm)) throw new Error('origin sim not in the sitemap');
      const home = await (await p.request.get(BASE + '/')).text(), news = await (await p.request.get(BASE + '/novinky/')).text();
      const cat = await (await p.request.get(BASE + '/katalog/')).text();
      if (!/<a class="card card-show" href="\.\.\/sim\/origin\/"[\s\S]*?Nejsme s RoboParty spojeni[\s\S]*?Vyzkoušet v simulaci/.test(cat)) throw new Error('catalogue showcase card');
      if (!/<li><time datetime="2026-10-30">[^<]*<\/time><span><b>Humanoid ROBOTO ORIGIN v prohlížeči<\/b>[\s\S]*?<a href="\.\.\/sim\/origin\/">/.test(news)) throw new Error('news item');
      if (/sada\/origin|predobjednavka[^"]*origin/.test(home)) throw new Error('buy path for the showcase');
    }
  });
}

// ROBOTO ORIGIN on phones: drive sticks sit on the canvas in the first screen (portrait + landscape) and drive the robot
for (const vp of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  await check(`origin touch sticks ${vp.width}x${vp.height}`, '/sim/origin/?test=1', async p => {
    await p.setViewportSize(vp);
    await p.waitForFunction(() => window.__origin && (window.__origin.ready || window.__origin.error), null, { timeout: 90000 });
    await p.evaluate(() => window.__origin.pause(true));
    for (const id of ['#tpad-move', '#tpad-turn', '#t-standup']) {
      const b = await p.locator(id).boundingBox();
      if (!b || b.y < 0 || b.y + b.height > vp.height || b.x < 0 || b.x + b.width > vp.width) throw new Error(id + ' not in the first screen: ' + JSON.stringify(b));
    }
    if (await p.locator('#pad').isVisible()) throw new Error('panel joystick still shown on a phone');
    if ((await p.evaluate(() => window.scrollY)) !== 0) throw new Error('page scrolled');
    const drag = (sel, dx, dy, type) => p.evaluate(([sel, dx, dy, type]) => {
      const el = document.querySelector(sel), r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const ev = (t, x, y) => el.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true }));
      if (type !== 'up') { ev('pointerdown', cx, cy); ev('pointermove', cx + dx, cy + dy); } else ev('pointerup', cx, cy);
    }, [sel, dx, dy, type]);
    await drag('#tpad-move', 0, -60);                       // stick up = walk forward
    await p.evaluate(() => window.__origin.advance(1));
    let c = (await p.evaluate(() => window.__origin.state())).cmd;
    if (!(c.vx > 0.3)) throw new Error('forward stick did not command vx: ' + JSON.stringify(c));
    await drag('#tpad-move', 0, 0, 'up');
    await drag('#tpad-turn', -70, 0);                       // turn control left = turn left (+yaw)
    await p.evaluate(() => window.__origin.advance(1));
    c = (await p.evaluate(() => window.__origin.state())).cmd;
    if (!(c.yaw > 0.4) || Math.abs(c.vx) > 0.05) throw new Error('turn control: ' + JSON.stringify(c));
    await drag('#tpad-turn', 0, 0, 'up');
    await p.evaluate(() => window.__origin.advance(1));
    c = (await p.evaluate(() => window.__origin.state())).cmd;
    if (Math.abs(c.yaw) > 0.05) throw new Error('release did not stop: ' + JSON.stringify(c));
    // the canvas outside the sticks still orbits (the sticks do not cover it)
    const hit = await p.evaluate(() => { const r = document.getElementById('c').getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).id; });
    if (hit !== 'c') throw new Error('canvas centre covered by ' + hit);
    const pc = await p.locator('#tpad-move').evaluate(e => getComputedStyle(e).touchAction);
    if (pc !== 'none') throw new Error('stick touch-action ' + pc);
    await p.addScriptTag({ content: AXE });
    const r = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
    const bad = r.violations.filter(v => v.impact === 'critical' || v.impact === 'serious');
    if (bad.length) throw new Error('axe: ' + bad.map(v => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; '));
    if ((await p.evaluate(() => document.documentElement.scrollWidth)) > vp.width) throw new Error('horizontal scroll');
  });
}
// desktop: no touch overlay, the panel joystick stays
await check('origin desktop keeps the panel joystick', '/sim/origin/?test=1', async p => {
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.waitForFunction(() => window.__origin && (window.__origin.ready || window.__origin.error), null, { timeout: 90000 });
  if (await p.locator('#tpad-move').isVisible()) throw new Error('touch overlay on desktop');
  if (!(await p.locator('#pad').isVisible())) throw new Error('panel joystick missing');
});

// registry of open projects: static list (works without JS), rights badges honest, filters, catalogue links, axe
await check('registry static list (no JS needed)', '/katalog/rejstrik/', async p => {
  const html = await (await p.request.get(BASE + '/katalog/rejstrik/')).text();
  const data = JSON.parse(fs.readFileSync(new URL('../data/registry/projects.json', import.meta.url), 'utf8'));
  const n = (html.match(/<li class="reg-i/g) || []).length;
  if (n !== data.length) throw new Error(`static list has ${n} of ${data.length} projects`);
  // unknown rights: "Licence neověřena" badge, or (all details unverified) only "Údaje neověřeny"; never a licensed badge
  const unknown = [...html.matchAll(/<li class="reg-i[^"]*"[^>]*data-rights="unknown"[\s\S]*?<\/li>/g)].map(m => m[0]);
  if (unknown.length !== data.filter(r => r.rights_class === 'unknown').length || unknown.some(x => !x.includes('>Licence neověřena</span>') && !x.includes('>Údaje neověřeny</span>'))) throw new Error('unknown licence not labelled "Licence neověřena"');
  const ext = [...html.matchAll(/<a href="(https?:[^"]+)"([^>]*)>/g)].filter(m => !/rel="noopener"/.test(m[2]));
  if (ext.length) throw new Error('external link without rel=noopener: ' + ext[0][1]);
  if (/<li class="reg-i"[\s\S]*?<img/.test(html.split('<ol class="reg-l"')[1] || '')) throw new Error('image in the registry list');
  if (!/<form class="reg-f" id="reg-f" hidden/.test(html)) throw new Error('filter form should start hidden');
  // every entry carries its field of use; the gaps section is static
  if ((html.match(/<li class="reg-i[^"]*"[^>]* data-disc="(bio|chem|phys|agro|desk|robotics)"/g) || []).length !== data.length) throw new Error('data-disc missing');
  if (!/id="p-electropen"[\s\S]*?<p class="reg-hz">Pozor: vysoké napětí — jen pod dohledem dospělého\.<\/p>/.test(html)) throw new Error('hazard line missing');
  if (!/<h2 id="mista-h">Bílá místa<\/h2>/.test(html) || (html.match(/<dl class="doc-lic reg-gaps">/g) || []).length !== 1) throw new Error('gaps section missing');
});
for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  await check(`registry filters + axe ${vp.width}px`, '/katalog/rejstrik/', async p => {
    await p.setViewportSize(vp);
    const offsite = [];
    p.on('request', r => { const u = new URL(r.url()); if (u.origin !== new URL(BASE).origin && !IGNORE.test(r.url())) offsite.push(r.url()); });
    await p.waitForSelector('#reg-f:not([hidden])');
    const total = await p.locator('.reg-i').count();
    await p.selectOption('#reg-f select[name=cat]', 'arm');
    const cats = await p.locator('.reg-i:visible').evaluateAll(els => els.map(e => e.dataset.cat));
    if (!cats.length || cats.some(c => c !== 'arm')) throw new Error('category filter');
    await p.selectOption('#reg-f select[name=cat]', 'wheeled/rc-car');
    const subs = await p.locator('.reg-i:visible').evaluateAll(els => els.map(e => e.dataset.cat + '/' + e.dataset.sub));
    if (!subs.length || subs.some(c => c !== 'wheeled/rc-car')) throw new Error('subcategory filter');
    await p.selectOption('#reg-f select[name=cat]', '');
    // field of use: "bio" = all life-science devices, "bio/centrifuge" = one equipment type, "robotics" = records without a field
    for (const [v, want] of [['bio', d => d.disc === 'bio'], ['bio/centrifuge', d => d.disc === 'bio' && d.sub === 'centrifuge'], ['robotics', d => d.disc === 'robotics'], ['desk', d => d.disc === 'desk']]) {
      await p.selectOption('#reg-f select[name=disc]', v);
      const ds = await p.locator('.reg-i:visible').evaluateAll(els => els.map(e => ({ disc: e.dataset.disc, sub: e.dataset.sub })));
      if (!ds.length || !ds.every(want)) throw new Error('discipline filter ' + v);
    }
    if (!/[?&]disc=desk\b/.test(p.url())) throw new Error('discipline filter not kept in the URL');
    if (!(await p.locator('.reg-i:visible .reg-h .mono').first().innerText()).startsWith('Stůl · ')) throw new Error('discipline label in the entry');
    await p.selectOption('#reg-f select[name=disc]', '');
    if (!(await p.locator('#mista-h').isVisible()) || (await p.locator('.reg-gaps > div').count()) !== 5) throw new Error('gaps section');
    await p.fill('#reg-f input[name=q]', 'lekiwi');
    await p.waitForFunction(() => document.querySelectorAll('.reg-i:not([hidden])').length < 10);
    if (!(await p.locator('#p-lekiwi').isVisible())) throw new Error('search');
    await p.fill('#reg-f input[name=q]', 'zzzz-no-such');
    await p.waitForSelector('#reg-none:not([hidden])');
    await p.fill('#reg-f input[name=q]', '');
    await p.selectOption('#reg-f select[name=fit]', 'school');
    const sch = await p.locator('.reg-i:visible').evaluateAll(els => els.map(e => +e.dataset.school));
    if (!sch.length || sch.some(v => v < 4)) throw new Error('school fit filter');
    await p.selectOption('#reg-f select[name=fit]', '');
    await p.selectOption('#reg-f select[name=sort]', 'last');
    const last = await p.locator('.reg-i').evaluateAll(els => els.map(e => e.dataset.last));
    if (last.some((v, i) => i && v > last[i - 1])) throw new Error('sort by last activity');
    if ((await p.locator('.reg-i:visible').count()) !== total) throw new Error('filters not cleared');
    const kit = await p.locator('#p-so-arm100-101 a.reg-kit').getAttribute('href');
    if (new URL(kit, p.url()).pathname !== '/sada/so101/') throw new Error('catalogue link ' + kit);
    await p.addScriptTag({ content: AXE });
    const r = await p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
    const bad = r.violations.filter(v => v.impact === 'critical' || v.impact === 'serious');
    if (bad.length) throw new Error('axe: ' + bad.map(v => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`).join('; '));
    if ((await p.evaluate(() => document.documentElement.scrollWidth)) > vp.width) throw new Error('horizontal scroll');
    if (offsite.length) throw new Error('off-site requests: ' + offsite.join(', '));
  });
}
await check('catalogue links the registry and the registry links katalog/', '/katalog/', async p => {
  const h = await p.locator('a[data-cta="registry"]').getAttribute('href');
  if (new URL(h, p.url()).pathname !== '/katalog/rejstrik/') throw new Error('registry link ' + h);
  const n = JSON.parse(fs.readFileSync(new URL('../data/registry/projects.json', import.meta.url), 'utf8')).length;
  const t = (await p.locator('a[data-cta="registry"]').textContent()).replace(/\s+/g, ' ').trim();
  if (t !== `Všech ${n} tisknutelných projektů v rejstříku →`) throw new Error('registry link text: ' + t);
  const html = await (await p.request.get(BASE + '/katalog/rejstrik/')).text();
  if (!/<a href="\.\.\/\.\.\/katalog\/">/.test(html)) throw new Error('no link back to katalog/');
  const sm = await (await p.request.get(BASE + '/sitemap.xml')).text();
  if (!sm.includes('<loc>https://printedrobotics.cz/katalog/rejstrik/</loc>') || !sm.includes('<loc>https://printedrobotics.cz/en/catalogue/registry/</loc>')) throw new Error('registry not in the sitemap');
});

await browser.close();
process.exit(failed ? 1 : 0);
