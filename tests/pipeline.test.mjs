// Pipeline status (tools/pipeline.mjs): the committed status.json matches the files, every catalogue robot is listed,
// and the regression gate fails when a robot loses a stage or a new robot comes without a component map.
// Run: node --test tests/pipeline.test.mjs   (part of npm run test:unit)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { computeStatus, checkRegression, raiseBaseline, baselineEntry, renderBoard, check, componentStatus, simStatus } from '../tools/pipeline.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const order = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/robots/_order.json'), 'utf8')).robots;
const clone = o => JSON.parse(JSON.stringify(o));

test('status.json is up to date and the repository is not below the baseline', () => {
  const { errors } = check(ROOT);
  assert.deepEqual(errors, []);
});

test('status lists every catalogue robot in _order.json order, showcase excluded', () => {
  const s = computeStatus(ROOT);
  assert.deepEqual(s.robots.map(r => r.id), order);
  assert.ok(!s.robots.some(r => r.id === 'origin'));
  for (const r of s.robots) assert.ok(r.card && r.model, `${r.id}: card and model expected`);
});

test('status reads the existing stages: so101 plan + S3 sim + guide, svrn arena + plan', () => {
  const s = computeStatus(ROOT), by = id => s.robots.find(r => r.id === id);
  assert.equal(by('so101').sim, 'S3');
  assert.equal(by('so101').plan, true);
  assert.equal(by('so101').guide, true);
  assert.equal(by('svrn').sim, 'arena');
  assert.equal(by('svrn').plan, true);
  assert.equal(by('vert150').sim, 'arena');
  assert.equal(by('vert150').components, false);
  const c = by('so101').component_map;
  assert.ok(c.rows > 0 && c.buyable_rows <= c.rows && c.verified_rows <= c.buyable_rows);
  assert.ok(c.verified_share >= 0 && c.verified_share <= 1);
  assert.match(c.oldest_checked, /^\d{4}-\d{2}-\d{2}$/);
});

test('baseline covers every robot', () => {
  const b = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pipeline/baseline.json'), 'utf8'));
  assert.deepEqual(Object.keys(b.robots).sort(), [...order].sort());
});

test('gate: losing a stage or a lower sim level fails', () => {
  const s = computeStatus(ROOT);
  const base = raiseBaseline(s, {});
  assert.deepEqual(checkRegression(s, base), []);
  const worse = clone(s);
  const so = worse.robots.find(r => r.id === 'so101');
  so.plan = false; so.sim = 'S2';
  const svrn = worse.robots.find(r => r.id === 'svrn');
  svrn.components = false;
  const e = checkRegression(worse, base);
  assert.ok(e.some(x => /so101: plan/.test(x)), e.join('\n'));
  assert.ok(e.some(x => /so101: simulation S2 is below the baseline S3/.test(x)), e.join('\n'));
  assert.ok(e.some(x => /svrn: components/.test(x)), e.join('\n'));
});

test('gate: a robot new in _order.json needs a component map; a dropped robot must leave the baseline on purpose', () => {
  const s = computeStatus(ROOT);
  const base = raiseBaseline(s, {});
  const more = clone(s);
  more.robots.push({ ...clone(s.robots.find(r => r.id === 'vert150')), id: 'newbot' });
  assert.ok(checkRegression(more, base).some(x => /newbot: new robot without a component map/.test(x)));
  more.robots.at(-1).components = true;
  assert.deepEqual(checkRegression(more, base), []);
  const fewer = clone(s);
  fewer.robots = fewer.robots.filter(r => r.id !== 'otto');
  assert.ok(checkRegression(fewer, base).some(x => /otto: in data\/pipeline\/baseline.json but not in/.test(x)));
});

test('raiseBaseline never lowers a stage', () => {
  const s = computeStatus(ROOT);
  const base = raiseBaseline(s, {});
  const worse = clone(s);
  Object.assign(worse.robots.find(r => r.id === 'so101'), { plan: false, sim: 'S0', guide: false });
  const after = raiseBaseline(worse, base);
  assert.deepEqual(after.robots.so101, base.robots.so101);
  const better = clone(s);
  Object.assign(better.robots.find(r => r.id === 'otto'), { components: true, sim: 'S2' });
  assert.deepEqual(raiseBaseline(better, base).robots.otto, baselineEntry(better.robots.find(r => r.id === 'otto')));
});

// a throwaway repository tree to test the file readers without touching the real data
function fixture(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pipeline-'));
  for (const [f, c] of Object.entries(files)) {
    fs.mkdirSync(path.join(dir, path.dirname(f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), typeof c === 'string' ? c : JSON.stringify(c));
  }
  return dir;
}

test('component map: inline sources and shared parts library (data/parts) both count; base schema detected', () => {
  const dir = fixture({
    'data/components/bot.json': {
      $schema: './schema/robot.schema.json',
      components: [
        { id: 'a', sources: [{ status: 'verified', checked: '2026-11-01' }, { status: 'carried', checked: '2026-10-01' }] },
        { id: 'b', part: 'servo-x' },
        { id: 'c', parts: [{ part: 'missing' }] }
      ]
    },
    'data/parts/servo-x.json': { sources: [{ status: 'estimate', checked: '2026-12-01' }] }
  });
  const c = componentStatus(dir, 'bot');
  assert.equal(c.schema, 'base');
  assert.equal(c.rows, 3);
  assert.equal(c.buyable_rows, 2);
  assert.equal(c.verified_rows, 1);
  assert.equal(c.verified_share, 0.5);
  assert.deepEqual(c.sources, { total: 3, verified: 1, carried: 1, unverified: 0, estimate: 1, other: 0 });
  assert.equal(c.oldest_checked, '2026-10-01');
  assert.equal(c.newest_checked, '2026-12-01');
  assert.equal(componentStatus(dir, 'nobot'), null);
});

test('sim level: sim/models/<id>/meta.json wins, then the card sim, then the GLB; unknown sims are refused', () => {
  const dir = fixture({ 'sim/models/m/meta.json': { level: 'S2' }, 'sim/models/bad/meta.json': { level: 'S9' }, 'models/g.glb': '' });
  assert.equal(simStatus(dir, { id: 'm', sim: 'so101' }).level, 'S2');
  assert.equal(simStatus(dir, { id: 'x', sim: 'arena' }).level, 'arena');
  assert.equal(simStatus(dir, { id: 'g' }).level, 'S0');
  assert.equal(simStatus(dir, { id: 'none' }).level, 'none');
  assert.throws(() => simStatus(dir, { id: 'bad' }), /level/);
  assert.throws(() => simStatus(dir, { id: 'y', sim: 'brandnew' }), /LEGACY_SIMS/);
});

test('/stav/ board: noindex, one row per robot, matches the committed page', () => {
  const s = computeStatus(ROOT);
  const html = renderBoard(s);
  assert.match(html, /<meta name="robots" content="noindex,nofollow">/);
  assert.equal((html.match(/<tr data-id=/g) || []).length, order.length);
  assert.equal(fs.readFileSync(path.join(ROOT, 'stav/index.html'), 'utf8'), html);
  assert.ok(!fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8').includes('/stav/'), '/stav/ must stay out of the sitemap');
});

test('CLI --check exits 1 on a regression and 0 when the tree is at the baseline (what the CI step runs)', async () => {
  const { spawnSync } = await import('node:child_process');
  const tool = path.join(ROOT, 'tools/pipeline.mjs');
  const dir = fixture({
    'data/robots/_order.json': { robots: ['a'] },
    'data/robots/a.json': { id: 'a', name: 'A', cat: 'lab' },
    'data/components/a.json': { components: [] },
    'data/pipeline/targets.json': { stale_days: 30, by_cat: { lab: 'S1' } },
    'models/a.glb': '',
    'plan/a/index.html': '', 'en/plan/a/index.html': ''
  });
  const run = (...a) => spawnSync(process.execPath, [tool, ...a], { cwd: dir, encoding: 'utf8' });
  fs.writeFileSync(path.join(dir, 'data/pipeline/baseline.json'), '{}');
  assert.equal(run('--update-baseline').status, 0);
  assert.equal(run().status, 0);
  const ok = run('--check');
  assert.equal(ok.status, 0, ok.stderr);
  fs.rmSync(path.join(dir, 'en/plan/a/index.html'));
  run();   // the build regenerates status.json, then the gate runs
  const bad = run('--check');
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /a: plan was reached \(baseline\) and is now missing/);
});
