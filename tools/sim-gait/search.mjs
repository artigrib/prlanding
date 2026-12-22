// Random search: node tools/sim-gait/search.mjs <trials> <seed>  (ROBOT=duck|bhl). Score: distance in 8 s upright.
import { gaitOf, run } from './lib.mjs';
const N = +process.argv[2] || 200; let seed = +process.argv[3] || 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const U = (a, b) => a + (b - a) * rnd();
const sample = () => ({ ar: U(0, 0.15), kar: U(-1.5, 1.5), kdar: U(-0.2, 0.2), f: U(0.8, 2.5), a: U(0.1, 0.8), s: U(0, 0.35), c: U(-1, 1), l: U(0, 0.35), pl: U(0, 6.283), r: U(0, 0.2), pr: U(0, 6.283),
  kh: U(-1.5, 1.5), kdh: U(-0.2, 0.2), ka: U(-1.5, 1.5), kda: U(-0.2, 0.2), kr: U(-1.5, 1.5), kdr: U(-0.2, 0.2) });
const score = (r, T) => r.t < T - 1e-6 ? -2 + r.t / T : r.x - 0.5 * Math.abs(r.y) - 0.3 * Math.abs(r.yaw);
let best = null; const t0 = Date.now();
for (let n = 0; n < N; n++) {
  const P = sample(), r = run(gaitOf(P), [1, 0, 0], 8), sc = score(r, 8);
  if (!best || sc > best.sc) { best = { sc, P, r }; console.log(n, sc.toFixed(3), JSON.stringify(r, (k, v) => typeof v === 'number' ? +v.toFixed(3) : v)); }
}
console.log('time/trial ms', ((Date.now() - t0) / N).toFixed(0));
console.log('BEST', JSON.stringify(best.P));
process.exit(0);
