// Copies the SO-101 and SVRN maps, the parts they use and the shops into tests/fixtures/plan-frozen/.
// The plan tests that pin totals, ETAs and check dates (tests/plan-core, plan-kits, plan-svrn) read this frozen copy,
// so the price tracker (tools/track/track.mjs) can change live prices in data/parts/ without breaking them. Tests that
// compare generated pages with the data keep reading the live files. Re-run only on purpose, then fix the pinned values:
//   node tools/track/freeze-plan-fixture.mjs
import fs from 'node:fs';
import path from 'node:path';
import { loadMap } from '../check-components.mjs';
import { partsOf } from '../../assets/plan/plan-data.mjs';

export const FROZEN = 'tests/fixtures/plan-frozen';
const ROBOTS = ['so101', 'svrn'];

export function freeze(root = '.', out = path.join(root, FROZEN)) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(path.join(out, 'data/components'), { recursive: true });
  fs.mkdirSync(path.join(out, 'data/parts'), { recursive: true });
  const parts = new Set();
  for (const id of ROBOTS) {
    fs.copyFileSync(path.join(root, 'data/components', id + '.json'), path.join(out, 'data/components', id + '.json'));
    for (const p of partsOf(loadMap(id, root))) parts.add(p);
  }
  for (const p of [...parts, '_suppliers']) fs.copyFileSync(path.join(root, 'data/parts', p + '.json'), path.join(out, 'data/parts', p + '.json'));
  return { robots: ROBOTS, parts: [...parts].sort() };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = freeze();
  console.log(`froze ${r.robots.join(', ')} with ${r.parts.length} parts into ${FROZEN}/`);
}
