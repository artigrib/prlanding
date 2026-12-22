// sim/core — three.js view of any MuJoCo model: draws its visual geoms (meshes, boxes, spheres, capsules,
// cylinders, ellipsoids) with MJCF colours or meta.render.materials, follows geom_xpos / geom_xmat every frame.
// MuJoCo is z-up, three is y-up: everything physics-driven lives in `world`, rotated -90° about x.

import { creasedGeometry } from './geometry.js';
import { compiledFrame } from './visual.js';
import { Face } from './face.js';

const G = { PLANE: 0, HFIELD: 1, SPHERE: 2, CAPSULE: 3, ELLIPSOID: 4, CYLINDER: 5, BOX: 6, MESH: 7 };
const VISUAL_MAX_GROUP = 2;    // Menagerie convention: groups 0–2 visual, 3+ collision only

export class Viewer {
  /** T: three module, OrbitControls: class, canvas: element, mj/model/data: MuJoCo, meta: model contract,
   *  visual: drawn meshes by MuJoCo mesh name (visual.js); a mesh without one is drawn from the model itself. */
  constructor({ T, OrbitControls, canvas, mj, model, data, meta, visual, onInteract, onContextLost, onContextRestored }) {
    Object.assign(this, { T, mj, m: model, d: data, meta, visual });
    const r = this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, matchMedia('(max-width:860px)').matches ? 1.75 : 2));
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
    r.outputColorSpace = T.SRGBColorSpace;
    r.setClearColor(0x000000, 0);
    const s = this.scene = new T.Scene();
    this.world = new T.Group(); this.world.rotation.x = -Math.PI / 2; s.add(this.world);
    this.camera = new T.PerspectiveCamera(40, 1, 0.01, 50);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.addEventListener('start', () => onInteract && onInteract());
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; onContextLost && onContextLost(); });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; onContextRestored && onContextRestored(); });
    this.build();
    this.followBody = this.pickFollow();
    this.followStart = this.followBody >= 0 ? Array.from(this.d.xpos.subarray(3 * this.followBody, 3 * this.followBody + 3)) : null;
    this.frame();
    this.lights();
    this.resize();                      // the first view must know the canvas shape
    this.resetView();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement); this.ro.observe(canvas);
    this.resize();
  }

  dispose() { this.ro.disconnect(); this.controls.dispose(); this.renderer.dispose(); }

  build() {
    const { T, mj, m, meta } = this;
    const id = (type, name) => mj.mj_name2id(m, mj.mjtObj[type].value, name);
    const render = meta.render || {};
    const hidden = new Set((render.hideBodies || []).map((b) => id('mjOBJ_BODY', b)));
    // a hidden body hides its subtree
    const hiddenBody = (b) => { for (let x = b; x > 0; x = m.body_parentid[x]) if (hidden.has(x)) return true; return false; };
    const recolor = new Map(Object.entries(render.materials || {}).map(([k, c]) => [id('mjOBJ_MATERIAL', k), c]));
    const mats = new Map();
    const material = (key, make) => { if (!mats.has(key)) mats.set(key, make()); return mats.get(key); };
    const srgb = (r, g, b) => new T.Color().setRGB(r, g, b, T.SRGBColorSpace);
    const meshCache = new Map();
    const { geom_type: types, geom_group: groups, geom_dataid: dataid, geom_size: size, geom_matid: matid,
      mat_rgba: matRgba, geom_rgba: rgba, geom_bodyid: bodyOf, mesh_vert: vert, mesh_face: face,
      mesh_vertadr: vadr, mesh_vertnum: vnum, mesh_faceadr: fadr, mesh_facenum: fnum } = m;
    this.geoms = [];
    this.box = new T.Box3();
    for (let g = 0; g < m.ngeom; g++) {
      if (groups[g] > VISUAL_MAX_GROUP || hiddenBody(bodyOf[g])) continue;
      const type = types[g], mi = matid[g];
      const c = mi >= 0 ? [matRgba[4 * mi], matRgba[4 * mi + 1], matRgba[4 * mi + 2], matRgba[4 * mi + 3]]
                        : [rgba[4 * g], rgba[4 * g + 1], rgba[4 * g + 2], rgba[4 * g + 3]];
      if (c[3] <= 0.01) continue;                               // invisible helpers
      const sx = size[3 * g], sy = size[3 * g + 1], sz = size[3 * g + 2];
      let geo, local = null;                                    // local: geometry -> geom frame (visual meshes)
      if (type === G.MESH) {
        const k = dataid[g];
        if (!meshCache.has(k)) {
          const v = this.visual && this.visual.get(mj.mj_id2name(m, mj.mjtObj.mjOBJ_MESH.value, k));
          meshCache.set(k, v ? { geo: v.geometry, local: compiledFrame(T, m, k).multiply(v.matrix) }
            : { geo: creasedGeometry(T, vert.subarray(3 * vadr[k], 3 * (vadr[k] + vnum[k])), face.subarray(3 * fadr[k], 3 * (fadr[k] + fnum[k])), 0.6) });
        }
        ({ geo, local } = meshCache.get(k));
      } else if (type === G.BOX) geo = new T.BoxGeometry(2 * sx, 2 * sy, 2 * sz);
      else if (type === G.SPHERE) geo = new T.SphereGeometry(sx, 24, 16);
      else if (type === G.ELLIPSOID) { geo = new T.SphereGeometry(1, 24, 16); geo.scale(sx, sy, sz); }
      else if (type === G.CAPSULE) { geo = new T.CapsuleGeometry(sx, 2 * sy, 8, 16); geo.rotateX(Math.PI / 2); }
      else if (type === G.CYLINDER) { geo = new T.CylinderGeometry(sx, sx, 2 * sy, 24); geo.rotateX(Math.PI / 2); }
      else continue;                                            // planes: the floor grid stands in; height fields: not yet
      const hex = recolor.get(mi);
      const mat = hex ? material('#' + hex, () => new T.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0 }))
        : material(c.join(','), () => new T.MeshStandardMaterial({ color: srgb(c[0], c[1], c[2]), roughness: 0.55, metalness: 0.05,
          transparent: c[3] < 1, opacity: c[3] }));
      const mesh = new T.Mesh(geo, mat);
      mesh.matrixAutoUpdate = false; mesh.castShadow = true; mesh.receiveShadow = true;
      this.world.add(mesh);
      this.geoms.push([g, mesh, local]);
    }
    this.materials = mats;
    if (render.face) { this.face = new Face(T, render.face, id('mjOBJ_BODY', render.face.body)); this.world.add(this.face.mesh); }
    if (render.floor !== false) {
      const grid = this.grid = new T.GridHelper(2, 40, 0xcfcfca, 0xe2e2de);
      grid.rotation.x = Math.PI / 2; grid.material.transparent = true; grid.material.opacity = 0.9;
      this.world.add(grid);
      const floor = new T.Mesh(new T.CircleGeometry(1, 48), new T.ShadowMaterial({ opacity: 0.1 }));
      floor.position.z = -0.0005; floor.receiveShadow = true; this.floor = floor;
      this.world.add(floor);
    }
    this.sync();
  }

  /** meta.view.follow, else the first root body with a free joint (a mobile robot), else -1 (fixed view). */
  pickFollow() {
    const { mj, m, meta } = this;
    if (meta.view && meta.view.follow) return mj.mj_name2id(m, mj.mjtObj.mjOBJ_BODY.value, meta.view.follow);
    const FREE = mj.mjtJoint && mj.mjtJoint.mjJNT_FREE ? mj.mjtJoint.mjJNT_FREE.value : 0;
    const cube = mj.mj_name2id(m, mj.mjtObj.mjOBJ_BODY.value, 'task_cube');   // the task page's loose cube (sim/core/tasks.js)
    for (let b = 1; b < m.nbody; b++) {
      if (b !== cube && m.body_parentid[b] === 0 && m.body_jntnum[b] > 0 && m.jnt_type[m.body_jntadr[b]] === FREE) return b;
    }
    return -1;
  }

  /** Remember the followed body's position (after a reset or the first frame). */
  refollow() { const b = this.followBody; if (b >= 0) this.followAt = Array.from(this.d.xpos.subarray(3 * b, 3 * b + 3)); }

  /** Move the orbit target and the camera by how far the followed body moved: angle and distance stay the user's. */
  follow() {
    const b = this.followBody; if (b < 0) return;
    const x = this.d.xpos, p = this.followAt;
    if (!p) { this.refollow(); return; }
    const dx = x[3 * b] - p[0], dy = x[3 * b + 1] - p[1], dz = x[3 * b + 2] - p[2];
    if (!dx && !dy && !dz) return;
    // MuJoCo (x, y, z) -> three (x, z, -y)
    this.controls.target.x += dx; this.controls.target.y += dz; this.controls.target.z -= dy;
    this.camera.position.x += dx; this.camera.position.y += dz; this.camera.position.z -= dy;
    if (this.grid) {                      // the floor grid travels with the robot in whole cells so it looks fixed
      const cell = this.grid.scale.x * 2 / 40;
      this.grid.position.x = this.gridAt[0] + Math.round((x[3 * b] - this.gridAt[0]) / cell) * cell;
      this.grid.position.y = this.gridAt[1] + Math.round((x[3 * b + 1] - this.gridAt[1]) / cell) * cell;
      this.floor.position.x = x[3 * b]; this.floor.position.y = x[3 * b + 1];
    }
    // so does the sun: its shadow covers only a few robot sizes
    this.sun.position.x += dx; this.sun.position.z -= dy; this.sun.target.position.x += dx; this.sun.target.position.z -= dy;
    this.refollow();
  }

  /** Behind the robot, turning with it (driving), or null for the free view. forward: driving direction in the root
   *  body's frame. The visitor can still orbit: the camera keeps whatever angle to the robot they chose. */
  setChase(forward) {
    const was = !!this.chase;
    this.chase = forward && this.followBody >= 0 ? { a0: Math.atan2(forward[1], forward[0]), yaw: null } : null;
    if (this.chase || was) { this.resize(); this.resetView(); }
  }
  /** Heading of the followed body on the floor (rad, MuJoCo). */
  yaw() { const R = this.d.xmat, b = 9 * this.followBody, c = this.chase.a0; const x = Math.cos(c), y = Math.sin(c); return Math.atan2(R[b + 3] * x + R[b + 4] * y, R[b] * x + R[b + 1] * y); }
  chaseTurn(dt) {
    const c = this.chase; if (!c) return;
    let e = this.yaw() - c.yaw; e = Math.atan2(Math.sin(e), Math.cos(e));
    const a = e * Math.min(1, 3.5 * dt); if (Math.abs(a) < 1e-6) return;         // smoothed: a walking robot sways
    c.yaw += a;
    // turning by a about MuJoCo z = about three's y
    const o = this.camera.position.sub(this.controls.target).applyAxisAngle(this.camera.up, a); o.add(this.controls.target);
  }

  /** Bounding sphere of the drawn robot in its start pose (MuJoCo coords): centre + radius. Sizes the camera and the grid. */
  frame() {
    const T = this.T, box = new T.Box3();
    this.world.updateMatrixWorld(true);
    this.corners = [];                                       // of every drawn part, for fit()
    for (const [, mesh] of this.geoms) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const b = mesh.geometry.boundingBox;
      box.union(b.clone().applyMatrix4(mesh.matrix));        // matrix = MuJoCo frame
      for (let k = 0; k < 8; k++) this.corners.push(new T.Vector3(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).applyMatrix4(mesh.matrix).toArray());
    }
    if (box.isEmpty()) box.set(new T.Vector3(-0.1, -0.1, 0), new T.Vector3(0.1, 0.1, 0.2));
    const c = box.getCenter(new T.Vector3()), r = Math.max(0.05, box.getSize(new T.Vector3()).length() / 2);
    this.bounds = { center: [c.x, c.y, c.z], radius: r, min: box.min.toArray(), max: box.max.toArray() };
    const g = Math.max(0.5, Math.ceil(r * 6 * 10) / 10);         // grid ~3 robot sizes wide, 5 cm cells for small robots
    if (this.grid) { this.grid.scale.setScalar(g / 2); this.grid.position.set(c.x, c.y, 0.0004); this.floor.scale.setScalar(g); this.floor.position.x = c.x; this.floor.position.y = c.y; this.gridAt = [c.x, c.y]; }
  }

  lights() {
    const { T, scene } = this, { center: c, radius: r } = this.bounds;
    scene.add(new T.HemisphereLight(0xffffff, 0xd8d8d2, 1.6));
    const sun = new T.DirectionalLight(0xffffff, 2.2);
    // three coords: (x, z_mj, -y_mj)
    sun.position.set(c[0] + 1.2 * r, c[2] + 3 * r, -c[1] + 1.5 * r); sun.target.position.set(c[0], 0, -c[1]);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    const e = 2.5 * r;
    Object.assign(sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 0.01, far: 10 * r + 2 });
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.002;
    scene.add(sun, sun.target); this.sun = sun;
    const fill = new T.DirectionalLight(0xffffff, 0.6); fill.position.set(c[0] - 2 * r, c[2] + r, -c[1] - 1.5 * r); scene.add(fill);
  }

  /** What resetView() has to show besides the robot (the task page's targets): scene = { points: [{ p, r }] in MuJoCo
   *  coordinates, free(): pixels covered on each side of the canvas { top, right, bottom, left } }, or null. */
  setScene(scene) { this.sceneFit = scene; }

  /** Distance and sideways shift that keep the start-pose box (moved by `move`) and the scene's points in the free
   *  part of the canvas, looking along f. r, u: right and up of the view (MuJoCo axes), t: orbit centre. */
  fitScene(t, r, u, f, move) {
    const { min, max } = this.bounds, el = this.renderer.domElement, W = el.clientWidth || 1, H = el.clientHeight || 1;
    const P = this.sceneFit.points.map(({ p, r: k }) => ({ p, k: k || 0 }));
    for (let i = 0; i < 8; i++) P.push({ p: [i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]].map((v, k) => v + move[k]), k: 0 });
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], c = this.sceneFit.free(), pad = 12;
    const ty = Math.tan(this.camera.fov * Math.PI / 360), tx = ty * W / H;
    // [lo, hi] of the free part in tangent units; never less than 38 % of the canvas, however much the controls cover
    const span = (a, b, size, tan) => {
      let lo = (a + pad) / size, hi = 1 - (b + pad) / size;
      if (hi - lo < 0.38) { const m = Math.min(0.81, Math.max(0.19, (lo + hi) / 2)); lo = m - 0.19; hi = m + 0.19; }
      return [(2 * lo - 1) * tan, (2 * hi - 1) * tan];
    };
    const axis = (dir, [lo, hi]) => {            // a point is seen at (x - shift) / (dist + depth)
      let A = -Infinity, B = Infinity;
      for (const { p, k } of P) { const q = p.map((v, i) => v - t[i]), x = dot(q, dir), z = dot(q, f); A = Math.max(A, x + k - hi * z); B = Math.min(B, x - k - lo * z); }
      return { need: (A - B) / (hi - lo), shift: (d) => (A - hi * d + B - lo * d) / 2 };
    };
    const X = axis(r, span(c.left, c.right, W, tx)), Y = axis(u, span(c.bottom, c.top, H, ty)), dist = Math.max(X.need, Y.need);
    return { dist, x: X.shift(dist), y: Y.shift(dist) };
  }

  /** meta.view if given, else a three-quarter view that fits the bounding sphere. With setScene() the direction stays
   *  and the distance fits the robot and the scene between the controls. */
  resetView() {
    this.follow();                      // after a restart the light and the grid come back with the robot
    const v = this.meta.view || {}, b = this.bounds;
    let t = v.target || b.center, move = [0, 0, 0];
    if (this.followStart) {             // a robot that drove away: the same view, around where it is now
      const x = this.d.xpos, f = 3 * this.followBody, s0 = this.followStart;
      move = [x[f] - s0[0], x[f + 1] - s0[1], x[f + 2] - s0[2]];
      t = t.map((q, i) => q + move[i]);
    }
    let dist = v.distance || b.radius * 3.2;
    let az = ((v.azimuth != null ? v.azimuth : -135) * Math.PI) / 180, el = ((v.elevation != null ? v.elevation : 25) * Math.PI) / 180;
    if (this.chase) { this.chase.yaw = this.yaw(); az = this.chase.yaw - Math.PI / 2; el = 0.4; dist *= 1.25; }
    // MuJoCo direction from target to camera: azimuth around z (0 = camera on -y looking along +y)
    const dx = Math.sin(az) * Math.cos(el), dy = -Math.cos(az) * Math.cos(el), dz = Math.sin(el);
    if (this.sceneFit && !this.chase) {
      const r = [Math.cos(az), Math.sin(az), 0], u = [-Math.sin(az) * Math.sin(el), Math.cos(az) * Math.sin(el), Math.cos(el)];
      const q = this.fitScene(t, r, u, [-dx, -dy, -dz], move);
      dist = q.dist; t = t.map((w, i) => w + r[i] * q.x + u[i] * q.y);
    } else if (!this.chase) dist *= this.fit(t, [dx, dy, dz], dist);
    const p = [t[0] + dist * dx, t[1] + dist * dy, t[2] + dist * dz];
    this.controls.target.set(t[0], t[2], -t[1]);
    this.camera.position.set(p[0], p[2], -p[1]);
    this.controls.minDistance = dist * 0.25; this.controls.maxDistance = dist * 3;
    this.camera.near = dist / 100; this.camera.far = dist * 20; this.camera.updateProjectionMatrix();
    this.controls.update();
    this.refollow();
  }

  /** How much further the camera must stand so that no part of the robot leaves a narrow (phone) screen: >= 1. */
  fit(t, dir, dist) {
    if (!(this.camera.aspect < 1) || !this.corners) return 1;
    const T = this.T, z = new T.Vector3(...dir), x = new T.Vector3(0, 0, 1).cross(z).normalize(), v = new T.Vector3();
    const tan = Math.tan(this.camera.fov * Math.PI / 360) * this.camera.aspect * 0.94;
    const s = this.followStart, f = 3 * this.followBody, off = s ? [0, 1, 2].map((k) => this.d.xpos[f + k] - s[k]) : [0, 0, 0];
    let far = dist;
    for (const c of this.corners) { v.set(c[0] + off[0] - t[0], c[1] + off[1] - t[1], c[2] + off[2] - t[2]); far = Math.max(far, v.dot(z) + Math.abs(v.dot(x)) / tan); }
    return far / dist;
  }

  resize() {
    const cv = this.renderer.domElement, el = cv.parentElement;
    const w = cv.clientWidth || el.clientWidth, h = cv.clientHeight || el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 1 ? 52 : 40;
    if (this.chase) this.camera.setViewOffset(w, h, 0, -0.1 * h, w, h); else this.camera.clearViewOffset();    // driving: the road ahead stays clear of the mission text
    this.camera.updateProjectionMatrix();
  }

  /** Copy MuJoCo geom poses into the three meshes. */
  sync() {
    if (this.face) this.face.sync(this.d);
    const xp = this.d.geom_xpos, xm = this.d.geom_xmat;
    for (const [g, mesh, local] of this.geoms) {
      const p = 3 * g, r = 9 * g, e = mesh.matrix.elements;
      e[0] = xm[r]; e[4] = xm[r + 1]; e[8] = xm[r + 2]; e[12] = xp[p];
      e[1] = xm[r + 3]; e[5] = xm[r + 4]; e[9] = xm[r + 5]; e[13] = xp[p + 1];
      e[2] = xm[r + 6]; e[6] = xm[r + 7]; e[10] = xm[r + 8]; e[14] = xp[p + 2];
      e[3] = 0; e[7] = 0; e[11] = 0; e[15] = 1;
      if (local) mesh.matrix.multiply(local);
      mesh.matrixWorldNeedsUpdate = true;
    }
  }

  render() {
    if (this.lost) return;
    const now = performance.now(), dt = this.at ? Math.min(0.1, (now - this.at) / 1000) : 0; this.at = now;
    if (this.face) this.face.tick(now);
    this.follow(); this.chaseTurn(dt); this.controls.update(); this.renderer.render(this.scene, this.camera);
  }
}
