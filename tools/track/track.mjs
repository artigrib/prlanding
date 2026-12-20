// Price and stock tracker for the parts library (pipeline area C, docs: tools/track/README.md).
//
// Re-checks every shop source already in data/parts/<part>.json, writes what changed back into the part (price, stock,
// checked, status carried → verified), a snapshot of the run to data/parts/_history/<date>.json and the freshness of
// every source to data/parts/_history/freshness.json. Never adds sources, never touches robot maps or pages: the
// build regenerates the plans from the parts.
//
//   node tools/track/track.mjs --fetch [--save-readings f.json]     read the shops (GitHub Actions) and apply
//   node tools/track/track.mjs --readings f.json                    apply readings saved by an earlier --fetch
//   node tools/track/track.mjs --fixtures tests/fixtures/track      read saved pages (index.json: url → file)
//   node tools/track/track.mjs --freshness                          only rewrite freshness.json
// options: --today YYYY-MM-DD, --only <part-id>, --dry-run (write nothing), --summary <file> (markdown report)
import fs from 'node:fs';
import path from 'node:path';
import { extract, fetchUrl, MANUAL_REASON, SUPPLIERS } from './extract.mjs';
import { decide, freshness, STALE_DAYS } from './apply.mjs';
import { politeFetcher } from './fetch.mjs';

export const HISTORY = 'data/parts/_history';
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const writeJson = (f, x) => fs.writeFileSync(f, JSON.stringify(x, null, 1) + '\n');

/** Part files of the library: { id: { file, part } }. */
export function loadParts(root = '.') {
  const dir = path.join(root, 'data/parts');
  const out = {};
  for (const f of fs.readdirSync(dir).filter((f) => /^[a-z0-9][a-z0-9-]*\.json$/.test(f)).sort()) out[f.slice(0, -5)] = { file: path.join(dir, f), part: readJson(path.join(dir, f)) };
  return out;
}

/** Every source the tracker looks at, with how it is read: [{ part, source, url (fetched) | null, reason }]. */
export function plan(parts, only = null) {
  const out = [];
  for (const [id, { part }] of Object.entries(parts)) {
    if (only && id !== only) continue;
    for (const s of part.sources || []) {
      if (s.kind === 'reference') continue;
      const ctx = { part: id, source: s.id, supplier: s.supplier };
      if (s.status === 'estimate') out.push({ ...ctx, url: null, reason: 'estimate: our assumption, not a shop price' });
      else if (!SUPPLIERS[s.supplier]) out.push({ ...ctx, url: null, reason: MANUAL_REASON[s.supplier] || 'no reader for this shop yet: check by hand' });
      else if (!fetchUrl(s)) out.push({ ...ctx, url: null, reason: 'the URL is a category page with several products: point the source at the product page' });
      else out.push({ ...ctx, url: fetchUrl(s), reason: null });
    }
  }
  return out;
}

/** Fetch each distinct URL once: { url: { ok, body } | { ok: false, error } }. */
export async function fetchAll(urls, fetcher = politeFetcher(), log = () => {}) {
  const out = {};
  for (const u of [...new Set(urls)]) {
    out[u] = await fetcher(u);
    log(`${out[u].ok ? 'ok  ' : 'FAIL'} ${u}${out[u].ok ? '' : ' – ' + out[u].error}`);
  }
  return out;
}

/** Pages saved as fixtures: dir/index.json maps a URL to a file in dir. */
export function fixturePages(dir) {
  const idx = readJson(path.join(dir, 'index.json'));
  const out = {};
  for (const [u, f] of Object.entries(idx)) out[u] = { ok: true, body: fs.readFileSync(path.join(dir, f), 'utf8') };
  return out;
}

/**
 * Apply fetched pages to the parts (in memory). Returns the run report; parts[...].part is updated in place and
 * parts[...].dirty set for the files to write.
 */
export function run(parts, pages, today, only = null) {
  const results = [];
  for (const t of plan(parts, only)) {
    const entry = parts[t.part];
    const s = entry.part.sources.find((x) => x.id === t.source);
    let reading;
    if (!t.url) reading = { mode: 'manual', reason: t.reason };
    else if (!pages[t.url]) reading = { ok: false, error: 'not fetched' };
    else if (!pages[t.url].ok) reading = { ok: false, error: pages[t.url].error };
    else reading = extract(t.supplier, pages[t.url].body, { label: s.label, part: t.part });
    const d = decide(s, reading, today);
    const before = { price: s.price ?? null, currency: s.currency ?? null, stock: s.stock ?? null, checked: s.checked, status: s.status };
    if (d.patch) { Object.assign(s, d.patch); entry.dirty = true; }
    results.push({ part: t.part, source: t.source, supplier: t.supplier, url: s.url, outcome: d.outcome,
      ...(d.patch ? { before, after: Object.fromEntries(Object.keys(d.patch).map((k) => [k, s[k]])) } : {}),
      ...(d.observed ? { observed: d.observed } : {}), ...(d.note ? { note: d.note } : {}) });
  }
  return { date: today, results };
}

/** Freshness of every source: what is stale and why. `last` = this run's results (if any) by part/source. */
export function freshnessReport(parts, today, last = []) {
  const byKey = new Map(last.map((r) => [`${r.part}/${r.source}`, r]));
  const sources = [];
  for (const [id, { part }] of Object.entries(parts)) {
    for (const s of part.sources || []) {
      if (s.kind === 'reference') continue;
      const r = byKey.get(`${id}/${s.id}`);
      const mode = s.status !== 'estimate' && SUPPLIERS[s.supplier] && fetchUrl(s) ? 'auto' : 'manual';
      sources.push({ part: id, source: s.id, supplier: s.supplier, mode, status: s.status, ...freshness(s, today),
        ...(r ? { last_outcome: r.outcome, ...(r.note ? { last_note: r.note } : {}) } : {}) });
    }
  }
  const count = (f) => sources.filter(f).length;
  return {
    $comment: 'Generated by tools/track/track.mjs. A source is stale when its checked date is more than stale_after_days before generated.',
    generated: today, stale_after_days: STALE_DAYS,
    counts: { sources: sources.length, auto: count((s) => s.mode === 'auto'), manual: count((s) => s.mode === 'manual'), stale: count((s) => s.stale) },
    sources
  };
}

/** Markdown report of a run (job summary in GitHub Actions). */
export function summary(report, fresh) {
  const by = (o) => report.results.filter((r) => r.outcome === o);
  const L = [`## Price check ${report.date}`, '',
    `| changed | unchanged | review | failed | manual | stale |`, `|---|---|---|---|---|---|`,
    `| ${by('changed').length} | ${by('unchanged').length} | ${by('review').length} | ${by('failed').length} | ${by('manual').length} | ${fresh.counts.stale} |`, ''];
  const row = (r) => `- \`${r.part}\` / ${r.source}: ${r.after && 'price' in r.after ? `${r.before.price} → ${r.after.price} ${r.before.currency}` : ''}${r.after && r.after.stock ? ` stock "${r.after.stock}"` : ''}${r.note ? r.note : ''}`;
  for (const [o, h] of [['changed', 'Changed'], ['review', 'Needs a person (nothing written)'], ['failed', 'Could not read']]) {
    if (by(o).length) L.push(`### ${h}`, ...by(o).map(row), '');
  }
  const stale = fresh.sources.filter((s) => s.stale);
  if (stale.length) L.push(`### Stale (older than ${fresh.stale_after_days} days)`, ...stale.map((s) => `- \`${s.part}\` / ${s.source} (${s.mode}): checked ${s.checked}, ${s.age_days} days`), '');
  return L.join('\n');
}

/** Write the touched parts, the run snapshot and the freshness file. */
export function write(root, parts, report, fresh) {
  for (const e of Object.values(parts)) if (e.dirty) writeJson(e.file, e.part);
  const dir = path.join(root, HISTORY);
  fs.mkdirSync(dir, { recursive: true });
  if (report) writeJson(path.join(dir, report.date + '.json'), report);
  writeJson(path.join(dir, 'freshness.json'), fresh);
}

function args(argv) {
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith('--')) { a._.push(k); continue; }
    const name = k.slice(2);
    if (['fetch', 'dry-run', 'freshness'].includes(name)) a[name] = true;
    else a[name] = argv[++i];
  }
  return a;
}

async function main() {
  const a = args(process.argv.slice(2));
  const root = '.';
  const today = a.today || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d\d-\d\d$/.test(today)) throw new Error('--today must be YYYY-MM-DD');
  const parts = loadParts(root);
  if (a.freshness) {
    const fresh = freshnessReport(parts, today);
    if (!a['dry-run']) write(root, {}, null, fresh);
    console.log(`${fresh.counts.stale} of ${fresh.counts.sources} sources stale on ${today}`);
    return;
  }
  let pages;
  if (a.fetch) {
    pages = await fetchAll(plan(parts, a.only).filter((t) => t.url).map((t) => t.url), politeFetcher(), (m) => console.error(m));
    if (a['save-readings']) writeJson(a['save-readings'], pages);
  } else if (a.readings) pages = readJson(a.readings);
  else if (a.fixtures) pages = fixturePages(a.fixtures);
  else throw new Error('say where the pages come from: --fetch, --readings <file> or --fixtures <dir>');
  const report = run(parts, pages, today, a.only || null);
  const fresh = freshnessReport(parts, today, report.results);
  if (!a['dry-run']) write(root, parts, report, fresh);
  const md = summary(report, fresh);
  if (a.summary) fs.appendFileSync(a.summary, md + '\n');
  console.log(md);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e.message); process.exit(1); });
