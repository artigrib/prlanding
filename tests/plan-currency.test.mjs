// D1: shop prices in USD (Waveshare) convert like RON and GBP, through an optional meta rate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toEur } from '../assets/plan/plan-core.mjs';

test('USD converts with meta.fx_usd_per_eur and fails without it', () => {
  const data = { meta: { fx_czk_per_eur: 24.2, fx_usd_per_eur: 1.087 } };
  assert.equal(Math.round(toEur(data, 41.99, 'USD') * 100) / 100, 38.63);
  assert.equal(toEur(data, 10, 'EUR'), 10);
  assert.throws(() => toEur({ meta: { fx_czk_per_eur: 24.2 } }, 1, 'USD'), /no FX rate for USD/);
});
