# Pipeline on the site (area H)

Every kit page (`/sada/<id>/`, `/en/kit/<id>/`) carries the same block under the buttons, **Stav projektu /
Project status**, with three rows. `tools/build.mjs` (`pipelineBlock`) renders it from the same computation that writes
`data/pipeline/status.json` (`tools/pipeline.mjs computeStatus`, run during the build so a PR never waits for the
regenerated status file) and from the plan data:

| Row | Source | Shown |
|---|---|---|
| Simulace / Simulation | `status.sim` (sim level), link from `PR_SIM_HREF` | level name and what it means (`PR_SIM_LEVELS`), link to the sim; for S0 a note that only the 3D model exists yet |
| Plán nákupu / Purchase plan | `buildPlan()` of the default configuration (`assets/plan/plan-core.mjs`), same as `/plan/<id>/` | landed price range in €, configuration (if the robot has several), print mode, link to the plan |
| Ověření cen / Prices checked | `status.component_map` (`oldest_checked`, `newest_checked`, `verified_rows` of `buyable_rows`) | date range and how many rows have a price verified with the supplier |

The age of the oldest check depends on today's date, so `assets/app.js` adds it in the browser; past
`stale_days` (`data/pipeline/targets.json`, 30) the row turns orange and says prices may have changed. Same rule as `/stav/`.

## Simulation data in the catalogue

`tools/catalogue.mjs` sets two fields on every robot in `assets/data.js` from `simStatus()` of the pipeline:

- `simLevel`: `S0`–`S3` or `arena`.
- `sim`: kept when the card names its own sim (`so101`, `arena`); otherwise `robot` when `sim/models/<id>/` exists, which
  opens the shared engine `/sim/robot/?id=<id>`. Nobody edits a list of robots with a sim: a new model in `sim/models/`
  shows up on its kit page and in the catalogue filter **Se simulací / With simulation** at the next build.

`PR_SIMS` (`data/catalogue/catalogue.js`) holds one entry per sim page, not per robot; `PR_SIM_HREF(r, color, lang)`
builds the link for the kit page, the sticky bar, `app.js` and the block alike.

All 28 robots have a sim now. A new robot without one shows S0 with the 3D model note, stays out of the filter, and
switches over by itself once its model is merged. While every robot has a sim, the filter button is hidden unless the
visitor came through the menu item **Simulace** (`?typ=sim`).

## Complete plan

`ready: true` in `assets/data.js` (status `ready`, robots in preparation left out) marks the card, adds the filter
**Kompletní plán / Complete plan** (`?typ=ready`) and a line in the kit page block. It says nothing about the age of prices.

## Tests

- `tests/kit-pipeline.test.mjs`: all 28 robots × cs/en have the block and it matches the computed status; `sim` and
  `simLevel` in `data.js` follow the status; every level has cs + en text.
- `tests/smoke.mjs`: the block on SO-101 (arm, own S3 sim), SVRN (combat, arena), AIRA (arm) and UC2 (lab), both S3 in the
  shared engine, including the age and the stale note in the browser; the catalogue filter.
- `tests/smoke-en.mjs`: the English block on LeKiwi and the English filter label.
