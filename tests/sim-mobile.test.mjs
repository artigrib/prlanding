// F2 models (mobile and legged robots, docs/pipeline/PLAN.md section 6): beyond the contract checks of
// sim-models.test.mjs, a free-standing robot must rest on the floor in its start pose, and a wheeled one must
// actually drive and steer with its own actuators (contacts on).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Joints } from '../sim/core/joints.js';
import { load, modelIds } from './sim-node.mjs';

// id -> drive joint (positive = forward along `forward`, model coordinates), optional steering joint
const DRIVEN = {
  lizard: { drive: 'drive', forward: [0, -1], steer: 'steer' },
};
// legged and other free-standing robots: only the resting check
const STANDING = ['sesame'];

const ids = new Set(modelIds());
const pos = (d) => [d.qpos[0], d.qpos[1], d.qpos[2]];
const upright = (d) => 1 - 2 * (d.qpos[4] ** 2 + d.qpos[5] ** 2);   // z of the body's up axis

for (const id of [...Object.keys(DRIVEN), ...STANDING]) {
  test(`${id}: rests on the floor in the start pose`, { skip: !ids.has(id) && 'no model yet' }, async () => {
    const { mj, meta, model, data } = await load(id);
    const J = new Joints(mj, model, data, meta);
    const p0 = pos(data);
    for (let k = 0; k < 120; k++) J.step(1 / 60);
    const p1 = pos(data);
    assert.ok(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 0.02, `creeps ${p0} -> ${p1}`);
    assert.ok(Math.abs(p1[2] - p0[2]) < 0.03, `falls or jumps ${p0[2]} -> ${p1[2]}`);
    assert.ok(upright(data) > 0.98, 'tips over');
    model.delete(); data.delete();
  });
}

for (const [id, c] of Object.entries(DRIVEN)) {
  test(`${id}: drives forward and turns`, { skip: !ids.has(id) && 'no model yet' }, async () => {
    const { mj, meta, model, data } = await load(id);
    const J = new Joints(mj, model, data, meta);
    for (let k = 0; k < 60; k++) J.step(1 / 60);
    const p0 = pos(data), d = J.index(c.drive);
    J.set(d, J.list[d].lo + 0.8 * (J.list[d].hi - J.list[d].lo));
    for (let k = 0; k < 180; k++) J.step(1 / 60);
    const p1 = pos(data);
    const ahead = (p1[0] - p0[0]) * c.forward[0] + (p1[1] - p0[1]) * c.forward[1];
    assert.ok(ahead > 0.3, `moved only ${ahead.toFixed(3)} m forward`);
    assert.ok(upright(data) > 0.95, 'tips over while driving');
    if (c.steer) {
      const yaw = () => 2 * Math.atan2(data.qpos[6], data.qpos[3]);
      const y0 = yaw(), s = J.index(c.steer);
      J.set(s, J.list[s].hi * 0.8);
      J.set(d, J.list[d].lo + 0.2 * (J.list[d].hi - J.list[d].lo));
      for (let k = 0; k < 180; k++) J.step(1 / 60);
      assert.ok(Math.abs(yaw() - y0) > 0.2, `steering does not turn the robot (yaw ${y0.toFixed(2)} -> ${yaw().toFixed(2)})`);
    }
    assert.ok(!J.unstable(), 'state went NaN');
    model.delete(); data.delete();
  });
}
