// sim/core — driving a mobile robot (meta.drive): forward/turn commands in [-1, 1] -> wheel velocity actuators
// (and steering position actuators). No DOM. See docs/pipeline/sim-models.md.

export class Drive {
  constructor(mj, model, data, drive) {
    const id = (n) => mj.mj_name2id(model, mj.mjtObj.mjOBJ_ACTUATOR.value, n);
    const ids = (list) => list.map((n) => { const a = id(n); if (a < 0) throw new Error('drive actuator ' + n + ' not in model'); return a; });
    this.d = data; this.cfg = drive;
    this.left = ids(drive.left); this.right = ids(drive.right);
    this.steer = drive.steer ? ids(drive.steer.actuators) : [];
    this.fwd = 0; this.turn = 0;
    this.apply();
  }

  /** fwd > 0 forward, turn > 0 left. Both clamped to [-1, 1]. */
  set(fwd, turn) {
    const c = (v) => Math.max(-1, Math.min(1, +v || 0));
    this.fwd = c(fwd); this.turn = c(turn);
    this.apply();
  }

  apply() {
    const { speed, steer } = this.cfg, ctrl = this.d.ctrl;
    if (steer) {
      for (const a of this.left.concat(this.right)) ctrl[a] = speed * this.fwd;
      for (const a of this.steer) ctrl[a] = steer.max * this.turn;
    } else {
      for (const a of this.left) ctrl[a] = speed * (this.fwd - this.turn);
      for (const a of this.right) ctrl[a] = speed * (this.fwd + this.turn);
    }
  }

  stop() { this.set(0, 0); }
}
