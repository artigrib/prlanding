// Shared by the sim/core tests: MuJoCo + models of sim/models/ in node (file URLs instead of fetch).
import fs from 'node:fs';
import { loadMujoco, mountModel, MODELS_DIR } from '../sim/core/mujoco.js';

export const read = async (url) => new Uint8Array(fs.readFileSync(url));
let mjP = null;
export const mujoco = () => (mjP = mjP || loadMujoco({ read }));
export const modelIds = () => fs.readdirSync(MODELS_DIR).filter((d) => !d.startsWith('_') && !d.startsWith('.') && fs.statSync(new URL(d, MODELS_DIR)).isDirectory()).sort();
export const metaOf = (id) => JSON.parse(fs.readFileSync(new URL(id + '/meta.json', MODELS_DIR), 'utf8'));
export async function load(id) {
  const mj = await mujoco(), meta = metaOf(id);
  const { model, data, net } = await mountModel(mj, meta, new URL(id + '/meta.json', MODELS_DIR), { read });
  return { mj, meta, model, data, net };
}
