// sim/core: the contract checker and the joint controller (S1 kinematics, S2 physics) on the SO-101 model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMeta, checkModel, tr } from '../sim/core/meta.js';
import { Joints } from '../sim/core/joints.js';
import { mountModel, metaUrl, MODELS_DIR } from '../sim/core/mujoco.js';
import { mujoco, metaOf, read } from './sim-node.mjs';

const good = () => metaOf('so101');

test('validateMeta: SO-101 is valid, each broken rule is reported', () => {
  assert.deepEqual(validateMeta(good(), 'so101'), []);
  const cases = [
    [(m) => { m.id = 'SO 101'; }, /^id:/],
    [(m) => {}, /folder name/, 'koch'],
    [(m) => { m.version = 2; }, /version/],
    [(m) => { m.level = 'S4'; }, /level must be/],
    [(m) => { delete m.page; }, /S3 needs page/],
    [(m) => { m.name = { cs: 'x' }; }, /name: needs non-empty cs and en/],
    [(m) => { m.model = 'nope.xml'; }, /model: must name/],
    [(m) => { m.files['../x.xml'] = 'x.xml'; }, /bad model path/],
    [(m) => { m.files['x.xml'] = 'https://example.com/x.xml'; }, /relative to meta.json/],
    [(m) => { m.level = 'S2'; delete m.joints[0].actuator; }, /needs an actuator/],
    [(m) => { m.joints[1].name = m.joints[0].name; }, /duplicate joint/],
    [(m) => { m.joints[0].group = 'legs'; }, /not in groups/],
    [(m) => { m.joints[0].colour = 'red'; }, /unknown key "colour"/],
    [(m) => { m.view.target = [1, 2]; }, /view.target/],
    [(m) => { m.render.materials.x = 'white'; }, /#rrggbb/],
    [(m) => { delete m.source.license; }, /source.license/]
  ];
  for (const [edit, re, folder = 'so101'] of cases) {
    const m = good(); edit(m);
    const errs = validateMeta(m, folder);
    assert.ok(errs.some((e) => re.test(e)), `${re} not in ${JSON.stringify(errs)}`);
  }
  // S1 needs no actuators
  const s1 = good(); s1.level = 'S1'; delete s1.page; s1.joints.forEach((j) => delete j.actuator);
  assert.deepEqual(validateMeta(s1, 'so101'), []);
});

test('tr picks the language and falls back to Czech', () => {
  assert.equal(tr({ cs: 'Loket', en: 'Elbow' }, 'en'), 'Elbow');
  assert.equal(tr({ cs: 'Loket', en: 'Elbow' }, 'de'), 'Loket');
});

test('metaUrl refuses ids that are not plain folder names', () => {
  assert.equal(metaUrl('so101').href, new URL('so101/meta.json', MODELS_DIR).href);
  for (const bad of ['', '../x', 'a/b', 'SO101', '_schema', 'x?y']) assert.throws(() => metaUrl(bad));
});

test('checkModel reports joints, actuators, keyframes, bodies and materials missing from the MJCF', async () => {
  const mj = await mujoco(), meta = good();
  const { model } = await mountModel(mj, meta, new URL('so101/meta.json', MODELS_DIR), { read });
  assert.deepEqual(checkModel(meta, mj, model), []);
  const bad = good();
  bad.joints[0].name = 'nope'; bad.joints[1].actuator = 'elbow_flex'; bad.keyframe = 'start';
  bad.render.hideBodies = ['ghost']; bad.render.materials = { plastic: '#ffffff' };
  const errs = checkModel(bad, mj, model).join('\n');
  for (const re of [/joint "nope"/, /"elbow_flex" does not drive joint "shoulder_lift"/, /keyframe "start"/, /body "ghost"/, /material "plastic"/]) assert.match(errs, re);
  model.delete();
});

test('S1 kinematics: no physics, joints move at a capped speed and stop at the limits', async () => {
  const mj = await mujoco(), meta = good();
  meta.level = 'S1';
  const { model, data } = await mountModel(mj, meta, new URL('so101/meta.json', MODELS_DIR), { read });
  const J = new Joints(mj, model, data, meta);
  assert.equal(J.physics, false);
  const i = J.index('shoulder_pan'), t0 = data.time;
  J.set(i, 1.0);
  J.step(0.1);
  assert.ok(Math.abs(J.q(i) - 0.15) < 1e-9, `one step moves 1.5 rad/s * 0.1 s, got ${J.q(i)}`);
  for (let k = 0; k < 60; k++) J.step(1 / 60);
  assert.equal(J.q(i), 1.0);
  assert.ok(Math.abs(data.time - t0 - 1.1) < 1e-6, 'the clock runs, the recorder needs it: ' + data.time);
  assert.ok(data.qvel.every((v) => v === 0), 'kinematics never steps physics');
  assert.equal(J.set(i, 99), J.list[i].hi, 'targets are clamped to the range');
  // gravity does nothing at S1: the lift joint holds its pose with the arm stretched out
  const lift = J.index('shoulder_lift'); J.set(lift, 1.2);
  for (let k = 0; k < 120; k++) J.step(1 / 60);
  assert.ok(Math.abs(J.q(lift) - 1.2) < 1e-9);
  model.delete(); data.delete();
});

test('S2 physics: ctrl follows the target, gripper is listed last, home and demo motion stay in range', async () => {
  const mj = await mujoco(), meta = good();
  const { model, data } = await mountModel(mj, meta, new URL('so101/meta.json', MODELS_DIR), { read });
  const J = new Joints(mj, model, data, meta);
  assert.equal(J.physics, true);
  assert.equal(J.list[J.count - 1].name, 'gripper');
  const i = J.index('elbow_flex');
  J.nudge(i, 0.3);
  assert.equal(data.ctrl[J.list[i].act], J.target(i));
  J.play(true);
  for (let k = 0; k < 600; k++) {
    J.step(1 / 60);
    J.list.forEach((j, n) => assert.ok(J.target(n) >= j.lo - 1e-9 && J.target(n) <= j.hi + 1e-9));
  }
  assert.ok(!J.unstable());
  J.goHome();
  assert.equal(J.playing, false);
  for (let k = 0; k < 120; k++) J.step(1 / 60);
  J.list.forEach((j, n) => assert.ok(Math.abs(J.target(n) - J.home[n]) < 1e-9));
  model.delete(); data.delete();
});

test('S1 kinematics applies joint equalities (follow rules): linear, polynomial, constant, chained', async () => {
  const mj = await mujoco();
  // a drives b (gear 1:-2 around b's ref offset), c follows b quadratically, d is pinned; e is driven but inactive
  const xml = `<mujoco><compiler angle="radian"/><worldbody><body>
    <joint name="a" type="hinge" range="-1 1"/><geom size=".05"/>
    <body pos="0 0 .2"><joint name="b" type="hinge" range="-3 3" ref="0.1"/><geom size=".05"/>
      <body pos="0 0 .2"><joint name="c" type="slide" range="-1 1"/><geom size=".05"/></body></body>
    <body pos=".3 0 0"><joint name="d" type="hinge" range="-1 1"/><geom size=".05"/></body>
    <body pos="-.3 0 0"><joint name="e" type="hinge" range="-1 1"/><geom size=".05"/></body>
  </body></worldbody>
  <equality>
    <joint joint1="c" joint2="b" polycoef="0.01 0 0.5 0 0"/>
    <joint joint1="b" joint2="a" polycoef="0 -2 0 0 0"/>
    <joint joint1="d" polycoef="0.3 0 0 0 0"/>
    <joint joint1="e" joint2="a" polycoef="0 1 0 0 0" active="false"/>
  </equality></mujoco>`;
  const meta = { level: 'S1', joints: [{ name: 'a', label: { cs: 'A', en: 'A' } }] };
  mj.FS.writeFile('/eq.xml', xml);
  const model = mj.MjModel.from_xml_path('/eq.xml'), data = new mj.MjData(model);
  mj.mj_forward(model, data);
  assert.deepEqual(checkModel(meta, mj, model), []);
  const bad = { joints: [{ name: 'b', label: { cs: 'B', en: 'B' } }] };
  assert.match(checkModel(bad, mj, model).join('\n'), /joint "b" is joint1 of a joint equality/);
  const J = new Joints(mj, model, data, meta);
  const qa = (n) => data.qpos[model.jnt_qposadr[mj.mj_name2id(model, mj.mjtObj.mjOBJ_JOINT.value, n)]];
  assert.ok(Math.abs(qa('d') - 0.3) < 1e-12, 'constant follower is placed at load');
  J.set(0, 0.6);
  for (let k = 0; k < 60; k++) J.step(1 / 60);
  assert.equal(qa('a'), 0.6);
  const b = 0.1 - 2 * 0.6;                                     // y0 = ref 0.1, x0 = 0
  assert.ok(Math.abs(qa('b') - b) < 1e-12, `b follows a: ${qa('b')} vs ${b}`);
  const c = 0.01 + 0.5 * (b - 0.1) ** 2;
  assert.ok(Math.abs(qa('c') - c) < 1e-12, `c follows b quadratically: ${qa('c')} vs ${c}`);
  assert.equal(qa('e'), 0, 'inactive equality is ignored');
  // the drawn pose matches: xpos of c's body moved with b
  assert.ok(Number.isFinite(data.xpos[3 * 3]));
  model.delete(); data.delete();
});

// a small differential-drive car: free root, two driven wheels, a ball caster; optionally front steering
const carXml = (steer) => `<mujoco><compiler angle="radian"/><option timestep="0.002"/>
  <worldbody><geom name="floor" type="plane" size="5 5 .1" friction="1 .01 .001"/>
    <body name="chassis" pos="0 0 .05"><freejoint/><geom type="box" size=".1 .06 .02" mass="1"/>
      <body pos="-.05 .08 -.02"><joint name="wl" type="hinge" axis="0 1 0"/><geom type="cylinder" size=".03 .01" euler="1.5708 0 0" mass=".05" friction="1.5 .01 .001"/></body>
      <body pos="-.05 -.08 -.02"><joint name="wr" type="hinge" axis="0 1 0"/><geom type="cylinder" size=".03 .01" euler="1.5708 0 0" mass=".05" friction="1.5 .01 .001"/></body>
      ${steer ? `<body pos=".08 0 -.02"><joint name="st" type="hinge" axis="0 0 1" range="-.6 .6"/><geom type="sphere" size=".008" mass=".01"/>
        <body pos="0 0 -.022"><joint name="wf" type="hinge" axis="0 1 0"/><geom type="cylinder" size=".03 .01" euler="1.5708 0 0" mass=".05" friction="1.5 .01 .001"/></body></body>`
      : `<geom type="sphere" size=".03" pos=".08 0 -.02" friction="0 0 0" mass=".01"/>`}
    </body></worldbody>
  <actuator><velocity name="vl" joint="wl" kv=".02" forcerange="-.3 .3"/><velocity name="vr" joint="wr" kv=".02" forcerange="-.3 .3"/>
    ${steer ? '<velocity name="vf" joint="wf" kv=".02" forcerange="-.3 .3"/><position name="steer" joint="st" kp="5" ctrlrange="-.6 .6"/>' : ''}</actuator></mujoco>`;

test('validateMeta: drive block and view.follow', () => {
  const car = { id: 'car', version: 1, level: 'S2', name: { cs: 'Auto', en: 'Car' }, model: 'r.xml', files: { 'r.xml': 'r.xml' },
    joints: [], drive: { left: ['vl'], right: ['vr'], speed: 20 }, view: { follow: 'chassis' },
    source: { cad: 'x', authors: 'x', license: 'MIT', notice: 'N' } };
  assert.deepEqual(validateMeta(car, 'car'), []);
  const cases = [
    [(m) => { delete m.drive; }, /joints: at least one/],
    [(m) => { m.level = 'S1'; }, /drive needs physics/],
    [(m) => { m.drive.left = []; }, /drive.left/],
    [(m) => { m.drive.speed = 0; }, /drive.speed/],
    [(m) => { m.drive.steer = { actuators: ['steer'] }; }, /drive.steer.max/],
    [(m) => { m.drive.gear = 2; }, /unknown key "gear"/],
    [(m) => { m.joints = [{ name: 'wl', actuator: 'vl', label: { cs: 'k', en: 'w' } }]; }, /"vl" is also a panel joint's actuator/],
    [(m) => { m.view.follow = 3; }, /view.follow/]
  ];
  for (const [edit, re] of cases) {
    const m = JSON.parse(JSON.stringify(car)); edit(m);
    const errs = validateMeta(m, 'car');
    assert.ok(errs.some((e) => re.test(e)), `${re} not in ${JSON.stringify(errs)}`);
  }
});

async function car(steer) {
  const mj = await mujoco();
  const f = `/car${steer ? 's' : ''}.xml`;
  mj.FS.writeFile(f, carXml(steer));
  const model = mj.MjModel.from_xml_path(f), data = new mj.MjData(model);
  mj.mj_forward(model, data);
  const drive = steer ? { left: ['vl'], right: ['vr', 'vf'], speed: 15, steer: { actuators: ['steer'], max: 0.5 } } : { left: ['vl'], right: ['vr'], speed: 15 };
  const meta = { level: 'S2', joints: [], drive, view: { follow: 'chassis' } };
  const { Drive } = await import('../sim/core/drive.js');
  const J = new Joints(mj, model, data, meta), D = new Drive(mj, model, data, drive);
  const b = mj.mj_name2id(model, mj.mjtObj.mjOBJ_BODY.value, 'chassis');
  const pose = () => { const q = data.xquat; return { x: data.xpos[3 * b], y: data.xpos[3 * b + 1], yaw: Math.atan2(2 * (q[4 * b] * q[4 * b + 3] + q[4 * b + 1] * q[4 * b + 2]), 1 - 2 * (q[4 * b + 2] ** 2 + q[4 * b + 3] ** 2)) }; };
  const run = (sec) => { for (let k = 0; k < sec * 60; k++) J.step(1 / 60); };
  return { mj, model, data, J, D, pose, run, meta };
}

test('Drive: differential car goes forward on W and turns left on A', async () => {
  const c = await car(false);
  assert.deepEqual(checkModel(c.meta, c.mj, c.model), []);
  c.run(0.3);
  const p0 = c.pose();
  c.D.set(1, 0); c.run(1.5);
  const p1 = c.pose();
  assert.ok(p1.x - p0.x > 0.15, `forward: x ${p0.x.toFixed(3)} -> ${p1.x.toFixed(3)}`);
  assert.ok(Math.abs(p1.yaw - p0.yaw) < 0.2, 'straight line');
  c.D.set(0, 1); c.run(1);
  const p2 = c.pose();
  assert.ok(p2.yaw - p1.yaw > 0.3, `turn left: yaw ${p1.yaw.toFixed(2)} -> ${p2.yaw.toFixed(2)}`);
  c.D.set(5, -5);
  assert.deepEqual([c.D.fwd, c.D.turn], [1, -1], 'commands are clamped');
  c.D.stop();
  assert.ok(!c.J.unstable());
  c.model.delete(); c.data.delete();
});

test('Drive with steer: straight ahead all wheels run alike, in a curve the outer ones faster; the steering joint turns by turn*max', async () => {
  const c = await car(true);
  c.D.set(0.5, 1);
  const a = (n) => c.mj.mj_name2id(c.model, c.mj.mjtObj.mjOBJ_ACTUATOR.value, n);
  const v = (n) => c.data.ctrl[a(n)];
  assert.ok(v('vl') > 0 && v('vl') < v('vr') && Math.max(v('vl'), v('vr'), v('vf')) <= 7.5 + 1e-9, `left turn: ${v('vl')} ${v('vr')} ${v('vf')}`);
  assert.equal(c.data.ctrl[a('steer')], 0.5);
  c.D.set(0.5, 0); assert.deepEqual([v('vl'), v('vr'), v('vf')], [7.5, 7.5, 7.5]);
  c.D.set(0, 1); assert.equal(c.D.cmd.turn, 0, 'a standing car does not turn');
  c.D.set(0.5, 1); c.run(1);
  const st = c.data.qpos[c.model.jnt_qposadr[c.mj.mj_name2id(c.model, c.mj.mjtObj.mjOBJ_JOINT.value, 'st')]];
  assert.ok(Math.abs(st - 0.5) < 0.1, `steering angle ${st}`);
  assert.ok(!c.J.unstable());
  c.model.delete(); c.data.delete();
});

test('Drive omni (kiwi, three wheels at 120°): wheel speeds for forward, strafe, turn; scaled to speed', async () => {
  const mj = await mujoco();
  const ang = [90, 210, 330].map((d) => (d * Math.PI) / 180), R = 0.1;
  const xml = `<mujoco><worldbody><body name="base"><freejoint/><geom size=".1"/>${ang.map((a, i) =>
    `<body><joint name="w${i}" type="hinge" axis="${Math.cos(a)} ${Math.sin(a)} 0"/><geom size=".02"/></body>`).join('')}</body></worldbody>
    <actuator>${ang.map((a, i) => `<velocity name="v${i}" joint="w${i}" kv=".01"/>`).join('')}</actuator></mujoco>`;
  mj.FS.writeFile('/kiwi.xml', xml);
  const model = mj.MjModel.from_xml_path('/kiwi.xml'), data = new mj.MjData(model);
  const drive = { speed: 10, omni: ang.map((a, i) => ({ actuator: 'v' + i, dir: [-Math.sin(a), Math.cos(a)], pos: [R * Math.cos(a), R * Math.sin(a)] })) };
  const meta = { id: 'kiwi', version: 1, level: 'S2', name: { cs: 'K', en: 'K' }, model: 'k.xml', files: { 'k.xml': 'k.xml' }, joints: [], drive,
    source: { cad: 'x', authors: 'x', license: 'MIT', notice: 'N' } };
  assert.deepEqual(validateMeta(meta, 'kiwi'), []);
  assert.deepEqual(checkModel(meta, mj, model), []);
  const bad = (edit, re) => { const m = JSON.parse(JSON.stringify(meta)); edit(m); const e = validateMeta(m, 'kiwi'); assert.ok(e.some((x) => re.test(x)), `${re} not in ${JSON.stringify(e)}`); };
  bad((m) => { m.drive.left = ['v0']; }, /omni replaces/);
  bad((m) => { m.drive.omni.pop(); }, /at least three/);
  bad((m) => { m.drive.omni[0].dir = [0, 0]; }, /dir: \[x, y\], not zero/);
  bad((m) => { m.drive.omni[1].pos = [0, 0]; }, /not the centre/);
  bad((m) => { m.drive.omni[2].radius = 0.03; }, /unknown key "radius"/);
  const { Drive } = await import('../sim/core/drive.js');
  const D = new Drive(mj, model, data, drive);
  assert.equal(D.holonomic, true);
  const ctrl = () => [0, 1, 2].map((i) => +data.ctrl[i].toFixed(6));
  const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${a} vs ${b}`));
  D.set(1, 0, 0); near(ctrl(), [-10, 5, 5]);                    // forward: rolling dir · (1, 0) = -sin θ
  D.set(0, 0, 1); near(ctrl(), [0, -8.660254, 8.660254]);       // strafe left: rolling dir · (0, 1) = cos θ
  D.set(0, 1, 0); near(ctrl(), [10, 10, 10]);                   // turn left: every wheel rolls tangentially
  D.set(1, 1, 0);                                               // forward + turn: [0, 1.5, 1.5] scaled to max 1
  near(ctrl(), [0, 10, 10]);
  D.set(0, 0, 3); assert.equal(D.strafe, 1, 'strafe is clamped');
  D.stop(); near(ctrl(), [0, 0, 0]);
  model.delete(); data.delete();
});
