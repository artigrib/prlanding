// sim/core — joint control for any model of sim/models/. No DOM, no three.js: runs in node tests.
//   S1 (kinematics): targets move qpos directly at a capped speed, then mj_forward (no physics, nothing falls).
//        Joint equality constraints (MJCF <equality><joint>, e.g. a converter's "follow" rule for a parallelogram
//        link or a gear pair) are applied by hand after every move, since nothing integrates them at S1.
//   S2 / S3 (physics): targets are the position actuators' ctrl, mj_step integrates the dynamics.

const KIN_SPEED = { hinge: 1.5, slide: 0.15 };   // S1 joint speed: rad/s or m/s
const MAX_SUBSTEPS = 200;                         // physics: at most this many mj_step per call (slow frames)

export class Joints {
  constructor(mj, model, data, meta) {
    this.mj = mj; this.m = model; this.d = data; this.meta = meta;
    this.physics = meta.level !== 'S1';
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
      return { name: j.name, label: j.label, group: j.group || null, grip: !!j.grip, jid, act,
        qadr: model.jnt_qposadr[jid], dof: model.jnt_dofadr[jid], slide: model.jnt_type[jid] === SLIDE, lo, hi };
    });
    this.follow = this.followers();
    if (!this.physics && this.follow.length) { this.applyFollowers(); mj.mj_forward(model, data); }
    this.targets = this.list.map((j, i) => this.q(i));
    this.captureHome();
    this.acc = 0;
    this.playing = false; this.playT = 0;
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
  nudge(i, dv) { return this.set(i, this.targets[i] + dv); }
  apply(i, v) { const j = this.list[i]; if (this.physics && j.act >= 0) this.d.ctrl[j.act] = v; }
  goHome() { this.playing = false; this.home.forEach((v, i) => this.set(i, v)); }

  /** Reset the whole state to the start pose (the engine calls resetPose first). */
  resetTargets() { this.acc = 0; this.playing = false; this.targets = this.list.map((j, i) => this.q(i)); this.captureHome(); }

  /** Demo motion: every joint sweeps through 70 % of its range, phase-shifted. */
  play(on = !this.playing) { this.playing = on; this.playT = 0; if (on) this.from = this.targets.slice(); }
  playTick(dt) {
    this.playT += dt;
    const ramp = Math.min(1, this.playT / 1.5);       // ease in from the current pose
    this.list.forEach((j, i) => {
      const mid = (j.lo + j.hi) / 2, half = (j.hi - j.lo) / 2;
      const sweep = mid + 0.7 * half * Math.sin(0.6 * this.playT + i * 1.1);
      this.set(i, this.from[i] + (sweep - this.from[i]) * ramp);
    });
  }

  /** Advance the model by dt seconds. */
  step(dt) {
    if (this.playing) this.playTick(dt);
    const { mj, m, d } = this;
    if (!this.physics) {
      this.list.forEach((j, i) => {
        const v = (j.slide ? KIN_SPEED.slide : KIN_SPEED.hinge) * dt, q = d.qpos[j.qadr], t = this.targets[i];
        d.qpos[j.qadr] = Math.abs(t - q) <= v ? t : q + Math.sign(t - q) * v;
      });
      this.applyFollowers();
      mj.mj_forward(m, d);
      return;
    }
    const ts = m.opt.timestep;
    this.acc += dt;
    let n = 0;
    while (this.acc >= ts && n < MAX_SUBSTEPS) { mj.mj_step(m, d); this.acc -= ts; n++; }
    if (n === MAX_SUBSTEPS) this.acc = 0;            // drop the backlog instead of spiralling
  }

  /** Active joint equalities as { q1, q2 (-1: none), x0, y0, c[5] }, in MJCF order. */
  followers() {
    const { mj, m } = this, out = [];
    const JOINT = mj.mjtEq && mj.mjtEq.mjEQ_JOINT ? mj.mjtEq.mjEQ_JOINT.value : 2;
    const N = mj.mjNEQDATA || 11;
    for (let e = 0; e < m.neq; e++) {
      if (m.eq_type[e] !== JOINT || !m.eq_active0[e]) continue;
      const j1 = m.eq_obj1id[e], j2 = m.eq_obj2id[e];
      const q1 = m.jnt_qposadr[j1], q2 = j2 >= 0 ? m.jnt_qposadr[j2] : -1;
      out.push({ e, q1, q2, y0: m.qpos0[q1], x0: q2 >= 0 ? m.qpos0[q2] : 0, c: Array.from(m.eq_data.subarray(N * e, N * e + 5)) });
    }
    return out;
  }

  /** MuJoCo's joint equality: y - y0 = c0 + c1 (x - x0) + … + c4 (x - x0)^4; without joint2: y = y0 + c0.
   *  Two passes so a follower of a follower (declared later or earlier) settles too. */
  applyFollowers() {
    const q = this.d.qpos, act = this.d.eq_active;
    for (let pass = 0; pass < 2; pass++) {
      for (const f of this.follow) {
        if (act && !act[f.e]) continue;
        const x = f.q2 >= 0 ? q[f.q2] - f.x0 : 0;
        q[f.q1] = f.y0 + f.c[0] + x * (f.c[1] + x * (f.c[2] + x * (f.c[3] + x * f.c[4])));
      }
    }
  }

  /** True when the state blew up (NaN): the engine resets the pose. */
  unstable() { for (let i = 0; i < this.m.nq; i++) if (!Number.isFinite(this.d.qpos[i])) return true; return false; }
}
