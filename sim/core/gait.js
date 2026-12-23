// sim/core — gait for legged models (meta.gait): the drive commands of sim/core/drive.js (fwd, turn, strafe in
// [-1, 1]) turned into periodic targets for panel joints. Same interface as Drive, so the page's keys, the gamepad,
// the task page's drive mission and the recorder treat a walking robot like a wheeled one.
//
// meta.gait = { freq (Hz), joints: [{ joint, base, waves: [{ amp, phase (rad), wave, by }], fb }] }
//   target = base + Σ amp · g · wave(2π·freq·t + phase) + feedback
//   wave   'sin' = sin, 'lift' = max(0, sin) (a foot only lifts)
//   by     { fwd, strafe, turn }: g = clamp(fwd·by.fwd + strafe·by.strafe + turn·by.turn, -1, 1) (the stride, signed)
//          'any': g = min(1, 2·(|fwd| + |strafe| + |turn|)) (lift, sway: as strong whichever way the robot goes, and
//          full from half a command on: with less lift a slow step only scrapes the floor)
//   fb     optional balance feedback on the body's tilt (models with a free root), on while walking:
//          fb.pitch·pitch + fb.roll·roll + fb.dpitch·ωy + fb.droll·ωx (rad, and rad/s in the body frame; pitch > 0
//          nose down, roll > 0 right side down). Two-legged robots fall without it.
//   yaw    optional heading hold { rate, k } (models with a free root): the gyro's heading follows turn·rate (rad/s), the
//          turn stride is corrected by k per radian of error. Open loop a gait curves on its own and turns one way
//          faster than the other.
// A robot that fell over is put back on its feet after FALLEN s. The numbers come from a search in simulation (docs/pipeline/sim-tasks.md). Joints the gait names are its own while
// a command is held (blending in over 0.5 s from the pose they had); then they ease to `base` (the stance) for 0.3 s
// (balanced for 2 s with feedback) and are left to the joint panel. No DOM.

const EASE = 0.3;      // s: back to the stance after the last command
const HOLD = 2;        // s: with feedback the stance stays balanced this long before the panel gets the joints
const RAMP = 0.5;      // s: a start blends from the current pose into the gait
const TAU = 1.0;       // s: a changed command (say, forward to turning) fades over about this long
const TIPPED = 0.7;    // cos of the tilt past which it lies (45 degrees: spot on its side rests on two legs at 55)
const FALLEN = 0.8;    // s: lying this long, the robot is set upright
const LAG = 0.3;       // rad: the heading may fall this far behind the command, no further
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a = 1) => Math.max(-a, Math.min(a, v));

export class Gait {
  constructor(joints, gait) {
    this.J = joints; this.cfg = gait;
    this.list = gait.joints.map((g) => {
      const i = joints.index(g.joint);
      if (i < 0) throw new Error(`gait: ${g.joint} is not a panel joint`);
      return { ...g, i, cur: joints.target(i) };
    });
    this.strafing = this.list.some((g) => g.waves.some((w) => w.by !== 'any' && w.by.strafe));
    const m = joints.m;
    for (let j = 0; j < m.njnt && !this.free; j++) if (m.jnt_type[j] === 0) this.free = { q: m.jnt_qposadr[j], v: m.jnt_dofadr[j] };
    this.feedback = !!this.free && this.list.some((g) => g.fb);
    this.fwd = 0; this.turn = 0; this.strafe = 0; this.t = 0; this.idle = Infinity; this.down = 0; this.homes = joints.homes;
  }

  /** Strafe keys (Q/E) only for gaits that can walk sideways. */
  get holonomic() { return this.strafing; }

  set(fwd, turn, strafe = 0) {
    const c = (v) => clamp(+v || 0);
    this.fwd = c(fwd); this.turn = c(turn); this.strafe = this.strafing ? c(strafe) : 0;
  }
  stop() { this.set(0, 0, 0); }
  /** After a reset to the start pose: forget the stride, or the legs jump back into it and the robot falls. */
  apply() { this.idle = Infinity; this.down = 0; }

  /** The root body's pitch and roll (rad) and their rates (rad/s, body frame). */
  tilt() {
    const { q, v } = this.free, d = this.J.d, [w, x, y, z] = [d.qpos[q + 3], d.qpos[q + 4], d.qpos[q + 5], d.qpos[q + 6]];
    return { roll: Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)), pitch: Math.asin(clamp(2 * (w * y - z * x))),
      droll: d.qvel[v + 3], dpitch: d.qvel[v + 4] };
  }

  /** The root body's heading (rad). */
  yaw() { const q = this.free.q, [w, x, y, z] = this.J.d.qpos.subarray(q + 3, q + 7); return Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)); }

  /** The turn command, corrected so that the heading follows it. */
  steer(turn, dt) {
    const h = this.cfg.yaw; if (!h || !this.free) return turn;
    const y = this.yaw(), e = clamp(wrap((this.ref ?? y) + turn * h.rate * dt - y), LAG);
    this.ref = y + e;
    return clamp(turn + h.k * e);
  }

  /** Lying on its side or back for a while: back on its feet, and the gait starts anew. */
  getUp(dt) {
    if (!this.free) return;
    const q = this.free.q, [, x, y] = this.J.d.qpos.subarray(q + 3, q + 7);
    this.down = 1 - 2 * (x * x + y * y) < TIPPED ? this.down + dt : 0;
    if (this.down < FALLEN) return;
    this.down = 0; this.J.pickUp(); this.idle = Infinity;
  }

  /** Advance the gait clock and write the targets (before every physics advance). */
  tick(dt) {
    if (this.J.stand) {                      // held on its stand: walking waits until the feet are down
      if (this.fwd || this.turn || this.strafe) this.J.stepDown();
      this.idle = Infinity; return;
    }
    this.getUp(dt);
    let { fwd, turn, strafe, J } = this; const tl = this.feedback ? this.tilt() : null;
    const fb = (g) => (g.fb && tl ? (g.fb.pitch || 0) * tl.pitch + (g.fb.roll || 0) * tl.roll + (g.fb.dpitch || 0) * tl.dpitch + (g.fb.droll || 0) * tl.droll : 0);
    if (!(fwd || turn || strafe)) {
      if (J.homes !== this.homes) { this.homes = J.homes; this.idle = Infinity; }      // "home" ends the balancing
      if (this.idle >= (this.feedback ? HOLD : EASE)) return;
      this.idle += dt;
      const f = this.idle >= EASE ? 1 : Math.min(1, 10 * dt);       // the last eased tick lands on the stance
      for (const g of this.list) { g.cur += (g.base - g.cur) * f; J.set(g.i, g.cur + fb(g)); }
      return;
    }
    if (this.idle > 0) {                                           // a start: from wherever the joints are
      const released = this.idle >= (this.feedback ? HOLD : EASE);   // the panel had the joints
      this.idle = 0; this.t = 0; J.playing = false; this.c = [fwd, turn, strafe]; this.ref = null;
      for (const g of this.list) g.from = released ? J.target(g.i) : g.cur;
    }
    this.t += dt;
    const c = this.c, a = Math.min(1, dt / TAU);
    [fwd, turn, strafe].forEach((v, k) => { c[k] += (v - c[k]) * a; });
    const ph = 2 * Math.PI * this.cfg.freq * this.t, any = Math.min(1, 2 * (Math.abs(c[0]) + Math.abs(c[1]) + Math.abs(c[2])));
    const r = Math.min(1, this.t / RAMP), steer = this.steer(c[1], dt);
    for (const g of this.list) {
      let v = 0;
      for (const w of g.waves) {
        const k = w.by === 'any' ? any : clamp(c[0] * (w.by.fwd || 0) + c[2] * (w.by.strafe || 0) + steer * (w.by.turn || 0));
        const s = Math.sin(ph + w.phase);
        v += w.amp * k * (w.wave === 'lift' ? Math.max(0, s) : s);
      }
      g.cur = g.from + (g.base - g.from) * r + r * v;
      J.set(g.i, g.cur + fb(g));
    }
  }
}
