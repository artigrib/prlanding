// Pipeline status of every catalogue robot (data/robots/_order.json "robots"), computed from the repository files,
// never edited by hand. Stages: card, 3D model, component map, purchase plan (cs + en), simulation level, assembly guide.
// See docs/pipeline/status.md for what each field means and how to raise the baseline.
//
//   node tools/pipeline.mjs                    write data/pipeline/status.json and stav/index.html (tools/build.mjs runs this)
//   node tools/pipeline.mjs --check            exit 1 if a robot fell below data/pipeline/baseline.json, a robot new in
//                                              _order.json has no component map, or status.json is not up to date
//   node tools/pipeline.mjs --update-baseline  raise the baseline to the current status (never lowers a stage)
//
// The output is deterministic (no build date). It is regenerated on main by .github/workflows/pipeline-status.yml,
// so PRs need not commit it and CI's "tree must be unchanged" check leaves these two files out. Data freshness
// (age of the oldest source check) depends on today's date, so /stav/ computes it in the browser.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const STATUS = 'data/pipeline/status.json';
export const BASELINE = 'data/pipeline/baseline.json';
export const TARGETS = 'data/pipeline/targets.json';
export const BOARD = 'stav/index.html';

// simulation levels (docs/pipeline/status.md). "arena" is the 150 g combat game: its own track, ranked like S2.
export const SIM_RANK = { none: -1, S0: 0, S1: 1, S2: 2, arena: 2, S3: 3 };
// browser sims that predate sim/models/ (keys of PR_SIMS / a card's "sim" field) and the level they reach today.
// sim/so101: MuJoCo, missions, LeRobot export = S3; sim/arena: the combat arena; sim/origin: MuJoCo showcase.
// A card pointing at a sim not listed here fails the status, so a new sim gets classified on purpose.
export const LEGACY_SIMS = { so101: 'S3', arena: 'arena', origin: 'S2' };
// stages a baseline can hold as true/false; a true stage may never become false
// rows made only of screws, wire or hand tools: any hardware shop has them, so a missing price check does not hold a
// robot back from "ready". A bundle that also holds bearings, rods, a power supply or a board does not belong here.
export const SMALL_PARTS = new Set(['so101-fasteners', 'exomy-fasteners', 'svrn-fasteners', 'vert150-fasteners', 'amazinghand-fasteners',
  'screw-assortment-m2-m3-m4', 'silicone-wire-26awg', 'phillips-screwdrivers-0-1']);
export const BOOL_STAGES = ['card', 'model', 'components', 'plan', 'guide'];

const readJson = (root, f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const exists = (root, f) => fs.existsSync(path.join(root, f));

// sources of one component row: inline "sources", or a part of the shared library (data/parts/<id>.json) referenced
// by "part" (string) or "parts" ([{ part }]) once the base schema (area B) moves rows there
function rowSources(root, row) {
  if (Array.isArray(row.sources)) return row.sources;
  const refs = typeof row.part === 'string' ? [row.part] : Array.isArray(row.parts) ? row.parts.map(p => (typeof p === 'string' ? p : p && p.part)) : [];
  const out = [];
  for (const id of refs.filter(Boolean)) {
    const f = `data/parts/${id}.json`;
    if (exists(root, f)) { const p = readJson(root, f); if (Array.isArray(p.sources)) out.push(...p.sources); }
  }
  return out;
}

export function componentStatus(root, id) {
  const f = `data/components/${id}.json`;
  if (!exists(root, f)) return null;
  const d = readJson(root, f);
  const rows = Array.isArray(d.components) ? d.components : [];
  let buyable = 0, verifiedRows = 0, oldest = null, newest = null;
  const open = [];   // rows still without a price seen in a shop, small parts left out
  const sources = { total: 0, verified: 0, carried: 0, unverified: 0, estimate: 0, other: 0 };
  for (const row of rows) {
    const src = rowSources(root, row);
    if (!src.length) continue;
    buyable++;
    if (src.some(s => s && s.status === 'verified')) verifiedRows++;
    else if (!SMALL_PARTS.has(row.part)) open.push(row.id);
    for (const s of src) {
      sources.total++;
      sources[s && s.status in sources && s.status !== 'total' && s.status !== 'other' ? s.status : 'other']++;
      const c = s && typeof s.checked === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.checked) ? s.checked : null;
      if (c && (!oldest || c < oldest)) oldest = c;
      if (c && (!newest || c > newest)) newest = c;
    }
  }
  const schema = typeof d.$schema === 'string' ? d.$schema : null;
  return {
    file: f,
    // "base" = the shared data/components/schema/robot.schema.json (area B); "own" = a per-robot schema
    schema: schema && /(^|\/)schema\/robot\.schema\.json$/.test(schema) ? 'base' : schema ? 'own' : 'none',
    rows: rows.length,
    buyable_rows: buyable,
    verified_rows: verifiedRows,
    verified_share: buyable ? Math.round((verifiedRows / buyable) * 100) / 100 : 0,
    open_rows: open,
    sources,
    oldest_checked: oldest,
    newest_checked: newest
  };
}

export function simStatus(root, card) {
  const id = card.id;
  const meta = `sim/models/${id}/meta.json`;
  if (exists(root, meta)) {
    const m = readJson(root, meta);
    const level = m.level in SIM_RANK && m.level !== 'none' ? m.level : null;
    if (!level) throw new Error(`${meta}: "level" must be one of ${Object.keys(SIM_RANK).filter(k => k !== 'none').join(', ')}`);
    return { level, source: meta, page: `sim/robot/?id=${id}` };
  }
  if (card.sim) {
    if (!(card.sim in LEGACY_SIMS)) throw new Error(`data/robots/${id}.json: sim "${card.sim}" has no level in tools/pipeline.mjs LEGACY_SIMS`);
    return { level: LEGACY_SIMS[card.sim], source: `data/robots/${id}.json sim`, page: `sim/${card.sim}/` };
  }
  if (exists(root, `models/${id}.glb`)) return { level: 'S0', source: `models/${id}.glb`, page: null };
  return { level: 'none', source: null, page: null };
}

export function targetLevel(targets, card) {
  return (targets.robots && targets.robots[card.id]) || (targets.by_cat && targets.by_cat[card.cat]) || 'S0';
}

export function robotStatus(root, id, targets) {
  const cardFile = `data/robots/${id}.json`;
  const card = exists(root, cardFile) ? readJson(root, cardFile) : { id };
  const components = componentStatus(root, id);
  const plan = { cs: exists(root, `plan/${id}/index.html`), en: exists(root, `en/plan/${id}/index.html`) };
  const sim = simStatus(root, card);
  const target = targetLevel(targets, card);
  const st = {
    id,
    name: card.name || id,
    cat: card.cat || null,
    card: exists(root, cardFile),
    licence: (card.license && card.license.status) || null,
    model: exists(root, `models/${id}.glb`),
    components: !!components,
    component_map: components,
    plan: plan.cs && plan.en,
    plan_pages: plan,
    sim: sim.level,
    sim_target: target,
    sim_page: sim.page,
    guide: exists(root, `navody/${id}-sestaveni/index.html`),
    device: exists(root, `devices/${id}`)
  };
  // done = the final picture (docs/pipeline/PLAN.md 3.5) for this robot; the tracker's freshness is judged at view time
  st.done = { components: st.components && components.schema === 'base', plan: st.plan, sim: SIM_RANK[st.sim] >= SIM_RANK[target] };
  // ready = the whole pipeline: the three above, and every part except screws, wire and tools has a price seen in a shop
  st.ready = Object.values(st.done).every(Boolean) && components.buyable_rows > 0 && !components.open_rows.length;
  return st;
}

export function computeStatus(root = '.') {
  const order = readJson(root, 'data/robots/_order.json');
  const targets = readJson(root, TARGETS);
  const robots = order.robots.map(id => robotStatus(root, id, targets));
  const count = k => robots.filter(r => r[k]).length;
  return {
    $comment: 'GENERATED by tools/pipeline.mjs from the repository files (run node tools/build.mjs). Do not edit.',
    stale_days: targets.stale_days,
    summary: {
      robots: robots.length,
      card: count('card'), model: count('model'), components: count('components'), plan: count('plan'), guide: count('guide'),
      sim_at_target: robots.filter(r => r.done.sim).length,
      components_base_schema: robots.filter(r => r.done.components).length,
      done: robots.filter(r => r.done.components && r.done.plan && r.done.sim).length
    },
    robots
  };
}

// baseline entry: the stages a robot has reached, which it may never lose
export const baselineEntry = r => ({ ...Object.fromEntries(BOOL_STAGES.map(k => [k, !!r[k]])), sim: r.sim });

// errors (strings) when the current status is below the baseline; pure, so tests can feed it any status
export function checkRegression(status, baseline) {
  const errors = [];
  const now = new Map(status.robots.map(r => [r.id, r]));
  const base = baseline.robots || {};
  for (const [id, b] of Object.entries(base)) {
    const r = now.get(id);
    if (!r) { errors.push(`${id}: in ${BASELINE} but not in data/robots/_order.json (remove it from the baseline on purpose)`); continue; }
    for (const k of BOOL_STAGES) if (b[k] && !r[k]) errors.push(`${id}: ${k} was reached (baseline) and is now missing`);
    if (b.sim && SIM_RANK[r.sim] < SIM_RANK[b.sim]) errors.push(`${id}: simulation ${r.sim} is below the baseline ${b.sim}`);
  }
  // a robot added to the catalogue after the baseline must come with its component map (docs/pipeline/status.md)
  for (const r of status.robots) {
    if (base[r.id]) continue;
    if (!r.card) errors.push(`${r.id}: new robot without data/robots/${r.id}.json`);
    if (!r.components) errors.push(`${r.id}: new robot without a component map data/components/${r.id}.json`);
  }
  return errors;
}

// the baseline raised to the current status; a stage is never lowered here (that is a deliberate hand edit)
export function raiseBaseline(status, baseline) {
  const robots = {};
  for (const r of status.robots) {
    const b = (baseline.robots || {})[r.id], c = baselineEntry(r);
    robots[r.id] = b ? { ...Object.fromEntries(BOOL_STAGES.map(k => [k, !!(b[k] || c[k])])), sim: SIM_RANK[c.sim] > SIM_RANK[b.sim] ? c.sim : b.sim } : c;
  }
  return { ...baseline, robots };
}

/* ---------- /stav/ board (cs, noindex) ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const CAT_CS = { arm: 'ruka', mobile: 'mobilní', legged: 'kráčející', desk: 'stolní', combat: 'bojový', lab: 'laboratoř' };
const yes = (ok, label, title) => `<td class="${ok ? 'ok' : 'no'}"${title ? ` title="${esc(title)}"` : ''}>${ok ? '✓' : '—'}${label ? ' ' + esc(label) : ''}</td>`;

export function renderBoard(status) {
  const S = status.summary;
  const rows = status.robots.map(r => {
    const c = r.component_map;
    const comp = c
      ? `<td class="${r.done.components ? 'ok' : 'part'}" title="${esc(`${c.rows} řádků, ${c.buyable_rows} se zdroji, ${c.sources.total} zdrojů; schéma: ${c.schema}`)}">${c.rows} ř. · ${Math.round(c.verified_share * 100)} % ověř.${c.schema === 'base' ? '' : ' · vlastní schéma'}</td>`
      : '<td class="no">—</td>';
    const fresh = c && c.oldest_checked ? `<td class="fresh" data-checked="${c.oldest_checked}">${c.oldest_checked}</td>` : '<td class="no">—</td>';
    const sim = `<td class="${r.done.sim ? 'ok' : r.sim === 'none' ? 'no' : 'part'}">${r.sim_page ? `<a href="../${esc(r.sim_page)}">${esc(r.sim)}</a>` : esc(r.sim)} / ${esc(r.sim_target)}</td>`;
    const plan = r.plan ? `<td class="ok"><a href="../plan/${esc(r.id)}/">✓</a></td>` : yes(false, r.plan_pages.cs || r.plan_pages.en ? 'jen jeden jazyk' : '');
    return `<tr data-id="${esc(r.id)}"><th scope="row"><a href="../sada/${esc(r.id)}/">${esc(r.name)}</a></th><td>${esc(CAT_CS[r.cat] || r.cat || '')}</td>`
      + yes(r.card, '', r.licence ? `licence: ${r.licence}` : '') + yes(r.model) + comp + fresh + plan + sim + yes(r.guide) + '</tr>';
  }).join('\n');
  return `<!doctype html>
<!-- GENERATED by tools/pipeline.mjs from data/pipeline/status.json — edit the tool, not this file -->
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Stav pipeline robotů | printedrobotics.cz</title>
<meta name="robots" content="noindex,nofollow">
<link rel="stylesheet" href="../assets/site.css">
<style>
.stav{padding:24px 0 64px}.stav table{border-collapse:collapse;width:100%;font-size:14px}
.stav th,.stav td{border-bottom:1px solid #ddd;padding:6px 8px;text-align:left;white-space:nowrap}
.stav thead th{position:sticky;top:0;background:#fff}.stav .ok{color:#14743a}.stav .no{color:#999}.stav .part{color:#a35a00}
.stav .stale{color:#b3261e;font-weight:600}.stav .sum{margin:8px 0 20px}.stav .wrapt{overflow-x:auto}
</style>
</head>
<body>
<main class="wrap stav">
<p><a href="../">printedrobotics.cz</a></p>
<h1>Stav pipeline robotů</h1>
<p class="sum">Interní přehled (generuje <code>tools/pipeline.mjs</code> ze souborů repozitáře). Robotů: ${S.robots} · mapa komponent: ${S.components} (základní schéma: ${S.components_base_schema}) · plán nákupu: ${S.plan} · simulace na cílové úrovni: ${S.sim_at_target} · návod: ${S.guide} · hotovo: ${S.done}.
Data starší než ${status.stale_days} dní jsou označena červeně.</p>
<div class="wrapt"><table data-testid="pipeline-board">
<thead><tr><th scope="col">Robot</th><th scope="col">Třída</th><th scope="col">Karta</th><th scope="col">3D model</th><th scope="col">Komponenty</th><th scope="col">Nejstarší ověření</th><th scope="col">Plán nákupu</th><th scope="col">Simulace / cíl</th><th scope="col">Návod</th></tr></thead>
<tbody>
${rows}
</tbody></table></div>
</main>
<script>
(function () {
  var days = ${Number(status.stale_days) || 30}, now = Date.now();
  document.querySelectorAll('td.fresh').forEach(function (td) {
    var age = Math.floor((now - Date.parse(td.getAttribute('data-checked') + 'T00:00:00Z')) / 864e5);
    td.textContent += ' (' + age + ' d)';
    if (age > days) { td.classList.add('stale'); td.title = 'starší než ' + days + ' dní'; }
  });
})();
</script>
</body>
</html>
`;
}

const json = o => JSON.stringify(o, null, 2) + '\n';

// writes status.json and the board; returns the status
export function writePipeline(root = '.') {
  const status = computeStatus(root);
  fs.mkdirSync(path.join(root, 'data/pipeline'), { recursive: true });
  fs.writeFileSync(path.join(root, STATUS), json(status));
  fs.mkdirSync(path.join(root, path.dirname(BOARD)), { recursive: true });
  fs.writeFileSync(path.join(root, BOARD), renderBoard(status));
  return status;
}

// the regression gate runs on a freshly computed status, so it never depends on the committed status.json
export function check(root = '.') {
  const status = computeStatus(root);
  return { status, errors: checkRegression(status, readJson(root, BASELINE)) };
}

// whether the committed status.json and board match the files. Not part of the gate: parallel data PRs each pass
// alone and leave them stale once merged together; .github/workflows/pipeline-status.yml regenerates them on main.
export function isFresh(root = '.') {
  const status = computeStatus(root);
  const same = (f, s) => exists(root, f) && fs.readFileSync(path.join(root, f), 'utf8') === s;
  return same(STATUS, json(status)) && same(BOARD, renderBoard(status));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = process.argv[2];
  if (arg === '--check') {
    const { status, errors } = check();
    if (errors.length) { console.error('pipeline check failed:\n  ' + errors.join('\n  ')); process.exit(1); }
    const S = status.summary;
    console.log(`pipeline ok: ${S.robots} robots, components ${S.components}, plan ${S.plan}, sim at target ${S.sim_at_target}, done ${S.done}`);
  } else if (arg === '--fresh') {
    if (!isFresh()) { console.error(`${STATUS} or ${BOARD} is out of date: run node tools/pipeline.mjs`); process.exit(1); }
    console.log('pipeline status files up to date');
  } else if (arg === '--update-baseline') {
    const b = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : {};
    const next = raiseBaseline(computeStatus(), { $comment: 'Stages each robot has reached and may not lose (tools/pipeline.mjs --check). Raise with node tools/pipeline.mjs --update-baseline; lowering is a hand edit with a reason in docs/pipeline/status.md.', ...b });
    fs.writeFileSync(BASELINE, json(next));
    console.log('baseline written:', BASELINE);
  } else if (!arg) {
    const s = writePipeline();
    console.log('pipeline status:', STATUS, BOARD, `(${s.robots.length} robots)`);
  } else { console.error('usage: node tools/pipeline.mjs [--check | --fresh | --update-baseline]'); process.exit(2); }
}
