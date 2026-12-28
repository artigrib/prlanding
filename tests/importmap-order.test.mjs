// The import map must come before the first module script or modulepreload of a page. A module fetched before the map
// is parsed resolves "three" without it and fails, so on a slow connection the page never starts.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const root = new URL('../', import.meta.url);
const pages = execFileSync('git', ['ls-files', '-z', '*.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }).split('\0').filter(Boolean);

test('import maps precede every module load', () => {
  let checked = 0;
  for (const p of pages) {
    const html = fs.readFileSync(new URL(p, root), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const map = html.search(/<script[^>]*type="importmap"/);
    if (map < 0) continue;
    checked++;
    const first = html.search(/<link[^>]*rel="modulepreload"|<script[^>]*type="module"/);
    assert.ok(first < 0 || map < first, `${p}: the import map comes after a module load`);
  }
  assert.ok(checked > 7, 'pages with an import map found');
});
