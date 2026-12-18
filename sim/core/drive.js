// sim/core — driving a mobile robot (meta.drive): forward/turn commands in [-1, 1] -> wheel velocity actuators
// (and steering position actuators), or omni wheels of a holonomic base. No DOM. See docs/pipeline/sim-models.md.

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
    this.fwd = 0; this.turn = 0; this.strafe = 0;
    this.apply();
  }

  get holonomic() { return !!this.omni; }

  /** fwd > 0 forward (+x), turn > 0 left (counter-clockwise), strafe > 0 left (+y, omni bases only). Clamped to [-1, 1]. */
  set(fwd, turn, strafe = 0) {
    const c = (v) => Math.max(-1, Math.min(1, +v || 0));
    this.fwd = c(fwd); this.turn = c(turn); this.strafe = this.omni ? c(strafe) : 0;
    this.apply();
  }

  /** Omni wheel speeds in [-1, 1]: rolling direction · (fwd, strafe) + turn · (pos × dir)_z / |pos|, scaled down so
   *  that no wheel exceeds 1. */
  omniSpeeds() {
    const w = this.omni.map((o) => o.dx * this.fwd + o.dy * this.strafe + this.turn * o.k);
    const max = Math.max(1, ...w.map(Math.abs));
    return w.map((v) => v / max);
  }

  apply() {
    const { speed, steer } = this.cfg, ctrl = this.d.ctrl;
    if (this.omni) this.omniSpeeds().forEach((v, i) => { ctrl[this.omni[i].a] = speed * v; });
    else if (steer) {
      for (const a of this.left.concat(this.right)) ctrl[a] = speed * this.fwd;
      for (const a of this.steer) ctrl[a] = steer.max * this.turn;
    } else {
      for (const a of this.left) ctrl[a] = speed * (this.fwd - this.turn);
      for (const a of this.right) ctrl[a] = speed * (this.fwd + this.turn);
    }
  }

  stop() { this.set(0, 0); }
}
