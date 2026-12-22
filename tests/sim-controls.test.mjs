// sim/core controls: modes worked out from every model, keys by their place on the keyboard, and the gripper moved by
// inverse kinematics on every arm.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, modelIds, metaOf } from './sim-node.mjs';
import { Joints } from '../sim/core/joints.js';
import { ArmIK } from '../sim/core/ik.js';
import { modesOf, modeFor, keyCode, asMove, heading, FISTS } from '../sim/core/scheme.js';

const canDrive = (m) => m.level !== 'S1' && !!(m.drive || m.gait);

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
