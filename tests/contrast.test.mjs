// The orange button fill keeps 4.5:1 against its ink label for normal vision and for the three kinds of dichromacy.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const FILES = ['assets/site.css', 'sim/robot/robot.css', 'sim/origin/origin.css', 'sim/so101/sim.css', 'sim/arena/index.html'];
// Machado, Oliveira, Fernandes 2009, severity 1, on linear RGB
const SEE = {
  normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]]
};
const linear = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const luminance = (hex, m) => {
  const v = linear(hex), [r, g, b] = m.map((row) => Math.min(1, Math.max(0, row.reduce((s, k, i) => s + k * v[i], 0))));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b, m) => { const [lo, hi] = [luminance(a, m), luminance(b, m)].sort((x, y) => x - y); return (hi + 0.05) / (lo + 0.05); };

for (const file of FILES) test(`button colours in ${file}`, () => {
  const css = fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const token = (name) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))[1];
  for (const fill of ['act', 'act-h']) for (const [sight, m] of Object.entries(SEE)) {
    const c = contrast(token('ink'), token(fill), m);
    assert.ok(c >= 4.5, `--${fill} ${token(fill)}, ${sight}: ${c.toFixed(2)}`);
  }
});
