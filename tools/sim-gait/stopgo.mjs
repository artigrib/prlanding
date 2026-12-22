// Key mashing: N random sequences of 12 commands (0.3–3.3 s each, random frame rate), then a stop.
//   N=30 S=5 node tools/sim-gait/stopgo.mjs <params.json>
import { L, gaitOf } from './lib.mjs';
import { Joints } from '../../sim/core/joints.js';
import { Gait } from '../../sim/core/gait.js';
import fs from 'node:fs';
const { mj, model: m, data: d, meta } = L, g = gaitOf(JSON.parse(fs.readFileSync(process.argv[2], 'utf8')));
let seed = +process.env.S || 9; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
let falls = 0;
for (let trial = 0; trial < (+process.env.N || 10); trial++) {
  mj.mj_resetDataKeyframe(m, d, 0); mj.mj_forward(m, d);
  const J = new Joints(mj, m, d, meta), G = new Gait(J, g); let minUp = 1;
  for (let seg = 0; seg < 12; seg++) {
    const cmds = [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [1, 0.5, 0], [0.5, 0, 0]], c = cmds[Math.floor(rnd() * cmds.length)];
    G.set(...c); const T = 0.3 + 3 * rnd(), dt = [1 / 30, 1 / 60, 1 / 144][Math.floor(rnd() * 3)];
    let su = 1; for (let t = 0; t < T; t += dt) { G.tick(dt); J.step(dt); su = Math.min(su, 1 - 2 * (d.qpos[4] ** 2 + d.qpos[5] ** 2)); } minUp = Math.min(minUp, su); if (process.env.V) console.log(" ", c.join(), T.toFixed(2), Math.round(1/dt), su.toFixed(2));
  }
  G.stop(); for (let t = 0; t < 5; t += 1 / 60) { G.tick(1 / 60); J.step(1 / 60); minUp = Math.min(minUp, 1 - 2 * (d.qpos[4] ** 2 + d.qpos[5] ** 2)); }
  if (minUp < 0.8) falls++;
  if (minUp < 0.8) console.log("trial", trial, "minUp", minUp.toFixed(2));
}
console.log('falls', falls, '/', +process.env.N || 10);
process.exit(0);
