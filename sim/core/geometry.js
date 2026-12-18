// sim/core — mesh geometry helpers for three.js (shared with sim/so101/core.js).

// Non-indexed geometry with "creased" normals: smooth across faces that are within
// `crease` rad of each other (hides decimation facets), hard across real CAD edges.
export function creasedGeometry(T, pos, idx, crease) {
  const nf = idx.length / 3, nv = pos.length / 3, cosT = Math.cos(crease);
  const fn = new Float32Array(nf * 3);
  const deg = new Uint32Array(nv + 1);
  for (let f = 0; f < nf; f++) {
    const a = 3 * idx[3 * f], b = 3 * idx[3 * f + 1], c = 3 * idx[3 * f + 2];
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    // area-weighted normal (not normalised yet)
    fn[3 * f] = uy * vz - uz * vy; fn[3 * f + 1] = uz * vx - ux * vz; fn[3 * f + 2] = ux * vy - uy * vx;
    deg[idx[3 * f]]++; deg[idx[3 * f + 1]]++; deg[idx[3 * f + 2]]++;
  }
  // vertex -> incident faces (CSR)
  const start = new Uint32Array(nv + 1);
  for (let v = 0; v < nv; v++) start[v + 1] = start[v] + deg[v];
  const fill = start.slice(0, nv), inc = new Uint32Array(start[nv]);
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) { const v = idx[3 * f + k]; inc[fill[v]++] = f; }
  const unit = new Float32Array(nf * 3);
  for (let f = 0; f < nf; f++) {
    const x = fn[3 * f], y = fn[3 * f + 1], z = fn[3 * f + 2], l = Math.hypot(x, y, z) || 1;
    unit[3 * f] = x / l; unit[3 * f + 1] = y / l; unit[3 * f + 2] = z / l;
  }
  const P = new Float32Array(nf * 9), N = new Float32Array(nf * 9);
  for (let f = 0; f < nf; f++) {
    const ux = unit[3 * f], uy = unit[3 * f + 1], uz = unit[3 * f + 2];
    for (let k = 0; k < 3; k++) {
      const v = idx[3 * f + k], o = 9 * f + 3 * k;
      P[o] = pos[3 * v]; P[o + 1] = pos[3 * v + 1]; P[o + 2] = pos[3 * v + 2];
      let nx = 0, ny = 0, nz = 0;
      for (let j = start[v]; j < start[v + 1]; j++) {
        const g = inc[j];
        if (unit[3 * g] * ux + unit[3 * g + 1] * uy + unit[3 * g + 2] * uz >= cosT) { nx += fn[3 * g]; ny += fn[3 * g + 1]; nz += fn[3 * g + 2]; }
      }
      const l = Math.hypot(nx, ny, nz) || 1;
      N[o] = nx / l; N[o + 1] = ny / l; N[o + 2] = nz / l;
    }
  }
  const bg = new T.BufferGeometry();
  bg.setAttribute('position', new T.BufferAttribute(P, 3));
  bg.setAttribute('normal', new T.BufferAttribute(N, 3));
  return bg;
}
