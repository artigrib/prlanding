// tools/sim-gait — a trot for a dog-legged model (spot: shoulder, leg, foot per leg). Random search, then local steps
// around the best, over forward, back, sideways and both turns:
//   node tools/sim-gait/quad.mjs <seconds> <seed> [params.json]      prints the best parameters and what they do
// The legs hang from hips on the x axis, knees back. Parameters: f step rate, b/n hip and knee of the stance, s stride,
// l lift at phase pl, ss sideways stride, k/kr hip and shoulder shares of a turn. Docs: docs/pipeline/sim-tasks.md, "Походка".
import fs from 'node:fs';
import { load } from '../../tests/sim-node.mjs';
import { Joints } from '../../sim/core/joints.js';
import { Gait } from '../../sim/core/gait.js';

const { mj, model: m, data: d, meta } = await load(process.env.ROBOT || 'spot');
const r4 = (v) => +v.toFixed(4);
export function gaitOf(P) {
  const joints = [];
  for (const p of ['front_left', 'front_right', 'rear_left', 'rear_right']) {
    const ph = p === 'front_left' || p === 'rear_right' ? 0 : Math.PI, L = p.endsWith('left') ? 1 : -1, F = p.startsWith('front') ? 1 : -1;
    joints.push({ joint: `${p}_shoulder`, base: 0, waves: [{ amp: r4(-P.ss), phase: r4(ph), wave: 'sin', by: { strafe: 1, turn: r4(F * P.kr) } }] });
    joints.push({ joint: `${p}_leg`, base: r4(P.b), waves: [
      { amp: r4(P.s), phase: r4(ph), wave: 'sin', by: { fwd: 1, turn: r4(-L * P.k) } }, { amp: r4(P.l), phase: r4(ph + P.pl), wave: 'lift', by: 'any' }] });
    joints.push({ joint: `${p}_foot`, base: r4(P.n), waves: [{ amp: r4(-2 * P.l), phase: r4(ph + P.pl), wave: 'lift', by: 'any' }] });
  }
  return { freq: r4(P.f), yaw: { rate: r4(P.rate), k: r4(P.kk) }, joints };
}
function run(gait, cmd, secs = 5, dt = 1 / 60) {
  mj.mj_resetDataKeyframe(m, d, 0); mj.mj_forward(m, d);
  const J = new Joints(mj, m, d, meta), G = new Gait(J, gait), up = () => 1 - 2 * (d.qpos[4] ** 2 + d.qpos[5] ** 2);
  G.idle = 0; G.stop();
  for (let t = 0; t < 0.6; t += dt) { G.tick(dt); J.step(dt); }
  const x0 = d.qpos[0], y0 = d.qpos[1], z0 = d.qpos[2]; let yaw = 0, minUp = 1, sag = 0, t = 0, top = 0;
  for (G.set(...cmd); t < secs; t += dt) {
    G.tick(dt); J.step(dt); yaw += d.qvel[5] * dt; minUp = Math.min(minUp, up()); sag = Math.max(sag, z0 - d.qpos[2]);
    if (t > 1.5) top = Math.max(top, Math.hypot(d.qvel[0], d.qvel[1]));
    if (minUp < 0.9) break;
  }
  return { x: (d.qpos[0] - x0) / secs, y: (d.qpos[1] - y0) / secs, yaw: yaw / secs, up: minUp, sag, top, fell: t < secs - 1e-6 };
}
const SPEED = 7;       // rad/s: an MG996R at 6 V turns 60 degrees in 0.15 s; the model's servos have no speed limit
const CMD = { fwd: [1, 0, 0], back: [-1, 0, 0], left: [0, 0, 1], right: [0, 0, -1], tl: [0, 1, 0], tr: [0, -1, 0], arc: [1, 1, 0] };
function score(P, stop = -Infinity) {
  const g = gaitOf(P), R = {}, w = 2 * Math.PI * P.f; let s = 0;
  for (const v of [2 * P.l * w, (P.s + P.l) * w, P.ss * w]) s -= 1.5 * Math.max(0, v - SPEED);
  for (const [k, c] of Object.entries(CMD)) {
    const r = R[k] = run(g, c);
    s += (r.fell ? -2 : 0) - 8 * Math.max(0, r.sag - 0.015) - 3 * (1 - r.up);
    if (k === 'fwd' || k === 'back') s += Math.min(0.3, k === 'fwd' ? r.x : -r.x) * 4 - 2 * Math.abs(r.y) - Math.abs(r.yaw) - 3 * Math.max(0, r.top - 1.4 * Math.abs(r.x));      // a steady pace, no surging
    else if (k === 'left' || k === 'right') s += Math.min(0.15, k === 'left' ? r.y : -r.y) * 4 - 2 * Math.abs(r.x) - Math.abs(r.yaw);
    else if (k === 'arc') s += 0.3 * Math.min(1, r.top * 3) + Math.min(0.2, Math.hypot(r.x, r.y)) + Math.min(0.5, r.yaw) - Math.max(0, r.yaw - 1.2);
    else s += Math.min(0.8, k === 'tl' ? r.yaw : -r.yaw) * 1.5 - 2 * Math.hypot(r.x, r.y) - Math.max(0, Math.abs(r.yaw) - 1.2);
    if (k === 'back') s -= 3 * Math.abs(R.fwd.x + r.x);        // as fast back as forward
    if (k === 'fwd' && s < stop) break;            // cannot walk: do not try the rest
  }
  return { P, s, R };
}
let seed = +process.argv[3] || 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, U = (a, b) => a + (b - a) * rnd();
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const BOX = { f: [1.5, 3.5], b: [0.25, 0.75], n: [-1.3, -0.5], s: [0.08, 0.4], l: [0.1, 0.5], pl: [-2.6, -0.6], ss: [0.05, 0.3], k: [0.1, 1], kr: [0.1, 1], rate: [0.4, 1.2], kk: [0.5, 2] };
const show = (b) => console.log(b.s.toFixed(3), Object.entries(b.R).map(([k, r]) => `${k}:${r.x.toFixed(2)},${r.y.toFixed(2)},${r.yaw.toFixed(2)}${r.fell ? '!' : ''} sag${(1000 * r.sag).toFixed(0)} top${r.top.toFixed(2)}`).join(' '));
const T = (+process.argv[2] || 60) * 1000, t0 = Date.now(); let best = process.argv[4] ? score(JSON.parse(fs.readFileSync(process.argv[4], 'utf8'))) : null, n = 0;
for (; Date.now() - t0 < T; n++) {
  const wide = !best || (!process.argv[4] && Date.now() - t0 < 0.4 * T);
  const P = Object.fromEntries(Object.entries(BOX).map(([k, [a, b]]) => [k, wide ? U(a, b) : Math.max(a, Math.min(b, best.P[k] + (rnd() < 0.4 ? 0.12 * (b - a) * gauss() : 0)))]));
  const r = score(P, best ? 0 : -Infinity); if (!best || (Object.keys(r.R).length === 7 && r.s > best.s)) best = r;
}
console.log(n, 'trials'); show(best); console.log(JSON.stringify(best.P, (k, v) => (typeof v === 'number' ? r4(v) : v)));
process.exit(0);
