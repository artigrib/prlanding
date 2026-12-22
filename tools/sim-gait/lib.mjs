// tools/sim-gait — searching a gait for a two-legged model of sim/models/ (duck, bhl) in MuJoCo under node.
// gaitOf(P) turns a few physical parameters into a meta.gait block (sim/core/gait.js): crouch a, stride s with ankle
// share c, lift l at phase pl, lateral sway r at phase pr, turn yaw, and balance feedback gains on the body tilt
// (hip kh/kdh, ankle ka/kda, hip roll kr/kdr, ankle roll kar/kdar), heading hold = { rate, k }. run() walks it from the stance; seq() plays a
// list of commands. ROBOT=duck|bhl. Docs: docs/pipeline/sim-tasks.md, "Походка".
import { load } from '../../tests/sim-node.mjs';
import { Joints } from '../../sim/core/joints.js';
import { Gait } from '../../sim/core/gait.js';
import fs from 'node:fs';
export const L = await load(process.env.ROBOT || 'duck');
const { mj, model: m, data: d, meta } = L;
const ROBOT = process.env.ROBOT || 'duck';
const CFG = {
  duck: { n: (s, p) => ({ hip: `${s}_hip_pitch`, knee: `${s}_knee`, ankle: `${s}_ankle`, roll: `${s}_hip_roll`, yaw: `${s}_hip_yaw` })[p],
    SG: { hip: { left: -1, right: 1 }, knee: { left: -1, right: -1 }, ankle: { left: -1, right: -1 } }, bend: 1 },
  bhl: { n: (s, p) => ({ hip: `leg_${s}_hip_pitch`, knee: `leg_${s}_knee_pitch`, ankle: `leg_${s}_ankle_pitch`, roll: `leg_${s}_hip_roll`, yaw: `leg_${s}_hip_yaw`, aroll: `leg_${s}_ankle_roll` })[p],
    SG: { hip: { left: 1, right: 1 }, knee: { left: 1, right: 1 }, ankle: { left: 1, right: 1 } }, bend: -1 },
}[ROBOT];
const SG = CFG.SG, N = CFG.n, B = CFG.bend;
const r4 = (v) => +v.toFixed(4);
export function gaitOf(P) {
  const joints = [];
  for (const [side, off] of [['left', 0], ['right', Math.PI]]) {
    const R = (part, x) => SG[part][side] * x;
    joints.push({ joint: N(side, 'hip'), base: r4(R('hip', B * P.a)), waves: [
      { amp: r4(R('hip', -P.s)), phase: r4(off), wave: 'sin', by: P.td ? { fwd: 1, turn: r4(side === 'left' ? -P.td : P.td) } : { fwd: 1 } },
      { amp: r4(R('hip', B * P.l)), phase: r4(off + P.pl), wave: 'lift', by: 'any' }],
      fb: { pitch: r4(R('hip', P.kh)), dpitch: r4(R('hip', P.kdh)) } });
    joints.push({ joint: N(side, 'knee'), base: r4(R('knee', -2 * B * P.a)), waves: [
      { amp: r4(R('knee', -2 * B * P.l)), phase: r4(off + P.pl), wave: 'lift', by: 'any' }] });
    joints.push({ joint: N(side, 'ankle'), base: r4(R('ankle', B * P.a)), waves: [
      { amp: r4(R('ankle', P.c * P.s)), phase: r4(off), wave: 'sin', by: { fwd: 1 } },
      { amp: r4(R('ankle', B * P.l)), phase: r4(off + P.pl), wave: 'lift', by: 'any' }],
      fb: { pitch: r4(R('ankle', P.ka)), dpitch: r4(R('ankle', P.kda)) } });
    joints.push({ joint: N(side, 'roll'), base: 0, waves: [{ amp: r4(P.r), phase: r4(P.pr), wave: 'sin', by: 'any' }],
      fb: { roll: r4(P.kr), droll: r4(P.kdr) } });
    if (CFG.n(side, 'aroll')) joints.push({ joint: N(side, 'aroll'), base: 0, waves: [{ amp: r4(P.ar || 0), phase: r4(P.pr), wave: 'sin', by: 'any' }], fb: { roll: r4(P.kar || 0), droll: r4(P.kdar || 0) } });
    if (P.yaw) joints.push({ joint: N(side, 'yaw'), base: 0, waves: [{ amp: r4(P.yaw), phase: r4(off), wave: 'sin', by: { turn: 1 } }] });
  }
  return { freq: r4(P.f), ...(P.hold ? { yaw: P.hold } : null), joints };
}
const up = () => 1 - 2 * (d.qpos[4] ** 2 + d.qpos[5] ** 2);
/** run: settle 1 s in the stance, then cmd for secs; returns displacement, yaw, min upright. */
export function run(gait, cmd = [1, 0, 0], secs = 10, dt = 1 / 60, push = null) {
  mj.mj_resetDataKeyframe(m, d, 0); mj.mj_forward(m, d);
  const J = new Joints(mj, m, d, meta), G = new Gait(J, gait);
  G.idle = 0; G.stop(); for (let t = 0; t < 1; t += dt) { G.tick(dt); J.step(dt); }  // ease into the stance
  const x0 = d.qpos[0], y0 = d.qpos[1]; let minUp = 1, t = 0, yaw = 0;
  G.set(...cmd);
  for (; t < secs; t += dt) {
    if (push && Math.abs(t - push.t) < dt / 2) { d.qvel[0] += push.v[0]; d.qvel[1] += push.v[1]; }
    G.tick(dt); J.step(dt); yaw += d.qvel[5] * dt;
    minUp = Math.min(minUp, up());
    if (minUp < 0.8) break;
  }
  return { x: d.qpos[0] - x0, y: d.qpos[1] - y0, yaw, up: minUp, t: Math.min(t, secs), z: d.qpos[2] };
}
/** segments [[cmd, secs, dt]...] from the home pose; returns min upright. */
export function seq(gait, segs) {
  mj.mj_resetDataKeyframe(m, d, 0); mj.mj_forward(m, d);
  const J = new Joints(mj, m, d, meta), G = new Gait(J, gait); let minUp = 1;
  for (const [c, T, dt = 1 / 60] of segs) { G.set(...c); for (let t = 0; t < T; t += dt) { G.tick(dt); J.step(dt); minUp = Math.min(minUp, up()); if (minUp < 0.8) return minUp; } }
  return minUp;
}
