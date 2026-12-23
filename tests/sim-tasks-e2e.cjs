// Browser e2e of the S3 task page: /sim/tasks/?id=<id> for every model of sim/models/ with meta.tasks (Chromium,
// software GL). Each robot: loads in cs and en, every mission tab places its markers, a recorded reach round is
// completed by driving the joints to the sampled target poses, the demo lands in the dataset and the LeRobot zip is
// built in the page. Also: no id -> the list of robots with missions; a model without tasks -> note + list.
//   node tests/sim-tasks-e2e.cjs [screenshot-dir]
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const net = require('net');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'sim-tasks');
fs.mkdirSync(OUT, { recursive: true });
const MODELS = path.join(ROOT, 'sim/models');
const IDS = JSON.parse(fs.readFileSync(path.join(MODELS, 'index.json'), 'utf8')).models
  .filter((id) => JSON.parse(fs.readFileSync(path.join(MODELS, id, 'meta.json'), 'utf8')).tasks);
let fails = 0;
const ok = (c, msg) => { console.log((c ? 'ok   ' : 'FAIL ') + msg); if (!c) fails++; };
const freePort = () => new Promise((r) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

(async () => {
  const port = await freePort();
  const srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}/sim/tasks/`;
  for (let i = 0; i < 50; i++) { try { await fetch(base); break; } catch (e) { await new Promise((r) => setTimeout(r, 200)); } }
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const open = async (q, vp = { width: 1280, height: 800 }, before = null) => {
      const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1, acceptDownloads: true });
      page.errs = [];
      page.on('pageerror', (e) => page.errs.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) page.errs.push(m.text()); });
      if (before) await before(page);
      await page.goto(base + q);
      await page.waitForFunction(() => window.__sim && (window.__sim.ready || window.__sim.error), null, { timeout: 180000 });
      return page;
    };

    let page = await open('?lang=en');
    const listed = await page.locator('#list-ul a').count();
    ok(listed >= IDS.length, `no id: list shows the robots with missions (${listed})`);
    await page.close();
    // every model with this page has missions by now: take them away from one
    const bare = JSON.parse(fs.readFileSync(path.join(MODELS, 'duck/meta.json'), 'utf8')); delete bare.tasks;
    page = await open('?id=duck&lang=en', undefined, (p) => p.route('**/models/duck/meta.json', (r) => r.fulfill({ json: bare })));
    ok(await page.locator('#list').isVisible() && /no missions yet/.test(await page.textContent('#panel')), 'model without tasks: note + list');
    await page.close();

    for (const id of IDS) {
      for (const lang of ['cs', 'en']) {
        page = await open(`?id=${id}&test=1&seed=1&lang=${lang}`);
        const err = await page.evaluate(() => window.__sim.error);
        ok(!err, `${id} ${lang}: loads (${err || 'no error'})`);
        if (err) { await page.close(); continue; }
        const meta = await page.evaluate(() => window.__sim.meta);
        ok((await page.locator('#tabs button').count()) === meta.tasks.missions.length, `${id} ${lang}: one tab per mission`);
        for (const k of meta.tasks.missions) {
          await page.click(`#tabs button[data-mission="${k}"]`);
          await page.evaluate(() => window.__sim.advance(0.3));
          const st = await page.evaluate(() => window.__sim.state());
          ok(st.mission === k && st.total > 0 && !st.done && st.resets === 0, `${id} ${lang}: ${k} starts (${st.total} targets)`);
          if (lang === 'en') await page.screenshot({ path: path.join(OUT, `${id}-${k}.png`) });
        }
        if (lang === 'cs') { ok(page.errs.length === 0, `${id} cs: no console errors ${page.errs.join(' | ')}`); await page.close(); continue; }

        // every target of a reach or push round starts inside the picture, clear of the mission text and the controls
        for (const k of meta.tasks.missions.filter((x) => x !== 'drive')) {
          await page.click(`#tabs button[data-mission="${k}"]`);
          const out = await page.evaluate(() => {
            const S = window.__sim, v = S.sim.view, c = document.getElementById('c').getBoundingClientRect(), hud = document.getElementById('hud').getBoundingClientRect();
            const low = document.querySelector('.stage .ctl').getBoundingClientRect(); v.camera.updateMatrixWorld();
            return S.targets().filter((t) => t.pos).map((t) => { const q = new v.T.Vector3(t.pos[0], t.pos[2], -t.pos[1]).project(v.camera); return [c.x + (q.x + 1) / 2 * c.width, c.y + (1 - q.y) / 2 * c.height]; })
              .filter(([x, y]) => x < c.left || x > c.right || y < hud.bottom || y > low.top).length;
          });
          ok(out === 0, `${id} ${k}: every target is in view`);
        }

        // a recorded reach round, solved by moving the joints the way the test of sim/core does (2 s ramps)
        const solve = ['reach', 'aim'].find((k) => meta.tasks.missions.includes(k));
        if (solve) {
          await page.click(`#tabs button[data-mission="${solve}"]`);
          await page.click('#b-rec');
          const solved = await page.evaluate(() => {
            const S = window.__sim, J = S.joints, two = (S.meta.tasks.tips || []).length === 2; let wrong = 0;
            for (const t of S.targets()) {
              if (two && S.state().mode !== 'arm' + (t.tip + 1)) wrong++;
              const goals = t.q.map(([jid, v]) => [J.list.findIndex((x) => x.jid === jid), v]).filter(([i]) => i >= 0);
              const from = goals.map(([i]) => J.target(i));
              for (let k = 1; k <= 60; k++) { goals.forEach(([i, v], n) => J.set(i, from[n] + (v - from[n]) * k / 60)); S.advance(1 / 30); }
              S.advance(S.meta.kinematic ? 1.5 : 4);
              if (S.state().done) break;
            }
            return { ...S.state(), wrong };
          });
          ok(solved.wrong === 0, `${id}: the arm that reaches the target is the one in hand`);
          ok(solved.done && solved.episodes === 1 && !solved.recording, `${id}: ${solve} completed and recorded (${solved.k}/${solved.total}, ${solved.episodes} demo)`);
          if (meta.tasks.aim) {
            const focus = !!meta.tasks.aim.focus, eye = await page.evaluate(() => window.__sim.eye && window.__sim.eye.state);
            ok((await page.locator('.eye').count()) === (focus ? 1 : 0), `${id}: ${focus ? 'an' : 'no'} eyepiece`);
            if (focus) ok(eye.blur === 0 && Math.hypot(eye.x, eye.y) < 0.1, `${id}: the image is sharp and centred at the end`);
          }
          ok(await page.locator('#win').isVisible() && !(await page.locator('#b-zip').isDisabled()), `${id}: result card, dataset button enabled`);
          const z = await page.evaluate(() => window.__sim.exportZip());
          ok(z.info.robot_type === meta.tasks.lerobot.robot_type && z.info.total_episodes === 1 && z.files.includes('data/chunk-000/episode_000000.parquet'),
            `${id}: LeRobot zip ${z.name} (${z.size} B, ${z.info.robot_type}, ${z.info.total_frames} frames)`);
          const dl = page.waitForEvent('download');
          await page.click('#b-zip');
          ok((await dl).suggestedFilename() === `${id}-sim-lerobot.zip`, `${id}: zip download`);
          await page.screenshot({ path: path.join(OUT, `${id}-done.png`) });
        }
        ok(page.errs.length === 0, `${id} en: no console errors ${page.errs.join(' | ')}`);
        await page.close();
      }
    }
    // the generic model page links to the task page
    page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${port}/sim/robot/?id=${IDS[0]}&lang=en`);
    await page.waitForFunction(() => window.__sim && (window.__sim.ready || window.__sim.error), null, { timeout: 180000 });
    const href = await page.getAttribute('#tasks', 'href');
    ok(await page.locator('#tasks-p').isVisible() && /\/sim\/tasks\/\?id=/.test(href), `/sim/robot/ links to the task page (${href})`);
    await page.close();
  } finally {
    await browser.close();
    srv.kill();
  }
  console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed');
  process.exit(fails ? 1 : 0);
})();
