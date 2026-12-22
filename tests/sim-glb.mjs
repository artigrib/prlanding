// visual.glb of sim/models/ in node: decoded meshes and how far their surface strayed from the CAD.
//   node tests/sim-glb.mjs <file.glb>...     prints triangles, size and the crumpled share
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { MeshoptDecoder } from '../vendor/three/addons/libs/meshopt_decoder.module.js';

const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NORM = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

/** Map of node name -> { P (positions in the .msh frame), N (normals), I (indices), box }. Uniform node scales only. */
export async function readVisual(url) {
  await MeshoptDecoder.ready;
  const b = fs.readFileSync(url), n = b.readUInt32LE(12);
  const doc = JSON.parse(b.subarray(20, 20 + n).toString()), bin = b.subarray(28 + n);
  const views = new Map();
  const view = (i) => {
    if (!views.has(i)) {
      const v = doc.bufferViews[i], c = v.extensions && v.extensions.EXT_meshopt_compression;
      let out;
      if (c) {
        out = new Uint8Array(c.count * c.byteStride);
        MeshoptDecoder.decodeGltfBuffer(out, c.count, c.byteStride, bin.subarray(c.byteOffset || 0, (c.byteOffset || 0) + c.byteLength), c.mode, c.filter);
      } else out = bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
      views.set(i, { out, stride: c ? c.byteStride : v.byteStride });
    }
    return views.get(i);
  };
  const read = (i, w) => {
    const a = doc.accessors[i], T = TYPES[a.componentType], { out, stride } = view(a.bufferView);
    const bytes = T.BYTES_PER_ELEMENT, step = stride || w * bytes, r = new Float64Array(a.count * w);
    const src = new T(out.slice(a.byteOffset || 0, (a.byteOffset || 0) + Math.floor((out.length - (a.byteOffset || 0)) / bytes) * bytes).buffer);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < w; c++) r[k * w + c] = src[k * step / bytes + c] / (a.normalized ? NORM[a.componentType] : 1);
    return r;
  };
  const meshes = new Map();
  const walk = (i, s, t, name) => {
    const nd = doc.nodes[i], k = nd.scale || [1, 1, 1], o = nd.translation || [0, 0, 0];
    if (nd.rotation || nd.matrix) throw new Error(`${nd.name}: rotated node`);
    t = t.map((x, a) => x + s[a] * o[a]); s = s.map((x, a) => x * k[a]); name = nd.name || name;
    if (nd.mesh != null) {
      const prims = doc.meshes[nd.mesh].primitives;
      if (prims.length !== 1) throw new Error(`${name}: ${prims.length} primitives`);
      const P = read(prims[0].attributes.POSITION, 3), box = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
      for (let j = 0; j < P.length; j++) {
        const a = j % 3; P[j] = P[j] * s[a] + t[a];
        box[0][a] = Math.min(box[0][a], P[j]); box[1][a] = Math.max(box[1][a], P[j]);
      }
      meshes.set(name, { P, N: read(prims[0].attributes.NORMAL, 3), I: read(prims[0].indices, 1), box });
    }
    for (const c of nd.children || []) walk(c, s, t, name);
  };
  for (const i of doc.scenes[doc.scene || 0].nodes) walk(i, [1, 1, 1], [0, 0, 0]);
  return meshes;
}

/**
 * Share of the surface area whose triangles face more than 45° away from their vertex normals. The normals are the
 * full CAD's (computed before simplification), so a triangle that disagrees with them cuts across the original shape.
 */
export function crumpled(meshes) {
  let all = 0, bad = 0;
  for (const { P, N, I } of meshes) {
    for (let f = 0; f < I.length; f += 3) {
      const [a, b, c] = [3 * I[f], 3 * I[f + 1], 3 * I[f + 2]];
      const u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], area = Math.hypot(...n);
      if (!area) continue;
      all += area;
      const worst = Math.min(...[a, b, c].map((i) => (n[0] * N[i] + n[1] * N[i + 1] + n[2] * N[i + 2]) / area / (Math.hypot(N[i], N[i + 1], N[i + 2]) || 1)));
      if (worst < Math.SQRT1_2) bad += area;
    }
  }
  return all ? bad / all : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const f of process.argv.slice(2)) {
    const m = [...(await readVisual(f)).values()];
    console.log(f, m.reduce((s, x) => s + x.I.length / 3, 0), 'triangles', fs.statSync(f).size, 'bytes', (100 * crumpled(m)).toFixed(1) + ' % crumpled');
  }
}
