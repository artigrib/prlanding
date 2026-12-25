# Pipeline status and CI gate (area A)

Owner: area A of `docs/pipeline/PLAN.md`. Files: `tools/pipeline.mjs`, `data/pipeline/`, `tests/pipeline*.test.mjs`,
the `pipeline` job in `.github/workflows/site-tests.yml`, the board `/stav/` (cs, noindex, not in the sitemap).

## What is computed

`node tools/build.mjs` runs `tools/pipeline.mjs` last and writes:

- `data/pipeline/status.json`: one entry per robot of `data/robots/_order.json` (`robots`, in that order;
  the showcase `origin` is left out). Generated, never edited by hand, no build date.
- `stav/index.html`: the board, 28 rows × stages. The age of the oldest source check is computed in the
  browser (it depends on today's date); older than `stale_days` is shown in red.

| Field | Read from |
|---|---|
| `card` | `data/robots/<id>.json` exists (`licence` = its `license.status`) |
| `model` | `models/<id>.glb` exists |
| `components`, `component_map` | `data/components/<id>.json`: rows, rows with sources (`buyable_rows`), rows with at least one `verified` source, `verified_share` = verified / buyable, sources by status, oldest and newest `checked`. Sources are read inline (`sources`) or from the shared library `data/parts/<part>.json` when a row has `part` or `parts` (area B). `schema` = `base` when `$schema` ends in `schema/robot.schema.json`, else `own`. |
| `plan` | `plan/<id>/index.html` **and** `en/plan/<id>/index.html` exist (`plan_pages` shows each) |
| `sim` | `sim/models/<id>/meta.json` `level` (area E contract) if present; else the card's `sim` mapped by `LEGACY_SIMS` in the tool (`so101` → S3, `arena` → arena, `origin` → S2); else `S0` if a GLB exists; else `none`. A card pointing at a sim missing from `LEGACY_SIMS` fails the build. |
| `sim_target` | `data/pipeline/targets.json`: `robots[id]`, else `by_cat[cat]` |
| `guide` | `navody/<id>-sestaveni/index.html` exists |
| `device` | `devices/<id>/` exists (forge package; informational) |
| `done` | the final picture per robot: component map on the base schema, plan in both languages, sim at or above target |
| `component_map.open_rows` | rows without a price seen in a shop, except `SMALL_PARTS` in the tool (screws, wire, hand tools) |
| `ready` | everything in `done` and no `open_rows`: the robot carries **Kompletní plán / Complete plan** in the catalogue |

Simulation levels rank `none < S0 < S1 < S2 = arena < S3`.

### Who keeps the committed files current

Data PRs run in parallel, and each one changes the status. A PR may commit the regenerated files, but it does not
have to: `build-check` leaves `status.json` and `stav/index.html` out of its "tree must be unchanged" check, and
`.github/workflows/pipeline-status.yml` regenerates both on every push to `main` and commits them only when they
changed (bot commit touching only these two files). `node tools/pipeline.mjs --fresh` tells whether they match.
The gate below never reads the committed `status.json`: it computes the status fresh.

## The gate

`node tools/pipeline.mjs --check` (CI job `pipeline`) fails when:

1. a robot in `data/pipeline/baseline.json` lost a stage it had (`card`, `model`, `components`, `plan`, `guide`)
   or its simulation level dropped;
2. a robot is in `_order.json` but not in the baseline (a new robot) and has no `data/components/<id>.json`;
3. a robot is in the baseline but no longer in `_order.json` (remove it from the baseline on purpose);

`verified_share` and freshness are reported, not gated: the tracker (area C) may legitimately lower them when a
supplier runs out of stock.

## Raising the baseline

After a robot gains a stage (a merged component map, plan or simulation):

```
node tools/build.mjs
node tools/pipeline.mjs --update-baseline   # raises stages, never lowers them
git add data/pipeline/ && git commit
```

Lowering a stage is a hand edit of `baseline.json` with the reason written below.

### Lowered stages (reasons)

_None yet._

## For other areas

- **B** (component schema): keep `components[]` rows with either `sources` or `part`/`parts` references, sources
  with `status` and `checked` (YYYY-MM-DD). Point `$schema` at `schema/robot.schema.json` to count as base schema.
- **E** (sim engine): `sim/models/<id>/meta.json` needs `level`: one of `S0`, `S1`, `S2`, `S3`, `arena`.
- **H** (site): read `data/pipeline/status.json`; field names above are the contract. Ask here before renaming one.
