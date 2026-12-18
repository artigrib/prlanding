// The base component schema and the shared parts library: data/components/<robot>.json (robot maps, one base
// schema), data/parts/<part>.json (parts with sources) and data/parts/_suppliers.json, joined by
// assets/plan/plan-data.mjs and checked by tools/check-components.mjs.
// node --test tests/plan-library.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildPlan } from '../assets/plan/plan-core.mjs';
import { resolveRobot, partsOf } from '../assets/plan/plan-data.mjs';
import { checkComponents, loadLibrary, loadMap, loadRobot, robotIds, resolvedJson } from '../tools/check-components.mjs';

const ROOT = new URL('../', import.meta.url).pathname;
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const clone = (x) => JSON.parse(JSON.stringify(x));
const lib = loadLibrary(ROOT);

// a scratch copy of the data folders, so a test can add or break files without touching the repository
function scratch() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-parts-'));
  for (const d of ['data/components', 'data/parts']) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true, filter: (s) => !s.includes('_history') });
  const write = (f, v) => fs.writeFileSync(path.join(dir, f), JSON.stringify(v, null, 1) + '\n');
  return { dir, write, done: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test('all robot maps and parts pass the base schema and the cross-reference check', () => {
  assert.deepEqual(checkComponents(ROOT), []);
  assert.ok(robotIds(ROOT).includes('so101') && robotIds(ROOT).includes('svrn'));
  for (const id of robotIds(ROOT)) assert.equal(loadMap(id, ROOT).$schema, './schema/robot.schema.json', id);
});

test('one base schema: no per-robot schema files are left', () => {
  const left = fs.readdirSync(path.join(ROOT, 'data/components')).filter((f) => f.endsWith('.schema.json'));
  assert.deepEqual(left, []);
});

test('the three schemas share identical definitions of dates, URLs, statuses, ranges and reviews', () => {
  const S = ['robot', 'part', 'suppliers'].map((n) => read(`data/components/schema/${n}.schema.json`));
  for (const k of ['date', 'url', 'status', 'range', 'reviews']) {
    assert.deepEqual(S[1].$defs[k], S[0].$defs[k], `part.$defs.${k}`);
    assert.deepEqual(S[2].$defs[k], S[0].$defs[k], `suppliers.$defs.${k}`);
  }
});

test('a component gets its part\'s name, specs and sources; robot fields stay the robot\'s own', () => {
  const d = loadRobot('so101', ROOT);
  const c = d.components.find((x) => x.id === 'so101.servo.c001');
  const p = lib.parts[c.part];
  assert.equal(c.part, 'feetech-sts3215-c001');
  assert.equal(c.name, p.name);
  assert.deepEqual(c.sources, p.sources);
  assert.equal(c.role, loadMap('so101', ROOT).components.find((x) => x.id === c.id).role);
  // suppliers: exactly the ones the map lists, in the map's order, with the shared data
  assert.deepEqual(Object.keys(d.suppliers), loadMap('so101', ROOT).suppliers);
  assert.deepEqual(d.suppliers.prusa, lib.suppliers.prusa);
  assert.equal('$schema' in d, false);
});

test('a shared supplier is defined once and is the same for every robot', () => {
  assert.deepEqual(loadRobot('so101', ROOT).suppliers.prusa, loadRobot('svrn', ROOT).suppliers.prusa);
});

test('broken references are reported, not resolved silently', () => {
  const map = clone(loadMap('svrn', ROOT));
  map.components[0].part = 'no-such-part';
  assert.ok(resolveRobot(map, lib.parts, lib.suppliers).errors.some((e) => /unknown part "no-such-part"/.test(e)));
  const m2 = clone(loadMap('svrn', ROOT));
  m2.suppliers = m2.suppliers.filter((k) => k !== 'fls');
  assert.ok(resolveRobot(m2, lib.parts, lib.suppliers).errors.some((e) => /"fls" is used by svrn but not listed/.test(e)));
  const m3 = clone(loadMap('svrn', ROOT));
  m3.suppliers.push('nobody');
  assert.ok(resolveRobot(m3, lib.parts, lib.suppliers).errors.some((e) => /unknown supplier "nobody"/.test(e)));
  const m4 = clone(loadMap('svrn', ROOT));
  m4.components[0].sources = [];
  assert.ok(resolveRobot(m4, lib.parts, lib.suppliers).errors.some((e) => /"sources" belongs to the part/.test(e)));
  assert.throws(() => loadRobot('nope', ROOT));
});

test('the check catches bad files in the library and in maps', () => {
  const s = scratch();
  try {
    // part file name and id must agree; a part's source needs an https URL
    const p = clone(lib.parts['jst-syp-male']);
    p.id = 'jst-syp-other';
    p.sources[0].url = 'http://example.com/x';
    s.write('data/parts/jst-syp-male.json', p);
    // an unused part is reported (a leftover after a robot stopped using it)
    s.write('data/parts/orphan-part.json', { id: 'orphan-part', name: 'x', name_cs: 'x', sources: [] });
    // the map: unknown top-level field, component id outside the robot's namespace
    const m = clone(loadMap('svrn', ROOT));
    m.surprise = 1;
    s.write('data/components/svrn.json', m);
    const m2 = clone(loadMap('so101', ROOT));
    m2.components[0].id = 'svrn.servo.c018';
    s.write('data/components/so101.json', m2);
    const e = checkComponents(s.dir).join('\n');
    assert.match(e, /jst-syp-male\.json: id "jst-syp-other" must match the file name/);
    assert.match(e, /jst-syp-male\.json: .*does not match \^https/);
    assert.match(e, /orphan-part\.json: no robot uses this part/);
    assert.match(e, /svrn\.json: \$: unknown field "surprise"/);
    assert.match(e, /so101\.json: component id svrn\.servo\.c018 must start with "so101\."/);
  } finally { s.done(); }
});

test('adding a robot is one JSON file: no code change, the plan builds from shared parts', () => {
  const s = scratch();
  try {
    // a minimal robot that reuses parts already in the library (no new part, no new supplier)
    const demo = {
      $schema: './schema/robot.schema.json',
      meta: { robot: 'demo', generated: '2026-11-12', fx_czk_per_eur: 24.2, oss_vat_uplift: 0.017, affiliate_links: false,
        status_legend: { verified: 'seen on the source page on the checked date', estimate: 'our assumption' } },
      suppliers: ['fls', 'prusa', 'craftcloud'],
      variants: { checks: {}, rules: [], rules_cs: [], how_to_verify: [], how_to_verify_cs: [] },
      configs: {
        base: { name: 'Robot', name_cs: 'Robot', print_grams: 40, lines: [
          { component: 'demo.motor', qty: 2, source: 'fls' },
          { component: 'demo.switch', qty: 1, source: 'fls' }
        ] }
      },
      printing: {
        self: { filament_czk_per_kg: 450, status: 'estimate', stl_url: 'https://www.printables.com/model/1' },
        service: { price_eur_per_unit: [10, 20], status: 'estimate', eta_days: [5, 10], sources: ['prusa', 'craftcloud'] }
      },
      tools: [{ id: 'solder', name: 'Soldering iron', name_cs: 'Páječka', required: true }],
      build_time: { status: 'estimate', guide: { cs: 'https://www.printables.com/model/1', en: 'https://www.printables.com/model/1' }, printer_h_per_unit: 3,
        stages: [{ id: 'e1', name: 'Wiring', name_cs: 'Zapojení', h: [1, 2] }] },
      arrivals: [{ id: 'motors', name: 'Motors', name_cs: 'Motory', needed_for_wizard: true,
        link: { url: 'https://www.printables.com/model/1', label: 'Guide', label_cs: 'Návod' } }],
      components: [
        { id: 'demo.motor', part: 'n10-gearmotor-6v', group: 'Drive', role: 'Drive', role_cs: 'Pohon' },
        { id: 'demo.switch', part: 'slide-switch-ss12d10', group: 'Electronics', role: 'Power switch', role_cs: 'Vypínač' }
      ]
    };
    s.write('data/components/demo.json', demo);
    assert.deepEqual(checkComponents(s.dir), []);
    assert.ok(robotIds(s.dir).includes('demo'));
    const d = loadRobot('demo', s.dir);
    for (const print of ['self', 'service']) {
      const plan = buildPlan(d, { print, today: '2026-12-18' });
      assert.equal(plan.robot_id, 'demo');
      assert.ok(plan.totals.landed_eur[0] > 0);
      assert.ok(plan.groups.some((g) => g.supplier === 'fls'));
    }
    assert.deepEqual(partsOf(demo), ['n10-gearmotor-6v', 'slide-switch-ss12d10']);
  } finally { s.done(); }
});

test('plan/<id>/data.json is the build\'s up-to-date resolution of every map', () => {
  for (const id of robotIds(ROOT)) {
    const f = path.join(ROOT, `plan/${id}/data.json`);
    assert.ok(fs.existsSync(f), `${f} missing: run node tools/build.mjs`);
    assert.equal(fs.readFileSync(f, 'utf8'), resolvedJson(loadRobot(id, ROOT)), `${f} is stale: run node tools/build.mjs`);
  }
});
