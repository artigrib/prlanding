// Local search around a parameter file over forward, back, turns, half speed, a push and 30 fps:
//   node tools/sim-gait/refine.mjs <params.json> <iterations> <seed> <out.json>
import { gaitOf, run } from './lib.mjs';
import fs from 'node:fs';
let P = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); const N = +process.argv[3] || 100; let seed = +process.argv[4] || 3;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
P.yaw ??= 0.1; P.td ??= 0.2;
const SC = { f: 0.4, a: 0.05, s: 0.03, c: 0.1, l: 0.03, pl: 0.3, r: 0.02, pr: 0.3, kh: 0.15, kdh: 0.02, ka: 0.15, kda: 0.02, kr: 0.15, kdr: 0.02, yaw: 0.05, td: 0.1 };
function evaluate(P) {
  const g = gaitOf(P), T = 8, fell = (r) => r.t < T - 1e-6;
  const R = { fwd: run(g, [1, 0, 0], T), back: run(g, [-1, 0, 0], T), half: run(g, [0.5, 0, 0], T), tl: run(g, [0, 1, 0], T), tr: run(g, [0, -1, 0], T),
    ft: run(g, [1, 1, 0], T), push: run(g, [1, 0, 0], T, 1 / 60, { t: 3, v: [0, 0.3] }), dt30: run(g, [1, 0, 0], T, 1 / 30) };
  const nf = Object.values(R).filter(fell).length;
  const sc = -3 * nf + R.fwd.x - 0.5 * Math.abs(R.fwd.y) - 0.5 * Math.abs(R.fwd.yaw)
    - R.back.x - 0.5 * Math.abs(R.back.yaw) + 0.5 * R.half.x - 0.5 * Math.abs(R.half.yaw)
    + Math.min(R.tl.yaw, 3) / 3 - Math.max(R.tr.yaw, -3) / 3 - 0.3 * (Math.hypot(R.tl.x, R.tl.y) + Math.hypot(R.tr.x, R.tr.y))
    + 0.3 * Math.min(R.ft.yaw, 2) + 0.3 * R.ft.x;
  return { sc, R, nf };
}
let best = { P, ...evaluate(P) };
const show = (b) => console.log(b.sc.toFixed(3), 'fell', b.nf, Object.entries(b.R).map(([k, r]) => `${k}:${r.x.toFixed(2)},${r.y.toFixed(2)},${r.yaw.toFixed(2)}${r.t < 7.99 ? '!' : ''}`).join(' '));
show(best);
for (let n = 0; n < N; n++) {
  const Q = { ...best.P }, keys = Object.keys(SC);
  for (const k of keys) if (rnd() < 0.35) Q[k] += SC[k] * gauss();
  for (const k of ['s', 'l', 'r', 'yaw', 'a']) Q[k] = Math.abs(Q[k]);
  const e = evaluate(Q);
  if (e.sc > best.sc) { best = { P: Q, ...e }; process.stdout.write(n + ' '); show(best); }
}
fs.writeFileSync(process.argv[5] || 'refined.json', JSON.stringify(best.P));
process.exit(0);
