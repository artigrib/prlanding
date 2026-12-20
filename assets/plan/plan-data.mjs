// Robot map + parts library → the plan data that plan-core reads (pure: no DOM, no fs, no network).
//
//   data/components/<robot>.json   the robot's map (base schema data/components/schema/robot.schema.json):
//                                  configs, printing, tools, build time, arrivals and components that point to parts
//   data/parts/<part>.json         one part with its supplier sources (shared by every robot that uses it)
//   data/parts/_suppliers.json     shops: shipping to CZ, VAT handling, delivery estimates (shared)
//
// resolveRobot() joins them into one object with the shape plan-core has always read: data.suppliers is an object
// of the suppliers the map lists, every component carries its part's name, specs and sources. The build writes it to
// plan/<robot>/data.json for the plan page, the MCP bridge and anyone who wants the full data in one file.

/** Fields a robot's component may not override: the part's identity and its sources stay shared. */
const SHARED_ONLY = ['sources', 'id'];

/**
 * @param {object} map        data/components/<robot>.json
 * @param {Object<string, object>} parts      part id → data/parts/<id>.json
 * @param {Object<string, object>} suppliers  supplier id → entry of data/parts/_suppliers.json
 * @returns {{ data: object, errors: string[] }}  data = resolved plan data; errors = broken references (empty = ok)
 */
export function resolveRobot(map, parts, suppliers) {
  const errors = [];
  const R = map.meta && map.meta.robot;
  const sup = {};
  for (const k of map.suppliers || []) {
    if (!suppliers[k]) errors.push(`suppliers: unknown supplier "${k}" (add it to data/parts/_suppliers.json)`);
    else sup[k] = suppliers[k];
  }
  const components = (map.components || []).map((c) => {
    const p = parts[c.part];
    if (!p) { errors.push(`${c.id}: unknown part "${c.part}" (no data/parts/${c.part}.json)`); return { ...c, sources: [] }; }
    for (const k of SHARED_ONLY) if (k !== 'id' && k in c) errors.push(`${c.id}: "${k}" belongs to the part (data/parts/${c.part}.json), not the robot`);
    const { $schema, id, ...shared } = p;   // eslint-disable-line no-unused-vars
    const { id: cid, part, ...own } = c;
    return { id: cid, ...shared, ...own, part };
  });
  // every shop the plan can show must be listed in the map, so the map says which shops a robot's plan uses
  const used = new Set();
  for (const c of components) for (const s of c.sources) used.add(s.supplier);
  for (const k of (map.kits || [])) used.add(k.seller);
  for (const k of ((map.printing || {}).service || {}).sources || []) used.add(k);
  for (const k of used) if (k && !(map.suppliers || []).includes(k)) errors.push(`suppliers: "${k}" is used by ${R} but not listed in its "suppliers"`);
  // page copy (map.page) is for the page generator (assets/plan/plan-page.mjs), not part of the plan data
  const { $schema, page, ...rest } = map;   // eslint-disable-line no-unused-vars
  // the price tracker (tools/track/) re-checks part sources and writes only data/parts/, so the plan's date is the
  // newer of the map's own date and its newest part source check
  let generated = rest.meta && rest.meta.generated;
  for (const c of components) for (const s of c.sources) if (s.checked && generated && s.checked > generated) generated = s.checked;
  const meta = rest.meta ? { ...rest.meta, generated } : rest.meta;
  return { data: { ...rest, meta, suppliers: sup, components }, errors };
}

/** Part ids a robot map uses, in order. */
export const partsOf = (map) => [...new Set((map.components || []).map((c) => c.part))];
