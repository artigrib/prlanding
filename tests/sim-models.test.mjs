// Every model in sim/models/ keeps the contract (sim/models/_schema, docs/pipeline/sim-models.md) and loads in MuJoCo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validateMeta, checkModel } from '../sim/core/meta.js';
import { Joints } from '../sim/core/joints.js';
import { MODELS_DIR } from '../sim/core/mujoco.js';
import { load, metaOf, modelIds } from './sim-node.mjs';

const SIM = new URL('../sim/', import.meta.url);
const ROBOTS = JSON.parse(fs.readFileSync(new URL('../data/robots/_order.json', import.meta.url), 'utf8')).robots;
const ids = modelIds();

test('sim/models/index.json lists exactly the model folders', () => {
  const idx = JSON.parse(fs.readFileSync(new URL('index.json', MODELS_DIR), 'utf8'));
  assert.deepEqual([...idx.models].sort(), ids);
});

for (const id of ids) {
  test(`${id}: meta.json keeps the contract`, () => {
    const meta = metaOf(id);
    assert.deepEqual(validateMeta(meta, id), []);
    assert.ok(ROBOTS.includes(id), `${id} is not a robot of data/robots/_order.json`);
  });

  test(`${id}: every file exists inside sim/, NOTICE and licence are present`, () => {
    const meta = metaOf(id), base = new URL(id + '/meta.json', MODELS_DIR);
    for (const [p, u] of Object.entries(meta.files)) {
      const f = new URL(u, base);
      assert.ok(f.href.startsWith(SIM.href), `files["${p}"] leaves sim/: ${u}`);
      assert.ok(fs.existsSync(f), `files["${p}"] missing: ${u}`);
    }
    const notice = new URL(meta.source.notice, base);
    assert.ok(fs.existsSync(notice), 'NOTICE missing');
    assert.ok(fs.existsSync(new URL('LICENSE', base)) || /Licen[cs]e/i.test(fs.readFileSync(notice, 'utf8')), 'licence text or licence line missing');
  });

  test(`${id}: MJCF compiles, matches meta, holds still in the start pose`, async () => {
    const { mj, meta, model, data } = await load(id);
    assert.deepEqual(checkModel(meta, mj, model), []);
    const J = new Joints(mj, model, data, meta);
    const q0 = J.list.map((j, i) => J.q(i));
    for (let k = 0; k < 60; k++) J.step(1 / 60);       // one second
    assert.ok(!J.unstable(), 'state went NaN');
    J.list.forEach((j, i) => assert.ok(Math.abs(J.q(i) - q0[i]) < 0.15, `${j.name} drifts from the start pose: ${q0[i]} -> ${J.q(i)}`));
    model.delete(); data.delete();
  });

  // contacts off: this checks actuators and limits, not whether the arm hits the floor on the way
  test(`${id}: every joint follows its target across its range (contacts off)`, async () => {
    const { mj, meta, model, data } = await load(id);
    model.opt.disableflags |= mj.mjtDisableBit ? mj.mjtDisableBit.mjDSBL_CONTACT.value : 16;
    const J = new Joints(mj, model, data, meta);
    J.light = false;                 // servos alone, without the balance guard of a small omni base
    for (let i = 0; i < J.count; i++) {
      const j = J.list[i];
      for (const end of [0.25, 0.75]) {
        const goal = j.lo + end * (j.hi - j.lo);
        J.set(i, goal);
        for (let k = 0; k < 150; k++) J.step(1 / 60);
        assert.ok(!J.unstable(), `${j.name}: state went NaN`);
        assert.ok(Math.abs(J.q(i) - goal) < 0.1 * (j.hi - j.lo), `${j.name}: ${J.q(i).toFixed(3)} did not reach ${goal.toFixed(3)}`);
      }
      J.goHome();
      for (let k = 0; k < 120; k++) J.step(1 / 60);
    }
    model.delete(); data.delete();
  });

  test(`${id}: coupled joints start where their coupling puts them`, async () => {
    const { mj, model, data } = await load(id);
    for (let e = 0; e < model.neq; e++) {
      if (model.eq_type[e] !== mj.mjtEq.mjEQ_JOINT.value) continue;
      const a = model.eq_obj1id[e], b = model.eq_obj2id[e], c = model.eq_data.subarray(e * (model.eq_data.length / model.neq));
      const x = b >= 0 ? data.qpos[model.jnt_qposadr[b]] - model.qpos0[model.jnt_qposadr[b]] : 0;
      const want = model.qpos0[model.jnt_qposadr[a]] + c[0] + c[1] * x + c[2] * x ** 2 + c[3] * x ** 3 + c[4] * x ** 4;
      assert.ok(Math.abs(data.qpos[model.jnt_qposadr[a]] - want) < 1e-3, `equality ${e}: joint starts at ${data.qpos[model.jnt_qposadr[a]]}, its coupling wants ${want}`);
    }
    model.delete(); data.delete();
  });
}

for (const id of ids.filter((x) => (metaOf(x).tasks?.tips || []).length && metaOf(x).tasks.tips.length < 3)) {
  test(`${id}: the arm settles after a move instead of swinging on`, async () => {
    const { mj, meta, model, data } = await load(id), J = new Joints(mj, model, data, meta);
    model.opt.disableflags |= mj.mjtDisableBit ? mj.mjtDisableBit.mjDSBL_CONTACT.value : 16;
    for (let i = 0; i < J.count; i++) {
      const j = J.list[i]; if (j.type === 'slide' || j.grip) continue;
      J.goHome(); for (let k = 0; k < 90; k++) J.step(1 / 60);
      const goal = J.target(i) + (J.target(i) + 0.4 < j.hi ? 0.4 : -0.4), side = Math.sign(goal - J.target(i)); let over = 0;
      J.set(i, goal);
      for (let k = 0; k < 90; k++) { J.step(1 / 60); over = Math.max(over, (J.q(i) - goal) * side); }
      const a = J.q(i); let swing = 0; for (let k = 0; k < 30; k++) { J.step(1 / 60); swing = Math.max(swing, Math.abs(J.q(i) - a)); }
      assert.ok(over < 0.12 && swing < 0.02, `${j.name}: ${over.toFixed(3)} rad too far, still moving ${swing.toFixed(3)} rad after 1.5 s`);
    }
    model.delete(); data.delete();
  });
}
