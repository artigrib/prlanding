// The hard set: 9 commands × 30/60/144 fps × 40 s and 30 random pushes while walking. Prints falls only.
//   node tools/sim-gait/check.mjs <params.json>   (ROBOT=duck|bhl)
import { gaitOf, run } from './lib.mjs';
import fs from 'node:fs';
const P = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), g = gaitOf(P);
const f = (r) => `x${r.x.toFixed(2)} y${r.y.toFixed(2)} yaw${r.yaw.toFixed(2)} up${r.up.toFixed(2)} t${r.t.toFixed(1)}`;
let fails = 0, total = 0;
const chk = (name, r, T) => { total++; const ok = r.t >= T - 1e-6; if (!ok) fails++; if (!ok || process.env.V) console.log((ok ? 'ok  ' : 'FALL') + ' ' + name.padEnd(22), f(r)); };
for (const [c, n] of [[[1, 0, 0], 'fwd'], [[-1, 0, 0], 'back'], [[0, 1, 0], 'left'], [[0, -1, 0], 'right'], [[1, 1, 0], 'fwd+left'], [[1, -1, 0], 'fwd+right'], [[-1, 1, 0], 'back+left'], [[0.3, 0, 0], 'fwd0.3'], [[0.6, 0.4, 0], 'mix']])
  for (const dt of [1 / 30, 1 / 60, 1 / 144]) chk(`${n} dt${Math.round(1 / dt)} 40s`, run(g, c, 40, dt), 40);
let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
for (let i = 0; i < 30; i++) {
  const a = 2 * Math.PI * rnd(), v = 0.15 + 0.25 * rnd(), t = 2 + 6 * rnd();
  chk(`push ${v.toFixed(2)}@${(a * 57.3).toFixed(0)}° t${t.toFixed(1)}`, run(g, [1, 0, 0], 12, 1 / 60, { t, v: [v * Math.cos(a), v * Math.sin(a)] }), 12);
}
console.log('falls', fails, '/', total);
process.exit(0);
