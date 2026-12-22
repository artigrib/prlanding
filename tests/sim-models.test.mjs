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
}
