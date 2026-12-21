// sim/core — open-loop gait for legged models (meta.gait): the drive commands of sim/core/drive.js (fwd, turn,
// strafe in [-1, 1]) turned into periodic targets for panel joints. Same interface as Drive, so the page's keys, the
// gamepad, the task page's drive mission and the recorder treat a walking robot like a wheeled one.
//
// meta.gait = { freq (Hz), joints: [{ joint, base, amp, phase (rad), wave: 'sin' | 'lift', by }] }
//   target = base + amp · g · wave(2π·freq·t + phase)
//   wave   'sin' = sin, 'lift' = max(0, sin) (a foot only lifts)
//   by     { fwd, strafe, turn }: g = clamp(fwd·by.fwd + strafe·by.strafe + turn·by.turn, -1, 1) (the stride, signed)
//          'any': g = min(1, |fwd| + |strafe| + |turn|) (lift, sway: as strong whichever way the robot goes)
// The numbers come from a search in simulation (docs/pipeline/sim-tasks.md). Joints the gait names are its own while
// a command is held; then they ease to `base` (the stance) for 0.3 s and are left to the joint panel. No DOM.

const EASE = 0.3;
const clamp = (v) => Math.max(-1, Math.min(1, v));

export class Gait {
  constructor(joints, gait) {
    this.J = joints; this.cfg = gait;
    this.list = gait.joints.map((g) => {
      const i = joints.index(g.joint);
      if (i < 0) throw new Error(`gait: ${g.joint} is not a panel joint`);
      return { ...g, i };
    });
    this.strafing = this.list.some((g) => g.by !== 'any' && g.by.strafe);
    this.fwd = 0; this.turn = 0; this.strafe = 0; this.t = 0; this.idle = Infinity;
  }

  /** Strafe keys (Q/E) only for gaits that can walk sideways. */
  get holonomic() { return this.strafing; }

  set(fwd, turn, strafe = 0) {
    const c = (v) => clamp(+v || 0);
    this.fwd = c(fwd); this.turn = c(turn); this.strafe = this.strafing ? c(strafe) : 0;
  }
  stop() { this.set(0, 0, 0); }
  apply() { /* targets are written every tick */ }

  /** Advance the gait clock and write the targets (before every physics advance). */
  tick(dt) {
    const { fwd, turn, strafe, J } = this;
    if (!(fwd || turn || strafe)) {
      if (this.idle >= EASE) return;
      this.idle += dt;
      const f = this.idle >= EASE ? 1 : Math.min(1, 10 * dt);       // the last eased tick lands on the stance
      for (const g of this.list) J.set(g.i, J.target(g.i) + (g.base - J.target(g.i)) * f);
      return;
    }
    if (this.idle > 0) { this.idle = 0; this.t = 0; J.playing = false; }
    this.t += dt;
    const w = 2 * Math.PI * this.cfg.freq, any = Math.min(1, Math.abs(fwd) + Math.abs(turn) + Math.abs(strafe));
    for (const g of this.list) {
      const k = g.by === 'any' ? any : clamp(fwd * (g.by.fwd || 0) + strafe * (g.by.strafe || 0) + turn * (g.by.turn || 0));
      const s = Math.sin(w * this.t + g.phase);
      J.set(g.i, g.base + g.amp * k * (g.wave === 'lift' ? Math.max(0, s) : s));
    }
  }
}
