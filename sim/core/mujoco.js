// sim/core — MuJoCo WASM loader and model mounting. Browser and node (tests pass their own `read`).
// One vendored MuJoCo build for the whole site: sim/so101/vendor/mujoco (tools/wasm keeps it reproducible),
// so the 5 MB wasm is shared by the browser cache between /sim/so101/ and /sim/robot/.

import { fetchBytes } from './fetch.js';
export { fetchBytes };

export const MUJOCO_DIR = new URL('../so101/vendor/mujoco/', import.meta.url);
export const MODELS_DIR = new URL('../models/', import.meta.url);

/** Start MuJoCo. opts.read(url, onProgress) -> bytes (default fetchBytes); opts.onProgress(0..1) for the wasm. */
export async function loadMujoco(opts = {}) {
  const read = opts.read || fetchBytes;
  const [mod, wasm] = await Promise.all([
    import(new URL('mujoco.js', MUJOCO_DIR).href),
    read(new URL('mujoco.wasm', MUJOCO_DIR), (g, t) => opts.onProgress && opts.onProgress(t ? Math.min(1, g / t) : 1))
  ]);
  return mod.default({ wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength), locateFile: (p) => new URL(p, MUJOCO_DIR).href });
}

/** URL of a model's meta.json. Throws on an id that is not a plain folder name. */
export function metaUrl(id, models = MODELS_DIR) {
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(id || '')) throw new Error('bad model id');
  return new URL(id + '/meta.json', models);
}

let mounts = 0;
/**
 * Write every file of meta.files into MuJoCo's virtual FS under a fresh folder and compile the model.
 * base: URL of meta.json. Returns { model, data, dir, net }; net: the weights of a trained walking policy
 * (meta.gait.policy), else null. onProgress(0..1) over the files.
 */
export async function mountModel(mj, meta, base, opts = {}) {
  const read = opts.read || fetchBytes;
  const dir = '/model' + (mounts++);
  const entries = Object.entries(meta.files);
  let done = 0;
  const policy = meta.gait && meta.gait.policy, netP = policy ? read(new URL(policy.file, base)) : null;
  const files = await Promise.all(entries.map(async ([p, u]) => {
    const b = await read(new URL(u, base));
    opts.onProgress && opts.onProgress(++done / entries.length);
    return [p, b];
  }));
  const net = await netP;
  const mkdirs = (p) => {
    let cur = '';
    for (const part of p.split('/').slice(0, -1)) { cur += '/' + part; try { mj.FS.mkdir(dir + cur); } catch (e) { /* exists */ } }
  };
  mj.FS.mkdir(dir);
  for (const [p, b] of files) { mkdirs(p); mj.FS.writeFile(dir + '/' + p, b); }
  let model;
  try { model = mj.MjModel.from_xml_path(dir + '/' + meta.model); } finally { removeTree(mj.FS, dir); }   // compiled: the files are in the model
  const data = new mj.MjData(model);
  resetPose(mj, model, data, meta);
  return { model, data, dir, net };
}

/** Delete a folder of MuJoCo's virtual FS (the mounted model files would otherwise stay in wasm memory). */
function removeTree(FS, dir) {
  try {
    for (const n of FS.readdir(dir)) {
      if (n === '.' || n === '..') continue;
      const p = dir + '/' + n;
      if (FS.isDir(FS.stat(p).mode)) removeTree(FS, p); else FS.unlink(p);
    }
    FS.rmdir(dir);
  } catch (e) { /* best effort */ }
}

/** Start pose: the meta keyframe if any, else qpos0. */
export function resetPose(mj, model, data, meta) {
  const k = meta.keyframe ? mj.mj_name2id(model, mj.mjtObj.mjOBJ_KEY.value, meta.keyframe) : -1;
  if (k >= 0) mj.mj_resetDataKeyframe(model, data, k); else mj.mj_resetData(model, data);
  mj.mj_forward(model, data);
}
