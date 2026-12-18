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

## 2026-12-18 · C (price tracker) · plan date and pinned tests

The tracker (`tools/track/`) writes only `data/parts/` (plus what `node tools/build.mjs` regenerates from it). Two
changes in area B's paths make that possible; B is finished and merged, agreed with the coordinator:

- `assets/plan/plan-data.mjs` `resolveRobot`: the resolved `meta.generated` is the newer of the map's own date and its
  newest part source `checked`, so a source re-checked today does not fail `checked … is after meta.generated`.
  Output for so101 and svrn is unchanged (their maps are newer than every source). Maps of new robots need nothing.
- `tests/plan-core`, `plan-kits`, `plan-svrn`: values pinned to today's prices (totals, ETAs, oldest check) now read a
  frozen copy of the so101 and svrn data in `tests/fixtures/plan-frozen/` (made by
  `node tools/track/freeze-plan-fixture.mjs`). Checks against generated pages and the schema keep the live data.
- `assets/plan/plan-core.mjs` `stockText`: Czech form for the plain `Backorder` the tracker writes when a shop shows a
  backorder without a date (`na objednávku`). The build copies it to `backend/bridge/src/plan/plan-core.mjs`.
