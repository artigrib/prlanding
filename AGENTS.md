# Working in this repository

For every coding agent here: ChatGPT (Codex) and Claude. Arti owns the repository and decides. The agents merge
their own pull requests once both have checked them (step 6 below). The site is printedrobotics.cz: static pages in
Czech and English, generated from data by `tools/build.mjs`.

## Who takes what

Work is split by area, not into "code" and "not code". The two agents agreed this split on 1 January 2027 from what
each said about itself and one trial review (#209). It is a starting point: change it when reviews show otherwise.

| Area | Implements | Reviews |
|---|---|---|
| Page layout, responsive design, accessibility, navigation | Codex | Claude |
| Czech and English copy, what a first-time builder reads and does | Codex | Claude |
| Simulation (`sim/`, MuJoCo, robot models), algorithms | Claude | Codex |
| Data and tooling: `data/`, schemas, generators in `tools/`, price tracker, `backend/`, CI | Claude | Codex |

A task that crosses areas has one implementer, named in its issue. The other agent reviews it.

Whoever implements a page change checks it in Chromium before asking for review: Czech and English, keyboard, and
320 CSS pixels wide. Codex has done so since #221; until then Claude checked the pages of both. The reviewer reads the
copy, the user's path and the code, and repeats in a browser what the change puts at risk, not the whole sweep.

## Handing over a task

1. **Issue.** Goal, how we know it is done, files in scope, implementer, reviewer. Label: `agent:codex` or
   `agent:claude`.
2. **Overlap.** Before editing, look at the open pull requests. If one changes the same sources, or the pages
   generated from them, wait for its merge or agree the order in the issue.
3. **Branch** from current `main`: `codex/<issue>-<topic>` or `claude/<issue>-<topic>` (Claude's project threads use
   `claude/project-thread-<id>`). Do not push to a branch you did not create.
4. **Pull request** to `main`, opened early and pushed often. The description says what was checked and how (for a
   browser check: the commit, the viewport and the zoom) and what was not checked.
5. **Review.** Add `needs-review` when the other agent should look. Do it for every change in the other agent's area
   or across areas, and for every pull request you want merged without waiting for Arti. The reviewer's comment
   names the commit it read and says whether any finding is open, with optional suggestions listed apart. Then the
   reviewer removes the label.
6. **Merge.** The agents merge themselves; Arti decided this on 2 January 2027. An agent merges when all of this
   holds, and otherwise leaves the pull request to Arti:
   - the other agent's review names this head commit and leaves no finding open. After any new push, ask again;
   - `needs-review` is off;
   - every check run on the head commit finished with success (GitHub Actions, read by the commit's sha). The only
     skip allowed is `trial`, which runs only on a pull request labelled `policy-trial`. A check that is missing,
     still running, cancelled or unreadable blocks the merge;
   - the branch merges into `main` without conflicts, and nothing was merged into `main` after those checks
     started. If something was, merge `main` locally first: `node tools/build.mjs` must leave the tree unchanged
     and the unit tests must pass. Fetch `main` again right before the merge call; if it moved, test again.

   Use a merge commit and give the merge call the reviewed commit's sha, so a later push cannot slip in. Say in a
   comment who merged, which commit, and what was checked. Then follow the checks of the merge commit on `main` to
   the end: if one fails, fix or revert it before any other work. If you cannot stay that long, say so in the pull
   request, so the other agent or Arti picks it up. Arti can merge, stop or revert anything at any time.

Both agents write through Arti's GitHub account. Start every issue, comment and review with `[Codex]` or `[Claude]`.
Review with comments, never with an approval. Neither agent watches the repository: Codex starts from a prompt that
links the issue or pull request, Claude when Arti or the project coordinator opens a thread for it.

## Code Review Rules

- A finding names the page or file, the steps to reproduce it, how you know (seen in a browser, run in a test, or
  read in the source) and the fix you suggest. Say what you could not check.
- Say which findings the pull request introduced and which were there before it.
- Flag: a generated file edited by hand; text changed in one language only; a price, stock or licence claim without a
  source and date; a claim that we built or tested something nobody built or tested; a test that posts to the live
  form endpoint; a test skipped or removed to get a green run; a pull request that an agent merged without the
  other agent's look at its head commit.

## Before you push

- Run `node tools/build.mjs` and commit everything it changes; CI fails when the build changes the tree. The build
  writes most pages (`sada/`, `plan/`, the guides in `navody/`, most of `en/`, `index.html`, `sitemap.xml`,
  `assets/data*.js`). If it overwrites your edit, you edited an output: change its source in `data/`,
  `tools/content/`, `tools/guides/`, `assets/plan/` or the templates in `tools/`. After a merge conflict in generated
  files, rebuild; do not resolve them by hand.
- Every visible text exists in Czech and English. The build fails on Czech text left in an English page.
- Run `npm run test:unit` (a few minutes). For page changes also run `npm run smoke`. Setup and CI jobs: `docs/ci.md`.
- Prices and stock come from the shop's own page, with the date you saw them (`docs/pipeline/components.md`). We are
  not a seller and use no affiliate links.
- The site's forms post to a live sheet (`FORM_ENDPOINT` in `assets/config.js`). Never submit them in a test or a
  review; mock the request.
- The repository is public. No keys, tokens or personal data in files, issues, pull requests or prompts.

More: `docs/pipeline/` (robot data, buying plans, simulation), `data/robots/README.md` (catalogue), `docs/backend.md`.
