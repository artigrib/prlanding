// S3 of the shared engine (sim/core/tasks.js, sim/core/lerobot.js) for every model with meta.tasks: the task scene
// compiles, missions place reachable targets and detect success, the recorder and the LeRobot export agree with the
// robot's LeRobot naming. docs/pipeline/sim-tasks.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateMeta, checkModel } from '../sim/core/meta.js';
import { Joints } from '../sim/core/joints.js';
import { Drive } from '../sim/core/drive.js';
import { Gait } from '../sim/core/gait.js';
import { network, walker } from '../sim/core/policy.js';
import { mountModel, loadMujoco, resetPose, MODELS_DIR } from '../sim/core/mujoco.js';
import { Axes } from '../sim/core/axes.js';
import { taskXml, taskReader, workspace, Mission, Recorder, rootBody, MISSIONS, CUBE } from '../sim/core/tasks.js';
import { buildDataset, specFromMeta, parseDemo, toUnit, BASE_NAMES } from '../sim/core/lerobot.js';
import { metaOf, modelIds, read } from './sim-node.mjs';

const WITH_TASKS = modelIds().filter((id) => metaOf(id).tasks);
const FIRST_ARMS = ['koch', 'lekiwi', 'so102', 'xle'];   // wave 4, first group (pipeline/PLAN.md 3.3)

// one MuJoCo instance per robot: a wasm heap that has compiled a dozen big models in a row runs out of memory
const instances = new Map();
const mujocoFor = (id) => { if (!instances.has(id)) { instances.clear(); instances.set(id, loadMujoco({ read })); } return instances.get(id); };
async function loadTask(id) {
  const mj = await mujocoFor(id), meta = metaOf(id), base = new URL(id + '/meta.json', MODELS_DIR);
  const { model: m, data: d, net } = await mountModel(mj, meta, base, { read: taskReader(read, meta, new URL(meta.files[meta.model], base)) });
  const J = new Joints(mj, m, d, meta), drive = meta.gait ? walker(J, meta, net) : meta.drive ? new Drive(mj, m, d, meta.drive) : null;
  if (meta.gait) { const step = J.step.bind(J); J.step = (dt) => { drive.tick(dt); step(dt); }; }   // as RobotSim.tick does
  return { mj, meta, m, d, J, drive, ws: workspace(mj, m, d, meta), free: () => { m.delete(); d.delete(); } };
}
const run = (J, sec, each) => { for (let t = 0; t < sec - 1e-9; t += 1 / 60) { J.step(1 / 60); if (each) each(1 / 60); } };
/** Move the listed joints to their goal like a steady hand would (2 s ramp), stepping the mission. */
function rampTo(J, q, ms, sec = 2) {
  const goals = q.map(([jid, v]) => [J.list.findIndex((x) => x.jid === jid), v]).filter(([i]) => i >= 0);
  const from = goals.map(([i]) => J.target(i));
  let t = 0;
  run(J, sec, (dt) => { t += dt; const f = Math.min(1, t / sec); goals.forEach(([i, v], k) => J.set(i, from[k] + (v - from[k]) * f)); ms && ms.update(dt); });
}

// wave 4, second group: the other arms with a model and the wheeled robots (docs/pipeline/sim-tasks.md lists who waits and why)
const SECOND = ['aira', 'parol6', 'thor', 'orca', 'exomy', 'lizard', 'osr', 'rc128', 'sawppy', 'zcar2'];
// third group: the hand (workspace from physics, its fingers are closed linkages) and the walking robots
const THIRD = ['hand', 'sesame', 'duck', 'bhl', 'spot', 'otto'];
// machines without physics (meta.kinematic): microscopes, a pump, a dispenser, a head
const MACHINES = ['openflexure', 'poseidon', 'sidekick', 'stackchan', 'uc2'];
test('wave 4 robots have tasks', () => {
  assert.deepEqual(modelIds().filter((id) => metaOf(id).kinematic).sort(), MACHINES);
  for (const id of [...FIRST_ARMS, ...SECOND, ...THIRD, ...MACHINES]) assert.ok(WITH_TASKS.includes(id), id);
});

for (const id of WITH_TASKS) {
  test(`${id}: tasks keep the contract and the task scene compiles`, async () => {
    const meta = metaOf(id);
    assert.deepEqual(validateMeta(meta, id), []);
    assert.equal(meta.level, 'S3');
    assert.equal(meta.page, `/sim/tasks/?id=${id}`);
    const { mj, m, free } = await loadTask(id);
    assert.deepEqual(checkModel(meta, mj, m), []);
    const cube = mj.mj_name2id(m, mj.mjtObj.mjOBJ_BODY.value, CUBE);
    assert.equal(cube >= 0, meta.tasks.missions.includes('push'), 'the cube exists exactly when there is a push mission');
    free();
  });

  test(`${id}: the robot without the cube is the robot (rootBody, follow)`, async () => {
    const { mj, m, meta, free } = await loadTask(id);
    const r = rootBody(mj, m);
    if (meta.drive || meta.gait) assert.notEqual(mj.mj_id2name(m, mj.mjtObj.mjOBJ_BODY.value, r), CUBE);
    else assert.equal(r, -1);
    free();
  });

  test(`${id}: missions are seeded, complete and solvable`, async () => {
    const L = await loadTask(id), { mj, m, d, J, meta, ws } = L;
    if ((meta.tasks.tips || []).length) assert.ok(ws.points.length > 100, 'workspace too small: ' + ws.points.length);
    for (const kind of meta.tasks.missions) {
      for (const seed of [1, 2, 3]) {
        const a = new Mission({ mj, m, d, meta, ws }, kind, seed).start(), b = new Mission({ mj, m, d, meta, ws }, kind, seed).start();
        assert.deepEqual(a.targets.map((t) => t.pos), b.targets.map((t) => t.pos), `${kind} ${seed}: same seed, same targets`);
        assert.equal(a.targets.length, kind === 'push' ? 1 : 3, `${kind} ${seed}: target count`);
      }
    }
    if (meta.tasks.missions.includes('aim')) {
      for (let seed = 1; seed <= 20; seed++) {
        resetPose(mj, m, d, meta); J.resetTargets();
        const ms = new Mission({ mj, m, d, meta, ws }, 'aim', seed).start();
        assert.equal(ms.targets.length, 3, `aim seed ${seed}: three targets`);
        assert.ok(!ms.aim.off(ms.targets[0]).on, `aim seed ${seed}: the start pose is not a solution`);
        for (const [i, t] of ms.targets.entries()) { rampTo(J, t.q, ms, 0.5); run(J, 3, (dt) => { if (ms.k === i) ms.update(dt); }); assert.equal(ms.k, i + 1, `aim seed ${seed}: target ${i + 1}`); }
      }
    }
    if (meta.tasks.missions.includes('reach')) {
      for (const seed of [1, 2, 3]) {
        L.free(); Object.assign(L, await loadTask(id));
        const ms = new Mission({ mj: L.mj, m: L.m, d: L.d, meta, ws: L.ws }, 'reach', seed).start();
        for (const t of ms.targets) { rampTo(L.J, t.q, ms); run(L.J, 4, (dt) => ms.update(dt)); }
        assert.ok(ms.done, `reach seed ${seed}: reached ${ms.k} of ${ms.total} by driving the joints to the sampled poses`);
      }
    }
    L.free();
  });

  if (metaOf(id).tasks.missions.includes('push')) {
    test(`${id}: push: the cube rests by itself, collides with the robot and counts only on the pad`, async () => {
      const { mj, m, d, J, meta, ws, free } = await loadTask(id);
      const ms = new Mission({ mj, m, d, meta, ws }, 'push', 1).start();
      const c0 = ms.cubePos();
      run(J, 2, (dt) => ms.update(dt));
      assert.ok(Math.hypot(ms.cubePos()[0] - c0[0], ms.cubePos()[1] - c0[1]) < 0.005, 'the cube stays put when untouched');
      assert.ok(!ms.done, 'not done off the pad');
      // the cube dropped onto the gripper lands on it (robot collision geoms are contype 2 / conaffinity 1)
      const hand = mj.mj_name2id(m, mj.mjtObj.mjOBJ_BODY.value, meta.tasks.tips[0].body);
      let g = -1; for (let i = 0; i < m.ngeom; i++) if (m.geom_bodyid[i] === hand && m.geom_contype[i]) { g = i; break; }
      assert.ok(g >= 0, 'the gripper has a collision geom');
      const above = Array.from(d.geom_xpos.subarray(3 * g, 3 * g + 3)); above[2] += m.geom_rbound[g] + 0.03;
      ms.placeCube(above);
      let hit = false; run(J, 0.5, () => { hit = hit || ms.cubeTouchesRobot(); });
      assert.ok(hit, 'cube dropped on the gripper touches it');
      ms.start();
      const pad = ms.targets[0].pos;
      ms.placeCube([pad[0], pad[1], ms.cube.h]);
      run(J, 1.5, (dt) => ms.update(dt));
      assert.ok(ms.done, 'cube resting on the pad completes the mission');
      free();
    });
  }

  if (metaOf(id).tasks.missions.includes('drive')) {
    test(`${id}: drive: the base moves on command and the rings count in order`, async () => {
      const { mj, m, d, J, drive, meta, ws, free } = await loadTask(id);
      let ms = new Mission({ mj, m, d, meta, ws }, 'drive', 1).start(); const r = ms.root, q = m.jnt_qposadr[m.body_jntadr[r]];
      const p0 = Array.from(d.xpos.subarray(3 * r, 3 * r + 2));
      drive.set(1, 0); run(J, 1.5, (dt) => ms.update(dt)); drive.stop(); run(J, 0.5);
      assert.ok(Math.hypot(d.xpos[3 * r] - p0[0], d.xpos[3 * r + 1] - p0[1]) > 0.1, 'forward command moves the base');
      ms = new Mission({ mj, m, d, meta, ws }, 'drive', 1).start();
      const order = [2, 0, 1];                                     // out of order: only the active ring counts
      d.qpos[q] = ms.targets[order[0]].pos[0]; d.qpos[q + 1] = ms.targets[order[0]].pos[1]; mj.mj_forward(m, d);
      assert.equal(ms.update(1 / 60).k, 0);
      for (const t of ms.targets) { d.qpos[q] = t.pos[0]; d.qpos[q + 1] = t.pos[1]; mj.mj_forward(m, d); ms.update(1 / 60); }
      assert.ok(ms.done);
      free();
    });
  }

  test(`${id}: the recorder writes LeRobot rows that the exporter turns into a v2.1 dataset`, async () => {
    const { mj, m, d, J, drive, meta, ws, free } = await loadTask(id);
    const kind = meta.tasks.missions[0], ms = new Mission({ mj, m, d, meta, ws }, kind, 1).start();
    const rec = new Recorder({ mj, m, d, joints: J, drive }, meta), spec = rec.spec;
    assert.equal(spec.robotType, meta.tasks.lerobot.robot_type);
    assert.deepEqual(spec.names, Object.values(meta.tasks.lerobot.joints).map((n) => n + '.pos').concat(meta.tasks.lerobot.base ? BASE_NAMES : []));
    rec.start(ms);
    const g = J.list.findIndex((j) => j.grip);
    if (g >= 0) J.set(g, J.list[g].hi);
    if (drive) drive.set(1, 0);
    run(J, 2, () => rec.tick());
    if (drive) drive.stop();
    const demo = rec.stop(false);
    assert.ok(demo.episodes[0].frames.length >= 59 && demo.episodes[0].frames.length <= 62, 'about 30 fps of simulated time: ' + demo.episodes[0].frames.length);
    const ts = demo.episodes[0].frames.map((f) => f.timestamp);
    ts.slice(1).forEach((t, i) => assert.ok(Math.abs(t - ts[i] - 1 / 30) < 0.02, 'frame spacing'));
    const last = demo.episodes[0].frames.at(-1);
    if (g >= 0) {
      const k = spec.joints.findIndex((j) => j.joint === J.list[g].name);
      assert.equal(spec.joints[k].unit, 'pct');
      assert.ok(Math.abs(last.action[k] - 100) < 1e-6, 'gripper target fully open = 100 %');
      assert.ok(last['observation.state'][k] > 50, 'gripper opened: ' + last['observation.state'][k]);
    }
    if (spec.base) {
      const xs = demo.episodes[0].frames.slice(-30).map((f) => f['observation.state'][spec.names.indexOf('x.vel')]);
      const vx = xs.reduce((a, v) => a + v, 0) / xs.length;         // over a second: a walker's body surges within a step
      assert.ok(vx > 0.3 * spec.base.x && vx < 1.6 * spec.base.x, `measured forward speed ${vx} vs nominal ${spec.base.x}`);
      assert.equal(last.action[spec.names.indexOf('x.vel')], spec.base.x);
    }
    const ep = parseDemo(demo, spec);
    assert.equal(ep.task, demo.episodes[0].task);
    const files = await buildDataset([demo, demo], spec);
    const info = JSON.parse(files['meta/info.json']);
    assert.equal(info.codebase_version, 'v2.1');
    assert.equal(info.robot_type, meta.tasks.lerobot.robot_type);
    assert.equal(info.total_episodes, 2);
    assert.deepEqual(info.features.action.names, spec.names);
    assert.deepEqual(info.features['observation.state'].shape, [spec.names.length]);
    assert.ok(files['data/chunk-000/episode_000001.parquet'] instanceof Uint8Array);
    assert.equal(/MuJoCo physics/.test(files['README.md']), !meta.kinematic, 'the dataset card claims physics only where there is some');
    const st = JSON.parse(files['meta/stats.json']);
    assert.equal(st.action.mean.length, spec.names.length);
    assert.match(files['README.md'], new RegExp('robot_type `' + spec.robotType + '`'));
    assert.throws(() => parseDemo({ ...demo, robot: 'other' }, spec), /not of/);
    assert.throws(() => parseDemo({ ...demo, names: demo.names.slice(1) }, spec), /names/);
    free();
  });
}

for (const id of ['rc128', 'zcar2', 'lizard']) {
  test(`${id}: a car reaches the rings of any round driving forward only`, async () => {
    const { mj, meta, m, d, J, drive, ws, free } = await loadTask(id), f = meta.tasks.lerobot.base.forward || [1, 0];
    for (let seed = 1; seed <= 8; seed++) {
      resetPose(mj, m, d, meta); J.resetTargets();
      const ms = new Mission({ mj, m, d, meta, ws }, 'drive', seed).start(), b = 9 * ms.root;
      for (let t = 0; t < 15 && !ms.done; t += 1 / 60) {
        const x = d.xpos, R = d.xmat, g = ms.targets[ms.k].pos, yaw = Math.atan2(R[b + 3] * f[0] + R[b + 4] * f[1], R[b] * f[0] + R[b + 1] * f[1]);
        let e = Math.atan2(g[1] - x[3 * ms.root + 1], g[0] - x[3 * ms.root]) - yaw; e = Math.atan2(Math.sin(e), Math.cos(e));
        drive.set(1, Math.abs(e) > 0.12 ? Math.sign(e) : 0); J.step(1 / 60); ms.update(1 / 60);
      }
      assert.ok(ms.done, `seed ${seed}: ${ms.k} of 3 rings`);
    }
    free();
  });
}

test('tasks contract: errors are reported', () => {
  const base = metaOf('koch');
  const v = (patch) => validateMeta({ ...base, ...patch }, 'koch');
  assert.ok(v({ level: 'S2' }).some((e) => /tasks needs level S3/.test(e)));
  assert.ok(v({ tasks: { ...base.tasks, missions: ['fly'] } }).some((e) => /tasks.missions/.test(e)));
  assert.ok(v({ tasks: { ...base.tasks, missions: ['drive'] } }).some((e) => /drive needs a drive or gait block/.test(e)));
  assert.ok(v({ tasks: { ...base.tasks, tips: [] } }).some((e) => /tips/.test(e)));
  assert.ok(v({ tasks: { ...base.tasks, lerobot: { robot_type: 'koch_follower', joints: { nope: 'x' } } } }).some((e) => /not a panel joint/.test(e)));
  assert.ok(v({ tasks: { ...base.tasks, lerobot: { ...base.tasks.lerobot, base: { x: 1, y: 1, theta: 1 } } } }).some((e) => /needs a drive or gait block/.test(e)));
  assert.ok(v({ tasks: { ...base.tasks, cube: 0.5 } }).some((e) => /cube/.test(e)));
  assert.ok(v({ tasks: { ...base.tasks, lerobot: { ...base.tasks.lerobot, joints: {} } } }).some((e) => /only with base/.test(e)));
  const car = metaOf('zcar2');
  assert.deepEqual(validateMeta(car, 'zcar2'), []);
  assert.ok(validateMeta({ ...car, tasks: { ...car.tasks, lerobot: { ...car.tasks.lerobot, base: { ...car.tasks.lerobot.base, forward: [0, 0] } } } }, 'zcar2').some((e) => /forward/.test(e)));
});

for (const id of MACHINES) {
  test(`${id}: a round is won with the keys alone, and the recording follows the machine`, async () => {
    const { mj, m, d, J, meta, ws, free } = await loadTask(id), A = new Axes(mj, m, d, J, meta), h = { f: [0, 1], r: [1, 0] };
    const ms = new Mission({ mj, m, d, meta, ws }, 'aim', 5).start(), rec = new Recorder({ mj, m, d, joints: J, drive: null }, meta), DT = 1 / 60;
    const left = () => { const o = ms.aim.off(ms.targets[ms.k]); return (o.place || 0) + Math.abs(o.focus || 0); };
    const keys = ['x', 'y', 'z'].flatMap((k) => [1, -1, 0.3, -0.3].map((v) => ({ x: 0, y: 0, z: 0, [k]: v })));   // 0.3: with Shift
    assert.ok(!J.physics);
    rec.start(ms);
    let t = 0;
    while (!ms.done && t < 40) {                          // a visitor who presses whatever brings the point closer
      const q = Float64Array.from(d.qpos), at = J.targets.slice(), clock = d.time; let best = null, now = left();
      for (const a of keys) { A.keys(a, h, DT); J.step(DT); const e = left(); if (e < now - 1e-9) { now = e; best = a; } d.qpos.set(q); J.targets = at.slice(); J.stuck.clear(); }
      d.time = clock; mj.mj_forward(m, d);
      if (best) A.keys(best, h, DT);
      J.step(DT); rec.tick(); ms.update(DT); t += DT;
    }
    assert.ok(ms.done, `${ms.k} of 3 in ${t.toFixed(0)} s`);
    const demo = rec.stop(true), F = demo.episodes[0].frames;
    assert.equal(demo.episodes[0].task, meta.tasks.aim.task);
    assert.ok(Math.abs(F.length / 30 - t) < 0.2, `${F.length} frames of ${t.toFixed(1)} s`);
    rec.spec.joints.forEach((j, k) => {
      const v = F.map((f) => f['observation.state'][k]), i = J.index(j.joint);
      assert.equal(j.unit, J.list[i].slide ? 'mm' : 'deg');
      assert.ok(Math.abs(v.at(-1) - toUnit(j.unit, J.q(i))) < 0.02 * toUnit(j.unit, J.list[i].hi - J.list[i].lo), `${j.motor}: the last row is where the machine is`);
    });
    A.dispose(); free();
  });
}

test('kinematic machines: contract errors are reported', () => {
  const base = metaOf('openflexure'), v = (patch) => validateMeta({ ...base, ...patch }, 'openflexure'), aim = (patch) => v({ tasks: { ...base.tasks, aim: { ...base.tasks.aim, ...patch } } });
  assert.deepEqual(v({}), []);
  assert.ok(v({ kinematic: undefined }).some((e) => /needs an actuator/.test(e)), 'without the flag S3 means physics');
  assert.ok(v({ kinematic: true, level: 'S2' }).some((e) => /only at level S3/.test(e)));
  assert.ok(v({ drive: metaOf('exomy').drive }).some((e) => /drive needs physics/.test(e)));
  assert.ok(v({ stand: true }).some((e) => /stand/.test(e)));
  assert.ok(v({ tasks: { ...base.tasks, missions: ['aim', 'reach'], tips: [{ body: 'stage', pos: [0, 0, 0] }] } }).some((e) => /only aim/.test(e)));
  assert.ok(v({ tasks: { ...base.tasks, aim: undefined } }).some((e) => /go together/.test(e)));
  assert.ok(aim({ point: undefined, focus: undefined }).some((e) => /point or focus/.test(e)));
  assert.ok(aim({ point: { body: 'stage', pos: [0, 0, 0] } }).some((e) => /aim.point/.test(e)));
  assert.ok(aim({ focus: { joints: { nope: 1 }, near: 0.1 } }).some((e) => /aim.focus/.test(e)));
});

test('gait contract: errors are reported', () => {
  const base = metaOf('sesame'), g = base.gait;
  assert.deepEqual(validateMeta(base, 'sesame'), []);
  const v = (gait, patch = {}) => validateMeta({ ...base, gait, ...patch }, 'sesame');
  const j0 = g.joints[0];
  assert.ok(v({ ...g, freq: 0 }).some((e) => /gait.freq/.test(e)));
  assert.ok(v({ ...g, joints: [] }).some((e) => /gait.joints/.test(e)));
  assert.ok(v({ ...g, joints: [{ ...j0, joint: 'nope' }] }).some((e) => /not a panel joint/.test(e)));
  assert.ok(v({ ...g, joints: [j0, j0] }).some((e) => /twice/.test(e)));
  const w0 = j0.waves[0];
  assert.ok(v({ ...g, joints: [{ ...j0, waves: [{ ...w0, wave: 'square' }] }] }).some((e) => /wave/.test(e)));
  assert.ok(v({ ...g, joints: [{ ...j0, waves: [{ ...w0, by: { up: 1 } }] }] }).some((e) => /\.by/.test(e)));
  assert.ok(v({ ...g, joints: [{ ...j0, waves: undefined }] }).some((e) => /waves/.test(e)));
  assert.ok(v({ ...g, joints: [{ ...j0, fb: { yaw: 1 } }] }).some((e) => /\.fb/.test(e)));
  assert.deepEqual(validateMeta(metaOf('duck'), 'duck'), []);
  assert.ok(v(g, { drive: metaOf('exomy').drive }).some((e) => /not both/.test(e)));
  assert.ok(validateMeta({ ...metaOf('hand'), tasks: { ...metaOf('hand').tasks, sample: 'random' } }, 'hand').some((e) => /sample/.test(e)));
});

test('sesame: the gait walks forward, back, sideways and turns, upright, and eases back to the stance', async () => {
  const yaw = (d) => 2 * Math.atan2(d.qpos[6], d.qpos[3]);
  const walk = async (cmd, sec = 4) => {
    const { d, J, drive, free } = await loadTask('sesame');
    let up = 1, y0 = yaw(d), turned = 0, prev = y0;
    drive.set(...cmd);
    run(J, sec, () => { const y = yaw(d); turned += Math.atan2(Math.sin(y - prev), Math.cos(y - prev)); prev = y; up = Math.min(up, 1 - 2 * (d.qpos[4] ** 2 + d.qpos[5] ** 2)); });
    const out = { x: d.qpos[0], y: d.qpos[1], turned, up, J, drive };
    drive.stop(); run(J, 0.5);
    out.stance = drive.list.every((g) => Math.abs(J.target(g.i) - g.base) < 0.01);
    free();
    return out;
  };
  const f = await walk([1, 0, 0]), b = await walk([-1, 0, 0]), l = await walk([0, 0, 1]), r = await walk([0, 0, -1]), t = await walk([0, -1, 0]);
  for (const w of [f, b, l, r, t]) assert.ok(w.up > 0.9, 'stays upright');
  // the face (the display) looks along -x: forward is -x, left is -y
  assert.ok(f.x < -0.6, `forward ${f.x}`);
  assert.ok(b.x > 0.6, `back ${b.x}`);
  assert.ok(l.y < -0.45 && r.y > 0.45, `sideways ${l.y} ${r.y}`);
  assert.ok(t.turned < -3, `turns ${t.turned}`);
  assert.ok(f.stance, 'the legs return to the stance');
});

for (const id of ['sesame', 'duck', 'bhl', 'spot', 'otto']) {
  test(`${id}: walks straight and turns both ways alike`, async () => {
    const { mj, m, d, J, drive, free } = await loadTask(id), yaw = () => drive.yaw();
    const walk = (cmd, sec = 5) => {
      mj.mj_resetDataKeyframe(m, d, 0); mj.mj_forward(m, d); J.resetTargets(); drive.apply(); drive.set(0, 0, 0);       // as "restart" does run(J, 0.5);
      let turned = 0, prev = yaw(); drive.set(...cmd);
      run(J, sec, () => { const y = yaw(); turned += Math.atan2(Math.sin(y - prev), Math.cos(y - prev)); prev = y; });
      return turned * 180 / Math.PI;
    };
    for (const cmd of [[1, 0, 0], [-1, 0, 0], ...(drive.holonomic ? [[0, 0, 1], [0, 0, -1]] : [])]) { const a = walk(cmd); assert.ok(Math.abs(a) < 12, `${cmd}: curved by ${a.toFixed(0)}°`); }
    for (const [l, r, name] of [[[0, 1], [0, -1], 'on the spot'], [[1, 1], [1, -1], 'while walking'], [[0, 0.3], [0, -0.3], 'slowly']]) {
      const a = walk(l), b = walk(r);
      assert.ok(a > 30 && b < -30 && Math.abs(a + b) < 0.3 * a, `turning ${name}: left ${a.toFixed(0)}°, right ${b.toFixed(0)}°`);
    }
    free();
  });

  test(`${id}: a robot that fell over gets up and walks on`, async () => {
    const { mj, m, d, J, drive, free } = await loadTask(id), up = () => 1 - 2 * (d.qpos[4] ** 2 + d.qpos[5] ** 2);
    d.qpos.set([Math.SQRT1_2, Math.SQRT1_2, 0, 0], 3); d.qpos[2] += 0.15; mj.mj_forward(m, d);
    drive.set(1, 0); run(J, 4);
    assert.ok(up() > 0.9, `up ${up().toFixed(2)}`);
    assert.ok(Math.hypot(d.qpos[0], d.qpos[1]) > 0.2, 'walks on');
    free();
  });
}

test('duck: the gait with balance feedback walks forward, back and turns, and takes a side push that fells it open loop', async () => {
  const up = (d) => 1 - 2 * (d.qpos[4] ** 2 + d.qpos[5] ** 2), yaw = (d) => 2 * Math.atan2(d.qpos[6], d.qpos[3]);
  const walk = async (cmd, sec = 8, gait = null, push = null) => {
    const { d, J, drive: G0, meta, free } = await loadTask('duck');
    const drive = gait ? new Gait(J, gait) : G0;
    if (gait) { const step = J.step.bind(J); J.step = (dt) => { drive.tick(dt); step(dt); }; }   // loadTask's G0 ticks too: harmless, its command is zero
    drive.set(...cmd);
    let u = 1, turned = 0, prev = yaw(d);
    let t = 0;
    run(J, sec, (dt) => { t += dt; if (push && Math.abs(t - push.t) < dt / 2) { d.qvel[0] += push.v[0]; d.qvel[1] += push.v[1]; } u = Math.min(u, up(d)); const y = yaw(d); turned += Math.atan2(Math.sin(y - prev), Math.cos(y - prev)); prev = y; });
    const out = { x: d.qpos[0], turned, up: u };
    drive.stop(); run(J, 2); out.after = up(d);
    free();
    return out;
  };
  const f = await walk([1, 0, 0]), b = await walk([-1, 0, 0]), l = await walk([0, 1, 0]), r = await walk([0, -1, 0]);
  for (const w of [f, b, l, r]) { assert.ok(w.up > 0.9, `upright while walking (${w.up})`); assert.ok(w.after > 0.9, 'still standing after the stop'); }
  assert.ok(f.x > 1, `forward ${f.x}`);
  assert.ok(b.x < -1, `back ${b.x}`);
  assert.ok(l.turned > 2 && r.turned < -2, `turns ${l.turned} ${r.turned}`);
  const open = metaOf('duck').gait, noFb = { ...open, joints: open.joints.map(({ fb, ...j }) => j) };
  const push = { t: 4, v: [0.02, 0.25] };                       // 0.25 m/s sideways, mid-stride
  assert.ok((await walk([1, 0, 0], 8, null, push)).up > 0.9, 'the push is taken with the feedback');
  assert.ok((await walk([1, 0, 0], 8, noFb, push)).up < 0.8, 'the same push fells the gait without the feedback');
});

test('gait.policy contract: errors are reported', () => {
  const base = metaOf('bhl'), p = base.gait.policy;
  assert.deepEqual(validateMeta(base, 'bhl'), []);
  const v = (patch, gait = {}) => validateMeta({ ...base, gait: { ...base.gait, policy: { ...p, ...patch }, ...gait } }, 'bhl');
  for (const [patch, re] of [[{ file: '/abs.bin' }, /file/], [{ layers: [45, 256, 11] }, /layers/], [{ joints: ['nope', ...p.joints.slice(1)] }, /not a panel joint/],
    [{ base: [0] }, /base/], [{ dt: 0 }, /dt/], [{ servo: { kp: 20, kv: 2 } }, /torque/], [{ speed: { fwd: 1 } }, /fwd and turn/], [{ gear: 1 }, /unknown key "gear"/], [{ least: { fwd: 2 } }, /at most speed.fwd/]]) assert.ok(v(patch).some((e) => re.test(e)), String(re));
  assert.ok(v({}, { yaw: { rate: 1, k: 1 } }).some((e) => /gait.yaw/.test(e)));
  assert.throws(() => network(new Uint8Array(8), [2, 1]), /3 weights expected, 2/);
  // two inputs, two hidden units (1·x0 + 2·x1, -1·x0 + 1·x1 - 1), one output (1·h0 + 2·h1 + 0.5)
  const net = network(new Uint8Array(new Float32Array([1, 2, -1, 1, 0, -1, 1, 2, 0.5]).buffer), [2, 2, 1]);
  assert.ok(Math.abs(net([1, 1])[0] - (3 + 2 * Math.expm1(-1) + 0.5)) < 1e-6);
});

test('bhl: the policy walks every way, starts from a quiet stance at small commands, stops and stands', async () => {
  const { d, J, drive, free } = await loadTask('bhl'), up = () => 1 - 2 * (d.qpos[4] ** 2 + d.qpos[5] ** 2);
  let low = 1;
  const own = (k) => J.m.actuator_gainprm[10 * J.list[drive.legs[k]].act], stock = own(0);
  const leg = (cmd, sec = 4) => {
    const [x, y] = d.qpos, h = drive.yaw(), c = Math.cos(h), s = Math.sin(h); let turned = 0, last = h;
    drive.set(...cmd);
    run(J, sec, () => { low = Math.min(low, up()); const a = drive.yaw(); turned += Math.atan2(Math.sin(a - last), Math.cos(a - last)); last = a; });
    const dx = d.qpos[0] - x, dy = d.qpos[1] - y, out = { ahead: dx * c + dy * s, left: dy * c - dx * s, turned };
    drive.stop(); run(J, 2.5, () => { low = Math.min(low, up()); });
    assert.ok(Math.hypot(d.qvel[0], d.qvel[1]) < 0.05, `${cmd}: stands after the stop`);
    return out;
  };
  const f = leg([1, 0, 0]), b = leg([-1, 0, 0]), l = leg([0, 0, 1]), r = leg([0, 0, -1]), tl = leg([0, 1, 0]), tr = leg([0, -1, 0]);
  assert.ok(f.ahead > 1.3 && b.ahead < -1.3, `forward ${f.ahead.toFixed(2)}, back ${b.ahead.toFixed(2)}`);
  assert.ok(l.left > 0.4 && r.left < -0.4, `sideways ${l.left.toFixed(2)} ${r.left.toFixed(2)}`);
  assert.ok(tl.turned > 3 && tr.turned < -3, `turns ${tl.turned.toFixed(2)} ${tr.turned.toFixed(2)}`);
  assert.ok(leg([0.2, 0, 0]).ahead > 0.5 && leg([0, 0.3, 0]).turned > 0.5, 'a gently pushed stick moves it too');
  assert.ok(low > 0.95, `upright all the time (${low.toFixed(2)})`);
  assert.notEqual(own(0), stock, 'the policy runs on the servo gains of its training');
  J.goHome(); run(J, 4, () => { low = Math.min(low, up()); });
  assert.ok(low > 0.95 && !J.stand, 'home sets it down in the start pose');
  assert.equal(own(0), stock, 'the legs have their own servo gains back');
  free();
});

test('bhl: mashed keys at any frame rate and a push while walking do not fell it', async () => {
  const { mj, m, d, J, drive, free } = await loadTask('bhl'), up = () => 1 - 2 * (d.qpos[4] ** 2 + d.qpos[5] ** 2);
  let seed = 7, low = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const go = (cmd, sec, dt) => { drive.set(...cmd); for (let t = 0; t < sec; t += dt) { J.step(dt); low = Math.min(low, up()); } };
  const fresh = () => { drive.stop(); mj.mj_resetDataKeyframe(m, d, 0); mj.mj_forward(m, d); J.resetTargets(); drive.apply(); };
  for (let i = 0; i < 4; i++) {                    // all three axes at full, turned around at random
    fresh(); for (let s = 0; s < 10; s++) go([0, 0, 0].map(() => (rnd() < 0.5 ? -1 : 1)), 0.1 + 2 * rnd(), [1 / 30, 1 / 60, 1 / 144][s % 3]);
    assert.ok(low > 0.9, `run ${i}: up ${low.toFixed(2)}`);
  }
  for (const v of [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]]) {
    fresh(); go([1, 0, 0], 2, 1 / 60); d.qvel[0] += v[0]; d.qvel[1] += v[1]; go([1, 0, 0], 3, 1 / 60);
    assert.ok(low > 0.9, `push ${v}: up ${low.toFixed(2)}`);
  }
  free();
});

test('taskXml appends the cube to the worldbody and to every keyframe', () => {
  const xml = '<mujoco><worldbody><body name="a"/></worldbody><keyframe><key name="home" qpos="0 1" ctrl="0"/><key name="b" qpos=" 2 3 "/></keyframe></mujoco>';
  const out = taskXml(xml, { id: 't', tasks: { missions: ['push'], cube: 0.02 } });
  assert.match(out, /<body name="task_cube" pos="0.25 0 0.02">/);
  assert.match(out, /qpos="0 1 0.25 0 0.02 1 0 0 0"/);
  assert.match(out, /qpos="2 3 0.25 0 0.02 1 0 0 0"/);
  assert.ok(out.indexOf('task_cube') < out.indexOf('</worldbody>'));
  assert.ok(!out.includes('<contact>'), 'no floor geom: no contact pair');
  const floor = taskXml(xml.replace('<body name="a"/>', '<geom name="floor" type="plane"/><body name="a"/>'), { id: 't', tasks: { missions: ['push'] } });
  assert.match(floor, /<\/worldbody>\s*<contact><pair geom1="floor" geom2="task_cube"/);
  assert.equal(taskXml(xml, { id: 't', tasks: { missions: ['reach'] } }), xml);
});

test('spot: a leg pushed out by hand tips it over; it gets up and walks on', async () => {
  const { d, J, drive, free } = await loadTask('spot'), up = () => 1 - 2 * (d.qpos[4] ** 2 + d.qpos[5] ** 2);
  run(J, 0.5); J.set(0, J.target(0) + 0.3); run(J, 1);
  run(J, 0.5, () => { J.byHand(1); J.nudge(1, 0.015); });
  drive.set(1, 0); run(J, 5);
  assert.ok(up() > 0.9, `up ${up().toFixed(2)}`);
  assert.ok(Math.hypot(d.qpos[0], d.qpos[1]) > 0.3, 'walks on');
  free();
});

test('aira: the two jaws of the gripper slide together and apart', async () => {
  const { mj, m, d, J, free } = await loadTask('aira'), body = (n) => mj.mj_name2id(m, mj.mjtObj.mjOBJ_BODY.value, n);
  const l = body('jaw_left'), r = body('jaw_right'), g = J.list.findIndex((j) => j.grip);
  const gap = (v) => { J.set(g, v); run(J, 1.5); return Math.hypot(...[0, 1, 2].map((a) => d.xpos[3 * l + a] - d.xpos[3 * r + a])); };
  const open = gap(J.list[g].hi), shut = gap(J.list[g].lo);
  assert.ok(Math.abs(open - shut - 2 * (J.list[g].hi - J.list[g].lo)) < 0.004, `open ${open.toFixed(3)} m, shut ${shut.toFixed(3)} m`);
  assert.ok(shut < 0.003, `the fingers meet: ${shut.toFixed(3)} m`);
  free();
});

test('LeRobot units: degrees, gripper percent of the range, millimetres', () => {
  assert.equal(toUnit('deg', Math.PI / 2), 90);
  assert.equal(toUnit('pct', 0.5, 0, 2), 25);
  assert.equal(toUnit('mm', 0.0415), 41.5);
  assert.deepEqual(MISSIONS, ['reach', 'push', 'drive', 'aim']);
  const spec = specFromMeta(metaOf('xle'));
  assert.equal(spec.robotType, 'xlerobot');
  assert.equal(spec.names[0], 'left_arm_shoulder_pan.pos');
  assert.deepEqual(spec.names.slice(-3), BASE_NAMES);
});
