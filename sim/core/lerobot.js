// sim/core — LeRobot dataset export (format v2.1) for any S3 model of sim/models/ (the SO-101 has its own exporter
// in sim/so101/src/export/lerobot.js, with conveyor state and camera images; both share sim/core/dataset.js).
//
// The robot's LeRobot side comes from meta.tasks.lerobot (docs/pipeline/sim-tasks.md):
//   robot_type  LeRobot's name of the real robot (koch_follower, lekiwi, xlerobot, so_arm102_follower …)
//   joints      { MJCF joint: LeRobot motor name } in LeRobot's order; the feature is "<motor>.pos"
//   base        optional { x, y, theta, forward }: a mobile base adds x.vel, y.vel (m/s) and theta.vel (deg/s); the
//               numbers are the body speeds of a full drive command (for a steered base theta is at full speed and full
//               lock), used to turn the visitor's command into the action; forward: the heading in the body frame
//               ([1, 0] = +x, the default)
// Units follow LeRobot's degree mode: hinge joints in degrees (0 = the model's zero pose), grippers 0–100 % of their
// range (0 = the lower joint limit), slide joints in mm.
//
// Input: demo JSON written by the task page (sim/core/tasks.js Recorder, format printedrobotics.cz/robot-sim-demo@1),
// one episode each. Output: meta/info.json, meta/tasks.jsonl, meta/episodes.jsonl, meta/episodes_stats.jsonl,
// meta/stats.json, data/chunk-000/episode_000000.parquet …, README.md; optionally zipped. No DOM except downloadLeRobot.

import { stats, mergeStats, typedStats, typedJSON, parquetWriter, zipFiles, downloadBytes } from './dataset.js';

export const FPS = 30;
export const CODEBASE_VERSION = 'v2.1';
export const DEMO_FORMAT = 'printedrobotics.cz/robot-sim-demo@1';
export const BASE_NAMES = ['x.vel', 'y.vel', 'theta.vel'];
export const DEFAULT_LICENSE = 'cc-by-4.0';
const MAX_FRAMES = 200 * FPS;
const CHUNK = 1000;
const f32 = (x) => Math.fround(x);

/**
 * The dataset spec of a model: { id, name, robotType, names (feature names), joints: [{ joint, unit }], base }.
 * jointInfo(name) -> { slide, grip } tells the unit; without it grip joints come from meta and the rest are hinges.
 */
export function specFromMeta(meta, jointInfo) {
  const lr = meta.tasks && meta.tasks.lerobot;
  if (!lr) throw new Error(`${meta.id}: meta.tasks.lerobot missing`);
  const byName = new Map(meta.joints.map((j) => [j.name, j]));
  const joints = Object.entries(lr.joints).map(([joint, motor]) => {
    const info = jointInfo ? jointInfo(joint) : { grip: !!(byName.get(joint) || {}).grip, slide: false };
    return { joint, motor, unit: info.grip ? 'pct' : info.slide ? 'mm' : 'deg' };
  });
  const names = joints.map((j) => j.motor + '.pos').concat(lr.base ? BASE_NAMES : []);
  return { id: meta.id, name: meta.name, robotType: lr.robot_type, names, joints, base: lr.base || null, page: meta.page || null, kinematic: !!meta.kinematic, holds: !!(meta.drive && meta.drive.omni) };
}

/** Joint value (rad or m) -> LeRobot unit. lo/hi: the joint's range (for grippers). */
export function toUnit(unit, v, lo, hi) {
  if (unit === 'pct') return hi > lo ? 100 * (v - lo) / (hi - lo) : 0;
  if (unit === 'mm') return 1000 * v;
  return v * 180 / Math.PI;
}

/** Validate a demo JSON against the spec; returns { task, mission, success, t, state, action }. */
export function parseDemo(j, spec, { task } = {}) {
  if (!j || typeof j !== 'object') throw new Error('not a demo: expected an object');
  if (j.format !== DEMO_FORMAT) throw new Error('unknown demo format: ' + j.format);
  if (j.robot !== spec.id) throw new Error(`demo of "${j.robot}", not of ${spec.id}`);
  if (j.fps !== FPS) throw new Error('demo fps must be ' + FPS);
  if (!Array.isArray(j.names) || j.names.join() !== spec.names.join()) throw new Error('demo names differ from the robot\'s features');
  const ep = Array.isArray(j.episodes) && j.episodes[0];
  if (!ep || !Array.isArray(ep.frames)) throw new Error('not a demo: no episodes[0].frames');
  const n = ep.frames.length, d = spec.names.length;
  if (n < 2) throw new Error('demo too short');
  if (n > MAX_FRAMES) throw new Error('demo too long');
  const row = (v) => Array.isArray(v) && v.length === d && v.every((x) => typeof x === 'number' && Number.isFinite(x));
  const t = [], state = [], action = [];
  let prev = -Infinity;
  for (const f of ep.frames) {
    if (!f || typeof f !== 'object') throw new Error('bad frame');
    const ts = f.timestamp;
    if (typeof ts !== 'number' || !Number.isFinite(ts) || ts < prev) throw new Error('bad timestamp');
    if (!row(f['observation.state']) || !row(f.action)) throw new Error('bad frame row');
    t.push(prev = ts); state.push(f['observation.state'].slice()); action.push(f.action.slice());
  }
  const name = task || (typeof ep.task === 'string' && ep.task.trim()) || `${spec.id} simulator demonstration`;
  return { task: name.slice(0, 500), mission: typeof j.mission === 'string' ? j.mission : null, success: ep.success === true, t, state, action };
}

/** Resample onto an exact fps grid (LeRobot checks timestamp = frame_index / fps within 1e-4 s), linear per value. */
export function resample(ep, fps = FPS) {
  const T = ep.t, t0 = T[0], n = Math.floor((T[T.length - 1] - t0) * fps + 1e-6) + 1;
  const state = new Array(n), action = new Array(n);
  let k = 0;
  for (let i = 0; i < n; i++) {
    const t = t0 + i / fps;
    while (k < T.length - 2 && T[k + 1] <= t) k++;
    const k2 = Math.min(T.length - 1, k + 1), span = T[k2] - T[k];
    const f = span > 0 ? Math.max(0, Math.min(1, (t - T[k]) / span)) : 0;
    const lerp = (A) => A[k].map((a, j) => a + (A[k2][j] - a) * f);
    state[i] = lerp(ep.state); action[i] = lerp(ep.action);
  }
  return { task: ep.task, mission: ep.mission, success: ep.success, n, state, action };
}

/** meta/info.json "features". */
export function features(spec) {
  const vec = () => ({ dtype: 'float32', shape: [spec.names.length], names: spec.names.slice() });
  const one = (dtype) => ({ dtype, shape: [1], names: null });
  return { action: vec(), 'observation.state': vec(), timestamp: one('float32'), frame_index: one('int64'),
    episode_index: one('int64'), index: one('int64'), task_index: one('int64') };
}
function hfFeatures(d) {
  const seq = { feature: { dtype: 'float32', _type: 'Value' }, length: d, _type: 'Sequence' }, val = (dtype) => ({ dtype, _type: 'Value' });
  return { action: seq, 'observation.state': seq, timestamp: val('float32'), frame_index: val('int64'),
    episode_index: val('int64'), index: val('int64'), task_index: val('int64') };
}
function parquetSchema() {
  const list = (name) => [
    { name, repetition_type: 'OPTIONAL', converted_type: 'LIST', num_children: 1 },
    { name: 'list', repetition_type: 'REPEATED', num_children: 1 },
    { name: 'element', type: 'FLOAT', repetition_type: 'OPTIONAL' }
  ];
  const col = (name, type) => ({ name, type, repetition_type: 'OPTIONAL' });
  return [{ name: 'schema', num_children: 7 }, ...list('action'), ...list('observation.state'),
    col('timestamp', 'FLOAT'), col('frame_index', 'INT64'), col('episode_index', 'INT64'), col('index', 'INT64'), col('task_index', 'INT64')];
}

function datasetCard(spec, { repoId, license, episodes, frames, tasks, ok }) {
  const en = (spec.name && spec.name.en) || spec.id;
  const url = `https://printedrobotics.cz${spec.page || '/sim/robot/?id=' + spec.id}${(spec.page || '').includes('?') ? '&' : '?'}lang=en`;
  const units = spec.joints.map((j) => `\`${j.motor}.pos\` (${j.unit === 'pct' ? '0–100 % of the range' : j.unit === 'mm' ? 'mm' : 'degrees'})`).join(', ');
  return `---
license: ${license}
task_categories:
- robotics
tags:
- LeRobot
- ${spec.id}
- simulation${spec.kinematic ? '' : '\n- mujoco'}
- printedrobotics
source: simulation
configs:
- config_name: default
  data_files: data/*/*.parquet
---

# ${repoId || en + ' simulator demonstrations'}

Teleoperated demonstrations of the **${en}** recorded in the browser simulator at [printedrobotics.cz](${url})
(${spec.kinematic ? 'kinematics only: joints move at a capped speed, no motors or masses are simulated, links only stop when they meet' : 'MuJoCo physics'}; the robot model is built from the authors' CAD, see the simulator page for its licence and authors).

- **Source: simulation.** Not recorded on real hardware; no camera streams, joint positions only.
- Format: [LeRobot](https://github.com/huggingface/lerobot) dataset ${CODEBASE_VERSION}, robot_type \`${spec.robotType}\`, ${FPS} fps,
  ${episodes} episode(s) (${ok} finished the mission), ${frames} frames.
- \`observation.state\` and \`action\`: ${units}${spec.base ? ', `x.vel`, `y.vel` (m/s, robot frame) and `theta.vel` (deg/s) of the base' : ''}.
  ${spec.kinematic ? `LeRobot has no driver for this machine: \`${spec.robotType}\` and the joint names are ours, in mm and degrees of travel, not motor steps.` : `Names follow LeRobot's \`${spec.robotType}\`; the zero offsets of a calibrated real robot differ.`}
  \`action\` at a frame is the target applied from that frame to the next (LeRobot's order: state first, then the command).${spec.base ? `
  The base action is the visitor's drive command scaled to the simulated base's top speed${spec.holds ? " (`theta.vel` includes the base's own heading hold)" : ''}; the base state is the measured body velocity.` : ''}
- Tasks: ${tasks.map((t) => '"' + t + '"').join(', ')}.
- Licence: ${license === 'cc-by-4.0' ? 'CC BY 4.0' : license}.

Made with the free simulator by [printedrobotics.cz](https://printedrobotics.cz/?lang=en).
`;
}

/**
 * All files of a LeRobot v2.1 dataset from demo JSON objects (one episode each).
 * opts: { repoId, license, task, onlySuccess }
 * @returns {Promise<Record<string, string|Uint8Array>>}
 */
export async function buildDataset(demos, spec, opts = {}) {
  let list = (Array.isArray(demos) ? demos : [demos]).map((j) => resample(parseDemo(j, spec, opts)));
  if (opts.onlySuccess) list = list.filter((ep) => ep.success);
  if (!list.length) throw new Error('no demonstrations');
  const license = opts.license || DEFAULT_LICENSE, feats = features(spec), d = spec.names.length;
  const write = await parquetWriter();
  const tasks = [], taskIdx = new Map(), files = {}, episodes = [], epStats = [];
  let index = 0;
  for (const [e, ep] of list.entries()) {
    if (!taskIdx.has(ep.task)) { taskIdx.set(ep.task, tasks.length); tasks.push(ep.task); }
    const ti = taskIdx.get(ep.task), n = ep.n;
    const ts = Array.from({ length: n }, (_, i) => f32(i / FPS));
    const fi = Array.from({ length: n }, (_, i) => i), gi = fi.map((i) => index + i);
    const state = ep.state.map((r) => r.map(f32)), action = ep.action.map((r) => r.map(f32));
    const buf = write({
      schema: parquetSchema(), kvMetadata: [{ key: 'huggingface', value: JSON.stringify({ info: { features: hfFeatures(d) } }) }],
      columnData: [
        { name: 'action', data: action }, { name: 'observation.state', data: state },
        { name: 'timestamp', data: ts }, { name: 'frame_index', data: fi.map(BigInt) },
        { name: 'episode_index', data: fi.map(() => BigInt(e)) }, { name: 'index', data: gi.map(BigInt) },
        { name: 'task_index', data: fi.map(() => BigInt(ti)) }
      ]
    });
    files[`data/chunk-${String(Math.floor(e / CHUNK)).padStart(3, '0')}/episode_${String(e).padStart(6, '0')}.parquet`] = new Uint8Array(buf);
    episodes.push({ episode_index: e, tasks: [ep.task], length: n });
    const col = (v) => v.map((x) => [x]);
    epStats.push({ episode_index: e, stats: {
      action: stats(action), 'observation.state': stats(state), timestamp: stats(col(ts)), frame_index: stats(col(fi)),
      episode_index: stats(col(fi.map(() => e))), index: stats(col(gi)), task_index: stats(col(fi.map(() => ti)))
    } });
    index += n;
  }
  const E = list.length;
  const info = {
    codebase_version: CODEBASE_VERSION, robot_type: spec.robotType,
    total_episodes: E, total_frames: index, total_tasks: tasks.length, total_videos: 0,
    total_chunks: Math.floor((E - 1) / CHUNK) + 1, chunks_size: CHUNK, fps: FPS, splits: { train: `0:${E}` },
    data_path: 'data/chunk-{episode_chunk:03d}/episode_{episode_index:06d}.parquet', video_path: null,
    features: feats, source: 'simulation', license
  };
  const agg = {};
  for (const k of Object.keys(epStats[0].stats)) agg[k] = mergeStats(epStats.map((s) => s.stats[k]));
  const jsonl = (rows) => rows.map((r) => JSON.stringify(r)).join('\n') + '\n';
  files['meta/info.json'] = JSON.stringify(info, null, 4) + '\n';
  files['meta/tasks.jsonl'] = jsonl(tasks.map((task, task_index) => ({ task_index, task })));
  files['meta/episodes.jsonl'] = jsonl(episodes);
  files['meta/episodes_stats.jsonl'] = epStats.map((r) => typedJSON({ episode_index: r.episode_index, stats: typedStats(r.stats, feats) })).join('\n') + '\n';
  files['meta/stats.json'] = typedJSON(typedStats(agg, feats), 4) + '\n';
  files['README.md'] = datasetCard(spec, { repoId: opts.repoId, license, episodes: E, frames: index, tasks, ok: list.filter((ep) => ep.success).length });
  return files;
}

/** Dataset as a zip: { bytes, name, files }; one folder named after the dataset. */
export async function exportLeRobotZip(demos, spec, opts = {}) {
  const files = await buildDataset(demos, spec, opts);
  const base = (opts.repoId ? opts.repoId.split('/').pop() : `${spec.id}-sim`).replace(/[^A-Za-z0-9._-]/g, '_');
  return { bytes: zipFiles(files, base + '/'), name: base + '-lerobot.zip', files };
}

/** Browser: build the zip and download it. */
export async function downloadLeRobot(demos, spec, opts = {}) {
  const { bytes, name } = await exportLeRobotZip(demos, spec, opts);
  return downloadBytes(bytes, name);
}
