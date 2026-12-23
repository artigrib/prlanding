// LeKiwi and the cube (docs/pipeline/sim-tasks.md): the light omni base keeps its heading when the cube or the arm pushes
// back, and the cube slides over the floor instead of jamming under the jaw and rolling the base away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Joints } from '../sim/core/joints.js';
import { Drive } from '../sim/core/drive.js';
import { ArmIK } from '../sim/core/ik.js';
import { mountModel, loadMujoco, resetPose, MODELS_DIR } from '../sim/core/mujoco.js';
import { taskReader, workspace, Mission } from '../sim/core/tasks.js';
import { metaOf, read } from './sim-node.mjs';

const DT = 1 / 60;
async function lekiwi() {
  const meta = metaOf('lekiwi'), base = new URL('lekiwi/meta.json', MODELS_DIR), mj = await loadMujoco({ read });
  const { model: m, data: d } = await mountModel(mj, meta, base, { read: taskReader(read, meta, new URL(meta.files[meta.model], base)) });
  const J = new Joints(mj, m, d, meta), drive = new Drive(mj, m, d, meta.drive), ws = workspace(mj, m, d, meta);
  const reset = () => { resetPose(mj, m, d, meta); J.resetTargets(); drive.set(0, 0, 0); drive.rest(); };
  const start = (seed) => { reset(); return new Mission({ mj, m, d, meta, ws }, 'push', seed).start(); };
  return { mj, m, d, J, drive, start, reset };
}
const yawOf = (d, b) => Math.atan2(d.xmat[9 * b + 3], d.xmat[9 * b]) * 180 / Math.PI;

test('lekiwi: driven off-centre into the cube, the base keeps its heading', async () => {
  const { d, J, drive, start, reset } = await lekiwi(), ms = start(1);
  for (const [cmd, cube] of [[[1, 0, 0], [0.25, 0.03]], [[1, 0, 0], [0.25, 0.06]], [[1, 0, 0], [0.25, -0.06]], [[0, 0, 1], [0.06, 0.25]]]) {
    reset(); ms.placeCube([...cube, ms.cube.h]);
    drive.set(...cmd);
    let worst = 0, touched = false;
    for (let t = 0; t < 4; t += DT) { drive.tick(DT); J.step(DT); worst = Math.max(worst, Math.abs(yawOf(d, ms.root))); touched ||= ms.cubeTouchesRobot(); }
    const w = `drive ${cmd}, cube at ${cube}`;
    assert.ok(touched, `${w}: the base meets the cube`);
    assert.ok(worst < 8, `${w}: swung ${worst.toFixed(1)}°`);
    assert.ok(Math.abs(yawOf(d, ms.root)) < 2, `${w}: ended ${yawOf(d, ms.root).toFixed(1)}° off`);
    assert.ok(Math.hypot(d.xpos[3 * ms.root], d.xpos[3 * ms.root + 1]) > 0.8, `${w}: it still drives`);
  }
});

test('lekiwi: a turn is the visitor\'s, and the new heading is kept', async () => {
  const { d, J, drive, start } = await lekiwi(), ms = start(1), run = (s) => { for (let t = 0; t < s; t += DT) { drive.tick(DT); J.step(DT); } };
  drive.set(0, 1, 0); run(1); drive.set(0, 0, 0); run(1);
  const turned = yawOf(d, ms.root);
  assert.ok(Math.abs(turned) > 20, `turned ${turned.toFixed(1)}°`);
  drive.set(1, 0, 0); run(1.5);
  assert.ok(Math.abs(yawOf(d, ms.root) - turned) < 2, 'driving on in the new heading');
});

/** A simple player: goes behind the cube, lowers the gripper and leads it towards the target; starts over when it slips off. */
function play({ mj, m, d, J, drive }, ms, meta, limit = 25) {
  const ik = new ArmIK(mj, m, d, J, meta.tasks.tips[0]), pad = ms.targets[0].pos, low = 0.025, r = 3 * ms.root;
  let phase = 'over', yaw = 0, drift = 0, t = 0;
  ik.begin();
  for (; t < limit && !ms.done; t += DT) {
    const c = ms.cubePos(), x = ms.tipsNow()[0], n = Math.hypot(pad[0] - c[0], pad[1] - c[1]) || 1, u = [(pad[0] - c[0]) / n, (pad[1] - c[1]) / n];
    const behind = [c[0] - 0.05 * u[0], c[1] - 0.05 * u[1]], rel = [x[0] - c[0], x[1] - c[1]];
    const along = rel[0] * u[0] + rel[1] * u[1], side = rel[1] * u[0] - rel[0] * u[1];
    let p;
    if (phase === 'over') { p = [...behind, 0.09]; if (Math.hypot(x[0] - p[0], x[1] - p[1]) < 0.012) phase = 'down'; }
    else if (phase === 'down') { p = [...behind, low]; if (x[2] < low + 0.01) phase = 'push'; }
    else {
      p = [x[0] + 0.03 * u[0] + side * u[1], x[1] + 0.03 * u[1] - side * u[0], low];
      if (along > 0 || Math.abs(side) > 0.03 || n < 0.008) phase = n < 0.02 ? 'up' : 'over';
    }
    if (phase === 'up') p = [x[0], x[1], 0.12];
    if (phase === 'over' && x[2] < 0.07 && Math.hypot(...rel) < 0.06) p = [x[0], x[1], 0.1];
    const e = p.map((v, k) => v - x[k]), q = Math.hypot(...e), v = Math.min(0.3 * ik.length * DT, 0.1 * q);
    if (q > 1e-4) ik.moveBy(e.map((k) => k / q * v));
    drive.tick(DT); J.step(DT); ms.update(DT);
    yaw = Math.max(yaw, Math.abs(yawOf(d, ms.root))); drift = Math.max(drift, Math.hypot(d.xpos[r], d.xpos[r + 1]));
  }
  ik.end();
  return { t, yaw, drift };
}

test('lekiwi: the arm pushes the cube onto the target while the base stays where it is', async () => {
  const L = await lekiwi(), meta = metaOf('lekiwi');
  for (const seed of [1, 2, 3, 4]) {
    const ms = L.start(seed), { t, yaw, drift } = play(L, ms, meta);
    assert.ok(ms.done, `seed ${seed}: not done in ${t.toFixed(0)} s`);
    assert.ok(yaw < 3, `seed ${seed}: the base turned ${yaw.toFixed(1)}°`);
    assert.ok(drift < 0.03, `seed ${seed}: the base slid ${(1000 * drift).toFixed(0)} mm`);
  }
});
