// Physics of the whole robot, for every model: links do not pass through each other, a robot left alone or playing the
// demo motion does not turn by itself, wheels drive evenly and have no end stop. The self-collision pieces come from
// tools/robots-cad/collide.py. docs/pipeline/sim-models.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Joints, eachContact, selfDepth } from '../sim/core/joints.js';
import { Drive } from '../sim/core/drive.js';
import { walker } from '../sim/core/policy.js';
import { load, metaOf, modelIds } from './sim-node.mjs';

const SELF = 4;
const IDS = modelIds().filter((id) => metaOf(id).joints.length || metaOf(id).drive);
const setup = async (id) => {
  const { mj, meta, model: m, data: d, net } = await load(id), J = new Joints(mj, m, d, meta);
  const drive = !J.physics ? null : meta.gait ? walker(J, meta, net) : meta.drive ? new Drive(mj, m, d, meta.drive) : null;
  const root = Array.from({ length: m.njnt }, (_, j) => j).find((j) => m.jnt_type[j] === 0);
  const at = root === undefined ? -1 : m.jnt_qposadr[root];
  const pose = () => { const [x, y, , w, a, b, c] = d.qpos.subarray(at, at + 7); return { x, y, yaw: Math.atan2(2 * (w * c + a * b), 1 - 2 * (b * b + c * c)) }; };
  const run = (sec, each) => { for (let t = 0; t < sec - 1e-9; t += 1 / 60) { if (meta.gait && drive) drive.tick(1 / 60); J.step(1 / 60); if (each) each(); } };
  return { mj, meta, m, d, J, drive, pose, run, free: at >= 0, end: () => { m.delete(); d.delete(); } };
};
const deg = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * 180 / Math.PI;

for (const id of IDS) {
  test(`${id}: the demo motion and the way home keep links apart and do not turn the robot`, async () => {
    const s = await setup(id), start = s.free && s.pose();
    let deep = 0, turned = 0;
    const watch = () => { deep = Math.max(deep, selfDepth(s.m, s.d)); if (s.free) turned = Math.max(turned, deg(s.pose().yaw, start.yaw)); };
    s.run(1, watch);
    if (s.J.count) { s.J.play(true); s.run(8, watch); s.J.play(false); s.J.goHome(); s.run(3, watch); }
    assert.ok(!s.J.unstable());
    assert.ok(deep < 0.003, `links ${(deep * 1000).toFixed(1)} mm inside each other`);
    assert.ok(turned < 5, `turned by itself by ${turned.toFixed(0)}°`);
    s.end();
  });
}

for (const id of IDS.filter((x) => metaOf(x).stand)) {
  test(`${id}: a joint moved by hand does not topple the robot; home and walking put it down`, async () => {
    const s = await setup(id), up = () => 1 - 2 * (s.d.qpos[4] ** 2 + s.d.qpos[5] ** 2);
    let low = 1;
    const by = (i, dir) => { for (let k = 0; k < 60; k++) { s.J.byHand(i); s.J.nudge(i, dir * 0.015); s.run(1 / 60, () => { low = Math.min(low, up()); }); } };
    const knees = s.J.list.some((j) => /knee/.test(j.name));                 // otto has none: its hips and ankles are all there is
    for (const i of s.J.list.map((j, k) => k).filter((k) => !knees || /knee|hip_pitch|shoulder_pitch|head_yaw/.test(s.J.list[k].name))) {
      by(i, i % 2 ? 1 : -1);
      s.J.goHome(); s.run(3.5, () => { low = Math.min(low, up()); });
      assert.ok(!s.J.stand, `${s.J.list[i].name}: off the stand`);
      assert.ok(low > 0.95, `${s.J.list[i].name}: up ${low.toFixed(2)}`);
    }
    if (s.drive) {
      const x = s.pose().x;
      by(s.J.list.findIndex((j) => (knees ? /knee/ : /ankle/).test(j.name)), 1); s.drive.set(1, 0); s.run(4, () => { low = Math.min(low, up()); });
      assert.ok(low > 0.9 && s.pose().x > x + 0.3, `walks off the stand: up ${low.toFixed(2)}`);
      s.drive.stop(); s.run(0.3); s.J.goHome(); s.run(4, () => { low = Math.min(low, up()); });
      assert.ok(low > 0.9 && !s.J.stand, `home right after walking: up ${low.toFixed(2)}`);
    }
    s.end();
  });
}

for (const id of ['so102', 'koch', 'lekiwi', 'thor']) {
  test(`${id}: folding the arm onto itself ends in contact, not inside the robot`, async () => {
    const s = await setup(id), arm = s.J.list.map((j, i) => i).filter((i) => !s.J.list[i].grip);
    let deep = 0, touched = false;
    const watch = () => {
      deep = Math.max(deep, selfDepth(s.m, s.d));
      eachContact(s.d, (a, b) => { touched ||= s.m.geom_contype[a] === SELF && s.m.geom_contype[b] === SELF; });
    };
    // shoulder lift, elbow and wrist at their stops in every combination, each from the start pose
    for (let c = 0; c < 8; c++) {
      arm.slice(1, 4).forEach((i, k) => s.J.set(i, (c >> k) & 1 ? s.J.list[i].hi : s.J.list[i].lo));
      s.run(1.5, watch);
      s.J.goHome(); s.run(1, watch);
    }
    assert.ok(touched, 'the arm meets itself in some pose');
    assert.ok(deep < 0.006, `links ${(deep * 1000).toFixed(1)} mm inside each other`);
    assert.ok(!s.J.unstable());
    s.end();
  });
}

for (const id of IDS.filter((x) => metaOf(x).drive && !metaOf(x).gait)) {
  test(`${id}: drives straight and evenly, stands still after a stop`, async () => {
    const s = await setup(id), v = [];
    s.run(0.5);
    const a = s.pose();
    s.drive.set(1, 0); s.run(1.5);
    s.run(2, () => v.push(Math.hypot(s.d.qvel[0], s.d.qvel[1])));
    const mean = v.reduce((x, y) => x + y) / v.length, b = s.pose();
    assert.ok(Math.min(...v) > 0.5 * mean, `jerks: ${Math.min(...v).toFixed(3)} of ${mean.toFixed(3)} m/s`);
    assert.ok(deg(a.yaw, b.yaw) < 8, `turned by ${deg(a.yaw, b.yaw).toFixed(0)}° when driving straight`);
    s.drive.stop(); s.run(1.5);
    const c = s.pose(); s.run(2);
    const e = s.pose();
    assert.ok(Math.hypot(e.x - c.x, e.y - c.y) < 0.02 && deg(c.yaw, e.yaw) < 3, 'stands after a stop');
    s.end();
  });

  test(`${id}: wheels turn without an end stop`, async () => {
    const s = await setup(id), { mj, m } = s;
    for (let j = 0; j < m.njnt; j++) {
      const lo = m.jnt_range[2 * j], hi = m.jnt_range[2 * j + 1];
      if (m.jnt_limited[j]) assert.ok(hi - lo < 4 * Math.PI, `${mj.mj_id2name(m, mj.mjtObj.mjOBJ_JOINT.value, j)} locks after ${((hi - lo) / 2 / Math.PI).toFixed(0)} turns`);
    }
    s.end();
  });
}

const STEERED = IDS.filter((x) => metaOf(x).drive && metaOf(x).drive.steer);
for (const id of STEERED) {
  test(`${id}: steers quickly, evenly to both sides, and rolls without hopping`, async () => {
    const s = await setup(id), rate = [], F = 60;
    const wheels = new Set(s.drive.wheels.map((w) => s.m.jnt_bodyid[s.m.actuator_trnid[2 * w.a]]));
    s.run(0.5); s.drive.set(1, 0); s.run(1);
    let n = 0, down = 0;
    s.run(1, () => { n++; const on = new Set(); eachContact(s.d, (a, b) => { for (const g of [a, b]) if (wheels.has(s.m.geom_bodyid[g])) on.add(s.m.geom_bodyid[g]); }); down += on.size / wheels.size; });
    assert.ok(down / n > 0.9, `wheels on the floor ${(100 * down / n).toFixed(0)} % of the time`);
    for (const side of [1, -1]) { s.drive.set(1, side); s.run(1.5); let w = 0; s.run(1, () => { w += s.d.qvel[5] / F; }); rate.push(w * side); }
    assert.ok(Math.min(...rate) > 0.3 && Math.abs(rate[0] - rate[1]) < 0.1 * rate[0], `turns ${rate.map((x) => x.toFixed(2)).join(' / ')} rad/s left / right`);
    const lead = s.drive.servos[0], q = s.m.jnt_qposadr[s.m.actuator_trnid[2 * lead.a]];
    s.drive.set(1, 1); s.run(0.5);
    const goal = s.d.ctrl[lead.a] * lead.sign;
    assert.ok(Math.abs(s.d.qpos[q] - goal) < 0.2 * Math.abs(goal), `from full right to full left in half a second: ${s.d.qpos[q].toFixed(2)} of ${goal.toFixed(2)} rad`);
    s.end();
  });

  test(`${id}: turn without forward: a rover turns on the spot, a car stands`, async () => {
    const s = await setup(id), rover = s.drive.servos.length > 1;
    let tilt = 0;
    s.run(0.5); const a = s.pose();
    s.drive.set(0, 1); s.run(1, () => {});
    let w = 0; s.run(2, () => { w += s.d.qvel[5] / 120; const [, x, y] = s.d.qpos.subarray(3, 6); tilt = Math.max(tilt, Math.hypot(x, y)); });
    const b = s.pose(), far = Math.hypot(b.x - a.x, b.y - a.y);
    assert.equal(s.drive.spins, rover);
    if (rover) assert.ok(w > 0.3 && far < 0.3 && tilt < 0.05, `turns ${w.toFixed(2)} rad/s, ${far.toFixed(2)} m away, tilt ${tilt.toFixed(3)}`);
    else assert.ok(Math.abs(w) < 0.02 && far < 0.01, `creeps ${w.toFixed(3)} rad/s, ${(far * 1000).toFixed(0)} mm`);
    s.end();
  });
}

test('lekiwi: any moves of the arm, standing or driving, leave the robot on its wheels', async () => {
  const s = await setup('lekiwi'), { rng } = await import('../sim/core/tasks.js'), { resetPose } = await import('../sim/core/mujoco.js');
  for (const driving of [false, true]) for (let seed = 1; seed <= 4; seed++) {
    resetPose(s.mj, s.m, s.d, s.meta); s.J.resetTargets(); s.drive.stop(); s.drive.soft = null;
    const r = rng(seed); let goal = s.J.targets.slice(), up = 1;
    for (let f = 0; f < 600; f++) {
      if (f % 60 === 0) {
        goal = s.J.list.map((j) => (r() < 0.5 ? (r() < 0.5 ? j.lo : j.hi) : j.lo + (j.hi - j.lo) * r()));
        if (driving) s.drive.set(Math.round(r() * 2 - 1), Math.round(r() * 2 - 1), Math.round(r() * 2 - 1));
      }
      s.J.list.forEach((j, i) => s.J.nudge(i, Math.max(-0.015, Math.min(0.015, goal[i] - s.J.target(i)))));
      s.drive.tick(1 / 60); s.J.step(1 / 60);
      const [, x, y] = s.d.qpos.subarray(3, 7); up = Math.min(up, 1 - 2 * (x * x + y * y));
    }
    assert.ok(up > 0.9, `seed ${seed}${driving ? ', driving' : ''}: leans to ${(Math.acos(up) * 180 / Math.PI).toFixed(0)}°`);
  }
  s.J.dispose(); s.end();
});
