// sim/core — keyboard and gamepad control of a Joints instance. The page owns the selection display (onSelect).
//   keyboard: ↑/↓ pick a joint, ←/→ move it (held: continuous), 1–9 pick joint n, G open/close the gripper,
//             H home pose, space demo motion. Ignored while typing in a form field.
//             With meta.drive: W/S forward/back, A/D turn left/right, Q/E strafe left/right (omni bases), held.
//   gamepad:  sticks move the selected joint and the next three, LB/RB shift the selection, A home, B gripper.
//             With meta.drive the left stick drives and the right stick moves the selected joint and the next one;
//             on an omni base the left stick drives and strafes, right stick x turns, right stick y moves the selected joint.

const KEY_SPEED = 0.8;      // rad/s (or m/s × 0.1 for slide joints) while an arrow key is held
const PAD_SPEED = 1.2;
const DEAD = 0.15;

export class Input {
  constructor(joints, { onSelect, onAction, drive = null, target = window } = {}) {
    this.J = joints; this.drive = drive; this.padDrive = [0, 0, 0]; this.sel = 0; this.held = new Set(); this.onSelect = onSelect; this.onAction = onAction;
    this.padPrev = {};
    this.down = (e) => this.key(e, true); this.up = (e) => this.key(e, false);
    target.addEventListener('keydown', this.down); target.addEventListener('keyup', this.up);
    window.addEventListener('blur', () => this.held.clear());
    this.target = target;
  }
  dispose() { this.target.removeEventListener('keydown', this.down); this.target.removeEventListener('keyup', this.up); }

  select(i) { const n = this.J.count; if (!n) return; this.sel = ((i % n) + n) % n; this.onSelect && this.onSelect(this.sel); }
  speed(i) { return this.J.list[i].slide ? 0.1 : 1; }
  gripToggle() {
    const g = this.J.list.findIndex((j) => j.grip); if (g < 0) return;
    const j = this.J.list[g], open = this.J.target(g) < (j.lo + j.hi) / 2;
    this.J.playing = false; this.J.set(g, open ? j.hi : j.lo);
  }

  key(e, down) {
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && t.type !== 'range')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    const dk = this.drive && (/^[wasd]$/i.test(k) || (this.drive.holonomic && /^[qe]$/i.test(k))) ? k.toLowerCase() : null;
    if (dk) { e.preventDefault(); if (down) this.held.add(dk); else this.held.delete(dk); return; }
    if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); if (down) this.held.add(k); else this.held.delete(k); return; }
    if (!down) return;
    if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); this.select(this.sel + (k === 'ArrowDown' ? 1 : -1)); }
    else if (/^[1-9]$/.test(k) && +k <= this.J.count) this.select(+k - 1);
    else if (k === 'g' || k === 'G') this.gripToggle();
    else if (k === 'h' || k === 'H') { this.J.goHome(); this.onAction && this.onAction('home'); }
    else if (k === ' ') { e.preventDefault(); this.J.play(); this.onAction && this.onAction('play'); }
  }

  /** Called every frame by the page. */
  tick(dt) {
    const dir = (this.held.has('ArrowRight') ? 1 : 0) - (this.held.has('ArrowLeft') ? 1 : 0);
    if (dir && this.J.count) { this.J.playing = false; this.J.nudge(this.sel, dir * KEY_SPEED * this.speed(this.sel) * dt); }
    this.padDrive = [0, 0, 0];
    this.pad(dt);
    if (this.drive) {
      const h = (c) => (this.held.has(c) ? 1 : 0);
      const fwd = h('w') - h('s') || this.padDrive[0], turn = h('a') - h('d') || this.padDrive[1], strafe = h('q') - h('e') || this.padDrive[2];
      this.drive.set(fwd, turn, strafe);
    }
  }

  pad(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = [...pads].find((x) => x && x.connected);
    if (!p) return;
    const press = (b) => { const on = !!(p.buttons[b] && p.buttons[b].pressed), was = this.padPrev[b]; this.padPrev[b] = on; return on && !was; };
    if (press(4)) this.select(this.sel - 1);
    if (press(5)) this.select(this.sel + 1);
    if (press(0)) { this.J.goHome(); this.onAction && this.onAction('home'); }
    if (press(1)) this.gripToggle();
    const ax = (a) => { const v = p.axes[a] || 0; return Math.abs(v) < DEAD ? 0 : v; };
    const omni = this.drive && this.drive.holonomic;
    if (this.drive) this.padDrive = omni ? [-ax(1), -ax(2), -ax(0)] : [-ax(1), -ax(0), 0];
    // axes: left x, left y, right x, right y -> selected joint and the next three (with a drive: right stick only;
    // omni: right stick y only, x turns)
    if (this.J.count) (omni ? [3] : this.drive ? [2, 3] : [0, 1, 2, 3]).forEach((a, k) => {
      const v = p.axes[a] || 0; if (Math.abs(v) < DEAD) return;
      const i = (this.sel + k) % this.J.count;
      this.J.playing = false;
      this.J.nudge(i, (a % 2 ? -v : v) * PAD_SPEED * this.speed(i) * dt);
    });
  }
}
