// sim/core — pieces of a LeRobot v2.1 dataset that do not depend on the robot: per-feature stats, the stats JSON
// with numpy's number types, the lazy Parquet writer and a deterministic store-only zip. Pure (no DOM), runs in node.
// Used by the generic exporter (sim/core/lerobot.js) and by the SO-101 exporter (sim/so101/src/export/lerobot.js).

const WRITER_URL = new URL('../so101/vendor/hyparquet-writer/hyparquet-writer.min.js', import.meta.url);
let writerP = null;
/** hyparquet-writer's parquetWriteBuffer (MIT, vendored once for the whole site), imported on first use. */
export async function parquetWriter() { return (writerP ||= import(WRITER_URL.href).then((m) => m.parquetWriteBuffer)); }

/** rows: number[][] (n × d) → LeRobot per-feature stats { min, max, mean, std, count }. */
export function stats(rows) {
  const n = rows.length, d = rows[0].length;
  const min = new Array(d).fill(Infinity), max = new Array(d).fill(-Infinity), sum = new Array(d).fill(0), sq = new Array(d).fill(0);
  for (const r of rows) for (let j = 0; j < d; j++) { const x = r[j]; if (x < min[j]) min[j] = x; if (x > max[j]) max[j] = x; sum[j] += x; }
  const mean = sum.map((s) => s / n);
  for (const r of rows) for (let j = 0; j < d; j++) sq[j] += (r[j] - mean[j]) ** 2;
  return { min, max, mean, std: sq.map((s) => Math.sqrt(s / n)), count: [n] };
}

/** Weighted merge of per-episode stats (same as LeRobot's aggregate_stats). */
export function mergeStats(list) {
  const tot = list.reduce((a, s) => a + s.count[0], 0), d = list[0].mean.length;
  const mean = new Array(d).fill(0), v = new Array(d).fill(0);
  for (const s of list) for (let j = 0; j < d; j++) mean[j] += s.mean[j] * s.count[0] / tot;
  for (const s of list) for (let j = 0; j < d; j++) v[j] += (s.std[j] ** 2 + (s.mean[j] - mean[j]) ** 2) * s.count[0] / tot;
  return {
    min: mean.map((_, j) => Math.min(...list.map((s) => s.min[j]))), max: mean.map((_, j) => Math.max(...list.map((s) => s.max[j]))),
    mean, std: v.map(Math.sqrt), count: [tot]
  };
}

// Stats are written with the number types LeRobot's own (numpy) stats have: min / max in the feature's dtype, mean and
// std always floats, count an integer. JSON.stringify writes 0.0 as 0, and LeRobot's v2.1 → v3.0 converter builds one
// Arrow table from all episodes' stats: an int in one episode and a float in the next fails it ("arrays to be
// concatenated must be identically typed"; a one-hot std is 0 in one episode and 0.47 in another).
const FLOAT_MARK = '#float#';   // only numbers are marked, so no real string looks like this
/** Mark the numbers that numpy would write as floats; feats: the info.json features (for the dtypes). */
export function typedStats(st, feats) {
  const out = {};
  for (const [k, v] of Object.entries(st)) {
    const fl = (a) => a.map((x) => (Array.isArray(x) ? fl(x) : Number.isInteger(x) ? FLOAT_MARK + x : x));
    const isF = feats[k] && (feats[k].dtype === 'float32' || feats[k].dtype === 'image');
    out[k] = { min: isF ? fl(v.min) : v.min, max: isF ? fl(v.max) : v.max, mean: fl(v.mean), std: fl(v.std), count: v.count };
  }
  return out;
}
/** JSON.stringify that writes typedStats' marked integers as 1.0. */
export const typedJSON = (o, indent) => JSON.stringify(o, null, indent).replace(/"#float#(-?\d+)"/g, '$1.0');

/* ---------- store-only zip (deterministic: fixed 1980-01-01 timestamps) ---------- */
let CRC = null;
function crc32(u8) {
  if (!CRC) { CRC = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } }
  let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
/** Zip a {path: string|Uint8Array} map (no compression; Parquet is already compressed). */
export function zipFiles(files, prefix = '') {
  const enc = new TextEncoder(), parts = [], central = [];
  let off = 0;
  for (const [p, v] of Object.entries(files)) {
    const name = enc.encode(prefix + p), data = typeof v === 'string' ? enc.encode(v) : v, crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true);
    h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    parts.push(new Uint8Array(h.buffer), name, data); central.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + data.length;
  }
  const csize = central.reduce((a, b) => a + b.length, 0), end = new DataView(new ArrayBuffer(22)), cnt = Object.keys(files).length;
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, cnt, true); end.setUint16(10, cnt, true); end.setUint32(12, csize, true); end.setUint32(16, off, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)], out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
  let o = 0; for (const a of all) { out.set(a, o); o += a.length; }
  return out;
}

/** Browser: hand bytes to the visitor as a file download. */
export function downloadBytes(bytes, name, type = 'application/zip') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return name;
}
