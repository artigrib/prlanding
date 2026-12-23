// sim/core — joint control for any model of sim/models/. No DOM, no three.js: runs in node tests.
//   S1 (kinematics): targets move qpos directly at a capped speed, then mj_forward (no physics, nothing falls).
//        Joint equality constraints (MJCF <equality><joint>, e.g. a converter's "follow" rule for a parallelogram
//        link or a gear pair) are applied by hand after every move, since nothing integrates them at S1.
//        S3 machines (meta.kinematic: microscopes, a pump, a head) move the same way.
//   S2 / S3 (physics): targets are the position actuators' ctrl, mj_step integrates the dynamics.

import { hasPhysics } from './meta.js';

const KIN_SPEED = { hinge: 1.5, slide: 0.15 };   // S1 joint speed: rad/s or m/s
const SLIDE_TIME = 1.5;                           // s: S1 slides take at least this for their whole range (a focus drive has 2 mm)
const MAX_SUBSTEPS = 200;                         // physics: at most this many mj_step per call (slow frames)
const SELF = 4;                                   // contype of the self-collision pieces (tools/robots-cad/collide.py)
const TOUCH = 0.0005;                             // m: S1 links may press this deep into each other
const REACH_SPEED = 1.5;                           // rad/s: how fast the commands of the arm on an omni base run after the targets
const TIP = 0.02;                                 // rad: a mobile base leaning more than this from where it stood is being pushed over
export const BALANCE = 0.015;                            // m: how far inside the wheels the weight of an omni base stays
const CLEAR = 0.02;                               // m: "home" lifts a legged robot this much: feet dragged over the floor stop short, and it topples
const LIFT_TIME = 1;                              // s: the demo raises a legged robot onto its stand, and lowers it

export class Joints {
  constructor(mj, model, data, meta) {
    this.mj = mj; this.m = model; this.d = data; this.meta = meta;
    this.physics = hasPhysics(meta);
    const O = mj.mjtObj;
    const id = (type, name) => mj.mj_name2id(model, O[type].value, name);
    const SLIDE = mj.mjtJoint && mj.mjtJoint.mjJNT_SLIDE ? mj.mjtJoint.mjJNT_SLIDE.value : 2;
    // grip joints last, otherwise meta order
    const order = meta.joints.filter((j) => !j.grip).concat(meta.joints.filter((j) => j.grip));
    this.list = order.map((j) => {
      const jid = id('mjOBJ_JOINT', j.name);
      if (jid < 0) throw new Error(`joint ${j.name} not in model`);
      const act = j.actuator ? id('mjOBJ_ACTUATOR', j.actuator) : -1;
      let lo = model.jnt_range[2 * jid], hi = model.jnt_range[2 * jid + 1];
      if (act >= 0 && model.actuator_ctrllimited[act]) {     // the actuator's range wins where it is narrower
        lo = Math.max(lo, model.actuator_ctrlrange[2 * act]); hi = Math.min(hi, model.actuator_ctrlrange[2 * act + 1]);
      }
      const slide = model.jnt_type[jid] === SLIDE;
      return { name: j.name, speed: slide ? Math.min(KIN_SPEED.slide, (hi - lo) / SLIDE_TIME) : KIN_SPEED.hinge, label: j.label, group: j.group || null, grip: !!j.grip, jid, act,
        qadr: model.jnt_qposadr[jid], dof: model.jnt_dofadr[jid], slide, lo, hi };
    });
    this.light = !!(meta.drive && meta.drive.omni);   // a small omni base with an arm: reachTick
    this.follow = this.followers();
    if (!this.physics && this.follow.length) { this.applyFollowers(); mj.mj_forward(model, data); }
    this.targets = this.list.map((j, i) => this.q(i));
    this.captureHome();
    this.acc = 0; this.homes = 0; this.stuck = new Set();           // S1: joints that met another link and stopped short of their target
    this.playing = false; this.playT = 0;
    this.root = this.freeRoot(); this.stand = null;
    this.control = null;                              // a controller that runs before every physics step (sim/core/policy.js)
  }

  get count() { return this.list.length; }
  index(name) { return this.list.findIndex((j) => j.name === name); }
  q(i) { return this.d.qpos[this.list[i].qadr]; }
  target(i) { return this.targets[i]; }
  clamp(i, v) { const j = this.list[i]; return Math.min(j.hi, Math.max(j.lo, v)); }

  /** The start pose's targets (keyframe ctrl where an actuator exists, else its qpos). */
  captureHome() {
    this.home = this.list.map((j, i) => (this.physics && j.act >= 0 ? this.d.ctrl[j.act] : this.q(i)));
    if (this.physics) this.home.forEach((v, i) => this.apply(i, v));
  }

  set(i, v) { this.targets[i] = this.clamp(i, v); this.apply(i, this.targets[i]); return this.targets[i]; }
  /** Move the target by dv. From a joint that met another link it goes on from where the joint is, so the way back
   *  starts at once instead of first unwinding a target that was pushed deep into the other link. */
  nudge(i, dv) { if (this.stuck.delete(i)) this.targets[i] = this.q(i); return this.set(i, this.targets[i] + dv); }
  apply(i, v) { const j = this.list[i]; if (this.physics && j.act >= 0 && !this.light) this.d.ctrl[j.act] = v; }
  goHome() {
    this.playing = false; this.homes++;
    if (this.stand) this.stand.hand = false;
    if (this.stand && !this.meta.drive) return;       // standTick brings it home
    if (!this.stand) this.pickUp();
    // a biped that snaps from the crouch of its gait into the start pose falls: held, it gets there in LIFT_TIME
    if (this.meta.stand && this.root && this.physics && this.home.some((v, i) => Math.abs(v - this.targets[i]) > 0.02)) { this.stand = this.newStand(); this.raise(() => CLEAR); return; }
    this.home.forEach((v, i) => this.set(i, v));
  }

  /** Reset the whole state to the start pose (the engine calls resetPose first). */
  resetTargets() { this.acc = 0; this.stuck.clear(); this.stand = null; this.playing = false; this.targets = this.list.map((j, i) => this.q(i)); this.captureHome(); }

  /** Demo motion: every joint sweeps through 70 % of its range, phase-shifted. */
  play(on = !this.playing) {
    this.playing = on; this.playT = 0;
    if (!on) return;
    this.pickUp();
    this.from = this.targets.slice();
    if (this.root && this.physics && !this.stand) this.stand = this.newStand();
    if (this.stand) { this.raise(this.liftNeeded); this.stand.hand = false; }
  }

  /** A joint moved by hand (slider, keys, mouse). A biped (meta.stand) would topple at once: its body is held as on a
   *  stand, raised when a leg moves, until "home" or a walking command puts it down (standTick). */
  byHand(i) {
    this.playing = false;
    if (!this.meta.stand || !this.root || !this.physics) return;
    if (!this.stand) { this.pickUp(); this.stand = this.newStand(); }
    this.stand.hand = true;
    this.raise(() => (this.standing(i) ? this.liftNeeded() : 0));
  }
  /** Where the body is held: a wheeled robot as it is, a legged one level and at the height of its start pose (h: how
   *  far it is from there now, a walker crouches). */
  newStand() {
    const { m, d, root: r } = this, at = Array.from(d.qpos.subarray(r.q, r.q + 7)), s = { at, h: 0, lift: 0 };
    if (this.meta.drive) return s;
    const [x, y, z, qw, qx, qy, qz] = at, yaw = Math.atan2(2 * (qw * qz + qx * qy), 1 - 2 * (qy * qy + qz * qz)), key = this.homeKey();
    const z0 = key >= 0 ? m.key_qpos[key * m.nq + r.q + 2] : m.qpos0[r.q + 2];
    s.at = [x, y, z0, Math.cos(yaw / 2), 0, 0, Math.sin(yaw / 2)]; s.h = Math.min(0, z - z0);
    return s;
  }
  homeKey() { const { mj, m, meta } = this; return meta.keyframe ? mj.mj_name2id(m, mj.mjtObj.mjOBJ_KEY.value, meta.keyframe) : -1; }
  raise(lift) { const s = this.stand; s.lift ||= lift.call(this); s.down = 0; s.legs = s.fast = false; s.from = null; }
  /** Does joint i carry a part that stands on the floor in the start pose? */
  standing(i) {
    this.feet ||= this.footBodies();
    return this.feet.some((b) => { for (; b > 0; b = this.m.body_parentid[b]) if (b === this.m.jnt_bodyid[this.list[i].jid]) return true; return false; });
  }
  footBodies() {
    const { mj, m } = this, s = new mj.MjData(m), out = new Set(), key = this.homeKey();
    try {
      if (key >= 0) mj.mj_resetDataKeyframe(m, s, key); else mj.mj_resetData(m, s);
      s.qpos[this.root.q + 2] -= 0.01; mj.mj_forward(m, s);
      eachContact(s, (a, b) => { for (const g of [a, b]) if (m.geom_bodyid[g] > 0 && m.geom_contype[g] === 2) out.add(m.geom_bodyid[g]); });
    } finally { s.delete(); }
    return [...out];
  }
  /** Off the stand, quickly: the visitor wants to walk. */
  stepDown() { this.playing = false; if (this.stand) { this.stand.hand = false; this.stand.fast = true; } }
  playTick(dt) {
    this.playT += dt;
    const ramp = Math.min(1, this.playT / 1.5);       // ease in from the current pose
    this.list.forEach((j, i) => {
      this.set(i, this.from[i] + (this.sweep(j, i, this.playT) - this.from[i]) * ramp);
    });
  }
  sweep(j, i, t) { return (j.lo + j.hi) / 2 + 0.35 * (j.hi - j.lo) * Math.sin(0.6 * t + i * 1.1); }

  /** Free joint of a mobile or walking robot { q, v } (the task page's loose cube is not one), else null. */
  freeRoot() {
    const { mj, m } = this, cube = mj.mj_name2id(m, mj.mjtObj.mjOBJ_BODY.value, 'task_cube');
    for (let j = 0; j < m.njnt; j++) if (m.jnt_type[j] === 0 && m.jnt_bodyid[j] !== cube) return { j, q: m.jnt_qposadr[j], v: m.jnt_dofadr[j] };
    return null;
  }

  /** A robot that fell over is set back on its feet where it lies, facing the way it faced. */
  pickUp() {
    if (!this.root || !this.physics) return;
    const { mj, m, d } = this, r = this.root, [w, x, y, z] = d.qpos.subarray(r.q + 3, r.q + 7);
    if (1 - 2 * (x * x + y * y) > 0.7) return;
    const yaw = Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)), at = [d.qpos[r.q], d.qpos[r.q + 1]];
    const key = this.homeKey();
    d.qpos[r.q] = at[0]; d.qpos[r.q + 1] = at[1]; d.qpos[r.q + 2] = key >= 0 ? m.key_qpos[key * m.nq + r.q + 2] : m.qpos0[r.q + 2];
    d.qpos.set([Math.cos(yaw / 2), 0, 0, Math.sin(yaw / 2)], r.q + 3);
    this.list.forEach((j, i) => { d.qpos[j.qadr] = this.home[i]; this.set(i, this.home[i]); });
    d.qvel.fill(0);
    mj.mj_forward(m, d);
  }

  /** How far a legged robot must be raised so that the demo motion does not reach the floor (wheeled robots stay on it). */
  liftNeeded() {
    if (this.meta.drive) return 0;
    const { mj, m, d } = this, s = new mj.MjData(m);
    let low = 0.01;
    try {
      s.qpos.set(d.qpos);
      for (let t = 0; t < 21; t += 0.5) {
        this.list.forEach((j, i) => { s.qpos[j.qadr] = this.sweep(j, i, t); });
        mj.mj_kinematics(m, s);
        for (let g = 0; g < m.ngeom; g++) {
          const k = m.geom_dataid[g];
          if (m.geom_contype[g] !== SELF || k < 0 || m.geom_bodyid[g] === 0) continue;
          const R = s.geom_xmat.subarray(9 * g + 6, 9 * g + 9), z = s.geom_xpos[3 * g + 2], a = 3 * m.mesh_vertadr[k];
          for (let v = 0; v < m.mesh_vertnum[k]; v++) low = Math.min(low, z + R[0] * m.mesh_vert[a + 3 * v] + R[1] * m.mesh_vert[a + 3 * v + 1] + R[2] * m.mesh_vert[a + 3 * v + 2]);
        }
      }
    } finally { s.delete(); }
    return Math.max(0.02, 0.01 - low);
  }

  /** While the demo plays the body is held, as on a stand: sweeping legs or a long arm would throw the robot around.
   *  Afterwards a raised robot takes its start pose and is lowered, then stands by itself again. */
  standTick(dt) {
    const s = this.stand; if (s.fast) dt *= 2.5;
    const dh = Math.max(s.lift, 0.03) * dt / LIFT_TIME;
    if (this.playing || s.hand) { s.h = Math.min(s.lift, s.h + dh); s.from = null; return; }
    if (this.meta.drive) { this.stand = null; return; }       // on its wheels all the time
    if (!s.from) { s.from = this.targets.slice(); s.h0 = s.h; }
    s.down += dt;
    const f = Math.min(1, s.down / LIFT_TIME);        // eased, so that the feet do not swing into each other
    this.home.forEach((v, i) => this.set(i, s.from[i] + (v - s.from[i]) * f));
    if (s.h0 < s.lift && !s.legs) s.h = s.h0 + (s.lift - s.h0) * f;      // out of a crouch as the legs straighten, feet just off the floor
    if (f < 1) return;
    if (s.down > 3 + LIFT_TIME || this.list.every((j, i) => Math.abs(this.q(i) - this.home[i]) < 0.05)) s.legs = true;   // in the start pose
    if (s.legs) s.h = Math.max(0, s.h - dh);
    if (s.h === 0) this.stand = null;
  }
  holdRoot() {
    const { d, root: r, stand: s } = this;
    d.qpos.set(s.at, r.q); d.qpos[r.q + 2] += s.h;
    for (let i = 0; i < 6; i++) d.qvel[r.v + i] = 0;
  }

  /** Advance the model by dt seconds. */
  step(dt) {
    if (this.playing) this.playTick(dt);
    const { mj, m, d } = this;
    if (!this.physics) {
      d.time += dt;                                  // the recorder's clock
      const before = Float64Array.from(d.qpos), was = this.selfDepth();
      const move = (j, i, part = 1) => {
        const v = j.speed * dt, q = d.qpos[j.qadr], t = this.targets[i];
        d.qpos[j.qadr] = q + Math.max(-v, Math.min(v, t - q)) * part;
      };
      const blocked = () => { this.applyFollowers(); mj.mj_forward(m, d); const now = this.selfDepth(); return now > TOUCH && now > was + 1e-6; };
      this.stuck.clear();
      this.list.forEach((j, i) => move(j, i));
      if (blocked()) {                               // links met: move the joints one by one, those that can
        d.qpos.set(before);
        this.list.forEach((j, i) => {
          const q = Float64Array.from(d.qpos);
          for (const part of [1, 0.5, 0.25, 0.1, 0]) { d.qpos.set(q); move(j, i, part); if (!blocked()) break; this.stuck.add(i); }   // up to the contact
        });
        this.applyFollowers(); mj.mj_forward(m, d);
      }
      return;
    }
    if (this.stand) this.standTick(dt);
    if (this.light) this.reachTick(dt);
    const ts = m.opt.timestep;
    this.acc += dt;
    let n = 0;
    while (this.acc >= ts && n < MAX_SUBSTEPS) { if (this.stand) this.holdRoot(); if (this.control) this.control(); mj.mj_step(m, d); this.acc -= ts; n++; }
    if (n === MAX_SUBSTEPS) this.acc = 0;            // drop the backlog instead of spiralling
  }

  /** An arm on a small omni base: a servo is strong enough to throw the base over, by a jump of a slider, by pressing on
   *  the floor or by reaching too far out. Commands run after the targets at a steady pace, stop where the weight would
   *  leave the wheels, and give way while the base leans. */
  reachTick(dt) {
    const { d, root: r } = this, [, x, y] = d.qpos.subarray(r.q + 3, r.q + 7), lean = 2 * Math.hypot(x, y) > TIP;
    const J = this.list.filter((j) => j.act >= 0), now = J.map((j) => d.ctrl[j.act]);
    // all joints at one pace, the way the gripper was led: each at its own would take it off its path, into the floor
    const step = J.map((j, k) => this.targets[this.list.indexOf(j)] - now[k]);
    const f = Math.min(1, REACH_SPEED * dt / Math.max(1e-9, ...step.map((v, k) => Math.abs(v) * (J[k].slide ? 10 : 1))));
    const ahead = J.map((j, k) => this.clamp(this.list.indexOf(j), now[k] + step[k] * f));
    // leaning on the arm: the servos give way, but a command that lifts the arm off the floor is what ends it
    const next = !lean || (this.balance(J, ahead) > BALANCE && this.lowest(J, ahead) > this.lowest(J, now) + 1e-5) ? ahead : J.map((j, k) => {
      const i = this.list.indexOf(j), q = this.q(i); return this.clamp(i, q + Math.max(-0.02, Math.min(0.02, now[k] - q)));
    });
    if (!lean && next.some((v, k) => v !== now[k])) {
      const was = this.balance(J, now), ok = (c) => { const b = this.balance(J, c); return b > BALANCE || b > was; };
      if (!ok(next)) {                              // the joints that bring the weight back still move
        const c = now.slice();
        next.forEach((v, k) => { const o = c[k]; c[k] = v; if (!ok(c)) c[k] = o; });
        c.forEach((v, k) => { next[k] = v; });
      }
    }
    J.forEach((j, k) => { d.ctrl[j.act] = next[k]; });
  }
  /** How far inside the triangle of its wheels an omni base would carry its weight with the arm at q (m, < 0: it falls). */
  balance(J, q) {
    const { mj, m, d, root: r } = this, s = this.scratch ||= new mj.MjData(m), b = m.jnt_bodyid[r.j];
    s.qpos.set(d.qpos); J.forEach((j, k) => { s.qpos[j.qadr] = q[k]; });
    mj.mj_kinematics(m, s); mj.mj_comPos(m, s);
    const R = s.xmat.subarray(9 * b, 9 * b + 9), v = [0, 1, 2].map((k) => s.subtree_com[3 * b + k] - s.xpos[3 * b + k]);
    const x = R[0] * v[0] + R[3] * v[1] + R[6] * v[2], y = R[1] * v[0] + R[4] * v[1] + R[7] * v[2];
    const W = this.wheels ||= this.meta.drive.omni.map((w) => w.pos).sort((a, c) => Math.atan2(a[1], a[0]) - Math.atan2(c[1], c[0]));
    return Math.min(...W.map((a, k) => { const c = W[(k + 1) % W.length]; return ((c[0] - a[0]) * (y - a[1]) - (c[1] - a[1]) * (x - a[0])) / Math.hypot(c[0] - a[0], c[1] - a[1]); }));
  }
  /** Height over the base's own floor of the lowest corner of the arm at q (m). */
  lowest(J, q) {
    const { mj, m, d, root: r } = this, s = this.scratch ||= new mj.MjData(m), b = m.jnt_bodyid[r.j], arm = new Set(J.map((j) => m.jnt_bodyid[j.jid]));
    s.qpos.set(d.qpos); s.qpos.set([1, 0, 0, 0], r.q + 3); J.forEach((j, k) => { s.qpos[j.qadr] = q[k]; }); mj.mj_kinematics(m, s);
    let low = Infinity;
    for (let g = 0; g < m.ngeom; g++) {
      if (!m.geom_contype[g] || !arm.has(m.geom_bodyid[g])) continue;
      const R = s.geom_xmat.subarray(9 * g + 6, 9 * g + 9), A = m.geom_aabb.subarray(6 * g, 6 * g + 6);
      low = Math.min(low, s.geom_xpos[3 * g + 2] + R[0] * A[0] + R[1] * A[1] + R[2] * A[2] - Math.abs(R[0]) * A[3] - Math.abs(R[1]) * A[4] - Math.abs(R[2]) * A[5]);
    }
    return low - s.xpos[3 * b + 2];
  }
  dispose() { if (this.scratch) { this.scratch.delete(); this.scratch = null; } }

  /** Deepest contact between links of the robot (m), 0 without one. */
  selfDepth() { return selfDepth(this.m, this.d); }

  followers() { return followersOf(this.mj, this.m); }
  applyFollowers(d = this.d) { applyFollowers(this.follow, d, this.d.eq_active); }

  /** True when the state blew up (NaN): the engine resets the pose. */
  unstable() { for (let i = 0; i < this.m.nq; i++) if (!Number.isFinite(this.d.qpos[i])) return true; return false; }
}

/** Active joint equalities of a model as { e, q1, q2 (-1: none), x0, y0, c[5] }, in MJCF order. */
export function followersOf(mj, m) {
  const out = [], N = mj.mjNEQDATA || 11;
  const JOINT = mj.mjtEq && mj.mjtEq.mjEQ_JOINT ? mj.mjtEq.mjEQ_JOINT.value : 2;
  for (let e = 0; e < m.neq; e++) {
    if (m.eq_type[e] !== JOINT || !m.eq_active0[e]) continue;
    const j1 = m.eq_obj1id[e], j2 = m.eq_obj2id[e];
    const q1 = m.jnt_qposadr[j1], q2 = j2 >= 0 ? m.jnt_qposadr[j2] : -1;
    out.push({ e, q1, q2, y0: m.qpos0[q1], x0: q2 >= 0 ? m.qpos0[q2] : 0, c: Array.from(m.eq_data.subarray(N * e, N * e + 5)) });
  }
  return out;
}

/** MuJoCo's joint equality on data d: y - y0 = c0 + c1 (x - x0) + … + c4 (x - x0)^4; without joint2: y = y0 + c0.
 *  Two passes so a follower of a follower (declared later or earlier) settles too. active: eq_active of the live data. */
export function applyFollowers(list, d, active) {
  const q = d.qpos;
  for (let pass = 0; pass < 2; pass++) {
    for (const f of list) {
      if (active && !active[f.e]) continue;
      const x = f.q2 >= 0 ? q[f.q2] - f.x0 : 0;
      q[f.q1] = f.y0 + f.c[0] + x * (f.c[1] + x * (f.c[2] + x * (f.c[3] + x * f.c[4])));
    }
  }
}

/** A joint value for people: 12° · 34 mm, with decimals where the whole range is a few millimetres (focus drives). */
export function valueText(j, v, lang = 'en', unit = true) {
  const n = j.slide ? v * 1000 : v * 180 / Math.PI, span = (j.hi - j.lo) * 1000, d = !j.slide || span > 30 ? 0 : span > 3 ? 1 : 2;
  const s = (Math.round(n * 10 ** d) / 10 ** d + 0).toFixed(d), t = lang === 'cs' ? s.replace('.', ',') : s;
  return t + (unit ? (j.slide ? ' mm' : '°') : '');
}

/** fn(geom1, geom2, dist) for every contact in data d. The wasm wrappers are freed: without that a page that looks at
 *  contacts every frame runs out of wasm memory. */
export function eachContact(d, fn) {
  const list = d.contact;
  for (let i = 0; i < d.ncon; i++) {
    const c = list.get ? list.get(i) : list[i];
    fn(c.geom1, c.geom2, c.dist);
    if (c.delete) c.delete();
  }
  if (list.delete) list.delete();
}

/** Deepest contact between the self-collision pieces of the robot's links in data d (m), 0 without one. */
export function selfDepth(m, d) {
  let deep = 0;
  eachContact(d, (g1, g2, dist) => { if (m.geom_contype[g1] === SELF && m.geom_contype[g2] === SELF) deep = Math.max(deep, -dist); });
  return deep;
}
