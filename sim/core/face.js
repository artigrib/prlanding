// sim/core — the face on a robot's display (meta.render.face): two eyes and a mouth on a dark screen that blink now and
// then. Only drawn; MuJoCo does not know about it.

const PX = 512, BLINK = 0.14, EVERY = 4.2;       // texture size; s

export class Face {
  /** spec: { body, pos, size }: centre of the front of the module in the body's frame, facing -y; size [w, h] in m. */
  constructor(T, spec, body) {
    this.body = body; this.pos = spec.pos;
    const cv = document.createElement('canvas'); cv.width = PX; cv.height = Math.round(PX * spec.size[1] / spec.size[0]);
    this.g = cv.getContext('2d');
    this.tex = new T.CanvasTexture(cv); this.tex.colorSpace = T.SRGBColorSpace; this.tex.anisotropy = 4;
    const geo = new T.PlaneGeometry(...spec.size); geo.rotateX(Math.PI / 2);       // upright in MuJoCo axes, facing -y
    this.mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ map: this.tex, toneMapped: false }));
    this.mesh.matrixAutoUpdate = false;
    this.still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    this.draw(1);
  }
  /** open: 1 eyes open … 0 closed */
  draw(open) {
    if (open === this.open) return; this.open = open;
    const { g } = this, W = g.canvas.width, H = g.canvas.height, dot = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x * W, y * H, rx * W, ry * H, 0, 0, 2 * Math.PI); g.fill(); };
    g.fillStyle = '#2B2B29'; g.fillRect(0, 0, W, H);                                 // the module
    g.fillStyle = '#050505'; g.beginPath(); g.roundRect(0.1 * W, 0.11 * H, 0.8 * W, 0.6 * H, 0.02 * W); g.fill();   // its display
    g.fillStyle = '#5E5E59'; for (const x of [0.24, 0.5, 0.76]) dot(x, 0.86, 0.035, 0.035);                          // its three buttons
    g.fillStyle = '#FFFFFF'; for (const x of [0.3, 0.7]) dot(x, 0.35, 0.033, Math.max(0.006, 0.033 * open));
    g.fillRect(0.4 * W, 0.53 * H, 0.2 * W, 0.018 * H);
    this.tex.needsUpdate = true;
  }
  sync(d) {
    const e = this.mesh.matrix.elements, R = d.xmat, o = d.xpos, b = this.body, p = this.pos;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) e[4 * c + r] = R[9 * b + 3 * r + c];
      e[12 + r] = o[3 * b + r] + R[9 * b + 3 * r] * p[0] + R[9 * b + 3 * r + 1] * p[1] + R[9 * b + 3 * r + 2] * p[2];
    }
    this.mesh.matrixWorldNeedsUpdate = true;
  }
  tick(now) { if (!this.still) this.draw((now / 1000) % EVERY < BLINK ? 0 : 1); }
}
