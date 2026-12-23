// tools/sim-gait — a walk for the four-servo biped (otto): both hips turn together, both feet tilt together a quarter
// step apart, as in the robot's own firmware; the body rocks from foot to foot. Random search, then local steps:
//   node tools/sim-gait/otto.mjs <seconds> <seed> [params.json]      prints the best parameters and what they do
// f step rate, h hip swing, a foot tilt at phase ph, b extra tilt of the lifted foot, o stance tilt, kf and kt hip share of
// a step and of a turn (kf < 1 leaves the heading hold room to correct), kr/kd balance feedback on the body's roll, rate/k heading hold. The body swings
// about the standing foot, so the heading is the mean over a step cycle and `sway` is that swing. Docs: docs/pipeline/sim-tasks.md, "Походка".
import fs from 'node:fs';
import { load } from '../../tests/sim-node.mjs';
import { Joints } from '../../sim/core/joints.js';
import { Gait } from '../../sim/core/gait.js';

const { mj, model: m, data: d, meta } = await load('otto'), r4 = (v) => +v.toFixed(4);
export function gaitOf(P) {
  const joints = [];
  for (const [side, L] of [['left', 1], ['right', -1]]) {
    joints.push({ joint: `${side}_hip`, base: 0, waves: [{ amp: r4(P.h), phase: 0, wave: 'sin', by: { fwd: r4(P.kf), turn: r4(-L * P.kt) } }] });
    joints.push({ joint: `${side}_ankle`, base: r4(L * P.o), waves: [{ amp: r4(P.a), phase: r4(P.ph), wave: 'sin', by: 'any' },
      { amp: r4(L * P.b), phase: r4(P.ph + (L > 0 ? 0 : Math.PI)), wave: 'lift', by: 'any' }], fb: { roll: r4(P.kr), droll: r4(P.kd) } });
  }
  return { freq: r4(P.f), yaw: { rate: r4(P.rate), k: r4(P.k) }, joints };
}
const settle = (G, J, t0) => { G.idle = 0; G.stop(); for (let t = 0; t < t0; t += 1 / 60) { G.tick(1 / 60); J.step(1 / 60); } };
function run(gait, cmd, secs = 5, dt = 1 / 60) {
  mj.mj_resetDataKeyframe(m, d, 0); mj.mj_forward(m, d);
  const J = new Joints(mj, m, d, meta), G = new Gait(J, gait), up = () => 1 - 2 * (d.qpos[4] ** 2 + d.qpos[5] ** 2);
  settle(G, J, 0.5);
  let prev = G.yaw(); const x0 = d.qpos[0], y0 = d.qpos[1]; let yaw = 0, minUp = 1, t = 0; const last = [], cyc = Math.round(1 / (gait.freq * dt));
  for (G.set(...cmd); t < secs; t += dt) { G.tick(dt); J.step(dt); const h = G.yaw(); yaw += Math.atan2(Math.sin(h - prev), Math.cos(h - prev)); prev = h; if (last.push(yaw) > cyc) last.shift(); minUp = Math.min(minUp, up()); if (minUp < 0.75) break; }
  return { x: (d.qpos[0] - x0) / secs, y: (d.qpos[1] - y0) / secs, yaw: last.reduce((a, v) => a + v, 0) / last.length / secs, sway: (Math.max(...last) - Math.min(...last)) / 2, up: minUp, t, fell: t < secs - 1e-6 };
}
const CMD = { fwd: [1, 0], back: [-1, 0], tl: [0, 1], tr: [0, -1], arcl: [1, 1], arcr: [1, -1], slow: [0.3, 0], slowt: [0, 0.3] };
function score(P, floor = -Infinity) {
  const g = gaitOf(P), R = {}; let line = 0, s = -1.5 * Math.max(0, 2 * Math.PI * P.f * Math.max(P.h, P.a + Math.abs(P.b)) - 8);     // SG90: 0.12 s for 60 degrees
  for (const [k, c] of Object.entries(CMD)) {
    const r = R[k] = run(g, c); s -= (r.fell ? 2 : 0) + 2 * Math.max(0, 0.93 - r.up);
    if (k === 'fwd' || k === 'back') s += 25 * Math.min(0.12, k === 'fwd' ? r.x : -r.x) - 4 * Math.abs(r.y) - 20 * Math.max(0, Math.abs(r.yaw) - 0.01) - 4 * Math.max(0, r.sway - 0.25);
    else if (k === 'tl' || k === 'tr') s += 1.5 * Math.min(0.7, k === 'tl' ? r.yaw : -r.yaw) - 6 * Math.hypot(r.x, r.y);
    else if (k === 'arcl' || k === 'arcr') s += Math.min(0.4, k === 'arcl' ? r.yaw : -r.yaw) + 16 * Math.min(0.07, Math.hypot(r.x, r.y));
    else if (k === 'slow') s += 6 * Math.min(0.04, r.x); else s += Math.min(0.2, r.yaw);
    if (k === 'back') { line = s; if (s < floor) break; }                          // no better on the straight: do not try the turns
    if (k === 'fwd' && r.fell) { s -= 3 * 7 - r.t; break; }         // cannot walk: the longer it stayed up the better
  }
  return { P, s, R, line };
}
let seed = (+process.argv[3] || 7) * 7919; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, U = (a, b) => a + (b - a) * rnd();
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const BOX = { f: [0.7, 3], h: [0.15, 1], a: [0.15, 0.7], ph: [-3.1416, 3.1416], b: [-0.4, 0.4], o: [-0.1, 0.1], kt: [-2, 2], kr: [-0.6, 0.6], kd: [-0.1, 0.1], kf: [0.4, 1], rate: [0.3, 1], k: [0.3, 6] };
const show = (b) => console.log(b.s.toFixed(3), Object.entries(b.R).map(([k, r]) => `${k}:${r.x.toFixed(3)},${r.y.toFixed(3)},${r.yaw.toFixed(2)} sway${(57.3 * r.sway).toFixed(0)} up${r.up.toFixed(2)}${r.fell ? '!' : ''}`).join(' '));
const T = (+process.argv[2] || 60) * 1000, t0 = Date.now(), from = process.argv[4]; let best = from ? score(JSON.parse(fs.readFileSync(from, 'utf8'))) : null, n = 0;
for (; Date.now() - t0 < T; n++) {
  const wide = !best || (!from && Date.now() - t0 < 0.5 * T);
  const P = Object.fromEntries(Object.entries(BOX).map(([k, [a, b]]) => [k, wide ? U(a, b) : Math.max(a, Math.min(b, best.P[k] + (rnd() < 0.4 ? 0.1 * (b - a) * gauss() : 0)))]));
  const r = score(P, best ? best.line - 0.6 : -Infinity); if (!best || (Object.keys(r.R).length > 2 && r.s > best.s)) best = r;
}
console.log(n, 'trials'); show(best); console.log(JSON.stringify(best.P, (k, v) => (typeof v === 'number' ? r4(v) : v)));
process.exit(0);
