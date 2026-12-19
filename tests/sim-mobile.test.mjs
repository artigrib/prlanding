// F2 models (mobile and legged robots, docs/pipeline/PLAN.md section 6): beyond the contract checks of
// sim-models.test.mjs, a free-standing robot must rest on the floor in its start pose, and a wheeled one must
// drive and turn the way meta.drive says (contacts on).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Joints } from '../sim/core/joints.js';
import { Drive } from '../sim/core/drive.js';
import { load, modelIds } from './sim-node.mjs';

// robots with meta.drive: the forward direction in model coordinates at the start pose
const DRIVEN = {
  lizard: { forward: [0, -1] },
  zcar2: { forward: [0, 1] },
  rc128: { forward: [1, 0] },
  osr: { forward: [1, 0], min: 0.4 },
  exomy: { forward: [1, 0], min: 0.25 },   // continuous-rotation hobby servos, about 0.2 m/s
  lekiwi: { forward: [1, 0], strafe: true, min: 0.3 },   // omni base: STS3215 wheels, about 0.2 m/s
  xle: { forward: [1, 0] },   // two drive wheels and the authors' two front contact spheres
};
// legged and other free-standing robots without a drive block: only the resting check
const STANDING = ['sesame', 'duck', 'bhl'];

const ids = new Set(modelIds());
const pos = (d) => [d.qpos[0], d.qpos[1], d.qpos[2]];
const upright = (d) => 1 - 2 * (d.qpos[4] ** 2 + d.qpos[5] ** 2);   // z of the body's up axis

for (const id of [...Object.keys(DRIVEN).filter((k) => !DRIVEN[k].skid), ...STANDING]) {
  test(`${id}: rests on the floor in the start pose`, { skip: !ids.has(id) && 'no model yet' }, async () => {
    const { mj, meta, model, data } = await load(id);
    const J = new Joints(mj, model, data, meta);
    const p0 = pos(data);
    for (let k = 0; k < 120; k++) J.step(1 / 60);
    const p1 = pos(data);
    assert.ok(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 0.03, `creeps ${p0} -> ${p1}`);
    assert.ok(Math.abs(p1[2] - p0[2]) < 0.03, `falls or jumps ${p0[2]} -> ${p1[2]}`);
    assert.ok(upright(data) > 0.98, 'tips over');
    model.delete(); data.delete();
  });
}

for (const [id, c] of Object.entries(DRIVEN)) {
  test(`${id}: drives forward and turns left with meta.drive`, { skip: !ids.has(id) && 'no model yet' }, async () => {
    const { mj, meta, model, data } = await load(id);
    assert.ok(meta.drive, 'meta.drive missing');
    const J = new Joints(mj, model, data, meta), D = new Drive(mj, model, data, meta.drive);
    const run = (sec) => { for (let k = 0; k < 60 * sec; k++) { D.apply(); J.step(1 / 60); } };
    run(1);
    const p0 = pos(data);
    D.set(1, 0); run(3);
    const p1 = pos(data);
    const ahead = (p1[0] - p0[0]) * c.forward[0] + (p1[1] - p0[1]) * c.forward[1];
    assert.ok(ahead > (c.min || 0.5), `moved only ${ahead.toFixed(3)} m forward in 3 s`);
    assert.ok(upright(data) > 0.95, 'tips over while driving');
    const yaw = () => 2 * Math.atan2(data.qpos[6], data.qpos[3]);
    const y0 = yaw();
    D.set(0.5, 1); run(2);
    assert.ok(yaw() - y0 > 0.3, `turn > 0 must turn left (yaw ${y0.toFixed(2)} -> ${yaw().toFixed(2)})`);
    assert.ok(upright(data) > 0.95, 'tips over while turning');
    if (c.strafe) {
      const yawNow = yaw(), q0 = pos(data);
      D.set(0, 0, 1); run(2);
      const dx = pos(data)[0] - q0[0], dy = pos(data)[1] - q0[1];
      const left = -Math.sin(yawNow) * dx + Math.cos(yawNow) * dy;   // body +y
      assert.ok(left > 0.1, `strafe > 0 must move left (${left.toFixed(3)} m)`);
    }
    D.stop(); run(2);
    const p2 = pos(data); run(1);
    assert.ok(Math.hypot(pos(data)[0] - p2[0], pos(data)[1] - p2[1]) < 0.05, 'does not stop');
    assert.ok(!J.unstable(), 'state went NaN');
    model.delete(); data.delete();
  });
}
