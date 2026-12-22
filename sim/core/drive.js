// sim/core — driving a mobile robot (meta.drive): forward/turn commands in [-1, 1] -> wheel velocity actuators
// (and steering position actuators), or omni wheels of a holonomic base. No DOM. See docs/pipeline/sim-models.md.
// Steered robots: every wheel gets the speed and, with a servo of its own, the angle of its own circle around the turning
// centre, so that no tyre is dragged. A rover steered at both ends also turns on the spot.

const RAMP = 0.35;     // s from standing to full speed: an omni base that jerks throws its own arm over
const SPIN = 0.7;      // wheel speed when turning on the spot: faster folds the bogies of a light rover

export class Drive {
  constructor(mj, model, data, drive) {
    const id = (n) => mj.mj_name2id(model, mj.mjtObj.mjOBJ_ACTUATOR.value, n);
    const ids = (list) => list.map((n) => { const a = id(n); if (a < 0) throw new Error('drive actuator ' + n + ' not in model'); return a; });
    this.d = data; this.cfg = drive;
    this.omni = drive.omni ? drive.omni.map((w) => {
      const n = Math.hypot(w.dir[0], w.dir[1]), r = Math.hypot(w.pos[0], w.pos[1]);
      const dx = w.dir[0] / n, dy = w.dir[1] / n;
      return { a: ids([w.actuator])[0], dx, dy, k: (w.pos[0] * dy - w.pos[1] * dx) / r };   // (pos × dir)_z / |pos|
    }) : null;
    this.left = ids(drive.left || []); this.right = ids(drive.right || []);
    this.steer = drive.steer ? ids(drive.steer.actuators) : [];
    this.fwd = 0; this.turn = 0; this.strafe = 0; this.cmd = { fwd: 0, strafe: 0, turn: 0 };
    if (drive.steer) this.layout(mj, model);
    this.apply();
  }

  /** Where the wheels and steering axes sit in the start pose: u ahead of the unsteered axle, v left of the middle (m). */
  layout(mj, m) {
    const s = new mj.MjData(m), jnt = (a) => m.actuator_trnid[2 * a], wheels = this.left.concat(this.right), max = this.cfg.steer.max;
    const steered = (b) => { for (let x = b; x > 0; x = m.body_parentid[x]) if (this.steer.some((a) => m.jnt_bodyid[jnt(a)] === x)) return true; return false; };
    try {
      mj.mj_kinematics(m, s);
      const ax = s.xaxis.subarray(3 * jnt(wheels[0]), 3 * jnt(wheels[0]) + 3), n = Math.hypot(ax[0], ax[1]), f = [ax[1] / n, -ax[0] / n];   // rolls this way
      const at = (a) => { const p = s.xanchor.subarray(3 * jnt(a), 3 * jnt(a) + 3); return { a, u: p[0] * f[0] + p[1] * f[1], v: p[1] * f[0] - p[0] * f[1] }; };
      const W = wheels.map((a) => ({ ...at(a), steered: steered(m.jnt_bodyid[jnt(a)]) })), S = this.steer.map((a) => ({ ...at(a), sign: Math.sign(m.actuator_gear[6 * a]) || 1 }));
      const mean = (L, k) => L.reduce((t, x) => t + x[k], 0) / L.length, fixed = W.filter((w) => !w.steered);
      const u0 = mean(fixed.length ? fixed : W, 'u'), v0 = mean(W, 'v');
      for (const x of W.concat(S)) { x.u -= u0; x.v -= v0; }
      const ends = S.map((x) => x.u), own = S.length > 1;
      this.wheels = W; this.servos = S;
      this.spins = Math.min(...ends) < 0 && Math.max(...ends) > 0;
      // the tightest circle: the inner wheel at its limit (own servos), or the one servo that sets both wheels at its limit
      this.radius = Math.max(...ends.map(Math.abs)) / Math.tan(max) + (own ? Math.max(...S.map((x) => Math.abs(x.v))) : 0);
      this.rim = Math.max(...W.map((w) => Math.hypot(w.u, w.v)));
    } finally { s.delete(); }
  }

  /** Wheel speeds and steering angles for the forward and turn commands. cmd: what the robot can really do of them. */
  steered() {
    const { fwd, turn, cfg: { speed, steer }, wheels, servos, radius: R } = this, ctrl = this.d.ctrl;
    if (this.spins && Math.abs(turn) > 4 * Math.abs(fwd)) {        // on the spot: every wheel along its circle around the middle
      const angle = (x) => Math.max(-steer.max, Math.min(steer.max, -Math.atan2(x.u, Math.abs(x.v)) * Math.sign(x.v)));
      for (const x of servos) ctrl[x.a] = x.sign * angle(x);
      // the part of the circle's speed that points along the wheel (a servo may stop short of the circle)
      for (const w of wheels) { const q = w.steered ? angle(w) : 0; ctrl[w.a] = SPIN * speed * turn * (w.u * Math.sin(q) - w.v * Math.cos(q)) / this.rim; }
      this.cmd = { fwd: 0, strafe: 0, turn: SPIN * turn * this.full(R) / this.rim };
      return;
    }
    const k = turn / R, one = servos.length < 2;                   // curvature, left +
    for (const x of servos) ctrl[x.a] = x.sign * (one ? steer.max * turn : Math.atan2(x.u * k, 1 - x.v * k));
    const v = wheels.map((w) => Math.hypot(1 - w.v * k, w.u * k) * Math.sign(1 - w.v * k)), max = Math.max(1, ...v.map(Math.abs));
    wheels.forEach((w, i) => { ctrl[w.a] = speed * fwd * v[i] / max; });
    this.cmd = { fwd: fwd / max, strafe: 0, turn: fwd * turn * this.full(R) / (max * R) };
  }
  /** Radius that makes cmd.turn 1 at full speed on the tightest circle. */
  full(R) { return R * Math.max(1, ...this.wheels.map((w) => Math.hypot(1 - w.v / R, w.u / R)), ...this.wheels.map((w) => Math.hypot(1 + w.v / R, w.u / R))); }

  get holonomic() { return !!this.omni; }

  /** fwd > 0 forward (+x), turn > 0 left (counter-clockwise), strafe > 0 left (+y, omni bases only). Clamped to [-1, 1]. */
  set(fwd, turn, strafe = 0) {
    const c = (v) => Math.max(-1, Math.min(1, +v || 0));
    this.fwd = c(fwd); this.turn = c(turn); this.strafe = this.omni ? c(strafe) : 0;
    this.apply();
  }

  /** Called before every physics advance on a page: an omni base speeds up and slows down gently. Without it (tests, scripts)
   *  commands act at once. */
  tick(dt) {
    if (!this.omni) return;
    const g = this.soft ||= { fwd: 0, strafe: 0, turn: 0 }, v = dt / RAMP;
    for (const k of ['fwd', 'strafe', 'turn']) g[k] += Math.max(-v, Math.min(v, this[k] - g[k]));
    this.apply();
  }

  /** Omni wheel speeds in [-1, 1]: rolling direction · (fwd, strafe) + turn · (pos × dir)_z / |pos|, scaled down so
   *  that no wheel exceeds 1. */
  omniSpeeds() {
    const { fwd, strafe, turn } = this.soft || this, w = this.omni.map((o) => o.dx * fwd + o.dy * strafe + turn * o.k);
    const max = Math.max(1, ...w.map(Math.abs));
    this.cmd = { fwd: fwd / max, strafe: strafe / max, turn: turn / max };
    return w.map((v) => v / max);
  }

  apply() {
    const { speed, steer } = this.cfg, ctrl = this.d.ctrl;
    if (this.omni) this.omniSpeeds().forEach((v, i) => { ctrl[this.omni[i].a] = speed * v; });
    else if (steer) this.steered();
    else {
      const max = Math.max(1, Math.abs(this.fwd) + Math.abs(this.turn));      // the curve keeps its shape at the speed limit
      for (const a of this.left) ctrl[a] = speed * (this.fwd - this.turn) / max;
      for (const a of this.right) ctrl[a] = speed * (this.fwd + this.turn) / max;
      this.cmd = { fwd: this.fwd / max, strafe: 0, turn: this.turn / max };
    }
  }

  stop() { this.set(0, 0); }
}
