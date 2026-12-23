// Browser e2e of the controls over the 3D view (sim/core/controls.js) on /sim/robot/ and /sim/tasks/: keys by place on
// a Russian layout, gripper and driving with WASD, pulling the robot with the mouse, stick and buttons on a phone,
// the first-visit guide, the camera behind a driving robot, and a drive mission finished with keys only.
//   node tests/sim-controls-e2e.cjs [screenshot-dir]
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const net = require('net');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const OUT = process.argv[2] || path.join(require('os').tmpdir(), 'sim-controls');
fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const ok = (c, msg) => { console.log((c ? 'ok   ' : 'FAIL ') + msg); if (!c) fails++; };
const freePort = () => new Promise((r) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

(async () => {
  const port = await freePort();
  const srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const base = `http://127.0.0.1:${port}/sim/`;
  for (let i = 0; i < 50; i++) { try { await fetch(base + 'robot/'); break; } catch (e) { await new Promise((r) => setTimeout(r, 200)); } }
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (q, phone) => {
    const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage(); page.errs = [];
    page.on('pageerror', (e) => page.errs.push(e.message));
    await page.goto(base + q + '&test=1');
    await page.waitForFunction(() => window.__sim && (window.__sim.ready || window.__sim.error), null, { timeout: 180000 });
    await page.evaluate(() => window.__sim.advance(0.2));
    return page;
  };
  const adv = (p, s) => p.evaluate((x) => window.__sim.advance(x), s);
  const state = (p) => p.evaluate(() => window.__sim.state());
  // screen position of a body's origin, page px
  const at = (p, body) => p.evaluate((b) => {
    const { sim } = window.__sim, i = sim.mj.mj_name2id(sim.m, sim.mj.mjtObj.mjOBJ_BODY.value, b), r = document.querySelector('#c').getBoundingClientRect();
    const g = sim.view.geoms.find(([k]) => sim.m.geom_bodyid[k] === i)[1], v = new sim.view.T.Box3().setFromObject(g).getCenter(new sim.view.T.Vector3()).project(sim.view.camera);
    return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height];
  }, body);
  try {
    // an arm: the gripper goes the way it is seen on the screen
    let p = await open('tasks/?id=koch&seed=3&lang=en&guide=1');
    ok(await p.locator('.ctl-coach').isVisible() && await p.locator('.ctl-keys').isVisible() && !(await p.locator('.ctl-pad').isVisible()), 'desktop: guide and keys shown, no stick');
    const tipPx = () => p.evaluate(() => { const S = window.__sim, t = S.state().tips[0], v = new S.sim.view.T.Vector3(t[0], t[2], -t[1]).project(S.sim.view.camera); return [v.x, v.y, t[2]]; });
    let a = await tipPx();
    // a Russian layout: the key in W's place types "ц"
    const key = (type, code, k) => p.evaluate(([t, c, x]) => window.dispatchEvent(new KeyboardEvent(t, { code: c, key: x, bubbles: true })), [type, code, k]);
    await key('keydown', 'KeyD', 'в'); await adv(p, 0.6); await key('keyup', 'KeyD', 'в'); await adv(p, 0.4);
    let b = await tipPx();
    ok(b[0] > a[0] + 0.03, `D on a Russian layout moves the gripper right on the screen (${(b[0] - a[0]).toFixed(2)})`);
    await p.waitForTimeout(1200);
    ok(/height/.test(await p.textContent('.ctl-coach-h')), 'guide goes on once the gripper moved: ' + await p.textContent('.ctl-coach-h'));
    a = b; await p.keyboard.down('KeyQ'); await adv(p, 0.6); await p.keyboard.up('KeyQ'); await adv(p, 0.4); b = await tipPx();
    ok(b[2] > a[2] + 0.02, `Q lifts the gripper (${((b[2] - a[2]) * 100).toFixed(1)} cm)`);
    const grip = () => p.evaluate(() => { const J = window.__sim.joints; return J.target(J.list.findIndex((j) => j.grip)); });
    let g = await grip(); await p.keyboard.press('Space'); ok(Math.abs(await grip() - g) > 0.3, 'Space moves the gripper');
    ok(await p.evaluate(() => window.__sim.joints.playing) === false, 'Space no longer starts the demo');
    // the mouse pulls a link: its joint turns; the gripper: the whole arm follows
    await p.keyboard.press('KeyR'); await adv(p, 0.3);
    const pull = async (body, dx, dy) => { const [x, y] = await at(p, body); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 }); await p.mouse.move(x + dx, y + dy, { steps: 4 }); await adv(p, 1.2); await p.screenshot({ path: path.join(OUT, `pull-${body}.png`) }); await p.mouse.up(); };
    const q0 = (await p.evaluate(() => window.__sim.joints.targets.slice())); const cam0 = await p.evaluate(() => window.__sim.sim.view.camera.position.toArray());
    await pull('upper_arm', 60, 20);
    const q1 = (await p.evaluate(() => window.__sim.joints.targets.slice()));
    ok(q1.filter((v, i) => Math.abs(v - q0[i]) > 0.02).length === 1, 'pulling a link turns exactly one joint');
    a = await tipPx(); await pull('gripper', 70, -50); b = await tipPx();
    ok(b[0] - a[0] > 0.06 && b[1] - a[1] > 0.05, `the gripper follows the mouse (${(b[0] - a[0]).toFixed(2)}, ${(b[1] - a[1]).toFixed(2)})`);
    ok(await p.evaluate((c) => window.__sim.sim.view.camera.position.toArray().every((v, i) => Math.abs(v - c[i]) < 1e-4), cam0), 'the camera stays put while the robot is pulled');
    await p.mouse.move(600, 640); await p.mouse.down(); await p.mouse.move(700, 640, { steps: 4 }); await p.mouse.up(); await adv(p, 0.1);
    ok(await p.evaluate((c) => window.__sim.sim.view.camera.position.toArray().some((v, i) => Math.abs(v - c[i]) > 0.01), cam0), 'dragging the floor turns the view');
    ok(!p.errs.length, 'koch: no page errors ' + p.errs.join(' | ')); await p.context().close();

    // driving: modes follow the mission, the camera sits behind the robot and turns with it, keys alone finish the round
    for (const id of ['rc128', 'exomy', 'lekiwi', 'duck', 'bhl', 'sesame', 'zcar2', 'lizard']) {
      p = await open(`tasks/?id=${id}&seed=3&mission=drive&lang=cs`);
      ok((await state(p)).mode === 'drive', `${id}: the drive mission starts in the drive mode`);
      const r = await p.evaluate(() => {
        const S = window.__sim, V = S.sim.view, held = S.input.held, start = V.yaw();
        const away = () => { const a = Math.atan2(-(V.controls.target.z - V.camera.position.z), V.controls.target.x - V.camera.position.x), e = a - V.yaw(); return Math.abs(Math.atan2(Math.sin(e), Math.cos(e))); };
        const behind = away(), lamp = () => { const p = V.sun.target.position, b = 3 * V.followBody; return [p.x - S.sim.d.xpos[b], p.z + S.sim.d.xpos[b + 1]]; }, l0 = lamp();
        const x0 = S.sim.d.xpos.slice(3 * V.followBody, 3 * V.followBody + 2), y0 = V.yaw();
        held.add('KeyW'); S.advance(1); held.clear();
        const x1 = S.sim.d.xpos.slice(3 * V.followBody, 3 * V.followBody + 2), fwd = (x1[0] - x0[0]) * Math.cos(y0) + (x1[1] - x0[1]) * Math.sin(y0);
        S.mission('drive'); S.advance(0.1);                  // the second of blind driving is not part of the round
        for (let i = 0; i < 1500 && !S.state().done; i++) {
          const t = S.targets()[S.state().k].pos, x = S.sim.d.xpos, b = 3 * V.followBody;
          let e = Math.atan2(t[1] - x[b + 1], t[0] - x[b]) - V.yaw(); e = Math.atan2(Math.sin(e), Math.cos(e));
          held.clear(); if (e > 0.12) held.add('KeyA'); if (e < -0.12) held.add('KeyD');
          const cart = S.meta.drive && S.meta.drive.steer; if (cart || Math.abs(e) < 0.6) held.add(cart && Math.abs(e) > 2 ? 'KeyS' : 'KeyW');
          S.sim.tick(1 / 30); S.sim.tick(1 / 30);
        }
        held.clear(); S.advance(0.1);
        const l1 = lamp();
        return { behind, fwd, done: S.state().done, k: S.state().k, lamp: Math.hypot(l1[0] - l0[0], l1[1] - l0[1]) };
      });
      ok(r.behind < 0.05, `${id}: camera behind the robot (${r.behind.toFixed(2)} rad off)`);
      ok(r.fwd > 0.02, `${id}: W goes away from the camera (${r.fwd.toFixed(2)} m)`);
      ok(r.lamp < 0.01, `${id}: the light and its shadow keep up with the robot (${(r.lamp * 100).toFixed(1)} cm off)`);
      ok(r.done, `${id}: three rings with W, A, S, D only (${r.k}/3)`);
      ok(!p.errs.length, `${id}: no page errors ` + p.errs.join(' | ')); await p.context().close();
    }

    // phone: stick and thumb buttons
    p = await open('tasks/?id=lekiwi&seed=3&lang=cs', true);
    ok(await p.locator('.ctl-stick').isVisible() && !(await p.locator('.ctl-keys').isVisible()), 'phone: stick instead of keys');
    const wide = await p.evaluate(() => document.documentElement.scrollWidth); ok(wide <= 390, `phone: no sideways scroll (${wide})`);
    const touch = async (sel, dx, dy, sec) => {
      const c = await p.context().newCDPSession(p), r = await p.locator(sel).first().boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      if (dx || dy) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx, y: y + dy }] });
      await adv(p, sec); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await adv(p, 0.3);
    };
    let s0 = await state(p); await touch('.tb[data-code=KeyQ]', 0, 0, 0.6); let s1 = await state(p);
    ok(s1.tips[0][2] > s0.tips[0][2] + 0.015, `phone: ▲ lifts the gripper (${((s1.tips[0][2] - s0.tips[0][2]) * 100).toFixed(1)} cm)`);
    await touch('.ctl-stick', 0, -45, 0.6); s0 = s1; s1 = await state(p);
    ok(Math.hypot(s1.tips[0][0] - s0.tips[0][0], s1.tips[0][1] - s0.tips[0][1]) > 0.015, 'phone: the stick moves the gripper');
    await p.tap('[data-mode=drive]'); await p.waitForFunction(() => window.__sim.state().mode === 'drive', null, { timeout: 5000 }).catch(() => {}); ok((await state(p)).mode === 'drive', 'phone: mode switch');
    const root = () => p.evaluate(() => { const V = window.__sim.sim.view; return Array.from(window.__sim.sim.d.xpos.subarray(3 * V.followBody, 3 * V.followBody + 2)); });
    const r0 = await root(); await touch('.ctl-stick', 0, -45, 1.5); const r1 = await root();
    ok(Math.hypot(r1[0] - r0[0], r1[1] - r0[1]) > 0.05, 'phone: the stick drives the base');
    ok(await p.evaluate(() => { const i = window.__sim.input; return !i.held.size && !i.stick.x && !i.stick.y; }), 'phone: letting go stops everything');
    await p.screenshot({ path: path.join(OUT, 'phone.png') });
    ok(!p.errs.length, 'phone: no page errors ' + p.errs.join(' | ')); await p.context().close();

    // a hand: Space closes it, a number bends one finger
    p = await open('robot/?id=orca&lang=en');
    await p.keyboard.press('Space'); await adv(p, 1);
    const q = await state(p); ok(q.joints.filter((j) => Math.abs(j.q) > 0.6).length >= 8, 'orca: Space closes the hand');
    await p.keyboard.press('Space'); await p.keyboard.press('Digit2'); await adv(p, 1);
    const q2 = await state(p); ok(q2.joints.filter((j) => Math.abs(j.q) > 0.6).every((j) => /index/.test(j.name)), 'orca: 2 bends the index finger only');
    await p.context().close();

    // machines with one to three axes: a pull moves every axis of the grabbed part, the keys say what they move
    p = await open('robot/?id=stackchan&lang=en');
    ok(/Head pan/.test(await p.textContent('.ctl-list')), 'stackchan: the keys are named after what they move');
    const pullAt = async (body, dx, dy) => { const [x, y] = await at(p, body); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx, y + dy, { steps: 8 }); await adv(p, 1); await p.mouse.up(); return (await state(p)).joints; };
    let js = await pullAt('head', 60, 0); ok(js[0].q > 0.4, `stackchan: pulling the face sideways turns the head (${js[0].q.toFixed(2)} rad)`);
    js = await pullAt('head', 0, 40); ok(js[1].q < -0.08, `stackchan: pulling the face down tilts it (${js[1].q.toFixed(2)} rad)`);
    ok(!p.errs.length, 'stackchan: no page errors ' + p.errs.join(' | ')); await p.context().close();
    p = await open('robot/?id=sidekick&lang=en');
    const nozzle = () => p.evaluate(() => { const S = window.__sim, A = S.input.mode.axes; A.pose(); return S.controls.grab.toPx(A.at(A.tip.b, A.tip.pos)); });
    let n0 = await nozzle(); const cv = await p.locator('#c').boundingBox(); await p.mouse.move(cv.x + n0[0], cv.y + n0[1] - 4); await p.mouse.down(); await p.mouse.move(cv.x + n0[0] + 40, cv.y + n0[1] + 21, { steps: 10 }); await adv(p, 1.5); await p.mouse.up();
    let n1 = await nozzle(); ok(Math.hypot(n1[0] - n0[0] - 40, n1[1] - n0[1] - 25) < 8, `sidekick: the nozzle follows the mouse (${(n1[0] - n0[0]).toFixed(0)}, ${(n1[1] - n0[1]).toFixed(0)} px of 40, 25)`);
    await p.screenshot({ path: path.join(OUT, 'sidekick.png') }); await p.context().close();
    for (const id of ['poseidon', 'uc2', 'openflexure', 'sidekick', 'stackchan']) {
      p = await open(`robot/?id=${id}&lang=cs`, true);
      const x = await p.evaluate(() => { const V = window.__sim.sim.view; return Math.max(...V.corners.map((c) => Math.abs(new V.T.Vector3(c[0], c[2], -c[1]).project(V.camera).x))); });
      ok(x <= 1, `${id}: the whole machine fits a phone (${x.toFixed(2)})`);
      await p.screenshot({ path: path.join(OUT, `phone-${id}.png`) }); await p.context().close();
    }
  } finally { await browser.close(); srv.kill(); }
  console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
