// What the simulation draws (meta.render.visual, docs/pipeline/sim-models.md): every converted model has detailed
// meshes, they sit where the physics meshes sit, look like the CAD and stay light enough for a phone. The .msh meshes
// are simplified for physics; drawn, they look crumpled (LeKiwi's wheels were black lumps, 2026-12-21).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MODELS_DIR } from '../sim/core/mujoco.js';
import { load, metaOf, modelIds } from './sim-node.mjs';
import { readVisual, crumpled } from './sim-glb.mjs';

const MAX_BYTES = 1_500_000;       // the converter aims at 900 kB (VIS_BYTES); Berkeley Humanoid Lite needs 1.4 MB
// share of the surface that no longer faces where the CAD surface did: 0–8 % now, 18–56 % at the physics budget
const MAX_CRUMPLED = 0.1;
const MESH = 7;

for (const id of modelIds().filter((d) => metaOf(d).source.joints)) {        // models from tools/robots-cad/cad2mjcf.py
  const file = () => new URL(`${id}/${metaOf(id).render.visual}`, MODELS_DIR);

  test(`${id}: draws detailed meshes, small enough for a phone`, () => {
    const r = metaOf(id).render;
    assert.ok(r && r.visual, 'render.visual missing: the page would draw the physics meshes; run cad2mjcf.py without --no-visual');
    const size = fs.statSync(file()).size;
    assert.ok(size <= MAX_BYTES, `${size} bytes, limit ${MAX_BYTES}`);
  });

  test(`${id}: detailed meshes keep the CAD surface`, async () => {
    const meshes = await readVisual(file());
    const c = crumpled([...meshes.values()]);
    assert.ok(c <= MAX_CRUMPLED, `${(100 * c).toFixed(1)} % of the surface is crumpled, limit ${100 * MAX_CRUMPLED} %`);
  });

  test(`${id}: every drawn mesh has its detailed twin in the same place`, async () => {
    const meshes = await readVisual(file());
    const { mj, model: m, data } = await load(id);
    const q = [0, 0, 0, 0];
    for (let g = 0; g < m.ngeom; g++) {
      if (m.geom_type[g] !== MESH || m.geom_group[g] > 2) continue;
      const k = m.geom_dataid[g], name = mj.mj_id2name(m, mj.mjtObj.mjOBJ_MESH.value, k), v = meshes.get(name);
      assert.ok(v, `no node "${name}" in the GLB`);
      // physics vertices back in the .msh frame: mesh_pos + mesh_quat * v
      for (let i = 0; i < 4; i++) q[i] = m.mesh_quat[4 * k + i];
      const box = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
      for (let i = m.mesh_vertadr[k]; i < m.mesh_vertadr[k] + m.mesh_vertnum[k]; i++) {
        const p = rotate(q, [m.mesh_vert[3 * i], m.mesh_vert[3 * i + 1], m.mesh_vert[3 * i + 2]]);
        for (let a = 0; a < 3; a++) {
          const x = p[a] + m.mesh_pos[3 * k + a];
          box[0][a] = Math.min(box[0][a], x); box[1][a] = Math.max(box[1][a], x);
        }
      }
      // one-sided: the physics budget dropped whole small pieces of some meshes (a servo of koch's upper arm)
      const size = Math.hypot(...[0, 1, 2].map((a) => v.box[1][a] - v.box[0][a]));
      for (const e of [0, 1]) for (let a = 0; a < 3; a++) {
        const d = e ? box[1][a] - v.box[1][a] : v.box[0][a] - box[0][a];
        assert.ok(d < 0.05 * size + 0.002, `${name}: the physics mesh sticks out by ${(1000 * d).toFixed(1)} mm`);
      }
    }
    m.delete(); data.delete();
  });
}

function rotate([w, x, y, z], [a, b, c]) {
  const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a);
  return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx];
}
