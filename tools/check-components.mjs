// Component data: robot maps (data/components/<robot>.json), the parts library (data/parts/<part>.json) and the
// shared suppliers (data/parts/_suppliers.json). Loads and resolves them (assets/plan/plan-data.mjs), and checks
// them: one base schema per file kind (data/components/schema/), then the cross-references plan-core checks
// (every source has an https URL on its supplier's domain, a checked date and a status; plans use only
// recommended, priced sources; kits, screws, arrivals …). Run by tools/build.mjs; also standalone:
//   node tools/check-components.mjs
// Adding a robot = adding data/components/<robot>.json (and any new parts): no code change. See docs/pipeline/components.md.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkData, validateSchema } from '../assets/plan/plan-core.mjs';
import { resolveRobot } from '../assets/plan/plan-data.mjs';

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const SCHEMA_DIR = 'data/components/schema';

/** Robot ids that have a map: data/components/<id>.json. */
export function robotIds(root = '.') {
  return fs.readdirSync(path.join(root, 'data/components')).filter((f) => /^[a-z0-9]+\.json$/.test(f)).map((f) => f.slice(0, -5)).sort();
}

/** The parts library: { parts: {id: part}, suppliers: {id: supplier} }. */
export function loadLibrary(root = '.') {
  const dir = path.join(root, 'data/parts');
  const parts = {};
  for (const f of fs.readdirSync(dir).filter((f) => /^[a-z0-9][a-z0-9-]*\.json$/.test(f))) parts[f.slice(0, -5)] = readJson(path.join(dir, f));
  return { parts, suppliers: readJson(path.join(dir, '_suppliers.json')).suppliers };
}

/** A robot's map, as authored (data/components/<id>.json). */
export const loadMap = (id, root = '.') => readJson(path.join(root, 'data/components', id + '.json'));

/** A robot's resolved plan data (what plan-core's buildPlan reads). Throws on a broken reference. */
export function loadRobot(id, root = '.', lib = loadLibrary(root)) {
  const { data, errors } = resolveRobot(loadMap(id, root), lib.parts, lib.suppliers);
  if (errors.length) throw new Error(`data/components/${id}.json:\n  ` + errors.join('\n  '));
  return data;
}

/** A schema for resolved plan data (plan/<id>/data.json): the robot schema with suppliers and components filled in
 *  from the supplier and part schemas. For tests and tools that check resolved data with plan-core checkData(). */
export function resolvedSchema(root = '.') {
  const schema = (n) => readJson(path.join(root, SCHEMA_DIR, n + '.schema.json'));
  const robot = schema('robot'), part = schema('part'), sup = schema('suppliers');
  const item = robot.properties.components.items;
  const { $schema, ...partProps } = part.properties;   // eslint-disable-line no-unused-vars
  robot.properties.suppliers = sup.properties.suppliers;
  robot.properties.components.items = {
    type: 'object',
    required: [...new Set([...item.required, ...part.required.filter((k) => k !== 'id')])],
    properties: { ...partProps, ...item.properties }
  };
  delete robot.properties.$schema;
  return robot;
}

/** Every check; returns human-readable errors (empty = ok). */
export function checkComponents(root = '.') {
  const errors = [];
  const schema = (n) => readJson(path.join(root, SCHEMA_DIR, n + '.schema.json'));
  const S = { robot: schema('robot'), part: schema('part'), suppliers: schema('suppliers') };
  const supFile = readJson(path.join(root, 'data/parts/_suppliers.json'));
  for (const e of validateSchema(S.suppliers, supFile)) errors.push(`data/parts/_suppliers.json: ${e}`);
  const lib = loadLibrary(root);
  for (const [id, p] of Object.entries(lib.parts)) {
    for (const e of validateSchema(S.part, p)) errors.push(`data/parts/${id}.json: ${e}`);
    if (p.id !== id) errors.push(`data/parts/${id}.json: id "${p.id}" must match the file name`);
    for (const s of p.sources || []) if (s.supplier && !lib.suppliers[s.supplier]) errors.push(`data/parts/${id}.json: ${s.id}: unknown supplier "${s.supplier}"`);
  }
  const used = new Set();
  for (const id of robotIds(root)) {
    const f = `data/components/${id}.json`;
    const map = loadMap(id, root);
    const v = validateSchema(S.robot, map);
    if (v.length) { for (const e of v) errors.push(`${f}: ${e}`); continue; }
    if (map.meta.robot !== id) errors.push(`${f}: meta.robot "${map.meta.robot}" must match the file name`);
    for (const c of map.components) {
      used.add(c.part);
      if (!c.id.startsWith(id + '.')) errors.push(`${f}: component id ${c.id} must start with "${id}."`);
    }
    const { data, errors: re } = resolveRobot(map, lib.parts, lib.suppliers);
    for (const e of re) errors.push(`${f}: ${e}`);
    if (re.length) continue;
    for (const e of checkData(data, null)) errors.push(`${f}: ${e}`);
  }
  for (const id of Object.keys(lib.parts)) if (!used.has(id)) errors.push(`data/parts/${id}.json: no robot uses this part`);
  return errors;
}

/** The resolved data of every robot, as written to plan/<id>/data.json (stable formatting). */
export const resolvedJson = (data) => JSON.stringify(data, null, 1) + '\n';

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const errors = checkComponents();
  if (errors.length) { console.error('component data check failed:\n  ' + errors.join('\n  ')); process.exit(1); }
  console.log(`component data ok (${robotIds().length} robots, ${Object.keys(loadLibrary().parts).length} parts)`);
}
