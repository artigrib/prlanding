// /sim/tasks/ — where to go next, drawn in the scene. Depth is hard to read on a flat screen, so:
//   arm missions: a line from the gripper (or the cube) to the target, and plumb lines from both to the floor
//   aim (machines): the line only, and the line of sight of a head
//   driving:      an arrow on the floor in front of the robot that points to the next ring, also when it is off screen
// distance: metres left to the current target.

const ACCENT = 0xE8461E, INK = 0x0E0E0E;

export class Guide {
  constructor(sim) {
    this.sim = sim; const T = this.T = sim.view.T; this.distance = null;
    this.g = new T.Group(); sim.view.world.add(this.g);
    const mat = (color, opacity) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    const rod = (m) => { const x = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 8), m); x.geometry.rotateX(Math.PI / 2); this.g.add(x); return x; };
    const disc = (m) => { const x = new T.Mesh(new T.RingGeometry(0.6, 1, 32), m); this.g.add(x); return x; };
    this.path = rod(mat(ACCENT, 0.75)); this.dropA = rod(mat(INK, 0.35)); this.dropB = rod(mat(ACCENT, 0.45));
    this.footA = disc(mat(INK, 0.5)); this.footB = disc(mat(ACCENT, 0.8));
    const s = new T.Shape(); s.moveTo(1, 0); s.lineTo(-0.6, 0.75); s.lineTo(-0.25, 0); s.lineTo(-0.6, -0.75); s.closePath();
    const am = mat(ACCENT, 0.95); am.side = T.DoubleSide;
    this.arrow = new T.Mesh(new T.ShapeGeometry(s), am); this.g.add(this.arrow);
  }

  reset(mission) {
    const drive = mission.kind === 'drive', aim = this.aim = mission.kind === 'aim', b = this.sim.view.bounds.radius;
    this.w = Math.max(0.0008, 0.004 * b); this.r = 0.045 * b;
    for (const x of [this.path, this.dropA, this.dropB, this.footA, this.footB]) x.visible = !drive && !(aim && x !== this.path);
    this.arrow.visible = drive;
    this.arrow.scale.setScalar(0.24 * b);
  }

  /** Lay a rod from a to b. */
  span(rod, a, b, w) {
    const d = new this.T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = d.length();
    rod.visible = n > 1e-3; if (!rod.visible) return;
    rod.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    rod.quaternion.setFromUnitVectors(new this.T.Vector3(0, 0, 1), d.divideScalar(n)); rod.scale.set(w, w, n);
  }

  /** How far from p along direction u (floor, up to far) the arrow can go and still be seen: a ring behind the robot
   *  is behind the camera too, on a phone the sides are close. */
  onScreen(p, u, far) {
    const v = this.v ||= new this.T.Vector3(), cam = this.sim.view.camera, near = 0.4 * far;
    for (let k = far; k > near; k -= 0.05 * far) {
      v.set(p[0] + u[0] * k, 0, -(p[1] + u[1] * k)).project(cam);
      if (v.z < 1 && Math.abs(v.x) < 0.82 && v.y < 0.82 && v.y > -0.55) return k;      // lower down are the keys or the stick
    }
    return near;
  }

  update(mission, time) {
    const off = mission.done || !mission.targets[mission.k].pos;
    this.g.visible = !off; if (off) { this.distance = null; return; }
    const t = mission.targets[mission.k].pos;
    if (mission.kind === 'drive') {
      const x = this.sim.d.xpos, b = 3 * mission.root, dx = t[0] - x[b], dy = t[1] - x[b + 1], n = Math.hypot(dx, dy) || 1, r = this.sim.view.bounds.radius;
      const at = Math.min(1.35 * r, n), k = Math.min(this.onScreen([x[b], x[b + 1]], [dx / n, dy / n], at) + 0.06 * r * Math.sin(time * 5), n);
      this.distance = Math.max(0, n - mission.targets[mission.k].r);
      this.arrow.position.set(x[b] + dx / n * k, x[b + 1] + dy / n * k, 0.012 * r + 0.004); this.arrow.rotation.z = Math.atan2(dy, dx);
      return;
    }
    const far = (p) => Math.hypot(p[0] - t[0], p[1] - t[1], p[2] - t[2]);
    // the cube has to travel in "push"; in "reach" the gripper (or finger) the target was placed for
    const p = mission.kind === 'push' ? mission.cubePos() : mission.tipsNow()[mission.targets[mission.k].tip || 0];
    this.distance = Math.max(0, far(p) - mission.targets[mission.k].r);
    this.span(this.path, p, t, this.w);
    if (this.aim) {                                  // a head: its line of sight
      const b = 3 * mission.aim.body, look = mission.aim.aim.point.look; this.dropA.visible = !!look;
      if (look) this.span(this.dropA, Array.from(this.sim.d.xpos.subarray(b, b + 3)), p, this.w);
      return;
    }
    this.span(this.dropA, p, [p[0], p[1], 0], this.w * 0.7); this.span(this.dropB, t, [t[0], t[1], 0], this.w * 0.7);
    const push = mission.kind === 'push'; if (push) { this.dropA.visible = this.dropB.visible = false; }
    this.footA.visible = this.footB.visible = !push;
    this.footA.position.set(p[0], p[1], 0.0015); this.footB.position.set(t[0], t[1], 0.0015);
    this.footA.scale.setScalar(this.r); this.footB.scale.setScalar(this.r);
  }
}
