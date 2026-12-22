// Browser smoke of the shared engine: /sim/robot/?id=<id> for every model of sim/models/ (Chromium, software GL).
//   node tests/sim-robot-e2e.cjs [screenshot-dir]
// Serves the repo root with python3 -m http.server on a free port. Time is advanced through window.__sim.advance
// (?test=1), so results do not depend on the frame rate.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const net = require('net');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'sim-robot');
fs.mkdirSync(OUT, { recursive: true });
const IDS = JSON.parse(fs.readFileSync(path.join(ROOT, 'sim/models/index.json'), 'utf8')).models;
let fails = 0;
const ok = (c, msg) => { console.log((c ? 'ok   ' : 'FAIL ') + msg); if (!c) fails++; };
const freePort = () => new Promise((r) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

(async () => {
  const port = await freePort();
  const srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}/sim/robot/`;
  for (let i = 0; i < 50; i++) { try { await fetch(base); break; } catch (e) { await new Promise((r) => setTimeout(r, 200)); } }
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const open = async (q, vp = { width: 1280, height: 800 }) => {
      const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
      page.errs = [];
      page.on('pageerror', (e) => page.errs.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) page.errs.push(m.text()); });
      await page.goto(base + q);
      await page.waitForFunction(() => window.__sim && (window.__sim.ready || window.__sim.error), null, { timeout: 180000 });
      return page;
    };

    // no id: the model list
    let page = await open('');
    ok(await page.locator('#list-ul a').count() === IDS.length, 'no id: list shows every model');
    await page.close();
    page = await open('?id=nope&lang=en');
    ok(await page.locator('#list').isVisible() && (await page.textContent('#robot-h')) === 'Model not found', 'unknown id: "Model not found" + list');
    await page.close();

    for (const id of IDS) {
      for (const lang of ['cs', 'en']) {
        page = await open(`?id=${id}&test=1&lang=${lang}`);
        const err = await page.evaluate(() => window.__sim.error);
        ok(!err, `${id} ${lang}: loads (${err || 'no error'})`);
        if (err) { await page.close(); continue; }
        const st = await page.evaluate(() => window.__sim.state());
        ok(st.geoms > 0, `${id} ${lang}: ${st.geoms} geoms drawn`);
        const visual = JSON.parse(fs.readFileSync(path.join(ROOT, `sim/models/${id}/meta.json`), 'utf8')).render?.visual;
        ok(!visual || st.detailed === st.geoms, `${id} ${lang}: detailed meshes drawn, not the physics ones (${visual ? st.detailed : 'none'})`);
        ok((await page.locator('.jrow').count()) === st.joints.length, `${id} ${lang}: one slider per joint (${st.joints.length})`);
        ok(await page.evaluate((l) => document.documentElement.lang === l && !!document.querySelector('#kit[href*="' + (l === 'en' ? 'en/kit/' : 'sada/') + '"]'), lang), `${id} ${lang}: page language and kit link`);
        if (lang === 'en') { await page.close(); continue; }

        let s = st;
        if (st.joints.length) {
          // slider -> target -> joint moves
          const s0 = st.joints[0];
          const goal = s0.lo + 0.7 * (s0.hi - s0.lo);
          await page.locator('.jrow input').first().evaluate((el, v) => { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); }, goal);
          await page.evaluate(() => window.__sim.advance(2));
          s = await page.evaluate(() => window.__sim.state());
          ok(Math.abs(s.joints[0].q - goal) < 0.08 * (s0.hi - s0.lo), `${id}: slider moves ${s0.name} to ${goal.toFixed(2)} (got ${s.joints[0].q.toFixed(2)})`);
          ok(!st.physics || s.time > st.time, `${id}: physics clock runs at ${st.level}`);

          // keyboard: a picked joint takes the arrows (key 2; hands use the numbers for fingers, there ↓ picks)
          const k = s.joints.length > 1 ? 1 : 0;
          await page.locator('#c').click({ position: { x: 20, y: 20 } });
          if (s.mode === 'hand') for (let n = 0; n <= k; n++) await page.keyboard.press('ArrowDown'); else await page.keyboard.press(k ? 'Digit2' : 'Digit1');
          const t1 = s.joints[k].target;
          await page.keyboard.down('ArrowRight');
          await page.evaluate(() => window.__sim.advance(0.5));
          await page.keyboard.up('ArrowRight');
          s = await page.evaluate(() => window.__sim.state());
          ok(s.joints[k].target > t1 || s.joints[k].target === s.joints[k].hi, `${id}: arrow keys move joint ${k + 1} (${t1.toFixed(2)} -> ${s.joints[k].target.toFixed(2)})`);
          ok(await page.locator('.ctl-joint').isVisible(), `${id}: the picked joint has its bar over the scene`);
          ok(await page.locator('.jrow').nth(k).evaluate((el) => el.classList.contains('sel')), `${id}: selected joint is highlighted`);
          await page.keyboard.press('Escape');
        }

        // a mobile robot: W drives it, the camera follows (orbit target moves with the root body)
        if (s.drive && s.root) {
          const r0 = s.root, c0 = s.camTarget;
          await page.locator('#c').click({ position: { x: 20, y: 20 } });
          await page.keyboard.down('w');
          await page.evaluate(() => window.__sim.advance(2));
          await page.keyboard.up('w');
          await page.evaluate(() => window.__sim.advance(0.05));
          s = await page.evaluate(() => window.__sim.state());
          const moved = Math.hypot(s.root[0] - r0[0], s.root[1] - r0[1]);
          ok(moved > 0.05, `${id}: W drives the robot (${moved.toFixed(3)} m)`);
          const cam = Math.hypot(s.camTarget[0] - c0[0], s.camTarget[2] - c0[2]);
          ok(Math.abs(cam - moved) < 0.02, `${id}: camera follows (${cam.toFixed(3)} m)`);
          ok(s.drive.fwd === 0, `${id}: releasing W stops the drive command`);
          if (s.drive.omni) {                  // a holonomic base: Q strafes
            const r1 = s.root;
            await page.keyboard.down('q');
            await page.evaluate(() => window.__sim.advance(2));
            await page.keyboard.up('q');
            await page.evaluate(() => window.__sim.advance(0.05));
            s = await page.evaluate(() => window.__sim.state());
            const side = Math.hypot(s.root[0] - r1[0], s.root[1] - r1[1]);
            ok(side > 0.05 && s.drive.strafe === 0, `${id}: Q strafes the base (${side.toFixed(3)} m)`);
          }
        }

        // demo motion stays in range and stable; home stops it (no panel joints: the demo button is hidden)
        if (st.joints.length) {
          await page.click('#b-play');
          await page.evaluate(() => window.__sim.advance(4));
          s = await page.evaluate(() => window.__sim.state());
          ok(s.resets === 0 && s.joints.every((j) => j.q >= j.lo - 0.05 && j.q <= j.hi + 0.05), `${id}: demo motion stable and within limits`);
          await page.click('#b-home');
          ok((await page.getAttribute('#b-play', 'aria-pressed')) === 'false', `${id}: home stops the demo`);
        } else {
          ok(await page.locator('#b-play').isHidden() && await page.locator('#joints-h').isHidden(), `${id}: no panel joints: demo button and joint heading hidden`);
          s = await page.evaluate(() => window.__sim.state());
          ok(s.resets === 0, `${id}: stable while driving`);
        }
        await page.evaluate(() => window.__sim.advance(2));
        await page.evaluate(() => document.querySelector('.panel').scrollTop = 0);
        await page.screenshot({ path: path.join(OUT, `${id}.png`) });
        ok(page.errs.length === 0, `${id}: no page errors ${page.errs.join(' | ')}`);
        await page.close();
      }
    }
    // phone layout
    page = await open(`?id=${IDS[0]}&test=1`, { width: 390, height: 844 });
    await page.evaluate(() => window.__sim.advance(0.1));
    const box = await page.locator('#c').boundingBox();
    ok(box && box.width > 300 && box.height > 300, `phone: canvas ${box && Math.round(box.width)}x${box && Math.round(box.height)}`);
    await page.screenshot({ path: path.join(OUT, `${IDS[0]}-phone.png`) });
    await page.close();
  } finally {
    await browser.close();
    srv.kill();
  }
  console.log(fails ? `${fails} check(s) failed` : 'all checks passed');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
