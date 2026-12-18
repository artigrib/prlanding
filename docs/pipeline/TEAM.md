# Pipeline team log

Append only. One entry per change to a path another area owns (plan, section 4): who, what, why, agreed with whom.

## 2026-12-18 · B (component schema and plan generator)

The robot maps now point to a shared parts library, so everything that read sources straight from
`data/components/<id>.json` reads the resolved file `plan/<id>/data.json` (or resolves `data/parts/` itself):

- `backend/bridge/test/unit-plan.test.ts`, `backend/bridge/src/plan-tools.ts` (comment): the bridge copies are now
  `plan/<id>/data.json`. Data and plan output unchanged.
- `backend/forge/forge/tools.py` (`pick_components`), `backend/forge/Dockerfile`, `backend/forge/Dockerfile.dockerignore`,
  `.github/workflows/forge-tests.yml`: forge merges `data/parts/<part>.json` into a component, the image copies `data/parts`.
- `docs/mcp.md`: one sentence on where the plan data comes from.
- `tools/build.mjs`: besides the plan block, `SO101` (build-time and screw tokens, home hero) now comes from the resolved data.

Owners of these paths: no area of the pipeline plan; the changes keep behaviour and tests as they were.

## 2026-12-18 · B · plan pages generated from data

- `tools/content/plan.{cs,en}.html` and `tools/content/plan-svrn.{cs,en}.html` are removed: their copy moved to the
  `page` block of `data/components/so101.json` / `svrn.json`, and `assets/plan/plan-page.mjs` generates the page for
  every map. In `tools/build.mjs` the CONTENT list gets one plan entry per map and `contentPage()` accepts a generated
  source (`gen`, `from`) besides a tools/content file. Output of both pages is unchanged except `data-robot="so101"`.

## 2026-12-18 · D1 · USD prices

- `assets/plan/plan-core.mjs` `toEur()`, `data/components/schema/robot.schema.json` `meta.fx_usd_per_eur` and the
  `USD` value of `currency` in `data/components/schema/part.schema.json` (area B): Waveshare's own shop (STS3235,
  OV2735 camera) shows USD only. One added line converts USD like RON and GBP when the map sets `meta.fx_usd_per_eur`
  (D1 maps use 1.087, Fed H.10, week of 7 Dec 2026); nothing changes for maps without it. Test: `tests/plan-currency.test.mjs`.
  Same pattern as D3's GBP line, so the two merge side by side.
