// sim/core controls: modes worked out from every model, keys by their place on the keyboard, and the gripper moved by
// inverse kinematics on every arm.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, modelIds, metaOf, mujoco, read } from './sim-node.mjs';
import { mountModel, MODELS_DIR } from '../sim/core/mujoco.js';
import { Mission, workspace, taskReader } from '../sim/core/tasks.js';
import { Joints } from '../sim/core/joints.js';
import { ArmIK } from '../sim/core/ik.js';
import { Input } from '../sim/core/input.js';
import { hasPhysics } from '../sim/core/meta.js';
import { modesOf, modeFor, keyCode, asMove, heading, FISTS } from '../sim/core/scheme.js';

const canDrive = (m) => hasPhysics(m) && !!(m.drive || m.gait);

test('every model has a mode, and every mission finds one that can do it', () => {
  for (const id of modelIds()) {
    const meta = metaOf(id), modes = modesOf(meta, meta.joints, canDrive(meta));
    assert.ok(modes.length, id);
    assert.equal(new Set(modes.map((m) => m.id)).size, modes.length, id);
    for (const k of (meta.tasks && meta.tasks.missions) || []) assert.equal(modeFor(modes, k).kind === 'drive', k === 'drive', `${id}: ${k}`);
  }
  assert.deepEqual(modesOf(metaOf('xle'), metaOf('xle').joints, true).map((m) => m.id), ['drive', 'arm1', 'arm2']);
  assert.equal(modesOf(metaOf('stackchan'), metaOf('stackchan').joints, false)[0].kind, 'axes');
});

test('closed-hand poses name real joints', () => {
  for (const [id, fingers] of Object.entries(FISTS)) {
    const names = metaOf(id).joints.map((j) => j.name);
    for (const [label, pose] of fingers) for (const n of Object.keys(pose)) assert.ok(names.includes(n), `${id} ${label.en}: ${n}`);
  }
});

test('keys go by place: WASD works on a Russian or French layout', () => {
  assert.equal(keyCode({ code: 'KeyW', key: 'ц' }), 'KeyW');
  assert.equal(keyCode({ code: 'KeyW', key: 'z' }), 'KeyW');
  assert.equal(keyCode({ code: 'Digit2', key: 'ě' }), 'Digit2');
  assert.equal(keyCode({ code: '', key: 'w' }), 'KeyW');
  assert.equal(keyCode({ code: 'Unidentified', key: ' ' }), 'Space');
  assert.equal(asMove('ArrowUp'), 'KeyW');
});

test('heading: "up" is away from the camera', () => {
  // three (x, y up, z) camera at +z looking at the origin: away = -z = MuJoCo +y, right = +x
  const h = heading({ target: { x: 0, z: 0 }, position: { x: 0, z: 2 } });
  assert.deepEqual(h.f.map(Math.round), [0, 1]); assert.deepEqual(h.r.map((v) => Math.round(v) + 0), [1, 0]);
});

for (const id of modelIds()) {
  const meta = metaOf(id);
  if (!modesOf(meta, meta.joints, canDrive(meta)).some((m) => m.kind === 'arm')) continue;
  test(`${id}: the gripper goes where it is sent`, async () => {
    const { mj, model, data } = await load(id), J = new Joints(mj, model, data, meta);
    for (const tip of meta.tasks.tips) {
      const ik = new ArmIK(mj, model, data, J, tip);
      assert.ok(ik.chain.length >= 5, `${ik.chain.length} joints carry the tip`);
      assert.equal(ik.grip >= 0, meta.joints.some((j) => j.grip));
      let good = 0, best = 0;
      for (const dir of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        J.goHome();
        const a = ik.begin().slice(), step = 0.004 * ik.length, n = 40;
        for (let k = 0; k < n; k++) ik.moveBy(dir.map((v) => v * step));
        const b = ik.fk(), v = b.map((x, k) => x - a[k]), along = v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2];
        const side = Math.sqrt(Math.max(0, v[0] ** 2 + v[1] ** 2 + v[2] ** 2 - along ** 2));
        assert.ok(J.targets.every((q, i) => q >= J.list[i].lo - 1e-9 && q <= J.list[i].hi + 1e-9), 'within limits');
        best = Math.max(best, along / (n * step));
        if (along > 0.9 * n * step && side < 0.15 * n * step) good++;
        ik.end();
      }
      assert.ok(good >= 4, `${tip.body}: ${good} of 6 directions followed (best ${best.toFixed(2)})`);
      ik.dispose();
    }
  });
}

// what a visitor with the keyboard does: hold the direction of the target until the gripper is there
const ARMS = modelIds().filter((id) => { const m = metaOf(id); return m.tasks && m.tasks.missions.includes('reach') && modesOf(m, m.joints, canDrive(m)).some((x) => x.kind === 'arm'); });
for (const id of ARMS) {
  test(`${id}: the reach mission can be finished by leading the gripper to the targets`, async () => {
    const meta = metaOf(id), mj = await mujoco(), url = new URL(id + '/meta.json', MODELS_DIR);
    const { model: m, data: d } = await mountModel(mj, meta, url, { read: taskReader(read, meta, new URL(meta.files[meta.model], url)) });
    const q0 = Float64Array.from(d.qpos), c0 = Float64Array.from(d.ctrl), J = new Joints(mj, m, d, meta), ws = workspace(mj, m, d, meta);
    const iks = meta.tasks.tips.map((tip) => new ArmIK(mj, m, d, J, tip));
    for (const seed of [1, 2, 3]) {
      d.qpos.set(q0); d.ctrl.set(c0); d.qvel.fill(0); mj.mj_forward(m, d); J.resetTargets();
      const ms = new Mission({ mj, m, d, meta, ws }, 'reach', seed).start();
      let on = -1, ik = null;
      for (let t = 0; t < 60 && !ms.done; t += 1 / 60) {
        const g = ms.targets[ms.k], tip = g.tip || 0;
        if (on !== tip) { if (ik) ik.end(); ik = iks[tip]; ik.begin(); on = tip; }
        const x = ms.tipsNow()[tip], o = ik.anchor(ik.chain[0].jid), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
        const a0 = Math.atan2(x[1] - o[1], x[0] - o[0]), da = wrap(Math.atan2(g.pos[1] - o[1], g.pos[0] - o[0]) - a0);
        let p = g.pos;
        if (Math.abs(da) > 0.7) {                          // to the other side: around the base, the way the pan joint has room
          const c = ik.chain[0], j = J.list[c.i], sg = d.xaxis[3 * c.jid + 2] > 0 ? 1 : -1, pan = J.target(c.i), mid = (j.lo + j.hi) / 2;
          const alt = da - Math.sign(da) * 2 * Math.PI, way = Math.abs(pan + sg * alt - mid) < Math.abs(pan + sg * da - mid) ? alt : da;
          const R = Math.min(0.8, Math.max(0.35, Math.hypot(x[0] - o[0], x[1] - o[1]) / ik.length)) * ik.length, b = a0 + Math.sign(way) * 0.5;
          p = [o[0] + R * Math.cos(b), o[1] + R * Math.sin(b), Math.max(p[2], o[2])];
        }
        const e = p.map((v, k) => v - x[k]), n = Math.hypot(...e), v = Math.min(0.5 * ik.length / 60, 0.1 * n);
        if (n > 1e-4) ik.moveBy(e.map((c) => c / n * v));
        J.step(1 / 60); ms.update(1 / 60);
      }
      if (ik) ik.end();
      assert.ok(ms.done, `seed ${seed}: ${ms.k} of ${ms.total} targets reached in 60 s`);
    }
    iks.forEach((x) => x.dispose()); m.delete(); d.delete();
  });
}

for (const id of Object.keys(FISTS)) {
  test(`${id}: the reach mission can be finished with the finger keys`, async () => {
    const meta = metaOf(id), mj = await mujoco(), url = new URL(id + '/meta.json', MODELS_DIR), had = [globalThis.window, globalThis.document];
    const { model: m, data: d } = await mountModel(mj, meta, url, { read: taskReader(read, meta, new URL(meta.files[meta.model], url)) });
    const q0 = Float64Array.from(d.qpos), c0 = Float64Array.from(d.ctrl), J = new Joints(mj, m, d, meta), ws = workspace(mj, m, d, meta);
    globalThis.window = { addEventListener() {} }; globalThis.document = { addEventListener() {}, hidden: false };
    try {
      const input = new Input({ mj, m, d, meta, joints: J, drive: null, view: null });
      const all = new Set();
      for (let seed = 1; seed <= 6; seed++) {
        d.qpos.set(q0); d.ctrl.set(c0); d.qvel.fill(0); mj.mj_forward(m, d); J.resetTargets();
        const ms = new Mission({ mj, m, d, meta, ws }, 'reach', seed).start();
        assert.equal(new Set(ms.targets.map((t) => t.tip)).size, 3, 'three different fingers');
        ms.targets.forEach((t) => all.add(t.tip));
        const press = (f) => { input.finger(f); for (let t = 0; t < 1; t += 1 / 60) { input.tick(1 / 60); J.step(1 / 60); if (ms.update(1 / 60).event) { input.open(); return true; } } return false; };
        while (!ms.done) {                                     // one press of the right finger per target
          const k = ms.k; let hit = false;
          for (let f = 0; f < input.mode.fingers.length && !hit; f++) {
            hit = press(f);
            if (!hit) input.open();
            for (let t = 0; t < 1; t += 1 / 60) { input.tick(1 / 60); J.step(1 / 60); }
          }
          assert.ok(hit, `seed ${seed}: no finger touches target ${k + 1}`);
        }
      }
      assert.ok(all.size >= 4, 'the fingers take turns');
    } finally { [globalThis.window, globalThis.document] = had; m.delete(); d.delete(); }
  });
}
