// sim/core — S3 tasks for any model of sim/models/ with a meta.tasks block: the task scene (a cube added to the MJCF),
// the reachable workspace, missions (reach, push, drive) and the demonstration recorder. No DOM, no three.js: the
// task page (sim/tasks/) draws the markers and runs the UI; tests run all of it in node. docs/pipeline/sim-tasks.md.
//
// meta.tasks = {
//   missions: ['reach' | 'push' | 'drive' | 'aim', …]   which missions the page offers, in this order
//   tips:     [{ body, pos: [x, y, z] }]         gripper points (body frame, m); reach and push use the nearest one
//   cube:     0.015                              optional half size of the push cube (m)
//   aim:      { name, goal, task, point, focus }  the mission of machines without physics (sim/core/aim.js)
//   sample:   'physics'                          optional: find target poses by simulation (tips on closed linkages)
//   lerobot:  { robot_type, joints, base }       LeRobot naming (sim/core/lerobot.js); robots LeRobot has no driver for
//                                                 use their own robot_type and joint names
// }

import { selfDepth, eachContact } from './joints.js';
import { Aim, HOLD } from './aim.js';
import { FISTS } from './scheme.js';
import { specFromMeta, toUnit, FPS, DEMO_FORMAT } from './lerobot.js';

export const MISSIONS = ['reach', 'push', 'drive', 'aim'];
export const CUBE = 'task_cube';
const DEFAULT_CUBE = 0.015;
const FLOOR_POINTS = 60;
const SLIP = 0.4;          // cube on the floor: printed plastic on a table. At the default 1 a push above its middle tips the cube
                           // instead of sliding it, it jams under the jaw, and a light base (LeKiwi) rolls away from it

/** Mission names, goals and the English LeRobot task strings. */
export const MISSION_TEXT = {
  reach: { cs: 'Dotkni se bodů', en: 'Touch the points', goalCs: 'Dojeďte chapadlem ke třem svítícím bodům, jeden po druhém.',
    goalEn: 'Bring the gripper to the three glowing points, one after another.', task: 'Touch the three target points with the gripper',
    handCs: 'Dotkněte se prsty tří svítících bodů. Každý bod patří jinému prstu.',
    handEn: 'Touch the three glowing points with the fingertips. Each point belongs to a different finger.' },
  push: { cs: 'Kostka na terč', en: 'Cube on the target', goalCs: 'Dostaňte kostku na kruhový terč a nechte ji tam ležet.',
    goalEn: 'Get the cube onto the round target and leave it there.', task: 'Push the cube onto the round target' },
  drive: { cs: 'Projeď branky', en: 'Drive the gates', goalCs: 'Dojeďte postupně do tří kruhů na podlaze.',
    goalEn: 'Drive into the three rings on the floor, one after another.', task: 'Drive through the three rings in order' }
};

/** The same missions said about a robot with legs. */
const WALK_TEXT = { drive: { cs: 'Projdi branky', en: 'Walk the gates', goalCs: 'Dojděte s robotem postupně do tří kruhů na podlaze.',
  goalEn: 'Walk into the three rings on the floor, one after another.' } };
/** A machine's own words (meta.tasks.aim) in the same shape. */
const aimText = ({ name, goal, task }) => ({ cs: name.cs, en: name.en, goalCs: goal.cs, goalEn: goal.en, task });
export const missionText = (kind, meta) => (kind === 'aim' ? aimText(meta.tasks.aim) : { ...MISSION_TEXT[kind], ...(meta.gait ? WALK_TEXT[kind] : null) });

/** Small seeded PRNG (mulberry32): a mission with the same seed places the same targets. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * The task scene: the robot's MJCF text with the push cube added at the end of the worldbody (a free body, so its
 * 7 qpos values are appended to every keyframe). Collides with the floor and with the robot's collision geoms
 * (the converter's contype 2 / conaffinity 1), not with the visual ones.
 */
export function taskXml(xml, meta) {
  const t = meta.tasks;
  if (!t || !t.missions.includes('push')) return xml;
  const h = t.cube || DEFAULT_CUBE, m = 0.03 * (h / DEFAULT_CUBE) ** 3, I = (m * (2 * h) ** 2 / 6).toExponential(3);
  const body = `  <body name="${CUBE}" pos="0.25 0 ${h}">
      <freejoint name="${CUBE}"/>
      <inertial pos="0 0 0" mass="${m.toFixed(4)}" diaginertia="${I} ${I} ${I}"/>
      <geom name="${CUBE}" type="box" size="${h} ${h} ${h}" rgba="0.91 0.27 0.12 1" contype="1" conaffinity="3" condim="4" friction="1 0.01 0.001" group="0"/>
    </body>
  `;
  const at = xml.lastIndexOf('</worldbody>');
  if (at < 0) throw new Error('no </worldbody> in ' + meta.id);
  const slip = /<geom name="floor"/.test(xml) ? `
  <contact><pair geom1="floor" geom2="${CUBE}" condim="4" friction="${SLIP} ${SLIP} 0.01 0.001 0.001"/></contact>` : '';
  const out = xml.slice(0, at) + body + '</worldbody>' + slip + xml.slice(at + '</worldbody>'.length);
  return out.replace(/(<key\b[^>]*\bqpos=")([^"]*)(")/g, (_, a, q, b) => `${a}${q.trim()} 0.25 0 ${h} 1 0 0 0${b}`);
}

/** A `read` for mountModel that serves the task scene instead of the model file. */
export function taskReader(read, meta, modelUrl) {
  return async (url, onProgress) => {
    const b = await read(url, onProgress);
    if (String(url) !== String(modelUrl)) return b;
    return new TextEncoder().encode(taskXml(new TextDecoder().decode(b), meta));
  };
}

const sub = (a, i, n = 3) => Array.from(a.subarray(n * i, n * i + n));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** World position of a tip ({ body, pos }) in data d. */
export function tipPos(mj, m, d, tip) {
  const b = typeof tip.b === 'number' ? tip.b : mj.mj_name2id(m, mj.mjtObj.mjOBJ_BODY.value, tip.body);
  const R = d.xmat.subarray(9 * b, 9 * b + 9), p = d.xpos.subarray(3 * b, 3 * b + 3), q = tip.pos;
  return [0, 1, 2].map((r) => p[r] + R[3 * r] * q[0] + R[3 * r + 1] * q[1] + R[3 * r + 2] * q[2]);
}

/** The free root body of a mobile robot (-1 for a fixed arm). */
export function rootBody(mj, m) {
  const FREE = mj.mjtJoint && mj.mjtJoint.mjJNT_FREE ? mj.mjtJoint.mjJNT_FREE.value : 0;
  const cube = mj.mj_name2id(m, mj.mjtObj.mjOBJ_BODY.value, CUBE);
  for (let b = 1; b < m.nbody; b++) {
    if (b !== cube && m.body_parentid[b] === 0 && m.body_jntnum[b] > 0 && m.jnt_type[m.body_jntadr[b]] === FREE) return b;
  }
  return -1;
}

/**
 * Where the tips can go, from the start pose: random poses of each tip's joint chain (85 % of every range),
 * forward kinematics on a scratch MjData. Returns { points: [{ p, tip, base, q: [[joint id, value]] }], home: [tip positions], reach }.
 */
export function workspace(mj, m, d, meta, { samples = 800, seed = 1 } = {}) {
  if (meta.tasks.aim) return new Aim(mj, m, d, meta).samples(rng(seed));
  const O = mj.mjtObj, r = rng(seed), scratch = new mj.MjData(m);
  const tips = (meta.tasks.tips || []).map((t) => ({ ...t, b: mj.mj_name2id(m, O.mjOBJ_BODY.value, t.body) }));
  const HINGE = mj.mjtJoint && mj.mjtJoint.mjJNT_HINGE ? mj.mjtJoint.mjJNT_HINGE.value : 3;
  const SLIDE = mj.mjtJoint && mj.mjtJoint.mjJNT_SLIDE ? mj.mjtJoint.mjJNT_SLIDE.value : 2;
  const chain = (b) => { const js = []; for (let x = b; x > 0; x = m.body_parentid[x]) for (let k = 0; k < m.body_jntnum[x]; k++) {
    const j = m.body_jntadr[x] + k; if ((m.jnt_type[j] === HINGE || m.jnt_type[j] === SLIDE) && m.jnt_limited[j]) js.push(j); } return js; };
  const points = [], home = [];
  // static load of each chain joint (mj_inverse with qvel = qacc = 0) against its position actuator: under 70 % of the
  // force limit and a steady error (load / kp) under 0.03 rad, or the arm sags away from the target
  const act = new Map(); for (let a = 0; a < m.nu; a++) act.set(m.actuator_trnid[2 * a], a);
  const holds = (dd, js) => {
    dd.qvel.fill(0); dd.qacc.fill(0); mj.mj_inverse(m, dd);
    for (const j of js) {
      const a = act.get(j); if (a === undefined) continue;
      const tau = Math.abs(dd.qfrc_inverse[m.jnt_dofadr[j]]), kp = m.actuator_gainprm[10 * a];
      const fmax = m.actuator_forcelimited[a] ? Math.max(Math.abs(m.actuator_forcerange[2 * a]), Math.abs(m.actuator_forcerange[2 * a + 1])) : Infinity;
      if (tau > 0.7 * fmax || (kp > 0 && tau / kp > 0.03)) return false;
    }
    return true;
  };
  // the joint's range as the panel uses it (sim/core/joints.js): the actuator's ctrlrange wins where it is narrower
  const range = (j) => {
    let lo = m.jnt_range[2 * j], hi = m.jnt_range[2 * j + 1]; const a = act.get(j);
    if (a !== undefined && m.actuator_ctrllimited[a]) { lo = Math.max(lo, m.actuator_ctrlrange[2 * a]); hi = Math.min(hi, m.actuator_ctrlrange[2 * a + 1]); }
    return [lo, hi];
  };
  const touchesFloor = (dd, arm) => {
    let hit = false;
    eachContact(dd, (g1, g2) => { const b1 = m.geom_bodyid[g1], b2 = m.geom_bodyid[g2]; hit = hit || (b1 === 0 && arm.has(b2)) || (b2 === 0 && arm.has(b1)); });
    return hit;
  };
  const root = rootBody(mj, m);
  try {
    scratch.qpos.set(d.qpos); mj.mj_kinematics(m, scratch);
    const feet = root >= 0 ? support(m, scratch) : null;
    const topples = (dd) => feet && !inside(feet, [dd.subtree_com[3 * root], dd.subtree_com[3 * root + 1]], meta.drive && meta.drive.omni ? 0.02 : 0.01);
    tips.forEach((t) => home.push(tipPos(mj, m, scratch, t)));
    const base = tips.map((t) => { const js = chain(t.b); const top = js.length ? m.jnt_bodyid[js[js.length - 1]] : t.b; return sub(scratch.xpos, top); });
    if (FISTS[meta.id]) {
      fingerSamples(mj, m, d, scratch, tips, FISTS[meta.id].map(([, pose]) => pose)).forEach(({ p, tip, q }) =>
        points.push({ p, tip, base: rootOf(mj, m, scratch, tips[tip].b), q }));
      return { points, home, reach: points.length ? Math.max(...points.map((q) => dist2(q.p, q.base))) : 0 };
    }
    if (meta.tasks.sample === 'physics') {
      physicsSamples(mj, m, d, meta, scratch, tips, r, Math.ceil(samples / 8)).forEach(({ ps, q }) =>
        ps.forEach((p, ti) => points.push({ p, tip: ti, base: rootOf(mj, m, scratch, tips[ti].b), q })));
      return { points, home, reach: points.length ? Math.max(...points.map((q) => dist2(q.p, q.base))) : 0 };
    }
    tips.forEach((t, ti) => {
      const js = chain(t.b);
      const top = js.length ? m.jnt_bodyid[js[js.length - 1]] : t.b;
      const arm = new Set(); for (let b = 1; b < m.nbody; b++) for (let x = b; x > 0; x = m.body_parentid[x]) if (x === top) { arm.add(b); break; }
      // every second pose leaves the forearm and wrist rolls as they are, the way the visitor moves the arm (ik.js)
      scratch.qpos.set(d.qpos); mj.mj_kinematics(m, scratch);
      const axis = (j) => sub(scratch.xaxis, j), bend = js.length > 1 ? axis(js[js.length - 2]) : null;
      const rolls = new Set(js.slice(0, -2).filter((j) => m.jnt_type[j] === HINGE && Math.abs(axis(j).reduce((v, x, k) => v + x * bend[k], 0)) < 0.9));
      // the cube needs places on the floor: a tall arm gets there in few random poses, so go on looking for those
      let floor = meta.tasks.missions.includes('push') ? FLOOR_POINTS : 0;
      for (let s = 0; s < samples || (floor > 0 && s < 12 * samples); s++) {
        scratch.qpos.set(d.qpos);
        const q = js.map((j) => { const [lo, hi] = range(j), v = s % 2 && rolls.has(j) ? d.qpos[m.jnt_qposadr[j]] : (lo + hi) / 2 + (r() - 0.5) * 0.85 * (hi - lo); scratch.qpos[m.jnt_qposadr[j]] = v; return [j, v]; });
        if (s >= samples) { mj.mj_kinematics(m, scratch); if (tipPos(mj, m, scratch, t)[2] > 0.1) continue; }
        mj.mj_forward(m, scratch);
        if (touchesFloor(scratch, arm)) continue;          // a link in the floor: not a pose the robot can take
        if (selfDepth(m, scratch) > 0.001) continue;       // nor one with a link inside another
        if (topples(scratch)) continue;                      // nor one that tips a mobile base over
        if (!holds(scratch, js)) continue;                 // the servos cannot hold it against gravity
        // side: how far the tip is in front of the arm (its bending plane), negative when it reaches back over its shoulder
        const p = tipPos(mj, m, scratch, t), n = js.length > 1 ? scratch.xaxis.subarray(3 * js[js.length - 2], 3 * js[js.length - 2] + 2) : [0, 0];
        if (p[2] < 0.1) floor--;
        points.push({ p, tip: ti, base: base[ti], q, side: (p[1] - base[ti][1]) * n[0] - (p[0] - base[ti][0]) * n[1] });
      }
      const mine = points.filter((q) => q.tip === ti), front = Math.sign(mine.reduce((v, q) => v + q.side, 0));
      for (const q of mine) q.side *= front;
    });
  } finally { scratch.delete(); }
  const reach = points.length ? Math.max(...points.map((q) => dist2(q.p, q.base))) : 0;
  return { points, home, reach };
}

/** Convex hull (counter-clockwise xy points) of what stands on the floor: the lowest 8 mm of the collision geoms. */
export function support(m, d) {
  const P = []; let low = Infinity;
  for (let g = 0; g < m.ngeom; g++) {
    if (m.geom_bodyid[g] === 0 || m.geom_contype[g] !== 2) continue;
    const p = d.geom_xpos.subarray(3 * g, 3 * g + 3), R = d.geom_xmat.subarray(9 * g, 9 * g + 9), k = m.geom_dataid[g];
    if (k < 0) { P.push([p[0], p[1], p[2] - m.geom_size[3 * g]]); continue; }       // the lying capsule of an omni wheel
    for (let v = 3 * m.mesh_vertadr[k], e = v + 3 * m.mesh_vertnum[k]; v < e; v += 3) {
      const q = m.mesh_vert.subarray(v, v + 3);
      P.push([0, 1, 2].map((r) => p[r] + R[3 * r] * q[0] + R[3 * r + 1] * q[1] + R[3 * r + 2] * q[2]));
    }
  }
  for (const p of P) low = Math.min(low, p[2]);
  const Q = P.filter((p) => p[2] < low + 0.008).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (L) => L.reduce((h, p) => { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); return h; }, []).slice(0, -1);
  return half(Q).concat(half(Q.reverse()));
}
const turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
/** True when p lies inside hull H, at least margin away from its edges. */
const inside = (H, p, margin) => H.every((a, i) => { const b = H[(i + 1) % H.length]; return turn(a, b, p) >= margin * Math.hypot(b[0] - a[0], b[1] - a[1]); });

/** Position of the topmost body above b (a child of the world). */
function rootOf(mj, m, d, b) { let x = b; while (m.body_parentid[x] > 0) x = m.body_parentid[x]; return sub(d.xpos, x); }

/**
 * A hand is played finger by finger (scheme.js FISTS: a key bends one finger, the rest stay), so its targets lie on the
 * way each fingertip takes from the start pose to the bent one: simulated over 1.5 s, the second half of the way kept
 * where the quick move after a key press (a second simulation, 3.5 rad/s as in input.js) passes within 4 mm.
 * q holds every joint of the poses, the other fingers at the start. Returns [{ p, tip, q: [[joint id, target]] }].
 */
function fingerSamples(mj, m, d, s, tips, poses) {
  const O = mj.mjtObj, jid = (n) => mj.mj_name2id(m, O.mjOBJ_JOINT.value, n), out = [];
  const act = new Map(); for (let a = 0; a < m.nu; a++) act.set(m.actuator_trnid[2 * a], a);
  const all = poses.map((p) => Object.entries(p).map(([n, v]) => { const j = jid(n), a = act.get(j); return { j, a, from: d.ctrl[a], to: Math.min(m.actuator_ctrlrange[2 * a + 1], Math.max(m.actuator_ctrlrange[2 * a], v)) }; }));
  const steps = Math.round(1.5 / m.opt.timestep), every = Math.max(1, Math.floor(steps / 80));
  for (const [f, finger] of all.entries()) {
    s.qpos.set(d.qpos); s.qvel.fill(0); s.ctrl.set(d.ctrl); mj.mj_forward(m, s);
    const start = tips.map((t) => tipPos(mj, m, s, t)), way = [], quick = [];
    for (let k = 1; k <= steps; k++) {
      const v = 3.5 * k * m.opt.timestep;
      for (const x of finger) s.ctrl[x.a] = x.from + Math.sign(x.to - x.from) * Math.min(v, Math.abs(x.to - x.from));
      mj.mj_step(m, s); if (k % 4 === 0) quick.push(tips.map((t) => tipPos(mj, m, s, t)));
    }
    s.qpos.set(d.qpos); s.qvel.fill(0); s.ctrl.set(d.ctrl); mj.mj_forward(m, s);
    for (let k = 1; k <= steps; k++) {
      for (const x of finger) s.ctrl[x.a] = x.from + (x.to - x.from) * k / steps;
      mj.mj_step(m, s);
      if (k > steps / 2 && k % every === 0) way.push({ ps: tips.map((t) => tipPos(mj, m, s, t)), q: all.flatMap((g, i) => g.map((x) => [x.j, i === f ? s.ctrl[x.a] : x.from])) });
    }
    if (!way.length || way[way.length - 1].ps.flat().some((v) => !Number.isFinite(v))) continue;
    const moved = way[way.length - 1].ps.map((p, i) => dist(p, start[i])), tip = moved.indexOf(Math.max(...moved));
    for (const w of way) if (quick.some((p) => dist(p[tip], w.ps[tip]) < 0.004)) out.push({ p: w.ps[tip], tip, q: w.q });
  }
  return out;
}

/**
 * Poses for models whose tips hang on closed linkages (equality constraints: kinematics alone puts the links in wrong
 * places). Random targets (85 % of each panel actuator's range), simulated 0.3 s twice: from the start pose and from
 * the previous sample's pose. A linkage can fold two ways; only poses both runs agree on (5 mm) are kept, so the visitor
 * gets there whichever way they come. Returns [{ ps: tip positions, q: [[joint id, target]] }].
 */
function physicsSamples(mj, m, d, meta, s, tips, r, n) {
  const O = mj.mjtObj, out = [];
  const acts = meta.joints.filter((j) => j.actuator).map((j) => {
    const a = mj.mj_name2id(m, O.mjOBJ_ACTUATOR.value, j.actuator), jid = mj.mj_name2id(m, O.mjOBJ_JOINT.value, j.name);
    let lo = m.jnt_range[2 * jid], hi = m.jnt_range[2 * jid + 1];
    if (m.actuator_ctrllimited[a]) { lo = Math.max(lo, m.actuator_ctrlrange[2 * a]); hi = Math.min(hi, m.actuator_ctrlrange[2 * a + 1]); }
    return { a, jid, lo, hi };
  });
  const steps = Math.round(0.3 / m.opt.timestep), nq = m.nq, nv = m.nv;
  const home = () => { s.qpos.set(d.qpos); s.qvel.fill(0); s.act && s.act.fill && s.act.fill(0); s.ctrl.set(d.ctrl); mj.mj_forward(m, s); };
  const settle = (ctrl) => {
    for (const [i, x] of acts.entries()) s.ctrl[x.a] = ctrl[i];
    for (let i = 0; i < steps; i++) mj.mj_step(m, s);
    for (let i = 0; i < nq; i++) if (!Number.isFinite(s.qpos[i])) return null;
    let v = 0; for (let i = 0; i < nv; i++) v = Math.max(v, Math.abs(s.qvel[i]));
    return v > 0.5 ? null : tips.map((t) => tipPos(mj, m, s, t));
  };
  home();
  let prevQ = Float64Array.from(s.qpos), prevV = Float64Array.from(s.qvel), prevC = Float64Array.from(s.ctrl);
  for (let k = 0; k < n; k++) {
    const ctrl = acts.map((x) => (x.lo + x.hi) / 2 + (r() - 0.5) * 0.85 * (x.hi - x.lo));
    home(); const a = settle(ctrl);
    s.qpos.set(prevQ); s.qvel.set(prevV); s.ctrl.set(prevC); mj.mj_forward(m, s);
    const b = settle(ctrl);
    if (!b) { home(); } 
    prevQ = Float64Array.from(s.qpos); prevV = Float64Array.from(s.qvel); prevC = Float64Array.from(s.ctrl);
    if (!a || !b || a.some((p, i) => dist(p, b[i]) > 0.005)) continue;
    out.push({ ps: a, q: acts.map((x, i) => [x.jid, ctrl[i]]) });
  }
  return out;
}

/**
 * One mission. env: { mj, m, d, meta, ws (workspace()) }. start() places targets (and the cube) for the current
 * pose, update() checks progress after every physics frame.
 */
export class Mission {
  constructor(env, kind, seed = 1) {
    if (!MISSIONS.includes(kind)) throw new Error('unknown mission ' + kind);
    Object.assign(this, env, { kind, seed });
    const O = this.mj.mjtObj;
    this.tips = (this.meta.tasks.tips || []).map((t) => ({ ...t, b: this.mj.mj_name2id(this.m, O.mjOBJ_BODY.value, t.body) }));
    this.root = rootBody(this.mj, this.m);
    const cj = this.mj.mj_name2id(this.m, O.mjOBJ_JOINT.value, CUBE);
    this.cube = cj >= 0 ? { qadr: this.m.jnt_qposadr[cj], dof: this.m.jnt_dofadr[cj], h: this.meta.tasks.cube || DEFAULT_CUBE,
      geom: this.mj.mj_name2id(this.m, O.mjOBJ_GEOM.value, CUBE) } : null;
    this.aim = kind === 'aim' ? new Aim(this.mj, this.m, this.d, this.meta) : null;
    this.radius = Math.min(0.045, Math.max(0.012, 0.08 * this.ws.reach));
  }

  get text() { return missionText(this.kind, this.meta); }

  /** Place the targets (the robot is in its start pose). Returns this. */
  start() {
    const r = rng(this.seed), pick = (list) => list[Math.floor(r() * list.length)];
    this.k = 0; this.time = 0; this.done = false; this.hold = 0;
    this.parkCube();
    if (this.kind === 'aim') {
      this.targets = this.aim.targets(this.ws, r);
    } else if (this.kind === 'reach') {
      // spacing scales with the reach (a hand's fingertips move centimetres, an arm's tip decimetres)
      const R = this.ws.reach, away = Math.min(0.06, Math.max(0.015, 0.25 * R)), apart = Math.min(0.07, Math.max(0.02, 0.3 * R));
      // an arm cannot be led to a point close above its own base or behind its shoulder: it folds onto itself there
      const arm = this.tips.length < 3, fingers = !!FISTS[this.meta.id];
      const pts = this.ws.points.filter((q) => q.p[2] > 0.04 && (!arm || (dist2(q.p, q.base) > 0.3 * R && q.side > 0)) && this.ws.home.every((h) => dist(h, q.p) > away));
      this.targets = [];
      let from = null;                                     // straight joint moves from target to target stay clear
      for (let tries = 0; this.targets.length < 3 && tries < 500; tries++) {
        const q = pick(pts); if (this.targets.every((t) => dist(t.pos, q.p) > (fingers ? 0.5 * apart : apart) && !(fingers && t.tip === q.tip)) && (tries > 300 || this.pathClear(from, q.q)) && (from = q.q)) this.targets.push({ pos: q.p, r: this.radius, shape: 'ball', q: q.q, tip: q.tip });
      }
    } else if (this.kind === 'push') {
      const h = this.cube.h, R = this.ws.reach;
      // floor points the tip reaches with room around them, not under the robot
      const low = this.ws.points.filter((q) => q.p[2] < 0.1 && !(q.side < 0) && dist2(q.p, q.base) > 0.4 * R && dist2(q.p, q.base) < 0.8 * R);
      let cube = null, pad = null;
      for (let tries = 0; tries < 400 && !pad; tries++) {
        const a = pick(low), b = pick(low), sep = dist2(a.p, b.p);
        if (a.tip !== b.tip || sep < Math.max(0.08, 0.3 * R) || sep > Math.max(0.16, 0.6 * R)) continue;
        if (this.underBase([a.p[0], a.p[1]], h)) continue;
        this.placeCube([a.p[0], a.p[1], h]);
        if (this.cubeTouchesRobot()) continue;
        cube = [a.p[0], a.p[1], h]; pad = [b.p[0], b.p[1], 0]; this.via = [a.q, b.q];
      }
      if (!pad) throw new Error(`${this.meta.id}: no place for the push mission`);
      this.cubeStart = cube;
      this.targets = [{ pos: pad, r: Math.max(0.04, 2.6 * h), shape: 'pad' }];
    } else {
      const s = this.root >= 0 ? sub(this.d.xpos, this.root) : [0, 0, 0];
      this.targets = []; let prev = s;
      if (this.carGates(s, r)) { this.total = 3; return this; }
      for (let tries = 0; this.targets.length < 3 && tries < 500; tries++) {
        const ang = r() * 2 * Math.PI, rad = 0.5 + 0.5 * r(), p = [s[0] + rad * Math.cos(ang), s[1] + rad * Math.sin(ang), 0];
        if (dist2(p, prev) > 0.45 && this.targets.every((t) => dist2(t.pos, p) > 0.45)) { this.targets.push({ pos: p, r: 0.16, shape: 'ring' }); prev = p; }
      }
    }
    this.total = this.targets.length;
    return this;
  }

  /** Rings for a car (steered wheels, cannot turn on the spot): each one lies on an arc the car can drive forward from the
   *  one before, and rings and distances follow its turning circle. False for robots that turn on the spot. */
  carGates(at, r) {
    const drv = this.meta.drive, b = this.meta.tasks.lerobot && this.meta.tasks.lerobot.base;
    if (!drv || !drv.steer || drv.steer.actuators.length > 1 || !b) return false;
    const R = b.x / (b.theta * Math.PI / 180), ring = Math.min(0.3, Math.max(0.12, 0.55 * R)), f = b.forward || [1, 0], q = 9 * this.root, M = this.d.xmat;
    let p = at, yaw = Math.atan2(M[q + 3] * f[0] + M[q + 4] * f[1], M[q] * f[0] + M[q + 1] * f[1]), side = r() < 0.5 ? -1 : 1;
    for (let k = 0; k < 3; k++) {
      const turn = side * (0.25 + 0.4 * r()), far = Math.max(0.5, 1.5 * R) * (1 + 0.5 * r());       // rad off the nose; the arc turns the car by twice that
      p = [p[0] + far * Math.cos(yaw + turn), p[1] + far * Math.sin(yaw + turn), 0];
      this.targets.push({ pos: p, r: ring, shape: 'ring' });
      yaw += 2 * turn; if (r() < 0.6) side = -side;
    }
    return true;
  }

  /** True when a straight move of the joints from one sampled pose (null: the start pose) to another keeps the links
   *  off the floor and out of each other, and a mobile base on its wheels: an arm that reaches far on the way, or pushes
   *  against the floor, tips a light one. */
  pathClear(a, b) {
    if (this.meta.tasks.sample === 'physics' || FISTS[this.meta.id]) return true;   // simulated on the way there; closed linkages: joint values alone do not give the pose
    const { mj, m, d } = this, s = new mj.MjData(m), moving = new Set(b.map(([j]) => m.jnt_bodyid[j]));
    const moves = (g) => { for (let x = m.geom_bodyid[g]; x > 0; x = m.body_parentid[x]) if (moving.has(x)) return true; return false; };
    try {
      s.qpos.set(d.qpos); mj.mj_kinematics(m, s);
      const root = this.root, feet = root >= 0 ? support(m, s) : null;
      const start = new Map((a || []).map(([j, v]) => [j, v]));
      for (let k = 1; k <= 8; k++) {
        s.qpos.set(d.qpos);
        for (const [j, v] of start) s.qpos[m.jnt_qposadr[j]] = v;
        for (const [j, v] of b) { const q = m.jnt_qposadr[j]; s.qpos[q] += (v - s.qpos[q]) * k / 8; }
        mj.mj_forward(m, s);
        let hit = selfDepth(m, s) > 0.001;
        eachContact(s, (g1, g2) => { hit = hit || (m.geom_bodyid[g1] === 0 && moves(g2)) || (m.geom_bodyid[g2] === 0 && moves(g1)); });
        if (hit || (feet && !inside(feet, [s.subtree_com[3 * root], s.subtree_com[3 * root + 1]], this.meta.drive && this.meta.drive.omni ? 0.02 : 0.005))) return false;
      }
      return true;
    } finally { s.delete(); }
  }

  /** The cube waits off-stage (far away, resting) in missions that do not use it. */
  parkCube() { if (this.cube) this.placeCube([5, 5, this.cube.h]); }
  placeCube(p) {
    const { qpos, qvel } = this.d, c = this.cube; if (!c) return;
    qpos.set([p[0], p[1], p[2], 1, 0, 0, 0], c.qadr);
    for (let i = 0; i < 6; i++) qvel[c.dof + i] = 0;
    this.mj.mj_forward(this.m, this.d);
  }
  cubePos() { return this.cube ? Array.from(this.d.qpos.subarray(this.cube.qadr, this.cube.qadr + 3)) : null; }
  /** True when a cube at xy would sit inside the robot's base: the bounding spheres of the geoms fixed to the world or
   *  to a mobile robot's root (a cube placed deep inside a convex hull reports no contact). */
  underBase(xy, h) {
    const { m, d } = this, root = this.root >= 0 ? m.body_weldid[this.root] : 0, cube = this.cube.geom;
    for (let g = 0; g < m.ngeom; g++) {
      const b = m.geom_bodyid[g];
      if (g === cube || b === 0 || !m.geom_contype[g] || (m.body_weldid[b] !== 0 && m.body_weldid[b] !== root)) continue;
      if (Math.hypot(d.geom_xpos[3 * g] - xy[0], d.geom_xpos[3 * g + 1] - xy[1]) < m.geom_rbound[g] + 1.5 * h) return true;
    }
    return false;
  }
  cubeTouchesRobot() {
    const { d, m, cube } = this;
    let hit = false;
    eachContact(d, (g1, g2) => { hit = hit || ((g1 === cube.geom || g2 === cube.geom) && m.geom_bodyid[g1 === cube.geom ? g2 : g1] !== 0); });
    return hit;
  }

  /** Tip positions now. */
  tipsNow() { if (this.aim) { const { p } = this.aim.now(); return p ? [p] : []; } return this.tips.map((t) => tipPos(this.mj, this.m, this.d, t)); }

  /** Check progress after dt seconds of simulation. Returns { done, k, total, event: 'hit' | 'done' | null }. */
  update(dt) {
    if (this.done) return { done: true, k: this.k, total: this.total, event: null };
    this.time += dt;
    let event = null;
    const t = this.targets[this.k];
    if (this.kind === 'aim') {
      this.hold = this.aim.off(t).on ? this.hold + dt : 0;
      if (this.hold >= HOLD) { this.k++; this.hold = 0; event = 'hit'; }
    } else if (this.kind === 'reach') {
      if (this.tipsNow().some((p) => dist(p, t.pos) < t.r)) { this.k++; event = 'hit'; }
    } else if (this.kind === 'drive') {
      const p = sub(this.d.xpos, this.root);
      if (dist2(p, t.pos) < t.r) { this.k++; event = 'hit'; }
    } else {
      const p = this.cubePos(), v = Math.hypot(...Array.from(this.d.qvel.subarray(this.cube.dof, this.cube.dof + 3)));
      const on = dist2(p, t.pos) < t.r - 0.3 * this.cube.h && p[2] < 1.6 * this.cube.h && v < 0.05;
      this.hold = on ? this.hold + dt : 0;
      if (this.hold >= 0.5) { this.k++; event = 'hit'; }
    }
    if (this.k >= this.total) { this.done = true; event = 'done'; }
    return { done: this.done, k: this.k, total: this.total, event };
  }
}

/**
 * Records one demonstration: at 30 fps of simulated time, observation.state (measured) and action (targets, and
 * the drive command) in LeRobot units. sim: { mj, m, d, joints (sim/core/joints.js), drive }.
 */
export class Recorder {
  constructor(sim, meta) {
    this.sim = sim; this.meta = meta;
    const J = sim.joints;
    this.spec = specFromMeta(meta, (name) => { const i = J.index(name); const j = J.list[i]; return { grip: j.grip, slide: j.slide }; });
    this.idx = this.spec.joints.map((j) => { const i = J.index(j.joint); if (i < 0) throw new Error(`lerobot joint ${j.joint} is not a panel joint`); return i; });
    this.root = this.spec.base ? rootBody(sim.mj, sim.m) : -1;
    if (this.spec.base && this.root < 0) throw new Error('lerobot.base needs a free root body');
    this.rootDof = this.root >= 0 ? sim.m.jnt_dofadr[sim.m.body_jntadr[this.root]] : -1;
    this.rootQ = this.root >= 0 ? sim.m.jnt_qposadr[sim.m.body_jntadr[this.root]] : -1;
    const f = (this.spec.base && this.spec.base.forward) || [1, 0];
    this.fwd = Math.atan2(f[1], f[0]);
    this.frames = null;
  }

  get recording() { return !!this.frames; }
  start(mission) { this.mission = mission || null; this.frames = []; this.t0 = this.sim.d.time; this.next = 0; this.tick(); }

  row(target) {
    const { joints: J, d, drive } = this.sim, out = this.idx.map((i, k) => {
      const j = J.list[i];
      return toUnit(this.spec.joints[k].unit, target ? J.target(i) : J.q(i), j.lo, j.hi);
    });
    if (this.spec.base) {
      const b = this.spec.base;
      if (target) {
        const c = (drive && (drive.cmd || drive)) || { fwd: 0, strafe: 0, turn: 0 };      // a steered car does not turn while it stands
        out.push(c.fwd * b.x, c.strafe * b.y, c.turn * b.theta);
      }
      else {
        const q = d.qpos.subarray(this.rootQ + 3, this.rootQ + 7), v = d.qvel.subarray(this.rootDof, this.rootDof + 6);
        // heading = the body's yaw plus the model's forward direction (lerobot.base.forward, default +x)
        const yaw = Math.atan2(2 * (q[0] * q[3] + q[1] * q[2]), 1 - 2 * (q[2] * q[2] + q[3] * q[3])) + this.fwd;
        const c = Math.cos(yaw), s = Math.sin(yaw);
        out.push(c * v[0] + s * v[1], -s * v[0] + c * v[1], v[5] * 180 / Math.PI);
      }
    }
    return out;
  }

  /** Call after every physics advance: samples a frame whenever simulated time passes the next 1/30 s. */
  tick() {
    if (!this.frames) return;
    const t = this.sim.d.time - this.t0;
    if (t + 1e-9 < this.next) return;
    if (this.frames.length >= 180 * FPS) return;
    this.frames.push({ timestamp: Math.round(t * 10000) / 10000, 'observation.state': this.row(false), action: this.row(true) });
    this.next = Math.floor(t * FPS + 1e-6) / FPS + 1 / FPS;
  }

  /** Stop and return the demo JSON (null when shorter than a few frames). */
  stop(success = false) {
    const frames = this.frames; this.frames = null;
    if (!frames || frames.length < 3) return null;
    const kind = this.mission ? this.mission.kind : null;
    return {
      format: DEMO_FORMAT, robot: this.meta.id, robot_type: this.spec.robotType, fps: FPS, names: this.spec.names.slice(),
      mission: kind, seed: this.mission ? this.mission.seed : null,
      episodes: [{ episode_index: 0, task: kind ? missionText(kind, this.meta).task : `${this.meta.id} free teleoperation`, success: !!success,
        length: frames.length, frames }]
    };
  }
}
