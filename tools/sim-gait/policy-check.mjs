// The hard set for a model that walks with a trained policy (meta.gait.policy). Prints falls and speeds.
//   node tools/sim-gait/policy-check.mjs bhl speed            each command from a settled stance, in full and in part
//   node tools/sim-gait/policy-check.mjs bhl push [seed] [m/s] 30 pushes while walking (15–40 cm/s, or the speed given)
//   node tools/sim-gait/policy-check.mjs bhl keys [seed] [n]   n runs of 12 random commands at 30, 60 and 144 fps, then a stop
//                                                              (HARSH=1: forward, turn and strafe always all at full)
import { load } from '../../tests/sim-node.mjs';
import { Joints } from '../../sim/core/joints.js';
import { walker } from '../../sim/core/policy.js';

const [id = 'bhl', what = 'speed', seed0, arg] = process.argv.slice(2), FPS = [30, 60, 144];
const { mj, model: m, data: d, meta, net } = await load(id), J = new Joints(mj, m, d, meta), G = walker(J, meta, net);
let seed = +seed0 || 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
let low = 1;
const reset = () => { G.stop(); mj.mj_resetDataKeyframe(m, d, 0); mj.mj_forward(m, d); J.resetTargets(); G.apply(); low = 1; };
/** Walk by cmd for sec seconds; false when it fell. push: { t, v: [x, y] } */
const go = (cmd, sec, fps = 60, push = null) => {
  G.set(...cmd);
  for (let t = 0; t < sec; t += 1 / fps) {
    if (push && t >= push.t) { d.qvel[0] += push.v[0]; d.qvel[1] += push.v[1]; push = null; }
    G.tick(1 / fps); J.step(1 / fps);
    low = Math.min(low, 1 - 2 * (d.qpos[4] ** 2 + d.qpos[5] ** 2));
    if (low < 0.8) return false;
  }
  return true;
};
let falls = 0, total = 0;
const count = (ok, text) => { total++; if (!ok) falls++; if (!ok || what === 'speed') console.log(ok ? 'ok  ' : 'FALL', text); };

if (what === 'speed') for (const [k, name] of ['forward', 'turn', 'strafe'].entries()) for (const v of [0.15, 0.3, 0.5, 1, -0.15, -0.3, -0.5, -1]) {
  reset(); go([1, 0, 0], 0.6); go([0, 0, 0], 3);
  const [x, y] = d.qpos, h = G.yaw(), T = 6, cmd = [0, 0, 0]; let turned = 0, last = h; cmd[k] = v;
  let ok = true; for (let i = 0; i < 60 && ok; i++) { ok = go(cmd, T / 60 - 1e-9); const a = G.yaw(); turned += Math.atan2(Math.sin(a - last), Math.cos(a - last)); last = a; }
  const dx = d.qpos[0] - x, dy = d.qpos[1] - y, c = Math.cos(h), s = Math.sin(h);
  count(ok, `${name} ${v}: ${(dx * c + dy * s) / T >= 0 ? ' ' : ''}${((dx * c + dy * s) / T).toFixed(2)} m/s ahead, ${((dy * c - dx * s) / T).toFixed(2)} m/s left, ${(turned / T * 180 / Math.PI).toFixed(0)} °/s`);
}
if (what === 'push') for (let i = 0; i < 30; i++) {
  const a = 2 * Math.PI * rnd(), v = +arg || 0.15 + 0.25 * rnd(), cmd = [[1, 0, 0], [-1, 0, 0], [0, 0, 0]][i % 3];
  reset(); go([1, 0, 0], 0.5);
  count(go(cmd, 8, FPS[i % 3], { t: 2 + 3 * rnd(), v: [v * Math.cos(a), v * Math.sin(a)] }), `${cmd} push ${v.toFixed(2)} m/s at ${(a * 57.3).toFixed(0)}°`);
}
if (what === 'keys') for (let i = 0; i < (+arg || 30); i++) {
  const key = () => (process.env.HARSH ? (rnd() < 0.5 ? -1 : 1) : [-1, 0, 0, 1][Math.floor(4 * rnd())]), log = [];
  reset(); let ok = true;
  for (let s = 0; s < 12 && ok; s++) { const c = [key(), key(), key()]; log.push(c.join()); ok = go(c, 0.1 + 3 * rnd(), FPS[Math.floor(3 * rnd())]); }
  count(ok && go([0, 0, 0], 5), log.join(' | '));
}
console.log(`${id} ${what}: ${falls} falls of ${total}`);
process.exit(0);
