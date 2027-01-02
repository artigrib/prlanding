# Components and purchase plans: how the data works, how to add a robot

Area B of the pipeline. One base schema for every robot, one shared library of parts and shops, and a
`/plan/<id>/` + `/en/plan/<id>/` page generated for every robot map. We are not a seller: a plan says what to
buy, where and for how much; the user orders and pays each shop. No affiliate links.

## Files

| Path | What it is | Schema |
|---|---|---|
| `data/components/<id>.json` | **Robot map**: configurations, printing, tools, build time, arrivals, notes, components (each points to a part), optional page copy | `data/components/schema/robot.schema.json` |
| `data/parts/<part>.json` | **Part**: name, specs, constraints and its **sources** (shop, URL, price, currency, stock, delivery, `checked`, `status`) | `data/components/schema/part.schema.json` |
| `data/parts/_suppliers.json` | **Shops**: country, VAT handling, shipping to CZ, delivery estimates. Shared by every robot | `data/components/schema/suppliers.schema.json` |
| `data/parts/_history/` | Reserved for the price tracker (area C) | – |
| `plan/<id>/data.json` | **Generated** by `node tools/build.mjs`: map + parts + shops in one file. The plan page and the MCP bridge read it. Never edit it | – |
| `plan/<id>/index.html`, `en/plan/<id>/index.html` | **Generated** plan pages | – |

Code: `assets/plan/plan-data.mjs` (map + library → plan data), `assets/plan/plan-core.mjs` (plan, totals, checks),
`assets/plan/plan-page.mjs` (page source), `assets/plan/plan.js` (the page in the browser),
`tools/check-components.mjs` (loaders and the build check).

A part is shared: when the STS3215-C001 price changes, edit `data/parts/feetech-sts3215-c001.json` once and every
robot that uses it gets the new price on the next build.

## Add a robot

1. **Parts.** For each part the robot needs, reuse a file in `data/parts/` if it is the same part (same model,
   same variant). Otherwise add `data/parts/<part-id>.json` (lower case, digits and `-`, same as the file name):

   ```json
   {
    "$schema": "../components/schema/part.schema.json",
    "id": "n10-gearmotor-6v",
    "name": "N10 gearmotor 6 V", "name_cs": "Převodový motor N10 6 V",
    "specs": { "voltage": "6 V" },
    "sources": [
     { "id": "fls", "supplier": "fls", "label": "FLS Battlebots", "url": "https://…", "price": 7.5, "currency": "EUR", "per": 1,
       "stock": "In stock", "eta_days": [3, 6], "checked": "2026-10-30", "status": "verified", "recommend": true }
    ]
   }
   ```

   - Prices and stock only from the shop's own page, with the date you saw them (`checked`) and a `status`:
     `verified` (seen on the page that day), `carried` (copied from an earlier check), `unverified`, `estimate`.
   - The URL must be on the shop's domain (`_suppliers.json` `url`). Documentation pages (GitHub, wiki) are
     `"kind": "reference"`, never a shop offer.
   - When the shop's page offers several variants (sizes, speeds, soldered or loose pins), say which one to take
     in `"pick": { "cs": "…", "en": "…" }` on that entry of `sources`: one sentence of at most 90 characters per
     language. The plan row shows it under the part's name and reads it out with the shop link, but only while that
     source is the row's selected one. The longer explanation stays in `note` and `note_cs`, behind Details. There is
     no list of hints to update: the tests find them in the data, and the browser check (step 4) opens each one that a
     buyer can select that day. A hint on an offer no row can ever be switched to fails the unit tests.
   - A new shop goes into `data/parts/_suppliers.json` (shipping to CZ, `vat`: `eu_oss | cz | cz_nonvat | cn_ioss | non_eu | per_vendor | none`).
2. **Map.** Add `data/components/<id>.json` with `"$schema": "./schema/robot.schema.json"`; `<id>` is the catalogue id
   (`data/robots/<id>.json`). The smallest working map is in `tests/plan-library.test.mjs` ("adding a robot is one
   JSON file"). The parts you must fill:
   - `meta`: `robot` (= file name), `generated` (date of the newest check; no source may be checked later),
     `fx_czk_per_eur`, `oss_vat_uplift`, `affiliate_links: false`, `status_legend`, `license`.
   - `suppliers`: the shop ids this plan uses (every shop of a used source, kit seller and print service).
   - `components`: `{ "id": "<id>.<name>", "part": "<part-id>", "group", "role", "role_cs" }`. Any other field
     (e.g. `name`) overrides the part's field for this robot only; `sources` always stay on the part.
   - `configs`: what the user can buy (first = default). Each line: `component`, `qty`, `source` (a source id of
     that component's part, recommended and priced). `print_grams` for the printed parts; `print_units` = printed sets.
     Optional `desc` / `desc_cs` shows under the choice on the page.
   - `options` (optional): extra radio groups, e.g. the SVRN front module; a value's lines join the config's.
   - `printing.self` (filament price, `stl_url`) and `printing.service` (`price_eur_per_unit` range, shops).
   - `variants`: the part check before ordering: `checks` (listing rules per part, like SVRN) or `codes` + `arms`
     (servo variants per joint, like SO-101). With nothing to check: `{ "checks": {}, "rules": [], "rules_cs": [], "how_to_verify": [], "how_to_verify_cs": [] }`.
   - `tools`, `build_time` (stages with hours; `guide` cs/en: our guide path or the project's https page), `arrivals`
     (each with `guide_stage` or `link`).
   - Optional: `notes`, `safety`, `kits` (ready-made kits compared with the parts), `screws`, `x` (free-form robot
     data the plan does not read).
3. **Page copy (optional).** Without `page` the plan page is generic text built from the data. Set only what should
   differ, in `page`: `name` (display name), `draft` (noindex, not in the sitemap), `form_columns` (2 or 3), and per
   language `page.cs` / `page.en`: any text key of `assets/plan/plan-page.mjs` (`lead`, `warn_h`, `wait`, …),
   `meta` (title, description, ogTitle, ogDesc, imageAlt, image), `form` (radio groups), `next` (next-step links),
   `disclaimers`, `credit` (after the data link: the original project and licence), `after`. Texts are HTML;
   `{root}` is the path to the site root. `compact: true` gives the short layout (total, one line per part, the rest
   folded, Parts | Assembly tabs) with the part names from `short` (`{ "<component>": { "cs", "en" } }`). A form choice can have a
   `short` label. In `page.cs` and `page.en`, use `tip_short` for brief buying advice in a neutral paragraph and
   `check_short` for a highlighted warning. Both accept HTML and appear above the list before the safety notes (`safety`). A robot
   with a guide in `tools/guides/<robot>.mjs` (one step per screen) gets a link from each part to its step. English text must be English: the build fails on Czech in an English page.
4. **Check and build.**

   ```sh
   node tools/check-components.mjs        # schema + references + plan checks
   node tools/build.mjs                   # writes plan/<id>/data.json and both plan pages
   node --test tests/plan-*.test.mjs tests/arrivals-sync.test.mjs
   node tests/smoke-plan-print.mjs        # in Chromium, with the server from docs/ci.md: the rows and each "pick" hint a buyer can select today, cs and en
   git status --short                     # commit the map, new parts and the generated files
   ```

No code changes are needed: `tools/build.mjs` builds a plan page for every file in `data/components/`, and the tests
read the plans, their configurations and their hints from the data.

## What the check enforces

- every map, part and the shop list match their schema (unknown fields in a map are errors);
- a part file's `id` = its file name; every part is used by some robot; component ids start with `<robot>.`;
- every shop a plan uses is listed in the map and defined in `_suppliers.json`;
- every source has an https URL on its shop's domain, a `checked` date not after `meta.generated`, a status; a label
  never names another shop; documentation links are `reference`;
- config and option lines use recommended, priced sources; kits, screws, arrivals, notes and variant rules are consistent
  (`checkData` in `assets/plan/plan-core.mjs`);
- every recommended, priced offer is in a currency the map can convert (`meta.fx_<currency>_per_eur`, each within a
  sane range), also when the shop is sold out today: the page offers it as soon as the price tracker sees it back in
  stock.
