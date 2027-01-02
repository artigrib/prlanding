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

// a scratch copy of the data folders, so a test can add or break files without touching the repository;
// or of fewer folders, for a test that brings its own library
function scratch(folders = ['data/components', 'data/parts']) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-parts-'));
  for (const d of folders) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true, filter: (s) => !s.includes('_history') });
  const write = (f, v) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), JSON.stringify(v, null, 1) + '\n'); };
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

// A minimal robot that reuses parts already in the library (no new part, no new supplier). Tests that need a robot of
// their own start from a copy of it.
const DEMO = {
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

test('adding a robot is one JSON file: no code change, the plan builds from shared parts', () => {
  const s = scratch();
  try {
    s.write('data/components/demo.json', DEMO);
    assert.deepEqual(checkComponents(s.dir), []);
    assert.ok(robotIds(s.dir).includes('demo'));
    const d = loadRobot('demo', s.dir);
    for (const print of ['self', 'service']) {
      const plan = buildPlan(d, { print, today: '2026-12-18' });
      assert.equal(plan.robot_id, 'demo');
      assert.ok(plan.totals.landed_eur[0] > 0);
      assert.ok(plan.groups.some((g) => g.supplier === 'fls'));
    }
    assert.deepEqual(partsOf(DEMO), ['n10-gearmotor-6v', 'slide-switch-ss12d10']);
  } finally { s.done(); }
});

test('plan/<id>/data.json is the build\'s up-to-date resolution of every map', () => {
  for (const id of robotIds(ROOT)) {
    const f = path.join(ROOT, `plan/${id}/data.json`);
    assert.ok(fs.existsSync(f), `${f} missing: run node tools/build.mjs`);
    assert.equal(fs.readFileSync(f, 'utf8'), resolvedJson(loadRobot(id, ROOT)), `${f} is stale: run node tools/build.mjs`);
  }
});

// What a buyer can do with a plan: choose a configuration, a module and a print mode, then switch a row to another
// source. Stock decides which sources can be selected, and stock changes without us (the price tracker writes it),
// so every walk is done twice: on the data as it is and with every shop back in stock.
// The page leaves out the parts that come with other parts (supplier "none"): they have no row, so no button to
// switch them either.
const rendered = (plan) => plan.groups.filter((g) => g.supplier !== 'none');
const everyPlan = (d) => {
  const options = Object.entries(d.options || {}).reduce((acc, [k, o]) => acc.flatMap((a) => Object.keys(o.values).map((v) => ({ ...a, [k]: v }))), [{}]);
  return Object.keys(d.configs).flatMap((config) => options.flatMap((o) => ['self', 'service'].map((print) => ({ config, ...o, print }))));
};
const restocked = (d) => {
  const c = clone(d);
  for (const x of c.components) for (const s of x.sources) { s.stock = 'In stock'; if (s.flag === 'out_of_stock') delete s.flag; }
  return c;
};
function walkPlans(root, visit) {
  for (const id of robotIds(root)) for (const d of [loadRobot(id, root)].flatMap((x) => [x, restocked(x)])) {
    const rows = (opts) => {
      let plan;
      try { plan = buildPlan(d, opts); } catch (e) { throw new Error(`${id} ${JSON.stringify(opts)}: ${e.message}`, { cause: e }); }
      visit(id, d, opts, plan);
      return rendered(plan).flatMap((g) => g.lines);
    };
    for (const opts of everyPlan(d)) for (const l of rows(opts)) for (const a of l.alternatives || []) if (a.selectable) rows({ ...opts, sources: { [l.component]: a.id } });
  }
}

test('every plan gives a total in every state a buyer can reach, also on the day a sold-out shop is back in stock', () => {
  let states = 0;
  walkPlans(ROOT, (id, d, opts, plan) => {
    states++;
    assert.ok(plan.totals.landed_eur.every((x) => Number.isFinite(x) && x > 0), `${id} ${JSON.stringify(opts)}: ${plan.totals.landed_eur}`);
  });
  assert.ok(states > 300, `states walked: ${states}`);
});

test('the check refuses an offer a buyer could select but the plan could not convert to euros', () => {
  const s = scratch();
  try {
    // #229: SO-101, Duck and LeKiwi share a servo with an offer in RON, and LeKiwi's map had no rate for it.
    // Switching the row to that offer threw "no FX rate for RON" and left the plan page without its list on every later visit.
    const m = clone(loadMap('lekiwi', ROOT));
    assert.ok(m.meta.fx_ron_per_eur > 0, 'LeKiwi has a RON rate');
    delete m.meta.fx_ron_per_eur;
    s.write('data/components/lekiwi.json', m);
    assert.deepEqual(checkComponents(s.dir), ['data/components/lekiwi.json: lekiwi.servo.c001 / sigmanortec: priced in RON, and meta has no rate for it (fx_ron_per_eur)']);
    assert.throws(() => walkPlans(s.dir, () => {}), /lekiwi .*no FX rate for RON/);
    // a currency that is not a string is the schema's to report; the rate check leaves it alone
    s.write('data/components/lekiwi.json', loadMap('lekiwi', ROOT));
    const servo = clone(lib.parts['feetech-sts3215-c001']), i = servo.sources.findIndex((x) => x.currency === 'RON');
    servo.sources[i].currency = 123;
    s.write('data/parts/feetech-sts3215-c001.json', servo);
    const errors = checkComponents(s.dir);
    assert.ok(errors.length && errors.every((e) => e.includes(`$.sources[${i}].currency`)), errors.join('\n'));
  } finally { s.done(); }
});

test('an exchange rate outside its sane range is refused: a negative rate would price an offer below zero', () => {
  const s = scratch();
  try {
    const rates = read('data/components/schema/robot.schema.json').properties.meta.properties;
    for (const key of ['fx_czk_per_eur', 'fx_ron_per_eur', 'fx_gbp_per_eur', 'fx_usd_per_eur']) {
      const { minimum: lo, maximum: hi } = rates[key];
      assert.ok(lo > 0 && hi > lo, `${key}: the schema needs a range above zero, it has ${lo} to ${hi}`);
      // both ends pass; 0.01 outside either end fails, and so do zero and a negative rate
      for (const [rate, fine] of [[lo, true], [hi, true], [lo - 0.01, false], [hi + 0.01, false], [0, false], [-lo, false]]) {
        const m = clone(loadMap('lekiwi', ROOT));
        m.meta[key] = rate;
        s.write('data/components/lekiwi.json', m);
        const said = checkComponents(s.dir).filter((e) => e.includes(`$.meta.${key}:`));
        assert.equal(said.length === 0, fine, `${key} = ${rate}: ${said.join(' | ') || 'accepted'}`);
      }
    }
  } finally { s.done(); }
});

// Variant hints (#219): "pick" on a source says which variant to choose at that shop. The plan row shows it under the
// part's name while that source is the row's selected one.
/** Every row must carry the hint of its selected source, or none. Returns how many sources under `root` have a hint,
 *  and which of them no row on the page can ever show. */
function hintRows(root) {
  const parts = loadLibrary(root).parts;
  const unseen = new Set(Object.entries(parts).flatMap(([id, p]) => p.sources.filter((s) => s.pick).map((s) => `${id}/${s.id}`)));
  const hints = unseen.size;
  walkPlans(root, (id, d, opts, plan) => {
    const shown = rendered(plan);
    for (const g of plan.groups) for (const l of g.lines) {
      const c = d.components.find((x) => x.id === l.component), s = c && c.sources.find((x) => x.id === l.source);
      // the printed-parts row is filament or a print service: no shop page, no variant to choose
      if (!s) { assert.match(l.component, /\.printed\b/, `${id} ${JSON.stringify(opts)}: ${l.component} has no source "${l.source}"`); continue; }
      assert.deepEqual(l.pick, s.pick ?? null, `${id} ${JSON.stringify(opts)}: ${l.component}`);
      if (s.pick && shown.includes(g)) unseen.delete(`${c.part}/${s.id}`);
    }
  });
  return { hints, unseen: [...unseen] };
}

test('a variant hint reaches the row in every plan, configuration, module and print mode, and every hint has a row', () => {
  const r = hintRows(ROOT);
  assert.ok(r.hints >= 16, `sources with a hint: ${r.hints}`);
  // alternatives are listed without their hint: a hint on a source that no row can select is never shown
  assert.deepEqual(r.unseen, [], 'sources with a hint that no row on the page can show');
});

test('a hint nobody can ever see is an error; a hint whose shop is sold out today is not', () => {
  // A library of the test's own: the scratch folder gets the schemas and nothing else of the repository's data.
  // Which real part comes without a shop, what the maps buy where, which offers carry a hint and which shops the
  // library lists can all change without anything being wrong, and no such change reaches this test.
  const s = scratch(['data/components/schema']);
  try {
    const hint = { cs: 'Vyberte variantu A.', en: 'Choose variant A.' };
    // three suppliers: a shop, a print service, and "none" for a part that comes with another part
    const supplier = (id, name, more) => ({ name, country: 'CZ', url: `https://${id}.example/`, vat: 'cz', shipping_eur: [4, 4], shipping_status: 'estimate', ...more });
    const suppliers = { shop: supplier('shop', 'Shop'), print: supplier('print', 'Print service'),
      none: supplier('none', 'Comes with another part', { vat: 'none', shipping_eur: [0, 0] }) };
    s.write('data/parts/_suppliers.json', { $schema: '../components/schema/suppliers.schema.json', suppliers });
    // one robot with two parts: "loose" has no shop, so the page has no row for it; "bought" has a row at the shop
    const m = clone(DEMO);
    m.suppliers = Object.keys(suppliers);
    m.printing.service.sources = ['print'];
    m.components = ['loose', 'bought'].map((k) => ({ id: `demo.${k}`, part: `demo-${k}`, group: 'Parts', role: k, role_cs: k }));
    m.configs.base.lines = [{ component: 'demo.loose', qty: 1, source: 'none' }, { component: 'demo.bought', qty: 1, source: 'first' }];
    s.write('data/components/demo.json', m);
    const offer = (id, at, more) => ({ id, supplier: at, label: `Offer "${id}"`, url: suppliers[at].url, checked: DEMO.meta.generated,
      status: 'estimate', recommend: true, price: 1, currency: 'EUR', per: 1, eta_days: null, stock: 'In stock', ...more });
    const part = (id, sources) => s.write(`data/parts/${id}.json`, { $schema: '../components/schema/part.schema.json', id, name: id, name_cs: id, sources });
    const none = offer('none', 'none', { price: 0 }), first = offer('first', 'shop');
    const second = (more) => offer('second', 'shop', { pick: hint, ...more });
    // every case writes both parts in full: how many hints the library has then, and which of them no row can show
    const hints = (loose, bought) => {
      part('demo-loose', loose); part('demo-bought', bought);
      assert.deepEqual(checkComponents(s.dir), []);
      return hintRows(s.dir);
    };
    assert.deepEqual(hints([none], [first]), { hints: 0, unseen: [] });
    // 1. parts that come with other parts have no shop: the schema allows the hint, the page has no row for it
    assert.deepEqual(hints([{ ...none, pick: hint }], [first]), { hints: 1, unseen: ['demo-loose/none'] });
    //    ...and a second offer of such a part, at the shop and in stock, has no row to be switched from
    assert.deepEqual(hints([none, offer('spare', 'shop', { pick: hint })], [first]), { hints: 1, unseen: ['demo-loose/spare'] });
    // 2. a second offer of a part that has a row: a buyer can switch the row to it, so its hint has a row too;
    //    also on a day that shop is sold out
    assert.deepEqual(hints([none], [first, second()]), { hints: 1, unseen: [] });
    assert.deepEqual(hints([none], [first, second({ stock: 'Out of stock' })]), { hints: 1, unseen: [] });
    // 3. an offer we do not recommend can never be selected: its hint would never show
    assert.deepEqual(hints([none], [first, second({ recommend: false })]), { hints: 1, unseen: ['demo-bought/second'] });
  } finally { s.done(); }
});

test('switching a row to another source switches the hint with it', () => {
  // the second source is made here from the row's own one, so live prices and stock cannot break the test
  const d = clone(loadRobot('otto', ROOT));
  const c = d.components.find((x) => x.id === 'otto.nano'), first = c.sources.find((x) => x.pick);
  assert.ok(first, 'the Nano source has a hint');
  const second = { ...clone(first), id: 'second', label: 'Second shop', stock: 'In stock', recommend: true };
  delete second.pick; delete second.flag;
  c.sources.push(second);
  const row = (sources) => buildPlan(d, { sources }).groups.flatMap((g) => g.lines).find((l) => l.component === 'otto.nano');
  assert.equal(row().source, first.id);
  assert.deepEqual(row().pick, first.pick);
  assert.ok(row().alternatives.find((a) => a.id === 'second').selectable);
  assert.equal(row({ 'otto.nano': 'second' }).source, 'second');
  assert.equal(row({ 'otto.nano': 'second' }).pick, null, 'the hint of the source it left does not follow the row');
  second.pick = { cs: 'Vyberte verzi s USB-C.', en: 'Choose the USB-C version.' };
  assert.deepEqual(row().pick, first.pick, 'the hint of an alternative stays off the row');
  assert.deepEqual(row({ 'otto.nano': 'second' }).pick, second.pick);
});

test('the check refuses a variant hint that is not one short sentence in Czech and English', () => {
  const part = 'resistor-150r-025w', file = `data/parts/${part}.json`;
  const at = lib.parts[part].sources.findIndex((x) => x.pick);
  assert.ok(at >= 0, `${part} has a hint`);
  const cs = 'Vyberte 150 Ω.', en = 'Choose 150 Ω.';
  const bad = { 'a plain string': en, 'English missing': { cs }, 'empty English': { cs, en: '' }, 'blank Czech': { cs: '   ', en },
    'a third language': { cs, en, de: 'Wählen Sie 150 Ω.' }, 'longer than 90 characters': { cs, en: 'Choose '.padEnd(91, 'x') } };
  const s = scratch();
  try {
    const put = (pick) => { const p = clone(lib.parts[part]); p.sources[at].pick = pick; s.write(file, p); return checkComponents(s.dir); };
    for (const [name, pick] of Object.entries(bad)) {
      const e = put(pick);
      assert.ok(e.length && e.every((x) => x.startsWith(`${file}: $.sources[${at}].pick`)), `${name}: ${JSON.stringify(e)}`);
    }
    assert.match(put(bad['longer than 90 characters']).join('\n'), /pick\.en: 91 characters, at most 90/);
    assert.deepEqual(put({ cs, en: 'Choose '.padEnd(90, 'x') }), [], '90 characters are allowed');
    // the limit holds for what is in the library today, with room to spare
    const longest = Math.max(...Object.values(lib.parts).flatMap((p) => p.sources.filter((x) => x.pick).flatMap((x) => [[...x.pick.cs].length, [...x.pick.en].length])));
    assert.ok(longest <= 90, `longest hint: ${longest}`);
  } finally { s.done(); }
});
