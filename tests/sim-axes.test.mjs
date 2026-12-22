// Machines with one to three axes (sim/core/axes.js): Stack-chan, OpenFlexure, UC2, Poseidon, Sidekick. Keys move what
// the visitor sees the way it is seen, fine drives move slowly and read in tenths, links stop where the parts meet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './sim-node.mjs';
import { Joints, selfDepth, valueText } from '../sim/core/joints.js';
import { Axes } from '../sim/core/axes.js';

const DT = 1 / 60;
const setup = async (id) => {
  const { mj, meta, model: m, data: d } = await load(id), J = new Joints(mj, m, d, meta), A = new Axes(mj, m, d, J, meta);
  return { mj, meta, m, d, J, A, i: (n) => J.index(n), hold: (a, h, sec) => { for (let t = 0; t < sec; t += DT) { A.keys({ x: 0, y: 0, z: 0, ...a }, h, DT); J.step(DT); } },
    run: (sec, each) => { for (let t = 0; t < sec; t += DT) { J.step(DT); if (each) each(); } }, tip: () => { A.pose(); return A.at(A.tip.b, A.tip.pos); }, end: () => { A.dispose(); m.delete(); d.delete(); } };
};
/** camera heading a (rad): f away from the viewer, r to the right */
const cam = (a) => ({ f: [Math.cos(a), Math.sin(a)], r: [Math.sin(a), -Math.cos(a)] });

test('key pairs go by what a joint does', async () => {
  const want = { stackchan: { x: 'pan', y: 'tilt' }, poseidon: { x: 'carriage' }, uc2: { z: 'focus', y: 'sample' }, openflexure: { z: 'focus' }, sidekick: {} };
  for (const [id, slots] of Object.entries(want)) {
    const s = await setup(id);
    assert.deepEqual(Object.fromEntries(Object.entries(s.A.slot).filter((x) => x[1] >= 0).map(([k, i]) => [k, s.J.list[i].name])), slots, id);
    assert.equal(s.A.plane.length, ['openflexure', 'sidekick'].includes(id) ? 2 : 0, id);
    s.end();
  }
});

for (const id of ['openflexure', 'sidekick']) {
  test(`${id}: WASD move the ${id === 'sidekick' ? 'nozzle' : 'stage'} as seen, from any side`, async () => {
    for (const a of [0, 1.2, 2.5, 4]) for (const [k, dir] of [[{ x: 1 }, 'r'], [{ y: 1 }, 'f'], [{ x: -1 }, 'r']]) {
      const s = await setup(id), h = cam(a), p = s.tip();
      s.hold(k, h, 0.2);
      const q = s.tip(), v = [q[0] - p[0], q[1] - p[1]], n = Math.hypot(...v), sign = k.x || k.y;
      assert.ok(n > 5e-4, `moves (${n})`);
      assert.ok(sign * (v[0] * h[dir][0] + v[1] * h[dir][1]) / n > 0.95, `camera ${a}, ${JSON.stringify(k)}`);
      s.end();
    }
  });
}

test('poseidon: D pushes the carriage to the right of the screen from both sides', async () => {
  for (const [a, sign] of [[Math.PI / 2, 1], [-Math.PI / 2, -1]]) {
    const s = await setup('poseidon'); s.J.set(0, 0.07); s.run(2);
    s.hold({ x: 1 }, cam(a), 0.3);
    assert.ok(sign * (s.J.q(0) - 0.07) > 0.01, `camera ${a}: ${s.J.q(0)}`);
    s.end();
  }
});

test('gears count as moved by their stage, the frame by nothing', async () => {
  const s = await setup('openflexure'), b = (n) => s.mj.mj_name2id(s.m, s.mj.mjtObj.mjOBJ_BODY.value, n);
  assert.deepEqual(s.A.movers(b('stage')), [s.i('stage_x'), s.i('stage_y')]);
  assert.deepEqual(s.A.movers(b('small_gear_z')), [s.i('focus')]);
  assert.deepEqual(s.A.movers(b('base')), []);
  s.end();
});

test('fine drives do not jump: a slide needs over a second for its range', async () => {
  for (const id of ['uc2', 'openflexure']) {
    const s = await setup(id), i = s.i('focus'), j = s.J.list[i];
    s.J.set(i, j.lo); s.run(3); s.J.set(i, j.hi); s.run(0.5);
    assert.ok(s.J.q(i) < j.lo + 0.5 * (j.hi - j.lo), id); s.run(2); assert.ok(Math.abs(s.J.q(i) - j.hi) < 1e-9, id);
    s.end();
  }
});

test('values read in the precision of the axis', () => {
  const mm = (r) => ({ slide: true, lo: -r / 2, hi: r / 2 });
  assert.equal(valueText(mm(0.002), 0.00034), '0.34 mm');
  assert.equal(valueText(mm(0.012), -0.00121, 'cs'), '-1,2 mm');
  assert.equal(valueText(mm(0.012), -0.00001), '0.0 mm');
  assert.equal(valueText(mm(0.15), 0.0364), '36 mm');
  assert.equal(valueText({ slide: false, lo: -1, hi: 1 }, -Math.PI / 6), '-30°');
});

test('sidekick: the arm stops at the housing and comes back at once', async () => {
  const s = await setup('sidekick'), [a, b] = [s.i('swing'), s.i('spread')];
  let deep = 0; const watch = () => { deep = Math.max(deep, selfDepth(s.m, s.d)); };
  for (const [x, y] of [['hi', 'hi'], ['lo', 'lo'], ['hi', 'lo'], ['lo', 'hi']]) { s.J.set(a, s.J.list[a][x]); s.J.set(b, s.J.list[b][y]); s.run(3, watch); s.J.goHome(); s.run(3, watch); }
  assert.ok(deep < 0.001, `${(deep * 1000).toFixed(1)} mm inside the housing`);
  s.J.set(b, s.J.list[b].hi); s.run(2); s.J.set(a, s.J.list[a].hi); s.run(3, watch);
  const q = s.J.q(a); assert.ok(q < s.J.list[a].hi - 0.1, 'met the housing');
  s.J.nudge(a, -0.02); s.run(0.1); assert.ok(s.J.q(a) < q - 0.015, 'the way back starts at once');
  s.end();
});

test('stackchan: every tilt is reachable at every pan', async () => {
  const s = await setup('stackchan');
  for (const p of ['lo', 'hi']) for (const t of ['lo', 'hi']) {
    s.J.set(0, s.J.list[0][p]); s.J.set(1, s.J.list[1][t]); s.run(3);
    assert.ok(Math.abs(s.J.q(0) - s.J.list[0][p]) < 1e-6 && Math.abs(s.J.q(1) - s.J.list[1][t]) < 1e-6, `${p} ${t}`);
  }
  s.end();
});
