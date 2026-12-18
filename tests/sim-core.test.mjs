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
  assert.equal(data.time, t0, 'kinematics never steps physics');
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
