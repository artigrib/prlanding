// Check a converted model folder with the browser's MuJoCo build, before (or after) it goes into sim/models/:
// the same contract, compile, hold-still and joint-sweep checks as tests/sim-models.test.mjs, plus a
// with-contacts pass (the arm must not explode against the floor or itself) and a short report.
//   node tools/robots-cad/check-model.mjs <folder with meta.json> [--quiet]
// Exit code 1 on any failure. Used by tools/robots-cad/test_cad2mjcf.py and while writing <id>-joints.json.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { validateMeta, checkModel } from '../../sim/core/meta.js';
import { loadMujoco, mountModel } from '../../sim/core/mujoco.js';
import { Joints } from '../../sim/core/joints.js';

const dir = path.resolve(process.argv[2] || '.');
const quiet = process.argv.includes('--quiet');
const read = async (url) => new Uint8Array(fs.readFileSync(url));
const base = pathToFileURL(path.join(dir, 'meta.json'));
const meta = JSON.parse(fs.readFileSync(base, 'utf8'));
const fails = [];
const fail = (m) => fails.push(m);

for (const e of validateMeta(meta, path.basename(dir))) fail('meta: ' + e);
const mj = await loadMujoco({ read });

async function run(contacts, body) {
  const { model, data } = await mountModel(mj, meta, base, { read });
  if (!contacts) model.opt.disableflags |= mj.mjtDisableBit ? mj.mjtDisableBit.mjDSBL_CONTACT.value : 16;
  const J = new Joints(mj, model, data, meta);
  try { return body(J, model, data); } finally { model.delete(); data.delete(); }
}

const report = await run(true, (J, m) => {
  for (const e of checkModel(meta, mj, m)) fail('model: ' + e);
  const q0 = J.list.map((j, i) => J.q(i));
  for (let k = 0; k < 60; k++) J.step(1 / 60);
  if (J.unstable()) fail('start pose: state went NaN');
  J.list.forEach((j, i) => { if (Math.abs(J.q(i) - q0[i]) > 0.15) fail(`start pose: ${j.name} drifts ${q0[i].toFixed(3)} -> ${J.q(i).toFixed(3)}`); });
  let mass = 0;
  for (let b = 1; b < m.nbody; b++) mass += m.body_mass[b];
  return { bodies: m.nbody - 1, joints: m.njnt, actuators: m.nu, meshes: m.nmesh, geoms: m.ngeom, mass: +mass.toFixed(3) };
});

// joint sweep without contacts: actuators and limits (as tests/sim-models.test.mjs)
const reach = await run(false, (J) => {
  const out = {};
  for (let i = 0; i < J.count; i++) {
    const j = J.list[i];
    const err = [];
    for (const end of [0.25, 0.75]) {
      const goal = j.lo + end * (j.hi - j.lo);
      J.set(i, goal);
      for (let k = 0; k < 150; k++) J.step(1 / 60);
      if (J.unstable()) { fail(`${j.name}: state went NaN`); break; }
      err.push(Math.abs(J.q(i) - goal) / (j.hi - j.lo));
      if (err.at(-1) >= 0.1) fail(`${j.name}: ${J.q(i).toFixed(3)} did not reach ${goal.toFixed(3)} (contacts off)`);
    }
    out[j.name] = Math.max(...err).toFixed(3);
    J.goHome();
    for (let k = 0; k < 120; k++) J.step(1 / 60);
  }
  return out;
});

// demonstration with contacts: 8 s of the page's demo motion must stay finite
await run(true, (J) => {
  J.play(true);
  for (let k = 0; k < 480; k++) { J.step(1 / 60); if (J.unstable()) { fail('demo with contacts: state went NaN'); break; } }
});

if (!quiet || fails.length) console.log(JSON.stringify({ id: meta.id, level: meta.level, ...report, reach }, null, 1));
for (const f of fails) console.error('FAIL ' + f);
process.exit(fails.length ? 1 : 0);
